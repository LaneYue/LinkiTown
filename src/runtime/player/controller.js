import {R} from '../physics/index.js'

// Pose is in world metres at the player's feet. No camera is needed to simulate
// movement, and presentation offsets never feed back into collision detection.
const halfHeight=.85, gap=.008
export function createPlayer(ctx,physics,{spawn,radius=.21,canWalk=()=>true}){
  const {world}=physics
  const pose={x:spawn.x,y:spawn.y,z:spawn.z,yaw:spawn.yaw??0,pitch:spawn.pitch??0}
  const prev={x:pose.x,y:pose.y,z:pose.z,yaw:pose.yaw}
  const actor=physics.body({
    type:'kinematic',shape:new R.Capsule(halfHeight-radius,radius),
    position:{x:pose.x,y:pose.y+halfHeight+gap,z:pose.z}
  })
  const controller=world.createCharacterController(gap)
  controller.enableAutostep(.22,.16,false)
  controller.enableSnapToGround(.24)
  controller.setMaxSlopeClimbAngle(Math.PI/4)
  controller.setMinSlopeSlideAngle(Math.PI/4)
  controller.setApplyImpulsesToDynamicBodies(true)
  controller.setCharacterMass(65)
  ctx.onDispose(()=>{
    world.removeCharacterController(controller)
    actor.dispose()
  })
  let vertical=0
  function look(yaw,pitch){
    pose.yaw+=yaw
    prev.yaw+=yaw
    pose.pitch=Math.max(-1.48,Math.min(1.48,pose.pitch+pitch))
  }
  function step(dt,{x=0,z=0,turn=0},speed=2.4){
    prev.x=pose.x;prev.y=pose.y;prev.z=pose.z;prev.yaw=pose.yaw
    pose.yaw+=turn*dt*2.1
    const scale=dt*speed/Math.max(1,Math.hypot(x,z))
    const cos=Math.cos(pose.yaw),sin=Math.sin(pose.yaw)
    const dx=(x*cos+z*sin)*scale,dz=(z*cos-x*sin)*scale
    vertical=Math.max(-25,vertical+world.gravity.y*dt)
    const desired={x:dx,y:vertical*dt,z:dz}
    controller.computeColliderMovement(actor.collider,desired,undefined,undefined,c=>!c.isSensor())
    const delta=controller.computedMovement()
    if(controller.computedGrounded())vertical=0
    // Keep the legacy walkable footprint and lot limits as the final guard,
    // with independent axes so that impassable corners still allow sliding.
    if(!canWalk(pose.x+delta.x,pose.z,pose.y))delta.x=0
    if(!canWalk(pose.x+delta.x,pose.z+delta.z,pose.y))delta.z=0
    pose.x+=delta.x
    pose.y+=delta.y
    pose.z+=delta.z
    actor.body.setNextKinematicTranslation({x:pose.x,y:pose.y+halfHeight+gap,z:pose.z})
    return Math.hypot(delta.x,delta.z)
  }
  function teleport(x,y,z,yaw=pose.yaw,pitch=.025){
    vertical=0
    pose.x=prev.x=x
    pose.y=prev.y=y
    pose.z=prev.z=z
    pose.yaw=prev.yaw=yaw
    pose.pitch=pitch
    const pos={x,y:y+halfHeight+gap,z}
    actor.body.setTranslation(pos,true)
    actor.body.setNextKinematicTranslation(pos)
  }
  return {pose,prev,step,look,teleport}
}
