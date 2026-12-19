import test from 'node:test'
import assert from 'node:assert/strict'
import {R, initPhysics, createPhysics, groups} from './index.js'

const ready = initPhysics()
await ready
const point = (x = 0, y = 0, z = 0) => ({x, y, z})
const identity = {...point(), w: 1}
const tick = {time: 0, dt: 1 / 60}

function fixture(t, options) {
  return createPhysics({onDispose: cleanup => t.after(cleanup)}, options)
}

test('初始化幂等，物理保留小数步且限制后台恢复追帧', t => {
  assert.equal(initPhysics(), ready)
  const sim = fixture(t, {dt: .01, gravity: point()})
  const log = []
  const frame = dt => sim.update({time: 9, dt}, step => log.push(step))
  assert.equal(frame(.007), 0)
  assert.ok(Math.abs(sim.alpha - .7) < 1e-6)
  assert.equal(frame(.017), 2)
  assert.ok(Math.abs(sim.alpha - .4) < 1e-6)
  assert.equal(frame(.006), 1)
  assert.ok(Math.abs(sim.alpha) < 1e-6)
  assert.deepEqual(log, [.01, .01, .01])
  assert.equal(frame(60), 8)
  assert.equal(frame(0), 0)
  assert.throws(() => frame(NaN), RangeError)
})

test('动态刚体受重力落在静态地面，碰撞层不匹配则穿过', t => {
  const sim = fixture(t)
  sim.body({shape: new R.Cuboid(5, .5, 5), position: point(0, -.5), groups: groups(1, 2)})
  const drop = layer => sim.body({
    type: 'dynamic', shape: new R.Ball(.25), mass: 3, groups: groups(layer, 1),
    position: point(layer, 2)
  })
  const ball = drop(2), ghost = drop(4)
  for (let i = 0; i < 90; i++) sim.update(tick)
  assert.equal(ball.body.mass(), 3)
  assert.ok(Math.abs(ball.body.translation().y - .25) < .01)
  assert.ok(ghost.body.translation().y < -1)
  assert.equal(groups(0xffff), 0xffffffff)
  assert.throws(() => groups(65536), RangeError)
})

test('静态触发区报告运动学角色进出，停留不重复触发', t => {
  const sim = fixture(t), log = []
  const zone = sim.body({shape: new R.Cuboid(1, 1, 1), sensor: true, onTrigger: event => log.push(event)})
  const actor = sim.body({type: 'kinematic', shape: new R.Ball(.1), position: point(-2)})
  for (const x of [-2, 0, 0, 2]) sim.update(tick, () => actor.body.setNextKinematicTranslation(point(x)))
  assert.deepEqual(log.map(e => e.started), [true, false])
  assert.equal(log[0].self, zone.collider)
  assert.equal(log[0].other, actor.collider)
  assert.equal(actor.body.translation().x, 2)
  zone.dispose()
  sim.update(tick, () => actor.body.setNextKinematicTranslation(point()))
  assert.equal(log.length, 2)
})

test('运动学传感器可感知固定碰撞体，回调可安全卸载场景', () => {
  let dispose, hits = 0
  const sim = createPhysics({onDispose(fn) { dispose = fn }})
  sim.body({shape: new R.Ball(.5)})
  const sensor = sim.body({
    type: 'kinematic', shape: new R.Ball(1), sensor: true,
    onTrigger() { hits++; dispose() }
  })
  assert.equal(sim.update({dt: .1}), 1)
  assert.equal(hits, 1)
  assert.equal(sim.update(tick), 0)
  assert.throws(() => sim.body({shape: new R.Ball(1)}), /已释放/)
  sensor.dispose()
  dispose()
})

test('射线和形状查询按层过滤，立即反映添加、移动与移除', t => {
  const sim = fixture(t), p = point(), dir = point(1)
  const near = sim.body({shape: new R.Ball(.25), position: point(3), sensor: true, groups: groups(1, 4)})
  const far = sim.body({shape: new R.Ball(.25), position: point(5), groups: groups(2, 4)})
  const filter = {groups: groups(4, 2)}
  assert.equal(sim.ray(p, dir, 10).collider, near.collider)
  assert.equal(sim.ray(p, dir, 10, {predicate: c => !c.isSensor()}).collider, far.collider)
  assert.equal(sim.ray(p, dir, 10, filter).toi, 4.75)
  assert.ok(Math.abs(sim.cast(p, identity, dir, new R.Ball(.25), 10, filter).toi - 4.5) < .001)
  far.body.setTranslation(point(7), true)
  assert.equal(sim.ray(p, dir, 10, filter).toi, 6.75)
  far.dispose()
  assert.equal(sim.ray(p, dir, 10, filter), null)
  assert.equal(sim.cast(p, identity, dir, new R.Ball(.25), 10, {excludeBody: near.body}), null)
})

test('关节可单独释放，移除刚体也会释放其关节和碰撞体', t => {
  const sim = fixture(t)
  const anchor = sim.body({shape: new R.Ball(.2)})
  const weight = sim.body({shape: new R.Ball(.2), type: 'dynamic', position: point(0, -1)})
  const rope = () => sim.joint(R.JointData.rope(2, point(), point()), anchor, weight.body)
  const first = rope()
  first.dispose()
  first.dispose()
  assert.equal(sim.world.impulseJoints.len(), 0)
  const link = rope()
  for (let i = 0; i < 60; i++) sim.update(tick)
  assert.ok(weight.body.translation().y > -2.05)
  assert.ok(link.joint.isValid())
  weight.dispose()
  assert.equal(sim.world.colliders.len(), 1)
  assert.equal(sim.world.impulseJoints.len(), 0)
  link.dispose()
})
