import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
import * as T from 'three'
import {createRuntime} from '../src/core/runtime.js'
import {createCheckout, tradingModule} from '../src/modules/trading.js'
import {createEconomy} from '../src/modules/economy.js'
import {createMemoryBackend, createStorage} from '../src/runtime/storage/index.js'
import {setupPhone} from '../src/ui/phone.js'
import {mountShop, SIDEWALK} from '../src/city/shop.js'
import {readOffers} from '../scripts/catalog.mjs'
import {createShop} from './fixtures/counter-cafe/index.js'
import {setup as setupPoints} from '../templates/pack/index.js'
import meta from './fixtures/counter-cafe/shop.json' with {type: 'json'}

const menu = await readOffers(fileURLToPath(new URL('./fixtures/counter-cafe', import.meta.url)))
const shops = [
  {id: 'komorebi', offers: menu},
  {id: 'tsukimi', offers: [{id: 'drink-101', name: '月見珈琲', price: 150}]}
]

test('积分模板通过公开事件和版本服务工作，整笔订单重试不重复奖励', async t => {
  t.mock.method(console, 'info', () => {})
  let street, points
  const runtime = createRuntime([
    tradingModule({shops}),
    {id: 'points', requires: ['economy'], setup: setupPoints},
    {id: 'town:street', requires: ['points'], setup(ctx) {
      street = ctx
      points = ctx.services.get('points:points', 1)
    }}
  ])
  t.after(runtime.dispose)
  const order = {requestId: 'one', shopId: 'komorebi', lines: [{sku: 'coffee', quantity: 1}]}
  await street.commands.execute('economy:purchase', order)
  await street.commands.execute('economy:purchase', order)
  assert.equal(points.read(), 4)
})

test('咖啡馆价牌与便利店共用账户，独立扩展能订阅，重复订单只通知一次', async t => {
  let street, checkout, observer
  const receipts = [], captions = []
  const runtime = createRuntime([
    tradingModule({shops, balance: 1000}),
    {id: 'town:street', requires: ['economy'], setup(ctx) {
      street = ctx
      checkout = createCheckout(ctx)
    }},
    {id: 'points', setup(ctx) {
      observer = ctx
      ctx.events.on('economy:purchased', receipt => receipts.push(receipt))
    }}
  ])
  t.after(runtime.dispose)
  const shop = mountShop(meta, createShop, text => captions.push(text), {}, checkout)
  t.after(shop.dispose)
  const camera = new T.PerspectiveCamera(66, 1, .035, 50)
  camera.position.set(0, 1.58 + SIDEWALK, -.8)
  camera.lookAt(-.58, 1.022 + SIDEWALK, -2.548)
  camera.updateMatrixWorld()
  const coffee = shop.pick(camera)
  coffee.use()
  coffee.use()
  await setImmediate()
  assert.match(captions[0], /咖啡/)
  assert.equal(receipts.length, 1)
  const order = {requestId: 'test', shopId: 'tsukimi', lines: [{sku: 'drink-101', quantity: 2}]}
  await assert.rejects(observer.commands.execute('economy:purchase', order), /城镇交互/)
  await street.commands.execute('economy:purchase', order)
  await street.commands.execute('economy:purchase', order)
  assert.deepEqual(await checkout.read(), {balance: 250, items: {'komorebi:coffee': 1, 'tsukimi:drink-101': 2}})
  coffee.use()
  await setImmediate()
  assert.match(captions.at(-1), /余额不足/)
  assert.deepEqual(receipts.map(sale => sale.total), [450, 300])
})

test('账本同步复用价牌纹理，只在标价或营业状态变化时重绘', t => {
  const labels = []
  const pen = {clearRect() {}, fillRect() {}, fillText(text) { labels.push(text) }}
  globalThis.document = {createElement: () => ({getContext: () => pen})}
  t.after(() => { delete globalThis.document })
  let card, refresh, quote
  const shop = mountShop(meta, ctx => {
    card = ctx.priceTag({id: 'coffee', name: '咖啡', price: 450}, 0, 1.58, -1, .8, .2)
    ctx.sell(card, 'coffee', () => {})
  }, () => {}, {}, {
    watch(id, sku, render) { refresh = render; return () => {} },
    async buy(id, [line]) { quote = line.quotedPrice }
  })
  t.after(shop.dispose)
  const {map} = card.material
  const version = map.version
  refresh({price: 450, stock: 2, open: true})
  refresh({price: 500, stock: 1, open: true})
  refresh({price: 500, stock: 0, open: true})
  refresh({price: 500, stock: 0, open: false})
  refresh({price: 510, stock: 1, open: true})
  assert.deepEqual(labels, ['咖啡  ¥450', '咖啡  ¥500', '咖啡  售完', '咖啡  休息中', '咖啡  ¥510'])
  assert.equal(card.material.map, map)
  assert.equal(map.version, version + 4)
  const camera = new T.PerspectiveCamera()
  camera.position.y = SIDEWALK + 1.58
  camera.updateMatrixWorld()
  shop.pick(camera).use()
  assert.equal(quote, 510)
})

test('异步成交回调失败会记录异常，已购商品和余额仍只结算一次', async t => {
  const errors = t.mock.method(console, 'error', () => {})
  let checkout
  const runtime = createRuntime([
    tradingModule({shops, balance: 1000}),
    {id: 'town:street', requires: ['economy'], setup(ctx) { checkout = createCheckout(ctx) }}
  ])
  t.after(runtime.dispose)
  const failure = Error('制作咖啡失败')
  const feedback = Promise.withResolvers()
  const shop = mountShop(meta, ctx => {
    const card = ctx.sign('咖啡', 0, 1.58, -1, .8, .2)
    ctx.sell(card, 'coffee', async () => {
      await feedback.promise
      throw failure
    })
  }, () => {}, {}, checkout)
  t.after(shop.dispose)
  const camera = new T.PerspectiveCamera()
  camera.position.y = SIDEWALK + 1.58
  camera.updateMatrixWorld()
  const coffee = shop.pick(camera)
  coffee.use()
  await setImmediate()
  coffee.use()
  feedback.resolve()
  await setImmediate()
  assert.deepEqual(await checkout.read(), {balance: 550, items: {'komorebi:coffee': 1}})
  assert.deepEqual(errors.mock.calls.map(call => call.arguments), [['komorebi', '成交回调失败', failure]])
})

test('卸载前已经提交的订单可以完成，旧店不再播放反馈', async () => {
  const captions = []
  const shop = mountShop(meta, createShop, text => captions.push(text), {}, {buy: async () => ({total: 450})})
  const camera = new T.PerspectiveCamera(66, 1, .035, 50)
  camera.position.set(0, 1.58 + SIDEWALK, -.8)
  camera.lookAt(-.58, 1.022 + SIDEWALK, -2.548)
  camera.updateMatrixWorld()
  shop.pick(camera).use()
  shop.dispose()
  await setImmediate()
  assert.deepEqual(captions, [])
})

test('跨店结账后重开档案保留同一账户，其他档案不继承余额或商品',async t=>{
  const {createProfile}=await import('../src/runtime/storage/profile.js')
  const db=createMemoryBackend()
  function open(id){
    let checkout
    const runtime=createRuntime([
      tradingModule({shops,storage:createProfile(id,db).storage,balance:1000}),
      {id:'town:street',requires:['economy'],setup(ctx){checkout=createCheckout(ctx)}}
    ])
    t.after(runtime.dispose)
    return checkout
  }
  await open('a').buy('komorebi',[{sku:'coffee',quantity:1}])
  await open('a').buy('tsukimi',[{sku:'drink-101',quantity:1}])
  assert.deepEqual(await open('b').read(),{balance:1000,items:{}})
  assert.deepEqual(await open('a').read(),{balance:400,items:{'komorebi:coffee':1,'tsukimi:drink-101':1}})
})

test('同档案另一页结算后通知手机重读经营报表，不重复写账或重放成交', async t => {
  const events = new EventTarget()
  const globals = {
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    document: {createElement: () => ({append() {}})}
  }
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, {value, configurable: true})
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous)
      else delete globalThis[name]
    })
  }
  const shopId = 'komorebi', backend = createMemoryBackend(), now = () => 0
  const stores = [{id: shopId, name: '咖啡馆', offers: menu, business: {price: 3600, ownerBps: 2000}}]
  const write = t.mock.method(backend, 'setItem')
  const other = createEconomy({
    shops: stores, accounts: [{id: 'player', balance: 10000}], now,
    storage: createStorage({profile: 'a', backend})
  })
  await other.property.change('player', {requestId: 'buy', action: 'buy', shopId})
  const reports = [], sales = []
  const runtime = createRuntime([
    tradingModule({shops: stores, storage: createStorage({profile: 'a', backend}), running: true, now}),
    {id: 'town:phone', requires: ['economy'], setup(ctx) {
      const business = ctx.services.get('economy:business', 1)
      ctx.events.on('economy:purchased', sale => sales.push(sale))
      setupPhone(ctx, {clock: {}, date: {}, register() {}, refresh() {}, refreshShop() {
        reports.push(business.report(shopId))
      }})
    }}
  ])
  t.after(runtime.dispose)
  await setImmediate()
  await other.rest('player', {requestId: 'rest'})
  const key = write.mock.calls.at(-1).arguments[0]
  const writes = write.mock.callCount()
  function notify(name) {
    events.dispatchEvent(Object.assign(new Event('storage'), {key: name, storageArea: backend}))
  }
  notify(key.replace('"a"', '"b"'))
  notify(key.replace('town:economy', 'other'))
  await setImmediate()
  assert.equal(reports.length, 0)
  notify(key)
  await setImmediate()
  assert.equal(reports.length, 1)
  const report = await reports[0]
  assert.equal(report.turnover, 450)
  assert.equal(report.pending, 90)
  assert.equal(report.products[0].stock, 3)
  assert.deepEqual(sales, [])
  assert.equal(write.mock.callCount(), writes)
  runtime.dispose()
  notify(key)
  await setImmediate()
  assert.equal(reports.length, 1)
})
