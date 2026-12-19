import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createEnvironment} from '../src/render/environment.js'
import {finishes} from '../src/render/surface.js'
import {createTerrain} from '../src/city/terrain.js'
import {createLayout} from '../src/city/layout.js'
import {disposeTree} from '../src/city/shop.js'

test('雨后没有雨丝但路面仍湿，切换环境保持同一份光照输入',()=>{
  assert.equal(createEnvironment('classic'),null)
  assert.equal(createEnvironment('toString'),null)
  const env=createEnvironment('day')
  const {uWet,uDay,uSunColor,uLamps}=env.uniforms
  const original=uSunColor.value
  assert.equal(env.profile.rain,0)
  assert.equal(uWet.value,0)
  assert.equal(uDay.value,1)
  assert.ok(uLamps.value<.1)
  env.select('rain')
  assert.equal(uWet.value,1)
  assert.ok(env.profile.rain>0)
  assert.equal(uLamps.value,1)
  assert.equal(uDay.value,0)
  env.select('after')
  assert.equal(env.profile.rain,0)
  assert.ok(uWet.value>0)
  env.select('night')
  assert.equal(uWet.value,0)
  assert.equal(uSunColor.value,original)
  env.select('unknown')
  assert.equal(env.id,'night')
})

function mount(environment){
  const objects=new T.Group(),ground=new T.Group()
  const home={environment,clock:{value:0},reflection:{texture:new T.Texture()}}
  const layout=createLayout([],{terraced:true})
  const terrain=createTerrain({objects,ground,home,layout})
  return {objects,ground,terrain}
}

test('台地保留合批和碰撞，只对实验材质提供法线、逐实例类别及真实灯笼位置',t=>{
  const classic=mount(null),env=createEnvironment('day'),study=mount(env)
  t.after(()=>{for(const {ground,objects} of [classic,study]){disposeTree(ground);disposeTree(objects)}})
  for(const z of [-6,-12,-19,-25]){
    assert.equal(study.terrain.groundHeightAt(42,z),classic.terrain.groundHeightAt(42,z))
  }
  const batches=r=>r.objects.children.filter(o=>o.isInstancedMesh)
  const legacy=batches(classic),lit=batches(study)
  assert.deepEqual(legacy.map(o=>o.count),lit.map(o=>o.count))
  const types=[]
  for(const mesh of lit){
    assert.ok(mesh.geometry.getAttribute('normal'))
    assert.equal(mesh.geometry.getAttribute('color'),undefined)
    assert.equal(mesh.geometry.getAttribute('surface').count,mesh.count)
    types.push(...mesh.geometry.getAttribute('surface').array)
    assert.equal(mesh.material.uniforms.uSun,env.uniforms.uSun)
  }
  assert.equal(types.filter(k=>k===finishes.step).length,44)
  const lamps=lit[0].material.uniforms.lanterns.value
  assert.equal(lamps.length,4)
  assert.ok(lamps.every(p=>study.objects.children.some(o=>o.isSprite&&o.position.distanceTo(p)<1e-5)))
  const road=study.ground.children.find(o=>o.material?.uniforms?.mirror)
  assert.equal(road.material.uniforms.uWet,env.uniforms.uWet)
})
