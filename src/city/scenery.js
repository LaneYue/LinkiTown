import * as T from 'three'
import {ALLEY_EDGE,CURB as curb,SIDE} from './layout.js'

const {PI,sin,cos}=Math
const walkY=.159, roadY=.005
const ink=0x182541, blue=0x46567a, steel=0x8298af, gold=0xffc462

function paint(w,h,draw){
  if(typeof document==='undefined')return new T.Texture()
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  draw(canvas.getContext('2d'))
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

// Separate the two layers so the mirror samples the trees and lamps but never itself.
function shapes(parent){
  const parts=new Map(), transform=new T.Object3D()
  const add=geometry=>(x,y,z,w,h,d,rgb,rx=0,ry=0,rz=0)=>{
    transform.position.set(x,y,z)
    transform.scale.set(w,h,d)
    transform.rotation.set(rx,ry,rz)
    transform.updateMatrix()
    if(!parts.has(geometry))parts.set(geometry,[])
    parts.get(geometry).push([transform.matrix.clone(),new T.Color(rgb)])
  }
  function finish(){
    const material=new T.MeshBasicMaterial({vertexColors:true})
    for(const [geometry,list] of parts){
      const n=geometry.attributes.normal, colors=[]
      for(let j=0;j<n.count;j++){
        const v=n.getY(j)>.55?1.22:n.getY(j)<-.55?.4:n.getZ(j)>.4?.93:.65
        colors.push(v,v,v)
      }
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      const group=new T.InstancedMesh(geometry,material,list.length)
      list.forEach(([m,c],i)=>{group.setMatrixAt(i,m);group.setColorAt(i,c)})
      parent.add(group)
    }
  }
  return {box:add(new T.BoxGeometry()),cyl:add(new T.CylinderGeometry(1,1,1,12)),leaf:add(new T.IcosahedronGeometry(1)),finish}
}

function wetMaterial(home,map,isWalk){
  const material=new T.ShaderMaterial({...home.wetShader,uniforms:{
    paint:{value:map},mirror:{value:home.reflection.texture},t:home.clock,walk:{value:isWalk?1:0}
  }})
  material.addEventListener('dispose',()=>map.dispose())
  return material
}
function wetSurface(ground,material,plane,x,z,isWalk){
  const mesh=new T.Mesh(plane,material)
  mesh.position.set(x,isWalk?walkY:roadY,z)
  mesh.rotation.x=-PI/2
  ground.add(mesh)
}

// One repeating surface per vacant strip, without spawning idle shops or rain emitters.
export function makeVacantLand(ground,home,gaps){
  const {box,finish}=shapes(ground)
  const map=paint(512,512,c=>{
    c.fillStyle='#202541'
    c.fillRect(0,0,512,512)
    c.fillStyle='#344462'
    c.fillRect(44,44,320,320)
    for(let x=0;x<16;x++)for(let y=0;y<16;y++){
      c.fillStyle=(x*7+y*13+x*y)%11<5?'#16264d42':'#8295bd19'
      c.fillRect(44+x*20,44+y*20,19,19)
    }
    c.strokeStyle='#8a9cbc'
    c.lineWidth=2
    c.strokeRect(44,44,320,320)
    c.strokeRect(53,53,302,302)
    c.fillStyle='#aabbd7'
    for(let i=0;i<6;i++){
      c.fillRect(163,386+i*21,82,11)
      c.fillRect(386+i*21,163,11,82)
    }
    c.strokeStyle='#efbc62'
    c.lineWidth=4
    c.setLineDash([37,28])
    c.beginPath()
    for(const start of [0,254]){
      c.moveTo(start,456);c.lineTo(start+150,456)
      c.moveTo(456,start);c.lineTo(456,start+150)
    }
    c.stroke()
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  const material=wetMaterial(home,map,false)
  for(const {x,z,w,d} of gaps){
    box(x,-.37,z,w*SIDE,.74,d*SIDE,0x1e294a)
    const plane=new T.PlaneGeometry(w*SIDE,d*SIDE)
    const uv=plane.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w,uv.getY(i)*d)
    wetSurface(ground,material,plane,x,z,false)
  }
  finish()
}

function paving(ground,home,indoor,random,alleys){
  const edge=alleys?ALLEY_EDGE:8
  const {box,cyl,finish}=shapes(ground)
  box(0,-.36,0,16,.65,16,0x1e294a)
  box(0,-.695,0,15.84,.12,15.84,0x10162d)
  box(0,-.54,0,16,.036,16,blue)
  box(0,-.045,0,16,.09,16,0x3b4663)
  box(0,.075,(curb-edge)/2,2*edge,.15,edge+curb,blue)
  function surface(z0,z1,isWalk){
    const d=z1-z0,h=isWalk?768:288
    const width=isWalk?edge*2:16
    const map=paint(1024,h,c=>{
      c.scale(1024/width,h/d);c.translate(width/2,-z0)
      const rect=(color,...args)=>{c.fillStyle=color;c.fillRect(...args)}
      function light(x,z,w,h,color){
        c.save();c.translate(x,z);c.scale(w,h)
        const gradient=c.createRadialGradient(0,0,0,0,0,1)
        gradient.addColorStop(0,color);gradient.addColorStop(1,color.slice(0,7)+'00')
        rect(gradient,-1,-1,2,2)
        c.restore()
      }
      rect(isWalk?'#435476':'#202541',-8,z0,16,d)
      if(isWalk){
        for(let z=-8;z<curb;z+=.8)for(let i=0;i<20;i++){
          const x=-8+i*.8
          rect(random()>.48?'#16264d58':'#8295bd1a',x,z,.782,.782)
          rect('#c3d7ee35',x,z,.78,.017)
        }
        const [left,back,right,front]=indoor
        if(left<right && back<front){
          light((left+right)/2,front+.36,(right-left)*.87,3.6,'#ff9554d0')
          for(let x=left;x<=right;x+=.44)light(x,front,.8,.62,'#25102999')
          for(let z=back;z<front;z+=.42)for(const x of [left,right])light(x,z,.86,.78,'#1416367f')
        }
        light(-7,-.38,2.2,3.1,'#101637eb')
        light(7,1.42,1.1,.83,'#0d173bee')
      }else{
        if(alleys){
          for(const x of [-edge-.16,edge+.1])rect('#8298af',x,-edge,.06,edge+curb)
          rect('#8298af',-edge,-edge-.16,edge*2,.06)
        }
        rect('#aabbd7',-8,4,16,.087)
        for(let i=0;i<7;i++)rect('#efbc62',-7.67+2.285*i,6.24,1.34,.12)
        for(let i=0;i<2800;i++)rect('#12142e55',random()*16-8,z0+random()*d,random()*.09,.023)
      }
      light(6.9,3.05,3.7,4,'#46a6ff89')
    })
    wetSurface(ground,wetMaterial(home,map,isWalk),new T.PlaneGeometry(width,d),0,(z0+z1)/2,isWalk)
  }
  surface(-edge,curb,true)
  surface(alleys?-8:curb,8,false)
  for(let i=0;i<20;i++)box((i-9.5)*edge/10,.125,3.55,edge*.098,.207,.18,steel)
  for(const x of [-5.76,3.6]){
    box(x,.017,3.82,.84,.02,.247,ink)
    for(let i=-6;i<=6;i++)box(x+i*.063,.035,3.82,.024,.016,.215,blue)
  }
  cyl(-2.46,.014,5.22,.44,.017,.44,blue)
  cyl(-2.46,.026,5.22,.408,.016,.408,ink)
  for(let i=0;i<18;i++){
    const a=i*PI/9
    box(-2.46+sin(a)*.28,.037,5.22+cos(a)*.28,.048,.007,.171,blue,0,a)
  }
  finish()
}

function furniture(objects,home,meta,block,random,alleys){
  const {box,cyl,leaf,finish}=shapes(objects)
  // All furniture is in the side/rear verges. Leave the whole front path open.
  const leaves=[0x1d4956,0x27595c,0x267064,0x417c69,0x2c625c]
  function tree(x,z,h){
    const size=alleys?.69:1.26
    block(x,z,size,size)
    box(x,.34,z,size,.37,size,blue)
    box(x,.545,z,size+.08,.07,size+.08,steel)
    box(x,.59,z,size-.11,.03,size-.11,ink)
    cyl(x,h/2+.24,z,.117,h,.117,0x56384c)
    for(let i=0;i<3;i++){
      const a=i*2*PI/3
      cyl(x+.2*sin(a),h-.55,z+.2*cos(a),.054,1.42,.054,0x684755,.32*cos(a),0,-.32*sin(a))
    }
    for(let i=0;i<62;i++){
      const a=i*2.4,r=random()**.5*.53,y=h+.88*random()-.68*r
      const size=.24+.22*random()
      leaf(x+sin(a)*r,y,z+cos(a)*r,size,size*1.1,size,leaves[i%5],random(),a)
    }
    for(let i=0;i<14;i++)leaf(x+.42*sin(i*2.4),.65,z+.42*cos(i*2.4),.23,.22,.23,leaves[i%5])
  }
  const verge=alleys?ALLEY_EDGE-.4:7
  tree(-verge,-.38,3.46)
  tree(-4.76,-verge,4.56)
  tree(1.72,-verge,4.1)
  tree(verge,-4.72,3.94)
  if(!alleys){
    box(0,.74,-7.884,16,1.16,.213,blue)
    box(0,1.34,-7.884,16,.079,.23,steel)
    block(0,-7.88,16,.21)
  }
  // The shopkeeper's name belongs on the real street plate, not on the HUD.
  const x=verge,z=1.42
  block(x,z,.44,.44)
  cyl(x,2.94,z,.086,5.56,.086,blue)
  cyl(x,.77,z,.168,1.22,.168,ink)
  for(const y of [.23,1.28,4.96,5.55])cyl(x,y,z,.182,.073,.182,steel)
  box(x,5.69,z+.704,.124,.128,1.52,blue)
  box(x,5.64,z+1.503,.412,.207,.89,ink)
  box(x,5.509,z+1.503,.319,.071,.75,0xeafcff)
  const glow=new T.Sprite(new T.SpriteMaterial({map:home.glowMap.clone(),color:0x8bdcff,
    transparent:true,depthWrite:false,opacity:.71,blending:T.AdditiveBlending}))
  glow.scale.set(3.5,3.5,1);glow.position.set(x,5.48,z+1.503)
  objects.add(glow)
  box(x,2.65,z+.13,1.87,.85,.11,ink)
  box(x,3.121,z+.13,1.98,.095,.28,blue)
  box(x,3.058,z+.19,1.7,.029,.17,0xfff3b7)
  const map=paint(640,272,c=>{
    c.fillStyle='#f6efcb';c.fillRect(0,0,640,272)
    c.fillStyle='#163e60';c.fillRect(7,7,626,258)
    c.textAlign='center';c.textBaseline='middle'
    c.font='bold 40px sans-serif';c.fillStyle='#fdc877'
    c.fillText('月見坂  ·  '+String(meta.lot).padStart(2,'0'),320,49,600)
    c.font='bold 75px sans-serif';c.fillStyle='#fff7d9'
    c.fillText(meta.name,320,137,590)
    c.font='38px sans-serif';c.fillStyle='#bde7ec'
    c.fillText(meta.author,320,220,590)
  })
  const plaque=new T.Mesh(new T.PlaneGeometry(1.8,.78),new T.MeshBasicMaterial({map}))
  plaque.position.set(x,2.65,z+.192)
  objects.add(plaque)
  finish()
}

function weather(ground,indoor,random){
  const [left,back,right,front]=indoor
  const count=980
  const drops=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(6*count),3).setUsage(T.DynamicDrawUsage)
  drops.setAttribute('position',pos)
  const streaks=new T.LineSegments(drops,new T.LineBasicMaterial({color:0x9bccff,transparent:true,depthWrite:false}))
  streaks.frustumCulled=false
  ground.add(streaks)
  const seeds=Array.from({length:count},()=>{
    const x=-8+15.69*random(),z=-8+16*random()
    // Cover tilted rain, eaves, and front awnings all the way to the height limit.
    const roof=left<right && back<front && x>left-.67 && x<right+.38 && z>back-.4 && z<front+1.35
    const y=roof?7.18:z<curb?walkY:roadY
    return {x,z,y,h:8.6-y,speed:8.5+random()*3,length:.11+random()*.29,offset:random()}
  })
  // A single instanced draw handles all splash rings. Their opacity fades as they grow.
  const rings=new T.InstancedBufferGeometry().copy(new T.RingGeometry(.9,1,24).rotateX(-PI/2))
  const n=66, splashes=new Float32Array(4*n)
  for(let i=0;i<n;i++)splashes.set([random()*15.54-7.77,3.96+random()*3.79,random(),.74+random()*1.03],i*4)
  rings.setAttribute('splash',new T.InstancedBufferAttribute(splashes,4))
  rings.instanceCount=n
  const uniforms={time:{value:0},intensity:{value:1}}
  const ripple=new T.Mesh(rings,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      attribute vec4 splash;
      uniform float time,intensity;
      varying float opacity;
      void main(){
        float f=fract(time*splash.w+splash.z);
        opacity=(1.-f)*.66*intensity;
        vec3 center=vec3(splash.x,.042,splash.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(center+position*(.015+f*.18),1.);
      }`,
    fragmentShader:`
      varying float opacity;
      void main(){
        gl_FragColor=vec4(.35,.62,1.,opacity);
        #include <colorspace_fragment>
      }`
  }))
  ripple.frustumCulled=false
  ground.add(ripple)
  return (time,rainLevel=1)=>{
    const amount=T.MathUtils.clamp(rainLevel,0,1)
    uniforms.time.value=time
    uniforms.intensity.value=amount
    const active=Math.ceil(count*amount)
    drops.setDrawRange(0,2*active)
    streaks.material.opacity=.18+.08*amount
    for(let i=0;i<active;i++){
      const {x,z,y,h,speed,length,offset}=seeds[i]
      const f=(offset+time*speed/h)%1, head=y+(1-f)*h
      const trail=Math.min(f*h,length)
      pos.setXYZ(i*2,x+.3*f,head,z)
      pos.setXYZ(i*2+1,x+.3*(f-trail/h),head+trail,z)
    }
    pos.needsUpdate=true
  }
}

export function makeScenery({ground,objects,home,meta,block,alleys=false}){
  let seed=883+(meta.lot%1000000)*1249
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  paving(ground,home,meta.indoor,random,alleys)
  furniture(objects,home,meta,block,random,alleys)
  return weather(ground,meta.indoor,random)
}
