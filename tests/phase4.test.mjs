import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, realpath, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename, dirname, join} from 'node:path'
import * as T from 'three'
import {SLOTS} from '../src/city/town-plan.js'
import {createLayout, SIDE} from '../src/city/layout.js'
import {createFlight, DISTRICTS} from '../src/city/overview.js'
import {createStreet} from '../src/city/street.js'
import {createEnvironment} from '../src/render/environment.js'
import {SIGNPOST_HUBS} from '../src/city/signposts.js'
import {createScope} from '../src/core/runtime.js'
import {initPhysics} from '../src/runtime/physics/index.js'
import {createWalk, updateStreet} from '../src/runtime/player/town.js'
import {discoverShops} from '../scripts/catalog.mjs'
import {buildTownMapData, formatTownMap, loadTownMap} from '../scripts/town-map.mjs'
import {parseShopArgs, scaffoldShop} from '../scripts/new-shop.mjs'
import {compileTown} from '../scripts/build.mjs'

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

function buildFull27Entries(makeFactory = () => ctx => ctx.box(2, 1.5, -2, 2, 3, 2, 0x445577)) {
  const entries = []
  let lot = 1
  for (const slot of SLOTS) {
    if (slot.reserved) continue
    const id = 'shop-' + slot.id
    entries.push({
      meta: {
        apiVersion: 1,
        id,
        name: '店 ' + slot.id,
        author: '测试',
        lot: lot++,
        slot: slot.id,
        indoor: [-3, -4, 3, 1]
      },
      factory: () => makeFactory(id, slot)
    })
  }
  return entries
}

function assertInstancedScaleGuard(root, label, limit = 40) {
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
      assert.ok(maxAxis < limit, `${label} InstancedMesh scale ${maxAxis.toFixed(2)} >= ${limit}`)
    }
  })
  return count
}

async function temporaryShops(t) {
  const temp = await realpath(tmpdir())
  const root = await mkdtemp(join(temp, 'town-phase4-'))
  t.after(async () => {
    assert.equal(dirname(root), temp)
    assert.ok(basename(root).startsWith('town-phase4-'))
    await rm(root, {recursive: true, force: true})
  })
  return root
}

test('C2 东翼超市独立于认领格，横竖屏能找到门面和货台，旧地址优先',()=>{
  for(const entries of [coreMainEntries,buildFull27Entries()]){
    const layout=createLayout(entries,{terraced:true})
    const site=layout.market
    assert.equal(site.minX,(layout.activeMaxX+.5)*SIDE)
    assert.equal(layout.byLot.has(site.lot),false)
    assert.equal(layout.atWorld(site.x+26,site.z),site)
    assert.equal(layout.atWorld(site.maxX+.01,site.z),null)
    assert.equal(layout.atWorld(site.x,-9),layout.hillside)
    assert.equal(layout.atWorld(layout.hillside.maxX,-9),null)
    assert.equal(layout.lookup('district:chikyuya'),layout.hillside)
    assert.equal(layout.byLot.has(layout.hillside.lot),false)
    const f=createFlight(entries,site.id,{matches:true},layout)
    for(const [w,h] of [[390,844],[1366,768],[2120,702]]){
      f.resize(w,h)
      f.goTo(site.id)
      assert.equal(f.lot,site.lot)
      const visible=(x,y,z)=>{
        f.camera.updateMatrixWorld()
        const p=new T.Vector3(x,y,z).project(f.camera)
        assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1)
      }
      for(const z of [-3.5,19.5])visible(site.x,7.85,z)
      f.inspect('back')
      visible(site.x+15.5,1.6,14.63)
      f.goTo('district:chikyuya')
      assert.equal(f.lot,layout.hillside.lot)
      visible(layout.hillside.x,13.6,-24)
      visible(layout.hillside.x,4.385,-29.8)
      f.goTo(null)
      for(const x of [layout.minX-8,site.maxX])visible(x,1,8)
    }
  }
  const legacy=shopEntry({id:'beyond',lot:15,position:{x:7,z:0},facing:'south'})
  const layout=createLayout([legacy],{terraced:true})
  assert.equal(layout.market,null)
  assert.equal(layout.hillside,null)
  assert.equal(layout.at(7,0).id,'beyond')
})

test('自由低空飞行按最近地界落地，东翼扩建后仍覆盖完整的超市与山坡',t=>{
  for(const extra of [[],[shopEntry({id:'east',lot:7,slot:'hill-n5'})]]){
    const entries=[...coreMainEntries,shopEntry({id:'wide',lot:6,slot:'hill-n2',span:[2,1]}),...extra]
    const layout=createLayout(entries,{terraced:true})
    const {market,hillside}=layout
    const f=createFlight(entries,null,{matches:true},layout)
    f.resize(1280,720)
    function aim(x,z,dx,dz,target){
      f.camera.position.set(x,1.7,z)
      f.camera.lookAt(x+dx,1.7,z+dz)
      f.look(0,0)
      assert.equal(f.selection,target.id,'camera '+[x,z,dx,dz])
      assert.equal(f.lot,target.lot)
    }
    aim(market.minX-1,8,1,0,market)
    if(!extra.length){
      const home=makeHome(),owner=createScope('east-landing')
      const street=createStreet(new T.Scene(),home,entries,null,null,layout)
      t.after(()=>{owner.dispose();street.dispose()})
      street.setLot(f.lot)
      const {pose}=createWalk(owner,street,home)
      assert.deepEqual([pose.x,pose.z],[market.spawn.x,market.spawn.z])
    }
    aim(market.maxX-1,0,-1,0,market)
    aim(market.minX-1,-8,1,0,market)
    aim(market.minX-1,-8.1,1,0,hillside)
    aim(hillside.maxX-1,-48,-1,0,hillside)
    aim(hillside.maxX+1,-45,0,1,market)
    aim(48,-48,1,0,layout.byLot.get(6))
    aim(16,0,1,0,layout.byLot.get(1))
  }
})

test('Phase 4.1 立体片区机位、多视角店铺检查、span [2,1] 宽铺取景与 27 店满载导航', () => {
  assert.deepEqual(DISTRICTS.map(d => d.id), ['district:hill', 'district:main', 'district:river', 'district:coast'])

  const wideEntries = [
    ...coreMainEntries,
    shopEntry({id: 'hill-wide', lot: 6, slot: 'hill-n0', span: [2, 1], indoor: [-3, -4, 19, 1]}),
    shopEntry({id: 'river-bar', lot: 7, slot: 'river-0'})
  ]
  const layout = createLayout(wideEntries, {terraced: true})
  const reduced = {matches: true}
  const f = createFlight(wideEntries, null, reduced, layout)
  f.resize(1440, 900)
  assert.equal(f.districts, DISTRICTS)
  assert.equal(f.selection, 'overview')
  assert.equal(f.inspectAngle, 'front')

  // District presets frame their respective elevations & bounds cleanly
  const poses = {}
  for (const d of DISTRICTS) {
    f.goTo(d.id)
    assert.equal(f.selection, d.id)
    assert.equal(f.inspectAngle, 'front')
    assert.ok(Number.isFinite(f.lot) && layout.byLot.has(f.lot), `${d.id} returns a valid lot`)
    poses[d.id] = {pos: f.camera.position.clone(), yaw: f.camera.rotation.y, pitch: f.camera.rotation.x}
  }
  assert.ok(poses['district:hill'].pos.y > poses['district:main'].pos.y, 'hill camera higher than main')
  assert.ok(poses['district:river'].pos.z > poses['district:main'].pos.z, 'river camera further south than main')
  assert.ok(poses['district:hill'].pos.z < poses['district:main'].pos.z, 'hill camera further north than main')

  // Multi-view shop inspection: front / back / roof / side
  const wideShop = f.shops.find(s => s.id === 'hill-wide')
  const widePlot = layout.byLot.get(wideShop.lot)
  const anglePoses = {}
  for (const angle of ['front', 'back', 'roof', 'side']) {
    f.inspect(angle, wideShop)
    assert.equal(f.selection, 'hill-wide')
    assert.equal(f.inspectAngle, angle)
    anglePoses[angle] = {pos: f.camera.position.clone(), pitch: f.camera.rotation.x}
    // Both cells of the 2x1 wide shop must fit inside the camera frustum!
    f.camera.updateMatrixWorld()
    for (const cell of widePlot.occupiedCells) {
      const center = new T.Vector3(cell.col * SIDE, widePlot.y + 2, cell.row * SIDE).project(f.camera)
      assert.ok(Math.abs(center.x) < .95 && Math.abs(center.y) < .95 && Math.abs(center.z) < 1,
        `wide shop cell (${cell.col},${cell.row}) visible in ${angle} view`)
    }
  }
  assert.ok(anglePoses.front.pos.z > widePlot.z && anglePoses.back.pos.z < widePlot.z, 'back view moves behind shop')
  assert.ok(anglePoses.roof.pitch < -1.0 && anglePoses.roof.pos.y > anglePoses.front.pos.y, 'roof view looks steeply down')
  assert.ok(anglePoses.side.pos.distanceTo(anglePoses.front.pos) > 5, 'side view moves to side flank')

  // Switching back to overview resets inspectAngle
  f.goTo(null)
  assert.equal(f.selection, 'overview')
  assert.equal(f.inspectAngle, 'front')

  // A portrait visit must not leave a larger zoom range on a wide display.
  f.resize(390,844)
  f.resize(1800,670)
  const altitude=f.camera.position.y
  for(let i=0;i<240;i++)f.update(dt,{y:1,boost:true})
  assert.ok(f.camera.position.y>altitude && f.camera.position.y<altitude*1.25)

  // Smooth animated flight (reducedMotion = false) works cleanly for districts & inspect
  const smooth = createFlight(buildFull27Entries(), null, {matches: false}, createLayout(buildFull27Entries(), {terraced: true}))
  smooth.resize(1280, 720)
  assert.equal(smooth.shops.length, 27)
  smooth.goTo('district:river')
  for (let i = 0; i < 120; i++) smooth.update(dt)
  assert.equal(smooth.selection, 'district:river')
  const riverLot = smooth.lot
  assert.equal(smooth.shops.find(s => s.lot === riverLot) != null, true)
  smooth.inspect('roof')
  assert.equal(smooth.inspectAngle, 'roof')
  for (let i = 0; i < 120; i++) smooth.update(dt)
  assert.ok(smooth.camera.rotation.x < -1.0)
})

test('Phase 4.2 四处街景案内站牌拾取、镜像反射隔离与真实 Rapier 跨层快传闭环', t => {
  assert.equal(SIGNPOST_HUBS.length, 4)
  const openedHubs = []
  const scene = new T.Scene()
  const home = makeHome({openSignpost: hub => openedHubs.push(hub.id)})
  const layout = createLayout(coreMainEntries, {terraced: true})
  const street = createStreet(scene, home, coreMainEntries, 'tsukimi', null, layout)
  const owner = createScope('signpost-walk')
  const walk = createWalk(owner, street, home)

  t.after(() => {
    owner.dispose()
    street.dispose()
    assert.equal(scene.children.length, 0, 'street.dispose must empty scene completely')
  })

  // InstancedMesh scale guard across entire terraced scene including signposts
  const instances = assertInstancedScaleGuard(scene, 'phase4-scene', 40)
  assert.ok(instances > 100)
  assert.equal(street.signposts.targets.length, SIGNPOST_HUBS.length)

  // MirrorPass: signpost meshes remain visible in reflections while ground hides
  const firstSignMesh = street.signposts.targets[0].meshes[0]
  street.mirrorPass(true)
  assert.equal(firstSignMesh.visible, true, 'signpost boards stay visible in wet reflections')
  assert.equal(home.ground.visible, false, 'ground hidden during mirror pass')
  street.mirrorPass(false)
  assert.equal(firstSignMesh.visible, true)

  // Raycast pick hits each signpost board from walking distance and invokes openSignpost
  const cam = new T.PerspectiveCamera(66, 1, .035, 100)
  for (const hub of SIGNPOST_HUBS) {
    const {x, y, z} = hub.signPos
    // Position camera 2.4m in front of each signpost along its normal
    const nx = Math.sin(hub.signYaw), nz = Math.cos(hub.signYaw)
    cam.position.set(x + nx * 2.4, y + 1.5, z + nz * 2.4)
    cam.lookAt(x, y + 1.48, z)
    cam.updateMatrixWorld()
    const hit = street.pick(cam, 0, 0)
    assert.ok(hit, `street.pick must hit signpost ${hub.id}`)
    assert.equal(hit.kind, 'signpost')
    assert.equal(hit.hubId, hub.id)
    street.action(hit)
  }
  assert.deepEqual(openedHubs, ['station', 'seaside', 'overlook', 'canal'])

  // Real Rapier physics fast-travel round-trip: station (0m) -> overlook (+4.2m) -> canal (-2.4m) -> station (0m)
  let time = 0
  const sequence = ['station', 'seaside', 'overlook', 'canal', 'station']
  for (const hubId of sequence) {
    const hub = SIGNPOST_HUBS.find(h => h.id === hubId)
    assert.equal(street.canWalk(hub.spawn.x, hub.spawn.z), true, `${hubId} spawn must be walkable`)
    walk.teleport(hub.spawn.x, hub.spawn.z, hub.spawn.yaw)
    for (let i = 0; i < 60; i++) {
      updateStreet(street, walk, {dt, time: time += dt, rain: .8})
      walk.update({dt}, {x: 0, z: 0})
    }
    assert.ok(
      Math.abs(walk.pose.y - hub.elevation) < .15,
      `after 60 physics frames at ${hubId}, expected y ≈ ${hub.elevation}, got ${walk.pose.y.toFixed(3)}`
    )
    assert.ok(
      Math.hypot(walk.pose.x - hub.spawn.x, walk.pose.z - hub.spawn.z) < .15,
      `player stays steady at ${hubId} spawn`
    )
  }
})

test('27 个铺位同享只读天气，切换环境不重建店铺，旧主机可不提供', () => {
  for(const environment of [null,createEnvironment('day')]){
    const scene=new T.Scene(),received=[],released=[]
    const entries=buildFull27Entries(id=>ctx=>{
      received.push(ctx.weather)
      ctx.box(2,1.5,-2,2,3,2,0x445577)
      ctx.onDispose(()=>released.push(id))
    })
    const layout=createLayout(entries,{terraced:true})
    const street=createStreet(scene,makeHome({environment}),entries,null,null,layout)
    try{
      assert.equal(received.length,SLOTS.length-1)
      if(environment){
        const snapshot=received[0]
        assert.deepEqual(Object.keys(snapshot).sort(),['daylight','rain','wetness'])
        assert.throws(()=>{snapshot.rain=.8},TypeError)
        assert.equal(snapshot.daylight,1)
        for(const id of ['rain','after','night','day']){
          environment.select(id)
          street.frame(3,dt,null,environment.weather.rain)
          assert.ok(received.every(w=>w===snapshot&&w.wetness===environment.profile.wet&&w.rain===environment.profile.rain))
          assert.equal(received.length,entries.length)
        }
      }else assert.ok(received.every(w=>w===undefined))
    }finally{
      street.dispose()
    }
    assert.equal(new Set(released).size,entries.length)
    assert.equal(scene.children.length,0)
  }
})

test('Phase 4.3 27 店铺满载远距降频（> 45m）：近店每帧更新，远店每 4 帧合算 dt 且无错漏', t => {
  const stats = new Map()
  const entries = buildFull27Entries(id => {
    stats.set(id, {calls: 0, totalDt: 0})
    return ctx => {
      ctx.box(2, 1.5, -2, 2, 3, 2, 0x445577)
      return {
        update({dt: stepDt}) {
          const rec = stats.get(id)
          rec.calls++
          rec.totalDt += stepDt
        }
      }
    }
  })

  const scene = new T.Scene()
  const home = makeHome()
  const layout = createLayout(entries, {terraced: true})
  const street = createStreet(scene, home, entries, 'tsukimi', null, layout)
  t.after(() => {
    street.dispose()
    assert.equal(scene.children.length, 0)
  })

  // Walker standing at Lot 0 (0, 0, 0) for 20 frames
  const walker = {position: new T.Vector3(0, 0, 0)}
  const frames = 20
  for (let i = 0; i < frames; i++) {
    street.frame(i * dt, dt, walker, .8)
  }

  assert.ok(street.throttledCount > 0, 'should have distant shops throttled beyond 45m')
  const near = stats.get('shop-main-n1') // (16, 0) -> dist 16m <= 45m
  const far = stats.get('shop-hill-n5')  // (80, -48) -> dist ~93m > 45m
  assert.equal(near.calls, frames, 'nearby shop updates every frame')
  assert.equal(far.calls, frames / 4, 'far shop (>45m) updates every 4th frame')
  assert.ok(Math.abs(near.totalDt - frames * dt) < 1e-6)
  assert.ok(Math.abs(far.totalDt - frames * dt) < 1e-6, 'far shop accumulates full elapsed dt')
})

test('Phase 4.4 社区 PR 工具链：town-map 占位图与 new-shop --slot / --span / --ambient-glow 校验', async t => {
  const {shops, data, text} = await loadTownMap()
  assert.equal(data.occupiedSlots.length + data.freeSlots.length, SLOTS.length)
  assert.ok(data.occupiedSlots.length >= 6)
  assert.ok(data.occupiedSlots.some(s => s.slot.id === 'main-n0' && s.plot.lot === 0))
  for (const meta of shops) {
    assert.ok(data.occupiedSlots.some(s => s.plot.lot === meta.lot) || meta.position)
  }
  assert.ok(data.activeMaxX >= 3 && data.activeMaxX <= 5)
  assert.match(text, /T\+1 月见丘/)
  assert.match(text, /T0 月见本通/)
  assert.match(text, /T-1 月见川/)
  if (data.freeSlots.length) {
    assert.match(text, new RegExp(data.freeSlots[0].id))
    assert.match(text, /npm run new:shop -- my-shop --slot/)
  }

  // CLI argument parsing for new flags + legacy compatibility
  const parsed = parseShopArgs(['tsukimi-books', '--slot', 'hill-n2', '--span', '2', '1', '--ambient-glow', '#ffb566'])
  assert.equal(parsed.id, 'tsukimi-books')
  assert.equal(parsed.lot, undefined)
  assert.deepEqual(parsed.options, {slot: 'hill-n2', span: [2, 1], ambientGlow: '#ffb566'})

  const parsedComma = parseShopArgs(['river-cafe', '9', '--slot', 'river-0', '--span', '2,1', '--glow', '#6bf'])
  assert.equal(parsedComma.lot, '9')
  assert.deepEqual(parsedComma.options, {slot: 'river-0', span: [2, 1], ambientGlow: '#6bf'})

  // Conflicting --slot with --at / --facing rejected clearly
  assert.throws(() => parseShopArgs(['x', '--slot', 'hill-n0', '--at', '0', '-3']), /slot/)
  assert.throws(() => parseShopArgs(['x', '--slot', 'hill-n0', '--facing', 'south']), /slot/)
  assert.throws(() => parseShopArgs(['x', '--slot']), /用法/)
  assert.throws(() => parseShopArgs(['x', '--span', 'bad']), /用法/)

  // Real scaffolding in temp dir
  const root = await temporaryShops(t)
  const wide = await scaffoldShop(root, 'hill-books', undefined, {
    slot: 'hill-n0',
    span: [2, 1],
    ambientGlow: '#ffb566'
  })
  assert.equal(wide.slot, 'hill-n0')
  assert.deepEqual(wide.span, [2, 1])
  assert.equal(wide.ambientGlow, '#ffb566')
  assert.deepEqual(wide.indoor, [-3, -4, 19, 1])
  assert.equal(wide.position, undefined)
  assert.equal(wide.facing, undefined)

  // Rejects reserved slot, occupied slot (including second cell of 2x1 span!), landmark-colliding span, invalid glow
  await assert.rejects(scaffoldShop(root, 'bad-res', undefined, {slot: 'main-n0'}), /保留/)
  await assert.rejects(scaffoldShop(root, 'bad-occ', undefined, {slot: 'hill-n1'}), /坐标重复/)
  await assert.rejects(scaffoldShop(root, 'bad-lm', undefined, {slot: 'hill-s2', span: [2, 1]}), /地标|蓝图/)
  await assert.rejects(scaffoldShop(root, 'bad-glow', undefined, {slot: 'river-0', ambientGlow: 'red'}), /ambientGlow/)

  // Valid second shop on river tier passes discoverShops + terraced layout + town-map
  const river = await scaffoldShop(root, 'river-tea', undefined, {slot: 'river-2'})
  const discovered = await discoverShops(root)
  assert.equal(discovered.length, 2)
  const layout = createLayout(discovered.map(meta => ({meta})), {terraced: true})
  assert.equal(layout.byLot.get(wide.lot).occupiedCells.length, 2)
  assert.equal(layout.byLot.get(river.lot).elevation, -2.4)

  const mapData = buildTownMapData(discovered)
  assert.ok(mapData.occupiedSlots.some(s => s.slot.id === 'hill-n1' && s.isExtension))
  const mapText = formatTownMap(discovered)
  assert.match(mapText, /宽铺/)
})

test('Phase 4.5 静态分包构建 compileTown({split: true}) 与默认单文件构建双模式兼容', async () => {
  const [single, split] = await Promise.all([
    compileTown({shop: 'komorebi'}),
    compileTown({split: true})
  ])

  // Single-file standalone HTML still embeds CSS & IIFE script cleanly
  assert.ok(single.html.includes('<style>'))
  assert.ok(!single.html.includes('<script type="module" src="./assets/app.js">'))
  assert.equal(single.files, undefined)

  // Split mode emits external CSS + ESM module entry + chunks
  assert.ok(split.html.includes('<link rel="stylesheet" href="./assets/panels.css">'))
  assert.ok(split.html.includes('<script type="module" src="./assets/app.js"></script>'))
  assert.ok(Array.isArray(split.files) && split.files.length >= 2)
  const paths = split.files.map(f => f.path)
  assert.ok(paths.includes('assets/app.js'), 'split build includes assets/app.js')
  assert.ok(paths.includes('assets/panels.css'), 'split build includes assets/panels.css')
  for (const file of split.files) {
    assert.ok(typeof file.contents === 'string' && file.contents.length > 0, `${file.path} non-empty`)
  }
})
