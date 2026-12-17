import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Scene,PerspectiveCamera,Texture,Vector3} from 'three'
import {setImmediate} from 'node:timers/promises'
import {createRuntime,createScope} from '../src/core/runtime.js'
import {createCheckout,tradingModule} from '../src/modules/trading.js'
import {createStreet} from '../src/city/street.js'
import {initPhysics} from '../src/runtime/physics/index.js'
import {createWalk,updateStreet} from '../src/runtime/player/town.js'
import {createEye} from '../src/runtime/player/camera.js'
import {createShop} from './fixtures/counter-cafe/index.js'
import meta from './fixtures/counter-cafe/shop.json' with {type:'json'}
import offers from './fixtures/counter-cafe/offers.json' with {type:'json'}
import {SIDE} from '../src/city/shop.js'
import {createFlight} from '../src/city/overview.js'

const catalog=[2,1].map(lot=>({meta:{lot,id:'shop-'+lot}}))
function flight(startAt,reduce=false){
  const f=createFlight(catalog,startAt,{matches:reduce})
  f.resize(1280,800)
  return f
}
function advance(f,frames,motion){
  for(let i=0;i<frames;i++)f.update(1/60,motion)
}

test('全景和店铺直达按真实地块取景，横竖屏都包含道路、屋顶与中间空铺',()=>{
  for(const last of [0,2,4,12]){
    const shops=last?[{meta:{id:'end',lot:last}}]:[]
    for(const link of [null,'bad','tsukimi',...(last?['end']:[])]){
      const f=createFlight(shops,link)
      const single=link==='end'||link==='tsukimi'
      assert.equal(f.selection,single?link:'overview')
      for(const [w,h] of [[1920,1080],[1723,1261],[390,844],[844,390],[320,568]]){
        f.resize(w,h)
        const {camera}=f
        camera.updateMatrixWorld()
        const left=link==='end'?last:0,right=link==='tsukimi'?0:last
        if(single)assert.equal(f.lot,left)
        for(const x of [left-.5,right+.5])for(const y of [-.8,7.2])for(const z of [-8,8]){
          const p=new Vector3(x*SIDE,y,z).project(camera)
          assert.ok(Math.abs(p.x)<.94 && Math.abs(p.y)<.8 && Math.abs(p.z)<1)
        }
      }
    }
  }
})

for(const preset of [null,'shop-1']){
  test(`${preset??'全景'}预设进入步行，横屏转竖屏后退出仍恢复原机位`,()=>{
    const f=createFlight(catalog,preset)
    f.resize(1440,900)
    const {camera}=f
    const position=camera.position.clone(),orientation=camera.quaternion.clone()
    const projection=camera.projectionMatrix.clone()
    f.stop()
    f.resize(390,844,{reframe:false})
    assert.equal(camera.aspect,390/844)
    assert.ok(!camera.projectionMatrix.equals(projection))
    advance(f,1)
    assert.ok(camera.position.equals(position))
    assert.ok(camera.quaternion.equals(orientation))
    assert.equal(f.selection,preset??'overview')

    // A later resize in flight should still fit the selected preset.
    f.resize(412,915)
    assert.ok(!camera.position.equals(position))
  })
}

test('竖屏远处平视仍可选中目标，横竖屏切换不改变自由机位',()=>{
  const f=flight('shop-1')
  f.resize(390,844)
  f.look(.001,.45)
  assert.equal(f.lot,1)
  f.goTo(null)
  advance(f,90)
  f.look(0,-.11)
  f.stop()
  const before=f.camera.position.clone()
  f.resize(844,390)
  advance(f,10)
  assert.deepEqual(f.camera.position,before)
  assert.equal(f.lot,1)
})

test('方向键平移跟随水平朝向，斜飞等速，升降和加速彼此独立',()=>{
  const a=flight(),b=flight(),c=flight()
  const initial=a.camera.position.clone()
  advance(a,15,{z:-1})
  advance(b,15,{x:1,z:-1})
  advance(c,15,{z:-1,boost:true})
  const delta=a.camera.position.clone().sub(initial)
  const direction=a.camera.getWorldDirection(new Vector3())
  direction.y=0
  assert.ok(delta.clone().normalize().dot(direction.normalize())>.99999)
  assert.ok(Math.abs(delta.length()-b.camera.position.distanceTo(initial))<1e-6)
  assert.ok(c.camera.position.distanceTo(initial)>2*delta.length())
  a.stop()
  const start=a.camera.position.clone()
  advance(a,10,{y:1})
  assert.ok(a.camera.position.y>start.y)
  assert.equal(a.camera.position.x,start.x)
  assert.equal(a.camera.position.z,start.z)
  advance(a,150,{y:-1,boost:true})
  assert.ok(a.camera.position.y>0 && a.camera.position.y<1)
})

test('自由飞行跨店，松键减速，失焦或进入步行立即停下并保留机位',()=>{
  const f=flight()
  const {position,quaternion}=f.camera
  advance(f,50,{x:-1})
  assert.equal(f.lot,0)
  advance(f,110,{x:1})
  assert.equal(f.lot,2)
  const releasing=position.clone()
  advance(f,1)
  assert.ok(position.distanceTo(releasing)>0)
  advance(f,90)
  const still=position.clone()
  advance(f,30)
  assert.deepEqual(position,still)
  f.pan(100,20)
  f.look(.13,-.1)
  f.zoom(-.45)
  advance(f,4,{x:-1})
  const before=[position.toArray(),quaternion.toArray()]
  f.stop()
  advance(f,45)
  assert.deepEqual([position.toArray(),quaternion.toArray()],before)
})

test('高空长按方向键后，街区不会完全滑出视野',()=>{
  for(const motion of [{x:1},{x:-1},{z:1},{z:-1},{x:-1,z:1}]){
    const f=flight()
    advance(f,240,{...motion,boost:true})
    f.camera.updateMatrixWorld()
    assert.ok(f.shops.some(shop=>{
      const p=new Vector3(shop.lot*SIDE,2,0).project(f.camera)
      return Math.abs(p.x)<1 && Math.abs(p.y)<1 && Math.abs(p.z)<1
    }))
  }
})

test('从正面绕到背后并靠近目标，重置全景可恢复初始构图',()=>{
  const f=flight('shop-2')
  const {position}=f.camera
  const target=new Vector3(2*SIDE,2,0)
  const distance=position.distanceTo(target)
  f.look(Math.PI,0)
  assert.ok(position.z<0)
  assert.equal(f.lot,2)
  f.zoom(-1)
  advance(f,60)
  assert.ok(position.distanceTo(target)<distance/2)
  f.goTo(null)
  advance(f,90)
  assert.deepEqual(position,flight().camera.position)
})

test('导航连续飞行可手动接管，快速切店跳过空铺，减少动态效果时直接到达',()=>{
  const f=flight()
  const {position}=f.camera
  const start=position.clone()
  f.cycle(1)
  advance(f,12)
  assert.notDeepEqual(position,start)
  assert.notDeepEqual(position,flight('tsukimi').camera.position)
  f.cycle(-1)
  assert.equal(f.selection,'shop-2')
  advance(f,90)
  assert.deepEqual(position,flight('shop-2').camera.position)
  f.cycle(-1)
  advance(f,5)
  f.pan(-10,5)
  const interrupted=position.clone()
  advance(f,90)
  assert.deepEqual(position,interrupted)
  const reduced=flight(null,true)
  reduced.cycle(-1)
  assert.deepEqual(reduced.camera.position,flight('shop-2').camera.position)
})

test('从空中落到咖啡馆，买咖啡后飞走再落地，店铺实例与账本仍在',async t=>{
  await initPhysics()
  const town=new Scene(),catalog=[{meta,factory:()=>createShop}]
  const home={ground:new Group(),town:new Group(),city:new Group(),glowMap:new Texture(),
    reflection:{texture:new Texture()},clock:{value:0},obstacles:[],store:{announce(){}}}
  let street,checkout
  const runtime=createRuntime([
    tradingModule({shops:[{id:meta.id,offers}]}),
    {id:'town:street',requires:['economy'],setup(ctx){
      checkout=createCheckout(ctx)
      street=createStreet(town,home,catalog,null,checkout)
      return {dispose:street.dispose}
    }}
  ])
  t.after(runtime.dispose)
  const f=createFlight(catalog,meta.id)
  f.resize(1280,800)
  f.look(.18,-.15)
  const initial=town.getObjectByName(meta.id)
  assert.ok(initial)
  function land(){
    f.stop()
    street.setLot(f.lot)
    const ctx=createScope('walk')
    t.after(ctx.dispose)
    const walk=createWalk(ctx,street,home)
    assert.equal(walk.pose.x,meta.lot*SIDE)
    return {walk,leave:ctx.dispose}
  }
  const {walk,leave}=land()
  const walker=new PerspectiveCamera(66,1,.035,50)
  const eye=createEye(walker,{play(){}},{matches:true})
  eye(walk.pose)
  for(let i=0;i<210;i++){
    updateStreet(street,walk,{time:i/60,dt:1/60,rain:.8})
    walk.update({dt:1/60},{z:-1})
    eye(walk.pose,1/60)
  }
  walker.lookAt(meta.lot*SIDE-.58,1.18,-2.548)
  walker.updateMatrixWorld()
  street.action(street.pick(walker))
  await setImmediate()
  leave()
  f.goTo(null)
  advance(f,90)
  street.frame(5,.016,null,.8)
  f.cycle(-1)
  advance(f,90)
  land()
  assert.equal(town.getObjectByName(meta.id),initial)
  assert.deepEqual(await checkout.read(),{balance:9550,items:{'komorebi:coffee':1}})
})
