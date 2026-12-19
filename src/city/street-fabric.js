import * as T from 'three'
import {ALLEY_EDGE, CURB, SIDE, toWorld} from './layout.js'
import {createWetMaterial} from './wet-shader.js'
import {GROUND_PALETTE, makeTactilePavingTexture} from './ground-textures.js'

const {PI, abs, min, max, hypot} = Math
const roadY = .005
const overlayY = .009
const scrambleY = .012
const walkY = .159
const ink = 0x182541, blue = 0x3b4557, steel = 0x76859b, dark = 0x1b2131, poleGrey = 0x59617e, wireDark = 0x10162a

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
  const addCyl = add(new T.CylinderGeometry(1, 1, 1, 12))
  return {
    box: add(new T.BoxGeometry()),
    cyl: (x, y, z, r, h, rgb, rx = 0, ry = 0, rz = 0) => addCyl(x, y, z, r, h, r, rgb, rx, ry, rz),
    finish
  }
}

function addWetOverlay(ground, home, w, d, x, z, y, draw, {transparent = true, isWalk = false, offset = -1} = {}) {
  const pxW = max(64, min(1024, Math.round(w * 64)))
  const pxH = max(64, min(1024, Math.round(d * 64)))
  const map = paint(pxW, pxH, c => {
    c.scale(pxW / w, pxH / d)
    c.translate(w / 2 - x, d / 2 - z)
    draw(c)
  })
  const material = createWetMaterial(home, map, isWalk, {
    transparent,
    depthWrite: !transparent,
    polygonOffset: true,
    polygonOffsetFactor: offset,
    polygonOffsetUnits: offset
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(w, d), material)
  mesh.position.set(x, y, z)
  mesh.rotation.x = -PI / 2
  ground.add(mesh)
}

function addTactileStrip(ground, home, tactileTex, x0, x1, z0, z1, y = walkY + .008) {
  const w = x1 - x0, d = z1 - z0
  if (w <= .01 || d <= .01) return
  const geo = new T.PlaneGeometry(w, d)
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / .64), uv.getY(i) * (d / .64))
  const cloned = tactileTex.clone ? tactileTex.clone() : tactileTex
  cloned.needsUpdate = true
  cloned.wrapS = cloned.wrapT = T.RepeatWrapping
  const mat = createWetMaterial(home, cloned, true, {
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2)
  mesh.rotation.x = -PI / 2
  ground.add(mesh)
}

function catenary(parent, a, b, sag, radius, material) {
  const pts = []
  const steps = 10
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const x = a[0] + (b[0] - a[0]) * t
    const z = a[2] + (b[2] - a[2]) * t
    const y = a[1] + (b[1] - a[1]) * t - 4 * t * (1 - t) * sag
    pts.push(new T.Vector3(x, y, z))
  }
  const curve = new T.CatmullRomCurve3(pts)
  parent.add(new T.Mesh(new T.TubeGeometry(curve, 18, radius, 5, false), material))
}

function drawDashedLine(c, x0, z0, x1, z1, width, color, dash = 1.35, gap = .95) {
  c.save()
  c.strokeStyle = color
  c.lineWidth = width
  c.lineCap = 'butt'
  c.setLineDash([dash, gap])
  c.beginPath()
  c.moveTo(x0, z0)
  c.lineTo(x1, z1)
  c.stroke()
  c.restore()
}

function drawRadialGlow(c, x, z, rx, rz, color) {
  c.save()
  c.translate(x, z)
  c.scale(rx, rz)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = g
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}

function makeGlowSprite(home, color, x, y, z, scale, opacity) {
  const map = home.glowMap?.clone ? home.glowMap.clone() : new T.Texture()
  const sprite = new T.Sprite(new T.SpriteMaterial({
    map, color, transparent: true, depthWrite: false, opacity, blending: T.AdditiveBlending
  }))
  sprite.position.set(x, y, z)
  sprite.scale.set(scale, scale, 1)
  return sprite
}

// World-level unified street fabric:
// - Single shared center yellow dashed line on every facing-street seam (zero double yellow lines)
// - Mini-Shibuya Scramble Intersection connecting Lot 0's east road into the main avenue
// - Recessed drainage grates & warm alley lanterns along 4m same-side Japanese narrow alleys (路地)
// - Cross-lot overhead utility poles & sagging catenary wires anchored to Lot 0's east pole
export function makeStreetFabric({ground, objects, home, layout}) {
  const groundShapes = shapes(ground)
  const objShapes = shapes(objects)

  const homePlot = layout.byLot.get(0)
  const eastOfHome = layout.at(1, 0)
  const southOfHome = layout.at(0, 1)
  const seOfHome = layout.at(1, 1)
  const hasEastShop = !!(eastOfHome && !eastOfHome.empty)
  const hasSouthFacingHome = !!(southOfHome && !southOfHome.empty && southOfHome.facing === 'north')
  const hasSeFacingNorth = !!(seOfHome && !seOfHome.empty && seOfHome.facing === 'north')
  const hasEastFacingSouth = !!(hasEastShop && eastOfHome.facing === 'south')
  const hasScramble = !!(homePlot && hasEastShop && (hasSouthFacingHome || hasSeFacingNorth))

  // 1. Shared single center yellow dashed lines along every facing-street seam
  //    AND fallback single-row center lines for shops whose front is open/outer.
  const facingSeams = new Set()
  const eastWestSegs = new Map() // midZ -> array of [x0, x1]
  const northSouthSegs = new Map() // midX -> array of [z0, z1]
  const soloFronts = []

  for (const plot of layout.byLot.values()) {
    if (plot.frontage && plot.frontage !== 'asphalt') continue
    for (const {col, row} of plot.occupiedCells) {
      const fdx = plot.sin, fdz = plot.cos
      const dir = fdx === 0 ? (fdz > 0 ? 'south' : 'north') : (fdx > 0 ? 'east' : 'west')
      const edge = layout.edgeAt(col, row, dir)
      if (edge?.type === 'facing-street') {
        const nCol = col + fdx, nRow = row + fdz
        const aKey = col + ',' + row, bKey = nCol + ',' + nRow
        const seamKey = aKey < bKey ? aKey + '|' + bKey : bKey + '|' + aKey
        if (facingSeams.has(seamKey)) continue
        facingSeams.add(seamKey)
        if (fdx === 0) {
          const midZ = (row + nRow) * SIDE / 2
          const x0 = col * SIDE - SIDE / 2, x1 = col * SIDE + SIDE / 2
          if (!eastWestSegs.has(midZ)) eastWestSegs.set(midZ, [])
          eastWestSegs.get(midZ).push([x0, x1])
        } else {
          const midX = (col + nCol) * SIDE / 2
          const z0 = row * SIDE - SIDE / 2, z1 = row * SIDE + SIDE / 2
          if (!northSouthSegs.has(midX)) northSouthSegs.set(midX, [])
          northSouthSegs.get(midX).push([z0, z1])
        }
      } else {
        soloFronts.push({plot, col, row})
      }
    }
  }

  function mergeIntervals(list) {
    const sorted = [...list].sort((a, b) => a[0] - b[0])
    const merged = []
    for (const [s, e] of sorted) {
      if (merged.length && s <= merged[merged.length - 1][1] + .01) {
        merged[merged.length - 1][1] = max(merged[merged.length - 1][1], e)
      } else {
        merged.push([s, e])
      }
    }
    return merged
  }

  // Paint single centered yellow dashed lines on east-west shared avenues
  for (const [midZ, segs] of eastWestSegs) {
    for (const [x0, x1] of mergeIntervals(segs)) {
      const spanW = x1 - x0
      const cx = (x0 + x1) / 2
      const skipScramble = hasScramble && abs(midZ - 8) < .05
      addWetOverlay(ground, home, spanW, .8, cx, midZ, overlayY, c => {
        if (skipScramble) {
          // Leave clean space for the Scramble intersection & crosswalks (X in [1.1, 12.5])
          if (x0 < .9) drawDashedLine(c, x0 + .35, midZ, min(x1, .9), midZ, .13, '#efbc62')
          if (x1 > 12.6) drawDashedLine(c, max(x0, 12.6), midZ, x1 - .35, midZ, .13, '#efbc62')
        } else {
          drawDashedLine(c, x0 + .35, midZ, x1 - .35, midZ, .13, '#efbc62')
        }
      })
    }
  }

  // Paint single centered yellow dashed lines on north-south shared avenues
  for (const [midX, segs] of northSouthSegs) {
    for (const [z0, z1] of mergeIntervals(segs)) {
      const spanD = z1 - z0
      const cz = (z0 + z1) / 2
      addWetOverlay(ground, home, .8, spanD, midX, cz, overlayY, c => {
        drawDashedLine(c, midX, z0 + .35, midX, z1 - .35, .13, '#efbc62')
      })
    }
  }

  // Solo / single-row shop fronts get a clean single yellow dashed line at local Z = 6.24
  for (const {plot, col, row} of soloFronts) {
    const cx = col * SIDE, cz = row * SIDE
    const isHorizontal = plot.sin === 0
    if (plot.lot === 0) {
      // Lot 0 single-row front line stops cleanly before its west crosswalk at X = 1.0
      addWetOverlay(ground, home, 9.2, .7, -3.4, 6.24, overlayY, c => {
        drawDashedLine(c, -7.8, 6.24, .9, 6.24, .12, '#e6b562')
      })
      continue
    }
    const offset = 6.24
    const lineX = cx + plot.sin * offset
    const lineZ = cz + plot.cos * offset
    if (isHorizontal) {
      addWetOverlay(ground, home, SIDE, .7, lineX, lineZ, overlayY, c => {
        drawDashedLine(c, cx - SIDE / 2 + .35, lineZ, cx + SIDE / 2 - .35, lineZ, .12, '#efbc62')
      })
    } else {
      addWetOverlay(ground, home, .7, SIDE, lineX, lineZ, overlayY, c => {
        drawDashedLine(c, lineX, cz - SIDE / 2 + .35, lineX, cz + SIDE / 2 - .35, .12, '#efbc62')
      })
    }
  }

  // 2. Lot 0 East Road Seamless Connection & Mini-Shibuya Scramble Intersection
  if (homePlot) {
    if (hasEastShop) {
      // Seamlessly bridge asphalt across X in [4.7, 9.2] (covering the X = 8.0 lot border!)
      // from Z = -8.0 down to the main avenue center Z = 8.0 (or 12.36 with south row).
      const roadZ0 = -8.0
      const roadZ1 = hasScramble ? 11.92 : 7.96
      const roadX0 = 4.72
      const roadX1 = eastOfHome.facing === 'south' ? 9.18 : 8.0
      const roadW = roadX1 - roadX0
      const roadD = roadZ1 - roadZ0
      const roadCX = (roadX0 + roadX1) / 2
      const roadCZ = (roadZ0 + roadZ1) / 2
      const centerLineX = (roadX0 + roadX1) / 2
      addWetOverlay(ground, home, roadW, roadD, roadCX, roadCZ, overlayY, c => {
        c.fillStyle = GROUND_PALETTE.asphalt
        c.fillRect(roadX0, roadZ0, roadW, roadD)
        for (let i = 0; i < 650; i++) {
          c.fillStyle = i % 3 === 0 ? '#0d122055' : '#29344922'
          c.fillRect(roadX0 + ((i * 73) % 997) / 997 * roadW, roadZ0 + ((i * 151) % 991) / 991 * roadD, .07, .02)
        }
        drawRadialGlow(c, 5.9, -2.0, 2.2, 5.2, '#266dbc7a')
        drawRadialGlow(c, 7.2, -5.8, 1.5, 2.8, '#19dbda66')
        drawRadialGlow(c, 7.2, 3.2, 2.8, 3.6, '#46a6ff68')
        if (hasScramble) drawRadialGlow(c, 7.0, 8.0, 3.8, 4.2, '#ff985242')
        // Crisp slightly-weathered thermoplastic white shoulder lines along the north-south street
        const white = '#ccd6e4'
        c.fillStyle = white
        c.fillRect(5.06, roadZ0, .09, 10.6)
        if (roadX1 > 8.6) c.fillRect(roadX1 - .32, roadZ0, .09, 10.6)
        // Centered north-south yellow dashed line
        drawDashedLine(c, centerLineX, roadZ0 + .3, centerLineX, .35, .11, '#f2b766', 1.2, .95)
        // Stop bar & 止まれ marking before the north crosswalk
        c.fillStyle = white
        c.fillRect(5.12, .92, centerLineX - 5.18, .16)
        c.save()
        c.translate(6.02, -.15)
        c.rotate(-PI / 2)
        c.fillStyle = white
        c.font = '900 0.72px Arial,"Yu Gothic","Microsoft YaHei",sans-serif'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText('止 ま れ', 0, 0)
        c.restore()
        // North side-street crosswalk connecting Lot 0 east curb to (1,0) west curb
        if (roadX1 > 8.5) {
          for (let i = 0; i < 6; i++) {
            c.fillRect(5.22 + i * .62, 1.48, .35, 1.88)
          }
        }
      }, {transparent: false, offset: -1})
    } else {
      // Solo Lot 0 without an eastern neighbor keeps its classic east yellow line at X = 7.36
      addWetOverlay(ground, home, .6, 10.5, 7.36, -2.75, overlayY, c => {
        drawDashedLine(c, 7.36, -7.8, 7.36, 2.2, .11, '#f2b766', 1.2, 1.06)
      })
    }

    if (hasScramble) {
      // Mini-Shibuya Scramble Intersection markings overlay spanning X in [0.9, 12.6], Z in [3.75, 12.25]
      const x0 = .9, x1 = 12.6, z0 = 3.75, z1 = 12.25
      addWetOverlay(ground, home, x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2, scrambleY, c => {
        const white = '#ccd6e4'
        // Subtle warm/cyan intersection ambient wet sheen
        drawRadialGlow(c, 6.95, 8.0, 4.4, 3.6, '#50b5ff28')
        drawRadialGlow(c, 3.5, 8.0, 2.6, 2.4, '#ff984c24')

        // 1) Complete West Crosswalk across south half (continuing Lot 0's crosswalk at X in [1.82, 4.47])
        c.fillStyle = white
        for (let j = 0; j < 6; j++) {
          c.fillRect(1.82, 8.14 + j * .67, 2.65, .38)
        }
        // Extend West stop line across south lane
        c.fillRect(1.16, 8.0, .16, 3.96)

        // 2) East Crosswalk across the entire main avenue (X in [9.45, 11.85], Z in [4.05, 11.95])
        for (let j = 0; j < 11; j++) {
          c.fillRect(9.45, 4.1 + j * .71, 2.35, .38)
        }
        // East stop line
        c.fillRect(12.26, 4.08, .16, 7.86)

        // 3) Diagonal Shibuya Scramble Crossings across central box X in [4.75, 9.15], Z in [4.15, 11.85]
        const drawDiagonalZebra = (ax, az, bx, bz) => {
          const dx = bx - ax, dz = bz - az
          const len = hypot(dx, dz)
          const angle = Math.atan2(dz, dx)
          c.save()
          c.translate(ax, az)
          c.rotate(angle)
          c.fillStyle = white
          const count = 9
          const step = (len - 1.1) / count
          for (let i = 0; i < count; i++) {
            const px = .55 + i * step
            c.fillRect(px, -.72, step * .48, 1.44)
          }
          c.restore()
        }
        drawDiagonalZebra(4.95, 4.35, 8.95, 11.65)
        drawDiagonalZebra(8.95, 4.35, 4.95, 11.65)
      }, {transparent: true, offset: -2})

      // Crisp corner curb fillets flanking the Scramble junction
      groundShapes.box(4.64, .125, 3.55, .24, .21, .24, steel)
      // Warm yellow Japanese tactile paving strips (点字ブロック) at Scramble curb corners
      // (Lot 0 SE corner already has tactile blocks; add matching strips at Lot 1 SW, Lot 3 NE, Lot 4 NW)
      const tactileTex = makeTactilePavingTexture()
      if (hasEastFacingSouth) {
        addTactileStrip(ground, home, tactileTex, 9.85, 11.85, 2.98, 3.36)
        addTactileStrip(ground, home, tactileTex, 9.38, 9.76, 1.55, 2.85)
      }
      if (hasSouthFacingHome) {
        addTactileStrip(ground, home, tactileTex, 2.0, 4.45, 12.64, 13.02)
        addTactileStrip(ground, home, tactileTex, 4.72, 5.62, 12.64, 13.02)
      }
      if (hasSeFacingNorth) {
        addTactileStrip(ground, home, tactileTex, 9.45, 11.85, 12.64, 13.02)
        addTactileStrip(ground, home, tactileTex, 8.45, 9.25, 12.64, 13.02)
      }
      tactileTex.dispose()
      if (hasEastFacingSouth) {
        groundShapes.box(9.26, .125, 3.55, .24, .21, .24, steel)
        // Compact glowing Shibuya-inspired corner street-sign pole on (1,0)'s SW sidewalk corner
        const px = 9.48, pz = 3.24
        objShapes.cyl(px, .18, pz, .16, .05, dark)
        objShapes.cyl(px, 2.28, pz, .078, 4.2, poleGrey)
        objShapes.cyl(px, .65, pz, .115, .92, ink)
        objShapes.cyl(px, 1.14, pz, .128, .06, steel)
        objShapes.cyl(px, 4.22, pz, .12, .08, steel)
        // Vertical glowing district street sign box (月見本通)
        objShapes.box(px, 3.18, pz + .14, .34, 1.32, .12, dark)
        objShapes.box(px, 3.18, pz + .21, .26, 1.22, .02, 0x3ec8ff)
        const signMap = paint(128, 512, c => {
          c.fillStyle = '#0f2847'
          c.fillRect(0, 0, 128, 512)
          c.strokeStyle = '#6fe3ff'
          c.lineWidth = 8
          c.strokeRect(8, 8, 112, 496)
          c.fillStyle = '#fff5d6'
          c.textAlign = 'center'
          c.textBaseline = 'middle'
          c.font = 'bold 68px "Yu Gothic","Microsoft YaHei",sans-serif'
          const chars = ['月', '見', '本', '通']
          chars.forEach((ch, idx) => c.fillText(ch, 64, 96 + idx * 94))
          c.fillStyle = '#73e5ff'
          c.font = 'bold 24px sans-serif'
          c.fillText('SCRAMBLE', 64, 468, 108)
        })
        const signMesh = new T.Mesh(new T.PlaneGeometry(.27, 1.18), new T.MeshBasicMaterial({map: signMap}))
        signMesh.position.set(px, 3.18, pz + .226)
        objects.add(signMesh)
        // Warm amber top beacon & soft halo
        objShapes.box(px, 4.46, pz, .26, .28, .26, dark)
        objShapes.box(px, 4.46, pz, .2, .18, .2, 0xffd17a)
        objects.add(makeGlowSprite(home, 0x5cd8ff, px, 3.18, pz + .34, 2.2, .45))
        objects.add(makeGlowSprite(home, 0xffb85c, px, 4.46, pz, 2.4, .58))
      }
    }
  }

  // 3. 4m Japanese Narrow Alleys (路地) between same-facing adjacent shops:
  //    Recessed iron drainage grate along the shared seam + subtle rear alley lantern post.
  const alleySeams = new Set()
  const rowPoles = [] // {x, z, yTop, row, side}

  for (const plot of layout.byLot.values()) {
    if (plot.lot === 0) continue
    for (const {col, row} of plot.occupiedCells) {
      // Check plot's local right edge (cos, -sin)
      const rdx = plot.cos, rdz = -plot.sin
      const dir = rdx === 0 ? (rdz > 0 ? 'south' : 'north') : (rdx > 0 ? 'east' : 'west')
      const edge = layout.edgeAt(col, row, dir)
      if (edge?.type !== 'same-side') continue
      const nCol = col + rdx, nRow = row + rdz
      const aKey = col + ',' + row, bKey = nCol + ',' + nRow
      const seamKey = aKey < bKey ? aKey + '|' + bKey : bKey + '|' + aKey
      if (alleySeams.has(seamKey)) continue
      alleySeams.add(seamKey)

      // Seam coordinates in world space at local x = +8 (halfway to neighbor)
      const seamCenter = toWorld(plot, SIDE / 2, -2.7)
      const seamLantern = toWorld(plot, SIDE / 2, -4.35)
      const seamRear = toWorld(plot, SIDE / 2, -6.35)
      const seamFrontCurb = toWorld(plot, SIDE / 2, 3.32)
      const alongZ = plot.sin === 0
      const baseY = plot.y ?? 0

      // Recessed dark-iron drainage grate strip along the 4m narrow stone alley
      const grateLen = 7.4
      if (alongZ) {
        groundShapes.box(seamCenter.x, baseY + walkY + .004, seamCenter.z, .22, .012, grateLen, ink)
        for (let i = -10; i <= 10; i++) {
          groundShapes.box(seamCenter.x, baseY + walkY + .011, seamCenter.z + i * .34, .18, .008, .04, blue)
        }
      } else {
        groundShapes.box(seamCenter.x, baseY + walkY + .004, seamCenter.z, grateLen, .012, .22, ink)
        for (let i = -10; i <= 10; i++) {
          groundShapes.box(seamCenter.x + i * .34, baseY + walkY + .011, seamCenter.z, .04, .008, .18, blue)
        }
      }

      // Slim vintage Japanese alley lantern post mid-way down the 4m narrow alley (clear of rear utility pole)
      objShapes.cyl(seamLantern.x, baseY + walkY + 1.5, seamLantern.z, .055, 3.0, ink)
      objShapes.cyl(seamLantern.x, baseY + walkY + .15, seamLantern.z, .11, .3, dark)
      objShapes.box(seamLantern.x, baseY + walkY + 3.08, seamLantern.z, .24, .32, .24, dark)
      objShapes.box(seamLantern.x, baseY + walkY + 3.06, seamLantern.z, .18, .22, .18, 0xffd288)
      objects.add(makeGlowSprite(home, 0xffa74f, seamLantern.x, baseY + walkY + 3.06, seamLantern.z, 2.3, .52))

      // Record utility pole anchor points for continuous overhead catenary wires
      rowPoles.push({
        x: seamRear.x, z: seamRear.z,
        frontX: seamFrontCurb.x, frontZ: seamFrontCurb.z,
        row, col: (col + nCol) / 2, facing: plot.facing
      })
    }
  }

  // 4. Cross-Lot Overhead Utility Poles & Continuous Sagging Catenary Wires
  let wireMat = null
  const polesBuilt = []

  function buildUtilityPole(x, z, h = 7.65, yaw = 0) {
    objShapes.cyl(x, h / 2, z, .115, h, poleGrey)
    objShapes.cyl(x, .75, z, .14, 1.15, dark)
    objShapes.cyl(x, h - 1.55, z, .145, .08, dark)
    objShapes.cyl(x, h - .35, z, .145, .08, dark)
    // Upper & lower crossarms + ceramic insulators
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw)
    for (const cy of [h - 1.65, h - .42]) {
      objShapes.box(x, cy, z, 1.48, .095, .095, blue, 0, yaw)
      for (const d of [-.58, -.22, .22, .58]) {
        const ix = x + cosY * d
        const iz = z - sinY * d
        objShapes.cyl(ix, cy + .12, iz, .042, .2, steel)
      }
    }
    const pole = {x, z, h, yaw}
    polesBuilt.push(pole)
    return pole
  }

  function stringCatenaryBundle(a, b, sag = .62) {
    const dist = hypot(b.x - a.x, b.z - a.z)
    if (dist < 1 || dist > 38) return
    const scaledSag = min(1.05, sag * (dist / 16))
    // 3 upper phase wires + 1 thicker lower telecom cable
    const offsets = [
      [-.32, -.16, .016, scaledSag],
      [0, -.14, .016, scaledSag * 1.08],
      [.32, -.16, .016, scaledSag * .95],
      [.14, -1.38, .024, scaledSag * .72]
    ]
    const dx = (b.x - a.x) / dist, dz = (b.z - a.z) / dist
    const px = -dz, pz = dx
    if (!wireMat) wireMat = new T.MeshBasicMaterial({color: wireDark})
    for (const [lat, dy, r, s] of offsets) {
      catenary(
        objects,
        [a.x + px * lat, a.h + dy, a.z + pz * lat],
        [b.x + px * lat, b.h + dy, b.z + pz * lat],
        s, r, wireMat
      )
    }
  }

  // Anchor wire network to Lot 0's real existing east utility pole at (4.215, -3.289, h=7.97)
  const homeEastPole = {x: 4.215, z: -3.289, h: 7.97}
  const northRowPoles = []
  const southRowPoles = []

  if (hasEastFacingSouth) {
    // Bridge across Lot 0's east side-street onto (1,0)'s NW rear verge (guaranteed outside [-6, 6])
    const cornerNorthPole = buildUtilityPole(9.45, -6.15, 7.68, PI / 2)
    northRowPoles.push(cornerNorthPole)
    stringCatenaryBundle(homeEastPole, cornerNorthPole, .42)
  }

  // Place utility poles at same-side narrow alley seams
  const northSeams = rowPoles.filter(p => p.facing === 'south' && p.row === 0).sort((a, b) => a.x - b.x)
  for (const s of northSeams) {
    const p = buildUtilityPole(s.x, s.z, 7.62, PI / 2)
    northRowPoles.push(p)
  }
  for (let i = 1; i < northRowPoles.length; i++) {
    stringCatenaryBundle(northRowPoles[i - 1], northRowPoles[i], .68)
  }

  const southSeams = rowPoles.filter(p => p.facing === 'north' && p.row === 1).sort((a, b) => a.x - b.x)
  for (const s of southSeams) {
    const p = buildUtilityPole(s.frontX, s.frontZ, 7.55, PI / 2)
    southRowPoles.push(p)
  }
  for (let i = 1; i < southRowPoles.length; i++) {
    stringCatenaryBundle(southRowPoles[i - 1], southRowPoles[i], .68)
  }

  // Dramatic cross-street catenary span over the Scramble intersection linking north & south rows
  if (homePlot && southRowPoles.length) {
    const anchorNorth = northRowPoles[0] ?? homeEastPole
    stringCatenaryBundle(homeEastPole, southRowPoles[0], .78)
    if (anchorNorth !== homeEastPole) {
      stringCatenaryBundle(anchorNorth, southRowPoles[0], .74)
    }
  }

  groundShapes.finish()
  objShapes.finish()
}
