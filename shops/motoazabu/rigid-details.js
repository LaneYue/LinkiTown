// Pack only explicitly identified, opaque, rigid siblings with *the same*
// material and render state. Never flatten a movable parent, a collider or
// a target; the parent's transform keeps working for a door, shoe or lamp.
import {Mesh} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export function batchRepeatedDetails(root,names){
 const parents=[]
 root.traverse(p=>{if(p.children.length)parents.push(p)})
 for(const parent of parents){
  const bins=new Map()
  for(const o of parent.children){
   if(!o.isMesh||o.children.length||!names.has(o.name)||!o.visible||Array.isArray(o.material)||o.material.transparent)continue
   const key=[o.name,o.material.uuid,o.castShadow,o.receiveShadow,o.renderOrder,o.layers.mask,o.frustumCulled,!!o.geometry.index].join(':')
   const bin=bins.get(key)??[];bin.push(o);bins.set(key,bin)
  }
  for(const os of bins.values()){
   if(os.length<2)continue
   const parts=os.map(o=>{o.updateMatrix();return o.geometry.clone().applyMatrix4(o.matrix)})
   const joined=mergeGeometries(parts,false)
   parts.forEach(g=>g.dispose())
   if(!joined)continue
   const first=os[0],mesh=new Mesh(joined,first.material)
   mesh.name=first.name;mesh.castShadow=first.castShadow;mesh.receiveShadow=first.receiveShadow
   mesh.renderOrder=first.renderOrder;mesh.layers.mask=first.layers.mask;mesh.frustumCulled=first.frustumCulled
   joined.computeBoundingSphere()
   for(const o of os){parent.remove(o);o.geometry.dispose()}
   parent.add(mesh)
  }
 }
}
