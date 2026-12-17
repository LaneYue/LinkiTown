import test from 'node:test'
import assert from 'node:assert/strict'
import {createEconomy} from '../src/modules/economy.js'
import {createMemoryBackend, createStorage} from '../src/runtime/storage/index.js'
import {createScope} from '../src/core/runtime.js'
import business from './fixtures/counter-cafe/business.json' with {type: 'json'}
import offers from './fixtures/counter-cafe/offers.json' with {type: 'json'}

function fixture() {
  const backend = createMemoryBackend(), events = []
  let wall = new Date(2026, 11, 31, 9).getTime()
  function open(profile = 'a') {
    return createEconomy({
      storage: createStorage({backend, profile}), now: () => wall,
      accounts: [{id: 'player', balance: 10000}],
      shops: [{id: 'cafe', name: '咖啡店', offers, business}],
      emit: (event, data) => events.push([event, data])
    })
  }
  return {open, events, backend, pass: minutes => { wall += minutes * 1000 }}
}

const purchase = {requestId: 'deed', action: 'buy', shopId: 'cafe'}

test('整点客流、跨日结算和同档案并发同步只记一次，关闭的店铺没有客流', async () => {
  const {open, pass} = fixture()
  const ledger = open()
  await ledger.property.change('player', purchase)
  pass(180)
  await Promise.all([ledger.syncTime(), open().syncTime()])
  const report = await open().business.report('player', 'cafe')
  assert.equal(report.sales, 3)
  assert.equal(report.pending, 244)
  assert.deepEqual(report.lastDay, {day: 1, turnover: 770, cost: 300, share: 154})
  const time = ledger.time.bind(createScope('observer')).now()
  assert.equal(time.date, '2027-01-01')
  assert.equal(time.text, '00:00')
  await ledger.business.operate('player', {shopId: 'cafe', action: 'close', requestId: 'close'})
  pass(180)
  await ledger.syncTime()
  assert.equal((await ledger.business.report('player', 'cafe')).sales, 3)
  assert.equal((await open('b').property.list('player')).businesses[0].owned, false)
})

test('挂起补算最多一天，受托店员能用留存补货，重开或系统时间回拨不会再次结算', async () => {
  const {open, pass} = fixture()
  const ledger = open()
  await ledger.property.change('player', purchase)
  await ledger.property.change('player', {...purchase, requestId: 'grant', action: 'grant'})
  pass(8000)
  await open().syncTime()
  const report = await ledger.business.report('player', 'cafe')
  assert.equal(report.sales, 24)
  assert.ok(report.purchases > 0)
  pass(-1)
  await ledger.syncTime()
  assert.deepEqual(await ledger.business.report('player', 'cafe'), report)
})

test('定时回调支持注销与跨日，写入失败不推进时间，重试同一休息操作不会多走一小时', async () => {
  const {open, pass, backend, events} = fixture()
  const ledger = open(), calls = []
  const scope = createScope('alarm')
  const time = ledger.time.bind({...scope, checkLive() {}})
  await ledger.syncTime()
  const cancel = time.schedule('21:01', t => calls.push(t.text))
  time.schedule('00:00', t => calls.push(t.text))
  pass(1)
  ledger.time.tick(ledger.syncTime)
  assert.deepEqual(calls, ['21:01'])
  cancel()
  const write = backend.setItem
  backend.setItem = () => { throw Error('quota') }
  const rest = {requestId: 'rest'}
  await assert.rejects(ledger.rest('player', rest), /quota/)
  assert.equal(time.now().text, '21:01')
  backend.setItem = write
  await ledger.rest('player', rest)
  await ledger.rest('player', rest)
  assert.equal(time.now().text, '22:01')
  assert.equal((await ledger.snapshot()).players.player.values.stamina, 70)
  pass(119)
  await ledger.syncTime()
  assert.deepEqual(calls, ['21:01', '00:00'])
  assert.equal(events.filter(([name]) => name === 'newDay').length, 1)
  scope.dispose()
  pass(1440)
  await ledger.syncTime()
  assert.equal(calls.length, 2)
})
