import test from 'node:test'
import assert from 'node:assert/strict'
import {createRuntime} from '../src/core/runtime.js'

test('启动前检查整张依赖图', () => {
  let calls = 0
  const setup = () => { calls++ }
  const a = {id: 'a', setup}
  const b = {id: 'b', requires: ['c'], setup}
  assert.throws(() => createRuntime([a, a]), /重复.*a/)
  assert.throws(() => createRuntime([a, b]), /缺少依赖 c/)
  assert.throws(() => createRuntime([a, b, {id: 'c', requires: ['b'], setup}]), /循环依赖/)
  assert.equal(calls, 0)
})

test('依赖先启动，逆序卸载，重复停机后不再更新', () => {
  const log = []
  function setup({id, onDispose}) {
    log.push(id)
    onDispose(() => log.push('release ' + id))
    return {update: ({time}) => log.push(id + time), dispose: () => log.push('stop ' + id)}
  }
  const runtime = createRuntime([{id: 'b', requires: ['a'], setup}, {id: 'a', setup}])
  runtime.update({time: 1})
  runtime.dispose()
  runtime.dispose()
  runtime.update({time: 2})
  assert.deepEqual(log, ['a', 'b', 'a1', 'b1', 'stop b', 'release b', 'stop a', 'release a'])
})

test('启动一半失败也释放已分配资源', () => {
  const log = []
  assert.throws(() => createRuntime([
    {id: 'a', setup: () => ({dispose: () => log.push('a')})},
    {id: 'b', setup({onDispose}) {
      onDispose(() => log.push('b'))
      throw Error('boom')
    }}
  ]), /启动模块失败 b/)
  assert.deepEqual(log, ['b', 'a'])
})

test('更新故障只停止故障模块及其依赖方，清理异常不影响其他模块', t => {
  const errors = t.mock.method(console, 'error', () => {})
  const log = []
  const runtime = createRuntime([
    {id: 'a', setup: () => ({update() { throw Error('boom') }, dispose: () => log.push('a')})},
    {id: 'b', requires: ['a'], setup: () => ({dispose() { throw Error('cleanup') }})},
    {id: 'c', requires: ['b'], setup: () => ({dispose: () => log.push('c')})},
    {id: 'd', setup: () => ({update: () => log.push('d')})}
  ])
  runtime.update({})
  runtime.update({})
  assert.deepEqual(log, ['c', 'a', 'd', 'd'])
  assert.equal(errors.mock.callCount(), 2)
  runtime.dispose()
})

test('可选扩展启动失败时清理它并跳过依赖方，街道仍更新', t => {
  const errors = t.mock.method(console, 'error', () => {})
  const log = []
  const runtime = createRuntime([
    {id: 'street', setup: () => ({update: () => log.push('street')})},
    {id: 'bad', optional: true, setup({onDispose}) {
      onDispose(() => log.push('released'))
      throw Error('failed')
    }},
    {id: 'child', optional: true, requires: ['bad'], setup() { log.push('child') }}
  ])
  runtime.update({})
  assert.deepEqual(log, ['released', 'street'])
  assert.equal(errors.mock.callCount(), 2)
  runtime.dispose()
})

test('扩展误用异步回调时阻止重入，并接住延迟抛出的异常', async t => {
  t.mock.method(console, 'error', () => {})
  let frames = 0
  const runtime = createRuntime([
    {id: 'init', optional: true, async setup() { throw Error('late setup') }},
    {id: 'step', optional: true, setup: () => ({
      async update() {
        frames++
        throw Error('late step')
      }
    })}
  ])
  runtime.update({})
  runtime.update({})
  await Promise.resolve()
  assert.equal(frames, 1)
  runtime.dispose()
})
