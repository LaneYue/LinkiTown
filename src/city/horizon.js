import {createBatches,palette} from '../render/instances.js'
import {createMeshBuilder} from '../render/mesh-builder.js'
import {buildOrganicTree,buildHydrangeaBush,buildTsukimiMountains} from './craft.js'
import * as T from 'three'
import {SIDE} from './layout.js'
import {PLAN_MAX_X} from './town-plan.js'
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
const houseBodyPalette = [0x1e2943, 0x28324b, 0x313951, 0x1f2a40, 0x302d40]
const roofPalette = [0x101830, 0x141d38, 0x1c2035]
const windowDark = 0x0b1426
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

const tags=palette({
  stone:[stoneDark,stoneMid,stoneLight],iron:[ink],wood:[cedar,cedarDark],
  bulb:[warmBulb,0xf5b562],flower:hydrangeaPalette,leaf:[...treePalette,...hedgePalette]
})

// One mipmapped atlas for shutters, glazed rooms, slate courses and paving.
function neighborhoodAtlas() {
  return paint(1024, 512, c => {
    function rect(x,y,w,h,color) {
      c.fillStyle = color
      c.fillRect(x,y,w,h)
    }
    for (let i = 0; i < 8; i++) {
      c.save()
      c.translate((i % 4) * 256, Math.floor(i / 4) * 256)
      if (i < 4) {
        const lit = i === 1 || i === 2
        const light = c.createLinearGradient(0,0,0,256)
        light.addColorStop(0, lit ? '#814936' : '#10182c')
        light.addColorStop(.37, lit ? (i === 1 ? '#ffd59a' : '#ffb974') : '#334563')
        light.addColorStop(1, lit ? '#925536' : '#0d1321')
        rect(0,0,256,256,light)
        for (let j = 0; j < 25; j++) {
          const width = 5 + j % 3
          if (i !== 3 && (j < 7 || j > 18)) rect(10*j,0,width,256,lit ? '#6f34344d' : '#8891b32a')
          if (i === 3) rect(0,10*j,256,width,'#161b2dcc')
        }
        for (const x of [0,123,238]) rect(x,0,x === 123 ? 10 : 18,256,'#111827')
        for (const y of [0,64,236]) rect(0,y,256,y === 64 ? 8 : 20,'#151d2d')
        if (i === 2) rect(0,0,123,256,'#25182383')
      } else if (i < 6) {
        rect(0,0,256,256,'#9ba5b8')
        if (i === 4) {
          for (let y = 0; y < 256; y += 14) {
            for (let x = 0; x < 256; x += 8) {
              const light = 131 + Math.floor(hash2D(x,y)*37)
              rect(x,y,8,14,`rgb(${light},${light+6},${light+18})`)
              c.fillStyle = '#53607d'
              c.beginPath()
              c.ellipse(x+4,y+13,4,2,0,0,2*PI)
              c.fill()
              rect(x,y,1.6,13,'#717e96')
              rect(x+2,y,1.5,13,'#c3cedf')
            }
          }
        } else for (let x = 0; x < 256; x += 13) {
          rect(x,0,2,256,'#6f7f9a')
          rect(x+2,0,1.5,256,'#c2cde0')
        }
      } else {
        rect(0,0,256,256,i === 6 ? '#212b3c' : '#abb3c7')
        for (let j = 0; j < 28; j++) {
          rect(0,j*10,256,1,i === 6 ? '#171f31' : '#47546a77')
          if (i === 6) for (let x = j%2 * 12; x < 256; x += 24) rect(x,j*10,1,10,'#161c29')
        }
        if (i === 6) {
          c.shadowColor = '#030710'
          c.shadowBlur = 19
          rect(19,19,218,218,'#080e1b')
          c.shadowBlur = 0
          const pool = c.createRadialGradient(82,26,2,82,26,46)
          pool.addColorStop(0,'#ae78535e')
          pool.addColorStop(.5,'#ae744425')
          pool.addColorStop(1,'#b4733700')
          rect(0,0,154,82,pool)
        } else {
          const shade = c.createLinearGradient(0,0,0,256)
          shade.addColorStop(0,'#06091dcb')
          shade.addColorStop(.25,'#06091d0d')
          shade.addColorStop(.86,'#06091d12')
          shade.addColorStop(1,'#06091da3')
          rect(0,0,256,256,shade)
        }
      }
      c.restore()
    }
  })
}

function surfacePanels(parent, map, environment) {
  const vertices = [], uv = [], colors = [], indices = [], litUVs = []
  function panel(tile, x,y,z, dx,dy,dz, ex,ey,ez, tint = 0xffffff) {
    const k = vertices.length / 3, color = new T.Color(tint)
    for (const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
      vertices.push(x+dx*u+ex*v, y+dy*u+ey*v, z+dz*u+ez*v)
      if (tile === 1 || tile === 2) litUVs.push(uv.length)
      uv.push((tile%4+.04+u*.92)/4, 1-(Math.floor(tile/4)+.04+v*.92)/2)
      colors.push(color.r,color.g,color.b)
    }
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  function finish() {
    const g = new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setIndex(indices)
    const mesh = new T.Mesh(g,new T.MeshBasicMaterial({
      map,vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetUnits:-2
    }))
    mesh.name = 'neighborhood-panels'
    parent.add(mesh)
    if (!environment) return
    let day
    function syncDaylight() {
      if (day === environment.profile.day) return
      day = environment.profile.day
      mesh.material.color.setScalar(1 + day * 1.5)
      if (!litUVs.length) return
      const tex = g.attributes.uv
      for (const i of litUVs) tex.array[i] = day ? uv[i] % .25 : uv[i]
      tex.needsUpdate = true
    }
    syncDaylight()
    return syncDaylight
  }
  return {panel,finish}
}

function shapes(parent,environment) {
  const atlas = neighborhoodAtlas()
  const details = surfacePanels(parent, atlas, environment)
  const {add,finish}=createBatches(parent,environment,{tags,casts:false,legacy:[1.18,.42,.92,.64]})
  const addBox = add(new T.BoxGeometry())
  const addCyl = add(new T.CylinderGeometry(1, 1, 1, 8))
  const profile = new T.Shape()
  profile.moveTo(-.5, 0)
  profile.lineTo(.5, 0)
  profile.lineTo(0, 1)
  profile.closePath()
  const gable = add(new T.ExtrudeGeometry(profile, {depth: 1, bevelEnabled: false}).translate(0, 0, -.5))
  function pitchedRoof(x, y, z, w, d, wall, roof, slope, near = false) {
    const alongX = w > d
    const span = Math.min(w, d), length = max(w, d)
    const rise = span * .5 * slope
    gable(x, y, z, span, rise, length, wall, 0, alongX ? PI / 2 : 0)
    if (near) {
      for (const sign of [-1,1]) {
        const pos = sign * (length * .5 + .035)
        if (alongX) details.panel(3,x+pos,y+rise*.55,z-.59,0,0,1.18,0,-.42,0)
        else details.panel(3,x-.59,y+rise*.55,z+pos,1.18,0,0,0,-.42,0)
      }
    }
    // Extend the two roof planes past the gable at both the verge and the eaves.
    const run = span * .5 + .38, pitch = Math.atan(slope)
    const panel = run / cos(pitch) + .04
    const midY = y + rise - run * .5 * slope + .065
    for (const side of [-1, 1]) {
      const offset = side * run * .5
      if (alongX) addBox(x, midY, z + offset, length + .62, .16, panel, roof, side * pitch)
      else addBox(x + offset, midY, z, panel, .16, length + .62, roof, 0, 0, -side * pitch)
      if (near) {
        const top = y + rise + .065 + .095 / cos(pitch)
        const len = length + .6, edge = run + .03
        const slate = roof === roofPalette[2] ? 0x474259 : 0x344361
        const tile = slope > .43 ? 4 : 5
        if (alongX) details.panel(tile,x-len/2,top,z,len,0,0,0,-edge*slope,side*edge,slate)
        else details.panel(tile,x,top,z-len/2,0,0,len,side*edge,-edge*slope,0,slate)
      }
    }
    addBox(x, y + rise + .15, z, alongX ? length + .72 : .2, .17, alongX ? .2 : length + .72, 0x394661)
  }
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
    pitchedRoof,
    atlas,
    panel: details.panel,
    finish() { finish(); return details.finish() }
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

function addPerimeterCluster(craft, x, y, z, seed, tall = false, withHydrangea = false) {
  const r1 = .66 + hash2D(seed, 3) * .50
  const r2 = .54 + hash2D(seed, 7) * .40
  craft.withFrame({x, y: y + r1 * .46, z, ry: seed * 1.1}, () => {
    craft.displacedDome(r1 * 1.08, r1 * .68, r1 * 1.05, 7, 4, {
      color: hedgePalette[seed % hedgePalette.length],
      surface: 4,
      wobble: .18,
      phase: seed * 1.7,
      aoBottom: .52,
      aoTop: .98,
      motion: .16
    })
  })
  craft.withFrame({
    x: x + (hash2D(seed, 11) - .5) * .9,
    y: y + r2 * .42,
    z: z + (hash2D(seed, 13) - .5) * .6,
    ry: seed * 1.9
  }, () => {
    craft.displacedDome(r2 * 1.02, r2 * .64, r2 * .98, 6, 3, {
      color: hedgePalette[(seed + 1) % hedgePalette.length],
      surface: 4,
      wobble: .18,
      phase: seed * 2.3,
      aoBottom: .55,
      aoTop: .98,
      motion: .20,
      fine: true
    })
  })
  if (withHydrangea) {
    buildHydrangeaBush(craft, x, y + .02, z, {
      radius: r1 * .74,
      seed: seed + 17,
      foliageColors: hedgePalette,
      flowerColors: hydrangeaPalette
    })
  }
  if (tall) {
    const th = 2.9 + hash2D(seed, 19) * 2.2
    buildOrganicTree(craft, x, y, z, {
      height: th,
      seed: seed + 91,
      trunkRadius: .125,
      barkColor: 0x3b2c35,
      foliageColors: treePalette,
      compact: true
    })
  }
}

function laneMap() {
  const map = paint(512,512,c => {
    c.fillStyle = '#868799'
    c.fillRect(0,0,512,512)
    // Narrow asphalt alleys run between 16 m plots, with stone drains along each edge.
    for (let axis = 0; axis < 2; axis++) {
      c.fillStyle = '#acacb9'
      c.fillRect(208,0,96,512)
      for (const x of [202,302]) {
        c.fillStyle = '#535568'
        c.fillRect(x,0,8,512)
        for (let y = 0; y < 512; y+=24) {
          c.fillStyle = '#eeeeef'
          c.fillRect(x+2,y,4,22)
        }
      }
      c.translate(512,0)
      c.rotate(PI/2)
    }
    for (let j = 0; j < 2400; j++) {
      c.fillStyle = j%2 ? '#16182b25' : '#f6ede322'
      c.fillRect(hash2D(j,5)*512,hash2D(j,8)*512,2 + hash2D(j,9)*8,2)
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}

function addPlane(parent, x0, x1, z0, z1, y, material) {
  const w = x1 - x0, d = z1 - z0
  if (w <= .01 || d <= .01) return null
  const mesh = new T.Mesh(new T.PlaneGeometry(w, d), material)
  const uv = mesh.geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x0+w*uv.getX(i))/SIDE, (z1-d*uv.getY(i))/SIDE)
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
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function createHorizon({ground, objects, home, layout}) {
  const westMinX = -24.0
  const eastMaxX = (layout.activeMaxX + .5) * SIDE
  const northMinZ = -56.0
  const southMaxZ = 56.0
  const eastBarrierX = eastMaxX - .55

  const obj = shapes(objects,home?.environment)
  const paving = surfacePanels(ground, obj.atlas, home?.environment)
  const craft = createMeshBuilder(objects, home?.environment, {
    cellSize: 42,
    farDist: 44,
    tags,
    casts: false,
    clock: home?.clock,
    wind: home?.wind,
    legacy: [1.18, .42, .92, .64],
    seed: 307
  })

  // =========================================================================
  // 1. Seamless Dark Wet Indigo Ground Skirt (ZERO overlap with core [-24, eastMaxX] x [-56, 56]
  //    AND leaves the east/west Tsukimi Canal channel Z in [24.6, 33.6] cleanly open!)
  // =========================================================================
  const lanes = laneMap()
  const skirtMat = new T.MeshBasicMaterial({color: 0x27314c, map: lanes})
  const skirtHillMat = new T.MeshBasicMaterial({color: 0x2a354e, map: lanes})
  const skirtSouthMat = new T.MeshBasicMaterial({color: 0x253049, map: lanes})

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
    addPerimeterCluster(craft, px, HILL_Y, zOff, idx + 400, idx % 2 === 0, idx % 3 === 0)
    if (idx % 2 === 1) {
      addPerimeterCluster(craft, px + .9, HILL_Y, zOff - 2.6 - hash2D(idx, 13) * 2.0, idx + 450, true, false)
    }
  }

  // South edge (Z = +56.4, T-1 meeting southern night neighborhood): low garden curb + lush double-row hedges & trees
  obj.spanBox(westMinX, -20.2, RIVER_Y + .2, southMaxZ + .38, .4, .36, stoneDark)
  obj.spanBox(-14.2, eastMaxX, RIVER_Y + .2, southMaxZ + .38, .4, .36, stoneDark)
  for (let px = westMinX + 1.2, idx = 1; px <= eastMaxX + 2.0; px += 3.1, idx++) {
    if (px > -20.6 && px < -13.8) continue // leave Enoden railway viaduct clear
    const zOff = southMaxZ + 1.05 + hash2D(idx, 17) * 1.4
    addPerimeterCluster(craft, px, RIVER_Y, zOff, idx + 600, idx % 2 === 0, idx % 4 === 0)
    if (idx % 3 === 0) {
      addPerimeterCluster(craft, px + 1.1, RIVER_Y, zOff + 2.8 + hash2D(idx, 23) * 1.8, idx + 650, true, false)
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
      addPerimeterCluster(craft, xOff, ey, pz, eastIdx, eastIdx % 2 === 0, withHyd && eastIdx % 3 === 0)
      if (eastIdx % 3 === 0) {
        addPerimeterCluster(craft, xOff + 2.6 + hash2D(eastIdx, 19) * 1.6, ey, pz + .8, eastIdx + 50, true, false)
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
      addPerimeterCluster(craft, xOff, wy, pz, westIdx, westIdx % 2 === 1, withHyd && westIdx % 3 === 0)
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
  // 4. Northern「月见山」(Tsukimi Mountain) Continuous Undulating Forested Ridge (Z < -64)
  // =========================================================================
  const {heightAt: mountainHeightAt} = buildTsukimiMountains(craft, {
    hillY: HILL_Y,
    minX: -235,
    maxX: 245,
    nearZ: -62,
    farZ: -215
  })
  // Hillside evergreens & sparse warm glowing hillside cabin windows perched on 月见山
  for (let i = 0; i < 56; i++) {
    const rx = -165 + hash2D(i, 11) * 370
    // Leave the foothill lots clear of tree trunks and hillside cabins.
    const rz = -108 - hash2D(i, 23) * 57
    const elev = mountainHeightAt(rx, rz)
    const treeH = 3.8 + hash2D(i, 37) * 3.4
    buildOrganicTree(craft, rx, elev - .18, rz, {
      height: treeH,
      seed: 1200 + i,
      trunkRadius: .15,
      barkColor: 0x322634,
      foliageColors: treePalette,
      compact: true
    })
    if (i % 5 === 0 && rz > -147) {
      const cx = rx + 3.8, cz = rz + 3.9
      const celev = mountainHeightAt(cx, cz) - .3
      // Sparse cozy hillside house silhouettes with tiny warm amber window specks
      const wall = houseBodyPalette[(i / 5) % houseBodyPalette.length]
      obj.box(cx, celev + .8, cz, 4.6, 5.6, 4.2, wall)
      obj.pitchedRoof(cx, celev + 3.6, cz, 4.6, 4.2, wall, roofPalette[i % roofPalette.length], .6)
      obj.box(cx, celev + 2.0, cz + 2.12, 1.1, .65, .08, 0xf5b562)
    }
  }

  // =========================================================================
  // 5. The outer town shares three batches: boxes, cylinders and gables.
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
      // Keep a low ring around the entire plan so claiming a lot never changes nearby rooflines.
      const near = max(westMinX - wx, wx - (PLAN_MAX_X + .5) * SIDE, abs(wz) - southMaxZ) < 2 * SIDE
      if (hash2D(gx - 31, gz + 47) > (near ? .88 : .62)) continue

      const groundY = wz < -8 ? HILL_Y : wz > 24 ? RIVER_Y : MAIN_Y
      const baseY = wz < -62 ? max(groundY, mountainHeightAt(wx, wz)) : groundY
      const tall = !near && hash2D(gx + 41, gz + 29) > .76
      const stories = (tall ? 3 : 1) + Math.floor(hash2D(gx + 7, gz) * 2)
      const bh = stories * 2.9 + .54
      const bodyCol = houseBodyPalette[Math.floor(hash2D(gx + 11, gz + 17) * houseBodyPalette.length)]
      const roofCol = roofPalette[Math.floor(hash2D(gx + 23, gz + 3) * roofPalette.length)]

      const wallHeight = baseY + bh - groundY + .1
      obj.box(wx, baseY + bh - wallHeight / 2, wz, bw, wallHeight, bd, bodyCol)
      if (!tall) {
        obj.pitchedRoof(wx, baseY + bh, wz, bw, bd, bodyCol, roofCol, .36 + hash2D(gx - 9, gz + 39) * .22, near)
      } else {
        obj.box(wx, baseY + bh + .3, wz, bw + .24, .6, bd + .24, roofCol)
        obj.box(wx + bw * .18, baseY + bh + .95, wz - bd * .12, bw * .32, .85, bd * .32, roofCol)
      }

      // Sparse warm amber & cool cyan glowing window dots on core-facing facades
      const front = wz < 0 ? 1 : -1
      const faceZ = wz + front * (bd / 2 + (near ? .02 : .09))
      const side = wx < 20 ? 1 : -1
      const faceX = wx + side * (bw / 2 + (near ? .02 : .09))
      const hand = h0 < .5 ? 1 : -1
      // Clip the paving to its lot to avoid coplanar overlaps between neighboring yards.
      const x0 = max(wx - hw, (gx - .5) * stepX), x1 = Math.min(wx + hw, (gx + .5) * stepX)
      const z0 = max(wz - hd, (gz - .5) * stepZ), z1 = Math.min(wz + hd, (gz + .5) * stepZ)
      paving.panel(6, hand > 0 ? x0 : x1, groundY + .006, front > 0 ? z1 : z0,
        hand*(x1-x0),0,0,0,0,-front*(z1-z0))
      if (near) {
        const trim = 0x536079
        const siding = h0 < .4 ? 0x554854 : 0x495573
        obj.panel(7,wx-bw/2,baseY+bh,faceZ,bw,0,0,0,-bh,0,siding)
        obj.panel(7,faceX,baseY+bh,wz-bd/2,0,0,bd,0,-bh,0,siding)
        const pipeX = wx + hand * (bw/2 - .17)
        obj.cyl(pipeX,baseY + bh/2,faceZ + front*.1,.075,bh,trim)
        obj.box(wx,baseY+bh-.1,faceZ,bw+.3,.16,.31,trim)
        const edgeX = wx - hand*(bw*.5+.33)
        obj.box(edgeX,baseY+.29,wz,.23,.72,bd+.57,stoneDark)
        obj.box(edgeX,baseY+.67,wz,.29,.07,bd+.61,stoneMid)
        obj.box(edgeX,baseY+.9,wz,.32,.46,bd*.78,hedgePalette[abs(gx+gz)%4])
        obj.box(wx-hand*bw*.25,baseY+2.29,faceZ+front*.23,.55,.14,.38,cedarDark)
        obj.box(wx-hand*bw*.25,baseY+2.2,faceZ+front*.23,.4,.08,.26,0xf5b562)
        // A stone plinth and a timber porch under a second, lower eave.
        obj.box(wx, baseY + .08, wz, bw + .64, .46, bd + .64, stoneDark)
        obj.box(wx, baseY + .08, faceZ + front * .44, bw * .92, .26, 1.24, stoneMid)
        obj.box(wx - hand * bw * .25, baseY + 1.2, faceZ, 1.56, 2.2, .14, windowDark)
        obj.box(wx - hand * bw * .25, baseY + 1.2, faceZ + front * .08, .12, 2.2, .1, cedar)
        obj.panel(3,wx - hand*bw*.25 - .72,baseY+2.24,faceZ+front*.1,1.44,0,0,0,-1.95,0)
        obj.box(wx, baseY + 2.63, faceZ + front * .43, bw * .98, .16, 1.31, roofCol, front * .23)
        for (const dx of [-.42,.42]) obj.box(wx + bw * dx, baseY + 1.31, faceZ + front * .84, .15, 2.48, .15, cedarDark)
        if (h0 > .45) {
          const px = wx + hand * bw * .31, pz = faceZ + front*.85
          obj.box(px,baseY+.43,pz,.82,.48,.44,cedarDark)
          obj.cyl(px,baseY+.83,pz,.41,.5,hedgePalette[2])
        } else {
          obj.box(faceX+side*.26,baseY+.64,wz-bd*.26,.52,.96,1.23,stoneMid)
          obj.panel(3,faceX+side*.53,baseY+1.03,wz-bd*.26-.52,0,0,1.04,0,-.78,0)
        }
      } else {
        const entryX = wx - hand * bw / (tall ? 3 : 4)
        obj.panel(3, entryX - .7, baseY+2.16, faceZ, 1.4,0,0, 0,-2.2,0)
        obj.box(entryX, baseY+2.26, faceZ+front*.28, 1.78,.12,.84, roofCol)
      }
      for (let fl = 0; fl < stories; fl++) {
        const wy = baseY + 1.65 + fl * 2.9
        const lit = hash2D(gx + fl * 13, gz + fl * 7 + 37)
        const glass = lit > .66 ? 1 : lit > .48 ? 2 : 0
        if (near) {
          const px = wx + hand * bw * .2
          obj.box(px, wy, faceZ, 2.08, 1.24, .12, windowDark)
          obj.panel(glass,px-.98,wy+.57,faceZ+front*.1,1.96,0,0,0,-1.14,0)
          obj.box(px, wy, faceZ + front * .09, .1, 1.24, .1, cedar)
          obj.box(px, wy - .63, faceZ + front * .11, 2.26, .13, .34, stoneMid)
          if (fl) {
            obj.box(wx - hand * bw * .24, wy, faceZ, 1.68, 1.24, .12, windowDark)
            obj.panel(lit < .28 ? 2 : 3,wx-hand*bw*.24-.8,wy+.58,faceZ+front*.1,1.6,0,0,0,-1.16,0)
            const railZ = faceZ + front*.76
            obj.box(wx, wy - .07, railZ, bw * .85, .1, .13, stoneLight)
            obj.box(wx, wy - .83, railZ, bw * .85, .23, .12, cedarDark)
            for (let j = -4; j <= 4; j++) obj.box(wx + j*bw*.105, wy-.5, railZ, .065,.89,.08, stoneMid)
            for (const end of [-1,1]) obj.box(wx+end*bw*.42,wy-.07,faceZ+front*.38,.1,.1,.76,stoneLight)
            obj.box(wx, wy - 1.02, faceZ + front * .38, bw * .85, .13, .86, stoneDark)
            const flowerX = wx + hand * bw * .27
            obj.box(flowerX,wy-.28,railZ+front*.1,1.14,.27,.32,0x814a37)
            for (const offset of [-.34,0,.34]) {
              obj.cyl(flowerX+offset,wy-.13,railZ+front*.1,.19,offset===0?.52:.32,0x396444)
            }
          }
          obj.box(faceX, wy, wz, .12, 1.04, bd * .35, windowDark)
          obj.panel(lit < .18 ? 2 : 0,faceX+side*.1,wy+.49,wz-bd*.17,0,0,bd*.34,0,-.98,0)
          obj.box(faceX + side * .09, wy, wz, .1, 1.04, .13, cedar)
          obj.box(faceX + side * .11, wy + .58, wz, .48, .13, bd * .4, roofCol)
        } else {
          const rooms = tall ? 3 : 2
          for (let i = 0; i < rooms; i++) {
            if (!fl && i === (hand > 0 ? 0 : rooms - 1)) continue
            const shift = (i+.5)/rooms - .5
            const frontLit = lit > .63 && i === fl % rooms
            const sideLit = lit < .23 && i === (fl+1) % rooms
            obj.panel(frontLit ? 2 : 0,wx+bw*(shift-.11),wy+.54,faceZ,bw*.22,0,0,0,-1.08,0)
            obj.panel(sideLit ? 1 : 0,faceX,wy+.54,wz+bd*(shift-.1),0,0,bd*.2,0,-1.08,0)
          }
        }
      }

      // Occasional distant streetlamp orb or suburban evergreen beside the house
      if (hash2D(gx + 97, gz + 101) > (near ? .52 : .7)) {
        const tx = wx + hand * (bw * .5 + .95), tz = wz + bd * .36
        if (near) {
          buildOrganicTree(craft,tx,baseY,tz,{height:3.2 + h0 * 1.6,seed:gx*91+gz,compact:true})
        } else {
          const leaves = treePalette[abs(gx + gz) % treePalette.length]
          obj.cyl(tx, baseY + .65, tz, .12, 1.5, cedarDark)
          obj.cyl(tx, baseY + 1.88, tz, .95, 1.28, leaves)
          obj.cyl(tx, baseY + 2.86, tz, .62, .75, leaves)
        }
      } else if (hash2D(gx + 107, gz + 113) > .76) {
        obj.cyl(wx - bw * .58, baseY + 2.1, wz + bd * .52, .08, 4.2, dark)
        obj.box(wx - bw * .58, baseY + 4.3, wz + bd * .52, .26, .26, .26, 0xffcc72)
      }

      buildings.push({x: wx, z: wz, w: bw, d: bd, stories})
    }
  }

  const syncWindows = obj.finish()
  const syncPaving = paving.finish()
  craft.finish()

  function update(time, {reducedMotion = false} = {}) {
    // Three uploads geometry before onBeforeRender, even for a single still.
    syncWindows?.()
    syncPaving?.()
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
