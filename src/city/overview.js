import {MathUtils,PerspectiveCamera,Vector3} from 'three'
import {createLayout,SIDE} from './layout.js'

const {clamp,lerp,smoothstep,degToRad}=MathUtils
const {sin,cos,atan2}=Math
const up=new Vector3(0,1,0)

// Intersect the forward ray with both slabs of the square lot in XZ.
// Starting inside counts, but touching an edge while moving away does not.
function lotEntry(origin,direction,plot){
  let enter=0,exit=Infinity
  for(const axis of ['x','z']){
    const min=plot[axis]-SIDE/2,max=plot[axis]+SIDE/2
    const p=origin[axis],v=direction[axis]
    if(Math.abs(v)<1e-10){
      // Match cellAt's half-open intervals for rays along a shared edge.
      if(p<min || p>=max)return Infinity
      continue
    }
    const a=(min-p)/v,b=(max-p)/v
    enter=Math.max(enter,Math.min(a,b))
    exit=Math.min(exit,Math.max(a,b))
    if(exit<=enter)return Infinity
  }
  return enter
}

// Fit the real lot envelope, including empty lots, the plinth and the tallest
// legal roof. Align the longer town axis with the longer screen dimension.
function aerialFrame(camera,layout,plot){
  const {minX,maxX,minZ,maxZ}=plot?
    {minX:plot.x,maxX:plot.x,minZ:plot.z,maxZ:plot.z}:layout
  const narrow=1-smoothstep(camera.aspect,.48,1.45)
  const angle=lerp(.24,1.32,narrow)
  const yaw=plot?plot.yaw+.32:maxX-minX>=maxZ-minZ?angle:Math.PI/2-angle
  const pitch=plot?(layout.alleys?-.64:-.49):lerp(-.68,-.87,narrow)
  const back=new Vector3(sin(yaw)*cos(pitch),-sin(pitch),cos(yaw)*cos(pitch))
  const right=new Vector3().crossVectors(up,back).normalize()
  const vertical=new Vector3().crossVectors(back,right)
  const target=new Vector3((minX+maxX)/2,2,(minZ+maxZ)/2)
  const tan=Math.tan(degToRad(camera.fov)/2)
  let distance=0
  const corner=new Vector3()
  for(const x of [minX-SIDE/2,maxX+SIDE/2])for(const y of [-.8,7.2])for(const z of [minZ-SIDE/2,maxZ+SIDE/2]){
    corner.set(x,y,z).sub(target)
    const dx=Math.abs(corner.dot(right))/(camera.aspect*.93)
    const dy=Math.abs(corner.dot(vertical))/.79
    distance=Math.max(distance,corner.dot(back)+Math.max(dx,dy)/tan)
  }
  return {position:target.addScaledVector(back,distance),yaw,pitch,distance}
}

// The camera remains parked while the player walks. No duplicate scene or
// per-shop camera is needed, and a free-flight pose survives a round trip.
export function createFlight(catalog,startAt,reducedMotion,layout=createLayout(catalog)){
  const camera=new PerspectiveCamera(40,1,.05,250)
  camera.rotation.order='YXZ'
  const {shops,minX,maxX,minZ,maxZ,byLot}=layout
  const velocity=new Vector3(),intent=new Vector3(),forward=new Vector3()
  const {position,rotation}=camera
  // null is the overview preset, undefined is manual flight.
  let selected=shops.find(shop=>shop.id===startAt)??null
  let height,trip,limit=45,scroll=0

  function frame(shop){
    return aerialFrame(camera,layout,shop && byLot.get(shop.lot))
  }
  // Preserve depth precision between asphalt and its base in wide views.
  // Below the tallest roof, allow the camera to approach objects as before.
  function updateDepth(){
    const near=Math.max(.05,(Math.floor(position.y)-10)*.25)
    if(camera.near===near)return
    camera.near=near
    camera.updateProjectionMatrix()
  }
  function place(pose){
    position.copy(pose.position)
    rotation.set(pose.pitch,pose.yaw,0)
    updateDepth()
  }
  function resize(w,h,{reframe=true}={}){
    height=h
    camera.aspect=w/h
    // A portrait shot may be farther out than a landscape frame. Rotating a
    // device must not clamp a parked free camera on the next animation tick.
    limit=Math.max(limit,frame(null).distance*1.45)
    camera.far=limit*4+Math.hypot(maxX-minX,maxZ-minZ)
    camera.updateProjectionMatrix()
    if(reframe && selected!==undefined){
      trip=null
      place(frame(selected))
    }
  }
  function sight(){
    camera.getWorldDirection(forward)
    if(position.y>2 && forward.y<-.05)return {distance:Math.min((position.y-2)/-forward.y,limit)}
    if(forward.x**2+forward.z**2<.0001)return {distance:0}
    // Keep the hit shop itself. On a shared edge two centres can be equidistant.
    let hit,distance=Infinity
    for(const shop of shops){
      const entry=lotEntry(position,forward,byLot.get(shop.lot))
      if(entry<=limit && entry<distance){
        distance=entry
        hit=shop
      }
    }
    return hit?{distance,hit}:{distance:0}
  }
  function nearest(){
    const {distance:d,hit}=sight()
    if(hit)return hit
    const x=position.x+forward.x*d,z=position.z+forward.z*d
    let best,score=Infinity
    for(const shop of shops){
      const plot=byLot.get(shop.lot)
      const distance=(plot.x-x)**2+(plot.z-z)**2
      if(distance<score){best=shop;score=distance}
    }
    return best
  }
  function stop(){
    if(trip)selected=undefined
    trip=null
    velocity.set(0,0,0)
    scroll=0
  }
  function goTo(shop){
    stop()
    selected=shop
    const to=frame(shop)
    if(reducedMotion?.matches)return place(to)
    const distance=position.distanceTo(to.position)
    const angle=to.yaw-rotation.y
    trip={from:position.clone(),yaw:rotation.y,pitch:rotation.x,to,
      turn:atan2(sin(angle),cos(angle)),lift:Math.min(6,distance*.14),
      elapsed:0,duration:clamp(.35+distance*.016,.4,1.3)}
  }
  function cycle(delta){
    const current=selected===undefined?nearest():selected
    const index=current?shops.indexOf(current):delta>0?-1:0
    goTo(shops[(index+delta+shops.length)%shops.length])
  }
  function constrain(){
    position.y=clamp(position.y,.8,limit)
    updateDepth()
    // For a bird's-eye view keep part of the street in frame even on a long
    // key press. Relax the bound near the ground to allow flying behind shops.
    const d=sight().distance
    const aerial=smoothstep(position.y,4,12)*smoothstep(-forward.y,.12,.42)
    const margin=lerp(limit,SIDE*.65,aerial)
    const dx=forward.x*d*aerial,dz=forward.z*d*aerial
    position.x=clamp(position.x,minX-margin-dx,maxX+margin-dx)
    position.z=clamp(position.z,minZ-margin-dz,maxZ+margin-dz)
  }
  function manual(){
    trip=null
    selected=undefined
  }
  function look(yaw,pitch){
    manual()
    // Orbit the point being observed at altitude, progressively changing to
    // looking around the camera itself down by the doors and windows.
    const d=sight().distance*smoothstep(position.y,2,8)
    position.addScaledVector(forward,d)
    rotation.y+=yaw
    rotation.x=clamp(rotation.x+pitch,-1.55,1.35)
    position.addScaledVector(camera.getWorldDirection(forward),-d)
    constrain()
  }
  function pan(dx,dy){
    manual()
    const scale=2*Math.tan(degToRad(camera.fov)/2)*Math.max(3,sight().distance)/height
    intent.set(-dx,0,-dy/Math.max(.3,Math.abs(forward.y))).applyAxisAngle(up,rotation.y)
    position.addScaledVector(intent,scale)
    constrain()
  }
  function zoom(amount){
    manual()
    scroll=clamp(scroll+amount,-2,2)
  }
  function update(dt,{x=0,y=0,z=0,boost=false}={}){
    if(x||y||z)manual()
    if(trip){
      trip.elapsed+=dt
      const k=smoothstep(trip.elapsed,0,trip.duration)
      position.lerpVectors(trip.from,trip.to.position,k)
      position.y+=4*k*(1-k)*trip.lift
      rotation.set(lerp(trip.pitch,trip.to.pitch,k),trip.yaw+trip.turn*k,0)
      updateDepth()
      if(k===1){place(trip.to);trip=null}
      return
    }
    if(!x && !y && !z && !scroll && !velocity.lengthSq())return
    const speed=clamp(4+position.y*.48,5,32)*(boost?2.6:1)
    intent.set(x,y,z).clampLength(0,1).applyAxisAngle(up,rotation.y).multiplyScalar(speed)
    velocity.lerp(intent,1-Math.exp(-dt*12))
    if(velocity.lengthSq()<1e-6)velocity.set(0,0,0)
    position.addScaledVector(velocity,dt)
    if(scroll){
      const amount=scroll*(1-Math.exp(-dt*16))
      scroll-=amount
      if(Math.abs(scroll)<.0001)scroll=0
      const d=Math.max(3,sight().distance)
      position.addScaledVector(forward,-d*Math.expm1(amount))
    }
    constrain()
  }
  return {camera,shops,resize,goTo,cycle,update,look,pan,zoom,stop,
    get lot(){return nearest().lot},
    get selection(){return selected===undefined?nearest().id:(selected?.id??'overview')}}
}
