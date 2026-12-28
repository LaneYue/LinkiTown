// R4 • stationary vehicle interaction. Uses only the public shop contract.
// A seated pose is a host camera pose; physical feet stay in the safe aisle.
// No teleport, custom driving system, keyboard listener or extra frame loop.
import * as T from 'three'
import {GARAGE as G,VEHICLE as V,garageRight} from './garage-space.js'
export const CAR_CELL=.05
export const CAR_SIDE_MAX=Math.PI/3
export const CAR_TAIL_MAX=35*Math.PI/180
const stepAngle=.5*Math.PI/180
const sideNames=['front-right','front-left','rear-right','rear-left']
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
const world=(p)=>[p[0]+V.x,p[1]+G.floor,p[2]+V.z]
const pos=p=>p&&[p.x-V.x,p.y-G.floor,p.z-V.z]
const feetGround=p=>!!p&&p.y>=-.2&&p.y<2.90
const distance2=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2])
const seatDoor={driver:'front-left',frontPassenger:'front-right',rearRight:'rear-right',rearLeft:'rear-left'}
const fallbackAnchors={
 driver:{eye:[.43,1.44,.28],look:[.43,1.39,1.9]},
 frontPassenger:{eye:[-.43,1.44,.28],look:[-.43,1.39,1.9]},
 rearRight:{eye:[-.43,1.40,-.96],look:[-.43,1.36,.60]},
 rearLeft:{eye:[.43,1.40,-.96],look:[.43,1.36,.60]}
}
const stateFor=name=>{
  const tail=name==='tailgate',side=name.endsWith('left')?1:-1
  const pivot=tail?[-.684,-2.045]:[side*.862,name.startsWith('front')?.99:.04]
  return {name,tail,side,pivot,angleMax:tail?CAR_TAIL_MAX:CAR_SIDE_MAX,sign:tail?1:-side,
    q:0,target:0,velocity:0,masks:[],sweep:new Set(),warned:false,held:false,clearTime:0}
}
const key=(x,z)=>Math.floor(x/CAR_CELL)+','+Math.floor(z/CAR_CELL)
function rotated(pivot,x,z,angle){
  return [pivot[0]+x*Math.cos(angle)+z*Math.sin(angle),pivot[1]+z*Math.cos(angle)-x*Math.sin(angle)]
}
/** Fine conservative square cells, fixed at mount. Only the actual moving
 * door panel/spare footprint is enabled, not the entire swept region.
 * Door handles lie outside this thin panel footprint on each real face. */
export function carDoorMask(door,q){
  const a=door.angleMax*door.sign*clamp(q),{pivot,tail,side}=door,out=new Set()
  const point=(x,z)=>{const v=rotated(pivot,x,z,a);out.add(key(v[0],v[1]))}
  if(!tail){
    for(let z=-.952;z<=.020;z+=.022)for(const x of [side*.008-.018,side*.008,side*.008+.018])point(x,z)
    if(door.name.startsWith('front')){
      // The real mirror is attached to the front door, ahead of its hinge.
      // Protect its moving 2D projection rather than leaving a stale static box.
      for(let x=.055;x<=.235;x+=.025)for(let z=.248;z<=.425;z+=.025)point(side*x,z)
    }
  }else{
    for(let x=-.02;x<=1.395;x+=.022)for(const z of [.004,.022,.038])point(x,z)
    // Circular spare is a short cylinder in plan. Constrain to its mounted
    // width/depth, not the entire swing. Player is protected at the rear.
    for(let x=.30;x<1.14;x+=.024)for(let z=-.392;z<.005;z+=.024){
      if(Math.abs(x-.719)<.411)point(x,z)
    }
  }
  return out
}
function cellRect(k){
  const [ix,iz]=k.split(',').map(Number)
  return [(ix+.5)*CAR_CELL,(iz+.5)*CAR_CELL]
}
function cellHit(k,p,radius=.214){
  if(!p)return false
  const [x,z]=cellRect(k)
  // Match the host gate footprint's rectangle inflation, not a smaller circular approximation.
  return Math.max(Math.max(0,Math.abs(p[0]-x)-CAR_CELL/2),Math.max(0,Math.abs(p[2]-z)-CAR_CELL/2))<radius
}
const maskAt=d=>d.masks[Math.round(clamp(d.q)*(d.masks.length-1))]
function maskForAngle(d,q){return d.masks[Math.round(clamp(q)*(d.masks.length-1))]}

// The entire low steel floor/underbody is a genuine stationary collider,
// >22cm auto-step. A physically standing character cannot walk into the
// cabin, but an unobstructed seat camera ray can pass an OPEN door.
export function registerVehicleStructure(ctx){
  const cub=(x,y,z,w,h,d,options)=>ctx.cuboid(V.x+x,G.floor+y,V.z+z,w,h,d,options)
  cub(0,.25,0,V.bodyWidth,.50,V.length,{blocksSight:false})
  cub(0,.88,1.74,1.79,.76,1.42) // actual engine bay/firewall, not the whole cabin
  cub(0,1.951,-.55,1.69,.078,2.87) // roof structure
  for(const s of [-1,1]){
    cub(s*.847,1.235,-1.50,.13,1.49,1.10) // fixed cargo quarter
    cub(s*.851,1.233,1.044,.103,1.47,.075) // fixed front pillar
    cub(s*.858,1.235,.046,.087,1.47,.064) // B pillar, thin enough for door bay
    cub(s*.854,1.232,-.925,.087,1.46,.067)
  }
  cub(0,1.897,-2.016,1.54,.085,.10) // rear header
  // Fixed seat base and console physically meaningful but not sight blockers.
  for(const x of [-.43,.43]){
    cub(x,.62,.205,.44,.24,.47,{blocksSight:false})
    cub(x,.62,-.96,.44,.24,.47,{blocksSight:false})
  }
  cub(0,.776,.04,.26,.45,1.18,{blocksSight:false})
  // Do not leave the former static mirror boxes in place: front mirror moves
  // with its real door; the floor-level thin swept panel grid protects the leaf.
}
// Public Mesh.raycast extension: broaden the visible target's clickable
// surface to its immediate real door/seat area, without adding invisible
// objects, extra outline targets, player colliders or a second input system.
// Host ctx.interact still performs normal range, visibility and wall/gate LOS.
function forgivingPick(mesh,box,{axis=null,sign=0,allow=()=>true,padAllow=()=>true}={}){
  if(!mesh?.isMesh)return
  const native=mesh.raycast,ray=new T.Ray(),inv=new T.Matrix4(),hit=new T.Vector3(),p=new T.Vector3()
  mesh.userData.pickBounds={min:box.min.toArray(),max:box.max.toArray()}
  mesh.raycast=function(raycaster,hits){
    if(!allow())return
    native.call(this,raycaster,hits)
    if(!padAllow())return
    ray.copy(raycaster.ray).applyMatrix4(inv.copy(this.matrixWorld).invert())
    // Each side can be operated from its actual face; do not claim through
    // the back of a glass door or steal the adjacent occupied seat.
    if(axis&&ray.direction[axis]*sign>.02)return
    if(!ray.intersectBox(box,hit))return
    p.copy(hit).applyMatrix4(this.matrixWorld)
    const distance=p.distanceTo(raycaster.ray.origin)
    if(distance<raycaster.near||distance>raycaster.far)return
    hits.push({distance,point:p.clone(),object:this})
  }
}
function paddedHandle(mesh,side,inside=false){
  if(!mesh)return
  mesh.geometry.computeBoundingBox()
  const b=mesh.geometry.boundingBox.clone()
  // Broader pick area occupies the visible latch-side door panel, near belt
  // height. Preserve the thin real mechanical handle and only highlight it.
  b.min.y=Math.max(b.min.y-(inside?.07:.24),inside?.26:.07)
  b.max.y=Math.min(b.max.y+(inside?.14:.28),inside?.59:.71)
  b.min.z=Math.max(b.min.z-(inside?.14:.20),-.927)
  b.max.z=Math.min(b.max.z+(inside?.08:.32),inside?-.29:-.23)
  const dir=inside?-side:side,reach=inside?.027:.08
  if(dir>0){b.min.x-=.012;b.max.x+=reach}else{b.min.x-=reach;b.max.x+=.012}
  forgivingPick(mesh,b,{axis:'x',sign:dir})
}
function paddedSeat(mesh,side,front,allow,padAllow){
  if(!mesh)return
  const lo=side<0?-.785:side*.46,hi=side<0?-.46:.785
  // Visible seat side, bolster, lower back and cushion, all in the doorway;
  // does not protrude beyond the car-side glass or open into the aisle.
  const z0=front?.075:-.89,z1=front?.66:-.43
  const b=new T.Box3(new T.Vector3(lo,.57,z0),new T.Vector3(hi,1.22,z1))
  forgivingPick(mesh,b,{axis:'x',sign:side,allow,padAllow})
}
function paddedSmall(mesh,delta,axis=null,sign=0,allow=()=>true){
  if(!mesh)return
  mesh.geometry.computeBoundingBox()
  forgivingPick(mesh,mesh.geometry.boundingBox.clone().expandByVector(new T.Vector3(...delta)),{axis,sign,allow})
}
const openingSpeed=1.0,accel=4.1
const doorLabel=name=>({'front-left':'驾驶门','front-right':'副驾驶门','rear-right':'右后门','rear-left':'左后门',tailgate:'尾门'}[name]||name)
const namedSeat=key=>({driver:'驾驶位',frontPassenger:'副驾驶位',rearRight:'右后座',rearLeft:'左后座'}[key]||key)

export function createVehicleInteractions(ctx,vehicle){
  registerVehicleStructure(ctx)
  const near=vehicle.parts.near
  const doors=new Map([...sideNames,'tailgate'].map(name=>[name,stateFor(name)]))
  const allCells=new Map()
  // Register every candidate cell at initialization, then atomically swap
  // the union of current door poses. Shared cells are never accidentally
  // removed by the other door. No private or dynamically moved physics API.
  for(const d of doors.values()){
    const n=Math.ceil(d.angleMax/stepAngle)
    for(let i=0;i<=n;i++){
      const mask=carDoorMask(d,i/n);d.masks.push(mask)
      for(const k of mask){d.sweep.add(k);if(!allCells.has(k)){
        const [x,z]=cellRect(k)
        allCells.set(k,ctx.gate(V.x+x,V.z+z,CAR_CELL+.001,CAR_CELL+.001))
      }}
    }
  }
  let activeCells=new Set(),physicalFeet=null,ground=true,seated=null,wasResting=false
  let running=false,headlights=false,cabinLights=false
  const makeUnion=(changed=null,q=0)=>{
    const union=new Set()
    for(const d of doors.values())for(const k of changed===d?maskForAngle(d,q):maskAt(d))union.add(k)
    // While riding the host retains an exit anchor in the aisle. Exclude
    // only cells the host would refuse there, then rearm on stand.
    if(seated&&ctx.resting&&physicalFeet){
      const anchor=pos(physicalFeet)
      for(const k of union)if(cellHit(k,anchor,.25))union.delete(k)
    }
    return union
  }
  function syncCells(next){
    const added=[]
    for(const k of next)if(!activeCells.has(k)){
      if(!allCells.get(k)(true)){
        for(const a of added)allCells.get(a)(false)
        return false
      }
      added.push(k)
    }
    for(const k of activeCells)if(!next.has(k))allCells.get(k)(false)
    activeCells=next;return true
  }
  function applyDoor(d){
    for(const {body,fascia} of Object.values(vehicle.parts)){
      const pivot=d.tail?fascia.tailgate:body.doors[d.name]
      if(pivot)pivot.rotation.y=d.sign*d.angleMax*d.q
    }
  }
  for(const d of doors.values())applyDoor(d)
  syncCells(makeUnion())

  function canAnimate(d,next){
    if(!ground)return true
    const foot=seated&&ctx.resting?null:pos(physicalFeet)
    // Check continuous interpolation at half-degree bank transitions, before
    // registering new cells. Ignore old cells occupied by a restored player
    // only when opening moves away; never force a gate across a foot.
    const prior=maskAt(d),nextMask=maskForAngle(d,next)
    if(foot){
      for(const k of nextMask)if(!prior.has(k)&&cellHit(k,foot,.23))return false
    }
    return syncCells(makeUnion(d,next))
  }
  function command(name,which='toggle'){
    const d=doors.get(name)
    if(!d)return
    const target=which==='open'?1:which==='close'?0:d.held?1:d.target>.5?0:1
    d.target=target;d.warned=false;d.held=false;d.clearTime=0
    if(name==='front-left'&&target&&!seated){ctx.say('左舵驾驶门开启中。沿车身走到前后门交界处，再点驾驶座外沿。');return}
    if(seated&&seated.door===name){
      ctx.say(target?'正在打开车门。':seated.key==='driver'&&!running?'驾驶门关闭中。看向方向盘右侧，点红色 START 发动。':'车门关闭中。')
      return
    }
    ctx.say(doorLabel(name)+(target?'正在开启，请站在门扇后方。':'正在关闭，请勿站在门扇内。')+(name==='tailgate'&&target?'（车库内限35°）':''))
  }
  function updateDoor(d,dt){
    // Stop motion while any physical foot still occupies the opening
    // sweep. Once fully clear for .45s, resume automatically: the last
    // safe angle may put the outside handle behind its own thick frame.
    // Every subsequent step remains collision checked.
    if(d.held){
      const foot=ground&&!(seated&&ctx.resting)?pos(physicalFeet):null
      const blocked=foot&&[...d.sweep].some(k=>cellHit(k,foot,.23))
      d.clearTime=blocked?0:d.clearTime+dt
      if(d.clearTime<.45)return
      d.held=false;d.target=1;d.warned=false;d.clearTime=0
      ctx.say(doorLabel(d.name)+'开门路径已清，继续缓慢打开。')
    }
    const delta=d.target-d.q
    if(Math.abs(delta)<1e-6&&Math.abs(d.velocity)<1e-6){d.q=d.target;d.velocity=0;return}
    const desired=Math.sign(delta)*Math.min(openingSpeed,Math.sqrt(2*accel*Math.abs(delta)))
    d.velocity+=clamp(desired-d.velocity,-accel*dt,accel*dt)
    let next=clamp(d.q+d.velocity*dt)
    if(d.target===0&&next<=1e-7||d.target===1&&next>=1-1e-7){next=d.target;d.velocity=0}
    if(Math.abs(next-d.q)<1e-8)return
    if(!canAnimate(d,next)){
      // A person in the sweep stops opening at the exact last safe angle.
      // A person during closing triggers a conservative reverse to open.
      // Reverse is itself collision-checked every step.
      const closing=d.velocity<0||d.target<d.q
      d.velocity=0;d.target=closing?1:d.q;d.held=!closing;d.clearTime=0
      if(!d.warned){ctx.say(doorLabel(d.name)+(closing?'检测到人员，停止并安全回开。':'门扇旁有人，已停止；撤到门后安全区。'));d.warned=true}
      return
    }
    d.q=next;applyDoor(d)
    if(d.q===1&&d.target===1&&!ctx.resting&&ground)
      ctx.say(d.tail?'尾门已开启至35°。从可通行一侧点击内拉手即可关闭。':'车门已开启。走到门扇后方，瞄准棕色座椅或软包边，单击或按E入座。')
  }
  function setLights(kind){
    if(kind==='headlights'){
      headlights=!headlights
      ctx.say(headlights?'前照灯与尾灯已打开。':'车外灯已关闭。')
    }else{
      cabinLights=!cabinLights
      ctx.say(cabinLights?'仪表、中控及车内氛围灯已开启。':'车内灯已关闭。')
    }
    // Dedicated exterior lamp materials across all three LODs; cabin
    // switch only affects actual dashboard/ambient emitters.
    vehicle.materials.exteriorWhite.color.set(headlights?0xe2f2ff:0x56636f)
    vehicle.materials.exteriorRed.color.set(headlights?0xe63643:0x4c1418)
    vehicle.materials.ambient.color.set(cabinLights?0xbc793e:0x573522)
    for(const p of Object.values(vehicle.parts)){
      if(p.dashboard?.ambient?.isObject3D)p.dashboard.ambient.visible=cabinLights
      for(const obj of p.cabin?.ambient??[])if(obj?.isObject3D)obj.visible=cabinLights
    }
    syncDashboard()
  }
  function setInitialLights(){
    vehicle.materials.exteriorWhite.color.set(0x56636f)
    vehicle.materials.exteriorRed.color.set(0x4c1418)
    vehicle.materials.ambient.color.set(0x573522)
    // At mount control meshes must remain visible. Content groups are not
    // interaction targets. Thus we can leave the display graphics unlit.
    for(const p of Object.values(vehicle.parts)){
      for(const obj of [p.dashboard?.instrument,p.dashboard?.centerScreen,p.dashboard?.ambient])
        if(obj?.isObject3D)obj.visible=false
      for(const obj of p.cabin?.ambient??[])if(obj?.isObject3D)obj.visible=false
    }
  }

  function safeEntry(key){
    const d=doors.get(seatDoor[key]),foot=pos(physicalFeet)
    if(!d||!foot||!ground||seated||ctx.resting)return false
    const dir=d.side,front=key==='driver'||key==='frontPassenger'
    // The player is standing in the actual aisle, aft of the swung leaf.
    // We accept reasonable positions inside the real door's latch-side bay,
    // then the public host's 3m/LOS check is the final authority.
    const x=foot[0]*dir,z=foot[2],zLow=front?-.65:-1.67,zHigh=front?.73:-.34
    if(x<1.10||x>2.02||z<zLow||z>zHigh||d.q<.88)return false
    for(const k of maskAt(d))if(cellHit(k,foot,.25))return false
    const closed=maskForAngle(d,0)
    for(const k of closed)if(cellHit(k,foot,.225))return false
    // The intermediate sweep may be occupied by a perfectly safe standing
    // foot after opening. Entry is allowed; a subsequent close is physically
    // checked and reverses if necessary, never moving that foot.
    // The precise garage jog limits the east rear entry. The current
    // physical foot must already have been able to stand there safely.
    if(foot[0]+V.x>garageRight(foot[2]+V.z)-.20||foot[0]+V.x<G.left+.20)return false
    return true
  }
  function seatUse(key){
    if(ctx.resting&&seated){
      if(seated.key!==key){ctx.say('请先下车，再选择其他座位。');return}
      const d=doors.get(seated.door)
      if(d.q<.88){command(d.name,'open');ctx.say('请等待车门打开，再点击座椅下车。');return}
      ctx.rest(world(seated.anchor.eye),world(seated.anchor.look))
      if(running)ignition(false)
      seated=null;wasResting=false;ctx.say('已安全下车，角色回到原来的车旁位置。');return
    }
    if(ctx.resting){ctx.say('请先离开当前座位。');return}
    if(!safeEntry(key)){
      ctx.say('请打开对应车门，站到门后空闲的车旁，再点击座椅棕色包边。');return
    }
    const anchor=near.cabin?.anchors?.[key]??fallbackAnchors[key]
    const sign=doors.get(seatDoor[key]).side
    // Host LOS is authoritative; try a few legitimate eye positions inside
    // the same actual seat, never through a pillar or into the aisle. Small
    // fore-aft/lateral variation accommodates normal standing viewpoints.
    const candidates=[[...anchor.eye],[sign*.49,anchor.eye[1],anchor.eye[2]+.10],
      [sign*.47,anchor.eye[1]-.035,anchor.eye[2]+.17],
      [sign*.45,anchor.eye[1]+.04,anchor.eye[2]-.075],
      [sign*.54,anchor.eye[1]+.025,anchor.eye[2]+.15]]
    let own=null
    for(const eye of candidates){
      const look=[eye[0],anchor.look[1]+eye[1]-anchor.eye[1],anchor.look[2]]
      if(ctx.rest(world(eye),world(look))){own={eye,look};break}
    }
    if(own){
      seated={key,door:seatDoor[key],anchor:own,feet:pos(physicalFeet)};wasResting=true
      ctx.say(key==='driver'?'已入驾驶位。点左侧内把手关门，点方向盘右侧红色 START 启动，Q 下车。':'已进入'+namedSeat(key)+'，点击内把手关门，按 Q 下车。')
    }else ctx.say('入座视线被门或车框遮挡，请向门后移一点。')
  }
  const handles=near.body.handles??{}
  for(const name of sideNames){
    const h=handles[name],d=doors.get(name)
    paddedHandle(h?.outside,d.side,false);paddedHandle(h?.inside,d.side,true)
    if(h?.outside?.isMesh)ctx.interact(h.outside,()=>{
      if(seated&&ctx.resting){ctx.say('请使用车内把手。');return}
      command(name)
    },2.75)
    if(h?.inside?.isMesh)ctx.interact(h.inside,()=>{
      if(ctx.resting&&seated){
        if(seated.door!==name){ctx.say('请操作本座位旁的门。');return}
        command(name)
      }else{
        // With a door OPEN the inside pull is also a legitimate outside
        // handle for closing it. Do not act on a closed door through glass.
        if(doors.get(name).q>.12)command(name,doors.get(name).held?'open':'close')
      }
    },2.65)
  }
  paddedSmall(near.fascia.tailHandle,[.15,.15,.045],'z',-1)
  paddedSmall(near.fascia.tailInnerHandle,[.12,.13,.055],'z',1)
  if(near.fascia.tailHandle?.isMesh)ctx.interact(near.fascia.tailHandle,()=>command('tailgate'),2.2)
  if(near.fascia.tailInnerHandle?.isMesh)ctx.interact(near.fascia.tailInnerHandle,()=>{
    if(doors.get('tailgate').q>.12)command('tailgate','close')
  },2.1)
  for(const key of Object.keys(seatDoor)){
    const entry=near.cabin?.entryTargets?.[key]??near.cabin?.seats?.[key],door=doors.get(seatDoor[key])
    paddedSeat(entry,door.side,key==='driver'||key==='frontPassenger',
      ()=>ctx.resting?seated?.key===key:door.q>.88,()=>!ctx.resting)
    if(entry?.isMesh)ctx.interact(entry,()=>seatUse(key),2.85)
  }
  // Start the idle sound only after a driver gesture. Muting never changes ignition.
  let audio=null,idle=null,gain=null,muted=false
  function releaseIdle(){
    if(!idle)return
    idle.onended=null
    idle.disconnect()
    idle.stop()
    idle=null
  }
  function engineSound(on){
    try{
      if(on&&!audio&&globalThis.AudioContext){
        audio=new globalThis.AudioContext()
        gain=audio.createGain();gain.gain.value=0;gain.connect(audio.destination)
      }
      if(!audio)return
      const now=audio.currentTime
      gain.gain.cancelScheduledValues(now)
      if(on){
        // A rapid restart may precede the previous 150 ms fade-out.
        releaseIdle()
        audio.resume()?.catch(()=>{})
        idle=audio.createOscillator();idle.type='triangle'
        idle.frequency.setValueAtTime(28,now)
        idle.frequency.exponentialRampToValueAtTime(83,now+.25)
        idle.frequency.exponentialRampToValueAtTime(42,now+.91)
        const source=idle
        source.onended=()=>{
          source.disconnect()
          if(idle===source)idle=null
        }
        source.connect(gain);source.start()
        gain.gain.setTargetAtTime(muted?0:.052,now,.04)
        gain.gain.setTargetAtTime(muted?0:.027,now+.32,.18)
      }else{
        gain.gain.setTargetAtTime(0,now,.035)
        idle?.stop(now+.15)
      }
    }catch{}
  }
  ctx.onDispose?.(()=>{
    try{releaseIdle();gain?.disconnect()}finally{audio?.close()?.catch(()=>{})}
  })
  const controls=near.dashboard?.controls??{}
  function ignition(on){
    if(on===running)return
    running=on
    engineSound(on)
    syncDashboard()
  }
  function syncDashboard(){
    for(const p of Object.values(vehicle.parts)){
      const dash=p.dashboard
      dash?.controls?.starter?.material.color.set(running?0x22825c:0x932b21)
      for(const obj of [dash?.instrument,dash?.centerScreen])if(obj)obj.visible=running||cabinLights
    }
  }
  if(controls.starter){
    paddedSmall(controls.starter,[.024,.024,.012],null,0,()=>ctx.resting&&seated?.key==='driver')
    ctx.interact(controls.starter,()=>{
      if(!ctx.resting||seated?.key!=='driver'){ctx.say('请先坐上驾驶位。');return}
      ignition(!running)
      ctx.say(running?'发动机已启动 · P 挡驻车。再次点击绿色按钮熄火。':'发动机已熄火。')
    },1.6)
  }
  if(controls.headlight?.isMesh)ctx.interact(controls.headlight,()=>{
    if(!ctx.resting||!seated||seated.key!=='driver'){ctx.say('请进入驾驶位操作车灯。');return}
    setLights('headlights')
  },1.55)
  if(controls.cabinLight?.isMesh)ctx.interact(controls.cabinLight,()=>{
    if(!ctx.resting||!seated){ctx.say('请先入座。');return}
    setLights('cabin')
  },1.7)
  // An actual seat-belt buckle is a second reachable exit target; no
  // invisible HUD hitbox. Host's normal Q/movement egress also works.
  for(const [key,mesh] of Object.entries(near.cabin?.exitTargets??{})){
    if(mesh?.isMesh){paddedSmall(mesh,[.043,.063,.065],null,0,()=>ctx.resting&&seated?.key===key);ctx.interact(mesh,()=>{if(seated?.key===key&&ctx.resting)seatUse(key)},1.65)}
  }
  setInitialLights()
  function update({player,dt,resting,silent=false}){
    if(muted!==!!silent){
      muted=!!silent
      if(gain&&running){
        gain.gain.cancelScheduledValues(audio.currentTime)
        gain.gain.setTargetAtTime(muted?0:.027,audio.currentTime,.025)
      }
    }
    physicalFeet=player
    ground=feetGround(player)
    if(!ground){
      if(activeCells.size)syncCells(new Set())
    }else if(!syncCells(makeUnion())){
      // A returning ground player may overlap a previously inactive cell.
      // Hold exact poses until safe rearm; do not trap them or alter feet.
      return
    }
    if(wasResting&&!resting&&seated){
      const d=doors.get(seated.door)
      // Standard Q/W stand is immediate by host contract. Open the relevant
      // leaf naturally, but keep physical feet where they were and avoid sweep.
      if(d.q<.88)command(d.name,'open')
      if(running)ignition(false)
      seated=null
    }
    wasResting=Boolean(resting)
    let remaining=clamp(Number.isFinite(dt)?dt:0,0,.35)
    while(remaining>1e-7){
      const t=Math.min(.02,remaining);remaining-=t
      for(const d of doors.values())updateDoor(d,t)
    }
  }
  return {update,command,doorProgress:name=>doors.get(name)?.q??0,
    get running(){return running},get headlights(){return headlights},get cabinLights(){return cabinLights},
    get seated(){return seated?.key??null},
    get activeGateCount(){return activeCells.size}}
}
