import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {mountShop,SIDEWALK,SIDE} from '../src/city/shop.js'
import {createScope} from '../src/core/runtime.js'
import {initPhysics} from '../src/runtime/physics/index.js'
import {createWalk} from '../src/runtime/player/town.js'
import {createEye} from '../src/runtime/player/camera.js'

await initPhysics()
const meta={apiVersion:1,id:'stairs',lot:3,indoor:[-4,-5,4,1]}
const offset=SIDE*meta.lot

function fixture(t,build){
  const owner=createScope('level-test')
  const shop=mountShop(meta,ctx=>{
    ctx.box(-2,1,0,.1,1,.1,0)
    build(ctx)
  },()=>{})
  shop.root.position.x=offset
  const walk=createWalk(owner,{x:offset,lot:meta.lot,canWalk:(x,z)=>shop.accessible(x-offset,z)},{obstacles:[]})
  const walls=[],camera=new PerspectiveCamera(64,1,.02,50)
  const eye=createEye(camera,{play(){}},{matches:true})
  function move(frames,x=0,z=0){
    for(let i=0;i<frames;i++){
      walk.visit(meta.lot,walls,shop)
      const {distance}=walk.update({dt:1/60},{x,z})
      eye(walk.pose,1/60,distance)
    }
  }
  t.after(()=>{owner.dispose();shop.dispose()})
  return {walk,move,shop,camera}
}

test('三维碰撞校验尺寸、边界、入口和注册时段',t=>{
  for(const args of [[1,0,1,.1,1,.1],[1,6.9,0,1,1,1],[6,1,0,1,1,1],
    [0,1,1,.5,2,.1],[2,1,0,0,1,.1],[2,1,NaN,.5,2,.1]]){
    assert.throws(()=>fixture(t,c=>c.cuboid(...args)),/三维碰撞体/)
  }
  let add
  fixture(t,c=>{add=c.cuboid;c.cuboid(0,2,1,2,.1,.1)})
  assert.throws(()=>add(3,1,0,1,1,1),/初始化/)
})

test('步行上两层，半途停留和折返，楼上家具与一楼分别碰撞',t=>{
  const {walk:{pose:p},move}=fixture(t,c=>{
    c.cuboid(0,.07,-1.46,9.74,.14,7.77)
    for(let i=0;i<14;i++){
      const h=(i+1)*2.81/14
      c.cuboid(1.39,.14+h/2,-.16-(i+.5)*.285,1.17,h,.285)
    }
    c.cuboid(0,2.871,-4.75,9.74,.158,1.2)
    c.cuboid(1.4,3.65,-5.23,2,1.4,.1)
    c.cuboid(.8,3.4,-4.73,.12,.9,1.1)
  })
  move(178,0,-1)
  move(35,1,0)
  move(88,0,-1)
  assert.ok(p.y>1&&p.y<2.35)
  move(40)
  const height=p.y
  move(45)
  assert.ok(Math.abs(height-p.y)<.01)
  move(68,0,1)
  assert.ok(Math.abs(p.y-SIDEWALK-.14)<.02)
  move(250,0,-1)
  assert.ok(Math.abs(p.y-SIDEWALK-2.95)<.02&&p.z< -4.6&&p.z> -5)
  move(24,-1,0)
  assert.ok(p.x-offset>1.055&&p.x-offset<1.15)
  move(8,1,0)
  move(138,0,1)
  assert.ok(Math.abs(p.y-SIDEWALK-.14)<.02&&p.z>0)
})

test('实体楼板遮挡射线，低台不会挡住台面物件',t=>{
  const {shop,camera}=fixture(t,c=>{
    c.cuboid(1,2.1,-1,3,.15,2)
    c.cuboid(1,.44,-1,1,.88,1)
    c.interact(c.box(1,2.6,-1,.3,.3,.3,0),()=>{})
    c.interact(c.box(1,1,-1,.16,.22,.16,0),()=>{})
  })
  camera.position.set(offset+1,1.6+SIDEWALK,-.45)
  function aim(y){
    camera.lookAt(offset+1,y+SIDEWALK,-1)
    camera.updateMatrixWorld()
    return shop.pick(camera)
  }
  assert.equal(aim(2.6),null)
  assert.ok(aim(1))
  shop.dispose()
  assert.equal(shop.cuboids.length,0)
})

test('座位视角不移动玩家，环顾不改变原朝向，移动和退出都起身',t=>{
  let request
  const {walk,move,shop,camera}=fixture(t,c=>{
    request=()=>c.rest([0,1.18,-1],[0,1,-2])
    c.interact(c.box(0,.52,-1,.47,.38,.45,0),request)
  })
  assert.equal(request(),false)
  move(180,0,-1)
  move(15)
  const z=walk.pose.z
  function sit(){
    camera.lookAt(offset,.52+SIDEWALK,-1)
    camera.updateMatrixWorld()
    shop.pick(camera).use()
    move(2)
  }
  sit()
  assert.ok(Math.abs(camera.position.y-1.18-SIDEWALK)<.001)
  assert.ok(Math.abs(walk.pose.z-z)<.001)
  walk.look(.5,.3)
  assert.equal(walk.pose.yaw,0)
  move(1,1)
  assert.equal(shop.restView,null)
  sit()
  shop.update(1,.016,null)
  assert.equal(shop.restView,null)
})
