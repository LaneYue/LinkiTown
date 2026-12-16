import test from 'node:test'
import assert from 'node:assert/strict'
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

test('不同扩展可复用短名，默认错开站位，无法改写已有定义', async t => {
  const spec = {
    name: '阿岚', role: '园丁', dialogue: {hello: '你好。'},
    schedule: [{hour: 12, shopId: 'amaniwa'}]
  }
  let service
  const runtime = createRuntime([
    tradingModule({shops, isNearby: () => true}),
    {id: 'rain-post', requires: ['economy'], setup: post},
    {id: 'garden', requires: ['economy'], setup(ctx) {
      service = ctx.services.get('economy:residents', 1)
      assert.equal(service.register('mio', spec), 'garden:mio')
    }}
  ])
  t.after(runtime.dispose)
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
