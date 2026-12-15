import test from 'node:test'
import assert from 'node:assert/strict'
import {createEconomy} from '../src/modules/economy.js'
import {createStorage, createMemoryBackend} from '../src/runtime/storage/index.js'
import business from '../shops/komorebi/business.json' with {type: 'json'}
import offers from '../shops/komorebi/offers.json' with {type: 'json'}

function setup() {
  const backend = createMemoryBackend()
  return () => createEconomy({
    storage: createStorage({backend}),
    accounts: [{id: 'a', balance: 10000}, {id: 'b', balance: 10000}],
    containers: [{id: 'home:room', ownerId: 'a', accepts: ['furniture']}],
    shops: [{id: 'cafe', name: '喫茶', business, offers}, {id: 'public', offers: []}]
  })
}

test('购买店铺不受作者或铺位影响，售出后撤销管理权限，重复提交不会重复付款', async () => {
  const open = setup()
  const change = (actor, action, requestId, shopId = 'cafe') =>
    open().property.change(actor, {action, requestId, shopId, managerId: 'b'})
  await assert.rejects(change('a', 'buy', 'no', 'public'), /未开放/)
  await change('a', 'buy', 'one')
  assert.equal((await change('a', 'buy', 'one')).repeated, true)
  await assert.rejects(change('b', 'buy', 'two'), /已有主人/)
  await change('a', 'grant', 'grant')
  await assert.rejects(change('b', 'sell', 'bad'), /只有店主/)
  await change('a', 'sell', 'sale')
  await change('b', 'buy', 'two')
  const data = await open().snapshot()
  assert.equal(data.shops.cafe.ownerId, 'b')
  assert.deepEqual(data.shops.cafe.managers, [])
  assert.equal(data.wallets.a, 10000 - business.price + business.resale)
})

test('添置家具和收入账本一起落盘，收回背包和重新摆放仍为同一件', async () => {
  const open = setup()
  await open().property.furnish('a', {requestId: 'desk', itemId: 'home:table'})
  const {home} = await open().property.list('a')
  const id = home.furniture[0].id
  await open().transfer('a', {requestId: 'take', id, from: home.id, to: 'a', quantity: 1})
  await open().transfer('a', {requestId: 'put', id, from: 'a', to: home.id, quantity: 1})
  assert.equal((await open().property.list('a')).home.furniture[0].id, id)
  assert.equal((await open().statement('a')).transactions.length, 1)
  await assert.rejects(open().property.furnish('b', {requestId: 'steal', itemId: 'home:lamp'}), /无法添置/)
})

test('接手后按实际售价分账，店主自购不分红，关店、库存与过期价格在扣款前校验', async () => {
  const open = setup(), ledger = open()
  const shopId = 'cafe', sku = 'coffee'
  await ledger.property.change('a', {requestId: 'buy', shopId, action: 'buy'})
  const operate = (action, value, requestId = action) =>
    open().business.operate('a', {shopId, action, value, requestId, sku})
  const order = {shopId, requestId: 'coffee', lines: [{sku, quantity: 1, quotedPrice: 450}]}
  await operate('price', 500)
  await assert.rejects(ledger.purchase('b', order), /售价已更新/)
  order.lines[0].quotedPrice = 500
  assert.equal((await ledger.purchase('b', order)).receipt.share, 100)
  await operate('close')
  await assert.rejects(ledger.purchase('a', {...order, requestId: 'self'}), /休息/)
  await operate('open')
  assert.equal((await ledger.purchase('a', {...order, requestId: 'self'})).receipt.share, 0)
  await assert.rejects(ledger.purchase('a', {requestId: 'big', shopId, lines: [{sku, quantity: 3}]}), /库存不足/)
  assert.deepEqual(await open().business.quote(shopId, sku), {name: '手淹れ', price: 500, stock: 2, open: true})
  const {receipt} = await operate('guest')
  assert.equal(receipt.share, 100)
  const report = await ledger.business.report('a', shopId)
  assert.equal(report.grossProfit, 1500 - 3 * 180)
  assert.equal(report.pending, 200)
  assert.equal((await operate('collect')).receipt.delta, 200)
  assert.equal((await operate('collect')).repeated, true)
  await assert.rejects(operate('collect', null, 'again'), /暂无/)
  assert.equal((await ledger.account('a')).balance, 6100)
})

test('受托管理者可调价，不能领款，补货先使用店铺留存，回售时结清分成', async () => {
  const ledger = setup()()
  const shopId = 'cafe'
  const change = action => ledger.property.change('a', {shopId, action, requestId: action, managerId: 'b'})
  await change('buy')
  const manage = (action, value) => ledger.business.operate('b', {shopId, action, requestId: action, value, sku: 'coffee'})
  await assert.rejects(manage('price', 500), /权限/)
  await change('grant')
  await manage('price', 500)
  await manage('guest')
  await assert.rejects(manage('collect'), /店主/)
  assert.equal((await manage('restock', 3)).receipt.due, 140)
  assert.equal((await change('sell')).receipt.income, 100)
  assert.equal((await ledger.account('a')).balance, 10000 - business.price + business.resale + 100)
  assert.equal((await ledger.business.quote(shopId, 'coffee')).price, 450)
  await assert.rejects(ledger.business.report('b', shopId), /权限/)
})
