import test from 'node:test'
import assert from 'node:assert/strict'
import {createEconomy} from '../src/modules/economy.js'
import {createMemoryBackend, createStorage} from '../src/runtime/storage/index.js'

const accounts = [{id: 'player', balance: 1000}]
const drink = {id: 'tea', name: '焙茶', price: 100, effects: {stamina: 15}}

test('升级 v1 账本保留原订单和未知物品，按编号使用且只扣一次', async () => {
  const storage = createStorage({backend: createMemoryBackend()})
  const legacy = {
    wallets: {player: 720}, shops: {}, orders: {old: {receipt: {total: 280}}},
    containers: {player: {ownerId: 'player', items: {'cafe:tea': 2, 'old:photo': 1}}}
  }
  await storage.transact('town:economy', 1, () => ({data: legacy, result: true}))
  const open = () => createEconomy({storage, accounts, shops: [{id: 'cafe', offers: [drink]}]})
  const ledger = open()
  const [tea, photo] = (await ledger.snapshot()).containers.player.slots
  await assert.rejects(ledger.use('player', {id: photo.id, requestId: 'missing'}), /无法使用/)
  const use = {id: tea.id, requestId: 'drink'}
  await ledger.use('player', use)
  assert.ok((await open().use('player', use)).repeated)
  const data = await open().snapshot()
  assert.equal(data.players.player.values.stamina, 75)
  assert.deepEqual(data.orders.old, legacy.orders.old)
  assert.deepEqual(await open().account('player'), {balance: 720, items: {'cafe:tea': 1, 'old:photo': 1}})
})

test('独立物品保留不同耐久度，使用回调失败时整笔撤销', async () => {
  const camera = {id: 'camera', price: 50, stackSize: 1, properties: {battery: 2},
    onUse: slot => ({consume: false, properties: {battery: slot.properties.battery - 1}})}
  const ledger = createEconomy({accounts, shops: [{id: 'cafe', offers: [camera, {...drink, effects: {missing: 2}}]}]})
  await ledger.purchase('player', {shopId: 'cafe', requestId: 'p', lines: [
    {sku: 'camera', quantity: 2}, {sku: 'tea', quantity: 1}
  ]})
  const [a, b, tea] = (await ledger.snapshot()).containers.player.slots
  assert.notEqual(a.id, b.id)
  await ledger.use('player', {id: a.id, requestId: 'take-photo'})
  const data = await ledger.snapshot()
  assert.deepEqual(data.containers.player.slots.slice(0, 2).map(s => s.properties.battery), [1, 2])
  await assert.rejects(ledger.use('player', {id: tea.id, requestId: 'try'}), /属性/)
  assert.deepEqual(await ledger.snapshot(), data)
})
