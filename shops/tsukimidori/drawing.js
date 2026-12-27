import * as T from 'three'

// Bake small solids into one indexed mesh per moving part. Textured faces and
// steam stay separate so their transforms and opacity can still change.
export function drawingTools(lighting){
  const cube=new T.BoxGeometry(), sphere=new T.SphereGeometry(1,10,7)
  const tube=new T.CylinderGeometry(1,1,1,14)
  const wire=new T.CylinderGeometry(1,1,1,7)
  const axis=new T.Vector3(0,1,0), normal=new T.Vector3(), point=new T.Vector3()
  const transform=new T.Matrix4(), q=new T.Quaternion(), scale=new T.Vector3()
  const nm=new T.Matrix3(), tint=new T.Color(), rot=new T.Euler()
  // Centers of the bar pendants and window tables, in plot metres.
  const lamps=[[.63,1.79,-.45,.78],[.63,1.79,-2.46,.8],[3.88,1.77,-.1,1.44],[3.88,1.77,-2,1.44]]
  const finish=(m,type,cross=false)=>lighting?.finish?.(m,type,lamps,cross)
  const F=lighting?.finishes
  const timber=new Set([0x30202a,0x57302a,0x88482d,0xc58044,0xb67b53,0x793b29,0xd9974a,0xe29c59,0x562822])
  const iron=new Set([0x242638,0x93603e,0xa8734e,0x493536])
  let active
  function batch(parent,draw,target=null){
    const previous=active
    const positions=[],colors=[],indices=[],surfaces=[]
    active={parent,positions,colors,indices,surfaces}
    try {draw()} finally {active=previous}
    if(!indices.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setIndex(indices)
    // Reuse the registered serving mesh as individual bites change its shape.
    if(target){
      target.geometry.dispose()
      target.geometry=g
      target.visible=true
      parent.add(target)
      return target
    }
    const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true}))
    if(surfaces.length){
      g.setAttribute('aFinish',new T.Uint8BufferAttribute(surfaces,1))
      finish(mesh.material,'mixed')
    }
    parent.add(mesh)
    return mesh
  }
  function shape(g,x,y,z,w,h,d,color,trim=false,angles=[0,0,0]){
    const {positions,colors,indices,surfaces}=active
    const {position,normal:n}=g.attributes, start=positions.length/3
    if(angles!==q)q.setFromEuler(rot.set(...angles))
    transform.compose(point.set(x,y,z),q,scale.set(w,h,d))
    nm.getNormalMatrix(transform)
    tint.set(color)
    const tag=F&&(timber.has(color)?F.wood+(h>Math.max(w,d)?16:0):iron.has(color)?F.iron:
      color===0x323c57||color===0x545c72?F.stone:color===0xffe7ab?F.bulb:F.paint)
    for(let i=0;i<position.count;i++){
      if(F)surfaces.push(tag)
      point.fromBufferAttribute(position,i).applyMatrix4(transform)
      normal.fromBufferAttribute(n,i).applyNormalMatrix(nm)
      const light=.8+.26*normal.y+.15*normal.z+.12*normal.x+(trim?.036:0)
      positions.push(point.x,point.y,point.z)
      colors.push(tint.r*light,tint.g*light,tint.b*light)
    }
    if(g.index)for(const i of g.index.array)indices.push(start+i)
    else for(let i=0;i<position.count;i++)indices.push(start+i)
  }
  const box=(...args)=>shape(cube,...args)
  const cylinder=(x,y,z,r,h,color)=>shape(tube,x,y,z,r,h,r,color)
  function rod(x,y,z,u,v,t,r,color){
    point.set(u-x,v-y,t-z)
    const length=point.length()
    if(!length)return
    q.setFromUnitVectors(axis,point.normalize())
    shape(r<.035?wire:tube,(x+u)/2,(y+v)/2,(z+t)/2,r,length,r,color,false,q)
  }
  function texture(w,h,draw){
    const k=Math.min(1,640/Math.max(w,h))
    const width=Math.ceil(w*k),height=Math.ceil(h*k)
    let c=typeof OffscreenCanvas==='function' && new OffscreenCanvas(width,height).getContext('2d')
    if(!c){
      if(typeof document==='undefined')return null
      const fallback=T.createCanvasElement()
      fallback.width=width
      fallback.height=height
      c=fallback.getContext('2d')
      if(!c)return null
    }
    const canvas=c.canvas
    c.scale(canvas.width/w,canvas.height/h)
    draw(c,w,h)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    return map
  }
  const paint=(c,color,...bounds)=>{c.fillStyle=color;c.fillRect(...bounds)}
  function plane(map,x,y,z,w,h,yaw=0,opacity=1){
    const mat=new T.MeshBasicMaterial({map,opacity,transparent:opacity<1,depthWrite:opacity===1,alphaTest:.015})
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat)
    mesh.position.set(x,y,z)
    mesh.rotation.y=yaw
    active.parent.add(mesh)
    return mesh
  }
  const radial=texture(96,96,c=>{
    const g=c.createRadialGradient(48,48,0,48,48,48)
    for(const [r,a] of [[0,1],[.22,.53],[.6,.12],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')')
    paint(c,g,0,0,96,96)
  })
  function glow(x,y,z,w,h,color,opacity){
    const sprite=new T.Sprite(new T.SpriteMaterial({map:radial,color,opacity,depthWrite:false,blending:T.AdditiveBlending}))
    sprite.position.set(x,y,z)
    sprite.scale.set(w,h,1)
    active.parent.add(sprite)
    return sprite
  }
  function shade(x,y,z,w,d,opacity){
    const m=plane(radial,x,y,z,w,d,0,opacity)
    m.material.color.setHex(0x170e20)
    m.rotation.x=-Math.PI/2
    return m
  }
  return {T,batch,shape,box,cylinder,rod,texture,paint,plane,glow,shade,cube,sphere,finish}
}
