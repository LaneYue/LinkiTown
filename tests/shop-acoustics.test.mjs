import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,Scene,Texture} from 'three'
import {createRuntime} from '../src/core/runtime.js'
import {initPhysics} from '../src/runtime/physics/index.js'
import {createWalk,updateStreet} from '../src/runtime/player/town.js'
import {createEye} from '../src/runtime/player/camera.js'
import {mountShop,SIDEWALK} from '../src/city/shop.js'
import {createStreet} from '../src/city/street.js'
import {createLayout} from '../src/city/layout.js'
import katamenMeta from '../shops/katamen/shop.json' with {type:'json'}
import {createShop as createKatamen} from '../shops/katamen/index.js'

const meta={id:'gallery',lot:6,position:{x:3,z:1},facing:'north',indoor:[-3.6,-5.76,3.6,2.19]}

test('转向铺位的局部视角不影响室内边界，隔雨值限于有效范围',t=>{
  let frame,amount
  const shop=mountShop(meta,ctx=>{
    ctx.box(2,.5,-2,1,1,1,0xffffff)
    return {update(f){frame=f},get rainIsolation(){return amount}}
  },()=>{})
  t.after(shop.dispose)
  const camera=new PerspectiveCamera()
  shop.root.position.set(48,.159,16)
  shop.root.rotation.y=Math.PI
  const world=(x,y,z)=>shop.root.localToWorld(new Vector3(x,y,z))
  camera.position.copy(world(.8,1.2,-2))
  camera.lookAt(world(.8,1.2,-3))
  amount=1
  for(const [x,z,inside] of [[0,2.22,false],[0,2.18,true],[2.42,1.55,true],[-2.42,1.55,true],[0,.72,true],[0,-4,true],[0,2.22,false]]){
    shop.update(1,.02,world(x,0,z),false,camera)
    assert.equal(frame.inside,inside)
    assert.equal(shop.rainIsolation,Number(inside))
    if(!inside){assert.equal(frame.view,null);continue}
    assert.ok(frame.view.eye.distanceTo(new Vector3(.8,1.2,-2))<1e-8)
    assert.ok(frame.view.direction.distanceTo(new Vector3(0,0,-1))<1e-8)
    assert.ok(frame.player.distanceTo(new Vector3(x,0,z))<1e-8)
  }
  for(const [value,expected] of [[NaN,0],[Infinity,0],[-1,0],[2,1],[.43,.43],[undefined,0]]){
    amount=value
    shop.update(1,.02,world(0,0,0))
    assert.equal(shop.rainIsolation,expected)
    assert.equal(frame.view,null)
  }
})

test('没有 update 时仍读取隔雨值，静音不影响隔雨更新，退到街上、切换铺位或返回总览后恢复街声',t=>{
  const levels=[]
  const audio={muted:true,setRainIsolation(v){levels.push(v)}}
  const home={glowMap:new Texture(),reflection:{texture:new Texture()},clock:{value:0},store:{audio}}
  const street=createStreet(new Scene(),home,[{meta,factory:()=>ctx=>{
    ctx.box(2,.5,-2,1,1,1,0xffffff)
    return {rainIsolation:1}
  }}],meta.id)
  t.after(street.dispose)
  const {x,z}=street.plot
  for(const position of [new Vector3(x,.16,z),new Vector3(x,.16,z-3),new Vector3(x,.16,z),new Vector3(0,0,0),null]){
    street.frame(1,.016,position?{position}:null,.95)
  }
  assert.deepEqual(levels,[1,0,1,0,0])
  assert.equal(audio.muted,true)
})

test('真实街区帧顺序下，坐下、转头、起身当帧的局部视角与渲染相机一致',async t=>{
  await initPhysics()
  const home={glowMap:new Texture(),reflection:{texture:new Texture()},clock:{value:0},
    store:{announce(){}},obstacles:[]}
  const camera=new PerspectiveCamera()
  let street,walk,root,view,feet,updates=0
  const catalog=[{meta,factory:()=>ctx=>{
    root=ctx.root
    ctx.interact(ctx.box(.6,.5,.4,.4,.3,.4,0),()=>ctx.rest([.6,1.2,.4],[.6,1.2,-.5]))
    return {update(f){
      updates++
      view=f.view && {eye:f.view.eye.clone(),direction:f.view.direction.clone()}
      feet=f.player?.clone()
    }}
  }}]
  let time=0,motion={}
  const runtime=createRuntime([
    {id:'town:street',setup(){
      street=createStreet(new Scene(),home,catalog,meta.id,null,undefined,null,camera)
      return {dispose:street.dispose}
    }},
    {id:'town:controls',requires:['town:street'],setup(ctx){
      walk=createWalk(ctx,street,home)
      const eye=createEye(camera,{play(){}},{matches:true})
      eye(walk.pose)
      const input={motion:()=>motion}
      return {update(frame){updateStreet(street,walk,frame,input,eye)}}
    }}
  ])
  t.after(runtime.dispose)
  function tick(z=0){
    motion={z}
    const before=updates
    runtime.update({time:time+=1/60,dt:1/60,rain:0})
    assert.equal(updates,before+1)
  }
  function checkView(){
    assert.ok(view)
    assert.ok(root.localToWorld(view.eye.clone()).distanceTo(camera.position)<1e-7)
    assert.ok(view.direction.clone().transformDirection(root.matrixWorld)
      .distanceTo(camera.getWorldDirection(new Vector3()))<1e-7)
    const body=walk.pose
    assert.ok(root.localToWorld(feet.clone()).distanceTo(new Vector3(body.x,body.y,body.z))<1e-7)
  }
  for(let i=0;i<155;i++)tick(-1)
  tick()
  checkView()
  camera.lookAt(root.localToWorld(new Vector3(.6,.5,.4)))
  camera.updateMatrixWorld()
  const seat=street.pick(camera)
  assert.ok(seat)
  street.action(seat)
  tick()
  assert.ok(Math.abs(camera.position.y-(SIDEWALK+1.2))<1e-7)
  checkView()
  const old=view.direction
  walk.look(.55,.2)
  tick()
  checkView()
  assert.ok(view.direction.distanceTo(old)>.4)
  street.seatedShop.stand()
  tick()
  assert.ok(camera.position.y>SIDEWALK+1.45)
  checkView()
})

// Verify the same real shop at both elevations without locking contributors to an address.
for (const katamenSlot of ['main-s3','hill-s2'])
test(`三层台地城镇联调：高位 T+1 局部视角、远距快传首帧离店刷新与片面堂 ${katamenSlot} 隔音`,async t=>{
  await initPhysics()
  const levels=[]
  const audio={muted:false,play(){},setQuiet(){},setRainIsolation(v){levels.push(v)}}
  const home={glowMap:new Texture(),reflection:{texture:new Texture()},riverReflection:{texture:new Texture()},
    clock:{value:0},mirrorY:{value:0},store:{announce(){},audio},obstacles:[]}
  const hillMeta={id:'hill-vinyl',lot:9,slot:'hill-n2',name:'丘上听音室',author:'tester',indoor:[-3,-4,3,1.5]}
  let hillRoot,hillFrame
  const catalog=[
    {meta:{...katamenMeta,position:undefined,facing:undefined,slot:katamenSlot},factory:()=>createKatamen},
    {meta:hillMeta,factory:()=>ctx=>{
      hillRoot=ctx.root
      ctx.box(2,.5,-2,1,1,1,0xffffff)
      return {update(f){hillFrame=f},rainIsolation:.85}
    }}
  ]
  const layout=createLayout(catalog,{terraced:true})
  assert.equal(layout.byLot.get(katamenMeta.lot).slot,katamenSlot)
  assert.equal(layout.byLot.get(katamenMeta.lot).elevation,katamenSlot==='hill-s2'?4.2:0)
  assert.equal(layout.byLot.get(hillMeta.lot).elevation,4.2)

  const camera=new PerspectiveCamera()
  const reducedMotion={matches:true}
  let street,walk,eye,time=0
  const runtime=createRuntime([
    {id:'town:street',setup(){
      street=createStreet(new Scene(),home,catalog,hillMeta.id,null,layout,null,camera,reducedMotion)
      return {dispose:street.dispose}
    }},
    {id:'town:controls',requires:['town:street'],setup(ctx){
      walk=createWalk(ctx,street,home)
      eye=createEye(camera,audio,reducedMotion)
      eye(walk.pose)
      return {update(frame){updateStreet(street,walk,frame,{motion:()=>({})},eye)}}
    }}
  ])
  t.after(runtime.dispose)

  // Step onto T+1 hill shop indoor floor (+4.2m elevation)
  const hillPlot=layout.byLot.get(hillMeta.lot)
  walk.teleport(hillPlot.x,hillPlot.z,0)
  eye(walk.viewPose)
  runtime.update({time:time+=1/60,dt:1/60,rain:.9})
  assert.equal(hillFrame.inside,true)
  assert.ok(hillFrame.view,'T+1 shop must receive local frame.view')
  assert.ok(hillRoot.localToWorld(hillFrame.view.eye.clone()).distanceTo(camera.position)<1e-6)
  assert.equal(levels.at(-1),.85)
  assert.equal(street.train.getState().trainZ,18,'reducedMotion remains active alongside viewCamera')

  // Fast-travel >45m away to 月见坂站 (-12, 16): leaving shop flushes inside=false immediately & restores street audio
  walk.teleport(-12,16,0)
  eye(walk.viewPose)
  runtime.update({time:time+=1/60,dt:1/60,rain:.9})
  assert.equal(hillFrame.inside,false,'leaving shop flushes on first frame even beyond 45m throttle radius')
  assert.equal(levels.at(-1),0,'street rain isolation resets immediately after fast-travel')

  // A former T0 shop lot reuses the native parking; the new hill site must not retain infill.
  const infillAt=slot=>street.infill.entries.find(e=>e.slotId===slot)?.category
  assert.equal(infillAt(katamenSlot),undefined)
  if(katamenSlot==='hill-s2')assert.equal(infillAt('main-s3'),'main-parking')

  // Teleport inside the north-facing 片面堂レコード and let both doors settle shut
  const kPlot=layout.byLot.get(katamenMeta.lot)
  walk.teleport(kPlot.x,kPlot.z+2,Math.PI)
  eye(walk.viewPose)
  for(let i=0;i<180;i++)runtime.update({time:time+=1/60,dt:1/60,rain:.9})
  assert.equal(street.lot,katamenMeta.lot)
  assert.ok(levels.at(-1)>0.9,`katamen isolates street rain inside ${katamenSlot} when doors close`)
})
