import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdir, mkdtemp, realpath, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename, dirname, join} from 'node:path'
import * as T from 'three'
import {
  TIERS, SLOTS, LANDMARKS, CELL_ROLES, DEFAULT_MAX_HEIGHT, CORE_MIN_X, CORE_MAX_X,
  slotById, slotAt, landmarkAt, cellRoleAt, resolvePlanAddress, resolveMaxHeight,
  validatePlanSlot, computeActiveMaxX
} from '../src/city/town-plan.js'
import {createLayout, address, SIDE, toWorld} from '../src/city/layout.js'
import {mountShop, SIDEWALK} from '../src/city/shop.js'
import {createStreet} from '../src/city/street.js'
import {wetShader} from '../src/city/wet-shader.js'
import {discoverShops} from '../scripts/catalog.mjs'
import {scaffoldShop} from '../scripts/new-shop.mjs'
import {createScope} from '../src/core/runtime.js'
import {initPhysics} from '../src/runtime/physics/index.js'
import {createWalk, updateStreet} from '../src/runtime/player/town.js'

await initPhysics()

async function tempShops(t) {
  const temp = await realpath(tmpdir())
  const dir = await mkdtemp(join(temp, 'town-plan-test-'))
  t.after(async () => {
    assert.equal(dirname(dir), temp)
    assert.ok(basename(dir).startsWith('town-plan-test-'))
    await rm(dir, {recursive: true, force: true})
  })
  const root = join(dir, 'shops')
  await mkdir(root)
  async function addShop(meta) {
    const folder = join(root, meta.id)
    await mkdir(folder, {recursive: true})
    await writeFile(join(folder, 'shop.json'), JSON.stringify(meta))
    await writeFile(join(folder, 'index.js'), 'export function createShop(){}')
    return folder
  }
  return {root, addShop}
}

function makeHome() {
  return {
    ground: new T.Group(),
    town: new T.Group(),
    city: new T.Group(),
    glowMap: new T.Texture(),
    reflection: {texture: new T.Texture()},
    clock: {value: 0},
    obstacles: [],
    store: {announce() {}}
  }
}

function shopEntry(meta, build = ctx => ctx.box(2, 1, 0, 1, 1, 1, 0)) {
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

test('蓝图主规划包含完整 27 个唯一槽位、3 层台地与 22 处零冲突地标', () => {
  assert.equal(SLOTS.length, 27)
  assert.equal(LANDMARKS.length, 22)
  assert.equal(CELL_ROLES.size, 49)
  assert.equal(DEFAULT_MAX_HEIGHT, 7)
  assert.equal(CORE_MIN_X, -1)
  assert.equal(CORE_MAX_X, 3)

  assert.deepEqual(
    [TIERS.hill.elevation, TIERS.main.elevation, TIERS.river.elevation, TIERS.river.waterY],
    [4.2, 0.0, -2.4, -3.4]
  )
  assert.deepEqual(
    [TIERS.hill.frontage, TIERS.main.frontage, TIERS.river.frontage],
    ['stone', 'asphalt', 'waterfront']
  )

  const ids = new Set()
  const coords = new Set()
  for (const slot of SLOTS) {
    assert.ok(!ids.has(slot.id), 'duplicate slot id ' + slot.id)
    ids.add(slot.id)
    const coord = slot.position.x + ',' + slot.position.z
    assert.ok(!coords.has(coord), 'duplicate slot coord ' + coord)
    coords.add(coord)
    assert.equal(slotById(slot.id), slot)
    assert.equal(slotAt(slot.position.x, slot.position.z), slot)
    assert.equal(landmarkAt(slot.position.x, slot.position.z), null)
    assert.equal(cellRoleAt(slot.position.x, slot.position.z).kind, 'slot')
    assert.ok(TIERS[slot.tier], 'valid tier for ' + slot.id)
    assert.equal(slot.elevation, TIERS[slot.tier].elevation)
    assert.equal(slot.frontage, TIERS[slot.tier].frontage)
  }

  // Sightline corridor 7m caps vs taller 10.5m / 12.0m slots
  assert.equal(slotById('main-n0').maxHeight, 7.0)
  assert.equal(slotById('main-n0').reserved, 'tsukimi')
  assert.equal(slotById('main-n1').maxHeight, 7.0)
  assert.equal(slotById('main-s1').maxHeight, 7.0)
  assert.equal(slotById('main-n2').maxHeight, 10.5)
  assert.equal(slotById('main-s0').maxHeight, 10.5)
  assert.equal(slotById('hill-n0').maxHeight, 12.0)
  assert.equal(slotById('hill-s2').maxHeight, 10.5)
  assert.equal(slotById('river-0').maxHeight, 10.5)

  // Every cell in x = -1..5, z = -3..3 is accounted for and landmarks never collide with slots
  for (let z = -3; z <= 3; z++) {
    for (let x = -1; x <= 5; x++) {
      const role = cellRoleAt(x, z)
      assert.ok(role, `missing role at (${x}, ${z})`)
      const s = slotAt(x, z), l = landmarkAt(x, z)
      assert.notEqual(!!s, !!l, `cell (${x}, ${z}) must be either slot or landmark`)
    }
  }

  // Key fixed landmarks
  assert.equal(landmarkAt(-1, 0).role, 'fumikiri')
  assert.equal(landmarkAt(-1, 1).role, 'station')
  assert.equal(landmarkAt(0, -1).role, 'slope-main')
  assert.equal(landmarkAt(1, -2).role, 'overlook')
  assert.equal(landmarkAt(3, -1).role, 'stair-alley')
  assert.equal(landmarkAt(3, -2).role, 'torii-exit')
  assert.equal(landmarkAt(0, 2).role, 'bridge-stone')
  assert.equal(landmarkAt(3, 2).role, 'bridge-wood')
})

test('catalog.mjs 与 layout.js 校验 slot、ambientGlow、保留槽位及坐标朝向冲突', async t => {
  const {root, addShop} = await tempShops(t)
  const base = {apiVersion: 1, id: 'books', name: '月见古书店', author: 'alice', lot: 6, indoor: [-4, -5, 4, 1]}

  await addShop({...base, slot: 'hill-n2', ambientGlow: '#ffb566'})
  const found = await discoverShops(root)
  assert.equal(found.length, 1)
  assert.equal(found[0].slot, 'hill-n2')
  assert.equal(found[0].ambientGlow, '#ffb566')

  const layout = createLayout(found.map(meta => ({meta})))
  const plot = layout.byLot.get(6)
  assert.equal(plot.slot, 'hill-n2')
  assert.equal(plot.col, 2)
  assert.equal(plot.row, -3)
  assert.equal(plot.facing, 'south')
  assert.equal(plot.tier, 'hill')
  assert.equal(plot.elevation, 4.2)
  assert.equal(plot.y, 4.2) // Phase 2 activates terrace elevation on plot.y
  assert.equal(plot.frontage, 'stone')
  assert.equal(plot.maxHeight, 12.0)
  assert.equal(plot.ambientGlow, '#ffb566')

  // Short 3-digit hex ambientGlow is also valid
  await addShop({...base, slot: 'hill-n2', ambientGlow: '#fa6'})
  assert.equal((await discoverShops(root)).length, 1)

  // Invalid slot, reserved main-n0, mismatching position/facing, invalid ambientGlow
  const badCases = [
    [{slot: 'non-existent'}, /蓝图槽位/],
    [{slot: 'main-n0'}, /保留给 tsukimi/],
    [{slot: 'hill-n2', position: {x: 3, z: -3}}, /不一致/],
    [{slot: 'hill-n2', facing: 'north'}, /冲突/],
    [{slot: 'hill-n2', ambientGlow: 'orange'}, /ambientGlow/],
    [{slot: 'hill-n2', ambientGlow: '#12345'}, /ambientGlow/],
    [{slot: 'hill-n2', span: [3, 1]}, /span/],
    [{slot: 'hill-n2', span: [1, 2]}, /span/]
  ]
  for (const [override, regex] of badCases) {
    await addShop({...base, ...override})
    await assert.rejects(discoverShops(root), regex)
  }

  // validatePlanSlot & resolvePlanAddress direct checks
  assert.throws(() => validatePlanSlot({id: 'x', slot: ''}), /slot/)
  const resolved = resolvePlanAddress({id: 'r', lot: 9, slot: 'river-3'})
  assert.deepEqual(resolved.position, {x: 3, z: 3})
  assert.equal(resolved.facing, 'north')
})

test('span: [2, 1] 双格铺位占位、碰撞去重、扩展建筑红线、室内校验与跨格步行', async t => {
  const {root, addShop} = await tempShops(t)
  // Valid 2-cell shop on hill-n2 -> occupies (2,-3) and (3,-3)
  const wideMeta = {
    apiVersion: 1, id: 'wide-hall', name: '月见画廊', author: 'bob',
    lot: 8, slot: 'hill-n2', span: [2, 1], indoor: [-5, -5, 20, 1.5]
  }
  await addShop(wideMeta)
  const discovered = await discoverShops(root)
  assert.equal(discovered.length, 1)

  // Indoor exceeding 22m must fail
  await addShop({...wideMeta, indoor: [-5, -5, 22.5, 1.5]})
  await assert.rejects(discoverShops(root), /indoor/)

  // Restore valid wide shop, then add a conflicting neighbor on hill-n3 (3,-3)
  await addShop(wideMeta)
  await addShop({apiVersion: 1, id: 'clash', name: '冲突店', author: 'bob', lot: 9, slot: 'hill-n3', indoor: [-3, -4, 3, 1]})
  await assert.rejects(discoverShops(root), /坐标重复/)

  // Reject span extending onto a landmark (hill-s2 faces north -> local +X is (1,-2) overlook)
  assert.throws(() => address({id: 'bad-landmark', lot: 10, slot: 'hill-s2', span: [2, 1]}), /固定地标/)
  // Reject span extending off the blueprint grid (main-n5 faces south -> local +X is (6,0))
  assert.throws(() => address({id: 'bad-edge', lot: 11, slot: 'main-n5', span: [2, 1]}), /蓝图槽位/)
  // Reject span extending onto reserved main-n0 (none faces into it except main-n0 itself, check main-s0 facing north -> (-1,1) station)
  assert.throws(() => address({id: 'bad-station', lot: 12, slot: 'main-s0', span: [2, 1]}), /固定地标/)

  // Mount wide shop in shop.js: allows box & block in X in [-6, 22], rejects > 22
  const wideShop = mountShop(wideMeta, ctx => {
    ctx.box(16, 1, -2, 4, 2, 2, 0x334466, {solid: true})
    ctx.cuboid(18, 1, 0, 2, 2, 2)
  }, () => {})
  assert.equal(wideShop.accessible(0, 0), true)
  assert.equal(wideShop.accessible(16, -2), false)
  assert.equal(wideShop.accessible(16, 1), true)
  wideShop.dispose()

  assert.throws(() => mountShop(wideMeta, ctx => {
    ctx.box(22, 1, 0, 2, 2, 2, 0) // max.x = 23 > 22.001
  }, () => {}), /超出/)

  // Full street + Rapier walk across both cells of a span: [2, 1] shop
  const wideEntry = shopEntry({
    id: 'wide-hall', lot: 8, slot: 'main-n2', span: [2, 1], indoor: [-5, -5, 20, 1.5]
  }, ctx => {
    ctx.box(16, 1, -3, 3, 2, 1, 0x445577, {solid: true})
  })
  const scene = new T.Scene(), home = makeHome()
  const layout = createLayout([wideEntry])
  const plot = layout.byLot.get(8)
  assert.deepEqual(plot.occupiedCells, [{col: 2, row: 0}, {col: 3, row: 0}])
  assert.equal(layout.at(2, 0), plot)
  assert.equal(layout.at(3, 0), plot)
  // Vacant gaps must NOT overlap either cell of the 2-cell shop
  for (const {col, row} of plot.occupiedCells) {
    const overlaps = layout.gaps.filter(g => Math.abs(col * SIDE - g.x) < g.w * 8 && Math.abs(row * SIDE - g.z) < g.d * 8)
    assert.equal(overlaps.length, 0)
  }

  const street = createStreet(scene, home, [wideEntry], 'wide-hall', null, layout)
  const owner = createScope('wide-walk')
  const walk = createWalk(owner, street, home)
  t.after(() => { owner.dispose(); street.dispose(); assert.equal(scene.children.length, 0) })

  // Walk onto sidewalk and eastward into cell 2 of the wide shop
  const p2 = toWorld(plot, 16, 1)
  assert.equal(street.canWalk(p2.x, p2.z), true)
  const blocked = toWorld(plot, 16, -3)
  assert.equal(street.canWalk(blocked.x, blocked.z), false)

  let time = 0
  for (let i = 0; i < 120; i++) {
    updateStreet(street, walk, {dt: 1 / 60, time: time += 1 / 60, rain: 0})
    walk.update({dt: 1 / 60}, {x: 1, z: 0})
  }
  assert.ok(walk.pose.x > 2 * SIDE + 2, 'player walked toward cell 2: ' + walk.pose.x)
  assert.equal(street.lot, 8)
})

test('分区限高按蓝图槽位生效：视廊 7m 禁超高，10.5m 与 12m 槽位允许高层并拦截超限', () => {
  const tallBuild = h => ctx => ctx.box(0, h / 2, -2, 2, h, 2, 0x334455)

  // Sightline slot main-n1 (7.0m cap): 6.5m allowed, 8.0m blocked
  const sightMeta = {apiVersion: 1, id: 'sight', lot: 1, slot: 'main-n1', indoor: [-3, -4, 3, 1]}
  assert.equal(resolveMaxHeight(sightMeta), 7.0)
  const okSight = mountShop(sightMeta, tallBuild(6.5), () => {})
  okSight.dispose()
  assert.throws(() => mountShop(sightMeta, tallBuild(8.0), () => {}), /超出/)

  // Regular T0 slot main-n2 (10.5m cap): 10.0m allowed, 11.0m blocked
  const mainMeta = {apiVersion: 1, id: 'tower', lot: 2, slot: 'main-n2', indoor: [-3, -4, 3, 1]}
  assert.equal(resolveMaxHeight(mainMeta), 10.5)
  const okMain = mountShop(mainMeta, tallBuild(10.0), () => {})
  okMain.dispose()
  assert.throws(() => mountShop(mainMeta, tallBuild(11.0), () => {}), /超出/)

  // T+1 north slot hill-n0 (12.0m cap): 11.8m allowed, 12.4m blocked
  const hillMeta = {apiVersion: 1, id: 'peak', lot: 6, slot: 'hill-n0', indoor: [-3, -4, 3, 1]}
  assert.equal(resolveMaxHeight(hillMeta), 12.0)
  const okHill = mountShop(hillMeta, tallBuild(11.8), () => {})
  okHill.dispose()
  assert.throws(() => mountShop(hillMeta, tallBuild(12.4), () => {}), /超出/)

  // 2-cell shop spanning a 7m sightline slot (main-s2 -> main-s1) inherits the stricter 7.0m cap
  const spanSightMeta = {apiVersion: 1, id: 'span-sight', lot: 5, slot: 'main-s2', span: [2, 1], indoor: [-3, -4, 18, 1]}
  assert.equal(resolveMaxHeight(spanSightMeta), 7.0)
  assert.throws(() => mountShop(spanSightMeta, tallBuild(8.0), () => {}), /超出/)
})

test('四邻接拓扑、0 号交叉口识别与东翼弹性 activeMaxX 跳跃认领', () => {
  const entries = [
    shopEntry({id: 'n1', lot: 1, slot: 'main-n1'}),
    shopEntry({id: 'n2', lot: 2, slot: 'main-n2'}),
    shopEntry({id: 's0', lot: 3, slot: 'main-s0'}),
    shopEntry({id: 's1', lot: 4, slot: 'main-s1'}),
    shopEntry({id: 's2', lot: 5, slot: 'main-s2'})
  ]
  const layout = createLayout(entries)
  assert.equal(layout.activeMaxX, 3) // Minimum active core x = -1..3

  const p0 = layout.byLot.get(0)
  const p1 = layout.byLot.get(1)
  const p2 = layout.byLot.get(2)
  const p3 = layout.byLot.get(3)
  const p4 = layout.byLot.get(4)

  // Lot 0 faces south across street to (0,1), east edge is cross-street to (1,0)
  assert.equal(p0.edges.front, 'facing-street')
  assert.equal(p0.edges.south, 'facing-street')
  assert.equal(p0.edges.east, 'cross-street')
  assert.equal(p0.edges.right, 'cross-street')
  assert.equal(p0.neighbors.south, p3)
  assert.equal(p0.corners.se.plot, p4)

  // (1,0) has cross-street on left (Lot 0 east road), same-side on right ((2,0)), facing-street in front ((1,1))
  assert.equal(p1.edges.left, 'cross-street')
  assert.equal(p1.edges.right, 'same-side')
  assert.equal(p1.edges.front, 'facing-street')
  assert.equal(p2.edges.left, 'same-side')
  assert.equal(p2.edges.right, 'outer-edge')

  // South row (0,1) <-> (1,1) <-> (2,1) all face north => same-side continuous sidewalk
  assert.equal(p3.edges.front, 'facing-street')
  assert.equal(p3.edges.left, 'same-side') // facing north: local left is world east
  assert.equal(p4.edges.right, 'same-side')
  assert.equal(p4.edges.left, 'same-side')

  // Jump-claim x = 5 expands activeMaxX to 5 even when x = 3, 4 are empty
  const jumped = createLayout([...entries, shopEntry({id: 'east-jump', lot: 10, slot: 'hill-n5'})])
  assert.equal(jumped.activeMaxX, 5)
  assert.equal(computeActiveMaxX(jumped.byLot.values()), 5)
})

test('World-Space wetShader、street-fabric 挂载、mirrorPass 显隐切换与 dispose 彻底清理', () => {
  assert.equal(wetShader.fog, true)
  assert.match(wetShader.vertexShader, /vWorldPos/)
  assert.match(wetShader.fragmentShader, /vWorldPos\.xz/)
  assert.match(wetShader.fragmentShader, /#include <fog_fragment>/)

  const entries = [
    shopEntry({id: 'n1', lot: 1, slot: 'main-n1', ambientGlow: '#66d9ff'}),
    shopEntry({id: 'n2', lot: 2, slot: 'main-n2'}),
    shopEntry({id: 's0', lot: 3, slot: 'main-s0'}),
    shopEntry({id: 's1', lot: 4, slot: 'main-s1'}),
    shopEntry({id: 's2', lot: 5, slot: 'main-s2'})
  ]
  const scene = new T.Scene()
  const home = makeHome()
  const street = createStreet(scene, home, entries)

  const fabric = scene.getObjectByName('fabric')
  assert.ok(fabric, 'fabric scene node should be mounted')
  assert.equal(fabric.children.length, 2, 'fabric separates reflective ground and 3D street objects')
  const [fabricGround, fabricObjects] = fabric.children
  assert.ok(fabricGround.children.length > 0, 'fabricGround contains shared road markings/Scramble/grates')
  assert.ok(fabricObjects.children.length > 0, 'fabricObjects contains utility poles/catenary wires/lanterns')

  // Guard every fabric mesh (including InstancedMesh instances) against runaway scale/bounds
  const mat = new T.Matrix4(), pos = new T.Vector3(), quat = new T.Quaternion(), scale = new T.Vector3()
  fabric.traverse(node => {
    if (!node.isInstancedMesh) return
    for (let i = 0; i < node.count; i++) {
      node.getMatrixAt(i, mat)
      mat.decompose(pos, quat, scale)
      assert.ok(Math.max(Math.abs(scale.x), Math.abs(scale.y), Math.abs(scale.z)) < 40,
        'fabric instance scale out of bounds: ' + scale.toArray().join(','))
    }
  })

  // mirrorPass(true) must hide fabricGround, home.ground, and all shop grounds while keeping 3D objects visible
  street.mirrorPass(true)
  assert.equal(fabricGround.visible, false)
  assert.equal(fabricObjects.visible, true)
  assert.equal(home.ground.visible, false)
  for (const {meta} of entries) {
    const lotRoot = scene.getObjectByName('lot:' + meta.lot)
    assert.equal(lotRoot.children[0].visible, false, 'shop ground hidden in mirror pass')
    assert.equal(lotRoot.children[1].visible, true, 'shop objects visible in mirror pass')
  }

  // mirrorPass(false) must restore all ground layers
  street.mirrorPass(false)
  assert.equal(fabricGround.visible, true)
  assert.equal(home.ground.visible, true)
  for (const {meta} of entries) {
    const lotRoot = scene.getObjectByName('lot:' + meta.lot)
    assert.equal(lotRoot.children[0].visible, true, 'shop ground restored after mirror pass')
  }

  street.dispose()
  assert.equal(scene.children.length, 0, 'dispose must remove all street, shop, vacant, and fabric nodes')
})

test('仅用传统 position（未声明 slot）也不得占用固定地标，含主格与宽铺扩展格', async t => {
  // Primary cell on fixed landmarks without declaring slot must be rejected in terraced mode
  assert.throws(
    () => createLayout([shopEntry({id: 'on-slope', lot: 10, position: {x: 0, z: -1}})], {terraced: true}),
    /固定地标.*月见坂主坡道/
  )
  assert.throws(
    () => createLayout([shopEntry({id: 'on-crossing', lot: 10, position: {x: -1, z: 0}})], {terraced: true}),
    /固定地标.*江之电复古踏切/
  )
  assert.throws(
    () => createLayout([shopEntry({id: 'on-canal', lot: 10, position: {x: 1, z: 2}})], {terraced: true}),
    /固定地标.*月见川/
  )
  // Wide span hitting a fixed landmark even when primary cell is outside blueprint or omits slot
  assert.throws(
    () => createLayout([shopEntry({
      id: 'west-span-rail', lot: 11, position: {x: -2, z: 0}, facing: 'south', span: [2, 1], indoor: [-3, -4, 18, 1]
    })], {terraced: true}),
    /span 扩展地块.*固定地标.*江之电复古踏切/
  )
  assert.throws(
    () => createLayout([shopEntry({
      id: 'hill-span-overlook', lot: 12, position: {x: 2, z: -2}, facing: 'north', span: [2, 1], indoor: [-3, -4, 18, 1]
    })], {terraced: true}),
    /span 扩展地块.*固定地标.*月见展望台/
  )

  // discoverShops & scaffoldShop must also reject position-only v1 shops landing on fixed landmarks
  const {root, addShop} = await tempShops(t)
  await assert.rejects(
    scaffoldShop(root, 'slope-squatter', 10, {position: {x: 0, z: -1}}),
    /固定地标.*月见坂主坡道/
  )
  await addShop({apiVersion: 1, id: 'slope-squatter', name: '坡道占道店', author: '测试', lot: 10, position: {x: 0, z: -1}, indoor: [-3, -4, 3, 1]})
  await assert.rejects(discoverShops(root), /固定地标.*月见坂主坡道/)
})
