import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createStreet} from '../src/city/street.js'

function fixture(setup){
  const scene=new T.Scene()
  const home={ground:new T.Group(),town:new T.Group(),city:new T.Group(),glowMap:new T.Texture(),
    reflection:{texture:new T.Texture()},clock:{value:0},store:{announce(){}}}
  const catalog=[1,2].map(lot=>({
    meta:{id:'shop-'+lot,name:'模型店',author:'月见坂',apiVersion:1,lot,indoor:[-2,-3,2,1]},
    factory:()=>ctx=>{
      ctx.box(1,1,0,1,1,1,0)
      setup(ctx)
    }
  }))
  return {scene,street:createStreet(scene,home,catalog,'shop-1')}
}

test('模型模式换店会撤销旧请求且不会将迟到的模型挂到新店',async()=>{
  const task=Promise.withResolvers()
  let previous,pending
  const {scene,street}=fixture(ctx=>{
    if(ctx.meta.lot===1){
      previous=ctx
      pending=ctx.loadModel('shop-1:bread',()=>task.promise)
    }
  })
  assert.equal(street.pending,1)
  street.cycle(1)
  assert.equal(previous.signal.aborted,true)
  assert.equal(street.pending,0)
  assert.equal(await pending,null)
  task.resolve(new T.Mesh())
  await task.promise
  assert.equal(previous.root.children.length,0)
  assert.equal(scene.children.length,1)
  street.dispose()
  street.cycle(1)
  assert.equal(scene.children.length,0)
})

test('相邻店铺切换共用模型，离开整条街才回收，不重复 dispose',async()=>{
  let freed=0,loads=0
  const source=new T.Mesh()
  source.geometry.addEventListener('dispose',()=>freed++)
  const tasks=[]
  const {street}=fixture(ctx=>{
    tasks.push(ctx.loadModel('town:awning',()=>{loads++;return source}))
  })
  const first=await tasks[0]
  street.cycle(1)
  const next=await tasks[1]
  assert.equal(street.pending,0)
  assert.equal(loads,1)
  assert.equal(first.parent,null)
  assert.ok(next.parent)
  assert.equal(freed,0)
  street.cycle(1)
  assert.equal(freed,1)
  street.dispose()
  assert.equal(freed,1)
})
