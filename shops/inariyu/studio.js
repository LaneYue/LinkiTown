import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {surfaces} from './surfaces.js'
import {artwork} from './painting.js'

export const PI=Math.PI, half=PI/2
export const beam=0x623626, cedar=0x905237, oak=0xc68750, honey=0xeebe77, ink=0x212334,
  roof=0x414f69, copper=0xb8884f, chrome=0xb9cacf, cream=0xffecca, blue=0x176b86
export const wood=1, stone=2, metal=3, lamp=4, enamel=5, cloth=6, leaf=7, slate=8,
  tile=9, mosaic=10, paving=11, windowGlass=12, mirror=13, bamboo=14
const vector=(...v)=>new T.Vector3(...v)

// One indexed mesh per assembly. A moving part and each clickable object have
// their own assembly so the street can outline exactly what was aimed at.
export function workshop(ctx){
  let seed=77191
  function random(){seed=Math.imul(1664525,seed)+1013904223>>>0;return seed/4294967296}
  const pick=a=>a[Math.floor(random()*a.length)]
  const {root}=ctx, paint=artwork(), light=surfaces(paint,ctx.lighting), jobs=[],targets=[]
  const buckets=new Map(),cache=new Map()
  function unit(parent=root,x=0,y=0,z=0,yaw=0){
    const g=new T.Group()
    g.position.set(x,y,z)
    g.rotation.y=yaw
    parent.add(g)
    return g
  }
  const outer=unit(),hall=unit(),wet=unit()
  function shape(key,build){
    if(!cache.has(key))cache.set(key,build())
    return cache.get(key)
  }
  const tmp=new T.Object3D(),p=vector(),n=vector(),nm=new T.Matrix3(),c=new T.Color()
  const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(),sphere=new T.SphereGeometry(1,12,8)
  const small=new T.SphereGeometry(1,8,5),rock=new T.IcosahedronGeometry(1)
  function part(g,geo,x,y,z,w,h,d,color,kind=0,rot=0,stamp){
    let buf=buckets.get(g)
    if(!buf){
      buf={position:[],normal:[],tint:[],uv:[],faces:[]}
      buckets.set(g,buf)
    }
    const {position,normal,uv}=geo.attributes,base=buf.position.length/3
    tmp.position.set(x,y,z)
    tmp.scale.set(w,h,d)
    if(typeof rot==='number')tmp.rotation.set(0,rot,0)
    else if(rot.isQuaternion)tmp.quaternion.copy(rot)
    else tmp.rotation.set(rot[0],rot[1],rot[2],'YXZ')
    tmp.updateMatrix()
    nm.getNormalMatrix(tmp.matrix)
    c.set(color)
    const a=random(),b=random()
    const W=w*(geo.parameters?.width||1),H=h*(geo.parameters?.height||1),D=d*(geo.parameters?.depth||1)
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i)
      const u=p.x*w,v=p.y*h,r=p.z*d
      if(stamp){
        const [l,t,sx,sy]=stamp
        buf.uv.push(l+sx*uv.getX(i),1-t-sy*(1-uv.getY(i)))
      }else if(kind===wood||kind===bamboo){
        const long=H>W&&H>D?v:D>W?r:u
        buf.uv.push(a+long*.57,b+(u+v+r-long)*1.63)
      }else buf.uv.push(uv.getX(i),uv.getY(i))
      p.applyMatrix4(tmp.matrix)
      n.fromBufferAttribute(normal,i).applyNormalMatrix(nm)
      buf.position.push(p.x,p.y,p.z)
      buf.normal.push(n.x,n.y,n.z)
      buf.tint.push(c.r,c.g,c.b,kind)
    }
    if(geo.index)for(const i of geo.index.array)buf.faces.push(i+base)
    else for(let i=0;i<position.count;i++)buf.faces.push(i+base)
  }
  function box(g,x,y,z,w,h,d,color,kind=wood,rot=0,r=0){
    if(!r)part(g,cube,x,y,z,w,h,d,color,kind,rot)
    else part(g,shape('b'+[w,h,d,r],()=>new RoundedBoxGeometry(w,h,d,1,r)),x,y,z,1,1,1,color,kind,rot)
  }
  function ball(g,x,y,z,w,h,d,color,kind=0,rot=0){
    const geo=kind===stone?rock:Math.max(w,h,d)<.085?small:sphere
    part(g,geo,x,y,z,w,h,d,color,kind,rot)
  }
  function cyl(g,x,y,z,r,h,color,kind=metal,top=r,rot=0,sides=r<.04?10:20){
    const k=top/r
    part(g,shape('c'+[k,sides],()=>new T.CylinderGeometry(k,1,1,sides)),x,y,z,r,h,r,color,kind,rot)
  }
  function rod(g,from,to,r,color,kind=metal,end=r,sides=8){
    const a=vector(...from),b=vector(...to),mid=a.clone().lerp(b,.5),dist=a.distanceTo(b)
    const rot=new T.Quaternion().setFromUnitVectors(vector(0,1,0),b.sub(a).normalize())
    cyl(g,mid.x,mid.y,mid.z,r,dist,color,kind,end,rot,sides)
  }
  function ring(g,x,y,z,r,t,color,kind=metal,rot=[half,0,0],sides=28){
    const geo=shape('t'+[r,t,sides],()=>new T.TorusGeometry(r,t,6,sides))
    part(g,geo,x,y,z,1,1,1,color,kind,rot)
  }
  function turned(g,x,y,z,points,color,kind=metal,rot=0,sides=20){
    const geo=shape('l'+[...points,sides],()=>new T.LatheGeometry(points.map(([u,v])=>new T.Vector2(u,v)),sides))
    part(g,geo,x,y,z,1,1,1,color,kind,rot)
  }
  // Surfaces on an arbitrary grid, used for kawara roofs, textiles and foliage.
  function surface(g,nu,nv,fn,color,kind,stamp){
    const geo=new T.PlaneGeometry(1,1,nu,nv),pos=geo.attributes.position
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)pos.setXYZ(j*(nu+1)+i,...fn(i/nu,j/nv))
    geo.computeVertexNormals()
    part(g,geo,0,0,0,1,1,1,color,kind,0,stamp)
    geo.dispose()
  }
  function panel(g,x,y,z,w,h,design,rot=0,kind=15){
    const area=typeof design==='string'?paint.label(design):design
    part(g,plane,x,y,z,w,h,0.001,0xffffff,kind,rot,area)
  }
  function label(g,x,y,z,w,h,str,bg,fg,rot=0,opts={}){
    panel(g,x,y,z,w,h,paint.label(str,bg,fg,{ratio:w/h,...opts}),rot,opts.light?16:15)
  }
  function halo(g,x,y,z,w,h,color=0xff963c,strength=.35){
    // The billboards are bounded planes so no sprite escapes the shop boundary.
    part(g,plane,x,y,z,w,h,.001,new T.Color(color).multiplyScalar(strength),20)
  }
  function shadow(x,z,w,d,spread=.18,opacity=.72){light.shadow(x,z,w,d,spread,opacity)}
  function solid(x,z,w,d,h=1,blocksSight=false){
    if(ctx.cuboid)ctx.cuboid(x,h/2,z,w,h,d,{blocksSight})
    else ctx.block(x,z,w,d)
    shadow(x,z,w,d)
  }
  function wall(x,z,w,d){ctx.block(x,z,w,d);shadow(x,z,w,d,.33)}
  function bind(g,name,fn,range=2.5){
    targets.push({g,name,fn,range})
    return g
  }
  const tick=fn=>jobs.push(fn)
  const ease=(x,y,dt,s=8)=>T.MathUtils.damp(x,y,s,dt)
  function finish(){
    const items=new Map()
    for(const [g,b] of buckets){
      const geo=new T.BufferGeometry()
      for(const [key,size] of [['position',3],['normal',3],['tint',4],['uv',2]]){
        geo.setAttribute(key,new T.Float32BufferAttribute(b[key],size))
      }
      geo.setIndex(b.faces)
      const mesh=new T.Mesh(geo,b.tint[3]===20?light.glow:light.matter)
      items.set(g,mesh)
      g.add(mesh)
    }
    for(const {g,name,fn,range} of targets){
      const mesh=items.get(g)
      mesh.name=name
      ctx.interact(mesh,fn,range)
    }
    for(const geo of cache.values())geo.dispose()
    buckets.clear()
    cache.clear()
    targets.length=0
    paint.finish()
    return {update(frame){
      light.update(frame.time,root)
      for(const run of jobs)run(frame)
    },dispose:light.dispose}
  }
  return {ctx,root,outer,hall,wet,unit,box,ball,cyl,rod,ring,turned,surface,paint,panel,label,halo,
    part,bind,shadow,solid,wall,tick,random,pick,ease,finish,light}
}
