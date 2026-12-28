import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {GARAGE as G,VEHICLE as V,garageContains,vehicleDoorPoint,clamp01} from './garage-space.js'
import {createGarageMotorSound} from './garage-motor.js'
import {createG450d} from './vehicle.js'

const center=(G.railLeft+G.railRight)/2,opening=G.railRight-G.railLeft
const bottom=G.floor+.003,top=2.79,rollRadius=.23,rollCenterZ=G.doorZ-rollRadius
const travel=G.clearHeight-bottom
const slatCount=31,pitch=(top-bottom)/slatCount
const gateClear=G.floor+1.70+.067 // host capsule height, safety margin
const ground=p=>!!p&&p.y>=-.2&&p.y<2.90
const sensor=p=>ground(p)&&Math.abs(p.x-center)<opening/2+.24&&Math.abs(p.z-G.doorZ)<.32
const slatBox=(x,y,z,w,h,d,r=0)=>[x,y,z,w,h,d,r]
const speedMax=.265,accel=1.6,stepMax=.025

// Arc-length table for an inward winding, fixed-thickness spiral. The
// curtain travels vertically through real guides then bends onto a drum
// under its housing. No slat scales or disappears, including full-open.
const curve=[]
{
  let distance=0,prevY=top,prevZ=G.doorZ
  for(let i=0;i<=1000;i++){
    const a=i*.016,r=rollRadius-.016*a/(2*Math.PI)
    const y=top+r*Math.sin(a),z=rollCenterZ+r*Math.cos(a)
    if(i)distance+=Math.hypot(y-prevY,z-prevZ)
    curve.push({distance,y,z,angle:Math.atan2(-r*Math.sin(a)-.016/(2*Math.PI)*Math.cos(a),r*Math.cos(a)-.016/(2*Math.PI)*Math.sin(a))})
    prevY=y;prevZ=z
  }
}
export function garageSlatPose(index,progress){
  const s=bottom+(index+.5)*pitch+clamp01(progress)*travel
  if(s<=top)return {y:s,z:G.doorZ,angle:0}
  const len=s-top
  let lo=0,hi=curve.length-1
  while(hi-lo>1){const mid=(lo+hi)>>1;if(curve[mid].distance<len)lo=mid;else hi=mid}
  const a=curve[lo],b=curve[hi],f=clamp01((len-a.distance)/(b.distance-a.distance))
  // Interpolate rotation on a circle, not across its atan2 discontinuity.
  const angle=a.angle+Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle))*f
  return {y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f,angle}
}
export const garageDoorDimensions=Object.freeze({bottom,top,travel,slatCount,pitch,opening,gateClear,center,rollRadius})
export function garageDoorBottom(q){return bottom+travel*clamp01(q)}

function material(ctx,color,kind,extra={}){
  const m=new T.MeshBasicMaterial({color,...extra})
  if(kind)ctx.lighting?.finish?.(m,kind)
  return m
}
function geometry(parts){
  const geos=parts.map(([x,y,z,w,h,d,r])=>{
    let g=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
    if(g.index){const a=g.toNonIndexed();g.dispose();g=a}
    return g.translate(x,y,z)
  })
  const merged=mergeGeometries(geos,false)
  for(const g of geos)g.dispose()
  return merged
}
function batch(parent,parts,mat,name){
  const mesh=new T.Mesh(geometry(parts),mat);mesh.name=name;parent.add(mesh);return mesh
}
function solidBox(ctx,parent,mat,x,y,z,w,h,d,name,clear=false){
  const mesh=batch(parent,[slatBox(x,y,z,w,h,d)],mat,name)
  ctx.cuboid(x,y,z,w,h,d,clear?{blocksSight:false}:undefined)
  return mesh
}
const lightPoints=[[-3.94,2.99,-2.68],[-3.94,2.99,-.64],[-3.94,2.99,1.37]]
function litSurface(parent,mat,color,w,h,x,y,z,rx=0,ry=0,name='garage-light-pool'){
  const g=new T.PlaneGeometry(w,h,Math.max(2,Math.ceil(w/.26)),Math.max(2,Math.ceil(h/.26)))
  g.rotateX(rx);g.rotateY(ry);g.translate(x,y,z)
  const a=g.attributes.position,n=g.attributes.normal,data=[]
  const base=new T.Color(color)
  for(let i=0;i<a.count;i++){
    let warm=0
    for(const lamp of lightPoints){
      const dx=lamp[0]-a.getX(i),dy=lamp[1]-a.getY(i),dz=lamp[2]-a.getZ(i)
      const length=Math.sqrt(dx*dx+dy*dy+dz*dz)
      const face=Math.max(0,(n.getX(i)*dx+n.getY(i)*dy+n.getZ(i)*dz)/(length+.001))
      warm+=Math.max(0,1-length/4)**2*(.3+.7*face)
    }
    warm=Math.min(1.4,warm)
    data.push(base.r*(.55+.75*warm),base.g*(.57+.57*warm),base.b*(.62+.35*warm))
  }
  g.setAttribute('color',new T.Float32BufferAttribute(data,3))
  const mesh=new T.Mesh(g,mat);mesh.name=name;parent.add(mesh);return mesh
}

// Local optical spill from the R4 car lights. A projected soft patch is
// not a global light or extra render pass; it follows actual shutter height,
// so a fully open doorway never has a floating illumination quadrilateral.
function createVehicleLampSpill(root,ctx){
  const size=64,data=new Uint8Array(size*size*4)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5-size/2)/(size/2),v=(y+.5-size/2)/(size/2)
    const a=Math.max(0,(Math.exp(-3.6*(u*u+v*v))-Math.exp(-3.6))/(1-Math.exp(-3.6)))
    const k=(y*size+x)*4;data[k]=data[k+1]=data[k+2]=255;data[k+3]=Math.round(a*255)
  }
  const map=new T.DataTexture(data,size,size)
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true
  const rows=[]
  function patch(name,color,x,y,z,w,h,rx,ry,opacity){
    const mat=new T.MeshBasicMaterial({color,map,opacity,transparent:true,depthWrite:false,
      blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
    const m=new T.Mesh(new T.PlaneGeometry(w,h),mat);m.name=name;m.position.set(x,y,z)
    m.rotation.set(rx,ry,0);m.visible=false;m.renderOrder=2;root.add(m)
    ctx.lighting?.markShadow?.(m,{cast:false,receive:false,dynamic:true});return m
  }
  for(const hand of [-1,1]){
    const x=V.x+hand*.69
    rows.push({
      floor:patch('vehicle-front-light-floor-spill',0xc5dcff,x,G.floor+.016,1.82,1.02,1,-Math.PI/2,0,.46),
      sh:patch('vehicle-headlight-shutter-spill',0xc2ddff,x,1.04,G.doorZ-.036,1.08,1,0,Math.PI,.39),
      rear:patch('vehicle-rear-light-wall-spill',0xf04b45,V.x+hand*.75,.805,G.back+.017,.63,.47,0,0,.28),
      tailFloor:patch('vehicle-rear-light-floor-spill',0xdc3c37,V.x+hand*.73,G.floor+.017,-3.65,.55,.63,-Math.PI/2,0,.15)
    })
  }
  ctx.onDispose?.(()=>map.dispose())
  return function update(enabled,progress){
    const b=garageDoorBottom(progress),lower=Math.max(.57,b+.015),top=1.43
    const length=.56+.32*clamp01(progress*3)
    for(const r of rows){
      r.floor.visible=enabled;r.floor.scale.y=length;r.floor.position.z=1.51+length/2
      r.sh.visible=enabled&&lower<top
      r.sh.scale.y=Math.max(.001,top-lower);r.sh.position.y=(top+Math.min(lower,top))/2
      r.rear.visible=r.tailFloor.visible=enabled
    }
  }
}

export function createGarage(ctx,{onCommand=()=>{},onSettled=()=>{},makeSound=createGarageMotorSound}={}){
  const root=ctx.root,shell=new T.Group()
  shell.name='garage-r2';root.add(shell)
  const stone=material(ctx,0xb8b7b3,'stone')
  const concrete=material(ctx,0x999c9c,'stone')
  const fascia=material(ctx,0x343a3d,'iron')
  const aluminum=material(ctx,0x53585b,'iron')
  const joint=material(ctx,0x232629,'paint')
  const hardware=material(ctx,0x777d80,'iron')
  const rubber=material(ctx,0x242321,null)
  const yellow=material(ctx,0xbaa35b,'paint')
  const fixtureMat=material(ctx,0x42484a,'iron')
  const wallLit=material(ctx,0xffffff,'paint',{vertexColors:true})
  const floorLit=material(ctx,0xffffff,'stone',{vertexColors:true})
  const lampMat=material(ctx,0xffd7a0,null)
  const glowMat=material(ctx,0xa06c36,null)
  // Rear WC and staircase walls belong to house.js. The new garage wraps
  // around those unchanged rooms; only the front half jogs into the old
  // shoe-bench width for realistic four-door opening space.
  solidBox(ctx,shell,stone,-5.88,1.58,-.96,.14,3.00,6.32,'west-extended-garage-wall')
  solidBox(ctx,shell,stone,-5.635,1.59,-4.07,.35,3.02,.10,'rear-wall-extension')
  solidBox(ctx,shell,stone,-2.445,1.59,-1.81,.13,3.02,.02,'wc-wall-return-seam')
  solidBox(ctx,shell,stone,-1.875,1.58,.16,.15,3.00,3.92,'front-jog-eastern-wall')
  // A stepped roof below the original second-floor volume; never touch
  // the upstairs structure or the entrance's central corridor.
  solidBox(ctx,shell,stone,-5.775,3.16,-1.56,.35,.16,5.12,'west-roof-extension')
  solidBox(ctx,shell,stone,-3.875,3.16,1.61,4.15,.16,1.22,'front-garage-roof-extension')
  batch(shell,[[-3.875,3.16,2.223,4.15,.155,.032],[-5.948,3.16,-.94,.018,.155,6.36]],fascia,'steel-drip-fascia')
  // Single continuous-height anti-slip slabs and the apron remain within
  // the original lot red line z<=2.5.
  solidBox(ctx,shell,concrete,-4.16,.042,-2.96,3.58,G.floor-.002,2.32,'rear-concrete-slab',true)
  solidBox(ctx,shell,concrete,-3.875,.042,.31,4.15,G.floor-.002,4.22,'front-concrete-slab',true)
  // Lit finishes have separately sampled vertices so lamp switching visibly
  // changes concrete and walls, not just the lamp's emissive card.
  litSurface(shell,floorLit,0xaab0b1,3.28,2.22,-4.17,.083,-2.91,-Math.PI/2,0,'rear-floor-warm-bounce')
  litSurface(shell,floorLit,0xaab0b1,3.86,3.90,-3.88,.083,.15,-Math.PI/2,0,'front-floor-warm-bounce')
  litSurface(shell,wallLit,0xbebfbc,6.12,2.98,-5.808,1.59,-.96,0,Math.PI/2,'west-wall-light-pool')
  litSurface(shell,wallLit,0xb3b7b5,3.28,2.98,-4.17,1.59,-4.018,0,0,'rear-wall-light-pool')
  litSurface(shell,wallLit,0xc0c0b9,2.18,2.98,-2.512,1.59,-2.91,0,-Math.PI/2,'rear-right-wall-light-pool')
  litSurface(shell,wallLit,0xc0c0b9,3.90,2.98,-1.952,1.59,.15,0,-Math.PI/2,'front-right-wall-light-pool')
  litSurface(shell,wallLit,0xc0c0b9,.56,2.98,-2.23,1.59,-1.798,0,0,'jog-light-pool')
  litSurface(shell,wallLit,0xe1e0d8,3.28,2.22,-4.17,3.075,-2.91,Math.PI/2,0,'rear-ceiling-light-pool')
  litSurface(shell,wallLit,0xe1e0d8,3.86,3.90,-3.88,3.075,.15,Math.PI/2,0,'front-ceiling-light-pool')
  const floorLines=[]
  for(let z=-3.65;z<1.91;z+=.56){
    const right=z<G.jog?G.rearRight:G.frontRight
    floorLines.push([(G.left+right)/2,.085,z,right-G.left-.020,.003,.013])
  }
  for(const x of [-5.22,-4.63,-4.04,-3.45,-2.86]){
    floorLines.push([x,.085,-.96,.013,.003,5.99])
  }
  floorLines.push([-2.27,.085,.15,.013,.003,3.78])
  for(let z=2.19;z<2.39;z+=.05)floorLines.push([-3.88,.084,z,3.82,.003,.008])
  batch(shell,floorLines,joint,'grooved-concrete-and-expansion-joints')
  const drain=[]
  batch(shell,[[center,.086,2.015,opening,.006,.086]],joint,'recessed-linear-drain')
  for(let x=G.railLeft+.06;x<G.railRight;x+=.067)drain.push([x,.091,2.015,.021,.006,.085])
  batch(shell,drain,hardware,'drain-metal-grating')
  // Protection strips and wheel stops are outside the occupied envelope's
  // passenger-door swept arcs; the tool cabinet is rear-side, not in the aisle.
  const protect=[]
  for(const z of [-.8,.17,1.08]){
    protect.push([-5.797,.83,z,.029,.17,.76,.008],[-1.964,.83,z,.029,.17,.76,.008])
  }
  batch(shell,protect,rubber,'wall-door-edge-bumpers')
  for(const s of [-1,1])solidBox(ctx,shell,rubber,V.x+s*.79,.119,V.z-V.wheelbase/2-.30,.40,.074,.13,'rear-wheel-stop')
  batch(shell,[[-5.56,.124,-3.62,.15,.035,.18],[-2.67,.124,-3.62,.15,.035,.18]],yellow,'parking-reference-stops')
  const arcParts=[]
  for(const s of [-1,1])for(const hinge of V.doorHinges){
    const pts=[]
    for(let n=0;n<=10;n++)pts.push(vehicleDoorPoint(s,hinge,n*V.doorMaxAngle/10))
    for(let n=1;n<pts.length;n+=2){
      const a=pts[n-1],b=pts[n],dx=b[0]-a[0],dz=b[1]-a[1]
      const g=new T.BoxGeometry(Math.hypot(dx,dz),.003,.012).rotateY(-Math.atan2(dz,dx)).translate((a[0]+b[0])/2,.087,(a[1]+b[1])/2)
      if(g.index){arcParts.push(g.toNonIndexed());g.dispose()}else arcParts.push(g)
    }
  }
  const clearanceMarker=new T.Mesh(mergeGeometries(arcParts,false),yellow)
  clearanceMarker.name='estimated-60-degree-door-sweep-guides';shell.add(clearanceMarker)
  for(const a of arcParts)a.dispose()
  solidBox(ctx,shell,fixtureMat,-5.59,1.04,-3.69,.32,.88,.48,'rear-wall-mounted-tool-cabinet')
  batch(shell,[[-5.412,1.04,-3.69,.024,.82,.42],[-5.386,1.19,-3.63,.028,.13,.025]],aluminum,'tool-cabinet-door-and-pull')
  batch(shell,[[-5.62,1.51,-3.70,.32,.035,.48],[-5.67,1.63,-3.81,.09,.19,.10],[-5.61,1.60,-3.65,.10,.14,.10],[-5.53,1.58,-3.50,.15,.10,.20]],hardware,'maintenance-shelf-and-bottles')
  const ext=new T.Mesh(new T.CylinderGeometry(.071,.071,.31,16),material(ctx,0x8d2928,'paint'))
  ext.name='wall-extinguisher';ext.position.set(-5.68,.43,-3.23);shell.add(ext)
  batch(shell,[[-5.68,.605,-3.23,.071,.054,.07],[-5.68,.645,-3.23,.13,.025,.037]],joint,'extinguisher-handle')
  // Exterior downspout meets the new canopy instead of hanging in vehicle space.
  const pipe=new T.Mesh(new T.CylinderGeometry(.047,.047,2.98,12),hardware)
  pipe.position.set(-5.872,1.57,2.18);pipe.name='garage-canopy-downspout';shell.add(pipe)
  batch(shell,[[-5.872,.37,2.18,.105,.035,.105],[-5.872,1.98,2.18,.105,.035,.105]],fascia,'downspout-clips')
  // Thin flush ceiling LED fixtures, tracks and photoelectric sensor.
  const lamps=[],bulbs=[],emitEdges=[]
  for(const [x,cy,z] of lightPoints){
    lamps.push([x,3.035,z,.74,.052,.26])
    bulbs.push([x,3.003,z,.68,.022,.205])
    emitEdges.push([x,2.991,z,.60,.004,.17])
  }
  batch(shell,lamps,fixtureMat,'ceiling-led-housings')
  const emit=batch(shell,bulbs,lampMat,'sensor-led-diffusers')
  const rims=batch(shell,emitEdges,glowMat,'warm-diffuser-inner-face')
  ctx.lighting?.markShadow?.(emit,{cast:false,receive:false})
  ctx.lighting?.markShadow?.(rims,{cast:false,receive:false})
  batch(shell,[[-2.20,2.475,1.77,.16,.085,.12],[-2.20,2.422,1.77,.10,.031,.069]],fixtureMat,'motion-sensor')
  const sensorMat=material(ctx,0x70a897,null)
  batch(shell,[[G.railLeft+.025,.36,G.doorZ-.065,.053,.047,.071],[G.railRight-.025,.36,G.doorZ-.065,.053,.047,.071]],sensorMat,'two-sided-safety-beams')
  // R3 replaces only the temporary full-size calibration geometry.
  const car=createG450d(ctx,root)
  const vehicleSpill=createVehicleLampSpill(root,ctx)

  // Continuous side channels and capped drum housing. A 2.448m clear
  // opening stays above the 2m vehicle and 1.70m player.
  const guides=[],railEdges=[]
  for(const s of [-1,1]){
    const x=s<0?G.railLeft-.042:G.railRight+.042
    guides.push([x,1.438,G.doorZ,.084,2.714,.145])
    railEdges.push([x+s*.028,1.438,G.doorZ-.055,.012,2.714,.014],[x+s*.028,1.438,G.doorZ+.055,.012,2.714,.014])
    ctx.cuboid(x,1.375,G.doorZ,.084,2.59,.145)
  }
  batch(shell,guides,fascia,'two-deep-metal-guide-channels')
  batch(shell,railEdges,hardware,'guide-corner-lips')
  solidBox(ctx,shell,fascia,center,2.802,G.doorZ-.235,opening+.16,.544,.546,'roller-drum-housing')
  batch(shell,[[center,2.81,G.doorZ+.046,opening+.16,.51,.027],[center,2.548,G.doorZ-.21,opening+.14,.035,.49]],aluminum,'housing-service-panels')
  batch(shell,[[G.railLeft-.025,2.82,G.doorZ-.39,.13,.18,.16],[G.railRight+.025,2.82,G.doorZ-.39,.13,.18,.16]],hardware,'motor-end-cap-and-axle-brackets')
  // Small horizontal ridges and seams are rigid meshes, instanced per slat.
  // The entire collection follows a vertical-to-spiral path over the drum.
  // Preserve the public shadow-test anchor around the actual moving assembly;
  // existing detailed names and physical axes remain unchanged.
  const shutter=new T.Group();shutter.name='shutter';shutter.userData.moving=true;root.add(shutter)
  const curtains=new T.Group();curtains.name='garage-rolling-curtain';curtains.userData.moving=true;shutter.add(curtains)
  const slatWidth=opening+.026
  const slatGeo=geometry([[0,0,0,slatWidth,pitch-.006,.030],[0,pitch*.29,.016,slatWidth,.009,.013],[0,-pitch*.29,-.016,slatWidth,.008,.012]])
  const gapGeo=geometry([[0,-pitch*.46,0,slatWidth,.006,.036]])
  const slats=new T.InstancedMesh(slatGeo,aluminum,slatCount),seams=new T.InstancedMesh(gapGeo,joint,slatCount)
  slats.name='rigid-curtain-slats';seams.name='slat-hinge-seams'
  slats.frustumCulled=false;seams.frustumCulled=false
  slats.instanceMatrix.setUsage(T.DynamicDrawUsage);seams.instanceMatrix.setUsage(T.DynamicDrawUsage)
  curtains.add(slats,seams)
  const seal=batch(curtains,[[0,.028,0,slatWidth,.040,.050],[0,.006,0,slatWidth,.012,.056]],rubber,'rubber-leading-edge')
  for(const m of [slats,seams,seal])ctx.lighting?.markShadow?.(m,{cast:false,receive:true,dynamic:true})
  const transform=new T.Object3D()
  let progress=0,desired=0,velocity=0,settledClosed=true,touched=false,pendingWrite=false
  let player=null,armed=false,refused=false,power=0
  const gate=ctx.gate(center,G.doorZ,opening,.115)
  const motor=makeSound()
  ctx.onDispose(()=>motor.dispose())
  function draw(q){
    for(let i=0;i<slatCount;i++){
      const pose=garageSlatPose(i,q)
      transform.position.set(center,pose.y,pose.z);transform.rotation.x=pose.angle
      transform.updateMatrix();slats.setMatrixAt(i,transform.matrix);seams.setMatrixAt(i,transform.matrix)
    }
    slats.instanceMatrix.needsUpdate=true;seams.instanceMatrix.needsUpdate=true
    seal.position.set(center,garageDoorBottom(q),G.doorZ)
  }
  function sync(q,active){
    const wants=active&&garageDoorBottom(q)<gateClear
    if(wants===armed)return true
    if(!gate(wants))return false
    armed=wants;return true
  }
  function backOff(){
    desired=1;velocity=0
    if(!refused){refused=true;ctx.say('车库门检测到门下有人，已回弹开启。')}
  }
  function command(target){
    touched=true;pendingWrite=true;onCommand();motor.unlock();refused=false
    if(target===0&&sensor(player)){backOff();return}
    desired=target
    ctx.say(target===null?'车库卷帘暂停。':target===1?'电动卷帘正在开启。':'电动卷帘正在关闭。')
  }
  const buttonMat=material(ctx,0x53595c,'iron'),iconMat=material(ctx,0xe7dfcd,null)
  for(const inside of [false,true]){
    const panel=new T.Group();panel.name=inside?'garage-control-inside':'garage-control-outside'
    panel.position.set(inside?-1.969:-1.875,1.32,inside?1.76:2.19)
    if(inside)panel.rotation.y=-Math.PI/2
    root.add(panel)
    batch(panel,[[0,0,0,.136,.326,.035,.012]],fixtureMat,'weatherproof-three-button-controller')
    for(const [tag,target,y] of [['open',1,.101],['stop',null,0],['close',0,-.101]]){
      const button=batch(panel,[[0,y,.025,.092,.080,.035,.009]],buttonMat,'garage-'+tag+'-'+(inside?'inside':'outside'))
      const ico=new T.Shape()
      if(target===null){ico.moveTo(-.014,-.014);ico.lineTo(.014,-.014);ico.lineTo(.014,.014);ico.lineTo(-.014,.014);ico.closePath()}
      else{const s=target===1?1:-1;ico.moveTo(0,.023*s);ico.lineTo(-.026,-.017*s);ico.lineTo(.026,-.017*s);ico.closePath()}
      const icon=new T.Mesh(new T.ShapeGeometry(ico),iconMat)
      icon.position.set(0,y,.044);panel.add(icon)
      ctx.interact(button,()=>command(target),2.8)
    }
  }
  draw(0)
  function restore(closed){
    if(touched)return
    settledClosed=Boolean(closed);desired=closed?0:1
    if(!player){progress=desired;velocity=0;draw(progress)}
  }
  function finish(){
    if((progress!==0&&progress!==1)||velocity!==0||desired!==progress)return
    const closed=progress===0
    if(pendingWrite||closed!==settledClosed){
      pendingWrite=false;settledClosed=closed;onSettled(closed)
      ctx.say(closed?'车库门已关闭。':'车库门已打开。')
    }
  }
  function update(p,dt,muted,resting=false,view=null){
    player=p
    const active=ground(p)
    if(!sync(progress,active)&&(desired!==1||velocity<0))backOff()
    let remain=Math.max(0,Math.min(.5,Number.isFinite(dt)?dt:0))
    while(remain>1e-8){
      const step=Math.min(stepMax,remain);remain-=step
      // Photoelectric beam prevents a dangerous descent even before the
      // bottom reaches capsule height. The real gate check is the second guard.
      if(((desired===0&&progress>1e-7)||velocity<0)&&sensor(p)){backOff();break}
      let wanted=0
      if(desired!==null){
        const delta=desired-progress
        if(Math.abs(delta)<1e-8){progress=desired;velocity=0;break}
        wanted=Math.sign(delta)*Math.min(speedMax,Math.sqrt(2*accel*Math.abs(delta)))
      }
      velocity+=Math.max(-accel*step,Math.min(accel*step,wanted-velocity))
      let next=clamp01(progress+velocity*step)
      if(desired!==null&&((desired===1&&next>=1)||(desired===0&&next<=0))){next=desired;velocity=0}
      if(next===progress)continue
      if(!sync(next,active)){
        // A saved closed door may rearm while a player already occupies
        // its threshold. Raising the panel away from them is safe even
        // while gate(true) refuses; never strand them beneath the curtain.
        if(next>progress && desired===1 && !armed){progress=next;draw(progress);continue}
        backOff();break
      }
      progress=next;draw(progress)
    }
    finish()
    const lit=progress>.015||desired===1||garageContains(p)
    const safeDt=Math.max(0,Math.min(.5,Number.isFinite(dt)?dt:0))
    power+=(Number(lit)-power)*(1-Math.exp(-safeDt*4.8))
    // Local light gradient and actual warm LEDs. No town lights, reflection
    // cameras or rendering loops are created.
    car.update(power,ctx.weather?.wetness??.7,p,dt,resting,view,muted)
    vehicleSpill(car.headlights,progress)
    const ambient=.31+.69*power
    wallLit.color.setScalar(ambient);floorLit.color.setScalar(.35+.65*power)
    lampMat.color.setRGB(.14+1.25*power,.113+.88*power,.08+.46*power)
    glowMat.color.setRGB(.14+.95*power,.10+.53*power,.04+.20*power)
    sensorMat.color.setRGB(1-progress*.8,.23+progress*.55,.16+progress*.24)
    const audible=p&&ground(p)?clamp01(1-Math.hypot(p.x-center,p.z-G.doorZ)/7):0
    motor.update(velocity/speedMax,audible,muted)
  }
  function isolation(p){
    if(!garageContains(p))return null
    const fade=clamp01((G.front-p.z)/.18)
    return (.82-.69*progress)*fade
  }
  return {restore,update,isolation,get progress(){return progress},get light(){return power}}
}
