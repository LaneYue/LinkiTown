import test from 'node:test'
import assert from 'node:assert/strict'
import {createScope} from '../../core/runtime.js'
import {createPhysics,initPhysics,R} from '../physics/index.js'
import {createPlayer} from './controller.js'

await initPhysics()

function fixture(t){
  const ctx=createScope('test')
  t.after(ctx.dispose)
  const sim=createPhysics(ctx)
  function box(x,y,z,w,h,d,opts={}){
    return sim.body({shape:new R.Cuboid(w/2,h/2,d/2),position:{x,y,z},...opts})
  }
  box(0,-.5,0,30,1,30)
  const control=createScope('controller')
  ctx.onDispose(control.dispose)
  const player=createPlayer(control,sim,{spawn:{x:0,y:0,z:0}})
  function walk(steps,motion={z:-1}){
    for(let i=0;i<steps;i++)sim.update({dt:1/60},dt=>player.step(dt,motion))
  }
  return {box,sim,player,walk,control,p:player.pose}
}

test('玩家走上人行道、下台阶，遇高墙停止，销毁控制器释放胶囊',t=>{
  const {p,box,walk,sim,control}=fixture(t)
  box(0,.08,-2,5,.16,2)
  box(0,1,-6,5,2,.2)
  walk(50)
  assert.ok(p.z< -1.8 && Math.abs(p.y-.16)<.025,JSON.stringify(p))
  walk(120)
  assert.ok(Math.abs(p.y)<.025 && p.z> -5.71 && p.z< -5.5,JSON.stringify(p))
  control.dispose()
  assert.equal(sim.world.characterControllers.size,0)
  assert.equal(sim.world.bodies.len(),3)
})

test('可走缓坡，斜向输入限速，视线俯仰不改变行进高度',t=>{
  const {p,box,player,walk}=fixture(t)
  const angle=Math.PI/12
  box(0,.42,-3,3,.2,4,{rotation:{x:Math.sin(angle/2),y:0,z:0,w:Math.cos(angle/2)}})
  player.look(0,3)
  walk(15,{x:1,z:-1})
  assert.ok(Math.abs(Math.hypot(p.x,p.z)-.6)<.01)
  assert.equal(p.pitch,1.48)
  walk(75)
  assert.ok(p.y>.55 && p.z< -2.8,JSON.stringify(p))
})

test('移动时穿过感应区并推动动态箱子',t=>{
  const {p,box,walk}=fixture(t)
  const zone=[]
  box(0,1,-1,2,2,.4,{sensor:true,onTrigger:e=>zone.push(e.started)})
  const crate=box(0,.35,-2,.68,.68,.68,{type:'dynamic',mass:3,friction:.3})
  walk(90)
  assert.deepEqual(zone,[true,false])
  assert.ok(p.z< -2 && crate.body.translation().z<p.z,JSON.stringify([p,crate.body.translation()]))
})

test('保留上一物理步位姿供插值，鼠标转向即时生效且键盘转向可插值',t=>{
  const {sim,player,p}=fixture(t)
  sim.update({dt:1/60},dt=>player.step(dt,{z:-1,turn:1}))
  assert.equal(player.prev.z,0)
  assert.ok(p.z<player.prev.z && p.yaw>player.prev.yaw)
  const gap=p.yaw-player.prev.yaw
  player.look(.25,-.1)
  assert.ok(Math.abs((p.yaw-player.prev.yaw)-gap)<1e-9)
  assert.equal(p.pitch,-.1)
})
