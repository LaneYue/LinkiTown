import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createBatches,palette} from '../src/render/instances.js'
import {createEnvironment} from '../src/render/environment.js'
import {finishes} from '../src/render/surface.js'
import {sunLayer} from '../src/render/sun.js'
import {disposeTree} from '../src/city/shop.js'

test('同色实例可显式区分材质，阴影缓存排除移动几何，旧式调色板相互独立',()=>{
  const env=createEnvironment('night')
  const parent=new T.Group(),paint=0xaabbee
  const tags=palette({wood:[paint]})
  const moving=createBatches(parent,env,{tags,casts:false})
  const box=moving.add(new T.BoxGeometry())
  box(0,0,0,1,2,3,paint)
  box(0,1,0,3,2,1,paint,0,1,0,finishes.iron)
  moving.finish()
  const fixed=createBatches(parent,env,{tags:palette({stone:[paint]})})
  fixed.add(new T.BoxGeometry())(0,1,0,1,1,1,paint)
  fixed.finish()
  const [train,wall]=parent.children
  assert.equal(train.count,2)
  assert.deepEqual([...train.geometry.attributes.surface.array],[finishes.wood,finishes.iron])
  assert.equal(wall.geometry.attributes.surface.getX(0),finishes.stone)
  assert.equal(train.layers.isEnabled(sunLayer),false)
  assert.equal(wall.layers.isEnabled(sunLayer),true)
  assert.equal(train.material.uniforms.uSun,wall.material.uniforms.uSun)
  const initial=train.instanceMatrix.array.slice()
  env.turnSun(80)
  env.select('day')
  assert.deepEqual(train.instanceMatrix.array,initial)
  disposeTree(parent)
})

test('多批次共享同一个输入 BufferGeometry 时各自拥有独立几何与材质属性且不修改原几何',()=>{
  const env=createEnvironment('day',{shadows:true})
  const parent=new T.Group()
  const sharedBox=new T.BoxGeometry(1,1,1)

  // 同一合批器连续两次 finish() 复用同一 BoxGeometry
  const batch=createBatches(parent,env,{building:true,casts:true,receives:true})
  const addBox=batch.add(sharedBox)
  addBox(-2,.5,-3,1,1,1,0x99aabb,0,0,0,'stone')
  addBox(0,.5,-3,1,1,1,0x885533,0,0,0,'wood')
  const [first]=batch.finish()

  addBox(2,.5,-3,1,1,1,0x778899,0,0,0,'metal')
  const [second]=batch.finish()

  // 另一合批器也复用同一个 BoxGeometry（且不投射阴影）
  const other=createBatches(parent,env,{building:true,casts:false,receives:true})
  other.add(sharedBox)(3.5,.5,-3,1,1,1,0x557744,0,0,0,'foliage')
  const [third]=other.finish()

  assert.equal(sharedBox.getAttribute('surface'),undefined)
  assert.equal(sharedBox.getAttribute('color'),undefined)
  assert.notEqual(first.geometry,sharedBox)
  assert.notEqual(second.geometry,sharedBox)
  assert.notEqual(third.geometry,sharedBox)
  assert.notEqual(first.geometry,second.geometry)
  assert.notEqual(first.geometry,third.geometry)
  assert.notEqual(first.geometry.getAttribute('position'),second.geometry.getAttribute('position'))

  assert.equal(first.count,2)
  assert.deepEqual([...first.geometry.getAttribute('surface').array],[finishes.stone,finishes.wood])
  assert.equal(second.count,1)
  assert.deepEqual([...second.geometry.getAttribute('surface').array],[finishes.iron])
  assert.equal(third.count,1)
  assert.deepEqual([...third.geometry.getAttribute('surface').array],[finishes.leaf])

  // 经典模式（无 environment）下同样不修改输入几何，也不互相覆盖 legacy 顶点色
  const classicParent=new T.Group()
  const c1=createBatches(classicParent,null,{legacy:[1,.5,.8,.6]})
  c1.add(sharedBox)(0,0,0,1,1,1,0x8899aa)
  const [classicFirst]=c1.finish()
  const c2=createBatches(classicParent,null,{legacy:[.5,.2,.4,.3]})
  c2.add(sharedBox)(2,0,0,1,1,1,0x8899aa)
  const [classicSecond]=c2.finish()

  assert.equal(sharedBox.getAttribute('color'),undefined)
  assert.notEqual(classicFirst.geometry,sharedBox)
  assert.notEqual(classicSecond.geometry,sharedBox)
  assert.notEqual(classicFirst.geometry,classicSecond.geometry)
  assert.notEqual(classicFirst.geometry.getAttribute('color').getX(0),classicSecond.geometry.getAttribute('color').getX(0))

  disposeTree(parent)
  disposeTree(classicParent)
  sharedBox.dispose()
})
