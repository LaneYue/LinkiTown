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
