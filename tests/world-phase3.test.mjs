import test from 'node:test'
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import * as T from 'three'
import {SLOTS} from '../src/city/town-plan.js'
import {createLayout, SIDE} from '../src/city/layout.js'
import {createStreet} from '../src/city/street.js'
import {WORLD_RAIN_STREAKS, WORLD_RAIN_SPLASHES} from '../src/city/rain.js'
import {STATION_CANOPY_ROOF, TRAIN_CYCLE} from '../src/city/train.js'
import {createScope} from '../src/core/runtime.js'
import {initPhysics} from '../src/runtime/physics/index.js'
import {createWalk, updateStreet} from '../src/runtime/player/town.js'

await initPhysics()
const dt = 1 / 60

function makeHome(extra = {}) {
  return {
    ground: new T.Group(),
    town: new T.Group(),
    city: new T.Group(),
    glowMap: new T.Texture(),
    reflection: {texture: new T.Texture()},
    riverReflection: {texture: new T.Texture()},
    clock: {value: 0},
    mirrorY: {value: 0},
    obstacles: [],
    store: {announce() {}, audio: {muted: false, play() {}, setQuiet() {}}},
    ...extra
  }
}

function shopEntry(meta, build = ctx => ctx.box(2, 1.5, -2, 2, 3, 2, 0x445577)) {
  return {
    meta: {
      apiVersion: 1,
      name: meta.id,
      author: '测试',
      indoor: [-3, -4, 3, 1],
      ...meta
    },
    factory: () => build
  }
}

const coreMainEntries = [
  shopEntry({id: 'sonder', lot: 1, slot: 'main-n1'}),
  shopEntry({id: 'tsukimidori', lot: 2, slot: 'main-n2'}),
  shopEntry({id: 'amaniwa', lot: 3, slot: 'main-s0'}),
  shopEntry({id: 'inariyu', lot: 4, slot: 'main-s1'}),
  shopEntry({id: 'xiaochao', lot: 5, slot: 'main-s2'})
]

function assertInstancedScaleGuard(root, label, limit) {
  const m = new T.Matrix4(), pos = new T.Vector3(), quat = new T.Quaternion(), scale = new T.Vector3()
  let count = 0
  root.traverse(node => {
    if (!node.isInstancedMesh) return
    for (let i = 0; i < node.count; i++) {
      node.getMatrixAt(i, m)
      m.decompose(pos, quat, scale)
      count++
      assert.ok(scale.toArray().every(Number.isFinite), `${label} non-finite scale`)
      const maxAxis = Math.max(Math.abs(scale.x), Math.abs(scale.y), Math.abs(scale.z))
      assert.ok(maxAxis < limit, `${label} InstancedMesh scale ${maxAxis.toFixed(2)} >= ${limit} (${scale.toArray().join(',')})`)
    }
  })
  return count
}

test('Phase 3.1 江之电西翼廊道：站前广场步行、铁道拦截、35s 周期动画状态机、低动效与音频守卫', t => {
  const audioCalls = []
  const scene = new T.Scene()
  const home = makeHome({
    store: {
      announce() {},
      audio: {
        muted: false,
        setQuiet() {},
        play(cue, vol) { audioCalls.push({cue, vol}) }
      }
    }
  })
  const layout = createLayout(coreMainEntries, {terraced: true})
  const reducedMotion = {matches: false}
  const street = createStreet(scene, home, coreMainEntries, 'tsukimi', null, layout, null, reducedMotion)
  const owner = createScope('train-walk')
  const walk = createWalk(owner, street, home)
  t.after(() => {
    owner.dispose()
    street.dispose()
    assert.equal(scene.children.length, 0)
  })

  // Western corridor bounds & walkability: plaza/crossing open up to X = -14.2, tracks & north/south edges blocked
  assert.equal(layout.minX, -SIDE)
  assert.equal(street.canWalk(-10.0, 8.0), true, 'crossing road approach walkable')
  assert.equal(street.canWalk(-14.0, 8.0), true, 'right up to east crossing bar walkable')
  assert.equal(street.canWalk(-12.5, 17.5), true, 'station front plaza under canopy walkable')
  assert.equal(street.canWalk(-14.5, 8.0), false, 'past crossing bar onto tracks must block')
  assert.equal(street.canWalk(-17.2, 8.0), false, 'railway centerline strictly blocked')
  assert.equal(street.canWalk(-12.0, 2.0), false, 'north of crossing fenced off')
  assert.equal(street.canWalk(-12.0, 23.0), false, 'south of station plaza fenced off')

  // Real Rapier walk west from Lot 0 road onto the station front plaza & up to east crossing barrier
  walk.pose.yaw = 0
  let simTime = 0
  for (let i = 0; i < 420 && walk.pose.x > -13.4; i++) {
    updateStreet(street, walk, {dt, time: simTime += dt, rain: .8})
    walk.update({dt}, {x: -1, z: 0})
  }
  assert.ok(walk.pose.x < -12.8 && walk.pose.x > -14.3, 'walked smoothly west to crossing approach: ' + walk.pose.x)
  // Keep pressing west: Rapier collider stops player cleanly before tracks
  for (let i = 0; i < 90; i++) {
    updateStreet(street, walk, {dt, time: simTime += dt, rain: .8})
    walk.update({dt}, {x: -1, z: 0})
  }
  assert.ok(walk.pose.x >= -14.25, 'Rapier fence prevents stepping onto tracks: ' + walk.pose.x)

  // Walk south onto 月见坂駅 station plaza under canopy
  for (let i = 0; i < 240 && walk.pose.z < 16.5; i++) {
    updateStreet(street, walk, {dt, time: simTime += dt, rain: .8})
    walk.update({dt}, {x: 0, z: 1})
  }
  assert.ok(walk.pose.z > 15.5 && Math.abs(walk.pose.y - .005) < .05, 'reached station plaza: ' + walk.pose.z)

  // 35s Periodic Train State Machine verification
  const nearWalker = {position: new T.Vector3(-13.5, 0, 8.0)}
  const farWalker = {position: new T.Vector3(48.0, 0, 48.0)}

  // 1) Idle phase (0..17s)
  audioCalls.length = 0
  street.frame(5.0, dt, nearWalker, .8)
  let st = street.train.getState()
  assert.equal(st.phase, 'idle')
  assert.equal(st.gateClosed, 0)
  assert.equal(st.flashing, false)
  assert.equal(st.trainVisible, false)
  assert.equal(audioCalls.length, 0)

  // 2) Warning phase (17..21s): gates lowering, red lamps flashing, nearby chime plays
  street.frame(18.8, dt, nearWalker, .8)
  st = street.train.getState()
  assert.equal(st.phase, 'warning')
  assert.ok(st.gateClosed > .2 && st.gateClosed < .8, 'gates smoothly lowering: ' + st.gateClosed)
  assert.equal(st.flashing, true)
  assert.equal(st.trainVisible, false)
  assert.equal(audioCalls.length, 1)
  assert.equal(audioCalls[0].cue, 'crossing')
  assert.ok(audioCalls[0].vol > .5)

  // Far away walker should NOT trigger crossing chime
  audioCalls.length = 0
  street.frame(19.5, dt, farWalker, .8)
  assert.equal(audioCalls.length, 0)

  // 3) Passing phase (21..30s): gates closed, train traverses South (+125) -> North (-125)
  street.frame(21.5, dt, nearWalker, .8)
  const stEarly = street.train.getState()
  street.frame(25.5, dt, nearWalker, .8)
  const stMid = street.train.getState()
  street.frame(29.5, dt, nearWalker, .8)
  const stLate = street.train.getState()
  assert.equal(stMid.phase, 'passing')
  assert.equal(stMid.gateClosed, 1)
  assert.equal(stMid.trainVisible, true)
  assert.ok(stEarly.trainZ > stMid.trainZ && stMid.trainZ > stLate.trainZ, 'northbound traverse')

  // Next cycle alternates direction (North -125 -> South +125)
  street.frame(TRAIN_CYCLE + 22.0, dt, nearWalker, .8)
  const stNextEarly = street.train.getState()
  street.frame(TRAIN_CYCLE + 28.0, dt, nearWalker, .8)
  const stNextLate = street.train.getState()
  assert.equal(stNextEarly.direction, 1)
  assert.ok(stNextLate.trainZ > stNextEarly.trainZ, 'southbound traverse on odd cycle')

  // 4) Rising phase (30..33s) -> back to Idle (34s)
  street.frame(31.5, dt, nearWalker, .8)
  st = street.train.getState()
  assert.equal(st.phase, 'rising')
  assert.ok(st.gateClosed > .1 && st.gateClosed < .9)
  street.frame(34.0, dt, nearWalker, .8)
  st = street.train.getState()
  assert.equal(st.phase, 'idle')
  assert.equal(st.gateClosed, 0)

  // 5) Reduced motion parks train calmly at 月见坂駅 with zero flashing
  reducedMotion.matches = true
  street.frame(19.0, dt, nearWalker, .8)
  st = street.train.getState()
  assert.equal(st.phase, 'parked')
  assert.equal(st.trainVisible, true)
  assert.equal(st.trainZ, 18.0)
  assert.equal(st.flashing, false)
  assert.equal(st.gateClosed, 0)

  // mirrorPass hides trainGround while keeping trainObjects (train & station) visible in reflections
  const trainNode = scene.getObjectByName('train')
  assert.ok(assertInstancedScaleGuard(trainNode, 'train', 40) > 200)
  const [trainGround, trainObjects] = trainNode.children
  street.mirrorPass(true)
  assert.equal(trainGround.visible, false)
  assert.equal(trainObjects.visible, true)
  street.mirrorPass(false)
  assert.equal(trainGround.visible, true)
})

test('Phase 3.2 四类片区微景观占位、实店自动让位与「新店筹备中」看板交互', t => {
  const announcements = []
  const scene = new T.Scene()
  const home = makeHome({
    store: {
      announce(msg) { announcements.push(msg) },
      audio: {muted: false, play() {}, setQuiet() {}}
    }
  })
  const layout = createLayout(coreMainEntries, {terraced: true})
  const street = createStreet(scene, home, coreMainEntries, 'tsukimi', null, layout)
  t.after(() => {
    street.dispose()
    assert.equal(scene.children.length, 0)
  })

  // Verify all 4 district infill categories appear deterministically on unclaimed slots
  const categories = new Set(street.infill.entries.map(e => e.category))
  assert.ok(categories.has('hoarding'), 'has interactive hoarding')
  assert.ok(categories.has('main-parking'), 'has T0 coin parking')
  assert.ok(categories.has('main-bike-shelter'), 'has T0 bike shelter + vending')
  assert.ok(categories.has('hill-bamboo-garden'), 'has T+1 bamboo/hydrangea garden')
  assert.ok(categories.has('hill-pocket-park'), 'has T+1 stone pocket park')
  assert.ok(categories.has('river-willow-plaza'), 'has T-1 waterfront willow plaza')
  // river-0 has a pergola, river-2 has a clear viewing deck, river-3 a stone lantern.
  assert.equal(street.infill.canWalk(4.6, 49.8), false)
  assert.equal(street.infill.canWalk(32 + 4.6, 49.8), true)
  assert.equal(street.infill.canWalk(48 - 2.05, 50.6), false)
  for (const x of [0, 32, 48]) for (let z = 44; z < 49; z += .5) assert.ok(street.canWalk(x, z))

  // Default 2 hoardings assigned to preferred prime slots hill-s2 and river-1
  const hoardings = street.infill.entries.filter(e => e.category === 'hoarding')
  assert.deepEqual(hoardings.map(h => h.slotId).sort(), ['hill-s2', 'river-1'])

  // Zero infill overlap on any occupied shop slot
  const occupiedSlots = new Set(['main-n0', 'main-n1', 'main-n2', 'main-s0', 'main-s1', 'main-s2'])
  for (const e of street.infill.entries) {
    assert.ok(!occupiedSlots.has(e.slotId), `infill overlapped occupied slot ${e.slotId}`)
  }

  // Interactive pick & click on the hill-s2 hoarding signboard triggers welcoming PR announcement
  const hillSign = street.infill.pickTargets.find(pt => pt.slotId === 'hill-s2')
  assert.ok(hillSign, 'hill-s2 hoarding pick target registered')
  const signPos = new T.Vector3()
  hillSign.mesh.getWorldPosition(signPos)
  // hill-s2 faces north (-Z), so stand 2.0m north of the sign looking south toward it
  const cam = new T.PerspectiveCamera(60, 1.5, .05, 100)
  cam.position.set(signPos.x, signPos.y, signPos.z - 2.0)
  cam.lookAt(signPos)
  cam.updateMatrixWorld()

  const picked = street.pick(cam, 0, 0)
  assert.ok(picked, 'street.pick hits hoarding signboard')
  assert.equal(picked.slotId, 'hill-s2')
  assert.equal(picked.obj.children.length, 1, 'outline mask compatible obj.children')
  street.action(picked)
  assert.equal(announcements.length, 1)
  assert.match(announcements[0], /hill-s2/)
  assert.match(announcements[0], /PR/)

  // mirrorPass hides infillGround while keeping infillObjects visible + scale guard on populated infill
  const infillNode = scene.getObjectByName('infill')
  assert.ok(assertInstancedScaleGuard(infillNode, 'infill', 40) > 200)
  const [infillGround, infillObjects] = infillNode.children
  street.mirrorPass(true)
  assert.equal(infillGround.visible, false)
  assert.equal(infillObjects.visible, true)
  street.mirrorPass(false)
  assert.equal(infillGround.visible, true)

  // Claiming hill-s2 with a real shop removes its infill and reassigns hoarding cleanly to another unclaimed slot
  const scene2 = new T.Scene()
  const entriesWithHill = [...coreMainEntries, shopEntry({id: 'new-hill', lot: 6, slot: 'hill-s2'})]
  const street2 = createStreet(scene2, makeHome(), entriesWithHill, 'tsukimi', null, createLayout(entriesWithHill, {terraced: true}))
  t.after(() => {
    street2.dispose()
    assert.equal(scene2.children.length, 0)
  })
  assert.equal(street2.infill.entries.some(e => e.slotId === 'hill-s2'), false, 'occupied hill-s2 has no infill')
  assert.equal(street2.infill.entries.filter(e => e.category === 'hoarding').length, 2, 'fallback maintains 2 hoardings')
})

test('Phase 3.3 无缝远景与弹性东翼：建筑严避核心区，跳跃认领自动东移围挡并清空 x=4..5 远景建筑', t => {
  const scene1 = new T.Scene()
  const layout1 = createLayout(coreMainEntries, {terraced: true})
  const street1 = createStreet(scene1, makeHome(), coreMainEntries, 'tsukimi', null, layout1)
  t.after(() => {
    street1.dispose()
    assert.equal(scene1.children.length, 0)
  })

  assert.equal(layout1.activeMaxX, 3)
  assert.ok(Math.abs(street1.horizon.eastBarrierX - (56 - .55)) < 1e-6)
  assert.ok(street1.horizon.buildings.length > 100, 'generated lush horizon city: ' + street1.horizon.buildings.length)
  const {buildings} = street1.horizon
  assert.deepEqual(new Set(buildings.map(b => b.stories)), new Set([1, 2, 3, 4]))
  assert.ok(buildings.filter(b => Math.max(-24 - b.x, b.x - 88, Math.abs(b.z) - 56) < 2 * SIDE)
    .every(b => b.stories <= 2), 'the two rows around the planned town keep low rooflines')

  // Zero horizon buildings inside default core [-24, 56] x [-56, 56]
  for (const b of street1.horizon.buildings) {
    const insideCore = b.x + b.w / 2 > -24 && b.x - b.w / 2 < 56 && b.z + b.d / 2 > -56 && b.z - b.d / 2 < 56
    assert.equal(insideCore, false, `horizon building overlapped default core at (${b.x.toFixed(1)}, ${b.z.toFixed(1)})`)
  }
  // Confirm some horizon buildings DO exist in columns 4..5 (X in [58, 88], Z in [-56, 56]) before expansion
  const inEastColsBefore = street1.horizon.buildings.filter(b => b.x > 58 && b.x < 88 && b.z > -56 && b.z < 56)
  assert.ok(inEastColsBefore.length > 0, 'horizon populates east buffer cols 4..5 before claim')

  // Jump-claim hill-n5 expands activeMaxX -> 5: barrier slides +32m east & buildings in cols 4..5 yield automatically!
  const expandedEntries = [...coreMainEntries, shopEntry({id: 'east-tea', lot: 10, slot: 'hill-n5'})]
  const scene2 = new T.Scene()
  const layout2 = createLayout(expandedEntries, {terraced: true})
  const street2 = createStreet(scene2, makeHome(), expandedEntries, 'tsukimi', null, layout2)
  t.after(() => {
    street2.dispose()
    assert.equal(scene2.children.length, 0)
  })

  assert.equal(layout2.activeMaxX, 5)
  assert.ok(Math.abs(street2.horizon.eastBarrierX - (88 - .55)) < 1e-6, 'east roadwork barrier slid to X=87.45')
  for (const b of street2.horizon.buildings) {
    assert.deepEqual(b, buildings.find(old => old.x === b.x && old.z === b.z),
      'expansion preserves the remaining lots and floor counts')
    const insideExpanded = b.x + b.w / 2 > -24 && b.x - b.w / 2 < 88 && b.z + b.d / 2 > -56 && b.z - b.d / 2 < 56
    assert.equal(insideExpanded, false, `horizon building failed to yield at (${b.x.toFixed(1)}, ${b.z.toFixed(1)})`)
  }

  // mirrorPass hides horizonGround while keeping horizonObjects visible
  const horizonNode = scene1.getObjectByName('horizon')
  const [horizonGround, horizonObjects] = horizonNode.children
  const batches = horizonObjects.children.filter(node => node.isInstancedMesh)
  assert.equal(batches.length, 3)
  const homes = horizonObjects.getObjectByName('neighborhood-panels')
  const yards = horizonGround.getObjectByName('neighborhood-panels')
  assert.equal(homes.material.map, yards.material.map)
  assert.equal(yards.geometry.index.count, buildings.length * 6, 'one paved yard per home')
  for (const {geometry} of [homes, yards]) {
    assert.ok(geometry.attributes.uv.array.every(t => t >= 0 && t <= 1))
    assert.ok(geometry.attributes.position.array.every(Number.isFinite))
  }
  const slopes = new Set()
  const m = new T.Matrix4(), up = new T.Vector3()
  for (const batch of batches) {
    for (let i = 0; i < batch.count; i++) {
      batch.getMatrixAt(i, m)
      up.setFromMatrixColumn(m, 1).normalize()
      if (Math.abs(up.x) > .3) slopes.add(up.x > 0 ? 'east' : 'west')
      if (Math.abs(up.z) > .3) slopes.add(up.z > 0 ? 'south' : 'north')
    }
  }
  assert.equal(slopes.size, 4, 'paired roof slopes face both streets')
  street1.mirrorPass(true)
  assert.equal(horizonGround.visible, false)
  assert.equal(horizonObjects.visible, true)
  street1.mirrorPass(false)
  assert.equal(horizonGround.visible, true)
})

test('Phase 3.4 O(1) 世界级 GPU 雨幕：固定顶点规模、三层屋顶与月见坂站雨棚精准避雨、mirrorPass 显隐', t => {
  const entries = [
    ...coreMainEntries,
    shopEntry({id: 'hill-shop', lot: 6, slot: 'hill-n1'}),
    shopEntry({id: 'river-shop', lot: 7, slot: 'river-1'})
  ]
  const scene = new T.Scene()
  const layout = createLayout(entries, {terraced: true})
  const street = createStreet(scene, makeHome(), entries, 'tsukimi', null, layout)
  t.after(() => {
    street.dispose()
    assert.equal(scene.children.length, 0)
  })

  const rainNode = scene.getObjectByName('rain')
  assert.ok(rainNode, 'world rain node mounted')
  assert.equal(street.worldRain.streakCount, WORLD_RAIN_STREAKS)
  assert.equal(street.worldRain.splashCount, WORLD_RAIN_SPLASHES)

  const streakMesh = rainNode.getObjectByName('world-rain-streaks')
  assert.equal(streakMesh.geometry.attributes.position.count, WORLD_RAIN_STREAKS * 2)

  // Standing near Lot 0 & Station: roofs include Lot 0, Station Canopy, and nearby T0 shops
  street.updateWorldRain(new T.Vector3(-4, 1.5, 8), 2.5, .85)
  const mainRoofs = street.worldRain.getActiveRoofs()
  assert.ok(mainRoofs.some(r => Math.abs(r.minX - (-7.06)) < .01 && Math.abs(r.topY - 4.72) < .01), 'includes Lot 0 roof')
  assert.ok(mainRoofs.some(r => Math.abs(r.minX - STATION_CANOPY_ROOF.minX) < .01 && Math.abs(r.topY - 3.25) < .01), 'includes station canopy roof')
  assert.equal(street.worldRain.streakUniforms.uRoofCount.value, mainRoofs.length)

  // Move to T+1 hill-shop (1, -3) at (16, 4.2, -48): roof topY includes +4.2m elevation!
  street.updateWorldRain(new T.Vector3(16, 5.7, -44), 3.0, .85)
  const hillRoofs = street.worldRain.getActiveRoofs()
  assert.ok(hillRoofs.some(r => r.topY > 6.5 && r.minZ < -45), 'includes elevated T+1 hill shop roof')

  // Move to T-1 river-shop (1, 3) at (16, -2.4, 48): roof topY reflects -2.4m elevation!
  street.updateWorldRain(new T.Vector3(16, -.9, 44), 3.5, .85)
  const riverRoofs = street.worldRain.getActiveRoofs()
  assert.ok(riverRoofs.some(r => r.topY > 0 && r.topY < 3.0 && r.maxZ > 45), 'includes T-1 river shop roof')

  // mirrorPass hides worldRainRoot cleanly during mirror reflections
  street.mirrorPass(true)
  assert.equal(rainNode.visible, false)
  street.mirrorPass(false)
  assert.equal(rainNode.visible, true)
})

test('Phase 3.5 27 店铺全镇满载压测：O(1) 雨幕恒定规模、全模块 InstancedMesh 尺度守卫、帧耗与彻底释放', t => {
  // Build all 26 contributor slots (+ Lot 0 = 27-shop full town across T+1, T0, T-1)
  const contributorSlots = SLOTS.filter(s => !s.reserved)
  assert.equal(contributorSlots.length, 26)
  const full27Entries = contributorSlots.map((slot, idx) =>
    shopEntry({id: 'full-' + slot.id, lot: idx + 1, slot: slot.id})
  )

  const scene = new T.Scene()
  const home = makeHome()
  const layout = createLayout(full27Entries, {terraced: true})
  assert.equal(layout.activeMaxX, 5)
  assert.equal(layout.byLot.size, 27)

  const street = createStreet(scene, home, full27Entries, 'tsukimi', null, layout)
  // All 27 slots claimed -> zero unclaimed infill slots left!
  assert.equal(street.infill.entries.length, 0, 'full 27-shop town has zero leftover infill slots')

  // World rain streak geometry stays strictly O(1) identical at 27 shops!
  const rainNode = scene.getObjectByName('rain')
  const streakMesh = rainNode.getObjectByName('world-rain-streaks')
  assert.equal(streakMesh.geometry.attributes.position.count, WORLD_RAIN_STREAKS * 2)

  // InstancedMesh runaway scale guard across EVERY city module!
  let totalChecked = 0
  for (const [name, limit] of [
    ['terrain', 40],
    ['canal', 40],
    ['fabric', 40],
    ['train', 40],
    ['infill', 40],
    ['horizon', 80]
  ]) {
    const node = scene.getObjectByName(name)
    assert.ok(node, `mounted ${name} node`)
    totalChecked += assertInstancedScaleGuard(node, name, limit)
  }
  assert.ok(totalChecked > 1000, 'verified >1000 InstancedMesh transforms: ' + totalChecked)

  // Run 60 frames with walker moving across town & measure JS frame budget
  const walker = {position: new T.Vector3(0, 1.5, 8)}
  const t0 = performance.now()
  for (let i = 0; i < 60; i++) {
    walker.position.x = -12 + (i / 60) * 90
    const time = i * dt
    street.frame(time, dt, walker, .85)
    street.updateWorldRain(walker.position, time, .85)
  }
  const avgMs = (performance.now() - t0) / 60
  assert.ok(avgMs < 15, `27-shop frame update avg ${avgMs.toFixed(3)}ms exceeds budget`)

  // Full cleanup leaves scene completely empty
  street.dispose()
  assert.equal(scene.children.length, 0, '27-shop street.dispose leaves scene.children.length === 0')
})
