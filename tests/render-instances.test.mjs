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
