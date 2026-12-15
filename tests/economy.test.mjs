import test from 'node:test'
import assert from 'node:assert/strict'
import {createEconomy} from '../src/modules/economy.js'

function market(storage) {
  return createEconomy({
    storage,
    accounts: [{id: 'buyer', balance: 1000}, {id: 'owner', balance: 0}],
    containers: [{id: 'fridge', ownerId: 'buyer'}],
    shops: [{
      id: 'cafe', ownerId: 'owner', ownerBps: 2000,
      offers: [{id: 'coffee', name: '手冲', price: 450, stock: 1}, {id: 'cake', price: 300}]
    }]
  })
}
const request = {requestId: 'order-1', shopId: 'cafe', lines: [{sku: 'coffee', quantity: 1}]}

test('订单使用目录价格，抽成与留存之和等于实付，重复提交只结算一次', async () => {
  const ledger = market()
  const first = await ledger.purchase('buyer', {...request, price: 1})
  assert.equal(first.receipt.total, 450)
  assert.equal(first.repeated, false)
  first.receipt.items[0].price = 1
  const retry = await ledger.purchase('buyer', request)
  assert.equal(retry.repeated, true)
  assert.equal(retry.receipt.items[0].price, 450)
  await assert.rejects(ledger.purchase('owner', request), /订单号/)
  const {wallets, shops, containers} = await ledger.snapshot()
  assert.deepEqual(wallets, {buyer: 550, owner: 90})
  assert.equal(shops.cafe.balance, 360)
  assert.equal(shops.cafe.turnover, 450)
  assert.equal(shops.cafe.stock['cafe:coffee'], 0)
  assert.deepEqual(containers.buyer.items, {'cafe:coffee': 1})
  assert.deepEqual(await ledger.statement('buyer'), {
    balance: 550, transactions: [{title: '手冲 ×1', delta: -450, balance: 550}]
  })
})

test('竞争最后一件库存只成功一次，整单失败回滚所有变更', async () => {
  const ledger = market()
  const before = await ledger.snapshot()
  for (const line of [
    {sku: 'coffee', quantity: 1}, {sku: 'cake', quantity: 2}, {sku: 'missing', quantity: 1},
    {sku: 'coffee', quantity: 0}, {sku: 'coffee', quantity: -1}, {sku: 'cake', quantity: .1}
  ]) {
    await assert.rejects(ledger.purchase('buyer', {...request, lines: [...request.lines, line]}))
    assert.deepEqual(await ledger.snapshot(), before)
  }
  const results = await Promise.allSettled([
    ledger.purchase('buyer', request),
    ledger.purchase('buyer', {...request, requestId: 'order-2'})
  ])
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1)
  assert.match(results.find(result => result.status === 'rejected').reason.message, /库存不足/)
})

test('物品只能在本人的容器间移动，重试不会复制物品', async () => {
  const ledger = market()
  const move = {requestId: 't1', from: 'buyer', to: 'fridge', itemId: 'cafe:coffee', quantity: 1}
  await ledger.purchase('buyer', request)
  await assert.rejects(ledger.transfer('owner', move), /无法/)
  await assert.rejects(ledger.transfer('buyer', {...move, to: 'owner'}), /无法/)
  await ledger.transfer('buyer', move)
  assert.equal((await ledger.transfer('buyer', move)).repeated, true)
  const {containers} = await ledger.snapshot()
  assert.deepEqual(containers.buyer.items, {})
  assert.deepEqual(containers.fridge.items, {'cafe:coffee': 1})
})

test('外部事务失败时可原订单重试，重新创建模块后仍能读取原始凭证', async () => {
  let saved, fail = true
  const storage = {
    async transact(key, version, change) {
      assert.equal(key, 'town:economy')
      assert.equal(version, 2)
      const {data, result} = change(structuredClone(saved))
      if (fail) throw Error('写入失败')
      saved = JSON.parse(JSON.stringify(data))
      return result
    }
  }
  await assert.rejects(market(storage).purchase('buyer', request), /写入失败/)
  fail = false
  const {receipt} = await market(storage).purchase('buyer', request)
  const retry = await market(storage).purchase('buyer', request)
  assert.deepEqual(retry, {receipt, repeated: true})
  const expanded = createEconomy({
    storage, accounts: [{id: 'buyer', balance: 1000}],
    shops: [{id: 'new', offers: [{id: 'milk', price: 100}]}]
  })
  await expanded.purchase('buyer', {requestId: 'new-1', shopId: 'new', lines: [{sku: 'milk', quantity: 1}]})
  assert.deepEqual(await expanded.account('buyer'), {balance: 450, items: {'cafe:coffee': 1, 'new:milk': 1}})
  assert.equal((await market(storage).snapshot()).shops.cafe.stock['cafe:coffee'], 0)
})
