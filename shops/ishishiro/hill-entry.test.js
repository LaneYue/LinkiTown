import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate} from 'node:timers/promises'
import {Box3, Group, PerspectiveCamera, Vector3} from 'three'
import {createLayout} from '../../src/city/layout.js'
import {mountShop, SIDEWALK} from '../../src/city/shop.js'
import {createMemoryBackend, createStorage} from '../../src/runtime/storage/index.js'
import {createShop} from './index.js'
import meta from './shop.json' with {type: 'json'}

test('月见丘：中央入口畅通，外带窗按台地上的玩家脚位取餐而非世界高度', async t => {
  const plot = createLayout([{meta}], {terraced: true}).byLot.get(meta.lot)
  assert.equal(plot.slot, 'hill-n1')
  assert.deepEqual([plot.col, plot.row, plot.facing, plot.y], [1, -3, 'south', 4.2])
  const state = {}, messages = []
  const shop = mountShop(meta, createShop, s => messages.push(s), state, undefined, {
    storage: createStorage({backend: createMemoryBackend()}), maxHeight: plot.maxHeight
  })
  t.after(() => shop.dispose())
  const terrain = new Group()
  terrain.position.set(plot.x, plot.y, plot.z)
  terrain.rotation.y = plot.yaw
  terrain.add(shop.root)
  terrain.updateMatrixWorld(true)
  const shell = new Box3().setFromObject(shop.root)
  assert.ok(shell.min.x >= plot.x-6 && shell.max.x <= plot.x+6)
  assert.ok(shell.min.z >= plot.z-6 && shell.max.z <= plot.z+2.5)
  assert.ok(shell.max.y <= plot.y+SIDEWALK+plot.maxHeight)
  for(let z=2.8; z>=0; z-=0.05) assert.ok(shop.accessible(0,z))
  let time=0
  async function flush(){
    for(let i=0; i<30; i++) {
      if(state.laundryStorage.phase==='ready' && !state.laundryStorage.pending) return
      await setImmediate()
    }
    assert.fail('laundry transaction did not settle')
  }
  const eye = new PerspectiveCamera(65,1,.02,50)
  async function click(name, x, z, bodyY=0){
    await flush()
    const feet = shop.root.localToWorld(new Vector3(x,bodyY,z))
    shop.update(++time,.05,feet,true)
    eye.position.copy(shop.root.localToWorld(new Vector3(x,1.52,z)))
    const target = shop.root.getObjectByName(name)
    assert.ok(target,name)
    eye.lookAt(new Box3().setFromObject(target).getCenter(new Vector3()))
    eye.updateMatrixWorld(true)
    const hit=shop.pick(eye)
    assert.ok(hit?.use,'missed '+name)
    hit.use(); await flush(); shop.update(++time,.05,feet,true)
  }
  await click('commons-window-coffee',1.95,1.74,.7)
  assert.equal(state.laundry.food,null,'a floating camera/body cannot order')
  await click('commons-window-coffee',1.95,1.74)
  assert.equal(state.laundry.foodCounter,'street')
  await click('commons-pickup-tray',2.35,-.50)
  assert.equal(state.laundry.foodStage,'served','cannot collect a street order indoors')
  await click('commons-window-pickup',3.60,2.10)
  assert.equal(state.laundry.foodStage,'held')
})
