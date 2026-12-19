import test from 'node:test'
import assert from 'node:assert/strict'
import {createScope} from '../../core/runtime.js'
import {initPhysics} from '../physics/index.js'
import {canPass,createWalk} from './town.js'
import {createEye} from './camera.js'
import {PerspectiveCamera} from 'three'

await initPhysics()
const street={x:0,lot:0,canWalk:(x,z)=>Math.abs(z)<7.79 && x<23.79 && x> -7.79}

test('空中切入步行时，优先落在所看铺位门前的路面，避开临时遮挡',t=>{
  const ctx=createScope('landing')
  t.after(ctx.dispose)
  const cafe={...street,x:16,lot:1}
  const {pose}=createWalk(ctx,cafe,{obstacles:[]})
  assert.deepEqual([pose.x,pose.y,pose.z],[16,.005,7.55])
  cafe.canWalk=(x,z)=>street.canWalk(x,z) && Math.abs(x-16)>.65
  const retry=createWalk(ctx,cafe,{obstacles:[]})
  assert.ok(cafe.canWalk(retry.pose.x,retry.pose.z))
  assert.ok(Math.abs(retry.pose.x-16)<=1 && retry.pose.z>3.85)
})

test('目标铺位的路面全部被挡时，回到便利店并检查原店障碍物',t=>{
  const ctx=createScope('fallback')
  t.after(ctx.dispose)
  const scene={lot:2,x:32,canWalk:(x,z)=>x<8 && street.canWalk(x,z),
    setLot(lot){this.lot=lot;this.x=lot*16}}
  const obstacles=[{min:{x:-1,z:7.1},max:{x:0,z:8}}]
  const session=createWalk(ctx,scene,{obstacles})
  const {pose}=session
  assert.equal(scene.lot,0)
  assert.ok(canPass(scene,obstacles,pose.x,pose.z,0))
  assert.equal(pose.x,-.725)
  assert.ok(pose.z>3.85 && pose.z<=7.1)
  for(let i=0;i<30;i++)session.update({dt:1/60},{z:-1})
  assert.ok(pose.z<6 && Math.abs(pose.y-.005)<.02)
})

test('根店闭门挡住玩家，接近时门打开，上下两级台阶能原路进出',t=>{
  const ctx=createScope('walk')
  t.after(ctx.dispose)
  assert.equal(canPass(street,[],-.725,.62,0),false)
  assert.equal(canPass(street,[],-.725,.62,.92),true)
  const session=createWalk(ctx,street,{obstacles:[]})
  const {pose}=session
  const walk=(steps,z)=>{
    let frame
    for(let i=0;i<steps;i++)frame=session.update({dt:1/60},{z})
    return frame
  }
  walk(120,-1)
  assert.ok(pose.z<3 && Math.abs(pose.y-.159)<.02,JSON.stringify(pose))
  const entered=walk(90,-1)
  assert.equal(entered.opening,.92)
  assert.ok(entered.inside && Math.abs(pose.y-.274)<.02,JSON.stringify(pose))
  const outside=walk(210,1)
  assert.ok(!outside.inside && pose.z>7 && Math.abs(pose.y-.005)<.02,JSON.stringify(pose))
  assert.equal(outside.opening,0)
})

test('本地 block 矩形转换到世界坐标，地块消失后同一位置不再有墙',t=>{
  const ctx=createScope('coffee')
  t.after(ctx.dispose)
  const scene={...street,x:16,lot:1}
  const session=createWalk(ctx,scene,{obstacles:[]})
  const shop={blocks:[[-3,-3.5,3,-2.5]]}
  const walls=[]
  for(let i=0;i<290;i++){
    session.visit(1,walls,shop)
    session.update({dt:1/60},{z:-1})
  }
  const {pose}=session
  assert.ok(pose.z> -2.3 && pose.z< -2.2,JSON.stringify(pose))
  for(let i=0;i<40;i++){
    session.visit(1,walls,null)
    session.update({dt:1/60},{z:-1})
  }
  assert.ok(pose.z< -3.5,JSON.stringify(pose))
})

test('相机读取脚底位姿，缓动与脚步反馈不改写世界坐标',()=>{
  const camera=new PerspectiveCamera()
  let steps=0
  const sync=createEye(camera,{play(){steps++}},{matches:true})
  const pose=Object.freeze({x:2,y:0,z:-1,pitch:.32,yaw:.4})
  sync(pose)
  assert.equal(camera.position.y,1.575)
  sync({...pose,y:.16},1/60,.8)
  assert.ok(camera.position.y>1.575 && camera.position.y<1.735)
  assert.equal(steps,1)
  assert.equal(camera.rotation.y,.4)
})

test('高刷半步帧按物理剩余时间插值渲染位姿，不产生动停交替跳变',t=>{
  const ctx=createScope('interp')
  t.after(ctx.dispose)
  const session=createWalk(ctx,street,{obstacles:[]})
  const half=1/120
  const samples=[]
  for(let i=0;i<6;i++){
    const {distance}=session.update({dt:half},{z:-1})
    samples.push({z:session.viewPose.z,distance})
  }
  // Once physics advances, consecutive 120Hz frames must advance smoothly.
  assert.ok(samples[2].z<samples[1].z && samples[3].z<samples[2].z,JSON.stringify(samples))
  assert.ok(samples[4].z<samples[3].z && samples[5].z<samples[4].z,JSON.stringify(samples))
  const d1=samples[2].distance,d2=samples[3].distance,d3=samples[4].distance
  assert.ok(d1>0 && d2>0 && d3>0 && Math.abs(d1-d2)<1e-3 && Math.abs(d2-d3)<1e-3,JSON.stringify(samples))
})

test('启用动态效果时，相机步伐上下起伏随启停平滑衰减而不单帧归零',()=>{
  const camera=new PerspectiveCamera()
  const sync=createEye(camera,{play(){}},{matches:false})
  const pose={x:0,y:0,z:0,pitch:0,yaw:0}
  sync(pose,0,0)
  sync({...pose,z:-.2},1/60,.2)
  const moving=Math.abs(camera.position.y-1.575)
  sync({...pose,z:-.2},1/60,0)
  const stopped=Math.abs(camera.position.y-1.575)
  assert.ok(moving>0 && stopped>0 && stopped<moving,JSON.stringify({moving,stopped}))
})
