import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate} from 'node:timers/promises'
import {PerspectiveCamera, Scene} from 'three'
import {createLayout, toWorld} from '../src/city/layout.js'
import {SIDEWALK} from '../src/city/shop.js'
import {createStreetResidents} from '../src/city/residents.js'
import {createRuntime} from '../src/core/runtime.js'
import {tradingModule} from '../src/modules/trading.js'
import {setup as post} from '../packs/rain-post/index.js'
import offers from '../shops/komorebi/offers.json' with {type: 'json'}

const shops = [
  {id: 'tsukimi', name: '便利店', offers: []},
  {id: 'komorebi', name: '咖啡馆', offers},
  {id: 'amaniwa', name: '雨庭', offers: []}
]
const id = 'rain-post:mio'

test('不同扩展可复用短名，默认错开站位，无法冒充手机或改写已有定义', async t => {
  const spec = {
    name: '阿岚', role: '园丁', dialogue: {hello: '你好。'},
    schedule: [{hour: 12, shopId: 'amaniwa'}]
  }
  let service, bypass
  const runtime = createRuntime([
    tradingModule({shops, isNearby: () => true}),
    {id: 'rain-post', requires: ['economy'], setup: post},
    {id: 'garden', requires: ['economy'], setup(ctx) {
      service = ctx.services.get('economy:residents', 1)
      bypass = () => ctx.commands.execute('economy:resident', {id, action: 'greet', requestId: 'fake'})
      assert.equal(service.register('mio', spec), 'garden:mio')
    }}
  ])
  t.after(runtime.dispose)
  await assert.rejects(bypass(), /个人面板/)
  assert.throws(() => service.register('mio', spec), /重复/)
  assert.throws(() => service.register('next', {...spec, schedule: []}), /日程/)
  assert.throws(() => service.register('next', {...spec, offset: 1.75}), /重叠/)
  spec.name = '改变原对象'
  const [one, two] = await service.list()
  assert.equal(one.id, id)
  assert.equal(two.name, '阿岚')
  assert.notEqual(one.offset, two.offset)
  one.schedule[0].place.id = 'other'
  assert.equal((await service.list())[0].schedule[0].place.id, 'komorebi')
  runtime.dispose()
  assert.throws(() => service.register('after', spec), /已卸载/)
})

test('换班后跟随旋转铺位，室内、楼上、坐下和空中不可交谈，卸载释放模型', async t => {
  const scene = new Scene()
  const layout = createLayout([{meta: {id: 'komorebi', lot: 1, position: {x: -1, z: 2}, facing: 'east'}}])
  const shop = layout.byLot.get(1), talks = []
  let pose, rest, now = 0
  const street = createStreetResidents(scene, layout, () => pose, who => talks.push(who), {matches: true})
  const runtime = createRuntime([
    tradingModule({shops, now: () => now, isNearby: street.isNearby}),
    {id: 'town:street', requires: ['economy'], setup: street.setup},
    {id: 'town:phone', requires: ['economy'], setup(ctx) {
      rest = () => ctx.commands.execute('economy:rest', {requestId: 'rest-' + now})
    }},
    {id: 'rain-post', requires: ['economy'], setup: post}
  ])
  t.after(runtime.dispose)
  await setImmediate()
  const model = scene.getObjectByName(id)
  assert.equal(model.position.x, -1.75)
  await rest()
  now += 8 * 60000
  await rest()
  await setImmediate()
  const spot = toWorld(shop, -1.75, 3.07)
  assert.deepEqual(model.position.toArray(), [spot.x, SIDEWALK, spot.z])
  const canTalk = () => street.isNearby('komorebi', -1.75)
  assert.equal(canTalk(), false)
  const standing = {...toWorld(shop, -1.75, 5), y: .005}
  for (pose of [{...standing, y: 3}, {...standing, rest: {}}, {...toWorld(shop, -1.75, 2.3), y: SIDEWALK}]) {
    assert.equal(canTalk(), false)
  }
  pose = standing
  assert.equal(canTalk(), true)
  assert.equal(street.blocks(spot.x, spot.z), true)
  street.update(1)
  const camera = new PerspectiveCamera(65, 1, .02, 50)
  camera.position.set(pose.x, 1.58, pose.z)
  camera.lookAt(spot.x, 1.58, spot.z)
  camera.updateMatrixWorld()
  const target = street.pick(camera, .01, .01)
  target.use()
  assert.deepEqual(talks, [id])
  pose = {...spot, y: SIDEWALK}
  assert.equal(street.blocks(spot.x + .1, spot.z), false)
  pose = standing
  runtime.dispose()
  await setImmediate()
  target.use()
  assert.deepEqual(talks, [id])
  assert.equal(scene.children.length, 0)
  assert.equal(street.blocks(spot.x, spot.z), false)
})
