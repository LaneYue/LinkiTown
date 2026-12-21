import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createResidentModel} from '../src/city/resident-model.js'
import {createTrain} from '../src/city/train.js'
import {disposeTree} from '../src/city/shop.js'
import {createEnvironment} from '../src/render/environment.js'
import {sunLayer} from '../src/render/sun.js'
import {movingMaterial,addContact} from '../src/render/moving.js'

test('动态受光不绑定低画质阴影，经典模式保留预着色',()=>{
  const classic=movingMaterial(null)
  assert.ok(classic.isMeshBasicMaterial&&classic.vertexColors)
  const low=movingMaterial(createEnvironment('night'))
  assert.equal(low.uniforms.uSunDepth,undefined)
  assert.equal(low.defines.TOWN_SHADOWS,undefined)
  classic.dispose()
  low.dispose()
})

test('小澪、列车共用主光与投影，移动时带走接触影，不参与静态缓存或增加交互目标',t=>{
  const environment=createEnvironment('day',{shadows:true})
  const person=createResidentModel({id:'mio',coat:'#ffb53e'},environment)
  const objects=new T.Group(),ground=new T.Group()
  const home={environment,clock:{value:0},glowMap:new T.Texture(),reflection:{texture:new T.Texture()}}
  const train=createTrain({ground,objects,home})
  t.after(()=>{person.dispose();disposeTree(objects);disposeTree(ground)})
  const cars=objects.getObjectByName('enoden-train')
  const contact=person.root.getObjectByName('ground-contact')
  assert.ok(!person.parts.includes(contact))
  for(const root of [person.root,cars]){
    let lit=0
    root.traverse(mesh=>{
      assert.ok(!mesh.layers.isEnabled(sunLayer))
      if(mesh.material?.name!=='town-moving')return
      assert.equal(mesh.material.uniforms.uSunDepth,environment.uniforms.uSunDepth)
      assert.equal(mesh.material.uniforms.uSun,environment.uniforms.uSun)
      lit++
    })
    assert.ok(lit>0)
    assert.equal(root.getObjectByName('ground-contact').material.uniforms.uContact,environment.uniforms.uContact)
  }
  train.update(25,{reducedMotion:false})
  const mark=cars.getObjectByName('ground-contact')
  const start=mark.getWorldPosition(new T.Vector3())
  train.update(25.5,{reducedMotion:false})
  assert.ok(mark.getWorldPosition(new T.Vector3()).distanceTo(start)>10)
  person.root.position.set(24,4.359,-32)
  person.update(1,true,false)
  assert.equal(contact.getWorldPosition(new T.Vector3()).x,24)
  assert.equal(contact.material.fog,true)
  assert.ok('fogDensity' in contact.material.uniforms)
  const host=new T.Group()
  const clipped=addContact(host,environment,1.12,.28,.29,{clipX:[-1.825,.375]})
  assert.equal(clipped.material.defines.CLIP_X,1)
  assert.deepEqual(clipped.material.uniforms.uClipX.value.toArray(),[-1.825,.375])
  clipped.geometry.dispose()
  clipped.material.dispose()
})
