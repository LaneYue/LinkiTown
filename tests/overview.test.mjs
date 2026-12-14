import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createStreet} from '../src/city/street.js'
import {SIDE} from '../src/city/shop.js'
import {createTownOverview,entryShop,overviewDirection,overviewFrame} from '../src/city/overview.js'

function fixture() {
  const events = []
  const catalog = [4, 1].map(lot => ({
    meta: {id: 'shop-'+lot, name: '店 '+lot, lot, indoor: [-5,-5,5,1]},
    factory: () => ctx => {
      ctx.box(0,.5,-3,2,1,1,0)
      events.push(['mount',lot,ctx.state.visits=(ctx.state.visits??0)+1])
      return {dispose(){events.push(['unmount',lot])}}
    }
  }))
  return {catalog,events}
}

test('无参数和无效店名进入总览，有效参数继续直达单店', () => {
  const {catalog}=fixture()
  for (const raw of [null,'','not-a-shop']) assert.equal(entryShop(catalog,raw),null)
  assert.equal(entryShop(catalog,'tsukimi'),'tsukimi')
  assert.equal(entryShop(catalog,'shop-4'),'shop-4')
})

test('总览能容纳最外铺位，保留空铺距离，且不运行店铺工厂', () => {
  const {catalog,events}=fixture()
  const preview=createTownOverview(catalog)
  assert.deepEqual(preview.shops.map(s=>s.lot),[0,1,4])
  assert.equal(preview.scene.getObjectByName('shop-4').position.x,4*SIDE)
  assert.equal(preview.bounds.max.x-preview.bounds.min.x,5*SIDE)
  assert.deepEqual(events,[])
  for (const aspect of [16/9, 390/844, 1]) {
    const camera=new T.PerspectiveCamera(32,aspect,.05,2000)
    const {target,distance}=overviewFrame(preview.bounds,camera.fov,aspect)
    camera.position.copy(target).addScaledVector(overviewDirection,distance)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    for (const x of [preview.bounds.min.x,preview.bounds.max.x]) {
      for (const y of [preview.bounds.min.y,preview.bounds.max.y]) {
        for (const z of [preview.bounds.min.z,preview.bounds.max.z]) {
          const corner=new T.Vector3(x,y,z).project(camera)
          assert.ok(Math.abs(corner.x)<.85 && Math.abs(corner.y)<.85)
        }
      }
    }
  }
  preview.dispose()
  assert.equal(preview.scene.children.length,0)
})

test('从总览进入单店只加载目标，返回总览释放模型但保留会话状态', () => {
  const {catalog,events}=fixture()
  const scene=new T.Scene()
  const home={ground:new T.Group(),town:new T.Group(),city:new T.Group(),glowMap:new T.Texture(),
    reflection:{texture:new T.Texture()},clock:{value:0},store:{announce(){}}}
  scene.add(home.ground,home.town)
  const street=createStreet(scene,home,catalog,null)
  assert.equal(home.town.visible,false)
  assert.deepEqual(events,[])
  street.select(4)
  street.frame(1,.016,null,.7)
  assert.equal(street.lot,4)
  street.suspend()
  street.suspend()
  assert.equal(scene.children.length,2)
  street.select(4)
  assert.deepEqual(events,[['mount',4,1],['unmount',4],['mount',4,2]])
  street.dispose()
})

test('步行经过其他店或空地后，退出回到出发前选中的店铺', () => {
  const {catalog}=fixture()
  const scene=new T.Scene()
  const home={ground:new T.Group(),town:new T.Group(),city:new T.Group(),glowMap:new T.Texture(),
    reflection:{texture:new T.Texture()},clock:{value:0},store:{announce(){}}}
  const street=createStreet(scene,home,catalog,'shop-1')
  const walkTo=lot=>street.frame(1,.016,{position:new T.Vector3(lot*SIDE,1.58,7.55)},.7)
  walkTo(4)
  assert.equal(street.lot,4)
  street.restoreView()
  assert.equal(street.lot,1)
  street.cycle(1)
  assert.equal(street.lot,4)
  walkTo(2) // Empty lot, not an available shop view.
  assert.equal(street.lot,2)
  street.restoreView()
  assert.equal(street.lot,4)
  street.select(0)
  walkTo(1)
  street.restoreView()
  assert.equal(street.lot,0)
  street.dispose()
})
