import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Group,Vector3,PerspectiveCamera} from 'three'
import {mountShop,SIDEWALK} from '../../src/city/shop.js'
import {createStorage,createMemoryBackend} from '../../src/runtime/storage/index.js'
import meta from './shop.json' with {type:'json'}
import {house} from './house.js'
import {createHomeCarry} from './carry.js'
import {living,WET_DEFAULTS} from './life.js'

function fixture(t){
  const messages=[],targets=new Map(),foot=new Vector3(),settings={...WET_DEFAULTS,vanity:true}
  let life,carry,x=-.2,y=.085,z=-3.09,c=0
  const cam=new PerspectiveCamera(68,1,.025,100)
  const shop=mountShop(meta,ctx=>{
    house(ctx,settings);carry=createHomeCarry(ctx);life=living(ctx,settings,(k,v)=>{settings[k]=v},carry)
    ctx.root.traverse(o=>{if(o.isMesh&&o.name)targets.set(o.name,o)})
    return {get heldItem(){return carry.heldItem},update({player,dt,resting,view,muted}){life.update(player,dt,resting,view,muted)}}
  },s=>messages.push(s),{},undefined,{storage:createStorage({backend:createMemoryBackend()})})
  t.after(()=>shop.dispose())
  const frames=(n=1)=>{for(let i=0;i<n;i++){foot.set(x,y+SIDEWALK,z);shop.update(c+=1/30,1/30,foot,true,cam)}shop.root.updateMatrixWorld(true)}
  const seed=(a,b,h=.085)=>{x=a;z=b;y=h;frames(3)}
  const aim=(id,off=[0,0,0])=>{
    const o=targets.get('r8-'+id);assert.ok(o,'found '+id)
    cam.position.copy(shop.restView?.eye??new Vector3(x,y+1.54+SIDEWALK,z))
    const point=new Box3().setFromObject(o).getCenter(new Vector3()).add(new Vector3(...off))
    cam.lookAt(point);cam.updateMatrixWorld();return shop.pick(cam)
  }
  const hit=(id,alt=[],off)=>{const r=aim(id,off),name=r?.obj.children[0].name;assert.ok(name==='r8-'+id||alt.map(q=>'r8-'+q).includes(name),id+' registered ray reached '+name);r.use();frames()}
  seed(x,z)
  return {shop,carry,life,settings,seed,frames,aim,hit,messages,read:()=>life.report()}
}
test('R8 sliding privacy leaf physically translates, gate anti-pinch and floors isolated',t=>{
  const f=fixture(t)
  // The leading pull stays exposed at both limits.
  f.seed(-.30,-3.16);f.hit('guest-pull-2--1');f.frames(45)
  assert.equal(f.read().doors.guest.closure,1)
  assert.equal(f.shop.accessible(-.757,-3.09),false)
  assert.deepEqual(f.read().doors.guest.leaf[0].scale,[1,1,1])
  f.seed(-.30,-3.16,3.336);assert.equal(f.shop.accessible(-.757,-3.09),true)
  f.seed(-1.31,-3.02);f.hit('guest-pull-2-1');f.frames(45)
  assert.equal(f.read().doors.guest.closure,0)
  f.seed(-.30,-3.16);f.hit('guest-pull-2--1');f.seed(-.757,-3.09);f.frames(50)
  assert.equal(f.read().doors.guest.closure,0);assert.equal(f.shop.accessible(-.757,-3.09),true)
})
test('R8 toilet, sink and mirror use real meshes; sit, exit, cover, flush and wash',t=>{
  const f=fixture(t)
  f.seed(-1.24,-3.07);f.hit('guest-seat');assert.ok(f.shop.restView)
  f.shop.stand();f.frames();assert.equal(f.shop.restView,null)
  f.hit('guest-lid');f.frames(25);assert.equal(f.read().toilets.guest.openness,0)
  f.hit('guest-lid');f.frames(25);assert.equal(f.read().toilets.guest.openness,1)
  f.hit('guest-flush');assert.ok(f.read().toilets.guest.flushing>.1);f.frames(65);assert.equal(f.read().toilets.guest.flushing,0)
  f.seed(-1.31,-2.8);f.hit('guest-tap');assert.ok(f.read().basins.guest.running>0)
  f.hit('guest-soap',['guest-hands']);assert.ok(f.read().basins.guest.wash>0)
  f.hit('guest-mirror-light');assert.equal(f.settings.vanity,false)
})
test('R8 bath fill/stop/restart, actual sit/exit, drain and independent shower',t=>{
  const f=fixture(t)
  f.seed(19.54,-.95);f.hit('bath-fill');f.frames(65);assert.ok(f.read().bath.amount>.2)
  f.hit('bath-fill');const a=f.read().bath.amount;f.frames(45);assert.equal(f.read().bath.amount,a)
  f.hit('bath-fill');f.frames(220);assert.equal(f.read().bath.amount,1)
  f.hit('bath-rest');assert.ok(f.shop.restView)
  f.shop.stand();f.frames(2);assert.equal(f.shop.restView,null)
  f.hit('bath-drain');f.frames(168);assert.equal(f.read().bath.amount,0)
  f.seed(-.48,-.87,3.336);f.hit('upper-shower-control');assert.equal(f.read().showers.upper.on,true)
  f.hit('upper-shower-control');assert.equal(f.read().showers.upper.on,false)
})
test('R8 single laundry identity: dirty→wash pause/restart→wet→dry→basket, floor exit state',t=>{
  const f=fixture(t)
  f.seed(19.31,-3.48);f.hit('lower-basket');const item=f.carry.current
  assert.equal(f.read().laundry.hand,true)
  f.seed(19.49,-3.95);f.hit('washer-handle',['washer-rim']);f.frames(25);assert.equal(f.read().laundry.machines.washer.opened,1)
  f.hit('washer-start');assert.equal(f.read().laundry.machines.washer.mode,'idle')
  f.hit('washer-drum');assert.equal(f.read().laundry.location,'washer');assert.equal(f.carry.current,null)
  f.hit('washer-handle');f.frames(25);assert.equal(f.read().laundry.machines.washer.opened,0)
  f.hit('washer-start');assert.equal(f.read().laundry.machines.washer.mode,'running')
  f.frames(15);f.hit('washer-handle',['washer-rim']);assert.equal(f.read().laundry.machines.washer.target,0)
  f.hit('washer-start');let remaining=f.read().laundry.machines.washer.remain;assert.equal(f.read().laundry.machines.washer.mode,'paused')
  f.frames(30);assert.equal(f.read().laundry.machines.washer.remain,remaining)
  f.hit('washer-start');f.seed(-1.5,-2.05,3.336);f.frames(580);assert.equal(f.read().laundry.fabric,'wet')
  f.seed(19.49,-3.95);f.hit('washer-rim',['washer-handle']);f.frames(25);f.hit('washer-drum')
  assert.equal(f.carry.current,item);assert.equal(f.read().laundry.machines.washer.occupied,false)
  f.seed(19.51,-3.08);f.hit('dryer-handle',['dryer-rim']);f.frames(25);f.hit('dryer-drum');assert.equal(f.read().laundry.location,'dryer')
  f.hit('dryer-handle');f.frames(25);f.hit('dryer-start');f.frames(450);assert.equal(f.read().laundry.fabric,'dry')
  f.hit('dryer-rim',['dryer-handle']);f.frames(25);f.hit('dryer-drum');assert.equal(f.carry.current,item)
  f.seed(-.85,-1.65,3.336);f.hit('upper-basket');assert.equal(f.carry.current,item)
  f.seed(19.31,-3.48);f.hit('lower-basket');assert.equal(f.carry.current,null)
  f.seed(-.85,-1.65,3.336);f.hit('upper-basket')
  assert.equal(f.read().laundry.fabric,'dirty');assert.equal(f.read().laundry.stored.lower,'dry')
  f.hit('upper-basket');assert.equal(f.read().laundry.location,'upper');assert.equal(f.carry.current,null)
})

test('R8 privacy gates on master and upper openings, exterior latch, and interior emergency release',t=>{
  const f=fixture(t)
  const cases=[
    ['suite',17.57,-3.15,18.67,-3.22,18.06,-3.15,.094,'1','-1'],
    ['upper',-1.08,-3.20,-1.12,-1.97,-1.11,-2.64,3.336,'-1','1'],
    ['shower',19.68,-2.89,19.59,-1.86,19.675,-2.37,.094,'-1','1']
  ]
  for(const [key,a,b,c,d,x,z,h,outer,inner] of cases){
    f.seed(a,b,h);f.hit(key+'-pull-'+(key==='upper'?1:0)+'-'+outer);f.frames(48)
    assert.equal(f.read().doors[key].closure,1,key+' closed')
    assert.equal(f.shop.accessible(x,z),false,key+' blocks opening')
    f.seed(c,d,h)
    f.hit(key+'-lock');assert.equal(f.read().doors[key].locked,true)
    f.seed(a,b,h);f.hit(key+'-pull-'+(key==='upper'?1:0)+'-'+outer);f.frames(48)
    assert.equal(f.read().doors[key].closure,1,'outside cannot unlock')
    f.seed(c,d,h)
    f.hit(key+'-pull-'+(key==='upper'?1:0)+'-'+inner,[key+'-jamb-'+inner]);f.frames(48)
    assert.equal(f.read().doors[key].closure,0,'inside always reopens')
    assert.equal(f.shop.accessible(x,z),true)
  }
})

test('三处马桶翻盖沿弧形收尖，关闭覆盖座圈前缘，开启不扫进水箱',t=>{
  const f=fixture(t)
  for(const [id,s] of [['guest',1],['suite',-1],['upper',-1]]){
    const lid=f.shop.root.getObjectByName('r8-'+id+'-lid')
    const pos=lid.geometry.attributes.position
    let max=0,tip=0
    for(let j=0;j<pos.count;j++){
      const x=Math.abs(pos.getX(j)),z=s*pos.getZ(j)
      max=Math.max(z,max)
      if(z>.465)tip=Math.max(tip,x)
      assert.ok(s*lid.parent.position.z+z>-.203)
    }
    assert.ok(max>.483&&tip<.12)
    assert.ok(Math.abs(lid.parent.rotation.x+s*1.57)<.002)
  }
})

test('两间次卧推拉门从走廊合拢、室内打开，门口有人时回开',t=>{
  const f=fixture(t)
  for(const [key,x,z,ix,iz,gx,gz,leaf] of [
    ['west-room',-3.02,-3.44,-3.03,-1.70,-3.025,-2.64,0],
    ['bay-room',3.84,-1.24,4.98,-1.14,4.54,-1.03,1]
  ]){
    f.seed(x,z,3.3);f.hit(key+'-pull-'+leaf+(key==='bay-room'?'-1':'--1'));f.frames(50)
    assert.equal(f.read().doors[key].closure,1)
    assert.equal(f.shop.accessible(gx,gz),false)
    f.seed(ix,iz,3.3);f.hit(key+'-pull-'+leaf+(key==='bay-room'?'--1':'-1'));f.frames(50)
    assert.equal(f.read().doors[key].closure,0)
    f.seed(x,z,3.3);f.hit(key+'-pull-'+leaf+(key==='bay-room'?'-1':'--1'));f.seed(gx,gz,3.3);f.frames(65)
    assert.equal(f.read().doors[key].closure,0)
  }
})
test('一楼卷纸从卷筒配合撕取，回到初始长度',t=>{
  const f=fixture(t);f.seed(-1.53,-3.07)
  f.hit('guest-paper')
  assert.ok(f.read().toilets.guest.tissue>0)
  f.frames(35);assert.equal(f.read().toilets.guest.tissue,0)
})

test('R14 二楼衣物可直接拿取，花洒水滴向前扩散并落在淋浴区',t=>{
  const f=fixture(t)
  f.seed(-.85,-1.65,3.336);f.hit('upper-basket')
  assert.equal(f.carry.current.id,'r8-linen-load')
  assert.equal(f.read().laundry.stored.lower,'dirty')
  f.hit('upper-basket')
  f.seed(-.48,-.87,3.336);f.hit('upper-shower-control');f.frames(5)
  const points=f.shop.root.getObjectByName('r8-upper-shower').getObjectByProperty('isPoints',true)
  const p=points.geometry.attributes.position
  const first=p.getY(0)
  let spread=0
  for(let i=0;i<p.count;i++){
    assert.ok(p.getY(i)>-2.001&&p.getZ(i)<.1)
    spread=Math.max(spread,-p.getZ(i))
  }
  assert.ok(spread>.55);f.frames(1);assert.notEqual(first,p.getY(0))
})
