import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setImmediate} from 'node:timers/promises'
import * as T from 'three'
import {discoverShops} from '../scripts/catalog.mjs'
import {compileShop, root} from '../scripts/build.mjs'
import {createLayout, SIDE, toWorld} from '../src/city/layout.js'
import {createStreet} from '../src/city/street.js'
import {createFlight} from '../src/city/overview.js'
import {createStreetResidents} from '../src/city/residents.js'
import {SIDEWALK} from '../src/city/shop.js'
import {wetShader, createWetMaterial} from '../src/city/wet-shader.js'
import {createRuntime, createScope} from '../src/core/runtime.js'
import {tradingModule} from '../src/modules/trading.js'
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
    clock: {value: 0},
    obstacles: [],
    store: {announce() {}},
    ...extra
  }
}

function shopEntry(meta, build = ctx => ctx.box(2, 1, -2, 1, 1, 1, 0x445577)) {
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

function mountTerracedTown(t, entries = coreMainEntries, startAt = 'tsukimi', extraHome = {}) {
  const scene = new T.Scene()
  const home = makeHome(extraHome)
  const layout = createLayout(entries, {terraced: true})
  const street = createStreet(scene, home, entries, startAt, null, layout)
  const owner = createScope('terraced-walk')
  const walk = createWalk(owner, street, home)
  let time = 0

  function stepFrames(frames, x = 0, z = 0) {
    for (let i = 0; i < frames; i++) {
      updateStreet(street, walk, {dt, time: time += dt, rain: .8})
      walk.update({dt}, {x, z})
    }
  }

  // Walk smoothly along world X or Z to a target coordinate, returning min/max Y & max step delta.
  function walkTo(axis, target, maxFrames = 1800) {
    const p = walk.pose
    p.yaw = 0 // World-aligned walking: +x is east, +z is south, -z is north
    let minY = p.y, maxY = p.y, maxStepY = 0
    const sign = Math.sign(target - p[axis])
    for (let i = 0; i < maxFrames && sign * (target - p[axis]) > .08; i++) {
      const prevY = p.y
      stepFrames(1, axis === 'x' ? sign : 0, axis === 'z' ? sign : 0)
      minY = Math.min(minY, p.y)
      maxY = Math.max(maxY, p.y)
      maxStepY = Math.max(maxStepY, Math.abs(p.y - prevY))
    }
    assert.ok(
      Math.abs(p[axis] - target) < .16,
      `未能到达 ${axis}=${target}，停在 (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`
    )
    stepFrames(3)
    return {minY, maxY, maxStepY, y: p.y}
  }

  t.after(() => {
    owner.dispose()
    street.dispose()
    assert.equal(scene.children.length, 0, 'street.dispose 必须清空场景所有节点')
  })

  return {scene, home, layout, street, walk, stepFrames, walkTo}
}

test('全链路 plot.y 高程激活：三层店铺根节点、街坊站位、步行出生点与俯瞰取景', async t => {
  const entries = [
    shopEntry({id: 'hill-tea', lot: 6, slot: 'hill-n1'}),
    shopEntry({id: 'main-cafe', lot: 1, slot: 'main-n1'}),
    shopEntry({id: 'river-bar', lot: 7, slot: 'river-1'})
  ]
  const layout = createLayout(entries, {terraced: true})
  assert.equal(layout.terraced, true)
  assert.equal(layout.minX, -SIDE)
  assert.equal(layout.maxX, 3 * SIDE)
  assert.equal(layout.minZ, -3 * SIDE)
  assert.equal(layout.maxZ, 3 * SIDE)
  assert.equal(layout.gaps.length, 0)

  const hillPlot = layout.byLot.get(6)
  const mainPlot = layout.byLot.get(1)
  const riverPlot = layout.byLot.get(7)
  assert.equal(hillPlot.y, 4.2)
  assert.equal(mainPlot.y, 0)
  assert.equal(riverPlot.y, -2.4)

  const scene = new T.Scene()
  const home = makeHome()
  let pose = null
  const residents = createStreetResidents(scene, layout, () => pose, () => {}, {matches: true})
  const runtime = createRuntime([
    tradingModule({
      shops: [{id: 'tsukimi', name: '便利店', offers: []}, ...entries.map(e => ({id: e.meta.id, name: e.meta.name, offers: []}))],
      isNearby: residents.isNearby
    }),
    {id: 'town:street', requires: ['economy'], setup: residents.setup},
    {id: 'hill-pack', requires: ['economy'], setup(ctx) {
      ctx.services.get('economy:residents', 1).register('sora', {
        name: '空', role: '茶客', dialogue: {hello: '山上看雨真好。'},
        schedule: [{hour: 0, shopId: 'hill-tea'}]
      })
    }}
  ])
  t.after(runtime.dispose)
  await setImmediate()

  const street = createStreet(scene, home, entries, 'hill-tea', null, layout, residents)
  t.after(street.dispose)

  // Shops are mounted at their terrace elevation plot.y
  assert.equal(scene.getObjectByName('lot:6').position.y, 4.2)
  assert.equal(scene.getObjectByName('lot:1').position.y, 0)
  assert.equal(scene.getObjectByName('lot:7').position.y, -2.4)

  // Resident on hill-tea stands at y = 4.2 + SIDEWALK and rejects ground-level pose.y
  const soraModel = scene.getObjectByName('hill-pack:sora')
  assert.ok(soraModel)
  assert.ok(Math.abs(soraModel.position.y - (4.2 + SIDEWALK)) < 1e-6)
  const spot = toWorld(hillPlot, 0, 3.07)
  pose = {x: spot.x, z: spot.z, y: SIDEWALK}
  assert.equal(residents.isNearby('hill-tea', 0), false)
  pose = {x: spot.x, z: spot.z, y: 4.2 + SIDEWALK}
  assert.equal(residents.isNearby('hill-tea', 0), true)

  // Spawn height matches terrace elevation on T+1 and T-1
  const hillScope = createScope('spawn-hill')
  const hillWalk = createWalk(hillScope, street, home)
  assert.ok(Math.abs(hillWalk.pose.y - 4.205) < .05, 'hill spawn y: ' + hillWalk.pose.y)
  hillScope.dispose()

  street.setLot(7)
  const riverScope = createScope('spawn-river')
  const riverWalk = createWalk(riverScope, street, home)
  assert.ok(Math.abs(riverWalk.pose.y - (-2.395)) < .05, 'river spawn y: ' + riverWalk.pose.y)
  riverScope.dispose()

  // Overview camera cleanly fits elevated/sunken plots & full terraced spine
  const flight = createFlight(entries, null, {matches: true}, layout)
  flight.resize(1440, 900)
  flight.camera.updateMatrixWorld()
  for (const pt of [
    new T.Vector3(hillPlot.x, 4.2, hillPlot.z),
    new T.Vector3(riverPlot.x, -2.4, riverPlot.z),
    new T.Vector3(0, 0, 0)
  ]) {
    const proj = pt.clone().project(flight.camera)
    assert.ok(Math.abs(proj.x) < 1 && Math.abs(proj.y) < 1 && Math.abs(proj.z) < 1)
  }
  flight.goTo(flight.shops.find(s => s.id === 'hill-tea'))
  assert.ok(flight.camera.position.y > 7.5, 'single hill plot camera lifts for +4.2m terrace')
})

test('北向闭环真实 Rapier 步行：月见坂缓坡(0→+4.2) → 展望台前沿(Z=-13) → 鸟居与石阶横丁(+4.2→0) → 主街，且挡土墙严密拦截', t => {
  const {street, walk, walkTo} = mountTerracedTown(t)

  // Close 2-tier retaining walls in Z in [-12, -8] block walking; both north passages & extended +4.2m decks remain open
  assert.equal(street.canWalk(-2, -10), false)
  assert.equal(street.canWalk(20, -10), false)
  assert.equal(street.canWalk(50, -10), false)
  assert.equal(street.canWalk(9.3, -16), false) // cliff railing flanking 月见坂
  assert.equal(street.canWalk(40.3, -16), false) // cliff railing flanking 石阶横丁
  assert.equal(street.canWalk(6.95, -16), true)
  assert.equal(street.canWalk(42.5, -16), true)
  assert.equal(street.canWalk(16.0, -13.0), true) // extended Overlook Deck right at cliff edge

  // Walk from T0 spawn to Lot 0 east road & climb 月见坂 slope (0 -> +4.2)
  walkTo('x', 6.95)
  const climb = walkTo('z', -25.2)
  assert.ok(climb.y > 4.15 && climb.y < 4.3, 'climbed to T+1 terrace: ' + climb.y)
  assert.ok(climb.maxStepY < .14, 'smooth ramp ascent without vertical jitter: ' + climb.maxStepY)

  // Walk east onto 月见展望台 wooden observation deck & all the way out to close front cliff railing Z = -13!
  walkTo('z', -28.0)
  const overlookMid = walkTo('x', 16.8)
  assert.ok(overlookMid.y > 4.18 && overlookMid.y < 4.32, 'standing on overlook deck: ' + overlookMid.y)
  const overlookFront = walkTo('z', -13.0)
  assert.ok(overlookFront.y > 4.18 && overlookFront.y < 4.32, 'walked out to close Z=-13 cliff overlook: ' + overlookFront.y)

  // Walk north onto Upper Kamakura Stone Street, east to 小稻荷鸟居出口, south through both torii gates
  walkTo('z', -38.0)
  walkTo('x', 42.5)
  const toriiWalk = walkTo('z', -24.5)
  assert.ok(toriiWalk.y > 4.15 && toriiWalk.y < 4.3, 'passed cleanly through top torii gate: ' + toriiWalk.y)

  // Descend 石阶横丁 (passing through lower torii gate at Z=-18.5) via smooth rotated Rapier ramp (+4.2 -> 0)
  const descent = walkTo('z', -6.0)
  assert.ok(descent.y > -.05 && descent.y < .22, 'descended back to T0: ' + descent.y)
  assert.ok(descent.maxStepY < .14, 'silky smooth stair descent: ' + descent.maxStepY)

  // Return to T0 main avenue and close the North Loop
  walkTo('z', 6.0)
  const loopEnd = walkTo('x', 6.95)
  assert.ok(Math.abs(loopEnd.y - .005) < .05)
  assert.equal(walk.pose.z > 5.5 && walk.pose.z < 6.5, true)
})

test('南向闭环真实 Rapier 步行：西侧亲水石阶(0→-2.4) → 1号石拱桥 → T-1河畔长廊 → 2号木桥 → 东侧缓坡(-2.4→0)，且运河水拦截', t => {
  const {street, walk, walkTo} = mountTerracedTown(t)

  // Canal water (hugging Z in [24.6, 33.6] right behind z=1 shops) and non-mouth embankment edges block walking; bridges & mouths are open
  assert.equal(street.canWalk(16, 25.5), false)
  assert.equal(street.canWalk(16, 30.0), false)
  assert.equal(street.canWalk(30, 30.0), false)
  assert.equal(street.canWalk(20, 24.0), false)
  assert.equal(street.canWalk(-3.1, 30.3), true)
  assert.equal(street.canWalk(52.7, 30.3), true)

  // Walk from T0 through amaniwa/inariyu 4m alley (X = 8.0) onto West Staircase Top Landing
  walkTo('x', 8.0)
  const topWest = walkTo('z', 25.5)
  assert.ok(Math.abs(topWest.y - .005) < .06, 'top landing at T0: ' + topWest.y)

  // Descend 西侧亲水石阶 westward (0 -> -2.4) to Bridge 1 north pier
  const westDown = walkTo('x', -3.1)
  assert.ok(westDown.y > -2.48 && westDown.y < -2.32, 'arrived at Bridge 1 north pier: ' + westDown.y)
  assert.ok(westDown.maxStepY < .14, 'smooth stair ramp descent: ' + westDown.maxStepY)

  // Cross 1 号复古石拱桥 south onto T-1 waterfront promenade (arches +0.60m to -1.80m above -3.4m water)
  const bridge1 = walkTo('z', 36.5)
  assert.ok(bridge1.maxY > -1.92, 'Bridge 1 arches above -1.92m: ' + bridge1.maxY)
  assert.ok(bridge1.y > -2.48 && bridge1.y < -2.32, 'landed on T-1 south promenade: ' + bridge1.y)

  // Stroll east along T-1 月见川畔 waterfront promenade to Bridge 2
  const promenade = walkTo('x', 52.7)
  assert.ok(promenade.y > -2.48 && promenade.y < -2.32, 'strolled T-1 promenade: ' + promenade.y)

  // Cross 2 号暖灯木栏步行桥 north back to Bridge 2 north pier (arches +0.55m to -1.85m above -3.4m water)
  const bridge2 = walkTo('z', 25.5)
  assert.ok(bridge2.maxY > -1.96, 'Bridge 2 arches above -1.96m: ' + bridge2.maxY)
  assert.ok(bridge2.y > -2.48 && bridge2.y < -2.32, 'landed at east ramp bottom: ' + bridge2.y)

  // Climb 东侧河畔缓坡 westward (-2.4 -> 0.0) back onto East Ramp Top Landing & T0 main street
  const eastUp = walkTo('x', 40.3)
  assert.ok(eastUp.y > -.06 && eastUp.y < .08, 'climbed east ramp to T0 landing: ' + eastUp.y)
  assert.ok(eastUp.maxStepY < .14, 'smooth east ramp climb: ' + eastUp.maxStepY)

  const backMain = walkTo('z', 10.0)
  assert.ok(Math.abs(backMain.y - .005) < .06)
  assert.ok(walk.pose.x > 39.4 && walk.pose.x < 41.3)
})

test('自适应 wetShader mirrorY、运河水着色器、mirrorPass 全层显隐、InstancedMesh 尺度守卫与彻底释放', t => {
  // Adaptive mirrorY uniform & vertical height fade in wetShader
  assert.match(wetShader.fragmentShader, /uniform\s+float\s+t,\s*walk,\s*mirrorY;/)
  assert.match(wetShader.fragmentShader, /abs\(vWorldPos\.y\s*-\s*mirrorY\)/)
  assert.match(wetShader.fragmentShader, /tierFade/)

  // Headless safety when home omits wetShader / mirrorY / riverReflection
  const headlessHome = makeHome()
  const mat = createWetMaterial(headlessHome, null, false)
  assert.equal(mat.uniforms.mirrorY.value, 0)
  mat.dispose()

  const scene = new T.Scene()
  const mirrorY = {value: 0}
  const riverReflection = {texture: new T.Texture()}
  const home = makeHome({mirrorY, riverReflection})
  const layout = createLayout(coreMainEntries, {terraced: true})
  const street = createStreet(scene, home, coreMainEntries, 'tsukimi', null, layout)

  const terrainNode = scene.getObjectByName('terrain')
  const canalNode = scene.getObjectByName('canal')
  const fabricNode = scene.getObjectByName('fabric')
  assert.ok(terrainNode, 'terrain scene group mounted')
  assert.ok(canalNode, 'canal scene group mounted')
  assert.ok(fabricNode, 'fabric scene group mounted')

  const [terrainGround, terrainObjects] = terrainNode.children
  const [canalGround, canalWater, canalObjects] = canalNode.children
  const [fabricGround, fabricObjects] = fabricNode.children
  assert.ok(terrainGround.children.length > 0)
  assert.ok(terrainObjects.children.length > 0)
  assert.ok(canalGround.children.length > 0)
  assert.equal(canalWater.children.length, 1)
  assert.ok(canalObjects.children.length > 0)

  // Water shader animates & switches mirror modes cleanly
  const waterMat = canalWater.children[0].material
  assert.equal(waterMat.fog, true)
  street.frame(3.5, dt, null, .72)
  assert.equal(waterMat.uniforms.uTime.value, 3.5)
  assert.ok(Math.abs(waterMat.uniforms.uRain.value - .72) < 1e-6)
  street.setReflectionMode({walking: false, mirrorY: 0})
  assert.equal(waterMat.uniforms.uMirror.value, riverReflection.texture)
  assert.equal(waterMat.uniforms.uMirrorMix.value, 1)
  street.setReflectionMode({walking: true, mirrorY: -2.4})
  assert.equal(waterMat.uniforms.uMirror.value, home.reflection.texture)
  assert.equal(waterMat.uniforms.uMirrorMix.value, 1)
  street.setReflectionMode({walking: true, mirrorY: 4.2})
  assert.equal(waterMat.uniforms.uMirrorMix.value, 0)

  // InstancedMesh runaway scale guard across terrain, canal, and fabric (max scale < 40)
  const m = new T.Matrix4(), pos = new T.Vector3(), quat = new T.Quaternion(), scale = new T.Vector3()
  let checkedInstances = 0
  for (const [label, root] of [['terrain', terrainNode], ['canal', canalNode], ['fabric', fabricNode]]) {
    root.traverse(node => {
      if (!node.isInstancedMesh) return
      for (let i = 0; i < node.count; i++) {
        node.getMatrixAt(i, m)
        m.decompose(pos, quat, scale)
        checkedInstances++
        assert.ok(scale.toArray().every(Number.isFinite), `${label} non-finite scale`)
        assert.ok(
          Math.max(Math.abs(scale.x), Math.abs(scale.y), Math.abs(scale.z)) < 40,
          `${label} InstancedMesh scale out of bounds: ${scale.toArray().join(',')}`
        )
      }
    })
  }
  assert.ok(checkedInstances > 100, 'verified hundreds of InstancedMesh instances: ' + checkedInstances)

  // mirrorPass(true) hides ALL reflective ground/water surfaces while keeping 3D objects visible
  street.mirrorPass(true)
  assert.equal(home.ground.visible, false)
  assert.equal(fabricGround.visible, false)
  assert.equal(terrainGround.visible, false)
  assert.equal(canalGround.visible, false)
  assert.equal(canalWater.visible, false)
  assert.equal(fabricObjects.visible, true)
  assert.equal(terrainObjects.visible, true)
  assert.equal(canalObjects.visible, true)

  // mirrorPass(false) restores all reflective surfaces
  street.mirrorPass(false)
  assert.equal(home.ground.visible, true)
  assert.equal(fabricGround.visible, true)
  assert.equal(terrainGround.visible, true)
  assert.equal(canalGround.visible, true)
  assert.equal(canalWater.visible, true)

  // Full disposal removes every scene node
  street.dispose()
  assert.equal(scene.children.length, 0)
})

test('实店目录加载于三层台地：所有既有实店入口、双闭环通道口畅通，groundHeightAt 精确连续', async t => {
  const realEntries = await Promise.all((await discoverShops(join(root, 'shops'))).map(async meta => {
    const source = await compileShop(meta)
    const {createShop} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))
    return {meta, factory: () => createShop}
  }))
  const {street} = mountTerracedTown(t, realEntries)

  // Every real shop entrance & both North/South loop mouths are clear
  for (const [x, z, label] of [
    [6.95, -7.5, '月见坂坡底入口'],
    [6.95, -16.0, '月见坂坡中'],
    [3.9, -16.0, '月见坂侧边暖灯阶梯'],
    [16.0, -13.0, '月见展望台前沿观景甲板'],
    [16.0, -28.0, '月见展望台甲板'],
    [42.5, -24.5, '小稻荷顶鸟居'],
    [42.5, -18.5, '石阶横丁中段鸟居'],
    [42.5, -16.0, '石阶横丁'],
    [8.0, 16.0, '雨庭与稻荷汤之间4m窄巷'],
    [8.0, 24.0, '西侧亲水石阶顶口'],
    [-3.1, 30.3, '1号复古石拱桥'],
    [16.0, 36.5, 'T-1 月见川畔亲水长廊'],
    [52.7, 30.3, '2号暖灯木栏步行桥'],
    [40.3, 24.0, '东侧河畔缓坡顶口']
  ]) {
    assert.equal(street.canWalk(x, z), true, `${label} (${x}, ${z}) 必须可通行`)
  }

  // groundHeightAt accuracy across all 3 tiers, slopes, extended overlook deck, and arched bridges
  assert.ok(Math.abs(street.groundHeightAt(6.95, 0) - .005) < .01)
  assert.ok(Math.abs(street.groundHeightAt(6.95, -16) - 2.105) < .01)
  assert.ok(Math.abs(street.groundHeightAt(16, -13) - 4.225) < .01)
  assert.ok(Math.abs(street.groundHeightAt(16, -28) - 4.225) < .01)
  assert.ok(Math.abs(street.groundHeightAt(16, -38) - 4.205) < .01)
  assert.ok(Math.abs(street.groundHeightAt(16, 25.5) - (-3.4)) < .01)
  assert.ok(Math.abs(street.groundHeightAt(-3.1, 30.3) - (-1.795)) < .01)
  assert.ok(Math.abs(street.groundHeightAt(52.7, 30.3) - (-1.845)) < .01)
  assert.ok(Math.abs(street.groundHeightAt(16, 42) - (-2.395)) < .01)
})

test('蓝图外合法的传统 position 店铺在三层台地城镇中按实际地块高程 y=0 出生并可正常步行进店', t => {
  const cases = [
    {id: 'south-legacy', lot: 10, position: {x: 2, z: 4}, facing: 'south', expectedX: 32, expectedZ: 71.55},
    {id: 'north-legacy', lot: 11, position: {x: 2, z: -4}, facing: 'north', expectedX: 32, expectedZ: -71.55},
    {id: 'west-legacy', lot: 12, position: {x: -2, z: 2}, facing: 'north', expectedX: -32, expectedZ: 24.45},
    {id: 'east-legacy', lot: 13, position: {x: 6, z: 2}, facing: 'north', expectedX: 96, expectedZ: 24.45}
  ]

  for (const c of cases) {
    const entries = [...coreMainEntries, shopEntry({id: c.id, lot: c.lot, position: c.position, facing: c.facing})]
    const {layout, street, walk, stepFrames} = mountTerracedTown(t, entries, c.id)

    // Out-of-blueprint legacy coordinates must never expand the terraced spine past blueprint bounds
    assert.equal(layout.activeMaxX, 3, `${c.id} must not expand activeMaxX`)
    const plot = layout.byLot.get(c.lot)
    assert.equal(plot.y, 0, `${c.id} plot.y should be 0`)
    assert.equal(layout.inSpine(c.position.x, c.position.z), false, `${c.id} is outside terraced spine`)

    // Spawn height & walkability must fall back to the actual flat lot elevation (0.005), NOT river/hill elevation!
    assert.equal(street.canWalk(c.expectedX, c.expectedZ), true, `${c.id} spawn (${c.expectedX}, ${c.expectedZ}) must be walkable`)
    assert.ok(
      Math.abs(street.groundHeightAt(c.expectedX, c.expectedZ) - .005) < .01,
      `${c.id} groundHeightAt should be 0.005, got ${street.groundHeightAt(c.expectedX, c.expectedZ)}`
    )
    assert.ok(Math.abs(walk.pose.x - c.expectedX) < .1, `${c.id} spawned at x=${walk.pose.x}`)
    assert.ok(Math.abs(walk.pose.z - c.expectedZ) < .1, `${c.id} spawned at z=${walk.pose.z}`)
    assert.ok(Math.abs(walk.pose.y - .005) < .05, `${c.id} spawned at y=${walk.pose.y} instead of 0.005`)

    // Step 60 Rapier frames in place & walk forward toward the shop door: must remain cleanly grounded at y >= 0!
    stepFrames(60, 0, 0)
    assert.ok(walk.pose.y > -.05 && walk.pose.y < .2, `${c.id} fell through floor after 60 frames: y=${walk.pose.y}`)
    const startDist = Math.hypot(walk.pose.x - plot.x, walk.pose.z - plot.z)
    stepFrames(90, 0, -1)
    const afterDist = Math.hypot(walk.pose.x - plot.x, walk.pose.z - plot.z)
    assert.ok(afterDist < startDist - 1.5, `${c.id} should walk smoothly toward storefront (${startDist.toFixed(2)} -> ${afterDist.toFixed(2)})`)
    assert.ok(walk.pose.y > -.05 && walk.pose.y < .3, `${c.id} stayed grounded while walking to shop: y=${walk.pose.y}`)
  }
})
