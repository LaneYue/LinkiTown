import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,PerspectiveCamera,Vector3} from 'three'
import {mountShop,SIDE,SIDEWALK} from '../src/city/shop.js'
import {readMenu} from '../src/city/dining.js'
import {createScope} from '../src/core/runtime.js'
import {initPhysics} from '../src/runtime/physics/index.js'
import {createWalk} from '../src/runtime/player/town.js'
import {createShop} from '../shops/tsukimidori/index.js'
import meta from '../shops/tsukimidori/shop.json' with {type:'json'}

const offset=meta.lot*SIDE,dt=1/60
function visit(t){
  const state={},lines=[],menus=[]
  const shop=mountShop(meta,createShop,s=>lines.push(s),state,undefined,{openMenu:menu=>{
    menus.push(readMenu(menu))
    return true
  }})
  t.after(()=>shop.dispose())
  shop.root.position.x=offset
  shop.root.updateMatrixWorld(true)
  const camera=new PerspectiveCamera(66,1,.035,50),body=new Vector3()
  let time=0
  function standAt(x,z){
    assert.ok(shop.accessible(x,z))
    body.set(offset+x,SIDEWALK,z)
    camera.position.copy(body).y+=1.575
    shop.update(time+=dt,dt,body)
  }
  function click(name){
    const obj=shop.root.getObjectByName(name)
    assert.ok(obj,name)
    camera.lookAt(new Box3().setFromObject(obj,true).getCenter(new Vector3()))
    camera.updateMatrixWorld()
    const hit=shop.pick(camera)
    assert.equal(hit?.obj.children[0].name,name)
    hit.use()
    return lines.at(-1)
  }
  return {shop,state,lines,menus,camera,standAt,click}
}

test('月見鳥在入口侧可越过吧台边缘点击菜单，点单后可虚拟结账',t=>{
  const {state,menus,standAt,click}=visit(t)
  standAt(2,.24)
  click('菜单立牌 bar-0')
  const menu=menus.pop()
  assert.equal(menu.capacity(),4)
  const item=menu.items[0]
  assert.ok(menu.onConfirm([{id:item.id,quantity:2}]))
  assert.equal(menu.capacity(),2)
  assert.equal(state.dining.balance,2*item.priceJPY)
  assert.ok(menu.onPay())
  assert.equal(state.dining.balance,0)
})

test('月見鳥十个座位入座后均可直接瞄准对应菜单，起身后释放座位',t=>{
  const {shop,state,menus,camera,standAt,click}=visit(t)
  function check(id,menu,x){
    const seat='座位 '+id
    const z=shop.root.getObjectByName(seat).getWorldPosition(new Vector3()).z
    standAt(x,z)
    click(seat)
    assert.equal(state.seatId,id)
    const {eye,yaw,pitch}=shop.restView
    camera.position.copy(eye)
    camera.rotation.set(pitch,yaw,0,'YXZ')
    camera.updateMatrixWorld()
    const hit=shop.pick(camera)
    assert.equal(hit?.obj.children[0].name,'菜单立牌 '+menu,id)
    hit.use()
    assert.ok(menus.pop()?.items.length,id)
    shop.stand()
    standAt(x,z)
    assert.equal(shop.restView,null)
    assert.equal(state.seatId,null)
  }
  for(let i=0;i<6;i++)check('bar-'+i,'bar-'+i,2)
  for(let i=0;i<2;i++)for(const d of [-1,1])check('table-'+i+'-'+d,'table-'+i,3)
})

test('月見鳥从菜单起身后同一帧再次点击坐垫不会误入座',t=>{
  const {shop,state,standAt,click}=visit(t)
  standAt(2,-.28)
  click('座位 bar-0')
  assert.ok(shop.restView)
  shop.stand()
  click('座位 bar-0')
  assert.equal(shop.restView,null)
  assert.equal(state.seatId,null)
})

test('月見鳥卫生间门不会夹住玩家，走进后可关门再开门',t=>{
  const {shop,standAt,click}=visit(t)
  const passable=()=>shop.accessible(3.286,-3.77)
  standAt(3.286,-3.99)
  assert.match(click('卫生间内侧开关'),/再往里走/)
  assert.ok(shop.accessible(3.286,-3.99))
  assert.ok(passable())
  standAt(3.4,-4.2)
  click('卫生间内侧开关')
  standAt(3.4,-4.2)
  assert.ok(!passable())
  click('卫生间内侧开关 · 开门')
  assert.ok(passable())
})

async function walkFromStreet(t,x){
  await initPhysics()
  const {shop,lines}=visit(t)
  const scope=createScope('izakaya'),walls=[]
  t.after(()=>scope.dispose())
  const street={lot:meta.lot,x:offset+x,canWalk:(x,z)=>shop.accessible(x-offset,z)}
  const walk=createWalk(scope,street,{obstacles:[]})
  let time=0
  function move(frames,z,x=0){
    for(let i=0;i<frames;i++){
      walk.visit(meta.lot,walls,shop)
      walk.update({dt},{x,z})
      shop.update(time+=dt,dt,walk.pose)
    }
  }
  return {move,lines,pose:walk.pose}
}

test('月見鳥吧台允许看见台面，但角色不能穿过柜体',async t=>{
  const {move,pose}=await walkFromStreet(t,0)
  move(176,-1)
  move(17,0,1)
  move(44,-1)
  assert.ok(pose.x-offset>.6 && pose.x-offset<.8)
  assert.ok(pose.z>.2 && pose.z<.28)
})

test('月見鳥外梯可步行至二楼平台，再沿原路返回人行道',async t=>{
  const {move,lines,pose}=await walkFromStreet(t,-2.44)
  move(350,-1)
  assert.ok(pose.z< -3.6 && pose.y>2.85)
  assert.ok(lines.some(line=>/二楼.*暂未开放/.test(line)))
  move(140,1)
  assert.ok(pose.z>1 && Math.abs(pose.y-SIDEWALK)<.03)
})
