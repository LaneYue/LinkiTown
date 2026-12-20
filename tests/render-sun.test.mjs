import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createEnvironment} from '../src/render/environment.js'
import {createSunMap,invalidateSunMap,sunLayer} from '../src/render/sun.js'

test('静态投影按光向缓存，主相机、天气和反射视图复用同一个投影',()=>{
  const env=createEnvironment('day')
  const u=env.uniforms,scene=new T.Scene()
  const prior={}
  let target=prior,calls=0
  const renderer={getRenderTarget:()=>target,setRenderTarget:t=>target=t,render(s,cam){
    assert.ok(s.overrideMaterial.isMeshDepthMaterial)
    assert.ok(cam.layers.isEnabled(sunLayer))
    assert.ok(!cam.layers.isEnabled(0))
    assert.equal(target.depthTexture.compareFunction,T.LessEqualCompare)
    calls++
  }}
  const sun=createSunMap(renderer,scene,u)
  sun.bake()
  const coords=u.uSunMatrix.value.clone()
  const point=new T.Vector3(42.5,2,-14).applyMatrix4(coords)
  assert.ok(point.toArray().every(v=>Math.abs(v)<1))
  assert.equal(calls,1)
  env.select('after')
  sun.bake()
  assert.equal(calls,1)
  env.turnSun(70)
  sun.bake()
  assert.equal(calls,2)
  assert.ok(!coords.equals(u.uSunMatrix.value))
  // 固定光向下主动失效投影缓存时，下一帧立即重烘焙，随后恢复缓存
  invalidateSunMap(u)
  sun.bake()
  assert.equal(calls,3)
  sun.bake()
  assert.equal(calls,3)
  assert.equal(target,prior)
  assert.equal(scene.overrideMaterial,null)
  sun.dispose()
  assert.equal(u.uSunDepth.value,null)
  assert.equal(u.uShadowTexel.value,0)
})

test('投影失败时恢复场景材质和帧缓冲，关闭时不额外绘制',()=>{
  const u=createEnvironment('rain').uniforms
  const scene=new T.Scene(),material=new T.MeshBasicMaterial()
  scene.overrideMaterial=material
  let target=null
  const sun=createSunMap({getRenderTarget:()=>target,setRenderTarget:t=>target=t,render(){throw Error('bake')}},scene,u)
  assert.throws(()=>sun.bake(),/bake/)
  assert.equal(target,null)
  assert.equal(scene.overrideMaterial,material)
  assert.equal(u.uSunDepth.value,null)
  u.uCast.value=0
  sun.bake()
  sun.dispose()
})
