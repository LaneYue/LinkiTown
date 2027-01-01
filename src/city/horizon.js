import {createBatches,palette} from '../render/instances.js'
import {createMeshBuilder} from '../render/mesh-builder.js'
import {buildOrganicTree,buildHydrangeaBush,buildTsukimiMountains} from './craft.js'
import * as T from 'three'
import {SIDE} from './layout.js'
import {addSea} from './sea.js'
import {woodlandTree} from './headland.js'
import {surfaceMaterial} from '../render/surface.js'
import {ESTUARY_X, WATER_Y, canalWallV} from './canal.js'
import {hillWallV} from './terrain.js'
import {PLAN_MAX_X} from './town-plan.js'
import {GROUND_PALETTE,WALL_SCALE,makeWeatheredStoneWallTexture} from './ground-textures.js'

const {PI, abs, cos, hypot, max, sin} = Math

const HILL_Y = 4.2
const MAIN_Y = 0.0
const RIVER_Y = -2.4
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
const sidingPalette = [0x92816b, 0x617369, 0x8191a3, 0xb2a28a, 0x675652]
const tilePalette = [0x365062, 0x5a4948, 0x293952, 0x3e4d63, 0x37475c]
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
  function panel(tile, x,y,z, dx,dy,dz, ex,ey,ez, tint = 0xffffff, inset = 0) {
    const k = vertices.length / 3, color = new T.Color(tint)
    // Trim both geometry and UVs at the ridge so the roof tiles stay parallel.
    for (const [u,v] of [[inset,0],[1-inset,0],[1,1],[0,1]]) {
      vertices.push(x+dx*u+ex*v, y+dy*u+ey*v, z+dz*u+ez*v)
      if (tile === 1 || tile === 2) litUVs.push(uv.length)
      uv.push((tile%4+.04+u*.92)/4, 1-(Math.floor(tile/4)+.04+v*.92)/2)
      colors.push(color.r,color.g,color.b)
    }
    if (inset < .5) indices.push(k,k+1,k+2)
    indices.push(k,k+2,k+3)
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
  function hipRoof(x,y,z,w,d,roof,slope,slate) {
    // Two trapezoids and two hips, with a level soffit under the whole overhang.
    const a = w/2 + .42, b = d/2 + .42
    const alongX = w > d
    const ridge = max(a,b) - .76 * Math.min(a,b)
    const rx = alongX ? ridge : 0, rz = alongX ? 0 : ridge
    const rise = Math.min(a,b) * slope
    const top = y + rise
    addBox(x,y-.1,z,2*a,.2,2*b,roof)
    for (const side of [-1,1]) {
      details.panel(4,x-a,top,z+side*rz,2*a,0,0,0,-rise,side*(b-rz),slate,(a-rx)/(2*a))
      details.panel(4,x+side*rx,top,z-b,0,0,2*b,side*(a-rx),-rise,0,slate,(b-rz)/(2*b))
      for (const end of [-1,1]) {
        const dx = side*(a-rx), dz = end*(b-rz)
        addBox(x+side*rx+dx/2,y+rise/2+.04,z+end*rz+dz/2,hypot(dx,dz,rise)+.1,.12,.16,roof,
          0,-Math.atan2(dz,dx),-Math.atan2(rise,hypot(dx,dz)))
      }
    }
    addBox(x,top+.07,z,alongX ? ridge*2+.26 : .19,.21,alongX ? .19 : ridge*2+.26,roof)
  }
  function pitchedRoof(x, y, z, w, d, wall, roof, slope, slate = null) {
    const alongX = w > d
    const span = Math.min(w, d), length = max(w, d)
    const rise = span * .5 * slope
    gable(x, y, z, span, rise, length, wall, 0, alongX ? PI / 2 : 0)
    if (slate) {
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
      if (slate) {
        const top = y + rise + .065 + .095 / cos(pitch)
        const len = length + .6, edge = run + .03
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
    hipRoof,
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
  if (withHydrangea) {
    buildHydrangeaBush(craft, x, y + .02, z, {
      radius: r1 * 1.08,
      seed: seed + 17,
      foliageColors: hedgePalette,
      flowerColors: hydrangeaPalette
    })
  } else craft.withFrame({x,y,z,sx:r1,sy:r1,sz:r1,anchorCell:true}, () => {
    craft.withFrame({y:.39,ry:seed*1.1},()=>craft.displacedDome(.72,.42,.63,7,4,{
      color: hedgePalette[seed % hedgePalette.length],
      surface: 4,
      wobble: .29,
      phase: seed * 1.7,
      aoBottom: .52,
      aoTop: .98,
      motion: .16
    }))
    // The small leaf sprays replace a second solid dome and disappear at a distance.
    for (let i=0;i<12;i++) {
      const a=seed+i*2.4, dx=cos(a), dz=sin(a)
      const rise = .24 + hash2D(seed,i)*.62
      craft.grid(1,1,{botanical:1,cluster:[0,.34,0],canopy:i%2===0,surface:4,doubleSided:true,fine:true,
        color:i%2 ? 0x426c41 : 0x386350,grain:hash2D(i,seed)},(u,v,p)=>{
        const reach=.18+v*.81, side=(u-.5)*1.04
        p.x=dx*reach-dz*side
        p.y=.42+rise*v+.18*side
        p.z=dz*reach+dx*side
        p.ao=.46+.54*v
        p.motion=.05+.27*v
      })
    }
  })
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

function roofAerial(obj,x,y,z,angle) {
  const metal = 0x404553
  obj.box(x,y+.54,z,.055,1.72,.055,metal)
  obj.box(x,y+1.31,z,1.71,.04,.04,metal,0,angle)
  for (let i=0; i<4; i++) {
    const offset = i*.43-.64
    obj.box(x+offset*cos(angle),y+1.32,z-offset*sin(angle),.036,.036,.94-i*.12,metal,0,angle)
  }
}

// The lower timber cladding wraps the building, including the rear seen from the hill.
function cladHouse(obj,x,y,z,w,h,d,siding,wood) {
  const plinth = h > 5 ? 3.1 : 1
  for (const dir of [-1,1]) {
    for (const [top,bottom,tint] of [[h,plinth,siding],[plinth,0,wood]]) {
      obj.panel(7,x-w/2,y+top,z+dir*(d/2+.02),w,0,0,0,bottom-top,0,tint)
      obj.panel(7,x+dir*(w/2+.02),y+top,z-d/2,0,0,d,0,bottom-top,0,tint)
    }
  }
  obj.box(x,y+plinth,z,w+.19,.14,d+.19,cedarDark)
}

function veranda(obj,x,y,z,w,front,hand,solid) {
  const rail = z + front*.76
  const size = w * (solid ? .69 : .85), center = x + (solid ? hand*w*.06 : 0)
  obj.box(center,y-1.02,z+front*.38,size,.13,.86,stoneDark)
  obj.box(center,y-.07,rail,size,.1,.13,stoneLight)
  for (const end of [-1,1]) {
    obj.box(center+end*(size-.09)/2,y-.07,z+front*.38,.1,.1,.76,stoneLight)
  }
  if (solid) {
    obj.box(center,y-.58,rail,size,.72,.12,stoneMid)
    for (const dx of [-.49,0,.49]) obj.box(center+dx*size,y-.19,rail,.07,.25,.08,ink)
    // Laundry hung behind the parapet catches light without obscuring the windows.
    for (const dx of [-1,1]) obj.box(center+dx*1.22,y+.31,z+front*.5,.047,2.64,.047,ink)
    obj.box(center,y+1.53,z+front*.5,2.78,.046,.046,stoneDark)
    for (const [offset,length,color] of [[-.76,.95,0xbfd3d4],[0,1.32,0xd7cbab],[.77,.96,0x688ba9]]) {
      obj.box(center+offset,y+1.53-length/2,z+front*.5,.59,length,.063,color,-front*.05)
    }
  } else {
    obj.box(center,y-.83,rail,size,.23,.12,cedarDark)
    for (let j=-4;j<=4;j++) obj.box(center+j*size*.123,y-.5,rail,.065,.89,.08,stoneMid)
    const flowerX = x + hand*w*.27
    obj.box(flowerX,y-.28,rail+front*.1,1.14,.27,.32,0x814a37)
    for (const offset of [-.34,0,.34]) {
      obj.cyl(flowerX+offset,y-.13,rail+front*.1,.19,offset===0?.52:.32,0x396444)
    }
  }
}

function gardenWall(obj,x,y,z,w,front,hand,timber) {
  const span=w*.39, mid=x+hand*w*.235, edge=z+front*.98
  obj.box(mid,y+.4,edge,span,.52,.28,stoneDark)
  obj.box(mid,y+.69,edge,span+.04,.09,.32,stoneMid)
  const postX=x+hand*w*.04
  obj.box(postX,y+.72,edge,.46,1.18,.34,stoneMid)
  obj.box(postX,y+1.33,edge,.52,.08,.4,stoneLight)
  obj.box(postX,y+.84,edge+front*.185,.35,.092,.05,ink)
  obj.box(postX,y+1.16,edge+front*.185,.28,.127,.04,cedarDark)
  if (timber) {
    for (let i=1;i<=3;i++) obj.box(mid,y+.7+i*.15,edge-front*.06,span,.105,.083,cedar)
  } else {
    obj.box(mid,y+.97,edge-front*.12,span-.2,.57,.43,hedgePalette[2])
  }
}

export function createHorizon({ground, objects, home, layout}) {
  const westMinX = ESTUARY_X
  const eastMaxX = (layout.activeMaxX + .5) * SIDE
  const northMinZ = -56.0
  const southMaxZ = 56.0
  const mainEnd = layout.market?.maxX ?? eastMaxX
  const hillEnd = layout.hillside?.maxX ?? eastMaxX
  const eastBarrierX = mainEnd - .55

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
  addPlane(ground, westMinX, OUTER, -OUTER, northMinZ, HILL_Y - .05, skirtHillMat)
  // South skirt (Z in [56, OUTER], y = -2.45)
  addPlane(ground, westMinX, OUTER, southMaxZ, OUTER, RIVER_Y - .05, skirtSouthMat)
  const updateSea = addSea(ground, craft, obj, home, westMinX, OUTER)
  // East skirt (X in [eastMaxX, OUTER], stepped by tier & split cleanly around open canal Z in [24.6, 33.6]!)
  addPlane(ground, hillEnd, OUTER, northMinZ, -8.0, HILL_Y - .05, skirtHillMat)
  addPlane(ground, eastMaxX, OUTER, -8.0, 24.0, MAIN_Y - .05, skirtMat)
  addPlane(ground, eastMaxX, OUTER, 33.6, southMaxZ, RIVER_Y - .05, skirtSouthMat)

  // Soft 24m charcoal-slate-to-indigo perimeter fade aprons with blended corners in the east
  const apronW = 24.0
  // Note: PlaneGeometry UV v=1 is north (-Z) and v=0 is south (+Z) after rotation.x = -PI/2; canvas y=0 is v=1.
  addFadeApron(ground, westMinX, eastMaxX, northMinZ - apronW, northMinZ, HILL_Y - .015, '#2f394c', '#131c33', 'v', true)
  addFadeApron(ground, westMinX, eastMaxX, southMaxZ, southMaxZ + apronW, RIVER_Y - .015, '#2f394c', '#10172b', 'v', false)
  // East side aprons (west edge u=0 touches core -> fade east to u=1)
  addFadeApron(ground, hillEnd, hillEnd + apronW, northMinZ, -8.0, HILL_Y - .015, '#2f394c', '#131c33', 'u', false)
  addFadeApron(ground, mainEnd, mainEnd + apronW, -8.0, 24.0, MAIN_Y - .015, '#242c3e', '#11192e', 'u', false)
  addFadeApron(ground, eastMaxX, eastMaxX + apronW, 33.6, southMaxZ, RIVER_Y - .015, '#2f394c', '#10172b', 'u', false)
  addCornerFade(ground, eastMaxX, eastMaxX + apronW, northMinZ - apronW, northMinZ, HILL_Y - .015, '#2f394c', '#131c33', 0, 128)
  addCornerFade(ground, eastMaxX, eastMaxX + apronW, southMaxZ, southMaxZ + apronW, RIVER_Y - .015, '#2f394c', '#10172b', 0, 0)

  // Clean vertical transition risers along tier step lines outside the core so aerial views see zero gaps or background slits
  {
    const x0 = eastMaxX, x1 = OUTER
    // Continue the lit courses to the horizon without tessellating distant walls.
    const wall=makeWeatheredStoneWallTexture({mossTop:true})
    function face(start,bottom,top,z,course){
      const geo=new T.PlaneGeometry(x1-start,top-bottom)
      const uv=geo.attributes.uv
      for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)?x1:start)/WALL_SCALE,course(uv.getY(i)?top:bottom))
      const material=home?.environment?surfaceMaterial(home.environment,{wallMap:wall,canal:course===canalWallV})
        :new T.MeshBasicMaterial({map:wall})
      const mesh=new T.Mesh(geo,material)
      mesh.position.set((x1+start)/2,(bottom+top)/2,z)
      ground.add(mesh)
    }
    face(hillEnd,MAIN_Y-.1,HILL_Y+.1,-8,hillWallV)
    face(x0,WATER_Y-.25,MAIN_Y+.25,24.6,canalWallV)
    addPlane(ground, x0, x1, 24.0, 24.65, MAIN_Y - .04, skirtMat)
  }

  // =========================================================================
  // 2. Smooth Road & Canal Continuations extending deep into the misty horizon (to +/-OUTER)
  // =========================================================================
  const roadTex = makeContRoadTexture()
  const stoneTex = makeContStoneTexture()

  // T0 Main Street asphalt continuation all the way east into the night fog
  addTiledPlane(ground, mainEnd, OUTER, 3.64, 12.36, MAIN_Y + .005, roadTex, 10, 8.72)
  // T+1 Upper Kamakura Stone Street continuation east into the fog
  addTiledPlane(ground, hillEnd, OUTER, -44.36, -35.64, HILL_Y + .005, stoneTex, 6, 8.72)
  // The east embankment continues into distant neighborhoods. The west end opens to the sea.
  {
    const cx0 = eastMaxX, cx1 = OUTER
    obj.spanBox(cx0, cx1, WATER_Y - .55, 29.1, .22, 9.8, 0x10182b)
    obj.spanBox(cx0, cx1, (WATER_Y + MAIN_Y) / 2 - .1, 24.3, MAIN_Y - WATER_Y + .5, .65, stoneDark)
    obj.spanBox(cx0, cx1, MAIN_Y + .04, 24.3, .11, .74, stoneMid)
    obj.spanBox(cx0, cx1, (WATER_Y + RIVER_Y) / 2 - .1, 33.75, RIVER_Y - WATER_Y + .5, .4, stoneDark)
    obj.spanBox(cx0, cx1, RIVER_Y + .04, 33.75, .1, .48, stoneMid)
    addTiledPlane(ground, cx0, cx1, 33.6, 38.6, RIVER_Y + .004, stoneTex, 4.5, 4.5)
    // Tapering warm amber canal-wash & promenade lamp sprites fading smoothly into the mist
    for (let step = 1; step <= 6; step++) {
      const gx = eastMaxX + step * 12.5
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

  // Keep the planting strip behind the low wall and out of the house porches.
  obj.spanBox(westMinX, -20.2, RIVER_Y + .2, southMaxZ + .38, .4, .36, stoneDark)
  obj.spanBox(-14.2, eastMaxX, RIVER_Y + .2, southMaxZ + .38, .4, .36, stoneDark)
  for (const [start,end] of [[westMinX,-20.2],[-14.2,eastMaxX]]) {
    obj.spanBox(start,end,RIVER_Y+.08,southMaxZ+1.19,.21,1.42,0x344830)
    obj.spanBox(start,end,RIVER_Y+.16,southMaxZ+1.96,.33,.16,stoneDark)
    obj.spanBox(start,end,RIVER_Y+.42,southMaxZ+.38,.08,.41,stoneMid)
  }
  for (let px = westMinX + 1.2, idx = 1; px <= eastMaxX - .65; px += 3.1, idx++) {
    if (px > -20.6 && px < -13.8) continue // leave Enoden railway viaduct clear
    const zOff = southMaxZ + 1.14 + hash2D(idx,17) * .24
    addPerimeterCluster(craft,px,RIVER_Y+.14,zOff,idx+600,idx%3!==2,idx%4===0)
    if (idx%4 !== 1 && px + 2.3 < eastMaxX && (px < -22.6 || px > -13.8)) {
      addPerimeterCluster(craft,px+1.54,RIVER_Y+.14,zOff+.11,idx+650,false,false)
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
    const edge = ey===MAIN_Y ? mainEnd : ey===HILL_Y ? hillEnd : eastMaxX
    obj.spanZBox(edge + .38, ey + .22, z0, z1, .34, .44, stoneDark)
    obj.spanZBox(edge + .38, ey + .56, z0, z1, .08, .28, cedarDark)
    for (let pz = z0 + 1.0; pz <= z1 - .6; pz += 3.0) {
      eastIdx++
      const xOff = edge + 1.1 + hash2D(eastIdx, 9) * 1.2
      addPerimeterCluster(craft, xOff, ey, pz, eastIdx, eastIdx % 2 === 0, withHyd && eastIdx % 3 === 0)
      if (eastIdx % 3 === 0) {
        addPerimeterCluster(craft, xOff + 2.6 + hash2D(eastIdx, 19) * 1.6, ey, pz + .8, eastIdx + 50, true, false)
      }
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
  const endRailX = hillEnd - .35
  obj.box(endRailX, HILL_Y + .92, -40.0, .09, .08, 8.4, cedar)
  obj.box(endRailX, HILL_Y + .48, -40.0, .06, .05, 8.4, ink)
  for (let rz = -44.0; rz <= -36.0; rz += 2.0) obj.box(endRailX, HILL_Y + .46, rz, .07, .92, .07, ink)
  obj.cyl(endRailX - .25, HILL_Y + .38, -40.0, .11, .76, dark)
  obj.cyl(endRailX - .25, HILL_Y + .64, -40.0, .08, .18, warmBulb)
  objects.add(makeGlowSprite(home, 0xffb456, endRailX - .25, HILL_Y + .68, -40.0, 2.0, .44))

  // 3C. T-1 Waterfront Promenade East End Safety Railing
  const riverRailX = eastMaxX - .35
  obj.box(riverRailX, RIVER_Y + .92, 39.0, .09, .08, 10.2, cedarDark)
  obj.box(riverRailX, RIVER_Y + .48, 39.0, .06, .05, 10.2, ink)
  for (let rz = 34.0; rz <= 44.0; rz += 2.0) obj.box(riverRailX, RIVER_Y + .46, rz, .07, .92, .07, ink)
  obj.cyl(riverRailX - .25, RIVER_Y + .38, 38.8, .11, .76, dark)
  obj.cyl(riverRailX - .25, RIVER_Y + .64, 38.8, .08, .18, warmBulb)
  objects.add(makeGlowSprite(home, 0xffb456, riverRailX - .25, RIVER_Y + .68, 38.8, 2.0, .44))

  // =========================================================================
  // 4. Northern「月见山」(Tsukimi Mountain) Continuous Undulating Forested Ridge (Z < -64)
  // =========================================================================
  const {heightAt: mountainHeightAt} = buildTsukimiMountains(craft, {
    hillY: HILL_Y,
    minX: westMinX,
    maxX: 245,
    nearZ: -62,
    farZ: -215
  })
  // Hillside evergreens & sparse warm glowing hillside cabin windows perched on 月见山
  for (let i = 0; i < 56; i++) {
    const rx = westMinX + 4 + hash2D(i, 11) * 241
    // Leave the foothill lots clear of tree trunks and hillside cabins.
    const rz = -108 - hash2D(i, 23) * 57
    const elev = mountainHeightAt(rx, rz)
    const treeH = 3.8 + hash2D(i, 37) * 3.4
    // Only silhouettes survive at this depth. Spend the branching budget along the town edge.
    craft.withFrame({cellKey:'horizon:ridge'},()=>
      woodlandTree(craft,rx,elev-.18,rz,treeH,hash2D(i,53),hash2D(i,67)))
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
  const coreMaxX = eastMaxX + 2.0
  const planEast = (PLAN_MAX_X + .5) * SIDE
  const coreMinZ = northMinZ - 2.0
  const coreMaxZ = southMaxZ + 2.0

  // Deterministic world-coordinate grid so expanding activeMaxX cleanly yields ONLY the newly claimed columns!
  const stepX = 16
  const stepZ = 16
  for (let gx = 0; gx <= 16; gx++) {
    for (let gz = -11; gz <= 12; gz++) {
      const h0 = hash2D(gx, gz)
      const wx = gx * stepX + (h0 - .5) * 5.2
      const wz = gz * stepZ + (hash2D(gx + 19, gz - 7) - .5) * 5.2

      // Keep inside outer circular horizon radius ~220m
      const radial = hypot(wx - 20, wz)
      if (radial > 220) continue

      const bw = 5.4 + hash2D(gx + 3, gz + 5) * 6.4
      const bd = 5.2 + hash2D(gx + 9, gz + 13) * 6.2
      const hw = bw / 2 + 1.2, hd = bd / 2 + 1.2

      // Reserve the active town and the mountain village above the railway.
      if (wx - hw < coreMaxX && wz + hd > coreMinZ && wz - hd < coreMaxZ) continue
      if (wx - hw < hillEnd+2 && wz + hd > coreMinZ && wz - hd < -8) continue
      if (wx - hw < mainEnd + 2 && wz + hd > -12 && wz - hd < 26) continue
      if (wz < northMinZ && wx - hw < planEast) continue
      // Leave both streets and the canal open.
      if (wz + hd > 1.5 && wz - hd < 14.5) continue // T0 Main Street corridor
      if (wz + hd > -46.5 && wz - hd < -33.5) continue // T+1 Upper Street corridor
      if (wz + hd > 22.0 && wz - hd < 36.2) continue // Tsukimi Canal corridor
      // Leave the northern mountain ridge mostly forested.
      if (wz < -96) continue
      // Keep a low ring around the entire plan so claiming a lot never changes nearby rooflines.
      const near = max(wx - planEast, abs(wz) - southMaxZ) < 2 * SIDE
      if (hash2D(gx - 31, gz + 47) > (near ? .88 : .62)) continue

      const groundY = wz < -8 ? HILL_Y : wz > 24 ? RIVER_Y : MAIN_Y
      const baseY = wz < -62 ? max(groundY, mountainHeightAt(wx, wz)) : groundY
      const tall = !near && hash2D(gx + 41, gz + 29) > .76
      const stories = (tall ? 3 : 1) + Math.floor(hash2D(gx + 7, gz) * 2)
      const bh = stories * 2.9 + .54
      const bodyCol = houseBodyPalette[Math.floor(hash2D(gx + 11, gz + 17) * houseBodyPalette.length)]
      const roofCol = roofPalette[Math.floor(hash2D(gx + 23, gz + 3) * roofPalette.length)]
      const style = hash2D(gx + 5,gz + 100)
      const siding = sidingPalette[Math.floor(hash2D(gx+12,gz+41)*sidingPalette.length)]

      const wallHeight = baseY + bh - groundY + .1
      obj.box(wx, baseY + bh - wallHeight / 2, wz, bw, wallHeight, bd, bodyCol)
      if (!tall) {
        const slope = .36 + hash2D(gx - 9, gz + 39) * .22
        const hip = near && (style < .26 || style > .75)
        const slate = near ? tilePalette[Math.floor(hash2D(gx+31,gz-19)*tilePalette.length)] : null
        if (hip) obj.hipRoof(wx,baseY+bh,wz,bw,bd,roofCol,slope,slate)
        else obj.pitchedRoof(wx,baseY+bh,wz,bw,bd,near ? siding : bodyCol,roofCol,slope,slate)
        if (near && stories === 2 && style > .4) {
          const ridgeY = baseY + bh + (Math.min(bw,bd)*.5 + (hip ? .42 : 0)) * slope
          roofAerial(obj,wx,ridgeY,wz,h0*PI)
        }
      } else {
        obj.box(wx, baseY + bh + .3, wz, bw + .24, .6, bd + .24, roofCol)
        obj.box(wx + bw * (style-.5)*.58, baseY + bh + 1.17, wz - bd * .12, bw * .32, 1.14, bd * .32, bodyCol)
        if (style < .4) obj.cyl(wx-bw*.22,baseY+bh+1.5,wz+bd*.15,.81,1.8,stoneMid)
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
        cladHouse(obj,wx,baseY,wz,bw,bh,bd,siding,style < .5 ? 0x765043 : 0x424958)
        const pipeX = wx + hand * (bw/2 - .17)
        obj.cyl(pipeX,baseY + bh/2,faceZ + front*.1,.075,bh,trim)
        obj.box(wx,baseY+bh-.1,faceZ,bw+.3,.16,.31,trim)
        obj.cyl(faceX+side*.09,baseY+bh/2,wz-front*(bd/2-.26),.067,bh,trim)
        obj.box(faceX,baseY+bh-.14,wz,.32,.13,bd+.28,trim)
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
        if (style > .32) gardenWall(obj,wx,baseY,faceZ,bw,front,hand,style > .7)
        if (h0 <= .45) {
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
            veranda(obj,wx,wy,faceZ,bw,front,hand,style>.56)
          }
          obj.box(faceX, wy, wz, .12, 1.04, bd * .35, windowDark)
          obj.panel(lit < .18 ? 2 : 0,faceX+side*.1,wy+.49,wz-bd*.17,0,0,bd*.34,0,-.98,0)
          obj.box(faceX + side * .09, wy, wz, .1, 1.04, .13, cedar)
          obj.box(faceX + side * .11, wy + .58, wz, .48, .13, bd * .4, roofCol)
          const bay = wz + front*bd*.32
          obj.panel(fl ? 3 : 0,faceX+side*.08,wy+.62,bay-.54,0,0,1.08,0,-.85,0)
          obj.box(faceX+side*.23,wy+.73,bay,.65,.09,1.45,roofCol,0,0,-side*.16)
          // A kitchen strip and a shutter at the back keep oblique views out of blank walls.
          obj.panel(lit < .35 ? 2 : 0,wx-bw*.22,wy+.44,wz-front*(bd/2+.065),bw*.44,0,0,0,-.86,0)
          obj.panel(fl ? 0 : 3,wx-side*(bw/2+.065),wy+.57,wz-bd*.21,0,0,bd*.42,0,-1.14,0)
        } else {
          const rooms = tall ? 3 : 2
          if (tall && fl) {
            // One projecting band per floor reads as an apartment gallery through the haze.
            if (style > .4) obj.box(wx,wy-.91,faceZ+front*.25,bw*.93,.49,.71,stoneMid)
            else obj.box(faceX+side*.25,wy-.91,wz,.71,.49,bd*.93,stoneDark)
          }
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

      // Keep individual yard trees in the foreground; batch distant silhouettes by district.
      if (hash2D(gx + 97, gz + 101) > (near ? .52 : .7)) {
        const tx = wx + hand * (bw * .5 + .95), tz = wz + bd * .36
        if (near) {
          buildOrganicTree(craft,tx,baseY,tz,{height:3.2 + h0 * 1.6,seed:gx*91+gz,compact:true})
        } else {
          craft.withFrame({cellKey:tz<0 ? 'horizon:north-gardens' : 'horizon:south-gardens'},()=>
            woodlandTree(craft,tx,baseY,tz,2.8+style*1.7,h0,style))
        }
      } else if (hash2D(gx + 107, gz + 113) > .76) {
        obj.cyl(wx - bw * .58, baseY + 2.1, wz + bd * .52, .08, 4.2, dark)
        obj.box(wx - bw * .58, baseY + 4.3, wz + bd * .52, .26, .26, .26, 0xffcc72)
      }

      buildings.push({x: wx, z: wz, w: bw, d: bd, stories})
    }
  }

  // Let the north ridge taper into the vacant hillside and the opposite bank.
  // Sample in world space so extending the street only removes the plots it reaches.
  const grove = []
  for(let i=0;i<930;i++){
    const x=-10+hash2D(i,114)*168, north=i%2===0
    const z=north ? -14-hash2D(i,83)*39 : 43+hash2D(i,86)*50
    if(x<(north?hillEnd:eastMaxX)+3 && z<60)continue
    if(north && (z< -31 && z> -48))continue
    if(buildings.some(p=>abs(x-p.x)<p.w/2+3.3 && abs(z-p.z)<p.d/2+3.3))continue
    if(grove.some(p=>(x-p.x)**2+(z-p.z)**2 < 2.5**2))continue
    grove.push({x,z})
    const y=north?HILL_Y:RIVER_Y
    const h=3.4+hash2D(i,3)*4.6
    const edge = north ? hillEnd : eastMaxX
    if (max(x-edge,abs(z)-southMaxZ)<22) {
      buildOrganicTree(craft,x,y,z,{height:h*.95,trunkRadius:h*.029,seed:i+700,compact:true})
      const angle = i*2.4
      craft.withFrame({x:x+.8*cos(angle),y:y+.42,z:z+.8*sin(angle),ry:angle},()=>
        craft.displacedDome(1.43,.48,.78,7,3,{surface:4,color:hedgePalette[i%4],wobble:.3,phase:i,aoBottom:.42}))
    } else {
      woodlandTree(craft,x,y,z,h,hash2D(i,62),hash2D(i,16))
    }
    craft.withFrame({x,y:y-.15,z},()=>craft.displacedDome(2.72,.39,2.16,7,3,
      {surface:4,color:0x374b37,wobble:.28,phase:i}))
  }

  // The peripheral roads and yards use unlit night textures. Expose them with the town.
  const streets = new Map()
  for (const {material} of ground.children) {
    if (material?.isMeshBasicMaterial && material.map) streets.set(material,material.color.clone())
  }
  let daylight
  const syncWindows = obj.finish()
  const syncPaving = paving.finish()
  craft.finish()

  function update(time, {reducedMotion = false} = {}) {
    // Three uploads geometry before onBeforeRender, even for a single still.
    syncWindows?.()
    syncPaving?.()
    const day = home?.environment?.profile.day
    if (day !== daylight) {
      daylight = day
      for (const [material,night] of streets) {
        material.color.copy(night)
        if (day) {
          if (material.map === lanes) material.color.setHex(0x6c809a)
          else material.color.multiply(new T.Color(6.2,5.4,3.8))
        }
      }
    }
    updateSea(time, reducedMotion)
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
