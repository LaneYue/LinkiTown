import * as T from 'three'
import {batch} from '../../studies/super-s/batch.js'
import {addFacade} from '../../studies/super-s/facade.js'
import {addSign} from '../../studies/super-s/sign.js'
import {addEnvelope,dockRoof,paving} from '../../studies/super-s/site.js'
import {addService,dockX} from '../../studies/super-s/service.js'
import {addInterior,centers,checkoutPoint} from '../../studies/super-s/interior.js'
import {addCounter} from '../../studies/super-s/checkout/counter.js'
import {createBuildingMaterial,applyShadowFlags} from '../render/materials.js'
import {createBatches} from '../render/instances.js'
import {floorShadow} from '../render/floor-shadow.js'

const rearZ=-24.8

// The town uses world-space sunlight instead of baking the study's subdivided slabs.
function simplify(group){
  group.traverse(node=>{
    if(!node.isMesh)return
    const g=node.geometry,m=node.material
    if(g.type==='BoxGeometry' && g.index.count>36 && !m.map){
      const {width,height,depth}=g.parameters
      node.geometry=new T.BoxGeometry(width,height,depth)
    }
    if(!m.map && !m.transparent && !m.emissive.getHex()){
      m.metalness=m.metalness>.15 ? .24 : 0
      m.roughness=m.metalness ? .42 : .78
    }
  })
}

// Preserve the shop's fluorescent light indoors even in the unlit night preset.
function indoorLight({geometry,material}){
  const {position,normal,color}=geometry.attributes
  const lit=material.emissive.getHex()>0
  for(let i=0;i<position.count;i++){
    const light=lit?1.72:(.75+.21*normal.getY(i)+.08*normal.getX(i)+.09*normal.getZ(i))*
      (.69+.31*T.MathUtils.smoothstep(position.getY(i),.03,.72))
    color.setXYZ(i,color.getX(i)*light,color.getY(i)*light,color.getZ(i)*light*.96)
  }
  return new T.MeshBasicMaterial({vertexColors:true,map:material.map,side:material.side})
}

// Keep the two open ends and the lit window occupied even at town-map scale.
function distantShop(env){
  const group=new T.Group()
  const {add,finish}=createBatches(group,env,{casts:false,building:true})
  const box=add(new T.BoxGeometry())
  box(dockX,1.64,-13.94,7.22,3.28,.18,0x78655a)
  box(dockX,.425,-14.68,7.22,.85,1.64,0xb5b3b5)
  for(const x of [dockX-3.48,dockX+3.48])box(x,1.64,-14.68,.26,3.28,1.64,0x78655a)
  for(const x of [dockX-5.94,dockX+5.94])box(x,1.75,-18.69,.16,3.50,.16,0x868888)
  box(0,1.8,-11.62,22.7,3.6,.09,0xe4dcc0,0,0,0,'emissive')
  box(0,3.6,-5.9,22.7,.09,11.5,0xeadfb8,0,0,0,'emissive')
  for(const x of centers){
    box(x,.95,x<1?-7.66:-6.17,1.4,1.9,x<1?3.68:6.66,0x819967)
    if(x<1){
      box(x,.55,-2.87,.89,1.1,2.68,0x97564d)
      box(x,2.47,-2.75,.46,.46,.16,0xc54138,0,0,0,'emissive')
    }
  }
  finish()
  return group
}

export function createMarketHouse({ground,objects,home}){
  const env=home.environment
  const shell=batch('super-s:street',group=>{
    addEnvelope(group,{rearZ,woven:false})
    addFacade(group,{open:true})
    addSign(group)
    dockRoof(group)
    simplify(group)
  })
  shell.position.y=.02
  objects.add(shell)
  const dock=batch('super-s:yard',group=>{
    addService(group)
    simplify(group)
  })
  // Yard equipment in the study sits 12 cm below the entrance.
  dock.position.y=.125
  for(const section of [shell,dock])for(const mesh of section.children){
    const m=mesh.material
    if(m.map){
      m.map.updateMatrix()
      mesh.geometry.attributes.uv.applyMatrix3(m.map.matrix)
    }
    const lamp=m.emissive.getHex()!==0
    mesh.material=createBuildingMaterial(env,{
      surface:m.transparent?'glass':'paint',vertexColors:true,map:m.map,
      side:m.side,opacity:m.opacity,roughness:m.roughness,metalness:m.metalness,
      alphaTest:m.alphaTest,emissive:m.emissive,emissiveMap:m.emissiveMap,
      emissiveIntensity:lamp?m.emissiveIntensity:0
    })
    applyShadowFlags(mesh,{cast:!m.alphaTest&&!lamp},env)
  }
  const tile=new T.PlaneGeometry(23.68,3.2)
  const map=paving('tile',23.68,3.2)
  map.updateMatrix()
  tile.attributes.uv.applyMatrix3(map.matrix)
  const apron=new T.Mesh(tile,createBuildingMaterial(env,{map,surface:'stone'}))
  apron.rotation.x=-Math.PI/2
  apron.position.set(0,.015,1.6)
  ground.add(apron)

  const store=batch('super-s:shop',group=>{
    addInterior(group,{compact:true})
    const lane=new T.Group()
    lane.position.set(...checkoutPoint(0,0,0))
    addCounter(lane)
    group.add(lane)
    simplify(group)
  })
  store.position.y=.02
  for(const mesh of store.children)mesh.material=indoorLight(mesh)
  floorShadow(store,0,[-11.35,-11.65,11.35,-.15])
  floorShadow(dock,-.12,[-11.35,-19,13,-15.5])
  const close=new T.Group()
  close.add(store,dock)
  const detail=new T.LOD()
  detail.addLevel(close,0)
  detail.addLevel(distantShop(env),52,.12)
  objects.add(detail)

  const blocks=[
    [-11.54,-15.55,11.54,-11.64],[-11.54,-11.64,-10.61,0],[10.61,-11.64,11.54,0],
    [-10.61,-11.64,10.61,-10.81],[-11.54,-.16,4.18,.21],[7.05,-.16,11.54,.21],
    [7.2,-1.04,8.9,-.46],[2.53,-1.05,3.91,-.5],[-2.83,.92,-1.76,1.3],
    [-13.65,rearZ,-13.51,-.23],[13.51,rearZ,13.65,-.23],[-13.58,rearZ-.07,dockX-.189,rearZ+.07],
    [-10.69,-15.84,-10.04,-15.5],[-8.82,-15.86,-7.66,-15.5],[-7.19,-16.6,-3.31,-15.5],
    [10.24,-18.04,10.34,-16.87],[8.50,-18.04,10.34,-17.95],
    [9.96,-16.42,11.03,-15.55],[9.42,-16.39,9.73,-16.08],
    [8.61,-15.93,9.13,-15.55],[7.81,-15.93,8.29,-15.55],
    [12.43,-15.76,12.71,-15.48],[12.43,-18.96,12.71,-18.55],[.55,-18.96,.85,-18.55]
  ]
  // The four short aisles leave a cross aisle behind the checkout lanes.
  for(const x of centers){
    blocks.push([x-.71,-9.5,x+.71,x<1?-5.82:-2.84])
    if(x<1)blocks.push([x-.45,-4.21,x+.45,-1.53])
  }
  const roofs=[
    {minX:-11.5,minZ:-15.5,maxX:11.5,maxZ:0,topY:5.02},
    {minX:-11.78,minZ:0,maxX:11.78,maxZ:2.73,topY:5.34},
    {minX:dockX-6.35,minZ:-18.95,maxX:dockX+6.35,maxZ:-15.5,topY:4.05}
  ]
  return {blocks,roofs}
}
