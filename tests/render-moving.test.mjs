import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createResidentModel} from '../src/city/resident-model.js'
import {makeGoods} from '../src/tsukimi/goods.js'
import {shelfDisplay} from '../src/tsukimi/shelves.js'
import {createTrain} from '../src/city/train.js'
import {disposeTree} from '../src/city/shop.js'
import {createEnvironment} from '../src/render/environment.js'
import {sunLayer} from '../src/render/sun.js'
import {movingMaterial,addContact} from '../src/render/moving.js'

test('小澪走近招手时缓动，减少动态效果和观察版倒放时立即就位',t=>{
  const person=createResidentModel({id:'mio',coat:'#ffb53e'})
  t.after(()=>person.dispose())
  person.update(0,false,false)
  const hand=person.parts.find(part=>part.rotation.z<0)
  const rest=hand.rotation.z
  person.update(.016,true,false)
  const first=hand.rotation.z
  person.update(.32,true,false)
  assert.ok(rest>first&&first>hand.rotation.z)
  person.update(0,false,false)
  assert.equal(hand.rotation.z,rest)
  person.update(0,true,false)
  assert.ok(hand.rotation.z < -1.8,'观察版同一时刻切到近处应立即招手')
  person.update(0,false,false)
  assert.equal(hand.rotation.z,rest)
  person.update(1,true,true)
  const raised=hand.rotation.z
  person.update(2,true,true)
  assert.ok(raised<rest)
  assert.equal(hand.rotation.z,raised)
})

test('日用品保留原货架尺寸与单批次，压泵瓶和软管都可以点选正面标签',t=>{
  const drawing=new Proxy({},{get:()=>()=>{}})
  globalThis.document={createElement:()=>({getContext:()=>drawing})}
  t.after(()=>{delete globalThis.document})
  const goods=makeGoods()
  t.after(()=>Object.values(goods).flat().forEach(({model})=>disposeTree(model)))
  for(const [sku,dimensions] of [['daily-147',[106,149,63]],['daily-148',[69,163,48]]]){
    const {model}=goods.daily.find(product=>product.sku===sku)
    const bounds=new T.Box3().setFromObject(model)
    assert.equal(model.children.length,1)
    assert.ok(Math.abs(bounds.min.y)<.0001)
    assert.deepEqual(bounds.getSize(new T.Vector3()).multiplyScalar(1000).round().toArray(),dimensions)
    const hit=y=>new T.Raycaster(new T.Vector3(0,y,.2),new T.Vector3(0,0,-1)).intersectObject(model)[0]
    assert.ok(Math.abs(hit(.065).uv.x-.25)<.001)
    assert.ok(hit(.145).point.z<hit(.065).point.z*.5)
  }
})

test('街外远看货架只需一批，商品尺寸、取还和走近切换同步',t=>{
  const obj=new T.Group(),view=new T.PerspectiveCamera()
  obj.add(new T.Mesh(new T.BoxGeometry(.12,.2,.09),new T.MeshBasicMaterial({color:0x52b19b})))
  obj.position.set(1,1.6,-3)
  obj.rotation.y=Math.PI/2
  const bounds=new T.Box3().setFromObject(obj),center=bounds.getCenter(new T.Vector3())
  const {root,near,show,visibleFrom}=shelfDisplay([{bounds,center,obj}])
  t.after(()=>{disposeTree(root);disposeTree(obj)})
  const far=root.levels[1].object
  assert(far.isInstancedMesh&&far.count===1)
  assert(!visibleFrom({x:16.73,z:-25.83}))
  assert(!visibleFrom({x:-2,z:-7}))
  assert(visibleFrom({x:18,z:-7}))
  assert(visibleFrom({x:1,z:-4}))
  const matrix=new T.Matrix4()
  const read=()=>{far.getMatrixAt(0,matrix);return matrix}
  const box=new T.Box3().setFromObject(far)
  assert.ok(box.min.distanceTo(bounds.min)<1e-6&&box.max.distanceTo(bounds.max)<1e-6)
  const first=read().clone()
  show(0,false)
  assert.equal(read().determinant(),0)
  show(0,true)
  assert.ok(read().equals(first))
  for(const [z,detail] of [[5,true],[60,false],[46,false],[20,true]]){
    view.position.z=z
    view.updateMatrixWorld()
    root.update(view)
    assert.equal(near.visible,detail)
    assert.equal(far.visible,!detail)
  }
})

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
  // Sample the moving approach, before braking to a stop at the new platform.
  train.update(23.5,{reducedMotion:false})
  const mark=cars.getObjectByName('ground-contact')
  const start=mark.getWorldPosition(new T.Vector3())
  train.update(24,{reducedMotion:false})
  assert.ok(mark.getWorldPosition(new T.Vector3()).distanceTo(start)>10)
  train.update(26.5,{reducedMotion:false})
  const parked=mark.getWorldPosition(new T.Vector3())
  train.update(27.5,{reducedMotion:false})
  assert.deepEqual(mark.getWorldPosition(new T.Vector3()),parked)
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
