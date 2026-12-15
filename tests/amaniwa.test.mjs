import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {mountShop,SIDE,SIDEWALK} from '../src/city/shop.js'
import {createScope} from '../src/core/runtime.js'
import {initPhysics} from '../src/runtime/physics/index.js'
import {createWalk} from '../src/runtime/player/town.js'
import {createShop} from '../shops/amaniwa/index.js'
import {H,floor} from '../shops/amaniwa/palette.js'
import meta from '../shops/amaniwa/shop.json' with {type:'json'}

await initPhysics()
const offset=SIDE*meta.lot, ground=SIDEWALK+floor, dt=1/60

test('雨庭の家从街边进门，沿木阶上二楼，再原路下楼出门',t=>{
  const shop=mountShop(meta,createShop,()=>{})
  const owner=createScope('amaniwa-walk')
  t.after(()=>{owner.dispose();shop.dispose()})
  shop.root.position.x=offset
  const walk=createWalk(owner,{x:offset,lot:meta.lot,canWalk:(x,z)=>shop.accessible(x-offset,z)},{obstacles:[]})
  const walls=[],p=walk.pose
  let time=0
  function reach(axis,target){
    const direction=Math.sign(target-p[axis])
    for(let i=0;i<300 && direction*(target-p[axis])>0;i++){
      walk.visit(meta.lot,walls,shop)
      walk.update({dt},{[axis]:direction})
      shop.update(time+=dt,dt,p)
    }
    assert.ok(Math.abs(p[axis]-target)<.05,`未能走到 ${axis}=${target}，停在 ${p[axis]}`)
  }
  reach('z',.45)
  assert.ok(Math.abs(p.y-ground)<.02)
  reach('x',offset+1.39)
  reach('z',-2)
  assert.ok(p.y>ground+1 && p.y<ground+2)
  reach('z',-4.65)
  assert.ok(Math.abs(p.y-ground-H)<.02)
  reach('z',.45)
  assert.ok(Math.abs(p.y-ground)<.02)
  reach('x',offset)
  reach('z',3)
  assert.ok(Math.abs(p.y-SIDEWALK)<.02)
})

test('雨庭の家远点床沿不改变灯光，靠近可躺下，退出步行后恢复',t=>{
  const state={lamp4:true,lamp5:false},lines=[]
  const shop=mountShop(meta,createShop,line=>lines.push(line),state)
  t.after(()=>shop.dispose())
  const camera=new PerspectiveCamera(64,1,.02,50)
  const feet=new Vector3(.42,ground+H,-1.2)
  function clickBed(time){
    shop.update(time,dt,feet)
    camera.position.copy(feet).y+=1.575
    camera.lookAt(-1.53,SIDEWALK+H+.76,-1.2)
    camera.updateMatrixWorld()
    const hit=shop.pick(camera)
    assert.match(hit?.obj.children[0].name,/躺下/)
    hit.use()
  }
  // 被沿在拾取距离内，但枕头处的休息视角距离超过三米。
  clickBed(0)
  assert.match(lines.at(-1),/靠近/)
  assert.equal(shop.restView,null)
  assert.deepEqual([state.lamp4,state.lamp5],[true,false])
  feet.x=-1
  clickBed(dt)
  assert.ok(shop.restView)
  shop.update(2*dt,dt,feet)
  assert.ok(state.resting)
  shop.update(3*dt,dt,null)
  assert.equal(shop.restView,null)
  assert.equal(state.resting,false)
  clickBed(4*dt)
  assert.ok(shop.restView)
})
