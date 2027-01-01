import {MathUtils,PerspectiveCamera,Vector3} from 'three'
import {buildingFrame,createLayout,SIDE} from './layout.js'

const {clamp,lerp,smoothstep,degToRad}=MathUtils
const {sin,cos,atan2}=Math
const up=new Vector3(0,1,0)

export const DISTRICTS=Object.freeze([
  Object.freeze({id:'district:hill',tier:'hill',name:'月见丘',code:'T+1',elevation:4.2}),
  Object.freeze({id:'district:main',tier:'main',name:'月见本通',code:'T0',elevation:0}),
  Object.freeze({id:'district:river',tier:'river',name:'月见川',code:'T-1',elevation:-2.4}),
  Object.freeze({id:'district:coast',tier:'main',name:'海岸站',code:'T0',elevation:0})
])
const districtById=new Map(DISTRICTS.map(d=>[d.id,d]))
const INSPECT_ANGLES=new Set(['front','back','roof','side'])

function shopBounds(plot){
  const span=(plot.span[0]-1)*SIDE
  const x=plot.x+plot.cos*span,z=plot.z-plot.sin*span
  return {minX:Math.min(plot.x,x)-SIDE/2,maxX:Math.max(plot.x,x)+SIDE/2,
    minZ:Math.min(plot.z,z)-SIDE/2,maxZ:Math.max(plot.z,z)+SIDE/2}
}

// Intersect the forward ray with the full footprint in XZ.
// Starting inside counts, but touching an edge while moving away does not.
function lotEntry(origin,direction,plot){
  let enter=0,exit=Infinity
  for(const axis of ['x','z']){
    const min=axis==='x'?plot.minX:plot.minZ,max=axis==='x'?plot.maxX:plot.maxZ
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

function fitBounds(camera,xs,ys,zs,targetY,yaw,pitch){
  const back=new Vector3(sin(yaw)*cos(pitch),-sin(pitch),cos(yaw)*cos(pitch))
  const right=new Vector3().crossVectors(up,back).normalize()
  const vertical=new Vector3().crossVectors(back,right)
  const target=new Vector3((xs[0]+xs[1])/2,targetY,(zs[0]+zs[1])/2)
  const tan=Math.tan(degToRad(camera.fov)/2)
  let distance=0
  const corner=new Vector3()
  for(const x of xs)for(const y of ys)for(const z of zs){
    corner.set(x,y,z).sub(target)
    const dx=Math.abs(corner.dot(right))/(camera.aspect*.93)
    const dy=Math.abs(corner.dot(vertical))/.79
    distance=Math.max(distance,corner.dot(back)+Math.max(dx,dy)/tan)
  }
  return {position:target.addScaledVector(back,distance),yaw,pitch,distance}
}

// Fit the real lot envelope, including empty lots, the plinth and the tallest
// legal roof. Align the longer town axis with the longer screen dimension.
function aerialFrame(camera,layout,target,angle='front'){
  const narrow=1-smoothstep(camera.aspect,.48,1.45)
  if(target && target===layout.hillside){
    const {x,z}=target
    if(angle==='roof')return fitBounds(camera,[x-13,x+13],[0,14],[z-14,z+14],5,Math.PI,-1.47)
    const yaw=angle==='back' ? .31 : angle==='side'?-1.22:Math.PI+.22
    return fitBounds(camera,[x-6,x+8],[angle==='back'?0:3.8,13.8],[z-7.5,z+6.6],7.6,yaw,lerp(-.48,-.58,narrow))
  }
  if(target && target===layout.market){
    const {x,z,yaw}=target
    if(angle==='back')return fitBounds(camera,[x+14,x+22],[0,5],[z-1,z+13],1.8,yaw+Math.PI+.17,-.33)
    if(angle==='roof')return fitBounds(camera,[x-15,x+25],[0,8],[z-14,z+14],2.8,.04,-1.46)
    if(angle==='side')return fitBounds(camera,[x-3,x+21],[0,8],[z-12,z+12],3,-.25,-.42)
    return fitBounds(camera,[x-12,x+3],[0,8],[z-13,z+13],3.2,
      yaw+lerp(.39,.16,narrow),lerp(-.33,-.52,narrow))
  }
  if(typeof target==='string' && districtById.has(target)){
    const maxX=(layout.activeMaxX??3)*SIDE
    if(target==='district:coast'){
      return fitBounds(camera,[-28,-11],[-1,7],[-43,9],2.6,
        lerp(.99,.43,narrow),lerp(-.40,-.59,narrow))
    }
    if(target==='district:hill'){
      return fitBounds(camera,[-8,layout.hillside?layout.hillside.x+8:maxX],[2.2,13.8],[-54,-12],6.2,
        lerp(.30,1.15,narrow),lerp(-.52,-.72,narrow))
    }
    if(target==='district:main'){
      return fitBounds(camera,[-18,maxX],[-.4,9.5],[-8,22],2.0,
        lerp(.28,1.12,narrow),lerp(-.54,-.74,narrow))
    }
    // district:river
    return fitBounds(camera,[-18,maxX],[-3.6,4.5],[22,54],-1.6,
      lerp(-.34,-1.08,narrow),lerp(-.46,-.66,narrow))
  }
  const plot=buildingFrame(target)
  const {minX,maxX,minZ,maxZ}=plot?shopBounds(plot):{
    minX:layout.minX-SIDE/2,maxX:layout.market?.maxX??layout.maxX+SIDE/2,
    minZ:layout.minZ-SIDE/2,maxZ:layout.maxZ+SIDE/2
  }
  const overviewAngle=lerp(.24,1.32,narrow)
  let yaw,pitch
  if(plot){
    if(angle==='back'){
      yaw=plot.yaw+Math.PI+.24
      pitch=-.52
    }else if(angle==='roof'){
      yaw=plot.yaw+.38
      pitch=-1.16
    }else if(angle==='side'){
      yaw=plot.yaw+Math.PI/2+.22
      pitch=-.46
    }else{
      yaw=plot.yaw+.32
      pitch=layout.alleys?-.64:-.49
    }
  }else{
    yaw=maxX-minX>=maxZ-minZ?overviewAngle:Math.PI/2-overviewAngle
    pitch=lerp(-.68,-.87,narrow)
  }
  const baseY=plot?(plot.y??0):0
  const minY=plot?baseY-.8:(layout.terraced?-3.6:-.8)
  const maxY=plot?baseY+Math.max(7.2,(plot.maxHeight??7)+.2):(layout.terraced?12.2:7.2)
  const targetY=plot?baseY+2:(layout.terraced?1.6:2)
  return fitBounds(camera,[minX,maxX],[minY,maxY],[minZ,maxZ],targetY,yaw,pitch)
}

// The camera remains parked while the player walks. No duplicate scene or
// per-shop camera is needed, and a free-flight pose survives a round trip.
export function createFlight(catalog,startAt,reducedMotion,layout=createLayout(catalog)){
  const camera=new PerspectiveCamera(40,1,.05,360)
  camera.rotation.order='YXZ'
  const {shops,minX,maxX,minZ,maxZ,byLot,market}=layout
  const destinations=[...shops,...layout.visits]
  // The two visitor sites already carry world bounds and move with the east edge.
  const footprints=shops.map(shop=>shopBounds(byLot.get(shop.lot))).concat(layout.visits)
  const velocity=new Vector3(),intent=new Vector3(),forward=new Vector3()
  const {position,rotation}=camera
  // null is the overview preset, string is a district preset, undefined is manual flight.
  let selected=districtById.has(startAt)?startAt:(destinations.find(shop=>shop.id===startAt)??null)
  let inspectAngle='front'
  let height,trip,limit=45,ceiling=45,scroll=0

  function frame(target,angle='front'){
    if(typeof target==='string' && districtById.has(target))return aerialFrame(camera,layout,target)
    return aerialFrame(camera,layout,target && layout.lookup(target.lot),angle)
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
    const overview=frame(null)
    limit=Math.max(limit,overview.distance*1.45)
    ceiling=layout.terraced?overview.position.y*1.22:limit
    camera.far=Math.max(360,limit*4+Math.hypot(maxX-minX,maxZ-minZ))
    camera.updateProjectionMatrix()
    if(reframe && selected!==undefined){
      trip=null
      place(frame(selected,inspectAngle))
    }
  }
  function sight(){
    camera.getWorldDirection(forward)
    if(position.y>2 && forward.y<-.05)return {distance:Math.min((position.y-2)/-forward.y,limit)}
    if(forward.x**2+forward.z**2<.0001)return {distance:0}
    // Keep the hit shop itself. On a shared edge two centres can be equidistant.
    let hit,distance=Infinity
    for(let i=0;i<destinations.length;i++){
      const entry=lotEntry(position,forward,footprints[i])
      if(entry<=limit && entry<distance){
        distance=entry
        hit=destinations[i]
      }
    }
    return hit?{distance,hit}:{distance:0}
  }
  function nearest(){
    const {distance:d,hit}=sight()
    if(hit)return hit
    const x=position.x+forward.x*d,z=position.z+forward.z*d
    for(const v of layout.visits)if(x>=v.minX && x<v.maxX && z>=v.minZ && z<v.maxZ)return v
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
  function flyTo(to){
    if(reducedMotion?.matches)return place(to)
    const distance=position.distanceTo(to.position)
    const angle=to.yaw-rotation.y
    trip={from:position.clone(),yaw:rotation.y,pitch:rotation.x,to,
      turn:atan2(sin(angle),cos(angle)),lift:Math.min(6,distance*.14),
      elapsed:0,duration:clamp(.35+distance*.016,.4,1.3)}
  }
  function goTo(target){
    stop()
    inspectAngle='front'
    if(typeof target==='string'){
      selected=districtById.has(target)?target:(destinations.find(s=>s.id===target)??null)
    }else{
      selected=target
    }
    flyTo(frame(selected,'front'))
  }
  function inspect(angle='front',shop=null){
    const viewAngle=INSPECT_ANGLES.has(angle)?angle:'front'
    let targetShop=null
    if(shop){
      targetShop=typeof shop==='string'?destinations.find(s=>s.id===shop):shop
    }else if(selected && typeof selected==='object'){
      targetShop=selected
    }
    targetShop??=nearest()
    if(!targetShop)return
    stop()
    selected=targetShop
    inspectAngle=viewAngle
    flyTo(frame(targetShop,viewAngle))
  }
  function cycle(delta){
    const current=selected===null?null:(selected && typeof selected==='object'?selected:nearest())
    const index=current?destinations.indexOf(current):delta>0?-1:0
    goTo(destinations[(index+delta+destinations.length)%destinations.length])
  }
  function constrain(){
    position.y=clamp(position.y,.8,ceiling)
    updateDepth()
    // For a bird's-eye view keep part of the street in frame even on a long
    // key press. Relax the bound near the ground to allow flying behind shops.
    const d=sight().distance
    const aerial=smoothstep(position.y,4,12)*smoothstep(-forward.y,.12,.42)
    const margin=lerp(limit,SIDE*.65,aerial)
    const dx=forward.x*d*aerial,dz=forward.z*d*aerial
    position.z=clamp(position.z,minZ-margin-dz,maxZ+margin-dz)
    const east=market?lerp(market.maxX-SIDE/2,maxX,smoothstep(position.z+dz,24,48)):maxX
    position.x=clamp(position.x,minX-margin-dx,east+margin-dx)
  }
  function manual(){
    trip=null
    selected=undefined
    inspectAngle='front'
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
  return {camera,shops,destinations,districts:DISTRICTS,resize,goTo,inspect,cycle,update,look,pan,zoom,stop,
    get inspectAngle(){return inspectAngle},
    get lot(){
      if(layout.visits.includes(selected))return selected.lot
      if(typeof selected==='string' && districtById.has(selected)){
        const tier=districtById.get(selected).tier
        const inTier=shops.find(s=>byLot.get(s.lot)?.tier===tier)
        return inTier?inTier.lot:nearest().lot
      }
      return nearest().lot
    },
    get selection(){
      if(selected===undefined)return nearest().id
      if(typeof selected==='string')return selected
      return selected?.id??'overview'
    }}
}
