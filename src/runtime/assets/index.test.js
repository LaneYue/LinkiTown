import test from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry, Group, Mesh, MeshBasicMaterial, Texture} from 'three'
import {createAssetPool} from './index.js'

test('取消一份请求不影响其他使用者，最后一次释放才回收', async () => {
  const pool = createAssetPool(), task = Promise.withResolvers()
  let count = 0, abort, freed = 0
  function load(signal) {
    count++
    abort = signal
    return task.promise
  }
  const a = pool.acquire('shop:sign', load, () => freed++)
  const b = pool.acquire('shop:sign', load)
  assert.equal(pool.pending, 1)
  assert.equal(pool.refs('shop:sign'), 2)
  a.release()
  a.release()
  assert.equal(await a.ready, null)
  assert.equal(abort.aborted, false)
  const value = {}
  task.resolve(value)
  assert.equal(await b.ready, value)
  const c = pool.acquire('shop:sign', load)
  assert.equal(await c.ready, value)
  assert.equal(count, 1)
  assert.equal(pool.pending, 0)
  b.release()
  assert.equal(freed, 0)
  pool.dispose()
  c.release()
  assert.equal(freed, 1)
  assert.equal(pool.size, 0)
  assert.throws(() => pool.acquire('x', load), /已关闭/)
})

test('两个不同模型复用的几何、材质和纹理分别按对象身份计数', async () => {
  const pool = createAssetPool()
  const geometry = new BoxGeometry(), map = new Texture()
  const paint = new MeshBasicMaterial({map, alphaMap: map})
  const other = new MeshBasicMaterial({map})
  const log = []
  for (const item of [geometry, map, paint, other]) item.addEventListener('dispose', () => log.push(item))
  const model = new Group().add(new Mesh(geometry, [paint, other]), new Mesh(geometry, paint))
  const a = pool.acquire('counter', () => model)
  const b = pool.acquire('door', () => new Mesh(geometry, paint))
  await Promise.all([a.ready, b.ready])
  a.release()
  assert.deepEqual(log, [other])
  b.release()
  assert.equal(log.length, 4)
  assert.equal(new Set(log).size, 4)
})

test('已放弃请求迟来的失败不会删除同名新资源，正常失败也可重试', async () => {
  const pool = createAssetPool(), task = Promise.withResolvers()
  const a = pool.acquire('shop', () => task.promise)
  a.release()
  const b = pool.acquire('shop', () => new Texture())
  task.reject(Error('late'))
  await b.ready
  assert.equal(pool.refs('shop'), 1)
  b.release()
  const broken = pool.acquire('shop', () => { throw Error('decode') })
  await assert.rejects(broken.ready, /decode/)
  assert.equal(pool.size, 0)
  const retry = pool.acquire('shop', () => new Texture())
  assert.ok((await retry.ready).isTexture)
  pool.dispose()
})
