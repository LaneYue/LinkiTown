import * as T from 'three'
import {SIDE, toWorld} from './layout.js'
import {slotAt} from './town-plan.js'
import {RADIUS, SIDEWALK} from './shop.js'
import {createWetMaterial} from './wet-shader.js'
import {GROUND_PALETTE, makeAshlarFlagstoneTexture, makeWetCedarDeckTexture} from './ground-textures.js'
import {R} from '../runtime/physics/index.js'

const {PI, abs, cos, max, min, sin} = Math

const ink = 0x182541
const dark = 0x1b2131
const stoneDark = GROUND_PALETTE.stoneDarkHex
const stoneMid = GROUND_PALETTE.stoneMidHex
const stoneLight = GROUND_PALETTE.stoneLightHex
const steel = 0x76859b
const cedar = GROUND_PALETTE.cedarWarmHex
const cedarDark = GROUND_PALETTE.cedarDarkHex
const cedarLight = 0x74503e
const bambooGreen = 0x2f6c50
const bambooBright = 0x42865f
const warmLed = 0xffc870
const warmBulb = 0xffda8e
const hazardYellow = 0xf0c23c
const coneOrange = 0xe86432
const foliageColors = [0x1c4a55, 0x245b5e, 0x276e64, 0x397b68, 0x224c4f]
const hydrangeaColors = [0x6278e8, 0x8b6de0, 0x55a4e6, 0x7c8cf2, 0x9c7be6]
const bikeColors = [0x3d7cb8, 0xc95a4b, 0x4ba08c, 0xd8a84e, 0x6c65a6]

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
  return {
    box: addBox,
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

function makeHoardingSignTexture(slotId) {
  return paint(640, 288, c => {
    c.fillStyle = '#4e3127'
    c.fillRect(0, 0, 640, 288)
    c.fillStyle = '#182b47'
    c.fillRect(14, 14, 612, 260)
    c.strokeStyle = '#e5b868'
    c.lineWidth = 4
    c.strokeRect(24, 24, 592, 240)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#ffd584'
    c.font = 'bold 34px "Yu Gothic","Microsoft YaHei",sans-serif'
    c.fillText('月見坂  ·  新店筹备中', 320, 84, 560)
    c.fillStyle = '#fff8e2'
    c.font = 'bold 54px "Yu Gothic","Microsoft YaHei",sans-serif'
    c.fillText(slotId + ' · 期待新店主', 320, 162, 550)
    c.fillStyle = '#9fd9ec'
    c.font = '26px "Yu Gothic","Microsoft YaHei",sans-serif'
    c.fillText('欢迎点击查看认领说明  ·  COMING SOON', 320, 228, 550)
  })
}

function makeParkingLotTexture() {
  return paint(512, 512, c => {
    c.fillStyle = GROUND_PALETTE.asphalt
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 800; i++) {
      c.fillStyle = i % 3 === 0 ? '#0d122066' : '#29344926'
      c.fillRect((i * 79) % 512, (i * 151) % 512, 4, 2)
    }
    // 3 crisp white Japanese coin-parking bays shifted cleanly right so west lane stays open
    c.strokeStyle = '#ccd6e4'
    c.lineWidth = 8
    const bx0 = 166, bayW = 92, topY = 58, botY = 266
    for (let i = 0; i <= 3; i++) {
      const x = bx0 + i * bayW
      c.beginPath()
      c.moveTo(x, topY)
      c.lineTo(x, botY)
      c.stroke()
    }
    c.beginPath()
    c.moveTo(bx0, topY)
    c.lineTo(bx0 + 3 * bayW, topY)
    c.stroke()
    // Painted P icon in entry apron
    c.fillStyle = '#73c6f244'
    c.beginPath()
    c.arc(304, 396, 46, 0, PI * 2)
    c.fill()
    c.fillStyle = '#d7eeff'
    c.font = 'bold 62px Arial,sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('P', 304, 398)
  })
}

function makeParkingPylonTexture() {
  return paint(128, 384, c => {
    c.fillStyle = '#123354'
    c.fillRect(0, 0, 128, 384)
    c.strokeStyle = '#6fe2ff'
    c.lineWidth = 6
    c.strokeRect(6, 6, 116, 372)
    c.fillStyle = '#1b85c9'
    c.fillRect(14, 16, 100, 110)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#ffffff'
    c.font = 'bold 78px Arial,sans-serif'
    c.fillText('P', 64, 74)
    c.fillStyle = '#17382e'
    c.fillRect(14, 144, 100, 110)
    c.fillStyle = '#48f5a8'
    c.font = 'bold 64px "Yu Gothic","Microsoft YaHei",sans-serif'
    c.fillText('空', 64, 200)
    c.fillStyle = '#ffd98a'
    c.font = 'bold 22px Arial,sans-serif'
    c.fillText('24H COIN', 64, 304, 98)
    c.fillStyle = '#bde8ff'
    c.font = 'bold 20px Arial,sans-serif'
    c.fillText('¥200/30m', 64, 344, 98)
  })
}

function makeVendingTexture() {
  return paint(256, 384, c => {
    c.fillStyle = '#e8ecf4'
    c.fillRect(0, 0, 256, 384)
    c.fillStyle = '#1e3557'
    c.fillRect(14, 16, 228, 206)
    const rowCols = ['#5cd8ff', '#ff9854', '#72e088', '#ffd562', '#ff6d88', '#8eb4ff']
    for (let r = 0; r < 3; r++) {
      c.fillStyle = '#fff5d8'
      c.fillRect(20, 26 + r * 66, 216, 52)
      for (let i = 0; i < 6; i++) {
        c.fillStyle = rowCols[(r * 2 + i) % rowCols.length]
        c.fillRect(28 + i * 34, 34 + r * 66, 20, 34)
      }
      c.fillStyle = '#19355a'
      c.fillRect(20, 74 + r * 66, 216, 6)
    }
    c.fillStyle = '#1d5687'
    c.fillRect(14, 232, 228, 44)
    c.fillStyle = '#fff5d8'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 24px Arial,sans-serif'
    c.fillText('TSUKIMI DRINKS', 128, 254, 210)
    c.fillStyle = '#1c2538'
    c.fillRect(28, 294, 198, 64)
  })
}

function makeLocalBuilder(plot, obj, objects, home, registerBox) {
  const baseY = (plot.y ?? 0) + SIDEWALK
  const yaw = plot.yaw
  const cellKey = plot.col + ',' + plot.row

  const worldPt = (lx, lz) => toWorld(plot, lx, lz)

  function lBox(lx, ly, lz, w, h, d, rgb, rx = 0, ry = 0, rz = 0) {
    const p = worldPt(lx, lz)
    obj.box(p.x, baseY + ly, p.z, w, h, d, rgb, rx, yaw + ry, rz)
  }
  function lCyl(lx, ly, lz, r, h, rgb, rx = 0, ry = 0, rz = 0) {
    const p = worldPt(lx, lz)
    obj.cyl(p.x, baseY + ly, p.z, r, h, rgb, rx, yaw + ry, rz)
  }
  function lLeaf(lx, ly, lz, sx, sy, sz, rgb, rx = 0, ry = 0) {
    const p = worldPt(lx, lz)
    obj.leaf(p.x, baseY + ly, p.z, sx, sy, sz, rgb, rx, yaw + ry)
  }
  function lGlow(color, lx, ly, lz, scale, opacity) {
    const p = worldPt(lx, lz)
    objects.add(makeGlowSprite(home, color, p.x, baseY + ly, p.z, scale, opacity))
  }
  function lSolid(lx, lz, w, d, h = 2.0) {
    // Transform local AABB into world axis-aligned box (quarter-turn yaw keeps it exact)
    const p = worldPt(lx, lz)
    const wx = abs(plot.cos) > .5 ? w : d
    const wz = abs(plot.cos) > .5 ? d : w
    registerBox(cellKey, {
      minX: p.x - wx / 2,
      maxX: p.x + wx / 2,
      minZ: p.z - wz / 2,
      maxZ: p.z + wz / 2,
      y0: baseY,
      y1: baseY + h
    })
  }
  return {baseY, yaw, worldPt, lBox, lCyl, lLeaf, lGlow, lSolid}
}

function addHydrangea(b, lx, lz, radius = .64, seed = 1) {
  let s = seed * 4391 + 29
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2 + rand() * .4
    const r = radius * (.34 + rand() * .4)
    b.lLeaf(lx + cos(a) * r, radius * .32, lz + sin(a) * r, radius * .44, radius * .36, radius * .44, foliageColors[i % foliageColors.length], rand(), a)
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2 + rand() * .5
    const r = radius * (.22 + rand() * .52)
    const fs = .15 + rand() * .1
    b.lLeaf(lx + cos(a) * r, radius * (.52 + rand() * .32), lz + sin(a) * r, fs, fs * .9, fs, hydrangeaColors[(i + seed) % hydrangeaColors.length], rand(), a)
  }
}

function addGardenTree(b, lx, lz, h = 3.9, seed = 1) {
  let s = seed * 7919 + 13
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  b.lCyl(lx, h * .4, lz, .13, h * .82, 0x4d3540)
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4
    const r = .26 + rand() * .74
    const cy = h * .72 + (rand() - .25) * 1.0
    const sz = .38 + rand() * .28
    b.lLeaf(lx + cos(a) * r, cy, lz + sin(a) * r, sz, sz * 1.06, sz, foliageColors[i % foliageColors.length], rand(), a)
  }
}

function addStoneLantern(b, lx, lz) {
  b.lBox(lx, .12, lz, .62, .24, .62, stoneDark)
  b.lCyl(lx, .66, lz, .13, .88, stoneMid)
  b.lBox(lx, 1.16, lz, .48, .11, .48, stoneLight)
  b.lBox(lx, 1.39, lz, .38, .35, .38, stoneDark)
  b.lBox(lx, 1.39, lz, .27, .24, .27, warmBulb)
  b.lBox(lx, 1.66, lz, .72, .13, .72, stoneMid)
  b.lBox(lx, 1.78, lz, .38, .11, .38, stoneLight)
  b.lGlow(0xffb456, lx, 1.39, lz, 2.3, .55)
  b.lSolid(lx, lz, .66, .66, 1.8)
}

function addWeepingWillow(b, lx, lz, seed = 1) {
  let s = seed * 9973 + 17
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  b.lCyl(lx, .16, lz, .44, .32, stoneMid)
  b.lCyl(lx, 1.48, lz, .13, 2.75, 0x4b3b3c)
  const greens = [0x1c5659, 0x246b62, 0x2f7d68, 0x3b8c6e]
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2 + rand() * .3
    const r = .45 + rand() * .9
    const gx = lx + cos(a) * r
    const gz = lz + sin(a) * r
    const gy = 3.05 + (rand() - .35) * .6
    b.lLeaf(gx, gy, gz, .36 + rand() * .18, .28 + rand() * .14, .36 + rand() * .18, greens[i % greens.length], rand(), a)
    const fLen = 1.4 + rand() * 1.1
    b.lBox(gx, gy - fLen * .5, gz, .055, fLen, .055, greens[(i + 1) % greens.length])
  }
  b.lSolid(lx, lz, .9, .9, 2.2)
}

function buildHoarding(plot, slot, b, objects, home, pickTargets) {
  // Low cedar plank construction hoarding enclosing [-5.4, +5.4] x [-5.6, +1.0],
  // keeping front sidewalk lz in [1.1, 3.64] wide open for approaching the signboard!
  const w = 10.6, d = 6.4, cz = -2.3, h = 1.92
  // Front & rear cedar plank walls
  b.lBox(0, h / 2, cz + d / 2, w, h, .14, cedar)
  b.lBox(0, h / 2, cz - d / 2, w, h, .14, cedar)
  // Left & right cedar plank walls
  b.lBox(-w / 2, h / 2, cz, .14, h, d, cedar)
  b.lBox(w / 2, h / 2, cz, .14, h, d, cedar)
  // Horizontal dark timber rails & corner string-light posts
  for (const ry of [.42, 1.48, h + .04]) {
    b.lBox(0, ry, cz + d / 2 + .06, w + .1, .08, .08, cedarDark)
  }
  const corners = [[-w / 2, cz + d / 2], [w / 2, cz + d / 2], [-w / 2, cz - d / 2], [w / 2, cz - d / 2]]
  for (const [px, pz] of corners) {
    b.lBox(px, 1.42, pz, .16, 2.84, .16, cedarDark)
  }
  // Warm fairy string lights (暖色串灯) draped across front & side posts
  for (let i = 0; i <= 8; i++) {
    const t = i / 8
    const fx = -w / 2 + w * t
    const sag = 4 * t * (1 - t) * .48
    const fy = 2.74 - sag
    b.lBox(fx, fy, cz + d / 2 + .08, .12, .12, .12, warmBulb)
    if (i % 2 === 1) b.lGlow(0xffbc62, fx, fy, cz + d / 2 + .18, 1.55, .44)
  }
  for (const sx of [-w / 2, w / 2]) {
    for (let i = 1; i <= 3; i++) {
      const t = i / 4
      const fz = cz - d / 2 + d * t
      const fy = 2.74 - 4 * t * (1 - t) * .35
      b.lBox(sx, fy, fz, .11, .11, .11, warmBulb)
    }
  }
  // Stacked cedar lumber & twin orange safety cones glimpsed behind the hoarding
  for (let k = 0; k < 3; k++) {
    b.lBox(-2.2, .22 + k * .26, -2.6, 3.6, .22, 1.15, k % 2 === 0 ? cedarLight : cedar)
  }
  for (const cx of [2.6, 3.8]) {
    b.lBox(cx, .05, -.4, .42, .08, .42, dark)
    b.lCyl(cx, .38, -.4, .14, .66, coneOrange)
    b.lCyl(cx, .46, -.4, .12, .14, 0xf2f6ff)
  }

  // Crisp backlit wooden signboard mounted prominently on front fence (lx = 0, lz = 1.08, y = 1.38)
  const signLZ = cz + d / 2 + .14
  b.lBox(0, 1.38, signLZ - .04, 2.74, 1.26, .1, cedarDark)
  b.lBox(0, 2.04, signLZ + .08, 2.8, .08, .3, dark)
  b.lBox(0, 1.98, signLZ + .12, 2.4, .04, .12, warmBulb)
  b.lGlow(0xffc870, 0, 1.85, signLZ + .28, 3.1, .52)

  const signTex = makeHoardingSignTexture(slot.id)
  const signMesh = new T.Mesh(new T.PlaneGeometry(2.58, 1.14), new T.MeshBasicMaterial({map: signTex}))
  const sp = b.worldPt(0, signLZ + .035)
  signMesh.position.set(sp.x, b.baseY + 1.38, sp.z)
  signMesh.rotation.y = b.yaw
  signMesh.name = 'hoarding-sign:' + slot.id
  objects.add(signMesh)

  const announcement = `这里（${slot.id}）即将迎来一家新店，欢迎在仓库 PR 认领这个铺位。`
  pickTargets.push({
    mesh: signMesh,
    range: 3.2,
    slotId: slot.id,
    target: {
      obj: {children: [signMesh]},
      slotId: slot.id,
      use() {
        home?.store?.announce?.(announcement)
      }
    }
  })

  // Solid collider enclosing the hoarding footprint (leaving front sidewalk wide open to walk right up)
  b.lSolid(0, cz, w + .12, d + .14, 2.2)
}

function buildMainParking(plot, b, ground, home) {
  // Wet dark asphalt parking lot overlay with 3 crisp bays (keeping west lane lx < -2.6 open for 石阶横丁!)
  const map = makeParkingLotTexture()
  const overlay = new T.Mesh(
    new T.PlaneGeometry(12.2, 9.2),
    createWetMaterial(home, map, true, {polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1})
  )
  const op = b.worldPt(0, -1.4)
  overlay.position.set(op.x, b.baseY + .008, op.z)
  overlay.rotation.order = 'YXZ'
  overlay.rotation.y = b.yaw
  overlay.rotation.x = -PI / 2
  ground.add(overlay)

  // Yellow steel wheel stoppers (車止め) in 3 bays (lx = -1.0, +1.2, +3.4)
  for (const bx of [-1.0, 1.2, 3.4]) {
    b.lBox(bx, .07, -4.4, 1.45, .14, .18, hazardYellow)
    b.lBox(bx, .05, -2.5, .52, .08, .68, dark) // parking flap lock plate
  }
  // Glowing vertical blue-green P / 空 illuminated pylon at front-east corner (lx = +5.3, lz = +1.8)
  b.lBox(5.3, 1.65, 1.8, .44, 3.3, .28, dark)
  b.lBox(5.3, .16, 1.8, .64, .32, .48, stoneDark)
  const pylonTex = makeParkingPylonTexture()
  const pylonMesh = new T.Mesh(new T.PlaneGeometry(.46, 1.42), new T.MeshBasicMaterial({map: pylonTex}))
  const pp = b.worldPt(5.3, 1.96)
  pylonMesh.position.set(pp.x, b.baseY + 2.38, pp.z)
  pylonMesh.rotation.y = b.yaw
  // Attach pylon face to parent objects via ground's sibling? Wait: pass objects!
  // We'll place it in objects via return or helper below.
  b.lGlow(0x4cf0c8, 5.3, 2.45, 2.08, 2.8, .54)
  b.lSolid(5.3, 1.8, .64, .54, 2.4)

  // Warm glowing coin-parking payment kiosk (精算機) at (lx = +5.1, lz = -1.6)
  b.lBox(5.1, .92, -1.6, .68, 1.84, .62, hazardYellow)
  b.lBox(5.1, 1.32, -1.26, .46, .42, .06, 0x7ae2ff)
  b.lBox(5.1, 1.92, -1.55, .82, .12, .82, dark)
  b.lGlow(0xffc96b, 5.1, 1.45, -1.1, 2.2, .46)
  b.lSolid(5.1, -1.6, .76, .72, 1.9)

  // Rear floodlight pole & low wheel-guard rail
  b.lCyl(1.2, 2.3, -5.5, .07, 4.6, steel)
  b.lBox(1.2, 4.65, -5.2, .72, .16, .34, dark)
  b.lBox(1.2, 4.55, -5.2, .56, .06, .24, 0xd8f3ff)
  b.lGlow(0x88d8ff, 1.2, 4.45, -5.15, 3.6, .48)
  b.lBox(1.4, .46, -5.7, 7.6, .1, .1, steel)
  for (const px of [-2.2, 1.4, 5.0]) b.lCyl(px, .32, -5.7, .07, .64, dark)
  b.lSolid(1.4, -5.7, 7.8, .4, 1.2)

  return pylonMesh
}

function buildMainBikeShelter(plot, b, objects) {
  // Sleek dark-steel bicycle shelter (lx in [-2.2, +3.2], lz in [-4.8, -0.8]) — keeps lx < -2.6 open!
  const sx0 = -2.2, sx1 = 3.2, scx = (sx0 + sx1) / 2, sw = sx1 - sx0
  const sz0 = -4.8, sz1 = -1.0, scz = (sz0 + sz1) / 2, sd = sz1 - sz0
  for (const px of [sx0 + .15, scx, sx1 - .15]) {
    b.lBox(px, 1.25, sz0 + .15, .12, 2.5, .12, dark)
    b.lBox(px, 2.48, scz, .1, .1, sd, dark)
  }
  b.lBox(scx, 2.52, sz0 + .15, sw, .12, .12, steel)
  b.lBox(scx, 2.46, sz1 - .1, sw, .1, .1, steel)
  // Translucent cyan-tinted rain canopy roof
  const canopy = new T.Mesh(
    new T.BoxGeometry(sw + .25, .06, sd + .3),
    new T.MeshBasicMaterial({color: 0x62bfe8, transparent: true, opacity: .34, depthWrite: false})
  )
  const cp = b.worldPt(scx, scz)
  canopy.position.set(cp.x, b.baseY + 2.58, cp.z)
  canopy.rotation.y = b.yaw
  canopy.rotation.x = .08
  objects.add(canopy)
  // Warm under-canopy light strip
  b.lBox(scx, 2.4, scz, sw - .8, .06, .14, warmBulb)
  b.lGlow(0xffd280, scx, 2.3, scz, 3.6, .48)

  // 5 neatly parked low-poly city bicycles inside wheel racks
  for (let i = 0; i < 5; i++) {
    const bx = sx0 + .62 + i * 1.04
    const col = bikeColors[i % bikeColors.length]
    // Wheel rack
    b.lBox(bx, .16, sz0 + .6, .24, .32, .45, steel)
    // Rear & front wheels
    b.lCyl(bx, .34, sz0 + .75, .32, .06, dark, 0, 0, PI / 2)
    b.lCyl(bx, .34, sz1 - .75, .32, .06, dark, 0, 0, PI / 2)
    // Frame, seat, and handlebars
    b.lBox(bx, .62, scz, .06, .08, 1.28, col)
    b.lBox(bx, .82, sz0 + 1.05, .16, .07, .24, dark)
    b.lBox(bx, .95, sz1 - .85, .52, .06, .06, steel)
  }
  b.lSolid(scx, scz, sw, sd, 2.2)

  // Glowing retro Japanese drink vending machine + recycling bin at east side (lx = +4.9, lz = -2.8)
  b.lBox(4.9, 1.02, -2.8, 1.18, 2.04, .78, 0xd8e0ee)
  const vendTex = makeVendingTexture()
  const vendFace = new T.Mesh(new T.PlaneGeometry(1.06, 1.84), new T.MeshBasicMaterial({map: vendTex}))
  const vp = b.worldPt(4.9, -2.39)
  vendFace.position.set(vp.x, b.baseY + 1.02, vp.z)
  vendFace.rotation.y = b.yaw
  objects.add(vendFace)
  b.lGlow(0x9ce2ff, 4.9, 1.32, -2.1, 2.9, .54)
  b.lSolid(4.9, -2.8, 1.24, .86, 2.0)

  // Recycling bin beside vending machine
  b.lBox(4.9, .45, -1.35, .52, .9, .52, 0x2c6fa8)
  b.lBox(4.9, .92, -1.35, .56, .08, .56, steel)
  b.lSolid(4.9, -1.35, .58, .58, 1.0)
}

function buildHillBambooGarden(plot, b, ground, home, bambooStoneTex, seed) {
  // Wet dark Kamakura courtyard stone pad nestled inside the bamboo fence
  const padGeo = new T.PlaneGeometry(10.9, 7.1)
  const puv = padGeo.attributes.uv
  for (let i = 0; i < puv.count; i++) puv.setXY(i, puv.getX(i) * (10.9 / 5.4), puv.getY(i) * (7.1 / 5.4))
  const sMap = bambooStoneTex.clone ? bambooStoneTex.clone() : bambooStoneTex
  sMap.needsUpdate = true
  sMap.wrapS = sMap.wrapT = T.RepeatWrapping
  const padMesh = new T.Mesh(
    padGeo,
    createWetMaterial(home, sMap, true, {polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1})
  )
  const pp = b.worldPt(0, -1.85)
  padMesh.position.set(pp.x, b.baseY + .009, pp.z)
  padMesh.rotation.order = 'YXZ'
  padMesh.rotation.y = b.yaw
  padMesh.rotation.x = -PI / 2
  ground.add(padMesh)

  // Low rustic woven-bamboo & cedar fence (竹垣) around left, right, rear with open front entrance
  const h = 1.05
  b.lBox(0, h / 2, -5.6, 11.4, h, .12, cedarDark)
  b.lBox(-5.6, h / 2, -1.8, .12, h, 7.6, cedarDark)
  b.lBox(5.6, h / 2, -1.8, .12, h, 7.6, cedarDark)
  // Front wing fences leaving central 4.2m stone garden entrance wide open
  b.lBox(-3.9, h / 2, 1.9, 3.4, h, .12, cedar)
  b.lBox(3.9, h / 2, 1.9, 3.4, h, .12, cedar)
  for (const fx of [-5.6, -2.2, 2.2, 5.6]) b.lCyl(fx, .6, 1.9, .08, 1.2, cedarDark)
  b.lSolid(0, -5.6, 11.4, .25, 1.2)
  b.lSolid(-5.6, -1.8, .25, 7.6, 1.2)
  b.lSolid(5.6, -1.8, .25, 7.6, 1.2)
  b.lSolid(-3.9, 1.9, 3.4, .25, 1.2)
  b.lSolid(3.9, 1.9, 3.4, .25, 1.2)

  // Irregular wet stepping stones (飛び石) winding gently into the bamboo court
  for (const [sx, sz, sw, sd] of [
    [0, 2.2, 1.1, .68], [-.35, 1.15, .95, .64], [.28, .1, 1.05, .66],
    [-.22, -.95, .92, .62], [.4, -1.95, 1.02, .68], [-.1, -3.0, 1.12, .72]
  ]) {
    b.lBox(sx, .025, sz, sw, .04, sd, stoneMid)
  }

  // Clustered slender green bamboo stalks (竹林) along rear & flanks
  let s = seed * 6151 + 41
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const clusters = [[-4.1, -4.2], [-2.8, -4.6], [2.8, -4.4], [4.2, -3.6], [3.8, -.8], [-4.2, -.4]]
  for (const [cx, cz] of clusters) {
    for (let k = 0; k < 3; k++) {
      const bx = cx + (rand() - .5) * 1.15
      const bz = cz + (rand() - .5) * 1.15
      const bh = 3.6 + rand() * 2.1
      b.lCyl(bx, bh / 2, bz, .065, bh, k % 2 === 0 ? bambooGreen : bambooBright)
      b.lLeaf(bx, bh - .3, bz, .55, .36, .55, foliageColors[k % foliageColors.length], rand(), k)
    }
  }
  b.lSolid(-3.6, -4.2, 2.4, 2.0, 3.0)
  b.lSolid(3.6, -4.0, 2.4, 2.2, 3.0)

  // Glowing stone lantern + vibrant Kamakura blue-purple hydrangeas
  addStoneLantern(b, -2.1, -2.4)
  addHydrangea(b, -3.8, .6, .76, seed * 7 + 1)
  addHydrangea(b, 3.6, .7, .74, seed * 7 + 2)
  addHydrangea(b, 1.6, -4.4, .82, seed * 7 + 3)
  addHydrangea(b, -.8, -4.6, .7, seed * 7 + 4)
}

function buildHillPocketPark(plot, b, seed) {
  // Open Kamakura stone pocket park with cedar benches, stone water basin (つくばい), bollards & evergreens
  // Two warm cedar park benches facing inward
  for (const [bx, rot] of [[-3.4, PI / 2], [3.4, -PI / 2]]) {
    b.lBox(bx, .44, -.8, 2.3, .08, .54, cedar, 0, rot)
    b.lBox(bx, .76, -.8, 2.3, .38, .07, cedar, 0, rot)
    b.lSolid(bx, -.8, .72, 2.35, 1.0)
  }
  // Carved stone water basin (つくばい) + bamboo water spout at center-rear
  b.lCyl(0, .38, -3.8, .58, .76, stoneDark)
  b.lCyl(0, .77, -3.8, .44, .06, 0x265475)
  b.lCyl(0, .82, -4.4, .055, .95, bambooGreen)
  b.lBox(0, 1.12, -4.12, .07, .07, .62, bambooBright)
  b.lSolid(0, -3.9, 1.25, 1.35, 1.2)

  // Stone lantern + low warm path bollards
  addStoneLantern(b, 1.8, -3.6)
  for (const bx of [-4.4, 4.4]) {
    b.lCyl(bx, .36, 2.2, .11, .72, dark)
    b.lCyl(bx, .6, 2.2, .08, .18, warmBulb)
    b.lGlow(0xffb456, bx, .62, 2.2, 1.8, .44)
    b.lSolid(bx, 2.2, .32, .32, .8)
  }
  // Misty evergreens & rear hydrangeas
  addGardenTree(b, -4.2, -4.4, 4.1, seed * 11 + 1)
  addGardenTree(b, 4.3, -4.2, 3.8, seed * 11 + 2)
  addHydrangea(b, -2.2, -4.6, .74, seed * 11 + 3)
  addHydrangea(b, 2.6, -4.6, .7, seed * 11 + 4)
}

function buildRiverWillowPlaza(plot, b, ground, home, timberTex, seed) {
  // Warm cedar waterfront timber deck flush with the -2.4m + SIDEWALK pad
  const deckGeo = new T.PlaneGeometry(11.6, 8.6)
  const duv = deckGeo.attributes.uv
  for (let i = 0; i < duv.count; i++) duv.setXY(i, duv.getX(i) * (11.6 / 3.2), duv.getY(i) * (8.6 / 3.2))
  const dMap = timberTex.clone ? timberTex.clone() : timberTex
  dMap.needsUpdate = true
  dMap.wrapS = dMap.wrapT = T.RepeatWrapping
  const deckMesh = new T.Mesh(
    deckGeo,
    createWetMaterial(home, dMap, true, {polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1})
  )
  const dp = b.worldPt(0, -1.5)
  deckMesh.position.set(dp.x, b.baseY + .012, dp.z)
  deckMesh.rotation.order = 'YXZ'
  deckMesh.rotation.y = b.yaw
  deckMesh.rotation.x = -PI / 2
  ground.add(deckMesh)

  // Two wooden benches facing the illuminated canal (+Z local = north toward water)
  for (const bx of [-2.4, 1.6]) {
    b.lBox(bx, .44, .45, 2.2, .08, .54, cedar)
    b.lBox(bx, .76, .18, 2.2, .38, .07, cedar)
    for (const sx of [-.86, .86]) b.lBox(bx + sx, .24, .45, .1, .42, .48, ink)
    b.lSolid(bx, .4, 2.26, .66, .9)
  }

  // Small timber pergola / canopy shelter with warm hanging lantern at rear-left
  const px0 = -4.6, px1 = -.6, pcx = (px0 + px1) / 2
  const pz0 = -4.8, pz1 = -1.8, pcz = (pz0 + pz1) / 2
  for (const px of [px0, px1]) {
    for (const pz of [pz0, pz1]) {
      b.lBox(px, 1.42, pz, .16, 2.84, .16, cedarDark)
    }
  }
  b.lBox(pcx, 2.88, pcz, 4.4, .14, 3.4, cedarDark)
  for (let i = 0; i < 5; i++) {
    b.lBox(pcx, 2.98, pz0 + .3 + i * .6, 4.6, .08, .12, cedar)
  }
  // Hanging glowing chochin lantern under pergola
  b.lCyl(pcx, 2.48, pcz, .16, .38, warmBulb)
  b.lGlow(0xffb456, pcx, 2.45, pcz, 2.9, .54)
  b.lSolid(px0, pz0, .35, .35, 2.8)
  b.lSolid(px1, pz0, .35, .35, 2.8)
  b.lSolid(px0, pz1, .35, .35, 2.8)
  b.lSolid(px1, pz1, .35, .35, 2.8)

  // Low amber waterside bollard lamps at frontage corners
  for (const bx of [-5.2, 5.2]) {
    b.lCyl(bx, .36, 2.45, .11, .72, dark)
    b.lCyl(bx, .6, 2.45, .085, .2, warmBulb)
    b.lGlow(0xffb354, bx, .62, 2.45, 1.9, .46)
    b.lSolid(bx, 2.45, .32, .32, .8)
  }

  // Stone planters with hydrangeas + cascading weeping willow at rear-right
  addHydrangea(b, -4.4, -5.2, .72, seed * 13 + 1)
  addHydrangea(b, .8, -5.0, .68, seed * 13 + 2)
  addWeepingWillow(b, 3.9, -3.1, seed * 13 + 3)
}

export function createInfill({ground, objects, home, layout}) {
  const obj = shapes(objects)
  const timberTex = makeWetCedarDeckTexture()
  const bambooStoneTex = makeAshlarFlagstoneTexture({tone: 'hill-lane'})
  const cellColliders = new Map() // 'col,row' -> array of {minX, maxX, minZ, maxZ, y0, y1}
  const pickTargets = []
  const entries = []

  function registerBox(cellKey, box) {
    if (!cellColliders.has(cellKey)) cellColliders.set(cellKey, [])
    cellColliders.get(cellKey).push(box)
  }

  // Collect all unclaimed blueprint slots in the active core [0..activeMaxX] x [-3..3]
  const unclaimed = []
  for (let row = -3; row <= 3; row++) {
    for (let col = 0; col <= layout.activeMaxX; col++) {
      const slot = slotAt(col, row)
      if (!slot) continue
      const cell = layout.at(col, row)
      if (!cell?.empty) continue
      unclaimed.push({slot, plot: cell, col, row})
    }
  }

  // Pick 2 prime unclaimed slots for interactive「新店筹备中」cedar construction hoardings:
  // Prefer hill-s2 (2,-2) and river-1 (1,3), falling back to first available non-transit slots.
  const hoardingIds = new Set()
  for (const preferred of ['hill-s2', 'river-1']) {
    if (unclaimed.some(u => u.slot.id === preferred)) hoardingIds.add(preferred)
  }
  if (hoardingIds.size < 2) {
    for (const u of unclaimed) {
      if (hoardingIds.size >= 2) break
      if (u.slot.id === 'main-n3') continue // keep 石阶横丁 north-south approach wide open
      hoardingIds.add(u.slot.id)
    }
  }
  if (hoardingIds.size < 2) {
    for (const u of unclaimed) {
      if (hoardingIds.size >= 2) break
      hoardingIds.add(u.slot.id)
    }
  }

  for (const {slot, plot, col, row} of unclaimed) {
    const b = makeLocalBuilder(plot, obj, objects, home, registerBox)
    const seed = (col + 5) * 31 + (row + 7) * 17
    let category
    if (hoardingIds.has(slot.id)) {
      category = 'hoarding'
      buildHoarding(plot, slot, b, objects, home, pickTargets)
    } else if (slot.tier === 'main') {
      const parity = ((col + row) % 2 + 2) % 2
      if (parity === 0) {
        category = 'main-parking'
        const pylonMesh = buildMainParking(plot, b, ground, home)
        objects.add(pylonMesh)
      } else {
        category = 'main-bike-shelter'
        buildMainBikeShelter(plot, b, objects)
      }
    } else if (slot.tier === 'hill') {
      const parity = ((col + row) % 2 + 2) % 2
      if (parity === 0) {
        category = 'hill-bamboo-garden'
        buildHillBambooGarden(plot, b, ground, home, bambooStoneTex, seed)
      } else {
        category = 'hill-pocket-park'
        buildHillPocketPark(plot, b, seed)
      }
    } else {
      category = 'river-willow-plaza'
      buildRiverWillowPlaza(plot, b, ground, home, timberTex, seed)
    }
    entries.push({slotId: slot.id, col, row, tier: slot.tier, category})
  }

  obj.finish()
  timberTex.dispose()
  bambooStoneTex.dispose()

  const raycaster = new T.Raycaster()

  function pick(camera, x = 0, y = 0) {
    if (!pickTargets.length) return null
    objects.updateWorldMatrix(true, true)
    raycaster.setFromCamera({x, y}, camera)
    const meshes = pickTargets.map(t => t.mesh)
    for (const hit of raycaster.intersectObjects(meshes, false)) {
      const entry = pickTargets.find(t => t.mesh === hit.object)
      if (entry && hit.distance <= entry.range) return entry.target
    }
    return null
  }

  function canWalk(x, z) {
    const col = Math.floor(x / SIDE + .5)
    const row = Math.floor(z / SIDE + .5)
    const list = cellColliders.get(col + ',' + row)
    if (!list) return true
    for (const box of list) {
      if (x > box.minX - RADIUS && x < box.maxX + RADIUS &&
          z > box.minZ - RADIUS && z < box.maxZ + RADIUS) {
        return false
      }
    }
    return true
  }

  function loadCellColliders(physics, scope, col, row) {
    const list = cellColliders.get(col + ',' + row)
    if (!list) return
    for (const box of list) {
      const cx = (box.minX + box.maxX) / 2
      const cz = (box.minZ + box.maxZ) / 2
      const cy = (box.y0 + box.y1) / 2
      const hx = max(.05, (box.maxX - box.minX) / 2)
      const hy = max(.05, (box.y1 - box.y0) / 2)
      const hz = max(.05, (box.maxZ - box.minZ) / 2)
      const part = physics.body({
        position: {x: cx, y: cy, z: cz},
        shape: new R.Cuboid(hx, hy, hz),
        type: 'fixed'
      })
      scope.onDispose(part.dispose)
    }
  }

  return {pick, canWalk, loadCellColliders, entries, pickTargets}
}
