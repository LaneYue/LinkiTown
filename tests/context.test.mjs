import test from 'node:test'
import assert from 'node:assert/strict'
import {createRuntime} from '../src/core/runtime.js'

function example() {
  const world = {}
  const runtime = createRuntime([
    {id: 'garden', setup(ctx) {
      world.garden = ctx
      ctx.components.define('growth', {progress: 0, stages: []})
      ctx.services.provide('plants', 1, {count: () => ctx.entities.query('garden:growth').length})
    }},
    {id: 'cafe', requires: ['garden'], setup(ctx) {
      world.cafe = ctx
      ctx.entities.create('mint', {'garden:growth': {progress: 3}})
    }},
    {id: 'other', setup(ctx) { world.other = ctx }}
  ])
  return {...world, runtime}
}

test('复用组件，查询只返回快照，数据归属与依赖约束独立', () => {
  const {garden, cafe, other, runtime} = example()
  const api = cafe.services.get('garden:plants', 1)
  assert.throws(() => other.services.get('garden:plants', 1), /未声明依赖/)
  assert.throws(() => cafe.services.get('garden:plants', 2), /不可用/)
  assert.throws(() => other.entities.create('x', {'garden:growth': {}}), /未声明依赖/)
  assert.throws(() => other.entities.patch('cafe:mint', 'garden:growth', {}), /无权/)
  assert.throws(() => garden.entities.destroy('cafe:mint'), /无权/)
  assert.throws(() => cafe.entities.create('mint', {}), /已存在/)
  assert.equal(api.count(), 1)
  garden.entities.query()[0].components['garden:growth'].stages.push('changed')
  garden.entities.patch('cafe:mint', 'garden:growth', {progress: 4})
  assert.deepEqual(cafe.entities.query('garden:growth')[0].components['garden:growth'], {progress: 4, stages: []})
  cafe.entities.destroy('cafe:mint')
  assert.equal(api.count(), 0)
  runtime.dispose()
  assert.throws(api.count, /已卸载/)
})

test('命令唯一，调用来源由运行时传入，订阅者互不影响', async t => {
  const errors = t.mock.method(console, 'error', () => {})
  const {garden, cafe, other, runtime} = example()
  const log = []
  const key = garden.commands.handle('water', (payload, {source}) => {
    payload.value++
    garden.events.emit('watered', payload)
    return source
  })
  assert.throws(() => garden.commands.handle('water', () => {}), /重复/)
  other.events.on('garden:watered', event => { event.value = 0; throw Error('failed') })
  const off = cafe.events.on('garden:watered', event => log.push(event.value))
  const data = {value: 1}
  assert.equal(await cafe.commands.execute(key, data), 'cafe')
  off()
  await cafe.commands.execute(key, data)
  assert.equal(errors.mock.callCount(), 2)
  assert.deepEqual(log, [2])
  assert.equal(data.value, 1)
  runtime.dispose()
  await assert.rejects(cafe.commands.execute(key), /已卸载/)
})

test('故障模块的命令、组件实例和订阅均会注销', async t => {
  t.mock.method(console, 'error', () => {})
  let reader, calls = 0
  const runtime = createRuntime([
    {id: 'bad', setup(ctx) {
      ctx.entities.create('temp', {})
      ctx.commands.handle('stop', () => {})
      ctx.events.on('reader:change', () => calls++)
      return {update() { throw Error('failed') }}
    }},
    {id: 'reader', setup(ctx) { reader = ctx }}
  ])
  runtime.update({})
  reader.events.emit('change')
  assert.equal(calls, 0)
  assert.deepEqual(reader.entities.query(), [])
  await assert.rejects(reader.commands.execute('bad:stop'), /未知命令/)
  runtime.dispose()
})
