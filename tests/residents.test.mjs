import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate} from 'node:timers/promises'
import {PerspectiveCamera, Scene, Texture} from 'three'
import {createLayout, toWorld} from '../src/city/layout.js'
import {SIDEWALK} from '../src/city/shop.js'
import {createStreetResidents} from '../src/city/residents.js'
import {createStreet} from '../src/city/street.js'
import {createRuntime} from '../src/core/runtime.js'
import {createStorage, createMemoryBackend} from '../src/runtime/storage/index.js'
import {tradingModule, createCheckout} from '../src/modules/trading.js'
import {setupPhone} from '../src/ui/phone.js'
import {setup as post} from '../packs/rain-post/index.js'
import {createShop} from './fixtures/counter-cafe/index.js'
import meta from './fixtures/counter-cafe/shop.json' with {type: 'json'}
import offers from './fixtures/counter-cafe/offers.json' with {type: 'json'}

const shops = [
  {id: 'tsukimi', name: '便利店', offers: []},
  {id: 'komorebi', name: '咖啡馆', offers},
  {id: 'amaniwa', name: '雨庭', offers: []}
]
const id = 'rain-post:mio', questId = 'coffee-run'

function fixture(t) {
  const db = createMemoryBackend()
  let now = 0, seq = 0
  function open(profile = 'a', includePost = true) {
    const tab = {place: 'tsukimi', events: []}
    const storage = createStorage({profile, backend: db})
    const runtime = createRuntime([
      tradingModule({shops, storage, now: () => now, isNearby: shop => tab.place === shop}),
      {id: 'town:phone', requires: ['economy'], setup(ctx) {
        tab.send = (command, data) => ctx.commands.execute('economy:' + command, data)
        tab.act = (action, fields) => tab.send('resident', {requestId: 'action-' + ++seq, id, action, ...fields})
        tab.account = ctx.services.get('economy:account', 1)
        tab.bag = ctx.services.get('economy:inventory', 1)
        tab.people = ctx.services.get('economy:residents', 1)
        tab.mio = async () => (await tab.people.list()).find(person => person.id === id)
        ctx.events.on('economy:residentChanged', event => tab.events.push(event))
      }},
      {id: 'town:street', requires: ['economy'], setup(ctx) {
        const checkout = createCheckout(ctx)
        tab.buy = (sku, quantity = 1) => checkout.buy('komorebi', [{sku, quantity}])
      }},
      ...(includePost ? [{id: 'rain-post', requires: ['economy'], setup: post}] : [])
    ])
    tab.close = runtime.dispose
    t.after(runtime.dispose)
    return tab
  }
  return {db, open, pass(hours) { now += hours * 60000 }}
}

test('跨店委托只取背包物品，两个标签页并发交付与重试只发一笔报酬', async t => {
  const {open} = fixture(t)
  const a = open(), b = open()
  assert.equal((await a.mio()).place.id, 'tsukimi')
  a.place = null
  await assert.rejects(a.act('accept', {questId}), /门前/)
  a.place = 'tsukimi'
  await a.act('accept', {questId})
  await assert.rejects(a.act('accept', {questId}), /已接取/)
  await a.buy('coffee')
  const [bag] = await a.bag.list()
  const move = {from: 'player', to: 'home:fridge', id: bag.slots[0].id, quantity: 1}
  await a.send('transfer', {...move, requestId: 'cool'})
  assert.equal((await b.mio()).quests[0].count, 0)
  await assert.rejects(b.act('deliver', {questId}), /背包/)
  await a.send('transfer', {...move, requestId: 'take', from: move.to, to: move.from})
  const settled = await Promise.allSettled([a.act('deliver', {questId}), b.act('deliver', {questId})])
  assert.equal(settled.filter(result => result.status === 'fulfilled').length, 1)
  const {value} = settled.find(result => result.status === 'fulfilled')
  assert.equal(value.delta, 600)
  assert.deepEqual(await a.act('deliver', {questId, requestId: value.requestId}), value)
  assert.equal([...a.events, ...b.events].filter(e => e.action === 'deliver').length, 1)
  const back = open()
  assert.deepEqual(await back.account.read(), {balance: 10150, items: {}})
  assert.equal((await back.account.statement()).transactions[0].title, '委托 · 雨夜的热咖啡')
  assert.equal((await back.mio()).affinity, 20)
  assert.equal((await back.mio()).quests[0].status, 'done')
  assert.equal((await open('b').mio()).quests[0].status, 'available')
  assert.deepEqual(await open('a', false).people.list(), [])
  assert.equal((await open().mio()).quests[0].status, 'done')
})

test('一页交付最后一杯咖啡后，同档案另一页已打开的背包自动清空', async t => {
  const {db, open} = fixture(t)
  const a = open()
  await a.act('accept', {questId})
  await a.buy('coffee')

  // Keep the bag open and exercise its real renderer on each refresh.
  globalThis.document = {createElement: () => ({
    children: [], append(...nodes) { this.children.push(...nodes) }, setAttribute() {}, addEventListener() {}
  })}
  t.after(() => { delete globalThis.document })
  const storage = createStorage({profile: 'a', backend: db})
  let notify, bag, visible
  storage.onChange = (_, listener) => { notify = listener; return () => {} }
  async function render() {
    const page = await bag.render({params: {}})
    visible = page.children.map(node => node.className)
  }
  const b = createRuntime([
    tradingModule({shops, storage, now: () => 0}),
    {id: 'town:phone', requires: ['economy'], setup(ctx) {
      setupPhone(ctx, {
        clock: {}, date: {}, refreshShop() {},
        register(_, id, app) { if (id === 'bag') bag = app },
        refresh(...pages) { if (pages.includes('bag')) return render() }
      })
    }}
  ])
  t.after(b.dispose)
  await render()
  assert.ok(visible.includes('item'))
  await a.act('deliver', {questId})
  notify()
  await setImmediate()
  assert.ok(!visible.includes('item'))
  assert.ok(visible.includes('empty'))
})

test('赠礼与问候按游戏日限次，交付写入失败可携原物品重试', async t => {
  const {db, open, pass} = fixture(t)
  const tab = open()
  await tab.act('accept', {questId})
  await tab.buy('coffee')
  await tab.buy('pudding', 2)
  const gift = (await tab.mio()).gifts.find(g => g.favorite)
  const before = await tab.account.read()
  const write = db.setItem
  db.setItem = () => { throw Error('quota') }
  const deliver = {questId, requestId: 'deliver'}
  await assert.rejects(tab.act('deliver', deliver), /quota/)
  db.setItem = write
  assert.deepEqual(await tab.account.read(), before)
  assert.equal((await tab.mio()).quests[0].status, 'active')
  assert.equal((await tab.act('deliver', deliver)).gain, 20)
  assert.equal((await tab.act('greet')).gain, 2)
  await assert.rejects(tab.act('greet'), /今天/)
  assert.equal((await tab.act('gift', {slotId: gift.id})).gain, 8)
  await assert.rejects(tab.act('gift', {slotId: gift.id}), /今天/)
  assert.equal((await tab.account.read()).items['komorebi:pudding'], 1)
  pass(3)
  assert.equal((await tab.act('gift', {slotId: gift.id})).day, 2)
  assert.equal((await tab.mio()).affinity, 38)
})

test('跨午夜赴约按真实档案时间和地点判定，取消、过期与已完成的邀约不能复用', async t => {
  const {open, pass} = fixture(t)
  const tab = open()
  const invite = () => tab.act('invite', {shopId: 'amaniwa'})
  await assert.rejects(invite(), /好感/)
  await tab.act('accept', {questId})
  await tab.buy('coffee')
  await tab.act('deliver', {questId})
  pass(2)
  const canceled = await invite()
  await tab.act('cancel', {inviteId: canceled.inviteId})
  const planned = await invite()
  const visit = {inviteId: planned.inviteId}
  assert.equal((await tab.mio()).appointment.status, 'waiting')
  await assert.rejects(tab.act('meet', visit), /约定/)
  await tab.send('rest', {requestId: 'next-hour'})
  const back = open()
  assert.equal((await back.mio()).place.id, 'amaniwa')
  await assert.rejects(back.act('meet', visit), /门前/)
  back.place = 'amaniwa'
  await assert.rejects(back.act('meet', {inviteId: canceled.inviteId}), /约定/)
  assert.equal((await back.act('meet', visit)).gain, 5)
  await assert.rejects(back.act('meet', visit), /约定/)
  await assert.rejects(invite(), /已有约定/)
  pass(24)
  const expired = await invite()
  pass(3)
  await tab.send('rest', {requestId: 'too-late'})
  assert.equal((await tab.mio()).appointment, null)
  await assert.rejects(tab.act('meet', {inviteId: expired.inviteId}), /约定/)
  pass(2)
  await tab.send('rest', {requestId: 'daytime'})
  assert.equal((await tab.mio()).place.id, 'komorebi')
})

test('委托归档显示到达好感上限时的实际增量，扩展调价不改变历史报酬', async t => {
  const {open} = fixture(t)
  const register = (tab, reward) => tab.people.register('gardener', {
    name: '阿岚', role: '园丁', dialogue: {hello: '你好。'},
    schedule: [{hour: 8, shopId: 'tsukimi'}],
    quests: [{id: questId, title: '下午茶', request: '一杯咖啡。', itemId: 'komorebi:coffee',
      shopId: 'komorebi', affinity: 100, reward}]
  })
  const tab = open()
  const id = register(tab, 550)
  await tab.act('greet', {id})
  await tab.act('accept', {id, questId})
  await tab.buy('coffee')
  assert.equal((await tab.act('deliver', {id, questId})).gain, 98)
  const back = open()
  register(back, 1000)
  const person = (await back.people.list()).find(p => p.id === id)
  assert.equal(person.affinity, 100)
  assert.equal(person.quests[0].affinity, 98)
  assert.equal(person.quests[0].reward, 550)
})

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

async function startResidents(t, street) {
  let rest, now = 0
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
  async function morning() {
    await rest()
    now += 8 * 60000
    await rest()
    await setImmediate()
  }
  return {morning, dispose: runtime.dispose}
}

test('咖啡馆门前优先操作准星命中的营业牌，未命中时仍可朝向小澪交谈', async t => {
  const scene = new Scene(), lines = [], talks = []
  const catalog = [{meta, factory: () => createShop}]
  const layout = createLayout(catalog), plot = layout.byLot.get(meta.lot)
  const pose = {...toWorld(plot, -.5, 4), y: .005}
  const residents = createStreetResidents(scene, layout, () => pose, who => talks.push(who), {matches: true})
  const runtime = await startResidents(t, residents)
  await runtime.morning()
  const home = {glowMap: new Texture(), reflection: {texture: new Texture()}, clock: {value: 0},
    store: {announce: line => lines.push(line)}}
  const street = createStreet(scene, home, catalog, meta.id, null, layout, residents)
  t.after(street.dispose)
  const camera = new PerspectiveCamera(66, 1, .035, 50)
  camera.position.set(pose.x, pose.y + 1.575, pose.z)
  street.frame(1, .016, camera, .9)
  function aim(x, y, z) {
    camera.lookAt(plot.x + x, SIDEWALK + y, z)
    camera.updateMatrixWorld()
  }
  aim(-1.94, .858, 1.955)
  street.action(street.pick(camera))
  assert.deepEqual(talks, [])
  assert.match(lines.at(-1), /欢迎来躲雨/)

  aim(-1.94, 1.45, 1.955)
  assert.equal(street.pick(camera, .01, 0), null)
  street.action(street.pick(camera))
  assert.deepEqual(talks, [id])

  // When Mio actually stands between the camera and the sign, she gets the hit.
  pose.x = camera.position.x = plot.x - 1.75
  street.frame(2, .016, camera, .9)
  aim(-1.94, .858, 1.955)
  street.action(street.pick(camera))
  assert.deepEqual(talks, [id, id])
})

test('本通前移后街坊、碰撞和交谈范围都相对于新门面',async t=>{
  const scene=new Scene(),layout=createLayout([{meta:{...meta,slot:'main-n1'}}],{terraced:true})
  const plot=layout.byLot.get(meta.lot)
  const pose={x:plot.x-1.75,y:SIDEWALK,z:2.65}
  const street=createStreetResidents(scene,layout,()=>pose,()=>{},{matches:true})
  const runtime=await startResidents(t,street)
  await runtime.morning()
  const spot=scene.getObjectByName(id).position
  assert.equal(spot.z,3.07+.35)
  assert.equal(street.isNearby('komorebi',-1.75),false)
  assert.equal(street.blocks(spot.x,spot.z),true)
  pose.z=4.05
  assert.equal(street.isNearby('komorebi',-1.75),true)
  assert.equal(street.blocks(spot.x,pose.z),false)
})

test('换班后跟随旋转铺位，室内、楼上、坐下和空中不可交谈，卸载释放模型', async t => {
  const scene = new Scene()
  const layout = createLayout([{meta: {id: 'komorebi', lot: 1, position: {x: -1, z: 2}, facing: 'east'}}])
  const shop = layout.byLot.get(1), talks = []
  let pose
  const street = createStreetResidents(scene, layout, () => pose, who => talks.push(who), {matches: true})
  const runtime = await startResidents(t, street)
  const model = scene.getObjectByName(id)
  assert.equal(model.position.x, -1.75)
  await runtime.morning()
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
