// Small shop-local joinery helpers. Rigid details merge by actual surface:
// a tea strainer, 20 hangers or a drawer do not each cost a draw per screw.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export function roomCraft(ctx){
  const mats=new Map()
  const make=(color,kind='paint')=>{
    const key=kind+'/'+color
    if(mats.has(key))return mats.get(key)
    const m=new T.MeshBasicMaterial({color,vertexColors:true,side:T.DoubleSide})
    m.userData.craftKind=kind
    if(kind!=='glow')ctx.lighting?.finish?.(m,kind)
    mats.set(key,m);return m
  }
  function group(parent,x=0,y=0,z=0,name=''){
    const g=new T.Group();g.name=name;g.position.set(x,y,z);parent?.add(g);return g
  }
  function mesh(parent,g,c,x,y,z,k){
    const ns=g.getAttribute('normal'),p=g.getAttribute('position'),attr=new Float32Array(p.count*3)
    for(let i=0;i<p.count;i++){
      const q=k==='glow'?1:.76+.16*Math.max(0,ns.getY(i))+.095*Math.max(0,ns.getZ(i))+.055*Math.max(0,ns.getX(i))
      attr.set([q,q,q],i*3)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(attr,3))
    const obj=new T.Mesh(g,make(c,k));obj.position.set(x,y,z);parent?.add(obj);return obj
  }
  const box=(p,x,y,z,w,h,d,c,k)=>mesh(p,new T.BoxGeometry(w,h,d),c,x,y,z,k)
  const rnd=(p,x,y,z,w,h,d,r,c,k)=>mesh(p,new RoundedBoxGeometry(w,h,d,1,r),c,x,y,z,k)
  const cylinder=(p,x,y,z,top,bottom,h,c,k='paint',s=16)=>mesh(p,new T.CylinderGeometry(top,bottom,h,s),c,x,y,z,k)
  const lathe=(p,x,y,z,profile,c,k='paint',s=20)=>mesh(p,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),s),c,x,y,z,k)
  const tube=(p,points,r,c,k='iron',s=12)=>mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(q=>new T.Vector3(...q))),s,r,5,false),c,0,0,0,k)
  function batch(parent){
    const bins=new Map()
    for(const p of [...parent.children]){
      if(!p.isMesh||p.userData.bound||p.userData.animated||!p.material.userData.craftKind)continue
      const kind=p.material.userData.craftKind,bin=bins.get(kind)||[]
      bins.set(kind,bin);p.updateMatrix()
      const g=p.geometry.index?p.geometry.toNonIndexed():p.geometry
      g.applyMatrix4(p.matrix)
      const col=g.attributes.color,cc=p.material.color
      for(let j=0;j<col.count;j++)col.setXYZ(j,col.getX(j)*cc.r,col.getY(j)*cc.g,col.getZ(j)*cc.b)
      if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(col.count*2),2))
      bin.push(g);if(g!==p.geometry)p.geometry.dispose();parent.remove(p)
    }
    for(const [k,bin] of bins){
      const g=mergeGeometries(bin);bin.forEach(q=>q.dispose())
      const m=new T.Mesh(g,make(0xffffff,k));m.name='joinery-'+k;parent.add(m)
    }
  }
  function bind(mesh,id,use,r=2.4,boxSpec=null,enabled=()=>true){
    mesh.name='r7-'+id;mesh.userData.bound=true
    const realRay=mesh.raycast.bind(mesh)
    const inv=new T.Matrix4(),ray=new T.Ray(),at=new T.Vector3()
    const bounds=boxSpec&&new T.Box3(new T.Vector3(...boxSpec[0]),new T.Vector3(...boxSpec[1]))
    mesh.raycast=(rc,out)=>{
      if(!enabled())return
      realRay(rc,out)
      if(!bounds)return
      ray.copy(rc.ray).applyMatrix4(inv.copy(mesh.matrixWorld).invert())
      if(!ray.intersectBox(bounds,at))return
      at.applyMatrix4(mesh.matrixWorld)
      const distance=at.distanceTo(rc.ray.origin)
      if(distance>=rc.near&&distance<=rc.far)out.push({distance,point:at.clone(),object:mesh})
    }
    ctx.interact(mesh,use,r);return mesh
  }
  return {group,mesh,box,rnd,cylinder,lathe,tube,batch,bind,make}
}
