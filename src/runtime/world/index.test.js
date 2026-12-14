import test from 'node:test'
import assert from 'node:assert/strict'
import {Group, Mesh, Scene, Vector3} from 'three'
import {createAssetPool} from '../assets/index.js'
import {createScene, createWorld, isSharedInstance} from './index.js'

test('两个场景独立放置模型，共用一次加载，最后卸载才释放显存', async () => {
  const root = new Scene(), world = createWorld(root)
  const a = world.load('cafe'), b = world.load('market')
  const task = Promise.withResolvers(), source = new Mesh()
  let freed = 0, loads = 0
  source.geometry.addEventListener('dispose', () => freed++)
  const load = () => { loads++; return task.promise }
  const left = a.loadModel('cup', load)
  const shelf = new Group()
  b.root.add(shelf)
  const right = b.loadModel('cup', load, shelf)
  assert.equal(world.pending, 2)
  assert.equal(world.assets.pending, 1)
  task.resolve(source)
  const [x, y] = await Promise.all([left, right])
  assert.equal(world.pending, 0)
  assert.equal(loads, 1)
  assert.ok(isSharedInstance(x))
  assert.notEqual(x, y)
  assert.equal(y.parent, shelf)
  assert.equal(x.geometry, y.geometry)
  x.position.x = 5
  assert.equal(y.position.x, 0)
  world.unload('cafe')
  assert.equal(x.parent, null)
  assert.equal(freed, 0)
  world.dispose()
  world.dispose()
  assert.equal(freed, 1)
  assert.equal(y.parent, null)
  assert.equal(root.children.length, 0)
})

test('切走时立即取消并清空繁忙状态，忽略取消的解码器不会污染再访场景', async () => {
  const world = createWorld(new Scene()), scene = world.load('cafe')
  const task = Promise.withResolvers(), model = new Mesh()
  let disposed = 0, token
  model.geometry.addEventListener('dispose', () => disposed++)
  const pending = scene.loadModel('cup', signal => { token = signal; return task.promise })
  world.switchTo('street')
  assert.ok(token.aborted && scene.signal.aborted)
  assert.equal(world.pending, 0)
  assert.equal(scene.pending, 0)
  assert.equal(await pending, null)
  const again = world.switchTo('cafe')
  const cup = await again.loadModel('cup', () => new Mesh())
  task.resolve(model)
  await task.promise
  assert.equal(disposed, 1)
  assert.equal(scene.root.children.length, 0)
  assert.equal(again.root.children.length, 1)
  assert.equal(again.root.children[0], cup)
  world.dispose()
})

test('挂载点已移除时释放借用，加载失败也不会留下繁忙标记', async () => {
  const assets = createAssetPool(), scene = createScene('shop', null, assets)
  const group = new Group()
  scene.root.add(group)
  const pending = scene.loadModel('sign', () => new Mesh(), group)
  group.removeFromParent()
  assert.equal(await pending, null)
  assert.equal(assets.size, 0)
  await assert.rejects(scene.loadModel('sign', () => new Mesh(), group), /不属于/)
  await assert.rejects(scene.loadModel('sign', () => Promise.reject(Error('missing'))), /missing/)
  await assert.rejects(scene.loadModel('sign', () => ({})), /Object3D/)
  assert.equal(scene.pending, 0)
  assert.equal(assets.size, 0)
  scene.dispose()
})

test('场景切换失败回滚，局部坐标考虑完整父级变换，清理顺序稳定', () => {
  const root = new Group(), world = createWorld(root), log = []
  root.position.x = 16
  const shop = world.load('cafe', scene => {
    scene.root.position.y = .159
    scene.onDispose(() => log.push('cafe'))
  })
  const local = new Vector3(-2, 1, 1)
  const global = shop.localToWorld(local)
  assert.deepEqual(global.toArray(), [14, 1.159, 1])
  assert.deepEqual(shop.worldToLocal(global).toArray(), local.toArray())
  assert.throws(() => world.switchTo('failed', scene => {
    scene.onDispose(() => log.push('failed'))
    throw Error('setup')
  }), /setup/)
  assert.deepEqual(log, ['failed'])
  assert.equal(world.size, 1)
  assert.equal(world.load('cafe'), shop)
  world.dispose()
  assert.deepEqual(log, ['failed', 'cafe'])
  assert.throws(() => world.load('cafe'), /已卸载/)
})

test('异步场景初始化被同步拒绝，移除根节点且消费迟到的拒绝',async t=>{
  const root=new Scene(),world=createWorld(root),errors=[]
  const collect=error=>errors.push(error)
  process.on('unhandledRejection',collect)
  t.after(()=>{process.off('unhandledRejection',collect);world.dispose()})
  let signal
  assert.throws(()=>world.load('bad',async scene=>{
    signal=scene.signal
    await Promise.resolve()
    throw Error('异步失败')
  }),/同步场景初始化/)
  assert.ok(signal.aborted)
  assert.equal(world.size,0)
  assert.equal(root.children.length,0)
  await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(errors,[])
})
