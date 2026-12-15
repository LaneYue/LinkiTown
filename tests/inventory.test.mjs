import test from 'node:test'
import assert from 'node:assert/strict'
import {createEconomy} from '../src/modules/economy.js'
import {createMemoryBackend, createStorage} from '../src/runtime/storage/index.js'

function fixture() {
  const backend = createMemoryBackend()
  return () => createEconomy({
    storage: createStorage({backend}),
    accounts: [{id: 'me', balance: 5000}],
    containers: [
      {id: 'fridge', name: '冰箱', ownerId: 'me', capacity: 1, accepts: ['food']},
      {id: 'shelf', name: '储物柜', ownerId: 'me'}
    ],
    shops: [{id: 'shop', offers: [
      {id: 'bread', price: 5, category: 'food', stackSize: 5},
      {id: 'watch', price: 10, properties: {battery: 10}}
    ]}]
  })
}

test('跨容器分批移动，满仓、拒收、并发拆分和重开档案保持数量一致', async () => {
  const open = fixture()
  const ledger = open()
  await ledger.purchase('me', {requestId: 'buy', shopId: 'shop', lines: [
    {sku: 'bread', quantity: 7}, {sku: 'watch', quantity: 1}
  ]})
  const [{slots: [first, extra, watch]}] = await ledger.inventory.list('me')
  assert.equal(first.quantity, 5)
  const move = {id: first.id, from: 'me', to: 'fridge', quantity: 4, requestId: 'move'}
  await ledger.transfer('me', move)
  await assert.rejects(ledger.transfer('me', {...move, id: extra.id, quantity: 2, requestId: 'full'}), /空间不足/)
  await assert.rejects(ledger.transfer('me', {...move, id: watch.id, quantity: 1, requestId: 'watch'}), /无法存放/)
  await ledger.transfer('me', {...move, id: watch.id, to: 'shelf', quantity: 1, requestId: 'watch'})
  const split = {container: 'me', id: extra.id, quantity: 1, requestId: 'split'}
  const results = await Promise.all([ledger.inventory.split('me', split), open().inventory.split('me', split)])
  assert.deepEqual(results.map(r => r.repeated), [false, true])
  const merge = {container: 'me', id: results[0].receipt.newId, target: first.id, requestId: 'merge'}
  await open().inventory.merge('me', merge)
  const [bag, fridge, shelf] = await open().inventory.list('me')
  assert.deepEqual(bag.slots.map(slot => slot.quantity), [2, 1])
  assert.equal(fridge.slots[0].quantity, 4)
  assert.deepEqual(shelf.slots, [watch])
})

test('购买超出容量的单件物品时不会扣款', async () => {
  const ledger = fixture()()
  const order = {requestId: 'big', shopId: 'shop', lines: [{sku: 'watch', quantity: 25}]}
  await assert.rejects(ledger.purchase('me', order), /空间不足/)
  assert.deepEqual(await ledger.account('me'), {balance: 5000, items: {}})
})
