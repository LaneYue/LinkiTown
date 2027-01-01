import {finishMasonry} from './masonry.js'
import * as T from 'three'
import {R} from '../runtime/physics/index.js'
import {createBatches} from '../render/instances.js'
import {RADIUS} from './shop.js'
import {EAST_ROAD} from './layout.js'
import {createMarketHouse} from './market-house.js'
import {createForecourt} from './forecourt.js'
import {createMeshBuilder} from '../render/mesh-builder.js'
import {buildOrganicTree,buildHydrangeaBush,buildGroundcover} from './craft.js'
import {cedarSeat} from './hill-garden.js'
import {makeAshlarFlagstoneTexture,makeWetAsphaltTexture,STONE_SCALE,tilePlane} from './ground-textures.js'
import {createWetMaterial} from './wet-shader.js'
import {addFingerpost} from './signposts.js'

// A short bend lines up the main street with the car park, clear of the pedestrian crossing.
function approach({ground,objects,home},width){
  const center=z=>-2.3*T.MathUtils.smoothstep(24-z,0,7.1)
  // A wider legacy street tapers before the island, independently of the bend.
  const span=z=>T.MathUtils.lerp(width,EAST_ROAD,T.MathUtils.smoothstep(24-z,0,3.1))
  const pavers=makeAshlarFlagstoneTexture({tone:'plaza'})
  const walk=new T.Mesh(new T.PlaneGeometry(31.6,7.1),createWetMaterial(home,pavers,true))
  tilePlane(walk.geometry,0,20.45,STONE_SCALE)
  finishMasonry(walk)
  walk.rotation.x=-Math.PI/2
  walk.position.set(0,.005,20.45)
  const strip=new T.PlaneGeometry(width,7.1,1,28).rotateX(-Math.PI/2)
  const p=strip.attributes.position
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i)+20.45
    p.setX(i,p.getX(i)*span(z)/width+center(z))
  }
  const road=new T.Mesh(strip,createWetMaterial(home,makeWetAsphaltTexture(),false))
  road.position.set(0,.012,20.45)
  ground.add(walk,road)

  const {add,finish}=createBatches(objects,home.environment)
  const box=add(new T.BoxGeometry())
  for(let i=-3;i<=3;i++)box(-1.81+i*.694,.019,19.01,.364,.01,1.76,0xbebdb3)
  for(let i=0;i<18;i++){
    const z=17.1+i*.394
    box(5.615,.013,z,.376,.016,.382,0xb58237)
    for(const dx of [-.115,0,.115])box(5.615+dx,.024,z,.033,.008,.31,0xd4a344)
  }
  const blocks=[]
  const b=createMeshBuilder(objects,home.environment,{cellSize:32,clock:home.clock,wind:home.wind})
  // The island sits between the bend and the yellow walking strip. Only the
  // crown reaches over the street, revealing the entrance as the player turns.
  b.withFrame({x:3.21,y:.006,z:21.4,ry:.34,sx:.87,sz:1.38},()=>{
    b.lathe([[.98,0,.46],[1,.05,.71],[1,.27],[.96,.31],[.81,.31],[.78,.225]],24,
      {color:0x424750,surface:'stone'})
    b.lathe([[.82,.232],[.59,.265],[0,.27]],24,{color:0x50412f,surface:'paint'})
  })
  blocks.push([2.35,20.45,3.74,21.03],[2.38,21.03,4.04,21.81],[2.8,21.81,4.14,22.43],
    [2.55,20.11,3.27,20.45],[3.27,22.43,3.94,22.69])
  b.withFrame({x:3.51,y:.25,z:21.4,sx:.78},()=>{
    buildOrganicTree(b,0,0,0,{height:5.04,trunkRadius:.191,leanX:.91,seed:593})
  })
  for(const z of [20.89,21.89]){
    b.tube([[3.19,.25,z],[3.82,1.82,21.41]],.031,6,{color:0x6e5335,surface:'wood'})
  }
  // The parking marker faces the approaching street. The entrance opens
  // past it, while the return footpath stays on the far side of the bed.
  b.withFrame({x:2.96,y:1.71,z:21.77},()=>{
    const enamel={color:0xe0e6db,surface:'paint'}
    b.bevelBox(0,-.767,0,.061,1.39,.064,{color:0x46505a,surface:'iron'})
    b.bevelBox(0,0,0,.876,.56,.068,{...enamel,bevel:.018})
    b.bevelBox(0,0,.036,.826,.51,.012,{color:0x1f4d82,surface:'paint'})
    const shape=pts=>b.tube(pts.map(([x,y])=>[x,y,.051]),.032,6,{...enamel,capTop:true,capBottom:true})
    shape([[-.35,0],[-.04,0]])
    shape([[-.218,.125],[-.35,0],[-.218,-.125]])
    shape([[.093,-.173],[.093,.161],[.239,.161],[.294,.131],[.313,.073],[.298,.017],[.246,-.019],[.093,-.019]])
  })
  buildHydrangeaBush(b,3.61,.25,22.04,{radius:.6,seed:218})
  buildHydrangeaBush(b,2.84,.25,20.74,{radius:.53,seed:215})
  for(const [x,z] of [[2.77,21.49],[3.62,21.16],[3.07,21.94]])buildGroundcover(b,x,.25,z,.41,211+Math.round(52*z))
  // Keep the crossing open at the ends of the low stone gutters.
  for(const side of [-1,1])for(const [z0,z1] of [[16.93,17.82],[20.14,24]]){
    for(const [offset,w,y,color] of [[.087,.17,.019,0x494e53],[-.19,.083,.022,0xb4b2a3]]){
      b.grid(16,1,{color,surface:'paint',flip:side<0},(u,v,o)=>{
        o.z=T.MathUtils.lerp(z0,z1,u)
        o.x=center(o.z)+side*(span(o.z)*.5+offset+w*(v-.5))
        o.y=y
      })
    }
  }
  for(const side of [-1,1]){
    for(let j=-2;j<=2;j++){
      const z=19.01+j*.34
      box(center(z)+side*(span(z)/2+.325),.015,z,.29,.017,.362,0xb98740,0,.34)
    }
  }
  // One widening bed follows the turn and separates the footpath to the hill.
  for(let i=0;i<11;i++){
    const x=-5.86-i*.61,d=1.34+1.08*Math.sin((i+1)*.28)
    b.bevelBox(x,.123,23.9-d/2,.618,.252,d,{color:0x74777a,surface:'stone',bevel:.047})
    box(x,.258,23.88-d/2,.614,.025,d-.22,0x435139)
    blocks.push([x-.31,23.9-d,x+.31,23.9])
  }
  buildOrganicTree(b,-7.24,.245,22.69,{height:7.18,trunkRadius:.25,leanX:.84,seed:259})
  addFingerpost(objects,box,-6.46,.23,23.59,0,'← 地球屋')
  for(const [x,z] of [[-6,23.07],[-6.65,22.51],[-8.45,22.51],[-9.86,23.08]])
    buildHydrangeaBush(b,x,.24,z,{radius:.82,seed:Math.round(12*x+143)})
  for(let i=0;i<15;i++)for(const z of [18.13,20.98])box(-15.46+i*.71,.018,z,.69,.012,.13,0x796d60)
  buildOrganicTree(b,11,.005,20.3,{height:5.4,planted:true,seed:251})
  for(const x of [9.69,12.31])buildHydrangeaBush(b,x,.005,20.3,{radius:.77,planted:true,seed:Math.round(x*8)})
  blocks.push([9.05,19.55,12.95,21.05])
  b.withFrame({x:11,y:.005,z:21.49},()=>cedarSeat(b))
  blocks.push([9.83,21.21,12.17,21.77])
  b.finish()
  // Continue the north-bank guardrail past the forecourt, leaving the lane behind the store open.
  for(let i=0;i<=26;i++)box(15.72,.51,24-1.99*i,.09,1.02,.09,0x293747)
  for(const y of [.33,.71,1])for(const z of [11.06,-14.82])
    box(15.72,y,z,.095,.071,25.88,y===1?0x744630:0x384458)
  finish()
  return blocks
}

export function createMarket(root,site,home){
  const ground=new T.Group(),objects=new T.Group()
  root.position.set(site.x,0,site.z)
  root.rotation.y=site.yaw
  root.add(ground,objects)
  const scene={ground,objects,home}
  const house=createMarketHouse(scene)
  const yard=createForecourt(scene)
  const street=approach(scene,site.approachWidth)

  // One west-facing transform for the meshes, Rapier shapes, walk limits and rain.
  const worldBounds=([left,back,right,front])=>[site.x-front,site.z+left,site.x-back,site.z+right]
  const blocks=[...house.blocks,...yard.blocks,...street].map(worldBounds)
  const roofs=house.roofs.map(r=>{
    const [minX,minZ,maxX,maxZ]=worldBounds([r.minX,r.minZ,r.maxX,r.maxZ])
    return {minX,minZ,maxX,maxZ,topY:r.topY}
  })
  function canWalk(x,z){
    if(x>site.maxX-1.4 || z>site.maxZ-.33-RADIUS)return false
    return !blocks.some(([l,n,r,s])=>x>l-RADIUS && x<r+RADIUS && z>n-RADIUS && z<s+RADIUS)
  }
  function loadColliders(physics,scope){
    function solid(l,n,r,s,y,height){
      const part=physics.body({type:'fixed',position:{x:(l+r)/2,y,z:(n+s)/2},
        shape:new R.Cuboid((r-l)/2,height/2,(s-n)/2)})
      scope.onDispose(part.dispose)
    }
    solid(site.minX,site.minZ,site.maxX,site.maxZ,-.245,.5)
    for(const [l,n,r,s] of blocks)solid(l,n,r,s,1,2)
  }
  return {ground,roofs,canWalk,loadColliders}
}
