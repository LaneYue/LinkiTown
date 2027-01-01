import {createScope} from '../../core/runtime.js'
import {R,createPhysics} from '../physics/index.js'
import {RADIUS,SIDE,SIDEWALK} from '../../city/shop.js'
import {address,toWorld,sidewalkBounds,CURB,EAST_CURB,HILL_CURB} from '../../city/layout.js'
import {createPlayer} from './controller.js'

const insideHome=p=>p.x>-6.55 && p.x<2.85 && p.z> -6.2 && p.z<.62
const doorX=-.725,doorZ=.62
const roadZ=7.55

// This predicate also covers the street boundary and v1 shop floor plans.
// The Rapier capsule can slide, but it cannot cut a corner that v1 forbids.
export function canPass(street,obstacles,x,z,opening,feet){
  if(!street.canWalk(x,z,feet))return false
  if(Math.abs(x)>=SIDE/2+RADIUS || Math.abs(z)>=SIDE/2+RADIUS)return true
  const offset=Math.abs(x-doorX)
  if(Math.abs(z-doorZ)<.04+RADIUS && offset<1.1+RADIUS && offset+RADIUS>opening)return false
  return !obstacles.some(({min,max})=>x>min.x && x<max.x && z>min.z && z<max.z)
}

// Stay on the flat road, clear of each street's curb. Prefer the entrance
// line so holding W after landing still takes the player through the door.
function roadSpawn(street,obstacles,plot){
  if(plot.spawn && canPass(street,obstacles,plot.spawn.x,plot.spawn.z,0))return plot.spawn
  const entrance=plot.lot===0?doorX:0
  const curb=plot.sharedStreet?(plot.tier==='hill'?HILL_CURB:EAST_CURB):CURB
  for(let dx=0;dx<SIDE/2;dx+=.5){
    for(const x of dx?[entrance-dx,entrance+dx]:[entrance]){
      if(Math.abs(x)>SIDE/2-RADIUS)continue
      for(let z=roadZ;z>=curb+RADIUS;z-=.5){
        const at=toWorld(plot,x,z)
        if(canPass(street,obstacles,at.x,at.z,0))return {...at,yaw:plot.yaw}
      }
    }
  }
}

// A walking session owns its simulation. Only neighbours supply colliders.
// V1 rectangles already include a player margin, removed once for Rapier.
export function createWalk(ctx,street,home){
  const origin=street.layout?.byLot?.get(0)??address({lot:0})
  const start=street.plot??{...address({lot:street.lot}),x:street.x}
  let landing=roadSpawn(street,home.obstacles,start)
  if(!landing && street.lot!==0){
    street.setLot?.(0)
    landing=roadSpawn(street,home.obstacles,origin)
  }
  const physics=createPhysics(ctx)
  const tiles=new Map()
  let opening=0
  const spawnX=landing?.x??doorX,spawnZ=landing?.z??roadZ
  const spawnY=street.groundHeightAt?.(spawnX,spawnZ)??((start.y??0)+.005)
  const player=createPlayer(ctx,physics,{
    spawn:{x:doorX,z:roadZ,pitch:.025,...landing,y:spawnY},
    canWalk:(x,z,feet)=>canPass(street,home.obstacles,x,z,opening,feet)
  })
  function load(lot,walls,shop,plot){
    const scope=createScope('physics:'+lot)
    const tile={scope,walls,shop,seen:true}
    if(plot.terrainCell && street.loadTerrainColliders){
      street.loadTerrainColliders(physics,scope,plot.col,plot.row)
      tiles.set(lot,tile)
      return
    }
    const baseY=plot.y??0
    function box(x,y,z,hx,hy,hz,type='fixed'){
      const position={...toWorld(plot,x,z),y:baseY+y}
      const shape=plot.sin?new R.Cuboid(hz,hy,hx):new R.Cuboid(hx,hy,hz)
      const part=physics.body({position,shape,type})
      scope.onDispose(part.dispose)
      return part.body
    }
    // A continuous road, a 15 cm curb, and a second step at the original door.
    const spanX=plot.span?.[0]??1
    const centerX=(spanX-1)*SIDE/2
    if(plot.sharedStreet)for(const {col,row} of plot.occupiedCells){
      street.loadTerrainColliders(physics,scope,col,row)
    }
    box(centerX,-.245,0,spanX*8,.25,8)
    if(lot===0){
      box(-1.65,SIDEWALK/2,-2.18,6.35,SIDEWALK/2,5.82)
      box(-1.85,.217,-2.79,4.7,.057,3.41)
      tile.doors=[-1,1].map(s=>box(doorX+s*.546,1.47,doorZ,.542,1.18,.04,'kinematic'))
      // Home decorations are baked meshes. Use their actual collision bounds,
      // not the tessellated visual geometry, and skip nested footprints.
      const obstacles=[...home.obstacles].sort((a,b)=>area(b)-area(a))
      const kept=[]
      for(const b of obstacles){
        const {min,max}=b
        if(kept.some(a=>a.min.x<=min.x && a.min.z<=min.z && a.max.x>=max.x && a.max.z>=max.z))continue
        kept.push(b)
        box((min.x+max.x)/2,1,(min.z+max.z)/2,
          Math.max(.001,(max.x-min.x)/2-RADIUS),1,Math.max(.001,(max.z-min.z)/2-RADIUS))
      }
    }else if(!plot.empty){
      const {left,right,edge}=sidewalkBounds(plot,street.alleys)
      box((left+right)/2,SIDEWALK/2,(CURB-edge)/2,(right-left)/2,SIDEWALK/2,(CURB+edge)/2)
      for(const {x,z,w,d} of walls)box(x,1,z,w-RADIUS,1,d-RADIUS)
      for(const [x,z,X,Z] of shop?.blocks??[])box((x+X)/2,1,(z+Z)/2+(plot.advance??0),(X-x)/2,1,(Z-z)/2)
    }
    for(const {center:at,half} of shop?.cuboids??[]){
      box(at.x,SIDEWALK+at.y,at.z+(plot.advance??0),half.x,half.y,half.z)
    }
    tiles.set(lot,tile)
  }
  function area({min,max}){return (max.x-min.x)*(max.z-min.z)}
  function visit(lot,walls,shop,plot){
    const tile=tiles.get(lot)
    if(tile && tile.walls===walls && tile.shop===shop)tile.seen=true
    else{
      tile?.scope.dispose()
      load(lot,walls,shop,plot??address({lot}))
    }
  }
  const {pose,prev}=player
  const viewPose={x:pose.x,y:pose.y,z:pose.z,yaw:pose.yaw,pitch:pose.pitch,rest:null}
  function syncViewPose(alpha){
    viewPose.x=prev.x+(pose.x-prev.x)*alpha
    viewPose.y=prev.y+(pose.y-prev.y)*alpha
    viewPose.z=prev.z+(pose.z-prev.z)*alpha
    viewPose.yaw=prev.yaw+(pose.yaw-prev.yaw)*alpha
    viewPose.pitch=pose.pitch
    viewPose.rest=pose.rest
  }
  function update(frame,motion){
    const {x,z}=player.pose
    if(Math.abs(x)<=SIDE*1.5 && Math.abs(z)<=SIDE*1.5)visit(0,undefined,undefined,origin)
    for(const [lot,tile] of tiles){
      if(tile.seen)tile.seen=false
      else{
        tile.scope.dispose()
        tiles.delete(lot)
      }
    }
    const shop=tiles.get(street.lot)?.shop
    if(shop?.restView&&(motion.x||motion.z||motion.turn))shop.stand()
    player.pose.rest=shop?.restView
    const lastX=viewPose.x,lastZ=viewPose.z
    physics.update(frame,dt=>{
      const p=player.pose
      const near=Math.abs(p.x-doorX)<1.55 && Math.abs(p.z-doorZ)<1.7
      opening=Math.max(0,Math.min(.92,opening+dt*(near?2.3:-1.35)))
      tiles.get(0)?.doors.forEach((door,i)=>{
        door.setNextKinematicTranslation({x:doorX+(i?1:-1)*(.546+opening),y:1.47,z:doorZ})
      })
      player.step(dt,motion,insideHome(p)?1.83:2.4)
    })
    syncViewPose(physics.alpha)
    const distance=Math.hypot(viewPose.x-lastX,viewPose.z-lastZ)
    return {distance,opening,inside:insideHome(player.pose)}
  }
  ctx.onDispose(()=>{
    for(const tile of tiles.values()){
      tile.shop?.stand?.()
      tile.scope.dispose()
    }
    tiles.clear()
  })
  function look(yaw,pitch){
    const rest=player.pose.rest
    if(!rest)return player.look(yaw,pitch)
    rest.yaw+=yaw
    rest.pitch=Math.max(-1.48,Math.min(1.48,rest.pitch+pitch))
  }
  function teleport(x,z,yaw=player.pose.yaw,pitch){
    tiles.get(street.lot)?.shop?.stand?.()
    player.pose.rest=null
    const targetY=street.groundHeightAt?.(x,z)??((street.layout?.atWorld?.(x,z)?.y??0)+.005)
    street.preloadNeighborhood?.(x,z,visit)
    if(Math.abs(x)<=SIDE*1.5 && Math.abs(z)<=SIDE*1.5)visit(0,undefined,undefined,origin)
    const destPlot=street.layout?.atWorld?.(x,z)
    street.setLot?.(destPlot?.lot??0)
    player.teleport(x,targetY,z,yaw,pitch)
    syncViewPose(1)
    return {x,y:targetY,z,yaw}
  }
  const body={position:player.pose}
  return {visit,update,look,teleport,pose:player.pose,viewPose,body}
}

// Keep lot selection and shop triggers on the physical player. The view
// camera can move independently when a player uses a seat or bed.
export function updateStreet(street,walk,frame,input,eye){
  const {time,dt,rain}=frame
  street.prepare(time,walk?.body,walk?.visit)
  let movement
  if(walk && input){
    movement=walk.update(frame,input.motion())
    eye(walk.viewPose,dt,movement.distance)
  }
  street.updateShops(time,dt,walk?.body,rain)
  return movement
}
