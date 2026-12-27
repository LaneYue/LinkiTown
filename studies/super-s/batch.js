import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Keep the sections editable in a DCC, but share a draw call for matching finishes.
export function batch(name,build){
  const group=new T.Group(), result=new T.Group(), buckets=new Map()
  build(group)
  group.updateMatrixWorld(true)
  result.name=name
  group.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material
    const key=m.map?m.uuid:[m.roughness,m.metalness,m.side,m.emissive.getHex(),m.emissiveIntensity,m.opacity].join(':')
    if(!buckets.has(key)){
      const shared=m.clone()
      shared.color.set(0xffffff);shared.vertexColors=true
      buckets.set(key,{geos:[],shared})
    }
    const g=o.geometry.clone().applyMatrix4(o.matrixWorld)
    const count=g.attributes.position.count
    if(!g.index)g.setIndex(Array.from({length:count},(_,i)=>i))
    if(!g.attributes.normal)g.computeVertexNormals()
    if(!m.map)g.deleteAttribute('uv')
    const color=new Float32Array(count*3)
    for(let j=0;j<count;j++)m.color.toArray(color,3*j)
    g.setAttribute('color',new T.BufferAttribute(color,3))
    buckets.get(key).geos.push(g)
  })
  for(const {geos,shared} of buckets.values()){
    const geo=mergeGeometries(geos)
    if(!geo)throw new Error('Cannot merge '+name)
    geo.computeBoundingBox()
    if(!Number.isFinite(geo.boundingBox.min.lengthSq()+geo.boundingBox.max.lengthSq()))throw new Error('Bad positions in '+name)
    result.add(new T.Mesh(geo,shared))
  }
  return result
}
