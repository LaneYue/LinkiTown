import * as T from 'three'
import {SIDE} from './layout.js'
import {GROUND_PALETTE} from './ground-textures.js'

const {PI, abs, cos, hypot, max, sin} = Math

const HILL_Y = 4.2
const MAIN_Y = 0.0
const RIVER_Y = -2.4
const WATER_Y = -3.4
const OUTER = 260

const ink = 0x182541
const dark = 0x192030
const stoneDark = GROUND_PALETTE.stoneDarkHex
const stoneMid = GROUND_PALETTE.stoneMidHex
const stoneLight = GROUND_PALETTE.stoneLightHex
const cedar = GROUND_PALETTE.cedarWarmHex
const cedarDark = GROUND_PALETTE.cedarDarkHex
const coneOrange = 0xe86432
const stripeWhite = 0xeef4ff
const barrierBlue = 0x286cb8
const warmBulb = 0xffda8e
const houseBodyPalette = [0x16203c, 0x1c2848, 0x233054, 0x192542, 0x1f2b4b]
const roofPalette = [0x101830, 0x141d38, 0x192340]
const hillPalette = [0x13223b, 0x162942, 0x193148, 0x142b3f]
const treePalette = [0x153542, 0x1a424c, 0x1d4b52, 0x225558]
const hedgePalette = [0x183d48, 0x1f4d54, 0x245c5c, 0x2a6660]
const hydrangeaPalette = [0x5872d8, 0x7b64d4, 0x5296dc]

function paint(w, h, draw) {
  if (typeof document === 'undefined') return new T.Texture()
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'))
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function shapes(parent) {
  const parts = new Map(), transform = new T.Object3D()
  const add = geometry => (x, y, z, w, h, d, rgb, rx = 0, ry = 0, rz = 0) => {
    transform.position.set(x, y, z)
    transform.scale.set(w, h, d)
    transform.rotation.set(rx, ry, rz)
    transform.updateMatrix()
    if (!parts.has(geometry)) parts.set(geometry, [])
    parts.get(geometry).push([transform.matrix.clone(), new T.Color(rgb)])
  }
  function finish() {
    if (!parts.size) return
    const material = new T.MeshBasicMaterial({vertexColors: true})
    for (const [geometry, list] of parts) {
      const n = geometry.attributes.normal, colors = []
      for (let j = 0; j < n.count; j++) {
        const v = n.getY(j) > .55 ? 1.18 : n.getY(j) < -.55 ? .42 : n.getZ(j) > .4 ? .92 : .64
        colors.push(v, v, v)
      }
      geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      const group = new T.InstancedMesh(geometry, material, list.length)
      list.forEach(([m, c], i) => {
        group.setMatrixAt(i, m)
        group.setColorAt(i, c)
      })
      parent.add(group)
    }
  }
  const addBox = add(new T.BoxGeometry())
  const addCyl = add(new T.CylinderGeometry(1, 1, 1, 8))
  const addDome = add(new T.IcosahedronGeometry(1, 1))
  function spanBox(x0, x1, y, z, h, d, rgb) {
    const total = x1 - x0
    if (total <= .01) return
    const chunks = max(1, Math.ceil(total / 16))
    const step = total / chunks
    for (let i = 0; i < chunks; i++) {
      addBox(x0 + (i + .5) * step, y, z, step, h, d, rgb)
    }
  }
  function spanZBox(x, y, z0, z1, w, h, rgb) {
    const total = z1 - z0
    if (total <= .01) return
    const chunks = max(1, Math.ceil(total / 16))
    const step = total / chunks
    for (let i = 0; i < chunks; i++) {
      addBox(x, y, z0 + (i + .5) * step, w, h, step, rgb)
    }
  }
  return {
    box: addBox,
    spanBox,
    spanZBox,
    cyl: (x, y, z, r, h, rgb, rx = 0, ry = 0, rz = 0) => addCyl(x, y, z, r, h, r, rgb, rx, ry, rz),
    dome: addDome,
    finish
  }
}

function makeGlowSprite(home, color, x, y, z, scale, opacity) {
  const map = home?.glowMap?.clone ? home.glowMap.clone() : new T.Texture()
  const sprite = new T.Sprite(new T.SpriteMaterial({
    map, color, transparent: true, depthWrite: false, opacity, blending: T.AdditiveBlending
  }))
  sprite.position.set(x, y, z)
  sprite.scale.set(scale, scale, 1)
  return sprite
}

function makeRoadworkSignTexture() {
  return paint(512, 224, c => {
    c.fillStyle = '#e8682c'
    c.fillRect(0, 0, 512, 224)
    c.fillStyle = '#14233e'
    c.fillRect(14, 14, 484, 196)
    c.strokeStyle = '#ffbe55'
    c.lineWidth = 5
    c.strokeRect(22, 22, 468, 180)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#ffd670'
    c.font = 'bold 46px "Yu Gothic","Microsoft YaHei",sans-serif'
    c.fillText('前方新街区筹备中', 256, 86, 440)
    c.fillStyle = '#cde6ff'
    c.font = 'bold 24px Arial,sans-serif'
    c.fillText('EAST WING UNDER CONSTRUCTION', 256, 146, 440)
    c.fillStyle = '#ff9852'
    c.font = 'bold 20px Arial,sans-serif'
    c.fillText('⚠  立入禁止  ·  PLEASE DETOUR', 256, 182, 430)
  })
}

function makeContRoadTexture() {
  const map = paint(256, 256, c => {
    c.fillStyle = '#161c2b'
    c.fillRect(0, 0, 256, 256)
    c.strokeStyle = '#d4a85299'
    c.lineWidth = 6
    c.setLineDash([28, 22])
    c.beginPath()
    c.moveTo(0, 128)
    c.lineTo(256, 128)
    c.stroke()
    c.setLineDash([])
    c.fillStyle = '#7e8ea455'
    c.fillRect(0, 12, 256, 5)
    c.fillRect(0, 239, 256, 5)
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}

function makeContStoneTexture() {
  const map = paint(256, 256, c => {
    c.fillStyle = '#121723'
    c.fillRect(0, 0, 256, 256)
    const rows = [44, 40, 44, 42, 44, 42]
    let y = 0
    for (let r = 0; r < rows.length; r++) {
      const rh = rows[r]
      const off = (r % 2) * 28
      for (let i = -1; i <= 5; i++) {
        const x = i * 52 + off
        c.fillStyle = '#252e3f'
        c.fillRect(x + 1.5, y + 1.5, 49, rh - 3)
        c.fillStyle = (r * 7 + i * 11 + 30) % 3 === 0 ? '#1b223255' : '#3a465c20'
        c.fillRect(x + 1.5, y + 1.5, 49, rh - 3)
      }
      y += rh
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}

function makeEdgeFadeTexture(innerHex, outerHex, axis = 'v', reverse = false) {
  const map = paint(256, 256, c => {
    const g = axis === 'u'
      ? c.createLinearGradient(reverse ? 256 : 0, 0, reverse ? 0 : 256, 0)
      : c.createLinearGradient(0, reverse ? 256 : 0, 0, reverse ? 0 : 256)
    g.addColorStop(0, innerHex)
    g.addColorStop(.16, innerHex)
    g.addColorStop(.58, outerHex)
    g.addColorStop(1, outerHex)
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
    // Dissolving wet-stone pavers near the core edge so the boundary melts organically into horizon dusk
    for (let r = 0; r < 12; r++) {
      for (let i = 0; i < 12; i++) {
        const px = i * 21.3, py = r * 21.3
        const rawT = axis === 'u' ? (px + 10) / 256 : (py + 10) / 256
        const t = reverse ? 1 - rawT : rawT
        const a = Math.max(0, 1 - t * 2.1)
        if (a > .02) {
          c.fillStyle = ((r * 7 + i * 13) % 3 === 0)
            ? `rgba(18,24,36,${(a * .26).toFixed(3)})`
            : `rgba(98,116,144,${(a * .11).toFixed(3)})`
          c.fillRect(px + 1, py + 1, 19, 19)
        }
      }
    }
  })
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  return map
}

function makeCornerFadeTexture(innerHex, outerHex, cx, cy) {
  const map = paint(128, 128, c => {
    const g = c.createRadialGradient(cx, cy, 4, cx, cy, 124)
    g.addColorStop(0, innerHex)
    g.addColorStop(.16, innerHex)
    g.addColorStop(.62, outerHex)
    g.addColorStop(1, outerHex)
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  return map
}

function addCornerFade(parent, x0, x1, z0, z1, y, innerHex, outerHex, cx, cy) {
  const w = x1 - x0, d = z1 - z0
  if (w <= .01 || d <= .01) return null
  const map = makeCornerFadeTexture(innerHex, outerHex, cx, cy)
  const mesh = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({map}))
  mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2)
  mesh.rotation.x = -PI / 2
  parent.add(mesh)
  return mesh
}

function addFadeApron(parent, x0, x1, z0, z1, y, innerHex, outerHex, axis, reverse) {
  const w = x1 - x0, d = z1 - z0
  if (w <= .01 || d <= .01) return null
  const map = makeEdgeFadeTexture(innerHex, outerHex, axis, reverse)
  const mesh = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({map}))
  mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2)
  mesh.rotation.x = -PI / 2
  parent.add(mesh)
  return mesh
}

function addPerimeterCluster(obj, x, y, z, seed, tall = false, withHydrangea = false) {
  const r1 = .62 + hash2D(seed, 3) * .52
  const r2 = .5 + hash2D(seed, 7) * .42
  obj.dome(x, y + r1 * .52, z, r1 * 1.05, r1 * .72, r1 * 1.05, hedgePalette[seed % hedgePalette.length], 0, seed)
  obj.dome(x + (hash2D(seed, 11) - .5) * .9, y + r2 * .45, z + (hash2D(seed, 13) - .5) * .6, r2, r2 * .68, r2, hedgePalette[(seed + 1) % hedgePalette.length], 0, seed + 2)
  if (withHydrangea) {
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + seed
      obj.dome(x + cos(a) * r1 * .55, y + r1 * .72, z + sin(a) * r1 * .55, .22, .2, .22, hydrangeaPalette[(seed + k) % hydrangeaPalette.length], 0, k)
    }
  }
  if (tall) {
    const th = 2.6 + hash2D(seed, 19) * 2.2
    obj.cyl(x, y + th * .38, z, .13, th * .76, 0x3b2c35)
    obj.dome(x, y + th * .78, z, 1.05 + hash2D(seed, 23) * .55, 1.35 + hash2D(seed, 29) * .6, 1.05 + hash2D(seed, 31) * .55, treePalette[seed % treePalette.length], 0, seed)
  }
}

function addPlane(parent, x0, x1, z0, z1, y, material) {
  const w = x1 - x0, d = z1 - z0
  if (w <= .01 || d <= .01) return null
  const mesh = new T.Mesh(new T.PlaneGeometry(w, d), material)
  mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2)
  mesh.rotation.x = -PI / 2
  parent.add(mesh)
  return mesh
}

function addTiledPlane(parent, x0, x1, z0, z1, y, map, repeatX = 12, repeatZ = 1) {
  const w = x1 - x0, d = z1 - z0
  if (w <= .01 || d <= .01) return null
  const geo = new T.PlaneGeometry(w, d)
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / repeatX), uv.getY(i) * (d / repeatZ))
  const cloned = map.clone ? map.clone() : map
  cloned.needsUpdate = true
  cloned.wrapS = cloned.wrapT = T.RepeatWrapping
  const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({map: cloned}))
  mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2)
  mesh.rotation.x = -PI / 2
  parent.add(mesh)
  return mesh
}

function hash2D(gx, gz) {
  let h = (gx * 374761393 + gz * 668265263) | 0
  h = ((h ^ (h >> 13)) * 1274126177) | 0
  return ((h ^ (h >> 16)) >>> 0) / 4294967295
}

export function createHorizon({ground, objects, home, layout}) {
  const westMinX = -24.0
  const eastMaxX = (layout.activeMaxX + .5) * SIDE
  const northMinZ = -56.0
  const southMaxZ = 56.0
  const eastBarrierX = eastMaxX - .55

  const obj = shapes(objects)

  // =========================================================================
  // 1. Seamless Dark Wet Indigo Ground Skirt (ZERO overlap with core [-24, eastMaxX] x [-56, 56]
  //    AND leaves the east/west Tsukimi Canal channel Z in [24.6, 33.6] cleanly open!)
  // =========================================================================
  const skirtMat = new T.MeshBasicMaterial({color: 0x11192e})
  const skirtHillMat = new T.MeshBasicMaterial({color: 0x131c33})
  const skirtSouthMat = new T.MeshBasicMaterial({color: 0x10172b})

  // North skirt (Z in [-OUTER, -56], y = +4.15)
  addPlane(ground, -OUTER, OUTER, -OUTER, northMinZ, HILL_Y - .05, skirtHillMat)
  // South skirt (Z in [56, OUTER], y = -2.45)
  addPlane(ground, -OUTER, OUTER, southMaxZ, OUTER, RIVER_Y - .05, skirtSouthMat)
  // West skirt (X in [-OUTER, -24], stepped by tier & split cleanly around open canal Z in [24.6, 33.6]!)
  addPlane(ground, -OUTER, westMinX, northMinZ, -8.0, HILL_Y - .05, skirtHillMat)
  addPlane(ground, -OUTER, westMinX, -8.0, 24.0, MAIN_Y - .05, skirtMat)
  addPlane(ground, -OUTER, westMinX, 33.6, southMaxZ, RIVER_Y - .05, skirtSouthMat)
  // East skirt (X in [eastMaxX, OUTER], stepped by tier & split cleanly around open canal Z in [24.6, 33.6]!)
  addPlane(ground, eastMaxX, OUTER, northMinZ, -8.0, HILL_Y - .05, skirtHillMat)
  addPlane(ground, eastMaxX, OUTER, -8.0, 24.0, MAIN_Y - .05, skirtMat)
  addPlane(ground, eastMaxX, OUTER, 33.6, southMaxZ, RIVER_Y - .05, skirtSouthMat)

  // Soft 24m charcoal-slate-to-indigo perimeter fade aprons + 4 radial corner blends (zero corner seam!)
  const apronW = 24.0
  // Note: PlaneGeometry UV v=1 is north (-Z) and v=0 is south (+Z) after rotation.x = -PI/2; canvas y=0 is v=1.
  addFadeApron(ground, westMinX, eastMaxX, northMinZ - apronW, northMinZ, HILL_Y - .015, '#2f394c', '#131c33', 'v', true)
  addFadeApron(ground, westMinX, eastMaxX, southMaxZ, southMaxZ + apronW, RIVER_Y - .015, '#2f394c', '#10172b', 'v', false)
  // West side aprons (east edge u=1 touches core -> fade west to u=0)
  addFadeApron(ground, westMinX - apronW, westMinX, northMinZ, -8.0, HILL_Y - .015, '#2c3547', '#131c33', 'u', true)
  addFadeApron(ground, westMinX - apronW, westMinX, -8.0, 24.0, MAIN_Y - .015, '#242c3e', '#11192e', 'u', true)
  addFadeApron(ground, westMinX - apronW, westMinX, 33.6, southMaxZ, RIVER_Y - .015, '#2b3446', '#10172b', 'u', true)
  // East side aprons (west edge u=0 touches core -> fade east to u=1)
  addFadeApron(ground, eastMaxX, eastMaxX + apronW, northMinZ, -8.0, HILL_Y - .015, '#2f394c', '#131c33', 'u', false)
  addFadeApron(ground, eastMaxX, eastMaxX + apronW, -8.0, 24.0, MAIN_Y - .015, '#242c3e', '#11192e', 'u', false)
  addFadeApron(ground, eastMaxX, eastMaxX + apronW, 33.6, southMaxZ, RIVER_Y - .015, '#2f394c', '#10172b', 'u', false)
  // 4 radial corner blends matching adjacent edge aprons seamlessly:
  // NW corner (core corner is SE -> canvas x=128, y=128), NE corner (core corner is SW -> canvas x=0, y=128)
  addCornerFade(ground, westMinX - apronW, westMinX, northMinZ - apronW, northMinZ, HILL_Y - .015, '#2d3749', '#131c33', 128, 128)
  addCornerFade(ground, eastMaxX, eastMaxX + apronW, northMinZ - apronW, northMinZ, HILL_Y - .015, '#2f394c', '#131c33', 0, 128)
  // SW corner (core corner is NE -> canvas x=128, y=0), SE corner (core corner is NW -> canvas x=0, y=0)
  addCornerFade(ground, westMinX - apronW, westMinX, southMaxZ, southMaxZ + apronW, RIVER_Y - .015, '#2c3547', '#10172b', 128, 0)
  addCornerFade(ground, eastMaxX, eastMaxX + apronW, southMaxZ, southMaxZ + apronW, RIVER_Y - .015, '#2f394c', '#10172b', 0, 0)

  // Clean vertical transition risers along tier step lines outside the core so aerial views see zero gaps or background slits
  const stepMat = new T.MeshBasicMaterial({color: 0x111a2e})
  for (const [x0, x1] of [[-OUTER, westMinX], [eastMaxX, OUTER]]) {
    const w = x1 - x0, cx = (x0 + x1) / 2
    const northStep = new T.Mesh(new T.PlaneGeometry(w, HILL_Y - MAIN_Y + .2), stepMat)
    northStep.position.set(cx, (HILL_Y + MAIN_Y) / 2, -8.0)
    ground.add(northStep)
    // Flush with CANAL_Z0 = 24.6 (plus dark top ledge strip Z in [24.0, 24.6]) so zero backdrop slit ever appears!
    const southStep = new T.Mesh(new T.PlaneGeometry(w, MAIN_Y - WATER_Y + .5), stepMat)
    southStep.position.set(cx, (MAIN_Y + WATER_Y) / 2, 24.6)
    ground.add(southStep)
    addPlane(ground, x0, x1, 24.0, 24.65, MAIN_Y - .04, skirtMat)
  }

  // =========================================================================
  // 2. Smooth Road & Canal Continuations extending deep into the misty horizon (to +/-OUTER)
  // =========================================================================
  const roadTex = makeContRoadTexture()
  const stoneTex = makeContStoneTexture()

  // T0 Main Street asphalt continuation all the way east & west into the night fog
  addTiledPlane(ground, eastMaxX, OUTER, 3.64, 12.36, MAIN_Y + .005, roadTex, 10, 8.72)
  addTiledPlane(ground, -OUTER, westMinX, 3.64, 12.36, MAIN_Y + .005, roadTex, 10, 8.72)
  // T+1 Upper Kamakura Stone Street continuation east & west into the fog
  addTiledPlane(ground, eastMaxX, OUTER, -44.36, -35.64, HILL_Y + .005, stoneTex, 6, 8.72)
  addTiledPlane(ground, -OUTER, westMinX, -44.36, -35.64, HILL_Y + .005, stoneTex, 6, 8.72)
  // Riverbed & stone embankment continuations all the way out to +/-OUTER (zero cutoff before fog!)
  // Animated canal water mesh itself spans [-260, +260] continuously in canal.js.
  for (const [cx0, cx1] of [[eastMaxX, OUTER], [-OUTER, westMinX]]) {
    obj.spanBox(cx0, cx1, WATER_Y - .55, 29.1, .22, 9.8, 0x10182b)
    obj.spanBox(cx0, cx1, (WATER_Y + MAIN_Y) / 2 - .1, 24.3, MAIN_Y - WATER_Y + .5, .65, stoneDark)
    obj.spanBox(cx0, cx1, MAIN_Y + .04, 24.3, .11, .74, stoneMid)
    obj.spanBox(cx0, cx1, (WATER_Y + RIVER_Y) / 2 - .1, 33.75, RIVER_Y - WATER_Y + .5, .4, stoneDark)
    obj.spanBox(cx0, cx1, RIVER_Y + .04, 33.75, .1, .48, stoneMid)
    addTiledPlane(ground, cx0, cx1, 33.6, 38.6, RIVER_Y + .004, stoneTex, 4.5, 4.5)
    // Tapering warm amber canal-wash & promenade lamp sprites fading smoothly into the mist
    const dir = cx0 >= eastMaxX ? 1 : -1
    const originX = dir > 0 ? eastMaxX : westMinX
    for (let step = 1; step <= 6; step++) {
      const gx = originX + dir * (step * 12.5)
      const fade = max(.08, .44 - step * .065)
      objects.add(makeGlowSprite(home, 0xffaa4c, gx, WATER_Y + .38, 24.9, 2.8, fade))
      objects.add(makeGlowSprite(home, 0xffaa4c, gx, WATER_Y + .38, 33.3, 2.5, fade * .85))
      if (step <= 5) {
        obj.cyl(gx, RIVER_Y + 1.35, 34.15, .055, 2.7, ink)
        obj.box(gx, RIVER_Y + 2.74, 34.15, .2, .24, .2, warmBulb)
        objects.add(makeGlowSprite(home, 0xffb154, gx, RIVER_Y + 2.74, 34.15, 2.3, fade * .95))
      }
    }
  }
  roadTex.dispose()
  stoneTex.dispose()

  // =========================================================================
  // 2B. Organic Perimeter Hedges, Low Kamakura Stone Curbs & Evergreen Framing
  //     (strictly outside core bounds [-24, eastMaxX] x [-56, 56])
  // =========================================================================
  // North edge (Z = -56.4, T+1 meeting 月见山): mossy stone garden curb + double-row hillside pines & hydrangeas
  obj.spanBox(westMinX, -20.2, HILL_Y + .24, northMinZ - .38, .48, .42, stoneDark)
  obj.spanBox(-14.2, eastMaxX, HILL_Y + .24, northMinZ - .38, .48, .42, stoneDark)
  obj.spanBox(westMinX, -20.2, HILL_Y + .51, northMinZ - .38, .08, .5, stoneMid)
  obj.spanBox(-14.2, eastMaxX, HILL_Y + .51, northMinZ - .38, .08, .5, stoneMid)
  for (let px = westMinX + 1.0, idx = 1; px <= eastMaxX + 2.0; px += 2.9, idx++) {
    if (px > -20.6 && px < -13.8) continue // leave Enoden railway cut clear
    const zOff = northMinZ - 1.05 - hash2D(idx, 5) * 1.6
    addPerimeterCluster(obj, px, HILL_Y, zOff, idx + 400, idx % 2 === 0, idx % 3 === 0)
    if (idx % 2 === 1) {
      addPerimeterCluster(obj, px + .9, HILL_Y, zOff - 2.6 - hash2D(idx, 13) * 2.0, idx + 450, true, false)
    }
  }

  // South edge (Z = +56.4, T-1 meeting southern night neighborhood): low garden curb + lush double-row hedges & trees
  obj.spanBox(westMinX, -20.2, RIVER_Y + .2, southMaxZ + .38, .4, .36, stoneDark)
  obj.spanBox(-14.2, eastMaxX, RIVER_Y + .2, southMaxZ + .38, .4, .36, stoneDark)
  for (let px = westMinX + 1.2, idx = 1; px <= eastMaxX + 2.0; px += 3.1, idx++) {
    if (px > -20.6 && px < -13.8) continue // leave Enoden railway viaduct clear
    const zOff = southMaxZ + 1.05 + hash2D(idx, 17) * 1.4
    addPerimeterCluster(obj, px, RIVER_Y, zOff, idx + 600, idx % 2 === 0, idx % 4 === 0)
    if (idx % 3 === 0) {
      addPerimeterCluster(obj, px + 1.1, RIVER_Y, zOff + 2.8 + hash2D(idx, 23) * 1.8, idx + 650, true, false)
    }
  }

  // Dynamic East edge (X = eastMaxX + 0.45, sliding automatically with activeMaxX!)
  const eastEdgeSpans = [
    [-55.5, -45.2, HILL_Y, true],
    [-34.8, -12.6, HILL_Y, true],
    [-7.2, 2.8, MAIN_Y, false],
    [13.2, 23.0, MAIN_Y, false],
    [40.6, 55.2, RIVER_Y, false]
  ]
  let eastIdx = 800
  for (const [z0, z1, ey, withHyd] of eastEdgeSpans) {
    obj.spanZBox(eastMaxX + .38, ey + .22, z0, z1, .34, .44, stoneDark)
    obj.spanZBox(eastMaxX + .38, ey + .56, z0, z1, .08, .28, cedarDark)
    for (let pz = z0 + 1.0; pz <= z1 - .6; pz += 3.0) {
      eastIdx++
      const xOff = eastMaxX + 1.1 + hash2D(eastIdx, 9) * 1.2
      addPerimeterCluster(obj, xOff, ey, pz, eastIdx, eastIdx % 2 === 0, withHyd && eastIdx % 3 === 0)
      if (eastIdx % 3 === 0) {
        addPerimeterCluster(obj, xOff + 2.6 + hash2D(eastIdx, 19) * 1.6, ey, pz + .8, eastIdx + 50, true, false)
      }
    }
  }

  // West edge (X = -24.45, flanking the Enoden corridor & hillside greenery)
  const westEdgeSpans = [
    [-55.0, -9.2, HILL_Y, true],
    [-6.8, 2.8, MAIN_Y, true],
    [13.2, 23.0, MAIN_Y, false],
    [35.2, 55.0, RIVER_Y, false]
  ]
  let westIdx = 1000
  for (const [z0, z1, wy, withHyd] of westEdgeSpans) {
    for (let pz = z0 + 1.4; pz <= z1 - 1.0; pz += 4.2) {
      westIdx++
      const xOff = westMinX - 1.35 - hash2D(westIdx, 21) * 1.2
      addPerimeterCluster(obj, xOff, wy, pz, westIdx, westIdx % 2 === 1, withHyd && westIdx % 3 === 0)
    }
  }

  // =========================================================================
  // 3. Dynamic East Roadwork Closure Barriers (slides automatically with activeMaxX!)
  // =========================================================================
  const beacons = []
  // 3A. T0 Main Street Japanese Roadwork Barricades (X = eastBarrierX, Z in [3.9, 12.1])
  for (const bz of [5.15, 8.0, 10.85]) {
    // A-frame metal legs
    obj.box(eastBarrierX, .48, bz - 1.05, .52, .96, .08, stripeWhite)
    obj.box(eastBarrierX, .48, bz + 1.05, .52, .96, .08, stripeWhite)
    // Crisp orange/white & reflective-blue horizontal barricade boards
    obj.box(eastBarrierX - .06, .74, bz, .09, .24, 2.35, coneOrange)
    obj.box(eastBarrierX - .07, .74, bz - .62, .1, .24, .44, stripeWhite)
    obj.box(eastBarrierX - .07, .74, bz + .62, .1, .24, .44, stripeWhite)
    obj.box(eastBarrierX - .06, .42, bz, .08, .16, 2.25, barrierBlue)
    // Blinking amber warning beacon atop each barricade
    const bMat = new T.MeshBasicMaterial({color: 0xffb838})
    const bMesh = new T.Mesh(new T.CylinderGeometry(.09, .1, .18, 10), bMat)
    bMesh.position.set(eastBarrierX - .04, 1.08, bz)
    objects.add(bMesh)
    const bGlow = makeGlowSprite(home, 0xffaa38, eastBarrierX - .14, 1.12, bz, 2.0, .62)
    objects.add(bGlow)
    beacons.push({mat: bMat, glow: bGlow, phase: bz * .7})
  }
  // 4 reflective orange traffic cones flanking the roadwork line
  for (const cz of [4.0, 6.55, 9.45, 12.0]) {
    obj.box(eastBarrierX - .52, .04, cz, .42, .08, .42, dark)
    obj.cyl(eastBarrierX - .52, .36, cz, .14, .64, coneOrange)
    obj.cyl(eastBarrierX - .52, .44, cz, .12, .14, stripeWhite)
  }
  // Glowing roadwork signboard reading「前方新街区筹备中」facing west toward the player
  const signTex = makeRoadworkSignTexture()
  obj.box(eastBarrierX + .12, 1.68, 8.0, .14, 1.15, 2.55, dark)
  for (const sz of [7.0, 9.0]) obj.cyl(eastBarrierX + .12, .88, sz, .06, 1.76, stoneLight)
  const signFace = new T.Mesh(new T.PlaneGeometry(2.44, 1.06), new T.MeshBasicMaterial({map: signTex}))
  signFace.position.set(eastBarrierX + .03, 1.68, 8.0)
  signFace.rotation.y = -PI / 2
  objects.add(signFace)
  objects.add(makeGlowSprite(home, 0xffaa44, eastBarrierX - .15, 1.85, 8.0, 3.4, .42))

  // 3B. T+1 Upper Street East End Timber/Iron Safety Railing
  const endRailX = eastMaxX - .35
  obj.box(endRailX, HILL_Y + .92, -40.0, .09, .08, 8.4, cedar)
  obj.box(endRailX, HILL_Y + .48, -40.0, .06, .05, 8.4, ink)
  for (let rz = -44.0; rz <= -36.0; rz += 2.0) obj.box(endRailX, HILL_Y + .46, rz, .07, .92, .07, ink)
  obj.cyl(endRailX - .25, HILL_Y + .38, -40.0, .11, .76, dark)
  obj.cyl(endRailX - .25, HILL_Y + .64, -40.0, .08, .18, warmBulb)
  objects.add(makeGlowSprite(home, 0xffb456, endRailX - .25, HILL_Y + .68, -40.0, 2.0, .44))

  // 3C. T-1 Waterfront Promenade East End Safety Railing
  obj.box(endRailX, RIVER_Y + .92, 39.0, .09, .08, 10.2, cedarDark)
  obj.box(endRailX, RIVER_Y + .48, 39.0, .06, .05, 10.2, ink)
  for (let rz = 34.0; rz <= 44.0; rz += 2.0) obj.box(endRailX, RIVER_Y + .46, rz, .07, .92, .07, ink)
  obj.cyl(endRailX - .25, RIVER_Y + .38, 38.8, .11, .76, dark)
  obj.cyl(endRailX - .25, RIVER_Y + .64, 38.8, .08, .18, warmBulb)
  objects.add(makeGlowSprite(home, 0xffb456, endRailX - .25, RIVER_Y + .68, 38.8, 2.0, .44))

  // =========================================================================
  // 4. Northern「月见山」(Tsukimi Mountain) Low-Poly Forested Hills (Z < -56)
  // =========================================================================
  // Keep every dome scale strictly < 60 (well below the 80m horizon scale guard)
  const hillDefs = [
    [-148, -112, 46, 17, 36], [-96, -104, 42, 16, 34], [-42, -98, 40, 15, 32],
    [12, -96, 44, 17, 34], [64, -102, 42, 16, 32], [118, -108, 46, 18, 36],
    [172, -116, 48, 17, 38], [-118, -148, 52, 22, 40], [-48, -146, 54, 24, 42],
    [24, -144, 52, 25, 42], [96, -150, 54, 23, 40], [164, -156, 52, 21, 40]
  ]
  for (const [idx, [hx, hz, hw, hh, hd]] of hillDefs.entries()) {
    obj.dome(hx, HILL_Y + hh * .22, hz, hw * .5, hh * .75, hd * .5, hillPalette[idx % hillPalette.length], 0, idx * .6)
  }
  // Hillside evergreens & sparse warm glowing hillside cabin windows on 月见山
  for (let i = 0; i < 65; i++) {
    const rx = -170 + hash2D(i, 11) * 380
    const rz = -62 - hash2D(i, 23) * 98
    const elev = HILL_Y + max(0, (-62 - rz) * .12)
    const sz = 2.2 + hash2D(i, 37) * 2.8
    obj.dome(rx, elev + sz * .75, rz, sz * .85, sz * 1.15, sz * .85, treePalette[i % treePalette.length], 0, i)
    if (i % 5 === 0 && rz > -128) {
      // Sparse cozy hillside house silhouettes with tiny warm amber window specks
      obj.box(rx + 2.4, elev + 1.8, rz + 3.2, 4.6, 3.6, 4.2, houseBodyPalette[i % houseBodyPalette.length])
      obj.box(rx + 2.4, elev + 2.0, rz + 5.36, 1.1, .65, .08, 0xf5b562)
    }
  }

  // =========================================================================
  // 5. Procedural Auto-Yielding Low-Poly Horizon City (~220 buildings in 2-3 InstancedMesh batches!)
  // =========================================================================
  const buildings = []
  const coreMinX = westMinX - 2.0
  const coreMaxX = eastMaxX + 2.0
  const coreMinZ = northMinZ - 2.0
  const coreMaxZ = southMaxZ + 2.0

  // Deterministic world-coordinate grid so expanding activeMaxX cleanly yields ONLY the newly claimed columns!
  const stepX = 16
  const stepZ = 16
  for (let gx = -12; gx <= 16; gx++) {
    for (let gz = -11; gz <= 12; gz++) {
      const h0 = hash2D(gx, gz)
      const wx = gx * stepX + (h0 - .5) * 5.2
      const wz = gz * stepZ + (hash2D(gx + 19, gz - 7) - .5) * 5.2

      // Keep inside outer circular horizon radius ~205m
      const radial = hypot(wx - 20, wz)
      if (radial > 205) continue

      const bw = 5.4 + hash2D(gx + 3, gz + 5) * 6.4
      const bd = 5.2 + hash2D(gx + 9, gz + 13) * 6.2
      const hw = bw / 2 + 1.2, hd = bd / 2 + 1.2

      // 1) Strictly skip ANY footprint overlapping the active core [-24, eastMaxX + 2] x [-58, 58]
      if (wx + hw > coreMinX && wx - hw < coreMaxX && wz + hd > coreMinZ && wz - hd < coreMaxZ) continue
      // 2) Keep road, canal, and Enoden railway continuation corridors clear!
      if (wz + hd > 1.5 && wz - hd < 14.5) continue // T0 Main Street corridor
      if (wz + hd > -46.5 && wz - hd < -33.5) continue // T+1 Upper Street corridor
      if (wz + hd > 22.0 && wz - hd < 36.2) continue // Tsukimi Canal corridor
      if (wx + hw > -22.2 && wx - hw < -12.2) continue // Enoden Railway corridor
      // 3) Leave northern mountain ridge (-Z < -96) mostly forested
      if (wz < -96) continue
      // Thin out slightly at outer edges for organic Japanese suburban rhythm
      if (hash2D(gx - 31, gz + 47) > .62) continue

      const baseY = wz < -8 ? HILL_Y : wz > 24 ? RIVER_Y : MAIN_Y
      const stories = hash2D(gx + 41, gz + 29) > .68 ? 3 + Math.floor(hash2D(gx, gz + 53) * 2) : 1 + Math.floor(hash2D(gx + 7, gz) * 2)
      const bh = stories * 2.9 + 1.4
      const bodyCol = houseBodyPalette[Math.floor(hash2D(gx + 11, gz + 17) * houseBodyPalette.length)]
      const roofCol = roofPalette[Math.floor(hash2D(gx + 23, gz + 3) * roofPalette.length)]

      obj.box(wx, baseY + bh / 2, wz, bw, bh, bd, bodyCol)
      // Subtle pitched/parapet roof cap
      if (stories <= 2) {
        obj.box(wx, baseY + bh + .55, wz, bw + .4, .95, bd * .72, roofCol)
        obj.box(wx, baseY + bh + 1.1, wz, bw + .2, .45, bd * .36, roofCol)
      } else {
        obj.box(wx, baseY + bh + .3, wz, bw + .24, .6, bd + .24, roofCol)
        obj.box(wx + bw * .18, baseY + bh + .95, wz - bd * .12, bw * .32, .85, bd * .32, roofCol)
      }

      // Sparse warm amber & cool cyan glowing window dots on core-facing facades
      const winColor = hash2D(gx + 61, gz + 71) > .24 ? 0xf5b562 : 0x74c8f0
      const faceZ = wz < 0 ? wz + bd / 2 + .06 : wz - bd / 2 - .06
      const faceX = wx < 20 ? wx + bw / 2 + .06 : wx - bw / 2 - .06
      for (let fl = 0; fl < stories; fl++) {
        if (hash2D(gx + fl * 13, gz + fl * 7) > .48) {
          const wy = baseY + 1.6 + fl * 2.8
          const wxOff = (hash2D(gx + fl, gz + 91) - .5) * (bw * .5)
          obj.box(wx + wxOff, wy, faceZ, 1.05, .62, .08, winColor)
        }
        if (hash2D(gx + fl * 5, gz + fl * 19) > .62) {
          const wy = baseY + 1.6 + fl * 2.8
          const wzOff = (hash2D(gx + 83, gz + fl) - .5) * (bd * .5)
          obj.box(faceX, wy, wz + wzOff, .08, .62, 1.05, winColor)
        }
      }

      // Occasional distant streetlamp orb or suburban evergreen beside the house
      if (hash2D(gx + 97, gz + 101) > .7) {
        obj.dome(wx + bw * .62, baseY + 2.2, wz + bd * .45, 1.45, 1.9, 1.45, treePalette[(abs(gx + gz)) % treePalette.length], 0, gx + gz)
      } else if (hash2D(gx + 107, gz + 113) > .76) {
        obj.cyl(wx - bw * .58, baseY + 2.1, wz + bd * .52, .08, 4.2, dark)
        obj.box(wx - bw * .58, baseY + 4.3, wz + bd * .52, .26, .26, .26, 0xffcc72)
      }

      buildings.push({x: wx, z: wz, w: bw, d: bd})
    }
  }

  obj.finish()

  function update(time, {reducedMotion = false} = {}) {
    if (reducedMotion) {
      for (const {mat, glow} of beacons) {
        mat.color.setHex(0xffb838)
        glow.material.opacity = .52
      }
      return
    }
    for (const {mat, glow, phase} of beacons) {
      const pulse = .5 + .5 * sin(time * 4.2 + phase)
      const on = pulse > .35
      mat.color.setHex(on ? 0xffbe3d : 0x5c3718)
      glow.material.opacity = on ? .32 + pulse * .4 : .08
    }
  }

  return {
    update,
    eastBarrierX,
    eastMaxX,
    westMinX,
    buildings
  }
}
