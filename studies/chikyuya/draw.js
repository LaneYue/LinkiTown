// All dimensions are in metres. Bake local transforms into one indexed mesh per finish and layer.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
export {T}
export const {cos,sin,PI,abs,sqrt}=Math, tau=2*PI, sides=[-1,1]
export const V=(...a)=>new T.Vector3(...a)
let seed=455619
export const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
export const pick=a=>a[Math.floor(rnd()*a.length)]
export const mix=(a,b,t)=>a+(b-a)*t
export const around=(n,fn)=>{for(let i=0;i<n;i++)fn(tau*i/n,i)}
export const tint=(m,s)=>({...(typeof m==='number'?plain(m):m),gain:(m.gain||1)*s})
export function canvas(w,h,fn){
  if(typeof document==='undefined')return new T.Texture()
  const c=document.createElement('canvas');c.width=w;c.height=h
  fn(c.getContext('2d'),w,h)
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=8
  return t
}
const mats=new Map(),flat=new Map()
export function finish(key,color,opt={},uv='natural'){
  if(!mats.has(key)){
    const m=new T.MeshStandardMaterial({roughness:.72,...opt,vertexColors:true})
    m.name=key;mats.set(key,m)
  }
  return {mat:mats.get(key),color:new T.Color(color),uv}
}
function plain(c){
  if(!flat.has(c))flat.set(c,finish('Enamel',c))
  return flat.get(c)
}
let frame=new T.Matrix4(),active
const layers=new Map(),Y=V(0,1,0)
function orientation(r){
  if(!r)return new T.Quaternion()
  if(r.isQuaternion)return r
  return new T.Quaternion().setFromEuler(new T.Euler(...(Array.isArray(r)?r:[0,r,0])))
}
export function at(x,y,z,rot,fn,scale=1){
  const prev=frame
  frame=prev.clone().multiply(new T.Matrix4().compose(V(x,y,z),orientation(rot),
    Array.isArray(scale)?V(...scale):V(scale,scale,scale)))
  fn()
  frame=prev
}
export function layer(name,fn){
  const prev=active
  if(!layers.has(name))layers.set(name,new Map())
  active=layers.get(name)
  fn()
  active=prev
}
function bucket(f){
  if(!active.has(f.mat))active.set(f.mat,{p:[],n:[],i:[],uv:[],rgb:[]})
  return active.get(f.mat)
}
const pos=V(),norm=V(),uAxis=new T.Matrix3(),matrix=new T.Matrix4()
export function put(g,x,y,z,w,h,d,finish,rot){
  const f=typeof finish==='number'?plain(finish):finish
  const b=bucket(f),offset=b.p.length/3
  matrix.compose(V(x,y,z),orientation(rot),V(w,h,d)).premultiply(frame)
  uAxis.getNormalMatrix(matrix)
  const {position:p,normal:n,uv}=g.attributes,hasUV=!!f.mat.map
  const metric=hasUV&&f.uv!=='natural',wood=f.uv==='wood'
  const gain=f.gain||1,{r,g:green,b:blue}=f.color
  const a=metric?rnd():0, c=metric?rnd():0
  for(let k=0;k<p.count;k++){
    pos.fromBufferAttribute(p,k)
    norm.fromBufferAttribute(n,k)
    if(metric){
      const X=pos.x*w,H=pos.y*h,Z=pos.z*d
      const nx=abs(norm.x),ny=abs(norm.y),nz=abs(norm.z)
      let U=X,B=H,l=w,j=h
      if(ny>nx&&ny>nz){B=Z;j=d}
      else if(nx>nz){U=Z;l=d}
      if(wood&&j>l)[U,B]=[B,U]
      const size=wood?1.6:f.uv
      b.uv.push(a+U/size,c+B/(wood?.78:size))
    }else if(hasUV)b.uv.push(uv.getX(k),uv.getY(k))
    pos.applyMatrix4(matrix)
    norm.applyNormalMatrix(uAxis)
    if(norm.lengthSq()<.9)throw Error("Bad normal "+g.type+" "+f.mat.name+" at "+pos.toArray())
    b.p.push(pos.x,pos.y,pos.z);b.n.push(norm.x,norm.y,norm.z)
    b.rgb.push(r*gain,green*gain,blue*gain)
  }
  const ix=g.index?.array
  for(let k=0;k<(ix?ix.length:p.count);k++)b.i.push(offset+(ix?ix[k]:k))
}
const cube=new T.BoxGeometry(), plane=new T.PlaneGeometry(),sphere=new T.SphereGeometry(1,12,8),small=new T.IcosahedronGeometry(1,0)
const cylCache=new Map()
export const box=(x,y,z,w,h,d,m,r)=>put(cube,x,y,z,w,h,d,m,r)
export const quad=(x,y,z,w,h,m,r)=>put(plane,x,y,z,w,h,1,m,r)
export const orb=(x,y,z,a,b,c,m,rot,low=false)=>put(low?small:sphere,x,y,z,a,b,c,m,rot)
export function soft(x,y,z,w,h,d,m,r=.018,rot){
  const g=new RoundedBoxGeometry(w,h,d,1,Math.min(w/2,h/2,d/2,r))
  put(g,x,y,z,1,1,1,m,rot)
}
export function cyl(x,y,z,r,h,m,top=r,n=16,rot){
  const k=n+'/'+(top/r)
  if(!cylCache.has(k))cylCache.set(k,new T.CylinderGeometry(top/r,1,1,n))
  put(cylCache.get(k),x,y,z,r,h,r,m,rot)
}
function span(a,b,fn){
  const v=V(...b).sub(V(...a)),l=v.length()
  if(l<.000001)return
  const q=new T.Quaternion().setFromUnitVectors(Y,v.normalize())
  fn((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,l,q)
}
export const rod=(a,b,r,m,end=r,n=8)=>span(a,b,(x,y,z,l,q)=>cyl(x,y,z,r,l,m,end,n,q))
export const beam=(a,b,w,d,m)=>span(a,b,(x,y,z,l,q)=>box(x,y,z,w,l,d,m,q))
export function tube(points,r,m,segs=18,closed=false,n=6){
  const path=new T.CatmullRomCurve3(points.map(a=>V(...a)),closed)
  put(new T.TubeGeometry(path,segs,r,n,closed),0,0,0,1,1,1,m)
}
export function ring(x,y,z,r,t,m,rot=[PI/2,0,0],n=28,arc=tau){
  put(new T.TorusGeometry(r,t,6,n,arc),x,y,z,1,1,1,m,rot)
}
export function turn(x,y,z,profile,m,n=20,r){
  const g=new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),n)
  put(g,x,y,z,1,1,1,m,r)
}
export function profile(points,z,depth,m,bevel=0){
  const s=new T.Shape(points.map(a=>new T.Vector2(...a)))
  const g=new T.ExtrudeGeometry(s,{depth:depth-2*bevel,bevelEnabled:bevel>0,bevelSegments:1,bevelSize:bevel,bevelThickness:bevel})
  put(g,0,0,z-depth/2+bevel,1,1,1,m)
}
export function surface(points,indices,uv,m){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv.flat(),2))
  g.setIndex(indices);g.computeVertexNormals()
  put(g,0,0,0,1,1,1,m)
}
export function assemble(){
  const model=new T.Group()
  model.name='Chikyuya'
  for(const [name,buckets] of layers){
    const section=new T.Group();section.name=name;model.add(section)
    for(const [mat,b] of buckets){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(b.p,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3))
      if(b.uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2))
      g.setAttribute('color',new T.Float32BufferAttribute(b.rgb,3))
      g.setIndex(b.i);g.computeBoundingBox()
      if(!Number.isFinite(g.boundingBox.min.lengthSq()+g.boundingBox.max.lengthSq()))throw Error('Bad coordinates: '+name+'/'+mat.name)
      const mesh=new T.Mesh(g,mat);mesh.name=name+'_'+mat.name;section.add(mesh)
      buckets.delete(mat)
    }
  }
  layers.clear()
  return model
}
