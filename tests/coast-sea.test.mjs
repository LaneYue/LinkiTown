import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Group,Texture} from 'three'
import {createLayout} from '../src/city/layout.js'
import {createHorizon} from '../src/city/horizon.js'
import {createCanal,WATER_Y,CANAL_Z0,CANAL_Z1} from '../src/city/canal.js'
import {createEnvironment} from '../src/render/environment.js'
import {disposeTree} from '../src/city/shop.js'

test('西侧海面与河口齐平，远景道路与街坊均止于岸边，天气切换保留海面',t=>{
  const ground=new Group(),objects=new Group(),water=new Group()
  const environment=createEnvironment('day')
  const home={environment,glowMap:new Texture(),reflection:{texture:new Texture()}}
  const layout=createLayout([],{terraced:true})
  t.after(()=>{
    for(const root of [ground,objects,water])disposeTree(root)
    home.glowMap.dispose()
    home.reflection.texture.dispose()
  })
  const horizon=createHorizon({ground,objects,home,layout})
  const sea=ground.getObjectByName('western-sea')
  const seaBounds=new Box3().setFromObject(sea)
  assert.equal(seaBounds.max.x,horizon.westMinX)
  assert.equal(sea.position.y,WATER_Y)
  assert.ok(seaBounds.min.z< -200 && seaBounds.max.z>200 && seaBounds.min.x< -200)
  for(const mesh of ground.children)if(mesh!==sea){
    assert.ok(new Box3().setFromObject(mesh).min.x>=horizon.westMinX-.001,'no western road or ground skirt')
  }
  assert.ok(horizon.buildings.every(b=>b.x-b.w/2>=horizon.westMinX))
  createCanal({objects,ground,water,home,layout})
  const mouth=new Box3().setFromObject(water)
  assert.equal(mouth.min.x,seaBounds.max.x)
  assert.ok(Math.abs(mouth.min.y-WATER_Y)<.001)
  assert.ok(Math.abs(mouth.min.z-CANAL_Z0)<.001 && Math.abs(mouth.max.z-CANAL_Z1)<.001)
  const u=sea.material.uniforms
  assert.equal(u.uDay.value,1)
  horizon.update(7)
  const groundColor=ground.children[0].material.color
  const daylight=groundColor.clone()
  environment.select('rain')
  horizon.update(9,{reducedMotion:true})
  assert.ok(groundColor.g<daylight.g)
  assert.equal(u.uTime.value,7)
  assert.equal(u.uDay.value,0)
  assert.equal(u.uWet.value,1)
  assert.equal(u.uHorizon,environment.uniforms.uHorizon)
  environment.select('day')
  horizon.update(10)
  assert.ok(groundColor.equals(daylight))
})
