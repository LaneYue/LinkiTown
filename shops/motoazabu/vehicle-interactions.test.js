import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3,PerspectiveCamera} from 'three'
import {createShop} from './index.js'
import meta from './shop.json' with {type:'json'}
import {mountShop,SIDEWALK} from '../../src/city/shop.js'
import {createStorage,createMemoryBackend} from '../../src/runtime/storage/index.js'
import {CAR_SIDE_MAX,CAR_TAIL_MAX} from './vehicle-interactions.js'
const close=(a,b,e=.005)=>Math.abs(a-b)<=e
const io=()=>new Promise(r=>setTimeout(r,0))
function fixture(t){
  const lines=[],targets=new Map(),physical=new Vector3(),camera=new PerspectiveCamera(66,1,.035,100)
  let time=0,x=-2.44,z=-1.14,y=.082
  const shop=mountShop(meta,ctx=>createShop({...ctx,get resting(){return ctx.resting},interact(mesh,use,range){
    ctx.interact(mesh,use,range);if(mesh.name.startsWith('vehicle-')||mesh.name.startsWith('garage-'))targets.set(mesh.name,mesh)
  }}),s=>lines.push(s),{},undefined,{storage:createStorage({backend:createMemoryBackend()})})
  t.after(()=>shop.dispose())
  const frame=(dt=1/60)=>{
    physical.set(x,y+SIDEWALK,z);shop.update(time+=dt,dt,physical,false,camera)
    shop.root.updateMatrixWorld(true)
  }
  const frames=(n=1)=>{for(let i=0;i<n;i++)frame()}
  const seed=(a,b,height=.082)=>{x=a;z=b;y=height;frames(2)}
  const near=shop.root.getObjectByName('g450d-near')
  const angle=name=>Math.abs(near.getObjectByName(name==='tailgate'?'tailgate-hinge-pivot':'door-'+name).rotation.y)
  const find=name=>targets.get(name)??shop.root.getObjectByName(name)
  const pick=(name,trigger=true,offset=null)=>{
    const target=targets.get(name);assert.ok(target,'missing actual mesh '+name)
    camera.position.copy(shop.restView?.eye??new Vector3(x,1.60+SIDEWALK,z))
    const p=new Box3().setFromObject(target).getCenter(new Vector3())
    if(offset){const dir=new Vector3(...offset);dir.transformDirection(target.matrixWorld).multiplyScalar(Math.hypot(...offset));p.add(dir)}
    camera.lookAt(p);camera.updateMatrixWorld()
    const h=shop.pick(camera)
    if(h?.obj?.children?.[0]===target){if(trigger)h.use();return true}
    return false
  }
  const hit=name=>assert.equal(pick(name),true,'real host target: '+name)
  const settled=(name,q)=>assert.ok(close(angle(name),q),'angle '+name+' '+angle(name))
  const enter=(door,key,a,b)=>{seed(a,b);hit('vehicle-handle-'+door);frames(90);settled(door,CAR_SIDE_MAX);hit('vehicle-seat-entry-'+key);frames(2);assert.ok(shop.restView,'actual seat '+key)}
  const closeSeat=(door)=>{hit('vehicle-inner-handle-'+door);frames(90);settled(door,0);assert.ok(shop.restView)}
  const exit=(door,key)=>{
    hit('vehicle-seat-release-'+key);frames(90)
    if(shop.restView){settled(door,CAR_SIDE_MAX);hit('vehicle-seat-release-'+key);frames(3)}
    assert.equal(shop.restView,null)
  }
  return {shop,lines,frame,frames,seed,angle,near,find,pick,hit,settled,enter,closeSeat,exit,physical}
}
test('R4 actual driver entry, seat eye/feet separation, repeated door close and safe belt-release exit',async t=>{
  const f=fixture(t);await io();f.frames()
  assert.equal(f.pick('vehicle-seat-entry-driver',false),false,'closed door really hides seat')
  const foot=f.physical.clone()
  f.enter('front-left','driver',-2.44,-1.14)
  assert.ok(f.shop.restView.eye.x>-3.6&&f.shop.restView.eye.y>1.65)
  assert.ok(f.physical.distanceTo(foot)<1e-8,'seat camera never moves foot')
  f.closeSeat('front-left')
  f.hit('vehicle-engine-start');f.frames(2)
  assert.equal(f.find('vehicle-engine-start').material.color.getHex(),0x22825c)
  f.hit('vehicle-engine-start');f.frames(2)
  assert.equal(f.find('vehicle-engine-start').material.color.getHex(),0x932b21)
  f.exit('front-left','driver')
  assert.ok(f.physical.distanceTo(foot)<1e-8,'same physical aisle after dismount')
  for(let n=0;n<2;n++){
    f.hit('vehicle-seat-entry-driver');f.frames(2);assert.ok(f.shop.restView)
    f.closeSeat('front-left');f.exit('front-left','driver')
  }
  // Native Q/movement clears a host rest pose first; the controller notices
  // this and opens the door without moving the foot into a collider.
  f.hit('vehicle-seat-entry-driver');f.frames(2);f.closeSeat('front-left')
  f.shop.stand();f.frames(90);assert.equal(f.shop.restView,null);f.settled('front-left',CAR_SIDE_MAX)
})
test('R4 actual front passenger and rear seats; an occupied seat clears the previous aisle point',async t=>{
  const f=fixture(t);await io()
  f.enter('front-right','front-passenger',-5.44,-1.14);f.closeSeat('front-right');f.exit('front-right','front-passenger')
  f.hit('vehicle-inner-handle-front-right');f.frames(90);f.settled('front-right',0)
  f.enter('rear-right','rear-right',-5.52,-2.02);f.closeSeat('rear-right');f.exit('rear-right','rear-right')
  f.hit('vehicle-inner-handle-rear-right');f.frames(90)
  f.seed(-2.74,-2.14);f.hit('vehicle-handle-rear-left');f.frames(90);f.settled('rear-left',CAR_SIDE_MAX)
  f.seed(-2.74,-1.80);f.hit('vehicle-seat-entry-rear-left');f.frames(3);assert.ok(f.shop.restView)
  f.hit('vehicle-inner-handle-rear-left');f.frames(120)
  f.settled('rear-left',0)
  assert.ok(!f.lines.some(l=>l.includes('安全回开')))
  f.exit('rear-left','rear-left')
  f.seed(-2.74,-2.14);f.hit('vehicle-inner-handle-rear-left');f.frames(90);f.settled('rear-left',0)
})
test('R4 actual headlights and cabin UI controls, projected shutter spill disappears with open garage',async t=>{
  const f=fixture(t);await io()
  f.enter('front-left','driver',-2.44,-1.14);f.closeSeat('front-left')
  const spill=f.find('vehicle-front-light-floor-spill'),shutter=f.find('vehicle-headlight-shutter-spill')
  const instrument=f.near.getObjectByName('instrument-powered-content')
  assert.ok(!spill.visible&&!instrument.visible)
  f.hit('vehicle-cabin-light-switch');f.frames(3)
  assert.ok(instrument.visible&&!spill.visible)
  f.hit('vehicle-light-switch');f.frames(4)
  assert.ok(instrument.visible&&spill.visible&&shutter.visible)
  f.hit('vehicle-cabin-light-switch');f.frames(3)
  assert.ok(!instrument.visible&&spill.visible,'independent cabin/exterior states')
  f.exit('front-left','driver')
  f.seed(-1.875,2.87);f.hit('garage-open-outside');f.frames(260)
  assert.ok(spill.visible&&!shutter.visible,'opened shutter cannot have floating light')
})
test('R4 tailgate actual latch follows hinge, retains spare and parked 35-degree limit; near/mid/far final door angles synchronize',async t=>{
  const f=fixture(t);await io();f.seed(-2.74,-3.69)
  f.hit('vehicle-tailgate-handle');f.frames(90);f.settled('tailgate',CAR_TAIL_MAX)
  for(const detail of ['near','mid','far']){
    const g=f.shop.root.getObjectByName('g450d-'+detail)
    assert.ok(close(g.getObjectByName('tailgate-hinge-pivot').rotation.y,CAR_TAIL_MAX))
  }
  f.hit('vehicle-tailgate-inner-handle');f.frames(90);f.settled('tailgate',0)
  f.seed(-5.44,-1.14);f.hit('vehicle-handle-front-right');f.frames(90)
  for(const detail of ['near','mid','far']){
    const g=f.shop.root.getObjectByName('g450d-'+detail)
    assert.ok(close(g.getObjectByName('door-front-right').rotation.y,CAR_SIDE_MAX))
  }
})
test('R4 opening player sweep stops last safe gate; no obstruction in second-floor coordinates',async t=>{
  const f=fixture(t);await io()
  f.seed(-5.44,-1.14);f.hit('vehicle-handle-front-right');f.frames(3)
  f.seed(-5.28,-.74);f.frames(50)
  const a=f.angle('front-right')
  assert.ok(a<CAR_SIDE_MAX-.05,'door cannot open into foot')
  assert.ok(f.lines.some(l=>l.includes('已停止')))
  f.seed(-5.44,-1.14)
  f.frames(130);f.settled('front-right',CAR_SIDE_MAX)
  assert.ok(f.lines.some(l=>l.includes('开门路径已清')))
  f.seed(-4.8,-.2,3.30);assert.ok(f.shop.accessible(-4.8,-.2),'upper floor gate release')
})

test('R4 UX: actual broadened door panel hits, one seat highlight, coarse seat click across normal standing positions',async t=>{
  const f=fixture(t);await io()
  const samples=[
    ['front-right','front-passenger',[-5.44,-1.14],[[-5.51,-1.4],[-5.36,-.95],[-5.23,-.74]]],
    ['front-left','driver',[-2.44,-1.14],[[-2.72,-.95],[-2.55,-1.14],[-2.43,-.72]]],
    ['rear-right','rear-right',[-5.52,-2.02],[[-5.53,-2.24],[-5.42,-1.84],[-5.27,-1.65]]],
    ['rear-left','rear-left',[-2.74,-2.14],[[-2.76,-2.03],[-2.74,-1.84],[-2.68,-1.65]]]
  ]
  for(const [door,seat,initial,stands] of samples){
    f.seed(...initial)
    assert.equal(f.pick('vehicle-seat-entry-'+seat,false,[0,.23,.10]),false,'cannot click through closed door')
    for(const offset of [[0,.14,.16],[0,-.13,.17],[0,.19,.04]])
      assert.equal(f.pick('vehicle-handle-'+door,false,offset),true,'coarse handle '+door+' '+offset)
    assert.ok(f.pick('vehicle-handle-'+door,true,[0,.14,.16]))
    f.frames(90);f.settled(door,CAR_SIDE_MAX)
    for(const pos of stands){
      assert.ok(f.shop.accessible(...pos),'legal aisle '+pos)
      f.seed(...pos);const foot=f.physical.clone()
      assert.ok(f.pick('vehicle-seat-entry-'+seat,true,[0,.23,.10]),'coarse real seat '+seat+' '+pos)
      f.frames(2);assert.ok(f.shop.restView,'naturally seated '+seat+' '+pos)
      assert.ok(f.physical.distanceTo(foot)<1e-8,'physical feet preserved')
      if(seat==='driver'){
        f.closeSeat(door)
        f.hit('vehicle-inner-handle-'+door);f.frames(90);f.settled(door,CAR_SIDE_MAX)
      }
      f.shop.stand();f.frames(3);assert.equal(f.shop.restView,null)
    }
    f.seed(...initial);f.hit('vehicle-inner-handle-'+door);f.frames(90);f.settled(door,0)
  }
})

test('PR96 light switches never restart the idle oscillator',async t=>{
  const f=fixture(t);await io()
  f.enter('front-left','driver',-2.44,-1.14);f.closeSeat('front-left')
  const original=globalThis.AudioContext,sources=[]
  let closed=false
  t.after(()=>{
    if(original===undefined)delete globalThis.AudioContext
    else globalThis.AudioContext=original
  })
  globalThis.AudioContext=class {
    currentTime=0
    createGain(){return {connect(){},disconnect(){},gain:{cancelScheduledValues(){},setTargetAtTime(){}}}}
    resume(){}
    close(){closed=true}
    createOscillator(){
      const source={
        frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},
        connect(){this.connected=true},disconnect(){this.connected=false},
        start(){this.started=true},stop(when=0){this.stopTime=when}
      }
      sources.push(source)
      return source
    }
  }
  const active=()=>sources.filter(s=>s.started&&s.connected&&s.stopTime!==0).length
  const start=()=>f.hit('vehicle-engine-start')
  start()
  assert.equal(active(),1)
  for(let i=0;i<4;i++){
    f.hit('vehicle-light-switch');f.hit('vehicle-cabin-light-switch');f.frames(2)
    assert.equal(sources.length,1)
    assert.equal(active(),1)
    assert.ok(f.near.getObjectByName('instrument-powered-content').visible)
  }
  start()
  assert.ok(sources[0].stopTime<=.15)
  start()
  assert.equal(sources.length,2)
  assert.equal(active(),1,'rapid restart must not amplify a fading source')
  f.shop.dispose()
  assert.equal(active(),0)
  assert.ok(closed)
})
