import * as T from 'three'
import {buildingFrame, toLocal, toWorld} from './layout.js'
import {RADIUS, SIDEWALK} from './shop.js'
import {createResidentModel} from './resident-model.js'

const pavement = 3.07
const reach = 2.8

export function createStreetResidents(scene, layout, getPose, onTalk, reducedMotion, environment) {
  const plots = new Map([...layout.byLot.values()].map(plot => [plot.id, plot]))
  const actors = new Map()
  const ray = new T.Raycaster(), direction = new T.Vector3(), forward = new T.Vector3()
  let revision = 0

  // The storefront ends at z=2.5. A seated camera or an upstairs view cannot
  // substitute for standing next to a resident on the public pavement.
  function isNearby(shopId, offset) {
    const pose = getPose(), plot = plots.get(shopId)
    if (!pose || !plot || pose.rest || Math.abs(pose.y - ((plot.y ?? 0) + SIDEWALK)) > .32) return false
    const local = toLocal(plot, pose.x, pose.z)
    local.z -= plot.advance ?? 0
    return local.z >= 2.5 && Math.hypot(local.x - offset, local.z - pavement) <= reach
  }

  function setup(ctx) {
    const residents = ctx.services.get('economy:residents', 1)
    async function refresh() {
      const version = ++revision
      const people = await residents.list()
      if (version !== revision) return
      const present = new Set()
      for (const person of people) {
        const {id, place, offset} = person
        const plot = plots.get(place.id)
        if (!plot) continue
        present.add(id)
        if (!actors.has(id)) {
          const model = createResidentModel(person, environment)
          const target = {obj: {children: model.parts}, use() {
            const actor = actors.get(id)
            if (actor?.model === model && isNearby(actor.shopId, actor.offset)) onTalk(id)
          }}
          actors.set(id, {model, target, offset})
          scene.add(model.root)
        }
        const actor = actors.get(id)
        const {x, z} = toWorld(buildingFrame(plot), offset, pavement)
        actor.model.root.position.set(x, (plot.y ?? 0) + SIDEWALK, z)
        actor.shopId = place.id
        actor.yaw = plot.yaw
      }
      for (const [id, actor] of actors) {
        if (present.has(id)) continue
        actor.model.dispose()
        actors.delete(id)
      }
    }
    let lastHour
    ctx.events.on('economy:minute', ({day, hour}) => {
      const current = (day - 1) * 24 + hour
      if (lastHour === current) return
      lastHour = current
      return refresh()
    })
    for (const name of ['residentsChanged', 'residentChanged', 'ledgerChanged']) {
      ctx.events.on('economy:' + name, refresh)
    }
    refresh().catch(error => console.error('加载街坊失败', error))
    ctx.onDispose(() => {
      revision++
      for (const {model} of actors.values()) model.dispose()
      actors.clear()
    })
  }
  function update(time) {
    const pose = getPose()
    for (const {model, shopId, offset, yaw} of actors.values()) {
      const near = isNearby(shopId, offset)
      const {x, z} = model.root.position
      model.root.rotation.y = near ? Math.atan2(pose.x - x, pose.z - z) : yaw
      model.update(time, near, reducedMotion.matches)
    }
  }
  function blocks(x, z) {
    const pose = getPose()
    for (const {model} of actors.values()) {
      const point = model.root.position
      const distance = Math.hypot(x - point.x, z - point.z)
      if (distance >= RADIUS + .3) continue
      // If a shift changes while the player is on this spot, let them step out.
      if (!pose || distance < Math.hypot(pose.x - point.x, pose.z - point.z)) return true
    }
    return false
  }
  function pick(camera, x, y) {
    ray.setFromCamera({x, y}, camera)
    let closest = Infinity, hit
    for (const {model, shopId, offset, target} of actors.values()) {
      if (!isNearby(shopId, offset)) continue
      model.root.updateWorldMatrix(true, true)
      const point = ray.intersectObject(model.root, true)[0]
      if (point && point.distance < closest) {
        hit = target
        closest = point.distance
      }
    }
    return hit
  }
  function facing(camera) {
    camera.getWorldDirection(forward)
    let focus = .72, best = null
    for (const {model, shopId, offset, target} of actors.values()) {
      if (!isNearby(shopId, offset)) continue
      direction.copy(model.root.position)
      direction.y += 1.4
      const dot = direction.sub(camera.position).normalize().dot(forward)
      if (dot > focus) {
        focus = dot
        best = target
      }
    }
    return best
  }
  return {setup, isNearby, update, blocks, pick, facing}
}
