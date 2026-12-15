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

test('飞到邻店保留原店的异步请求，卸载街区时撤销并拒绝迟到的模型',async()=>{
  const task=Promise.withResolvers()
  let previous,pending,signal
  const {scene,street}=fixture(ctx=>{
    if(ctx.meta.lot===1){
      previous=ctx
      pending=ctx.loadModel('shop-1:bread',s=>{signal=s;return task.promise})
    }
  })
  assert.equal(street.pending,1)
  street.setLot(2)
  assert.equal(previous.signal.aborted,false)
  assert.equal(signal.aborted,false)
  assert.equal(street.pending,1)
  street.dispose()
  assert.equal(previous.signal.aborted,true)
  assert.equal(signal.aborted,true)
  assert.equal(street.pending,0)
  assert.equal(await pending,null)
  task.resolve(new T.Mesh())
  await task.promise
  assert.equal(previous.root.children.length,0)
  assert.equal(scene.children.length,0)
})

test('相邻店铺共享资源且各有实例，离开整条街才回收，不重复 dispose',async()=>{
  let freed=0,loads=0
  const source=new T.Mesh()
  source.geometry.addEventListener('dispose',()=>freed++)
  const tasks=[]
  const {street}=fixture(ctx=>{
    tasks.push(ctx.loadModel('town:awning',()=>{loads++;return source}))
  })
  const [first,next]=await Promise.all(tasks)
  assert.equal(street.pending,0)
  assert.equal(loads,1)
  assert.notEqual(first,next)
  street.setLot(0)
  assert.equal(first.parent.name,'shop-1')
  assert.equal(next.parent.name,'shop-2')
  assert.equal(freed,0)
  street.dispose()
  assert.equal(first.parent,null)
  assert.equal(next.parent,null)
  street.dispose()
  assert.equal(freed,1)
})
