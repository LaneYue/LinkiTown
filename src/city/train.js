import * as T from 'three'
import {createWetMaterial} from './wet-shader.js'
import {GROUND_PALETTE, makeAshlarFlagstoneTexture} from './ground-textures.js'
import {R} from '../runtime/physics/index.js'

const {PI, abs, cos, hypot, max, min, sin} = Math

export const RAIL_X = -17.2
export const TRAIN_CYCLE = 35.0
export const PLAZA_MIN_X = -14.2
export const PLAZA_MAX_X = -8.0
export const PLAZA_MIN_Z = 3.64
export const PLAZA_MAX_Z = 22.0
export const STATION_CANOPY_ROOF = Object.freeze({
  minX: -15.8,
  minZ: 13.5,
  maxX: -11.4,
  maxZ: 22.0,
  topY: 3.25
})

const HILL_Y = 4.2
const MAIN_Y = 0.0
const RIVER_Y = -2.4
const BED_Y = -3.95

const ink = 0x182541
const dark = 0x1b2131
const stoneDark = GROUND_PALETTE.stoneDarkHex
const stoneMid = GROUND_PALETTE.stoneMidHex
const stoneLight = GROUND_PALETTE.stoneLightHex
const ballastDark = 0x242a3a
const sleeperWood = 0x352620
const railSteel = 0x6c7b96
const mastGrey = 0x54627c
const cedar = GROUND_PALETTE.cedarWarmHex
const cedarDark = GROUND_PALETTE.cedarDarkHex
const slateRoof = 0x29344b
const trussGreen = 0x23403c
const trussDark = 0x182d2b
const enodenGreen = 0x1e5c45
const enodenCream = 0xf2e1b3
const enodenGold = 0xd9a84e
const roofGrey = 0x3a4354
const hazardYellow = 0xf0c23c
const warmBulb = 0xffda8e
const windowAmber = 0xffd98a
const foliageColors = [0x1c4a55, 0x245b5e, 0x276e64, 0x397b68, 0x224c4f]
const hydrangeaColors = [0x6278e8, 0x8b6de0, 0x55a4e6, 0x7c8cf2]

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
        const v = n.getY(j) > .55 ? 1.2 : n.getY(j) < -.55 ? .42 : n.getZ(j) > .4 ? .92 : .64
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
  const addCyl = add(new T.CylinderGeometry(1, 1, 1, 10))
  const addLeaf = add(new T.IcosahedronGeometry(1, 0))
  function spanBox(x0, x1, y, z, h, d, rgb, rx = 0) {
    const total = x1 - x0
    if (total <= .01) return
    const chunks = max(1, Math.ceil(total / 14))
    const step = total / chunks
    for (let i = 0; i < chunks; i++) {
      addBox(x0 + (i + .5) * step, y, z, step, h, d, rgb, rx, 0, 0)
    }
  }
  function spanZBox(x, y, z0, z1, w, h, rgb) {
    const total = z1 - z0
    if (total <= .01) return
    const chunks = max(1, Math.ceil(total / 14))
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
    leaf: addLeaf,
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

function makeCrossingRoadTexture() {
  return paint(512, 512, c => {
    c.fillStyle = GROUND_PALETTE.asphalt
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 950; i++) {
      c.fillStyle = i % 3 === 0 ? '#0e132266' : '#2a354b26'
      c.fillRect((i * 73) % 512, (i * 139) % 512, 5, 2)
    }
    // Center yellow dashed line east of the crossing (x in [-13.8, -8])
    c.strokeStyle = '#efbc62'
    c.lineWidth = 8
    c.setLineDash([28, 22])
    c.beginPath()
    c.moveTo(335, 256)
    c.lineTo(506, 256)
    c.moveTo(6, 256)
    c.lineTo(118, 256)
    c.stroke()
    c.setLineDash([])
    // White crossing stop lines on east (-13.9) and west (-20.4) approaches
    c.fillStyle = '#ccd6e4'
    c.fillRect(326, 26, 9, 460)
    c.fillRect(114, 26, 9, 460)
    // Subtle yellow-black fumikiri hazard bars beside the track zone
    for (let y = 36; y < 476; y += 34) {
      c.fillStyle = (Math.floor(y / 34) % 2 === 0) ? '#e5b83c99' : '#181e33aa'
      c.fillRect(280, y, 12, 24)
      c.fillRect(156, y, 12, 24)
    }
    // Warm crossing amber light pool
    const g = c.createRadialGradient(224, 256, 20, 224, 256, 200)
    g.addColorStop(0, '#ffaa4e33')
    g.addColorStop(1, '#ffaa4e00')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 512)
  })
}

function makeStationSignTexture() {
  return paint(640, 192, c => {
    c.fillStyle = '#f8f2dc'
    c.fillRect(0, 0, 640, 192)
    // Classic Enoden deep green top & bottom accent bands
    c.fillStyle = '#1b5a42'
    c.fillRect(0, 0, 640, 28)
    c.fillRect(0, 162, 640, 30)
    c.fillStyle = '#e0b34c'
    c.fillRect(0, 28, 640, 7)
    c.fillRect(0, 156, 640, 6)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#16283d'
    c.font = 'bold 74px "Yu Gothic","Microsoft YaHei",sans-serif'
    c.fillText('月見坂駅', 320, 82, 580)
    c.fillStyle = '#1b5a42'
    c.font = 'bold 30px Arial,sans-serif'
    c.fillText('TSUKIMIZAKA', 320, 134, 560)
    c.fillStyle = '#f6ecc8'
    c.font = 'bold 17px Arial,sans-serif'
    c.fillText('ENODEN  ·  鎌倉方面  ◀  ▶  江ノ島方面', 320, 177, 590)
  })
}

function makeClockTexture() {
  return paint(256, 256, c => {
    c.fillStyle = '#1a243b'
    c.fillRect(0, 0, 256, 256)
    c.beginPath()
    c.arc(128, 128, 118, 0, PI * 2)
    c.fillStyle = '#fff5d9'
    c.fill()
    c.lineWidth = 10
    c.strokeStyle = '#24344f'
    c.stroke()
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2
      c.strokeStyle = '#1c2b44'
      c.lineWidth = i % 3 === 0 ? 7 : 3.5
      c.beginPath()
      c.moveTo(128 + sin(a) * 86, 128 - cos(a) * 86)
      c.lineTo(128 + sin(a) * 104, 128 - cos(a) * 104)
      c.stroke()
    }
    // 21:42 rainy evening hands
    c.strokeStyle = '#152038'
    c.lineCap = 'round'
    c.lineWidth = 9
    c.beginPath()
    c.moveTo(128, 128)
    c.lineTo(128 - 54, 128 - 22)
    c.stroke()
    c.lineWidth = 6
    c.beginPath()
    c.moveTo(128, 128)
    c.lineTo(128 - 62, 128 + 48)
    c.stroke()
    c.beginPath()
    c.arc(128, 128, 9, 0, PI * 2)
    c.fillStyle = '#c8423a'
    c.fill()
  })
}

function makeDestinationTexture() {
  return paint(256, 64, c => {
    c.fillStyle = '#142334'
    c.fillRect(0, 0, 256, 64)
    c.fillStyle = '#ffe59c'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 34px "Yu Gothic","Microsoft YaHei",sans-serif'
    c.fillText('鎌 倉  ·  江ノ島', 128, 34, 240)
  })
}

function addEvergreen(obj, x, y, z, h = 4.2, seed = 1) {
  let s = seed * 7331 + 19
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  obj.cyl(x, y + h * .4, z, .15, h * .82, 0x4b343e)
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4
    const r = .28 + rand() * .82
    const cy = y + h * .7 + (rand() - .25) * 1.15
    const sz = .44 + rand() * .34
    obj.leaf(x + cos(a) * r, cy, z + sin(a) * r, sz, sz * 1.08, sz, foliageColors[i % foliageColors.length], rand(), a)
  }
}

function addHydrangea(obj, x, y, z, radius = .64, seed = 1) {
  let s = seed * 4391 + 31
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2 + rand() * .4
    const r = radius * (.35 + rand() * .42)
    obj.leaf(x + cos(a) * r, y + radius * .3, z + sin(a) * r, radius * .44, radius * .36, radius * .44, foliageColors[i % foliageColors.length], rand(), a)
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + rand() * .5
    const r = radius * (.22 + rand() * .52)
    const fs = .16 + rand() * .1
    obj.leaf(x + cos(a) * r, y + radius * (.52 + rand() * .3), z + sin(a) * r, fs, fs * .92, fs, hydrangeaColors[(i + seed) % hydrangeaColors.length], rand(), a)
  }
}

function buildTrainModel(home) {
  const trainGroup = new T.Group()
  trainGroup.name = 'enoden-train'
  const tObj = shapes(trainGroup)
  const destMap = makeDestinationTexture()
  const destMat = new T.MeshBasicMaterial({map: destMap})

  // 2 articulated vintage Kamakura Enoden commuter cars centered at z = -6.15 and z = +6.15
  const carLen = 11.6
  const carW = 2.42
  const carCenters = [-6.1, 6.1]

  for (const [carIdx, cz] of carCenters.entries()) {
    // Underframe & twin rail bogies
    tObj.box(0, .52, cz, carW - .22, .38, carLen - .4, dark)
    for (const bz of [cz - 3.6, cz + 3.6]) {
      tObj.box(0, .38, bz, 1.85, .36, 1.9, ink)
      for (const wz of [-.62, .62]) {
        for (const wx of [-.66, .66]) {
          tObj.cyl(wx, .28, bz + wz, .28, .12, railSteel, 0, 0, PI / 2)
        }
      }
    }
    // Lower body: classic deep Enoden green (y = 0.7..1.72)
    tObj.box(0, 1.22, cz, carW, 1.02, carLen, enodenGreen)
    // Gold waist pinstripe
    tObj.box(0, 1.75, cz, carW + .04, .08, carLen + .02, enodenGold)
    // Upper body: warm Kamakura cream-yellow band (y = 1.78..2.92)
    tObj.box(0, 2.36, cz, carW, 1.14, carLen, enodenCream)
    // Dark green window lintel & slate-grey curved roof + rooftop AC boxes
    tObj.box(0, 2.98, cz, carW - .06, .16, carLen - .08, enodenGreen)
    tObj.box(0, 3.16, cz, carW - .28, .22, carLen - .28, roofGrey)
    for (const az of [cz - 2.6, cz + 2.6]) {
      tObj.box(0, 3.38, az, 1.28, .24, 1.75, mastGrey)
      tObj.box(0, 3.51, az, 1.05, .05, 1.45, dark)
    }

    // Glowing warm amber passenger windows along both flanks (5 wide windows per side)
    for (let w = 0; w < 5; w++) {
      const wz = cz - 4.1 + w * 2.05
      const isDoor = w === 1 || w === 3
      const winH = isDoor ? .98 : .76
      const winY = isDoor ? 2.18 : 2.32
      for (const side of [-1, 1]) {
        tObj.box(side * (carW / 2 + .015), winY, wz, .04, winH + .08, 1.38, dark)
        tObj.box(side * (carW / 2 + .028), winY, wz, .03, winH, 1.26, windowAmber)
      }
    }

    // Soft warm exterior glow halos casting reflections onto wet asphalt & Tsukimi Canal
    trainGroup.add(makeGlowSprite(home, 0xffc66e, 1.55, 2.15, cz, 5.2, .42))
    trainGroup.add(makeGlowSprite(home, 0xffc66e, -1.55, 2.15, cz, 5.2, .36))

    // Diamond pantograph on leading car roof touching the 4.95m catenary contact wire
    if (carIdx === 0) {
      const pz = cz - 1.2
      tObj.box(0, 3.34, pz, 1.1, .12, 1.1, dark)
      tObj.box(0, 3.82, pz - .36, .06, 1.02, .06, railSteel, .48, 0, 0)
      tObj.box(0, 3.82, pz + .36, .06, 1.02, .06, railSteel, -.48, 0, 0)
      tObj.box(0, 4.46, pz - .32, .055, .96, .055, railSteel, -.48, 0, 0)
      tObj.box(0, 4.46, pz + .32, .055, .96, .055, railSteel, .48, 0, 0)
      tObj.box(0, 4.88, pz, 1.28, .06, .18, mastGrey)
    }
  }

  // Articulated dark accordion gangway coupling the 2 cars at z = 0
  tObj.box(0, 1.85, 0, carW - .44, 2.25, .68, dark)
  tObj.box(0, 1.85, 0, carW - .38, 2.18, .22, ink)

  // Cab windows & backlit destination rollsigns on both noses (z = -11.9 and z = +11.9)
  const noseLights = {north: [], south: []}
  for (const [dirName, nz, rotY] of [['north', -11.92, PI], ['south', 11.92, 0]]) {
    const sign = nz < 0 ? -1 : 1
    // Twin cab windshields
    for (const wx of [-.52, .52]) {
      tObj.box(wx, 2.34, nz, .76, .74, .05, dark)
      tObj.box(wx, 2.34, nz + sign * .018, .66, .64, .03, windowAmber)
    }
    // Backlit destination rollsign above cab windows
    const destMesh = new T.Mesh(new T.PlaneGeometry(1.15, .28), destMat)
    destMesh.position.set(0, 2.84, nz + sign * .03)
    destMesh.rotation.y = rotY
    trainGroup.add(destMesh)

    // Dual front/rear lamp lenses + additive glow sprites (swapped dynamically by travel direction)
    for (const lx of [-.76, .76]) {
      const mat = new T.MeshBasicMaterial({color: 0xfff2c6})
      const lens = new T.Mesh(new T.CircleGeometry(.14, 12), mat)
      lens.position.set(lx, 1.32, nz + sign * .035)
      lens.rotation.y = rotY
      trainGroup.add(lens)
      const glow = makeGlowSprite(home, 0xfff0b8, lx, 1.32, nz + sign * .22, 2.8, .62)
      trainGroup.add(glow)
      noseLights[dirName].push({mat, glow})
    }
  }

  tObj.finish()

  function setDirection(dir) {
    // dir < 0 => traveling North (-Z): north nose is headlights, south nose is red taillights
    const northIsHead = dir < 0
    for (const {mat, glow} of noseLights.north) {
      mat.color.setHex(northIsHead ? 0xfff2c6 : 0xff2d44)
      glow.material.color.setHex(northIsHead ? 0xffebaa : 0xff2b3e)
      glow.scale.setScalar(northIsHead ? 3.2 : 1.9)
      glow.material.opacity = northIsHead ? .66 : .48
    }
    for (const {mat, glow} of noseLights.south) {
      mat.color.setHex(northIsHead ? 0xff2d44 : 0xfff2c6)
      glow.material.color.setHex(northIsHead ? 0xff2b3e : 0xffebaa)
      glow.scale.setScalar(northIsHead ? 1.9 : 3.2)
      glow.material.opacity = northIsHead ? .48 : .66
    }
  }
  setDirection(-1)

  return {trainGroup, setDirection}
}

export function createTrain({ground, objects, home}) {
  const obj = shapes(objects)
  const plazaTex = makeAshlarFlagstoneTexture({tone: 'plaza'})
  const crossingTex = makeCrossingRoadTexture()

  // =========================================================================
  // 1. Walkable Wet Ground Surfaces (hidden during mirrorPass!)
  // =========================================================================
  // Main street west continuation across fumikiri crossing (X in [-24, -8], Z in [3.64, 12.36])
  const crossingMesh = new T.Mesh(
    new T.PlaneGeometry(16.0, 8.72),
    createWetMaterial(home, crossingTex, false)
  )
  crossingMesh.position.set(-16.0, MAIN_Y + .005, 8.0)
  crossingMesh.rotation.x = -PI / 2
  ground.add(crossingMesh)

  // Wet tiled Station Front Plaza (X in [-14.2, -8.0], Z in [12.36, 22.0], y = 0.005)
  const plazaGeo = new T.PlaneGeometry(PLAZA_MAX_X - PLAZA_MIN_X, PLAZA_MAX_Z - 12.36)
  const puv = plazaGeo.attributes.uv
  for (let i = 0; i < puv.count; i++) {
    puv.setXY(i, puv.getX(i) * ((PLAZA_MAX_X - PLAZA_MIN_X) / 4.8), puv.getY(i) * ((PLAZA_MAX_Z - 12.36) / 4.8))
  }
  const plazaMesh = new T.Mesh(plazaGeo, createWetMaterial(home, plazaTex, true))
  plazaMesh.position.set((PLAZA_MIN_X + PLAZA_MAX_X) / 2, MAIN_Y + .006, (12.36 + PLAZA_MAX_Z) / 2)
  plazaMesh.rotation.x = -PI / 2
  ground.add(plazaMesh)

  // Solid sub-base beneath crossing & station plaza so zero void peeks underneath
  obj.box(-16.0, -.38, 8.0, 16.0, .74, 8.76, 0x161d2b)
  obj.box(-11.1, -.38, 17.6, 6.2, .74, 10.6, 0x161d2b)
  // Trackside dark gravel sub-base north of crossing (-1, 0 north half) & west side
  obj.box(-11.1, -.36, -2.18, 6.2, .72, 11.64, 0x192130)
  obj.box(-21.8, -.36, 17.6, 4.4, .72, 10.8, 0x192130)
  obj.box(-21.8, -.36, -2.18, 4.4, .72, 11.64, 0x192130)
  // Low protective iron fence along north edge of crossing (Z = 3.55, X in [-14.2, -8.0]) & south edge of plaza (Z = 22.15)
  obj.box(-11.1, .46, 3.55, 6.1, .06, .06, ink)
  obj.box(-11.1, .88, 3.55, 6.1, .07, .07, cedarDark)
  for (let px = -14.0; px <= -8.2; px += 1.9) obj.box(px, .46, 3.55, .065, .92, .065, ink)
  obj.box(-11.1, .46, 22.15, 6.1, .06, .06, ink)
  obj.box(-11.1, .88, 22.15, 6.1, .07, .07, cedarDark)
  for (let px = -14.0; px <= -8.2; px += 1.9) obj.box(px, .46, 22.15, .065, .92, .065, ink)
  // Lush trackside shrubs north of crossing beside Lot 0
  addHydrangea(obj, -12.6, 0, 2.3, .72, 101)
  addHydrangea(obj, -9.6, 0, 2.1, .68, 102)
  addEvergreen(obj, -11.4, 0, -2.4, 4.1, 103)
  addEvergreen(obj, -21.8, 0, .5, 4.4, 104)

  // =========================================================================
  // 2. Continuous Single-Track Enoden Ballasted Railway (X = -17.2, Z in [-130, +130])
  // =========================================================================
  // Gravel ballast bed (skipping open canal water span Z in [24.4, 33.8])
  obj.spanZBox(RAIL_X, -.08, -130, 24.4, 3.1, .22, ballastDark)
  obj.spanZBox(RAIL_X, -.08, 33.8, 130, 3.1, .22, ballastDark)
  // Wooden railway sleepers (枕木) every 0.9m
  for (let sz = -128; sz <= 128; sz += .9) {
    // Slightly tighter deck ties over iron bridge, flush crossing deck in Z in [3.9, 12.1]
    if (sz > 3.9 && sz < 12.1) continue
    obj.box(RAIL_X, .035, sz, 2.15, .07, .22, sleeperWood)
  }
  // Flush timber/concrete crossing deck planks at fumikiri (Z in [3.9, 12.1])
  obj.box(RAIL_X, .035, 8.0, 2.55, .06, 8.15, stoneMid)
  obj.box(RAIL_X, .042, 8.0, 1.0, .055, 8.1, cedarDark)
  // Twin narrow-gauge dark-steel rails (1067mm Cape Gauge)
  for (const rx of [RAIL_X - .56, RAIL_X + .56]) {
    obj.spanZBox(rx, .11, -130, 130, .085, .11, railSteel)
  }
  // Overhead catenary support masts & twin overhead wires
  for (let mz = -112; mz <= 112; mz += 18) {
    if (mz > 22 && mz < 36) continue // keep bridge clear of side mast
    const mx = RAIL_X - 2.05
    obj.box(mx, 2.85, mz, .16, 5.7, .16, mastGrey)
    obj.box(mx, .32, mz, .34, .64, .34, stoneDark)
    // Cantilever bracket arm reaching over RAIL_X
    obj.box(RAIL_X - .95, 5.38, mz, 2.45, .09, .09, mastGrey)
    obj.box(RAIL_X - 1.05, 5.06, mz, 2.35, .065, .065, mastGrey, 0, 0, -.26)
    obj.cyl(RAIL_X, 5.18, mz, .055, .28, stoneLight)
  }
  obj.spanZBox(RAIL_X, 4.96, -130, 130, .032, .032, ink)
  obj.spanZBox(RAIL_X, 5.44, -130, 130, .028, .028, dark)

  // =========================================================================
  // 3. Northern Mossy Stone Railway Cut (-1, -1..-3, Z in [-56, -8])
  //    & Southern Embankment Viaduct (-1, 3, Z in [33.8, 56])
  // =========================================================================
  // East mossy retaining wall meeting T+1 (+4.2m) at X = -8
  obj.spanZBox(-11.4, (HILL_Y - .8) / 2, -56, -8, 6.8, HILL_Y + .8, stoneDark)
  obj.spanZBox(-14.7, HILL_Y - .04, -56, -8, .28, .18, stoneLight)
  // West hillside cut embankment
  obj.spanZBox(-21.9, (HILL_Y - .8) / 2 - .2, -56, -8, 4.2, HILL_Y + .4, stoneDark)
  for (let tz = -52; tz <= -12; tz += 7.5) {
    addEvergreen(obj, -10.8, HILL_Y, tz, 4.4, 200 + Math.round(abs(tz)))
    addEvergreen(obj, -21.6, HILL_Y - .4, tz + 2.2, 4.6, 240 + Math.round(abs(tz)))
    addHydrangea(obj, -14.1, HILL_Y, tz + 1.5, .74, 280 + Math.round(abs(tz)))
  }
  // Southern railway masonry viaduct descending into T-1 (-2.4m) + 远岸树影
  obj.spanZBox(RAIL_X, (RIVER_Y + MAIN_Y) / 2, 33.8, 56.0, 3.6, MAIN_Y - RIVER_Y, stoneDark)
  obj.spanZBox(-11.4, RIVER_Y - .5, 33.8, 56.0, 6.8, 1.0, 0x192130)
  obj.spanZBox(-21.8, RIVER_Y - .5, 33.8, 56.0, 4.4, 1.0, 0x192130)
  for (let fz = 36.5; fz <= 53.5; fz += 5.5) {
    addEvergreen(obj, -11.8, RIVER_Y, fz, 4.6, 300 + Math.round(fz))
    addEvergreen(obj, -21.4, RIVER_Y, fz + 1.4, 4.9, 340 + Math.round(fz))
  }

  // =========================================================================
  // 4. (-1, 2) 复古钢桁架跨河铁道桥 (Steel Deck-Truss Railway Bridge, Z in [24.2, 34.0])
  // =========================================================================
  // Solid cut-stone masonry bridge abutments descending to riverbed (-3.95m)
  for (const az of [24.35, 33.85]) {
    obj.box(RAIL_X, (BED_Y + MAIN_Y) / 2, az, 4.3, MAIN_Y - BED_Y, 1.15, stoneDark)
    obj.box(RAIL_X, -.04, az, 4.5, .18, 1.32, stoneLight)
  }
  // Twin dark-green riveted steel side girders & Warren truss diagonal bracing
  const brZ0 = 24.4, brZ1 = 33.8, brLen = brZ1 - brZ0, brMidZ = (brZ0 + brZ1) / 2
  for (const gx of [RAIL_X - 1.55, RAIL_X + 1.55]) {
    obj.box(gx, -.14, brMidZ, .24, .22, brLen, trussGreen)
    obj.box(gx, -1.32, brMidZ, .24, .22, brLen, trussDark)
    const bays = 6
    const bayLen = brLen / bays
    for (let i = 0; i <= bays; i++) {
      const bz = brZ0 + i * bayLen
      obj.box(gx, -.73, bz, .16, 1.18, .16, trussGreen)
      if (i < bays) {
        const diagZ = bz + bayLen / 2
        const diagLen = hypot(bayLen, 1.12)
        const dirSign = i % 2 === 0 ? 1 : -1
        obj.box(gx, -.73, diagZ, .12, .12, diagLen, trussGreen, dirSign * .62, 0, 0)
      }
    }
  }
  // Cross floor beams under the rails
  for (let bz = 25.0; bz <= 33.2; bz += 1.64) {
    obj.box(RAIL_X, -.16, bz, 3.1, .16, .18, trussDark)
    obj.box(RAIL_X, -1.28, bz, 3.1, .14, .16, trussDark)
  }
  // Subtle warm amber under-bridge deck reflection glow
  objects.add(makeGlowSprite(home, 0xffaa4d, RAIL_X, -1.65, brMidZ, 4.2, .34))

  // =========================================================================
  // 5. (-1, 1) 复古木质「月见坂站」(Kamakura Wooden Station, X in [-15.85, -11.4], Z in [12.8, 23.2])
  // =========================================================================
  // Raised cedar timber platform (top y = 0.45) + yellow safety strip near track edge
  obj.box(-15.0, .225, 18.0, 1.7, .45, 10.4, cedarDark)
  obj.box(-15.0, .46, 18.0, 1.76, .04, 10.44, cedar)
  obj.box(-15.66, .486, 18.0, .14, .016, 10.1, hazardYellow)
  // Dark wooden canopy posts & warm cedar rafters
  for (const pz of [14.0, 17.8, 21.6]) {
    obj.box(-14.22, 1.88, pz, .16, 3.05, .16, cedarDark)
    obj.box(-11.65, 1.65, pz, .15, 3.3, .15, cedarDark)
    // Cross tie beam spanning canopy
    obj.box(-13.6, 3.22, pz, 4.3, .16, .14, cedar)
  }
  // Sloped Kamakura slate station roof canopy (sheltering X in [-15.8, -11.4], Z in [13.5, 22.0])
  obj.box(-13.6, 3.46, 17.75, 4.55, .18, 8.75, slateRoof, 0, 0, -.09)
  obj.box(-13.6, 3.34, 17.75, 4.4, .08, 8.5, cedar, 0, 0, -.09)
  // Fascia trim beam facing east toward the plaza
  obj.box(-11.42, 3.24, 17.75, .12, .26, 8.72, cedarDark)

  // Backlit Japanese station sign「月見坂駅  TSUKIMIZAKA」facing east plaza & west tracks
  const signTex = makeStationSignTexture()
  const signMat = new T.MeshBasicMaterial({map: signTex})
  obj.box(-11.34, 2.74, 17.75, .12, .86, 2.76, cedarDark)
  const eastSign = new T.Mesh(new T.PlaneGeometry(2.68, .78), signMat)
  eastSign.position.set(-11.27, 2.74, 17.75)
  eastSign.rotation.y = PI / 2
  objects.add(eastSign)
  const westSign = new T.Mesh(new T.PlaneGeometry(2.2, .64), signMat)
  westSign.position.set(-14.32, 2.62, 17.75)
  westSign.rotation.y = -PI / 2
  objects.add(westSign)

  // Warm glowing canopy ceiling lamps + halos
  for (const lz of [15.2, 17.75, 20.3]) {
    obj.box(-12.9, 3.16, lz, .34, .08, .34, dark)
    obj.box(-12.9, 3.09, lz, .24, .1, .24, warmBulb)
    objects.add(makeGlowSprite(home, 0xffbe68, -12.9, 3.04, lz, 3.2, .56))
  }

  // Round backlit station clock mounted on east canopy fascia
  const clockTex = makeClockTexture()
  obj.cyl(-11.34, 2.78, 15.0, .36, .12, dark, 0, 0, PI / 2)
  const clockFace = new T.Mesh(new T.CircleGeometry(.31, 20), new T.MeshBasicMaterial({map: clockTex}))
  clockFace.position.set(-11.27, 2.78, 15.0)
  clockFace.rotation.y = PI / 2
  objects.add(clockFace)

  // Wooden waiting bench on the raised platform
  obj.box(-14.62, .86, 17.8, .48, .08, 2.6, cedar)
  obj.box(-14.38, 1.18, 17.8, .07, .42, 2.6, cedar)
  for (const bz of [16.8, 18.8]) obj.box(-14.62, .66, bz, .42, .4, .1, ink)

  // Vintage timber ticket booth & glowing IC card touch post near platform edge (X = -14.2, Z = 20.5)
  obj.box(-14.32, 1.2, 20.6, .85, 2.35, 1.65, cedarDark)
  obj.box(-13.86, 1.48, 20.6, .08, .75, 1.15, windowAmber)
  objects.add(makeGlowSprite(home, 0xffc66e, -13.6, 1.48, 20.6, 2.2, .45))
  // IC card reader post at platform gate mouth
  obj.box(-14.08, .58, 15.6, .26, 1.12, .32, mastGrey)
  obj.box(-13.94, 1.08, 15.6, .18, .12, .22, 0x38d0ff)
  objects.add(makeGlowSprite(home, 0x45d6ff, -13.9, 1.12, 15.6, 1.3, .45))

  // =========================================================================
  // 6. (-1, 0) 江之电复古踏切 (Animated Crossing Bars & Alternating Red Signal Posts)
  // =========================================================================
  const gatePivots = []
  const warningLamps = [] // {leftMat, rightMat, leftGlow, rightGlow, arrowMat}

  function addCrossingGate(x, z, armDirZ) {
    // Striped yellow-black motor housing base
    obj.box(x, .58, z, .42, 1.16, .42, hazardYellow)
    obj.box(x, .58, z, .44, .22, .44, dark)
    obj.box(x, .95, z, .44, .18, .44, dark)
    // Pivoting barrier arm (child group rotated dynamically in update())
    const pivot = new T.Group()
    pivot.position.set(x, 1.02, z)
    const armLen = 4.25
    const segs = 10
    const segLen = armLen / segs
    const armGeo = new T.BoxGeometry(.09, .09, segLen)
    const yellowMat = new T.MeshBasicMaterial({color: hazardYellow})
    const blackMat = new T.MeshBasicMaterial({color: 0x151b2c})
    for (let i = 0; i < segs; i++) {
      const m = new T.Mesh(armGeo, i % 2 === 0 ? yellowMat : blackMat)
      m.position.set(0, 0, armDirZ * (i + .5) * segLen)
      pivot.add(m)
    }
    // Red counterweight on opposite side
    const counter = new T.Mesh(new T.BoxGeometry(.18, .22, .45), new T.MeshBasicMaterial({color: 0xb83636}))
    counter.position.set(0, 0, -armDirZ * .35)
    pivot.add(counter)
    objects.add(pivot)
    gatePivots.push({pivot, armDirZ})
  }
  // East gate arm pivots north across road; West gate arm pivots south across road
  addCrossingGate(-14.4, 12.1, -1)
  addCrossingGate(-20.0, 3.9, 1)

  function addWarningPost(x, z, faceSignX) {
    // Black-and-yellow striped signal mast
    for (let i = 0; i < 8; i++) {
      obj.cyl(x, .24 + i * .42, z, .095, .42, i % 2 === 0 ? hazardYellow : dark)
    }
    // Classic yellow-and-black X-crossbuck (踏切警標) facing east/west road approaches
    for (const ang of [.72, -.72]) {
      obj.box(x + faceSignX * .12, 3.12, z, .06, .18, 1.15, hazardYellow, ang, 0, 0)
      obj.box(x + faceSignX * .13, 3.12, z, .065, .07, .92, dark, ang, 0, 0)
    }
    // Horizontal red signal lamp bar with dual dark hoods + alternating red LED discs & glow sprites
    obj.box(x, 2.38, z, .16, .14, .92, dark)
    const pair = {}
    for (const [sideName, dz] of [['left', -.36], ['right', .36]]) {
      obj.cyl(x, 2.38, z + dz, .16, .24, dark, 0, 0, PI / 2)
      const mat = new T.MeshBasicMaterial({color: 0x3a0f18})
      const disc = new T.Mesh(new T.CircleGeometry(.125, 14), mat)
      disc.position.set(x + faceSignX * .13, 2.38, z + dz)
      disc.rotation.y = faceSignX > 0 ? PI / 2 : -PI / 2
      objects.add(disc)
      const glow = makeGlowSprite(home, 0xff2838, x + faceSignX * .22, 2.38, z + dz, 2.3, .72)
      glow.visible = false
      objects.add(glow)
      pair[sideName + 'Mat'] = mat
      pair[sideName + 'Glow'] = glow
    }
    // Directional train indicator box below crossbuck
    obj.box(x + faceSignX * .08, 1.88, z, .14, .28, .66, dark)
    const arrowMat = new T.MeshBasicMaterial({color: 0x2a1a12})
    const arrowMesh = new T.Mesh(new T.PlaneGeometry(.52, .16), arrowMat)
    arrowMesh.position.set(x + faceSignX * .16, 1.88, z)
    arrowMesh.rotation.y = faceSignX > 0 ? PI / 2 : -PI / 2
    objects.add(arrowMesh)
    pair.arrowMat = arrowMat
    warningLamps.push(pair)
  }
  addWarningPost(-14.4, 3.95, 1)
  addWarningPost(-20.0, 12.05, -1)

  // =========================================================================
  // 7. 2-Car Articulated Animated Vintage Enoden Train
  // =========================================================================
  const {trainGroup, setDirection} = buildTrainModel(home)
  trainGroup.position.set(RAIL_X, 0, 125)
  trainGroup.visible = false
  objects.add(trainGroup)

  obj.finish()

  // =========================================================================
  // 8. ~35s Periodic State Machine + Mute-Safe Audio Chime
  // =========================================================================
  let state = {
    phase: 'idle',
    gateClosed: 0,
    flashing: false,
    flashSide: 0,
    trainVisible: false,
    trainZ: 125,
    direction: -1
  }
  let lastChimeTick = -1

  function update(time, {reducedMotion = false, walkerPos = null} = {}) {
    if (reducedMotion) {
      state = {
        phase: 'parked',
        gateClosed: 0,
        flashing: false,
        flashSide: 0,
        trainVisible: true,
        trainZ: 18.0,
        direction: -1
      }
      setDirection(-1)
      trainGroup.position.set(RAIL_X, 0, 18.0)
      trainGroup.visible = true
      for (const {pivot, armDirZ} of gatePivots) {
        pivot.rotation.x = -armDirZ * 1.42
      }
      for (const lamp of warningLamps) {
        lamp.leftMat.color.setHex(0x3a0f18)
        lamp.rightMat.color.setHex(0x3a0f18)
        lamp.leftGlow.visible = false
        lamp.rightGlow.visible = false
        lamp.arrowMat.color.setHex(0x2a1a12)
      }
      return state
    }

    const safeTime = Number.isFinite(time) ? max(0, time) : 0
    const cycleIndex = Math.floor(safeTime / TRAIN_CYCLE)
    const phaseTime = safeTime % TRAIN_CYCLE
    const direction = cycleIndex % 2 === 0 ? -1 : 1

    let phase = 'idle'
    let gateClosed = 0
    let flashing = false
    let trainVisible = false
    let trainZ = direction < 0 ? 125 : -125

    if (phaseTime >= 17 && phaseTime < 21) {
      phase = 'warning'
      gateClosed = T.MathUtils.smoothstep(phaseTime, 17.3, 20.3)
      flashing = true
    } else if (phaseTime >= 21 && phaseTime < 30) {
      phase = 'passing'
      gateClosed = 1
      flashing = true
      trainVisible = true
      const u = (phaseTime - 21) / 9
      trainZ = direction < 0 ? T.MathUtils.lerp(125, -125, u) : T.MathUtils.lerp(-125, 125, u)
    } else if (phaseTime >= 30 && phaseTime < 33) {
      phase = 'rising'
      gateClosed = 1 - T.MathUtils.smoothstep(phaseTime, 30.2, 32.7)
      flashing = phaseTime < 31.4
    }

    const flashSide = Math.floor(safeTime * 3.2) % 2
    state = {phase, gateClosed, flashing, flashSide, trainVisible, trainZ, direction}

    setDirection(direction)
    trainGroup.position.set(RAIL_X, 0, trainZ)
    trainGroup.visible = trainVisible

    // Smoothly pivot crossing barrier arms (0 => upright ~81 deg, 1 => horizontal 0 deg)
    const liftAngle = (1 - gateClosed) * 1.42
    for (const {pivot, armDirZ} of gatePivots) {
      pivot.rotation.x = -armDirZ * liftAngle
    }

    // Alternating red signal lamps & directional arrow
    for (const lamp of warningLamps) {
      const leftOn = flashing && flashSide === 0
      const rightOn = flashing && flashSide === 1
      lamp.leftMat.color.setHex(leftOn ? 0xff2838 : 0x3a0f18)
      lamp.rightMat.color.setHex(rightOn ? 0xff2838 : 0x3a0f18)
      lamp.leftGlow.visible = leftOn
      lamp.rightGlow.visible = rightOn
      lamp.arrowMat.color.setHex(flashing ? 0xffaa38 : 0x2a1a12)
    }

    // Soft distant Japanese fumikiri chime ONLY when walking nearby & audio is available
    if (flashing && walkerPos) {
      const chimeTick = Math.floor(safeTime / .625)
      if (chimeTick !== lastChimeTick) {
        lastChimeTick = chimeTick
        const dist = hypot(walkerPos.x - RAIL_X, walkerPos.z - 8.0)
        if (dist < 34) {
          const vol = T.MathUtils.clamp(1 - dist / 34, .12, 1)
          home?.store?.audio?.play?.('crossing', vol)
        }
      }
    } else if (!flashing) {
      lastChimeTick = -1
    }

    return state
  }

  function canWalk(x, z) {
    if (x >= -8.0 || x < -24.0 || z < -56.0 || z > 56.0) return true
    // Walkable western station plaza & crossing approach up to the east crossing bar (-14.2)
    if (x < PLAZA_MIN_X) return false
    if (z < PLAZA_MIN_Z || z > PLAZA_MAX_Z) return false
    return true
  }

  function groundHeightAt(x, z) {
    if (x >= -8.0 || x < -24.0 || z < -56.0 || z > 56.0) return null
    if (x >= PLAZA_MIN_X && z >= PLAZA_MIN_Z && z <= PLAZA_MAX_Z) return MAIN_Y + .005
    return MAIN_Y + .005
  }

  function addBoxCollider(physics, scope, x, y, z, hx, hy, hz) {
    const part = physics.body({
      position: {x, y, z},
      shape: new R.Cuboid(hx, hy, hz),
      type: 'fixed'
    })
    scope.onDispose(part.dispose)
  }

  function loadCellColliders(physics, scope, col, row) {
    if (col !== -1) return
    if (row === 0 || row === 1) {
      const z0 = row === 0 ? 3.4 : 8.0
      const z1 = row === 0 ? 8.0 : 22.2
      const cz = (z0 + z1) / 2
      const hz = (z1 - z0) / 2
      // Walkable crossing & station plaza floor slab (top at y = 0.005)
      addBoxCollider(physics, scope, -11.2, MAIN_Y + .005 - .25, cz, 3.3, .25, hz)
      // Solid railway crossing barrier & platform edge fence at X = -14.4
      addBoxCollider(physics, scope, -14.55, 1.2, cz, .35, 1.2, hz)
      if (row === 0) {
        // North fence keeping player off the northern trackside embankment
        addBoxCollider(physics, scope, -11.1, 1.0, 3.42, 3.2, 1.0, .2)
      } else {
        // South plaza railing keeping player off the canal edge
        addBoxCollider(physics, scope, -11.1, 1.0, 22.25, 3.2, 1.0, .2)
      }
    }
  }

  return {
    update,
    canWalk,
    groundHeightAt,
    loadCellColliders,
    getState: () => ({...state})
  }
}
