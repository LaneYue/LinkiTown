import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
import * as T from 'three'
import {createRuntime} from '../src/core/runtime.js'
import {createCheckout, tradingModule} from '../src/modules/trading.js'
import {mountShop, SIDEWALK} from '../src/city/shop.js'
import {readOffers} from '../scripts/catalog.mjs'
import {createShop} from '../shops/komorebi/index.js'
import {setup as setupPoints} from '../templates/pack/index.js'
import meta from '../shops/komorebi/shop.json' with {type: 'json'}

const menu = await readOffers(fileURLToPath(new URL('../shops/komorebi', import.meta.url)))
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
