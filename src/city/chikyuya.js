import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {assemble} from '../../studies/chikyuya/draw.js'
import {shell,F} from '../../studies/chikyuya/house.js'
import {entrance} from '../../studies/chikyuya/front.js'
import {roofline} from '../../studies/chikyuya/roof.js'
import {terraces} from '../../studies/chikyuya/balconies.js'
import {applyShadowFlags,createBuildingMaterial} from '../render/materials.js'

// Keep the study's two storeys and balconies. The town visits the exterior only.
export function chikyuya(environment){
  shell({open:false})
  roofline()
  entrance()
  terraces()
  const house=new T.Group()
  house.name='Chikyuya'
  const byMaterial=new Map()
  assemble().traverse(node=>{
    if(!node.isMesh)return
    const m=node.material
    if(!byMaterial.has(m))byMaterial.set(m,[])
    byMaterial.get(m).push(node.geometry)
  })
  for(const [m,parts] of byMaterial){
    const lit=m.emissive.getHex()!==0
    const material=createBuildingMaterial(environment,{
      map:m.map,alphaTest:m.alphaTest,vertexColors:true,roughness:m.roughness,metalness:m.metalness,
      surface:m.transparent?'glass':'paint',side:m.side,opacity:m.opacity,depthWrite:m.depthWrite,
      emissive:m.emissive,emissiveIntensity:lit?m.emissiveIntensity:0
    })
    const mesh=new T.Mesh(parts.length>1?mergeGeometries(parts):parts[0],material)
    applyShadowFlags(mesh,{cast:!m.transparent&&!m.alphaTest&&!lit},environment)
    house.add(mesh)
  }
  // Leave the doorway and the view through the centre of each sash clear.
  const curtains=[]
  for(const windowX of [-2.58,2.58])for(const side of [-1,1]){
    const cloth=new T.PlaneGeometry(1,1,24,5)
    const p=cloth.attributes.position
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i)+.5
      const fold=Math.cos(u*8*Math.PI)
      p.setXYZ(i,windowX+side*.302+u*(.5-.23*Math.sin(v*Math.PI)),1.152+v*1.9+fold*.012,F-.34+fold*.038)
    }
    cloth.computeVertexNormals()
    curtains.push(cloth)
  }
  const linen=createBuildingMaterial(environment,{surface:'fabric',color:0xc6af86,emissive:0xd7863c})
  if(linen.uniforms)linen.uniforms.uEmissiveIntensity=linen.uniforms.uLamps
  const drapes=new T.Mesh(mergeGeometries(curtains),linen)
  drapes.name='chikyuya-curtains'
  house.add(drapes)
  return house
}
