import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {lighting} from './light.js'

import {PI,H,floor,wood,metal,leaf,slate} from './palette.js'
export * from './palette.js'
const v=(x,y,z)=>new T.Vector3(x,y,z)
export function studio(ctx){
  let seed=39443
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const pick=a=>a[Math.floor(rand()*a.length)]
  const root=ctx.root, {uniforms,material,bake}=lighting(ctx.weather,ctx.lighting)
  const groups=new Map(),ticks=[],hits=[],cache=new Map()
  const group=(parent=root,x=0,y=0,z=0)=>{
    const g=new T.Group()
    g.position.set(x,y,z)
    parent.add(g)
    return g
  }
  const ground=group(), upper=group(root,0,H), shell=group(),garden=group()
  const cube=new T.BoxGeometry(), orb=new T.SphereGeometry(1,12,8), bead=new T.SphereGeometry(1,7,5), peb=new T.IcosahedronGeometry(1)
  const reuse=(key,make)=>{if(!cache.has(key))cache.set(key,make());return cache.get(key)}
  const p=v(),n=v(),normal=new T.Matrix3(),tmp=new T.Object3D()
  function part(g,geo,x,y,z,w,h,d,color,type=0,rot=0,alpha=1){
    const c=new T.Color(color),pos=geo.attributes.position,nor=geo.attributes.normal
    const layer=alpha<1?'glass':'solid'
    if(!groups.has(g))groups.set(g,{})
    const data=groups.get(g)[layer]??={points:[],indices:[],normals:[],colors:[],uv:[]}
    const base=data.points.length/3
    tmp.position.set(x,y,z)
    if(Array.isArray(rot))tmp.rotation.set(...rot,type===leaf?'YXZ':'XYZ')
    else if(rot?.isQuaternion)tmp.quaternion.copy(rot)
    else tmp.rotation.set(0,rot,0,'XYZ')
    tmp.scale.set(w,h,d)
    tmp.updateMatrix()
    normal.getNormalMatrix(tmp.matrix)
    const r=rand(),s=rand(),size=geo.parameters||{}
    const W=w*(size.width||1),D=d*(size.depth||1),L=h*(size.height||1)
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i)
      let a=p.x*w,b=p.y*h,k=p.z*d
      if(type===wood){
        if(L>W && L>D)data.uv.push(b*.49+r,(a+k)*1.76+s)
        else if(D>W)data.uv.push(k*.49+r,(a+b)*1.76+s)
        else data.uv.push(a*.49+r,(k+b)*1.76+s)
      }else data.uv.push(a+k*.24+r,k+b+s)
      p.applyMatrix4(tmp.matrix)
      n.fromBufferAttribute(nor,i).applyNormalMatrix(normal)
      data.points.push(p.x,p.y,p.z)
      data.normals.push(n.x,n.y,n.z)
      data.colors.push(c.r,c.g,c.b,type+1-alpha)
    }
    if(geo.index)for(const i of geo.index.array)data.indices.push(base+i)
    else for(let i=0;i<pos.count;i++)data.indices.push(base+i)
  }
  function box(g,x,y,z,w,h,d,c,t=wood,rot=0,r=0,op=1){
    if(r)part(g,reuse([w,h,d,r].join(),()=>new RoundedBoxGeometry(w,h,d,r<.024?1:2,r)),x,y,z,1,1,1,c,t,rot,op)
    else part(g,cube,x,y,z,w,h,d,c,t,rot,op)
  }
  const ball=(g,x,y,z,a,b,d,c,t=0,rot=0,op=1)=>part(g,t===slate?peb:Math.max(a,b,d)<.037?bead:orb,x,y,z,a,b,d,c,t,rot,op)
  function cyl(g,x,y,z,r,h,c,t=0,top=r,rot=0,count=24,op=1){
    if(count===24&&r<.033)count=12
    const ratio=top/r
    part(g,reuse('c'+count+'-'+ratio,()=>new T.CylinderGeometry(ratio,1,1,count)),x,y,z,r,h,r,c,t,rot,op)
  }
  function line(g,a,b,r,c,t=metal,end=r,count=10){
    const u=v(...a),e=v(...b),m=u.clone().lerp(e,.5)
    cyl(g,m.x,m.y,m.z,r,e.distanceTo(u),c,t,end,new T.Quaternion().setFromUnitVectors(v(0,1,0),e.sub(u).normalize()),count)
  }
  function ring(g,x,y,z,r,thick,c,t=metal,rot=[PI/2,0,0]){
    const sides=r<.069?18:32
    part(g,reuse('r'+sides+'-'+thick/r,()=>new T.TorusGeometry(1,thick/r,6,sides)),x,y,z,r,r,r,c,t,rot)
  }
  function lathe(g,x,y,z,profile,c,t=0){
    const geo=reuse('l'+profile.join(),()=>new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a,b)),32))
    part(g,geo,x,y,z,1,1,1,c,t)
  }
  function block(x,z,w,d,level=2,height=.8){
    if(ctx.cuboid){
      if(level===2)ctx.cuboid(x,H,z,w,2*H,d)
      else if(level===0||level===1)
        ctx.cuboid(x,floor+level*H+height/2,z,w,height,d,{blocksSight:false})
      return
    }
    // v1 extrudes every blocker to full height, even countertops. Use the
    // cabinet posts and apron supports, with gaps narrower than the player.
    // Keep the click ray clear above the worktop and plates.
    if(level===0){
      const nx=Math.ceil(w/.4), nz=Math.ceil(d/.4)
      for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
        if(i>0&&j>0&&i<nx&&j<nz)continue
        ctx.block(x+(w-.028)*(i/nx-.5),z+(d-.028)*(j/nz-.5),.026,.026)
      }
    }else if(level!==1)ctx.block(x,z,w,d)
  }
  function action(g,label,fn,range=2.45){
    hits.push({g,label,fn,range})
    return g
  }
  const animate=fn=>ticks.push(fn)
  const approach=(a,b,dt,speed=6)=>a+(b-a)*(1-Math.exp(-speed*dt))
  function finish(){
    const opaque=material(false), glass=material(true), meshes=new Map()
    for(const [g,layers] of groups)for(const [kind,b] of Object.entries(layers)){
      const geo=new T.BufferGeometry()
      for(const [attr,values,k] of [['position',b.points,3],['normal',b.normals,3],['pigment',b.colors,4],['uv',b.uv,2]])
        geo.setAttribute(attr,new T.Float32BufferAttribute(values,k))
      geo.setIndex(b.indices)
      const mesh=new T.Mesh(geo,kind==='solid'?opaque:glass)
      g.add(mesh)
      if(!meshes.has(g)||kind==='solid')meshes.set(g,mesh)
    }
    for(const {g,label,fn,range} of hits){
      const mesh=meshes.get(g)
      if(!ctx.cuboid&&upper.getObjectById(mesh.id))continue
      mesh.name=label
      ctx.interact(mesh,fn,range)
    }
    groups.clear()
    cache.clear()
    root.updateMatrixWorld(true)
    bake(root)
    return frame=>{
      uniforms.time.value=frame.time
      uniforms.rainTime.value=frame.rainTime??frame.time*uniforms.drizzle.value
      root.updateWorldMatrix(true,false)
      uniforms.toShop.value.copy(root.matrixWorld).invert()
      for(const fn of ticks)fn(frame)
    }
  }
  return {group,root,ground,upper,shell,garden,box,cyl,line,ring,lathe,ball,part,block,cuboid:ctx.cuboid,action,animate,approach,
    rand,pick,finish,uniforms,state:ctx.state,say:ctx.say}
}
