import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {assemble} from '../../studies/chikyuya/draw.js'
import {shell,F,low} from '../../studies/chikyuya/house.js'
import {entrance} from '../../studies/chikyuya/front.js'
import {roofline} from '../../studies/chikyuya/roof.js'
import {terraces} from '../../studies/chikyuya/balconies.js'
import {showroom,parlour} from '../../studies/chikyuya/shop.js'
import {atelier} from '../../studies/chikyuya/workshop.js'
import {floorShadow} from '../render/floor-shadow.js'
import {applyShadowFlags,createBuildingMaterial} from '../render/materials.js'

// Static fittings use local lamp light, independent of wet outdoor surfaces.
// Positions are in the study's coordinates, so moving the district moves the light too.
const lamps=[
  [-.82,2.36,1.73],[-3.25,1.51,2.43],[2.75,1.41,3.72],
  [-.6,2.18,-2.73],[-3.05,.75,-1.69],
  [-.52,low+2.29,-1.24],[.29,low+2.29,2.22],[2.36,low+2.29,3.2]
]
function roomMaterial({geometry,material:m}){
  const {position,normal,color}=geometry.attributes
  const lit=m.emissive.getHex()!==0
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    const nx=normal.getX(i),ny=normal.getY(i),nz=normal.getZ(i)
    let warm=0
    for(const [lx,ly,lz] of lamps){
      if((y<-.35)!==(ly<-.35))continue
      const dx=lx-x,dy=ly-y,dz=lz-z,d2=dx*dx+dy*dy+dz*dz
      const diffuse=Math.max(0,(dx*nx+dy*ny+dz*nz)/Math.sqrt(d2+.01))
      warm+=(.32+1.16*diffuse)/(.72+d2)
    }
    const sky=.47+.16*ny+.09*nz+.12*T.MathUtils.smoothstep(Math.abs(z),2.6,4.3)
    const ao=.62+.38*T.MathUtils.smoothstep(y<-.35?y-low:y,0,.56)
    const shine=m.metalness>.25?1.45:1
    const gain=lit?m.emissiveIntensity:0
    color.setXYZ(i,color.getX(i)*ao*(sky+warm*1.68)*shine+m.emissive.r*gain,
      color.getY(i)*ao*(sky+warm*1.12)*shine+m.emissive.g*gain,
      color.getZ(i)*ao*(sky+warm*.65)*shine+m.emissive.b*gain)
  }
  return new T.MeshBasicMaterial({vertexColors:true,map:m.map,side:m.side,alphaTest:m.alphaTest,
    transparent:m.transparent,opacity:m.opacity,depthWrite:m.depthWrite})
}

function furnishedRooms(){
  showroom()
  parlour()
  atelier()
  const rooms=assemble()
  rooms.name='chikyuya-interior'
  rooms.traverse(node=>{
    if(node.isMesh)node.material=roomMaterial(node)
  })
  floorShadow(rooms,0,[-3.9,-4.42,3.9,4.42])
  floorShadow(rooms,low,[-3.9,-4.42,3.9,4.42])
  return rooms
}

export function chikyuya(environment){
  shell()
  roofline()
  entrance()
  terraces()
  const house=new T.Group()
  house.name='Chikyuya'
  const byMaterial=new Map()
  assemble().traverse(node=>{
    if(!node.isMesh)return
    if(['ShopFloor','WorkshopFloor','Staircase','Ceiling'].includes(node.parent.name)){
      house.add(new T.Mesh(node.geometry,roomMaterial(node)))
      return
    }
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
  // The original window displays include curtains. Only use the simplified
  // glowing drapes once the small fittings are too far away to see.
  const detail=new T.LOD()
  detail.addLevel(furnishedRooms(),0)
  detail.addLevel(drapes,24,.12)
  house.add(detail)
  return house
}
