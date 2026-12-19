import R from '@dimforge/rapier3d-compat'

export {R}

let initialization
export function initPhysics() {
  return initialization ??= R.init()
}

// Rapier packs the membership and filter bitsets in the upper/lower 16 bits.
export function groups(layer, mask = 0xffff) {
  if (![layer, mask].every(bits => Number.isInteger(bits) && bits >= 0 && bits <= 0xffff)) {
    throw RangeError('碰撞层和掩码必须是 16 位无符号整数')
  }
  return (layer << 16 | mask) >>> 0
}

const descriptors = {
  fixed: R.RigidBodyDesc.fixed,
  dynamic: R.RigidBodyDesc.dynamic,
  kinematic: R.RigidBodyDesc.kinematicPositionBased
}

export function createPhysics(ctx, {gravity = {x: 0, y: -9.81, z: 0}, dt: step = 1 / 60} = {}) {
  if (!Number.isFinite(step) || step <= 0) throw RangeError('物理步长必须是正秒数')
  const world = new R.World(gravity), events = new R.EventQueue(true)
  world.timestep = step
  const triggers = new Map()
  let closed = false, dirty = false, remainder = 0

  function check() {
    if (closed) throw Error('物理世界已释放')
  }

  function body({type = 'fixed', position, rotation, shape, groups, sensor = false, onTrigger,
    mass, friction, restitution, velocity}) {
    check()
    if (!Object.hasOwn(descriptors, type) || !(shape instanceof R.Shape)) throw TypeError('无效的刚体或形状')
    if (onTrigger != null && (!sensor || typeof onTrigger !== 'function')) throw TypeError('触发器需要 sensor 和回调')
    const desc = descriptors[type]()
    if (position) desc.setTranslation(position.x, position.y, position.z)
    if (rotation) desc.setRotation(rotation)
    if (velocity) desc.setLinvel(velocity.x, velocity.y, velocity.z)
    const part = new R.ColliderDesc(shape)
    if (groups != null) part.setCollisionGroups(groups)
    if (mass != null) part.setMass(mass)
    if (friction != null) part.setFriction(friction)
    if (restitution != null) part.setRestitution(restitution)
    if (sensor) {
      // The default only detects pairs containing at least one dynamic body.
      part.setSensor(true).setActiveCollisionTypes(R.ActiveCollisionTypes.ALL)
      if (onTrigger) part.setActiveEvents(R.ActiveEvents.COLLISION_EVENTS)
    }
    const rigid = world.createRigidBody(desc)
    let collider
    try { collider = world.createCollider(part, rigid) }
    catch (error) { world.removeRigidBody(rigid); throw error }
    if (onTrigger) triggers.set(collider.handle, onTrigger)
    dirty = true
    return {body: rigid, collider, dispose() {
      if (closed) return
      triggers.delete(collider.handle)
      if (rigid.isValid()) world.removeRigidBody(rigid)
      dirty = true
    }}
  }

  function joint(data, a, b) {
    check()
    const joint = world.createImpulseJoint(data, a.body ?? a, b.body ?? b, true)
    return {joint, dispose() {
      if (!closed && joint.isValid()) world.removeImpulseJoint(joint, true)
    }}
  }

  function syncQueries() {
    check()
    world.propagateModifiedBodyPositionsToColliders()
    world.updateSceneQueries()
    dirty = false
  }
  // Use a predicate for type/sensor filtering. The JS filter flag constants in
  // compat 0.12.0 don't match the underlying WASM query bitsets.
  function ray(origin, direction, maxToi, {groups, excludeCollider, excludeBody, predicate} = {}) {
    syncQueries()
    return world.castRay(new R.Ray(origin, direction), maxToi, true, undefined, groups, excludeCollider, excludeBody, predicate)
  }
  function cast(position, rotation, velocity, shape, maxToi, {groups, excludeCollider, excludeBody, predicate} = {}) {
    syncQueries()
    return world.castShape(position, rotation, velocity, shape, maxToi, true, undefined, groups, excludeCollider, excludeBody, predicate)
  }

  function trigger(handle, otherHandle, started) {
    const notify = triggers.get(handle)
    if (!notify) return
    const other = world.getCollider(otherHandle)
    notify({started, self: world.getCollider(handle), otherHandle,
      other: other?.handle === otherHandle ? other : null})
  }

  function update({dt}, beforeStep) {
    if (closed) return 0
    if (!Number.isFinite(dt) || dt < 0) throw RangeError('帧时长必须是非负秒数')
    // Keep fractional time. Cap the catch-up after the page was suspended.
    remainder += Math.min(dt, 8 * step)
    const count = Math.min(8, Math.floor(remainder / step + 1e-9))
    let steps = 0
    while (!closed && steps < count) {
      if (dirty) syncQueries()
      beforeStep?.(step)
      if (closed) break
      world.step(events)
      remainder = Math.max(0, remainder - step)
      steps++
      // Finish accessing the WASM queue before allowing callbacks to destroy objects.
      const pairs = []
      events.drainCollisionEvents((a, b, started) => pairs.push([a, b, started]))
      for (const [a, b, started] of pairs) {
        trigger(a, b, started)
        trigger(b, a, started)
      }
    }
    return steps
  }

  function dispose() {
    if (closed) return
    closed = true
    triggers.clear()
    events.free()
    world.free()
  }
  ctx.onDispose(dispose)
  return {world, body, joint, ray, cast, update, dispose,
    get alpha() { return closed ? 0 : Math.max(0, Math.min(1, remainder / step)) }}
}
