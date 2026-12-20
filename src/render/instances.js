import * as T from 'three'
import {finishes,surfaceMaterial} from './surface.js'
import {sunLayer} from './sun.js'

// Each builder owns its palette. The same RGB value in another district need
// not represent the same material. A part can override its palette entry.
export function palette(entries){
  const tags=new Map()
  for(const [name,colors] of Object.entries(entries))
    for(const color of colors)tags.set(color,finishes[name])
  return tags
}

export function createBatches(parent,environment,{
  tags,lanterns,casts=true,legacy=[1.2,.42,.92,.64]
}={}){
  const parts=new Map(),transform=new T.Object3D()
  const add=geometry=>(x,y,z,w,h,d,rgb,rx=0,ry=0,rz=0,kind)=>{
    transform.position.set(x,y,z)
    transform.scale.set(w,h,d)
    transform.rotation.set(rx,ry,rz)
    transform.updateMatrix()
    if(!parts.has(geometry))parts.set(geometry,[])
    const surface=kind??tags?.get(rgb)??(geometry.type==='IcosahedronGeometry'?finishes.leaf:finishes.paint)
    parts.get(geometry).push([transform.matrix.clone(),new T.Color(rgb),surface])
  }
  function finish(){
    if(!parts.size)return
    const material=environment?surfaceMaterial(environment,{lanterns}):new T.MeshBasicMaterial({vertexColors:true})
    for(const [geometry,list] of parts){
      if(environment){
        geometry.setAttribute('surface',new T.InstancedBufferAttribute(Float32Array.from(list,item=>item[2]),1))
      }else{
        const n=geometry.attributes.normal,colors=[]
        for(let j=0;j<n.count;j++){
          const v=legacy[n.getY(j)>.55?0:n.getY(j)<-.55?1:n.getZ(j)>.4?2:3]
          colors.push(v,v,v)
        }
        geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      }
      const group=new T.InstancedMesh(geometry,material,list.length)
      if(environment&&casts)group.layers.enable(sunLayer)
      list.forEach(([m,c],i)=>{
        group.setMatrixAt(i,m)
        group.setColorAt(i,c)
      })
      parent.add(group)
    }
    parts.clear()
  }
  return {add,finish}
}
