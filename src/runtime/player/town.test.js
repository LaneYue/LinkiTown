import test from 'node:test'
import assert from 'node:assert/strict'
import {createScope} from '../../core/runtime.js'
import {initPhysics} from '../physics/index.js'
import {canPass,createWalk} from './town.js'
import {createEye} from './camera.js'
import {PerspectiveCamera} from 'three'

await initPhysics()
const street={x:0,lot:0,canWalk:(x,z)=>Math.abs(z)<7.79 && x<23.79 && x> -7.79}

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
