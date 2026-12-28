import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Measured from house.js: the tracks ran z=-3.775..+.305, and the fixed
// sidelight's jamb starts at z=.217. Close into the new jambs, not the old
// 3.2m gate. Keep the covered return corridor north of z=-3.775 clear.
const railMin=-3.775,railMax=.305
const sealMin=-3.743,sealMax=.242,overlap=.055
const width=(sealMax-sealMin+3*overlap)/4
const pitch=width-overlap
const stagger=.012
const first=sealMin+width/2
const depth=.048
const bottom=.094,top=2.851,h=top-bottom,y=(top+bottom)/2
const centerX=7.3045
const tracks=Object.freeze([7.210,7.273,7.336,7.399])
const clamp=v=>Math.max(0,Math.min(1,v))

export const courtyardDimensions=Object.freeze({
  railMin,railMax,sealMin,sealMax,overlap,width,pitch,bottom,top,tracks,
  openClear:.231-(first+3*stagger+width/2)
})

// In a telescoping sash the leading leaf runs before picking up its
// neighbours. One leaf remains parked against the rear jamb, leaving a
// permanent physical stack barrier. Staggered pulls stay individually visible.
export function courtyardCenters(progress){
  const travel=3*clamp(progress)
  return tracks.map((x,i)=>first+i*stagger+Math.max(0,travel-(3-i))*(pitch-stagger))
}

const cellSize=.075
const gateMin=sealMin,gateMax=sealMax
const minPlayerY=-.20,maxPlayerY=2.80
const MAX_DT=.025,SPEED=.55,ACCEL=5
const roomLight=[[4.56,1.96,-2.99,1.46],[1.734,1.6,.278,.55]]
function material(ctx,color,kind,extra={}){
  const m=new T.MeshBasicMaterial({color,...extra})
  if(kind)ctx.lighting?.finish?.(m,kind,kind==='glass'?[]:roomLight)
  return m
}
function mergeBoxes(parent,parts,mat,name){
  const geometries=parts.map(([x,y,z,w,h,d,r])=>{
    const g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
    // RoundedBoxGeometry is non-indexed; use the same attribute layout for
    // straight and rounded pieces in a single hardware/frame mesh.
    const a=g.index?g.toNonIndexed():g
    if(a!==g)g.dispose()
    return a.translate(x,y,z)
  })
  const geo=mergeGeometries(geometries,false)
  for(const g of geometries)g.dispose()
  const mesh=new T.Mesh(geo,mat)
  mesh.name=name
  parent.add(mesh)
  return mesh
}

export function createCourtyardDoor(ctx,{onCommand=()=>{},onSettled=()=>{}}={}){
  const {root}=ctx
  const staticFrame=new T.Group()
  staticFrame.name='courtyard-four-track-jambs'
  root.add(staticFrame)
  const aluminum=material(ctx,0x424649,'iron')
  const edge=material(ctx,0x676f71,'iron')
  const channel=material(ctx,0x1c2225,'paint')
  const gasket=material(ctx,0x1b1f20,null)
  const warm=material(ctx,0xa87951,'wood')
  const pullMetal=material(ctx,0x596062,'iron')
  const lockMetal=material(ctx,0x7a7e7c,'iron')
  // One planar pane per leaf. This avoids the previous two large faces per
  // box doubling tint and droplets fourfold in the stacked opening.
  const paneMat=material(ctx,0xa9c2ce,'glass',{
    opacity:.080,transparent:true,depthWrite:false,side:T.DoubleSide
  })
  paneMat.forceSinglePass=true
  const fixed=[],bright=[],black=[],timber=[]
  const len=railMax-railMin,zc=(railMin+railMax)/2
  // 16mm flush sill, four recessed dark channels and two raised rail beads
  // per track; board ends are covered, without inventing a step across.
  fixed.push([centerX,.073,zc,.300,.016,len])
  fixed.push([centerX,2.864,zc,.275,.056,len])
  for(const x of tracks){
    black.push([x,.082,zc,.040,.003,len-.026])
    bright.push([x-.019,.084,zc,.006,.006,len-.026])
    bright.push([x+.019,.084,zc,.006,.006,len-.026])
    black.push([x,2.837,zc,.045,.012,len-.030])
    bright.push([x-.0215,2.831,zc,.008,.015,len-.030])
    bright.push([x+.0215,2.831,zc,.008,.015,len-.030])
  }
  for(const x of [7.157,7.452])timber.push([x,.078,zc,.045,.011,len])
  const sillDrainX=7.439
  black.push([sillDrainX,.083,zc,.013,.003,len-.065])
  for(let j=0;j<17;j++)bright.push([sillDrainX,.087,railMin+.15+j*.228,.014,.006,.016])
  // Continuous end seals cover all four tracks, including the former gap
  // between the inner-most rail and the adjacent fixed lite.
  for(const z of [-3.750,.256]){
    fixed.push([centerX,y,z,.275,h+.047,.050])
    for(const x of tracks){
      black.push([x,y,z+(z<0?.020:-.020),.051,h,.012])
      bright.push([x-.024,y,z+(z<0?.023:-.023),.005,h,.008])
    }
    ctx.cuboid(centerX,y,z,.275,h+.047,.050,{blocksSight:false})
  }
  // Low sill attachment covers the 60 mm gap between the timber floor
  // and courtyard decking. Its 81mm top is safe for the host step limit.
  ctx.cuboid(centerX,.068,zc,.300,.028,len,{blocksSight:false})
  // The parked first leaf is always present. Use a height-aware collider
  // here; do not try to move a cuboid. Other leaves have their own live gate
  // segments and the whole stacked band stays blocked at ground-floor level.
  ctx.cuboid(tracks[0],y,first,depth,h,width,{blocksSight:false})
  const jamb=mergeBoxes(staticFrame,fixed,aluminum,'four-channel-aluminum-frame')
  const railLip=mergeBoxes(staticFrame,bright,edge,'rail-beads-and-drains')
  const recess=mergeBoxes(staticFrame,black,channel,'recessed-guide-and-compression-stops')
  const floorTrim=mergeBoxes(staticFrame,timber,warm,'flush-timber-floor-edges')
  for(const m of [jamb,railLip,recess,floorTrim])ctx.lighting?.markShadow?.(m,{cast:true,receive:true})

  let progress=0,desired=0,speed=0,settled=false,touched=false,pendingWrite=false
  let player=null,lastFloor=false,blocked=false
  const armed=new Set(),gateCells=[]
  // Gate is an XZ rectangle only. Register small rail-aligned segments once
  // so no dynamic collider API or world changes are required.
  for(let track=1;track<tracks.length;track++){
    for(let lo=gateMin;lo<gateMax-1e-8;lo+=cellSize){
      const hi=Math.min(gateMax,lo+cellSize)
      gateCells.push({track,lo,hi,set:ctx.gate(tracks[track],(lo+hi)/2,depth,hi-lo)})
    }
  }
  function syncGates(p,active){
    const centers=courtyardCenters(p)
    const wanted=new Set()
    if(active)for(const cell of gateCells){
      const z=centers[cell.track]
      if(cell.lo<z+width/2 && cell.hi>z-width/2)wanted.add(cell)
    }
    const added=[]
    // Make new collision coverage safe before changing anything visual.
    // One refusal undoes every newly enabled cell. Existing cells are not
    // re-armed (gate(true) would recheck a player on an already blocked edge).
    for(const cell of wanted)if(!armed.has(cell)){
      if(!cell.set(true)){
        for(const a of added)a.set(false)
        return false
      }
      added.push(cell)
    }
    for(const cell of armed)if(!wanted.has(cell))cell.set(false)
    armed.clear()
    for(const cell of wanted)armed.add(cell)
    return true
  }
  function command(){
    touched=true;pendingWrite=true;onCommand()
    desired=desired===1?0:1
    blocked=false
    ctx.say(desired?'庭门正在合拢。':'庭门正在打开。')
  }
  const leaves=[]
  for(let i=0;i<tracks.length;i++){
    const sash=new T.Group()
    sash.name='courtyard-sash-'+i
    sash.userData.moving=true
    root.add(sash)
    sash.position.x=tracks[i]
    leaves.push(sash)
    const half=width/2,stile=.044,cap=.052
    const frame=[],lips=[],brushes=[],hardware=[]
    for(const z of [-half+stile/2,half-stile/2]){
      frame.push([0,y,z,depth,h,stile,.005])
      // Very fine anodized edges and separate compression strip/seal.
      for(const d of [-1,1]){
        lips.push([d*.0245,y,z+(z<0?.017:-.017),.004,h-.016,.006])
      }
      brushes.push([0,y,z+(z<0?stile/2:-stile/2),.020,h-.100,.012])
      // Meeting stiles overlap in Z without overlapping adjacent aluminum
      // cores in X (63mm track spacing minus 48mm frame depth).
      const d=z<0?-1:1
      brushes.push([d*.028,y,z,.011,h-.028,.020])
    }
    for(const t of [bottom+cap/2,top-cap/2]){
      frame.push([0,t,0,depth,cap,width,.004])
      for(const d of [-1,1])lips.push([d*.0245,t+(t===bottom+cap/2?.017:-.017),0,.003,.006,width-.012])
    }
    // Subtle glazing beads on all four edges (single pane inside the frame).
    for(const s of [-1,1]){
      for(const z of [-half+stile+.003,half-stile-.003])lips.push([s*.010,y,z,.007,h-.105,.008])
      for(const t of [bottom+cap+.004,top-cap-.004])lips.push([s*.010,t,0,.007,.008,width-2*stile])
    }
    const frameMesh=mergeBoxes(sash,frame,aluminum,'anodized-sash')
    const lipMesh=mergeBoxes(sash,lips,edge,'glazing-beads')
    const sealMesh=mergeBoxes(sash,brushes,gasket,'brush-and-compression-gaskets')
    // UV/rain position stays on the moving leaf; a small per-pane coordinate
    // offset avoids identical drops directly over each other when stacked.
    const paneShift=i*.071
    const paneGeom=new T.PlaneGeometry(width-2*stile+.010,h-2*cap+.012).rotateY(Math.PI/2).translate(0,y,paneShift)
    const pane=new T.Mesh(paneGeom,paneMat)
    pane.position.z=-paneShift
    pane.name='laminated-single-pane'
    sash.add(pane)
    // Pick the surface of the frame envelope. A hit on the center plane
    // would be rejected by the host as behind its own 48 mm gate.
    const bounds=new T.Box3(new T.Vector3(-depth/2,bottom,paneShift-half),
      new T.Vector3(depth/2,top,paneShift+half))
    const ray=new T.Ray(),inv=new T.Matrix4(),point=new T.Vector3()
    pane.raycast=function(caster,hits){
      ray.copy(caster.ray).applyMatrix4(inv.copy(this.matrixWorld).invert())
      if(!ray.intersectBox(bounds,point))return
      point.applyMatrix4(this.matrixWorld)
      const distance=point.distanceTo(caster.ray.origin)
      if(distance>=caster.near&&distance<=caster.far)hits.push({distance,object:this,point:point.clone()})
    }
    ctx.interact(pane,command,2.85)
    for(const m of [frameMesh,lipMesh,sealMesh])ctx.lighting?.markShadow?.(m,{cast:false,receive:true,dynamic:true})
    ctx.lighting?.markShadow?.(pane,{cast:false,receive:false,dynamic:true})
    // Real two-sided hardware on every leaf. A single selectable mesh per
    // pull contains the pull bar, escutcheon and two brackets. Inner/outer
    // face sticks outside that leaf's own 48mm collision rectangle.
    const z=half-.079
    for(const side of [-1,1]){
      // Only exposed faces carry projecting pulls. In the 15 mm inter-track
      // gap use a recessed grip so adjacent panels can actually pass.
      const exposed=(i===0&&side<0)||(i===3&&side>0)
      const parts=exposed?[
        [side*.027,1.18,z,.013,.395,.064,.005],
        [side*.071,1.18,z,.026,.340,.031,.010],
        [side*.050,1.045,z,.056,.034,.043,.007],
        [side*.050,1.315,z,.056,.034,.043,.007]
      ]:[
        [side*.023,1.18,z,.006,.380,.070,.002],
        [side*.027,1.18,z+.023,.005,.326,.012,.002],
        [side*.027,1.18,z-.023,.005,.326,.012,.002]
      ]
      const pull=mergeBoxes(sash,parts,pullMetal,'pull-'+(side<0?'living':'garden'))
      ctx.lighting?.markShadow?.(pull,{cast:false,receive:true,dynamic:true})
      ctx.interact(pull,command,3.15)
    }
    // Narrow meeting lock face and small strike fixings move with the sash;
    // the leader has a visible deadbolt at the closing stop.
    for(const s of [-1,1]){
      hardware.push([s*.025,1.075,half-.020,.006,.105,.024,.002])
      hardware.push([s*.029,1.075,half-.018,.009,.025,.012,.002])
    }
    if(i===3)hardware.push([0,1.075,half-.006,.026,.040,.015,.003])
    const lock=mergeBoxes(sash,hardware,lockMetal,'meeting-lock-and-keepers')
    ctx.lighting?.markShadow?.(lock,{cast:false,receive:true,dynamic:true})
  }
  function draw(p){
    const centers=courtyardCenters(p)
    for(let i=0;i<leaves.length;i++)leaves[i].position.z=centers[i]
  }
  draw(0)
  function restore(closed){
    if(touched)return
    settled=Boolean(closed)
    desired=closed?1:0
    // A load before the initial gameplay frame may restore immediately.
    // A late read with a player present must use the same protected motion.
    if(!player){progress=desired;speed=0;draw(progress)}
  }
  function finish(){
    if(progress!==desired||speed!==0)return
    const closed=progress===1
    if(pendingWrite||closed!==settled){
      pendingWrite=false;settled=closed
      onSettled(closed)
      ctx.say(closed?'客厅庭门已合上，回廊门可独立开关。':'枫庭的门打开了。')
    }
  }
  function refuse(){
    speed=0
    const closing=desired===1
    if(closing)desired=0 // anti-pinch: stop and retract from last safe pose
    if(!blocked){
      blocked=true
      ctx.say(closing?'庭门感应到门轨上的人，已停止并回开。':'庭门感应到门轨上的人，暂停开启。')
    }
  }
  function update(p,dt){
    player=p
    const ground=Boolean(p && p.y>=minPlayerY && p.y<maxPlayerY)
    if(ground!==lastFloor||ground&&!armed.size){
      if(!syncGates(progress,ground)){refuse()}
      lastFloor=ground
    }
    // Large dt may be accumulated by a distant shop. Advance in small
    // substeps so the leading leaf cannot jump past the next gate segment
    // or tunnel through a player during a fast reversal.
    let remaining=Math.min(.5,Math.max(0,Number.isFinite(dt)?dt:0))
    while(remaining>1e-8){
      const step=Math.min(MAX_DT,remaining)
      remaining-=step
      const delta=desired-progress
      if(Math.abs(delta)<1e-7){progress=desired;speed=0;break}
      // Symmetric acceleration/deceleration gives ~2.0s full travel with
      // continuous velocity on reversal. No setting of the terminal pose
      // directly on click; only mount/storage restoration may snap.
      const direction=Math.sign(delta)
      const wanted=direction*Math.min(SPEED,Math.sqrt(2*ACCEL*Math.abs(delta)))
      speed+=Math.max(-ACCEL*step,Math.min(ACCEL*step,wanted-speed))
      const raw=progress+speed*step
      let next=clamp(raw)
      if((delta>0&&next>=desired)||(delta<0&&next<=desired)){next=desired;speed=0}
      if(next===progress)continue
      if(!syncGates(next,ground)){refuse();break}
      progress=next;draw(progress)
    }
    finish()
  }
  return {restore,update,get closure(){return progress}}
}

// The 1.48 m opening between the two fixed north lights faces the gallery.
// Leave a short return visible in the opening so both pulls remain reachable.
export function createGalleryDoor(ctx,touch,save){
  const z=-3.975,center=8.84,travel=1.245,half=.765
  const leaf=new T.Group()
  leaf.name='gallery-glass-slider'
  leaf.userData.moving=true
  ctx.root.add(leaf)
  const metal=material(ctx,0x424649,'iron'),bronze=material(ctx,0x927251,'iron')
  const glass=material(ctx,0xa9c2ce,'glass',{opacity:.112,transparent:true,depthWrite:false,side:T.FrontSide})
  glass.forceSinglePass=true
  mergeBoxes(ctx.root,[
    [9.46,.079,z,2.84,.012,.085],[9.46,2.862,z,2.84,.066,.095],
    [8.055,1.456,z,.04,2.74,.077],
    [8.055,1.456,-3.917,.05,2.74,.064],
    [9.46,2.907,-3.918,2.84,.035,.17]
  ],metal,'gallery-track-and-stop')
  const frame=mergeBoxes(leaf,[...[-1,1].map(s=>[s*.738,1.454,0,.054,2.726,.046,.004]),
    [0,.122,0,1.422,.062,.046],[0,2.786,0,1.422,.062,.046]],metal,'gallery-frame')
  const pane=new T.Mesh(new T.BoxGeometry(1.43,2.613,.046),glass)
  pane.position.y=1.454
  pane.name='gallery-glass'
  leaf.add(pane)
  ctx.lighting?.markShadow?.(pane,{cast:false,receive:false,dynamic:true})
  ctx.lighting?.markShadow?.(frame,{cast:true,receive:true,dynamic:true})
  let q=0,target=0,settled=false,dirty=false,seen=false
  function toggle(){
    touch();dirty=true;target=1-target
    ctx.say(target?'回廊玻璃门正在关闭。':'回廊玻璃门正在打开。')
  }
  for(const s of [-1,1]){
    const handle=mergeBoxes(leaf,[
      [-.738,1.17,s*.042,.035,.36,.019,.008],
      [-.738,1.015,s*.030,.028,.025,.021],
      [-.738,1.325,s*.030,.028,.025,.021]
    ],bronze,s>0?'gallery-garden-pull':'gallery-hall-pull')
    ctx.interact(handle,toggle,2.8)
  }
  ctx.interact(frame,toggle,2.8)
  ctx.interact(pane,toggle,2.8)
  const cells=Array.from({length:56},(_,i)=>{
    const x=8.075+(i+.5)*.05
    return {x,set:ctx.gate(x,z,.05,.046),active:false}
  })
  function place(t,ground){
    const x=center+travel*(1-t*t*(3-2*t)),added=[]
    for(const cell of cells){
      cell.next=ground&&Math.abs(x-cell.x)<half+.024999
      if(cell.next&&!cell.active){
        if(!cell.set(true)){for(const c of added)c.set(false);return false}
        added.push(cell)
      }
    }
    for(const cell of cells){
      if(cell.active&&!cell.next)cell.set(false)
      cell.active=cell.next
    }
    q=t;leaf.position.set(x,0,z)
    return true
  }
  place(0,false)
  return {
    get closure(){return q*q*(3-2*q)},
    restore(v){target=Number(v);settled=v;if(!seen)place(target,false)},
    update(p,dt){
      const ground=!!p&&p.y>=minPlayerY&&p.y<maxPlayerY
      if(p)seen=true
      let time=Math.min(.5,Math.max(0,dt||0))
      do{
        const step=Math.min(time,.02);time-=step
        if(!place(q+Math.sign(target-q)*Math.min(step*.85,Math.abs(target-q)),ground)){
          if(target===1){target=0;dirty=true;ctx.say('门轨有人，回廊门已回开。')}
          break
        }
      }while(time>0&&q!==target)
      if(q===target&&(dirty||settled!==Boolean(q))){
        dirty=false;settled=Boolean(q);save(settled)
      }
    }
  }
}
