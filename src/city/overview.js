import {MathUtils,PerspectiveCamera,Vector3} from 'three'
import {SIDE} from './shop.js'

const home={id:'tsukimi',lot:0,name:'月见便利店'}
const {clamp,lerp,smoothstep,degToRad}=MathUtils
const {sin,cos,atan2}=Math
const up=new Vector3(0,1,0)

function overviewShops(catalog){
  return [home,...catalog.map(({meta})=>meta).sort((a,b)=>a.lot-b.lot)]
}

// Fit the real lot envelope, including empty lots, the plinth and the tallest
// legal roof. Turn the street along the long axis on portrait screens.
function aerialFrame(camera,first,last,single=false){
  const narrow=1-smoothstep(camera.aspect,.48,1.45)
  const yaw=single ? .32 : lerp(.24,1.32,narrow)
  const pitch=single?-.49:lerp(-.68,-.87,narrow)
  const back=new Vector3(sin(yaw)*cos(pitch),-sin(pitch),cos(yaw)*cos(pitch))
  const right=new Vector3().crossVectors(up,back).normalize()
  const vertical=new Vector3().crossVectors(back,right)
  const target=new Vector3((first+last)*SIDE/2,2,0)
  const tan=Math.tan(degToRad(camera.fov)/2)
  let distance=0
  const corner=new Vector3()
  for(const x of [first-.5,last+.5])for(const y of [-.8,7.2])for(const z of [-SIDE/2,SIDE/2]){
    corner.set(x*SIDE,y,z).sub(target)
    const dx=Math.abs(corner.dot(right))/(camera.aspect*.93)
    const dy=Math.abs(corner.dot(vertical))/.79
    distance=Math.max(distance,corner.dot(back)+Math.max(dx,dy)/tan)
  }
  return {position:target.addScaledVector(back,distance),yaw,pitch,distance}
}

// The camera remains parked while the player walks. No duplicate scene or
// per-shop camera is needed, and a free-flight pose survives a round trip.
export function createFlight(catalog,startAt,reducedMotion){
  const camera=new PerspectiveCamera(40,1,.05,250)
  camera.rotation.order='YXZ'
  const shops=overviewShops(catalog)
  const last=shops.at(-1).lot
  const velocity=new Vector3(),intent=new Vector3(),forward=new Vector3()
  const {position,rotation}=camera
  // null is the overview preset, undefined is manual flight.
  let selected=shops.find(shop=>shop.id===startAt)??null
  let height,trip,limit=45,scroll=0

  function frame(shop){
    return shop?aerialFrame(camera,shop.lot,shop.lot,true):aerialFrame(camera,0,last)
  }
  function place(pose){
    position.copy(pose.position)
    rotation.set(pose.pitch,pose.yaw,0)
  }
  function resize(w,h,{reframe=true}={}){
    height=h
    camera.aspect=w/h
    // A portrait shot may be farther out than a landscape frame. Rotating a
    // device must not clamp a parked free camera on the next animation tick.
    limit=Math.max(limit,frame(null).distance*1.45)
    camera.far=limit*4+last*SIDE
    camera.updateProjectionMatrix()
    if(reframe && selected!==undefined){
      trip=null
      place(frame(selected))
    }
  }
  // Track where the centre ray meets shopfront height. Near street level use
  // the facade plane instead, so looking across the road still selects a shop.
  function sightDistance(){
    camera.getWorldDirection(forward)
    if(position.y>2 && forward.y<-.05)return Math.min((position.y-2)/-forward.y,limit)
    return Math.abs(forward.z)>.01?clamp(-position.z/forward.z,0,limit):0
  }
  function nearest(){
    const d=sightDistance()
    const x=(position.x+forward.x*d)/SIDE
    return shops.reduce((best,s)=>Math.abs(s.lot-x)<Math.abs(best.lot-x)?s:best)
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
    // For a bird's-eye view keep part of the street in frame even on a long
    // key press. Relax the bound near the ground to allow flying behind shops.
    const d=sightDistance()
    const aerial=smoothstep(position.y,4,12)*smoothstep(-forward.y,.12,.42)
    const margin=lerp(limit,SIDE*.65,aerial)
    const dx=forward.x*d*aerial,dz=forward.z*d*aerial
    position.x=clamp(position.x,-margin-dx,last*SIDE+margin-dx)
    position.z=clamp(position.z,-margin-dz,margin-dz)
  }
  function manual(){
    trip=null
    selected=undefined
  }
  function look(yaw,pitch){
    manual()
    // Orbit the point being observed at altitude, progressively changing to
    // looking around the camera itself down by the doors and windows.
    const d=sightDistance()*smoothstep(position.y,2,8)
    position.addScaledVector(forward,d)
    rotation.y+=yaw
    rotation.x=clamp(rotation.x+pitch,-1.55,1.35)
    position.addScaledVector(camera.getWorldDirection(forward),-d)
    constrain()
  }
  function pan(dx,dy){
    manual()
    const scale=2*Math.tan(degToRad(camera.fov)/2)*Math.max(3,sightDistance())/height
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
      const d=Math.max(3,sightDistance())
      position.addScaledVector(forward,-d*Math.expm1(amount))
    }
    constrain()
  }
  return {camera,shops,resize,goTo,cycle,update,look,pan,zoom,stop,
    get lot(){return nearest().lot},
    get selection(){return selected===undefined?nearest().id:(selected?.id??'overview')}}
}
