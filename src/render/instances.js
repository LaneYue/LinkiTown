import * as T from 'three'
import {finishes,surfaceMaterial} from './surface.js'
import {createBuildingBatchedMaterial,resolveFinishId,applyShadowFlags} from './materials.js'
import {sunLayer,invalidateSunMap} from './sun.js'

// Each builder owns its palette. The same RGB value in another district need
// not represent the same material. A part can override its palette entry.
export function palette(entries){
  const tags=new Map()
  for(const [name,colors] of Object.entries(entries)){
    const id=Object.hasOwn(finishes,name)?finishes[name]:resolveFinishId(name)
    for(const color of colors)tags.set(color,id)
  }
  return tags
}

export function createBatches(parent,environment,{
  tags,lanterns,casts=true,receives=true,building=false,transparent=false,opacity=1,side=T.FrontSide,
  legacy=[1.2,.42,.92,.64]
}={}){
  const parts=new Map(),transform=new T.Object3D()
  const add=geometry=>(x,y,z,w,h,d,rgb,rx=0,ry=0,rz=0,kind)=>{
    transform.position.set(x,y,z)
    transform.scale.set(w,h,d)
    transform.rotation.set(rx,ry,rz)
    transform.updateMatrix()
    if(!parts.has(geometry))parts.set(geometry,[])
    const explicit=typeof kind==='string'?resolveFinishId(kind):kind
    const surface=explicit??tags?.get(rgb)??(geometry.type==='IcosahedronGeometry'?finishes.leaf:finishes.paint)
    parts.get(geometry).push([transform.matrix.clone(),new T.Color(rgb),surface])
  }
  function finish(){
    if(!parts.size)return []
    const material=building
      ?createBuildingBatchedMaterial(environment,{receiveShadow:receives,transparent,opacity,side})
      :(environment?surfaceMaterial(environment,{lanterns}):new T.MeshBasicMaterial({vertexColors:true}))
    const meshes=[]
    for(const [geometry,list] of parts){
      const batchGeometry=new T.BufferGeometry().copy(geometry)
      if(environment){
        batchGeometry.setAttribute('surface',new T.InstancedBufferAttribute(Float32Array.from(list,item=>item[2]),1))
      }else{
        const n=batchGeometry.attributes.normal,colors=[]
        for(let j=0;j<n.count;j++){
          const v=legacy[n.getY(j)>.55?0:n.getY(j)<-.55?1:n.getZ(j)>.4?2:3]
          colors.push(v,v,v)
        }
        batchGeometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      }
      const group=new T.InstancedMesh(batchGeometry,material,list.length)
      if(building){
        applyShadowFlags(group,{cast:casts,receive:receives,dynamic:!casts},environment)
      }else if(environment&&casts){
        group.layers.enable(sunLayer)
        invalidateSunMap(environment)
      }
      list.forEach(([m,c],i)=>{
        group.setMatrixAt(i,m)
        group.setColorAt(i,c)
      })
      parent.add(group)
      meshes.push(group)
    }
    parts.clear()
    return meshes
  }
  return {add,finish}
}
