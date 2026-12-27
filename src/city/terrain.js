import {createBatches,palette} from '../render/instances.js'
import {createMeshBuilder,createBeveledStepGeometry} from '../render/mesh-builder.js'
import {buildOrganicTree,buildHydrangeaBush,buildStoneLantern,buildToriiGate} from './craft.js'
import * as T from 'three'
import {ALLEY_EDGE, CURB, SIDE} from './layout.js'
import {SIDEWALK} from './shop.js'
import {createWetMaterial} from './wet-shader.js'
import {
  GROUND_PALETTE,
  makeAshlarFlagstoneTexture,
  makeWeatheredStoneWallTexture,
  makeWetCedarDeckTexture,
  makeWetAsphaltTexture,
  makeConcreteSidewalkTexture,
  makeSlopeORingTexture
} from './ground-textures.js'
import {R} from '../runtime/physics/index.js'
import {surfaceMaterial,finishes} from '../render/surface.js'

const {PI, abs, atan2, cos, hypot, max, min, sin} = Math

export const HILL_Y = 4.2
export const MAIN_Y = 0.0
export const RIVER_Y = -2.4
export const WATER_Y = -3.4
export const CLIFF_Z = -12.0

// North transition band passages (row = -1, Z in [-24, -8])
export const SLOPE_STAIR_X0 = 3.1
export const SLOPE_ROAD_X0 = 4.72
export const SLOPE_ROAD_X1 = 9.18
export const STAIR_ALLEY_X0 = 40.5
export const STAIR_ALLEY_X1 = 44.5

const ink = 0x182541
const dark = 0x1c2334
const stoneDark = GROUND_PALETTE.stoneDarkHex
const stoneMid = GROUND_PALETTE.stoneMidHex
const stoneLight = GROUND_PALETTE.stoneLightHex
const mossStone = GROUND_PALETTE.mossStoneHex
const steel = 0x76859b
const poleGrey = 0x59617e
const wireDark = 0x10162a
const cedar = GROUND_PALETTE.cedarWarmHex
const cedarDark = GROUND_PALETTE.cedarDarkHex
const vermilion = 0xd44638
const vermilionDark = 0x9b2c25
const warmLed = 0xffc870
const warmBulb = 0xffda8e
const hydrangeaColors = [0x6278e8, 0x8b6de0, 0x55a4e6, 0x7c8cf2, 0x9c7be6]
const foliageColors = [0x1c4a55, 0x245b5e, 0x276e64, 0x397b68, 0x224c4f]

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
  stone:[stoneDark,stoneMid,stoneLight,mossStone],wood:[cedar,cedarDark,0x4f3641],
  iron:[ink,steel,poleGrey],strip:[warmLed],bulb:[warmBulb,0xffd584],
  lacquer:[vermilion,vermilionDark],flower:hydrangeaColors,leaf:foliageColors
})

function shapes(parent,environment,lanterns) {
  const {add,finish}=createBatches(parent,environment,{tags,lanterns})
  const addBox = add(new T.BoxGeometry())
  const addStep = add(createBeveledStepGeometry({bevelZ: .065, bevelY: .16, bevelX: .012}))
  const addCyl = add(new T.CylinderGeometry(1, 1, 1, 10))
  const addLeaf = add(new T.IcosahedronGeometry(1, 0))
  function spanBox(x0, x1, y, z, h, d, rgb, rx = 0) {
    const total = x1 - x0
    if (total <= .01) return
    const chunks = max(1, Math.ceil(total / 15))
    const step = total / chunks
    for (let i = 0; i < chunks; i++) {
      addBox(x0 + (i + .5) * step, y, z, step, h, d, rgb, rx, 0, 0)
    }
  }
  function spanZBox(x, y, z0, z1, w, h, rgb) {
    const total = z1 - z0
    if (total <= .01) return
    const chunks = max(1, Math.ceil(total / 15))
    const step = total / chunks
    for (let i = 0; i < chunks; i++) {
      addBox(x, y, z0 + (i + .5) * step, w, h, step, rgb)
    }
  }
  return {
    box: addBox,
    step: addStep,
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
  if(home?.environment)sprite.onBeforeRender=()=>{sprite.material.opacity=opacity*home.environment.profile.lamps}
  return sprite
}

function catenary(parent, a, b, sag, radius, material) {
  const pts = []
  const steps = 10
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    pts.push(new T.Vector3(
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t - 4 * t * (1 - t) * sag,
      a[2] + (b[2] - a[2]) * t
    ))
  }
  const curve = new T.CatmullRomCurve3(pts)
  parent.add(new T.Mesh(new T.TubeGeometry(curve, 16, radius, 5, false), material))
}

function addTiledWetPlane(ground, home, x0, x1, z0, z1, y, map, repeatScale = 5.8, isWalk = true) {
  const w = x1 - x0, d = z1 - z0
  if (w <= .01 || d <= .01) return null
  const geo = new T.PlaneGeometry(w, d)
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * (w / repeatScale), uv.getY(i) * (d / repeatScale))
  }
  const cloned = map.clone ? map.clone() : map
  cloned.needsUpdate = true
  cloned.wrapS = cloned.wrapT = T.RepeatWrapping
  const mesh = new T.Mesh(geo, createWetMaterial(home, cloned, isWalk))
  mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2)
  mesh.rotation.x = -PI / 2
  ground.add(mesh)
  return mesh
}

function addRailSegment(obj, x0, x1, z, baseY, height = .92, postColor = ink, topColor = cedarDark) {
  const len = x1 - x0
  if (len <= .15) return
  obj.spanBox(x0, x1, baseY + height, z, .07, .08, topColor)
  obj.spanBox(x0, x1, baseY + height * .52, z, .04, .045, postColor)
  const posts = max(2, Math.round(len / 1.9) + 1)
  for (let i = 0; i < posts; i++) {
    const px = x0 + (len * i) / (posts - 1)
    obj.box(px, baseY + height / 2, z, .065, height, .065, postColor)
  }
}

function addZRailSegment(obj, x, z0, z1, baseY, height = .92, postColor = ink, topColor = cedarDark) {
  const len = z1 - z0
  if (len <= .15) return
  obj.spanZBox(x, baseY + height, z0, z1, .08, .07, topColor)
  obj.spanZBox(x, baseY + height * .52, z0, z1, .045, .04, postColor)
  const posts = max(2, Math.round(len / 1.9) + 1)
  for (let i = 0; i < posts; i++) {
    const pz = z0 + (len * i) / (posts - 1)
    obj.box(x, baseY + height / 2, pz, .065, height, .065, postColor)
  }
}

function addRetainingSideFace(objects, wallFaceMat, x, z0, z1, y0, y1, normalSignX) {
  const d = z1 - z0, h = y1 - y0
  if (d <= .1 || h <= .1) return
  const geo = new T.PlaneGeometry(d, h)
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (d / 5.5), uv.getY(i) * (h / 2.4))
  const mesh = new T.Mesh(geo, wallFaceMat)
  mesh.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2)
  mesh.rotation.y = normalSignX > 0 ? PI / 2 : -PI / 2
  objects.add(mesh)
}

function addHydrangeaBush(craft, x, y, z, radius = .65, seed = 1) {
  buildHydrangeaBush(craft, x, y, z, {
    radius,
    seed,
    planted: y === HILL_Y,
    foliageColors,
    flowerColors: hydrangeaColors
  })
}

function addHillsideTree(craft, x, y, z, h = 4.2, seed = 1) {
  buildOrganicTree(craft, x, y, z, {
    height: h,
    seed,
    planted: true,
    trunkRadius: .15,
    barkColor: 0x4f3641,
    foliageColors
  })
}

function addStoneLantern(craft, objects, home, x, y, z) {
  buildStoneLantern(craft, x, y, z, {
    stoneDark,
    stoneMid,
    stoneLight,
    bulbColor: warmBulb
  })
  objects.add(makeGlowSprite(home, 0xffb354, x, y + 1.44, z, 2.4, .56))
}

function addToriiGate(craft, x, y, z) {
  buildToriiGate(craft, x, y, z, {
    halfSpan: 2.15,
    pillarH: 3.75,
    vermilion,
    ink,
    gold: 0xe8bc66
  })
}

function addKamakuraLamp(craft, objects, home, x, y, z) {
  // Beveled stone plinth + chamfered cedar timber post + curved Japanese lantern cap
  craft.bevelBox(x, y + .13, z, .34, .26, .34, {
    color: stoneDark, surface: finishes.stone, bevel: .03, aoBottom: .58, aoTop: .95
  })
  craft.bevelBox(x, y + 1.85, z, .14, 3.28, .14, {
    color: cedarDark, surface: finishes.wood, bevel: .018, aoBottom: .78, aoTop: .98
  })
  craft.bevelBox(x, y + 3.26, z, .20, .28, .20, {
    color: warmBulb, surface: finishes.bulb, bevel: .02, aoBottom: 1, aoTop: 1
  })
  for (const sx of [-.125, .125]) {
    for (const sz of [-.125, .125]) {
      craft.bevelBox(x + sx, y + 3.26, z + sz, .042, .38, .042, {
        color: dark, surface: finishes.iron, bevel: .008, fine: true
      })
    }
  }
  craft.withFrame({x, y: y + 3.45, z}, () => {
    craft.grid(8, 2, {color: ink, surface: finishes.iron, wrapU: true}, (u, v, o) => {
      const a = u * PI * 2 + PI / 4
      const corner = 1 / max(abs(cos(a)), abs(sin(a)))
      const r = (.25 * (1 - v * .76)) * corner
      o.x = sin(a) * r
      o.y = v * .16 + (1 - v) * (1 - v) * .025 * (corner - 1)
      o.z = cos(a) * r
      o.ao = .76 + .24 * v
    })
  })
  objects.add(makeGlowSprite(home, 0xffb65e, x, y + 3.26, z, 2.8, .52))
}

function addCascadingIvy(craft, x, y, z, width, length, seed) {
  craft.withFrame({x, y: y + .18, z, anchorCell: true}, () => {
    const count = 5 + seed % 4
    for (let k = 0; k < count; k++) {
      const offset = k / (count - 1) - .5
      const phase = seed * 3.7 + k * 2.4
      const drop = length * (1.06 + .43 * sin(phase) - .54 * abs(offset))
      const grain = .5 + .5 * cos(phase)
      const nodes = []
      for (let j = 0; j <= 9; j++) {
        const t = j / 9
        nodes.push([width * (offset * (1 + t * .45) + sin(phase + 5 * t) * .1),
          (j === 0 ? .035 : .08) - drop * t, j === 0 ? -.1 : .16 + .05 * sin(phase + t * PI)])
      }
      craft.grid(1, 9, {
        color: 0x446448, surface: finishes.leaf, grain, flip: true, doubleSided: true, fine: true
      }, (u, v, o) => {
        const [cx, cy, cz] = nodes[Math.round(v * 9)]
        o.x = cx + (u - .5) * .009
        o.y = cy
        o.z = cz
        o.motion = v * .25
      })
      // Each folded leaf starts on a stem node and shares its wind phase.
      for (const [j, [cx, cy, cz]] of nodes.entries()) {
        const size = (.165 - .007 * j) * (1 + .27 * sin(j + phase))
        const lean = (j % 2 ? 1 : -1) * (.54 + grain * .83)
        craft.grid(2, 2, {
          color: [0x52834c,0x41754b,0x336a47,0x7a9b55][(seed + k + j) % 4],
          surface: finishes.leaf, grain, flip: true, doubleSided: true, botanical: 3
        }, (u, v, o) => {
          const side = (u * 2 - 1) * .81
          o.x = cx + size * (side + lean * v)
          o.y = cy - size * (v * (j === 0 ? .45 : 1.45) - lean * side * .42)
          o.z = cz + size * (v * (j === 0 ? 2.3 : .4) + .21 * sin(v * PI) - .27 * abs(side))
          o.ao = .65 + .32 * v
          o.motion = j / 36 + v * .12
        })
      }
    }
  })
}

function addUtilityPole(obj, x, baseY, z, h = 7.4, yaw = 0) {
  obj.cyl(x, baseY + h / 2, z, .11, h, poleGrey)
  obj.cyl(x, baseY + .75, z, .135, 1.1, dark)
  for (let i = 0; i < 4; i++) obj.cyl(x, baseY + .34 + i*.24, z, .138, .1, 0xd29432)
  for (const dy of [1.41,2.04,2.63]) obj.cyl(x, baseY + dy, z, .122, .046, steel)
  obj.box(x-.13, baseY+2.32, z, .21,.45,.25, stoneMid)
  obj.box(x-.24, baseY+2.32, z, .024,.39,.22, poleGrey)
  obj.cyl(x-.16, baseY+1.18, z, .022,1.9, ink)
  const cosY = cos(yaw), sinY = sin(yaw)
  for (const cy of [baseY + h - 1.55, baseY + h - .42]) {
    obj.box(x, cy, z, 1.42, .09, .09, stoneMid, 0, yaw)
    for (const d of [-.55, -.2, .2, .55]) {
      obj.cyl(x + cosY * d, cy + .12, z - sinY * d, .04, .18, steel)
    }
  }
  return {x, y: baseY + h, z}
}

// Wall-mounted fittings stay inside the existing retaining wall collision band.
function wallFittings(objects, obj, craft) {
  function mount(x, y, w, h, map) {
    craft.bevelBox(x,y,-8.251,w+.07,h+.07,.22,{
      color:cedarDark,surface:finishes.wood,bevel:.014
    })
    const face = new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
    face.position.set(x,y,-8.137)
    objects.add(face)
    for (const sign of [-1,1]) {
      obj.box(x+sign*(w/2+.024),y,-8.14,.048,h+.08,.042,cedar)
      obj.box(x,y+sign*(h/2+.013),-8.14,w+.05,.035,.048,cedar)
    }
    obj.box(x,y+h/2+.062,-8.19,w+.18,.055,.27,ink,.125)
    obj.box(x,y+h/2+.024,-8.098,w*.82,.015,.025,warmLed)
  }

  for (const [x,name] of [[9.78,'月見坂'],[45.16,'石段横丁']]) {
    const map = paint(160,512,c=>{
      c.fillStyle='#143442'
      c.fillRect(0,0,160,512)
      c.strokeStyle='#daba80'
      c.lineWidth=3
      c.strokeRect(9,9,142,494)
      c.fillStyle='#edc882'
      c.beginPath();c.arc(80,60,30,0,PI*2);c.fill()
      c.fillStyle='#143442'
      c.beginPath();c.arc(92,49,25,0,PI*2);c.fill()
      c.fillStyle='#ffefcc'
      c.font='bold 72px "Yu Mincho",serif'
      c.textAlign='center'
      Array.from(name).forEach((ch,i)=>c.fillText(ch,80,118+(i+.71)*355/name.length))
    })
    mount(x,1.37,.32,1.024,map)
    craft.tube([[x+.43,.12,-8.215],[x+.43,1.83,-8.215],[x+.43,1.95,-8.23],[x+.43,2.01,-8.33]],
      .046,8,{color:0x535e60,surface:finishes.iron})
    for (const y of [.33,1.02,1.73]) {
      obj.box(x+.43,y,-8.29,.15,.04,.15,stoneMid)
      obj.cyl(x+.43,y,-8.215,.055,.045,steel)
    }
  }

  // Printed neighborhood notices, including the same river and post route seen in town.
  const board = paint(896,512,c=>{
    c.fillStyle='#32322b'
    c.fillRect(0,0,896,512)
    c.textAlign='center'
    const text=(str,x,y,size,color)=>{
      c.font='bold '+size+'px "Yu Gothic","Microsoft YaHei",sans-serif'
      c.fillStyle=color;c.fillText(str,x,y)
    }
    text('月見坂  ·  町内掲示板',448,52,34,'#e9d5ad')
    for(const [i,paper] of ['#f7eed8','#243860','#e9e0cb'].entries()){
      c.save()
      c.translate(157+291*i,287)
      c.rotate([-.036,.018,-.022][i])
      c.fillStyle='#12161b';c.fillRect(-130,-197,270,414)
      c.fillStyle=paper;c.fillRect(-135,-200,270,410)
      if(i===0){
        text('あじさい散歩',0,-121,37,'#294c63')
        text('石 段 横 丁',0,-74,26,'#4a6269')
        for(let k=0;k<64;k++){
          const r=89*Math.sqrt(k/64),a=k*2.4
          c.fillStyle=['#5c75b4','#a18ec4','#7a9fcc','#57796a'][k%4]
          c.beginPath();c.arc(r*cos(a),42+r*sin(a),15,0,PI*2);c.fill()
        }
        text('月見丘まで歩こう',0,176,20,'#294c63')
      }else if(i===1){
        text('月見川',0,-106,54,'#ffdda9')
        text('灯りの夕べ',0,-61,25,'#fff1cd')
        c.fillStyle='#ffe4ad'
        c.beginPath();c.arc(0,29,61,0,PI*2);c.fill()
        for(let k=0;k<9;k++){
          c.fillStyle=k%2?'#6487a2':'#ebae69'
          c.fillRect(-98+sin(k)*21,91+9*k,189-6*k,4)
        }
      }else{
        text('夜の郵便',0,-109,43,'#ae4932')
        c.lineWidth=6;c.strokeStyle='#b74936'
        c.strokeRect(-84,-51,168,113)
        c.beginPath();c.moveTo(-84,-51);c.lineTo(0,11);c.lineTo(84,-51);c.stroke()
        text('小澪の配達便',0,120,27,'#413939')
        text('月見マート前',0,166,22,'#765546')
      }
      for(const x of [-109,109]){
        c.fillStyle='#c79050'
        c.beginPath();c.arc(x,-177,7,0,PI*2);c.fill()
      }
      c.restore()
    }
  })
  mount(39.13,1.38,1.82,1.04,board)
}

function stairRail(craft, obj, x, z0, material) {
  const rail = [[x,.71,z0],[x,.91,z0],[x,.95,z0-.10],
    [x,HILL_Y+.92,-23.9],[x,HILL_Y+.9,-24],[x,HILL_Y+.70,-24]]
  craft.tube(rail,.041,10,{color:material,surface:finishes.iron,capTop:true,capBottom:true})
  for (let i = 0; i <= 8; i++) {
    const t = (i+.1)/8.2
    const z = z0 - t*(24+z0), y = HILL_Y*t
    obj.cyl(x,y+.46,z,.023,.98,ink)
    obj.cyl(x,y+.92,z,.043,.054,steel)
    obj.cyl(x,y+.22,z,.042,.18,stoneMid)
  }
}

function stairTrim(obj, x, y, z, width, depth, index) {
  const front = z+depth/2
  for (const side of [-1,1]) {
    const px = x+side*(width/2-.24)
    obj.box(px,y-.075,front+.008,.268,.068,.026,ink)
    obj.box(px,y-.074,front+.023,.205,.025,.009,warmLed)
  }
  const stones = Math.ceil(width)
  for (let i = 1; i < stones; i++) {
    const joint = x-width/2+(i-(index%2)*.5)*width/stones
    obj.box(joint,y+.001,z,.009,.003,depth-.09,stoneDark)
  }
  obj.box(x,y+.002,front-.082,width-.16,.004,.023,0x273043)
}

export function createTerrain({ground, objects, home, layout}) {
  const eastMaxX = (layout.activeMaxX + .5) * SIDE
  const westMinX = -SIDE / 2
  const lanterns=[]
  const obj = shapes(objects,home?.environment,lanterns)
  const craft = createMeshBuilder(objects, home?.environment, {
    cellSize: 24,
    farDist: 28,
    tags,
    lanterns,
    casts: true,
    clock: home?.clock,
    wind: home?.wind,
    seed: 503
  })
  const stoneLightTex = makeAshlarFlagstoneTexture({tone: 'hill'})
  const stoneDarkTex = makeAshlarFlagstoneTexture({tone: 'hill-lane'})
  const waterfrontTex = makeAshlarFlagstoneTexture({tone: 'waterfront'})
  const cedarTex = makeWetCedarDeckTexture()
  const asphaltTex = makeWetAsphaltTexture()
  const sidewalkTex = makeConcreteSidewalkTexture()
  const ishigakiTex = makeWeatheredStoneWallTexture({mossTop: true})
  const wallFaceMat = home?.environment ? surfaceMaterial(home.environment,{lanterns,wallMap:ishigakiTex}) : new T.MeshBasicMaterial({map: ishigakiTex})

  // =========================================================================
  // 1. T+1 月见丘 (y = +4.2m, row = -3, -2, plus forward cliff terraces Z in [-24, -12])
  // =========================================================================
  // Upper street warm Kamakura wooden streetlamps (placed cleanly along Z = -44.15 / -35.85)
  for (let lx = -4.0; lx < eastMaxX - 2.0; lx += 16.0) {
    addKamakuraLamp(craft, objects, home, lx, HILL_Y, -44.15)
    if (lx > 4.0) addKamakuraLamp(craft, objects, home, lx + 6.0, HILL_Y, -35.85)
  }

  // Per-column T+1 street halves & unclaimed hill pads (yields cleanly to occupied shops with zero Z-fighting)
  for (let col = 0; col <= layout.activeMaxX; col++) {
    const cx0 = col * SIDE - SIDE / 2
    const cx1 = col * SIDE + SIDE / 2
    const northCell = layout.at(col, -3)
    if (northCell?.empty) {
      // North half of Upper Kamakura Stone Street (Z in [-44.36, -40.0])
      obj.box(col * SIDE, (HILL_Y - .8) / 2, -42.18, SIDE, HILL_Y + .8, 4.36, stoneDark)
      addTiledWetPlane(ground, home, cx0, cx1, -44.36, -40.0, HILL_Y + .005, stoneDarkTex, 5.6, false)
      // Raised Kamakura stone pad (Z in [-56, -44.36])
      obj.box(col * SIDE, (HILL_Y + SIDEWALK - .8) / 2, -50.18, SIDE, HILL_Y + SIDEWALK + .8, 11.64, stoneDark)
      addTiledWetPlane(ground, home, cx0, cx1, -56.0, -44.36, HILL_Y + SIDEWALK, stoneLightTex, 6.0, true)
      obj.box(col * SIDE, HILL_Y + .125, -44.45, SIDE - .04, .21, .18, stoneLight)
      obj.box(col * SIDE, HILL_Y + .17, -44.57, SIDE - .04, .06, .06, cedarDark)
    }
    const southCell = layout.at(col, -2)
    if (southCell?.empty) {
      // South half of Upper Kamakura Stone Street (Z in [-40.0, -35.64])
      obj.box(col * SIDE, (HILL_Y - .8) / 2, -37.82, SIDE, HILL_Y + .8, 4.36, stoneDark)
      addTiledWetPlane(ground, home, cx0, cx1, -40.0, -35.64, HILL_Y + .005, stoneDarkTex, 5.6, false)
      if (!southCell.landmark) {
        obj.box(col * SIDE, (HILL_Y + SIDEWALK - .8) / 2, -29.82, SIDE, HILL_Y + SIDEWALK + .8, 11.64, stoneDark)
        addTiledWetPlane(ground, home, cx0, cx1, -35.64, -24.0, HILL_Y + SIDEWALK, stoneLightTex, 6.0, true)
        obj.box(col * SIDE, HILL_Y + .125, -35.55, SIDE - .04, .21, .18, stoneLight)
        obj.box(col * SIDE, HILL_Y + .17, -35.43, SIDE - .04, .06, .06, cedarDark)
      }
    }
  }

  // (0, -2) 坂顶广场 (X in [-8, 8], Z in [-35.64, -24.0])
  obj.box(0, (HILL_Y - .8) / 2, -29.82, SIDE, HILL_Y + .8, 11.64, stoneDark)
  addTiledWetPlane(ground, home, -8.0, 8.0, -35.64, -24.0, HILL_Y + .005, stoneLightTex, 5.8, true)
  for (const bz of [-33.2, -30.0, -26.8]) {
    craft.withFrame({x: -7.15, y: HILL_Y, z: bz}, () => {
      craft.lathe([
        [.19, 0, .62],
        [.16, .66, .92],
        [.19, .72, 1],
        [.14, .78, 1],
        [0, .80, 1]
      ], 10, {color: stoneMid, surface: finishes.stone})
    })
  }
  addStoneLantern(craft, objects, home, -5.2, HILL_Y, -26.0)

  // West Hillside Garden (X in [-8.0, 2.95], Z in [-24.0, -12.0], y = +4.2m) directly behind 月見マート
  obj.box((-8.0 + 2.95) / 2, (HILL_Y - .8) / 2, -18.0, 10.95, HILL_Y + .8, 12.0, stoneDark)
  addTiledWetPlane(ground, home, -8.0, 2.95, -24.0, CLIFF_Z, HILL_Y + .005, stoneLightTex, 5.8, true)
  obj.spanZBox(2.92, HILL_Y - .02, -24.0, CLIFF_Z, .22, .12, stoneLight)
  addRailSegment(obj, westMinX + .15, 2.95, CLIFF_Z - .05, HILL_Y, .92, ink, cedar)
  addZRailSegment(obj, 2.95, -24.0, CLIFF_Z - .05, HILL_Y, .92, ink, cedar)
  addHillsideTree(craft, -6.2, HILL_Y, -16.2, 4.3, 11)
  addHillsideTree(craft, -5.6, HILL_Y, -21.2, 3.9, 12)
  addHydrangeaBush(craft, -3.5, HILL_Y, -12.9, .78, 13)
  addHydrangeaBush(craft, .4, HILL_Y, -12.85, .82, 14)
  addHydrangeaBush(craft, 2.1, HILL_Y, -15.2, .72, 15)
  addHydrangeaBush(craft, 2.1, HILL_Y, -19.2, .68, 16)
  addStoneLantern(craft, objects, home, -1.6, HILL_Y, -14.2)

  // (1, -2) + Extended Center Overlook Terrace「月见展望台」(X in [9.4, 24.4], Z in [-35.64, -12.0], y = +4.2m)
  obj.box(16, (HILL_Y - .8) / 2, -29.82, SIDE, HILL_Y + .8, 11.64, stoneDark)
  obj.box((9.4 + 24.4) / 2, (HILL_Y - .8) / 2, -18.0, 15.0, HILL_Y + .8, 12.0, stoneDark)
  obj.spanZBox(9.45, HILL_Y - .02, -24.0, CLIFF_Z, .22, .12, stoneLight)
  addTiledWetPlane(ground, home, 8.0, 24.0, -35.64, -31.0, HILL_Y + .005, stoneLightTex, 5.8, true)
  // Left stone transition receiving Tsukimizaka's top road edge (X in [8.0, 9.4], Z in [-31.0, -24.0])
  addTiledWetPlane(ground, home, 8.0, 9.4, -31.0, -24.0, HILL_Y + .005, stoneLightTex, 5.8, true)
  // Continuous Warm Cedar Wooden Observation Deck extending all the way out to cliff edge Z = -12.0!
  obj.spanZBox(16.9, HILL_Y - .06, -31.0, CLIFF_Z, 15.0, .14, cedarDark)
  addTiledWetPlane(ground, home, 9.4, 24.4, -31.0, CLIFF_Z, HILL_Y + .025, cedarTex, 3.2, true)
  // Cantilever steel deck support ribs + recessed amber LED floor glow along cliff front & west edge
  for (let bx = 10.2; bx <= 23.8; bx += 2.26) {
    obj.box(bx, HILL_Y - .24, CLIFF_Z - .15, .18, .26, 1.45, ink)
  }
  obj.spanBox(9.55, 24.25, HILL_Y + .09, CLIFF_Z - .16, .05, .05, warmLed)
  obj.spanZBox(9.58, HILL_Y + .09, -23.85, CLIFF_Z - .2, .05, .05, warmLed)
  // Sleek dark wood & iron cliff safety railings along front edge Z = -12.05 & west edge X = 9.48
  addRailSegment(obj, 9.48, 24.45, CLIFF_Z - .05, HILL_Y, .92, ink, cedar)
  addZRailSegment(obj, 9.48, -24.0, CLIFF_Z - .05, HILL_Y, .92, ink, cedar)
  // Two cozy south-facing Kamakura beveled cedar benches overlooking Sonder & the Scramble crossing
  for (const bx of [13.8, 19.6]) {
    craft.bevelBox(bx, HILL_Y + .44, -16.2, 2.35, .085, .54, {
      color: cedar, surface: finishes.wood, bevel: .018, aoBottom: .72, aoTop: 1
    })
    craft.bevelBox(bx, HILL_Y + .78, -16.46, 2.35, .42, .075, {
      color: cedar, surface: finishes.wood, bevel: .016, rx: -.12, aoBottom: .78, aoTop: 1
    })
    for (const sx of [-.92, .92]) {
      craft.bevelBox(bx + sx, HILL_Y + .24, -16.2, .10, .44, .48, {
        color: ink, surface: finishes.iron, bevel: .012, aoBottom: .58, aoTop: .92
      })
    }
  }
  // Warm beveled cedar ground deck lanterns framing the cliff overlook
  for (const [lx, lz] of [[10.1, -12.55], [23.7, -12.55], [10.1, -23.5]]) {
    craft.bevelBox(lx, HILL_Y + .28, lz, .28, .52, .28, {
      color: cedarDark, surface: finishes.wood, bevel: .022, aoBottom: .60, aoTop: .96
    })
    craft.bevelBox(lx, HILL_Y + .34, lz, .20, .26, .20, {
      color: warmBulb, surface: finishes.bulb, bevel: .015, aoBottom: 1, aoTop: 1
    })
    objects.add(makeGlowSprite(home, 0xffb357, lx, HILL_Y + .38, lz, 2.1, .48))
  }

  // East Hillside Garden (X in [24.4, 40.25], Z in [-24.0, -12.0], y = +4.2m) directly behind 月見鳥
  obj.spanBox(24.4, 40.25, (HILL_Y - .8) / 2, -18.0, HILL_Y + .8, 12.0, stoneDark)
  addTiledWetPlane(ground, home, 24.4, 40.25, -24.0, CLIFF_Z, HILL_Y + .005, stoneLightTex, 5.8, true)
  obj.spanZBox(40.2, HILL_Y - .02, -24.0, CLIFF_Z, .22, .12, stoneLight)
  addRailSegment(obj, 24.45, 40.25, CLIFF_Z - .05, HILL_Y, .92, ink, cedar)
  addZRailSegment(obj, 40.25, -24.0, CLIFF_Z - .05, HILL_Y, .92, ink, cedar)
  // Beveled stepping stone path linking 月见展望台 smoothly east toward hill-s2 & 小稻荷鸟居
  for (let sx = 25.4; sx <= 38.2; sx += 1.6) {
    craft.bevelBox(sx, HILL_Y + .022, -19.8, .92, .045, 1.35, {
      color: stoneMid, surface: finishes.stone, bevel: .025, aoBottom: .62, aoTop: 1, skipBottom: true
    })
  }
  for (let sz = -21.2; sz >= -23.4; sz -= 1.35) {
    craft.bevelBox(38.0, HILL_Y + .022, sz, 1.35, .045, .85, {
      color: stoneMid, surface: finishes.stone, bevel: .025, aoBottom: .62, aoTop: 1, skipBottom: true
    })
  }
  addHillsideTree(craft, 28.6, HILL_Y, -15.2, 4.4, 21)
  addHillsideTree(craft, 35.8, HILL_Y, -14.8, 4.1, 22)
  addHydrangeaBush(craft, 26.2, HILL_Y, -12.9, .78, 23)
  addHydrangeaBush(craft, 30.2, HILL_Y, -12.85, .84, 24)
  addHydrangeaBush(craft, 34.4, HILL_Y, -12.9, .76, 25)
  addHydrangeaBush(craft, 38.6, HILL_Y, -13.1, .8, 26)
  addHydrangeaBush(craft, 39.3, HILL_Y, -17.0, .68, 27)
  addStoneLantern(craft, objects, home, 32.2, HILL_Y, -14.4)

  // (3, -2) 小稻荷鸟居出口 (X in [40, 56], Z in [-35.64, -24.0]) + Far East Terrace (X in [44.75, eastMaxX], Z in [-24.0, -12.0])
  obj.box(48, (HILL_Y - .8) / 2, -29.82, SIDE, HILL_Y + .8, 11.64, stoneDark)
  addTiledWetPlane(ground, home, 40.0, 56.0, -35.64, -24.0, HILL_Y + .005, stoneLightTex, 5.8, true)
  // Far East Terrace garden beside the top of 石阶横丁
  obj.spanBox(44.75, eastMaxX, (HILL_Y - .8) / 2, -18.0, HILL_Y + .8, 12.0, stoneDark)
  addTiledWetPlane(ground, home, 44.75, eastMaxX, -24.0, CLIFF_Z, HILL_Y + .005, stoneLightTex, 5.8, true)
  obj.spanZBox(44.8, HILL_Y - .02, -24.0, CLIFF_Z, .22, .12, stoneLight)
  addRailSegment(obj, 44.75, eastMaxX - .15, CLIFF_Z - .05, HILL_Y, .92, ink, cedar)
  addZRailSegment(obj, 44.75, -24.0, CLIFF_Z - .05, HILL_Y, .92, ink, cedar)
  addStoneLantern(craft, objects, home, 47.2, HILL_Y, -14.2)
  for (let fx = 46.8; fx < eastMaxX - 1.5; fx += 4.2) {
    addHydrangeaBush(craft, fx, HILL_Y, -12.9, .78, 30 + Math.round(fx))
  }
  for (let fx = 52.2; fx < eastMaxX - 2.0; fx += 10.0) {
    addHillsideTree(craft, fx, HILL_Y, -15.8, 4.1, 35 + Math.round(fx))
  }

  // Iconic Vermilion Inari Torii Gates brought into immediate sightline:
  // Torii Gate #1 straddles upper-mid 石阶横丁 steps at Z = -18.5 (y ≈ +2.76m)
  // Torii Gate #2 crowns the top landing at Z = -24.5 (y = +4.2m) flanked by twin carved stone lanterns
  addToriiGate(craft, 42.5, HILL_Y * (10.5 / 16.0), -18.5)
  addToriiGate(craft, 42.5, HILL_Y, -24.5)
  addStoneLantern(craft, objects, home, 39.2, HILL_Y, -24.2)
  addStoneLantern(craft, objects, home, 45.8, HILL_Y, -24.2)
  // Beveled stepping stone accents leading north to the Upper Stone Street & lush rockery east
  for (let sz = -25.4; sz >= -35.0; sz -= 1.55) {
    craft.bevelBox(42.5, HILL_Y + .022, sz, 2.2, .045, .72, {
      color: stoneMid, surface: finishes.stone, bevel: .022, aoBottom: .64, aoTop: 1, skipBottom: true
    })
  }
  addHydrangeaBush(craft, 49.5, HILL_Y, -26.4, .82, 31)
  addHydrangeaBush(craft, 52.8, HILL_Y, -28.0, .75, 32)
  addHillsideTree(craft, 53.4, HILL_Y, -25.6, 3.9, 33)

  // =========================================================================
  // 2. z = -1 北坡过渡带 (Z in [-24, -8], rising 0.0m -> +4.2m, grade = 14.7 deg)
  // =========================================================================
  const slopeAngle = atan2(HILL_Y, 16.0) // +14.71 deg rising north (well within Rapier 45 deg limit)
  const slopeLen = hypot(16.0, HILL_Y)

  // 2A. (0, -1)「月见坂」Main Sloped Road (X in [4.72, 9.18], Z: -8 -> -24, y: 0.005 -> +4.205)
  const roadW = SLOPE_ROAD_X1 - SLOPE_ROAD_X0
  const roadCX = (SLOPE_ROAD_X0 + SLOPE_ROAD_X1) / 2
  // Solid sloped foundation beneath Tsukimizaka road: parallel under-slab + stepped core
  // kept strictly below the southern low edge of each segment so zero horizontal bars ever poke through.
  obj.box(roadCX, HILL_Y / 2 - .24, -16.0, roadW + .12, .44, slopeLen, stoneDark, slopeAngle, 0, 0)
  for (let i = 0; i < 8; i++) {
    const lowY = HILL_Y * (i / 8) - .32
    if (lowY <= -.8) continue
    const bz = -8.0 - 16.0 * ((i + .5) / 8)
    const h = lowY + .8
    obj.box(roadCX, -.8 + h / 2, bz, roadW + .08, h, 2.02, stoneDark)
  }
  const slopeRoadGeo = new T.PlaneGeometry(roadW, slopeLen)
  const slopeRoadMesh = new T.Mesh(
    slopeRoadGeo,
    createWetMaterial(home, makeSlopeORingTexture(roadW, slopeLen), false, {sloped: true})
  )
  slopeRoadMesh.position.set(roadCX, HILL_Y / 2 + .008, -16.0)
  slopeRoadMesh.rotation.x = -PI / 2 + slopeAngle
  ground.add(slopeRoadMesh)

  // Drain frames and slats follow the road plane, including the uphill edge.
  function grate(x,z,w,d,slots,across) {
    const y = slopeRoadMesh.position.y - (z+16)*HILL_Y/16
    obj.box(x,y,z,w,.012,d,ink,slopeAngle)
    for (const edge of [-1,1]) {
      const t = edge*(d/2-.012)
      obj.box(x,y+.013-t*sin(slopeAngle),z+t*cos(slopeAngle),w,.016,.024,steel,slopeAngle)
    }
    for (let j=0;j<slots;j++) {
      const f = (j+.5)/slots-.5
      const t = across ? 0 : d*f
      obj.box(x+(across ? w*f : 0),y+.012-t*sin(slopeAngle),z+t*cos(slopeAngle),
        across ? .026 : w-.016,.014,across ? d-.034 : .021,stoneMid,slopeAngle)
    }
  }
  grate(roadCX,-8.21,roadW-.08,.32,64,true)
  for (const z of [-10.2,-14.6,-19.5,-22.8]) {
    for (const gx of [SLOPE_ROAD_X0+.1,SLOPE_ROAD_X1-.1]) grate(gx,z,.18,.55,9,false)
  }
  // East curb stringer & uphill streetlamps hugging the east curb of Tsukimizaka road
  obj.box(SLOPE_ROAD_X1 + .1, HILL_Y / 2 + .1, -16.0, .2, .22, slopeLen, stoneLight, slopeAngle, 0, 0)
  for (const lz of [-12.5, -20.5]) {
    const ly = HILL_Y * ((-8.0 - lz) / 16.0)
    addKamakuraLamp(craft, objects, home, SLOPE_ROAD_X1 + .08, ly, lz)
  }

  // Two uphill utility poles + sagging catenary wires rising smoothly from Lot 0 onto Tsukimi Hill (y = +4.2m)
  const poleMid = addUtilityPole(obj, 9.26, HILL_Y * (7.6 / 16.0), -15.6, 7.65, PI / 2)
  const poleTop = addUtilityPole(obj, 9.55, HILL_Y, -24.4, 7.4, PI / 2)
  const wireMat = new T.MeshBasicMaterial({color: wireDark})
  const anchorBottom = {x: 9.45, y: 7.68, z: -6.15}
  const homeEastAnchor = {x: 4.215, y: 7.97, z: -3.289}
  for (const [a, b, sag] of [
    [homeEastAnchor, poleMid, .52],
    [anchorBottom, poleMid, .44],
    [poleMid, poleTop, .46]
  ]) {
    for (const [lat, dy, r] of [[-.28, -.16, .016], [0, -.14, .016], [.28, -.16, .016], [.12, -1.35, .022]]) {
      catenary(objects, [a.x + lat, a.y + dy, a.z], [b.x + lat, b.y + dy, b.z], sag, r, wireMat)
    }
  }

  // 2B. (0, -1) Side Pedestrian Staircase (X in [3.1, 4.72], Z: -8.2 -> -24.0, y: 0 -> +4.2m, 22 crisp steps)
  const sideW = SLOPE_ROAD_X0 - SLOPE_STAIR_X0
  const sideCX = (SLOPE_STAIR_X0 + SLOPE_ROAD_X0) / 2
  const sideSteps = 22
  const sideZ0 = -8.2, sideZ1 = -24.0
  const sideTread = (sideZ0 - sideZ1) / sideSteps
  const sideRise = HILL_Y / sideSteps
  for (let i = 0; i < sideSteps; i++) {
    const cz = sideZ0 - (i + .5) * sideTread
    const topY = (i + 1) * sideRise
    const treadH = .21
    const baseH = max(.1, topY - treadH + .64)
    obj.box(sideCX, -.6 + baseH / 2, cz, sideW - .02, baseH, sideTread + .01, stoneDark)
    obj.step(sideCX, topY - treadH / 2, cz, sideW, treadH, sideTread + .02, i % 2 ? stoneMid : stoneLight, 0, 0, 0, finishes.step)
    stairTrim(obj,sideCX,topY,cz,sideW,sideTread,i)
  }
  // West stone cheek wall & dark angled handrail along side staircase
  obj.box(SLOPE_STAIR_X0 - .1, HILL_Y / 2 + .35, -16.1, .22, .85, slopeLen, stoneDark, slopeAngle, 0, 0)
  stairRail(craft,obj,SLOPE_STAIR_X0+.08,sideZ0,cedarDark)

  // 2C. (3, -1)「石阶横丁」Stair Alley (X in [40.5, 44.5], Z: -8.0 -> -24.0, y: 0 -> +4.2m, 22 wide steps + mid-landing)
  const alleyW = STAIR_ALLEY_X1 - STAIR_ALLEY_X0
  const alleyCX = (STAIR_ALLEY_X0 + STAIR_ALLEY_X1) / 2
  const alleySteps = 22
  const alleyTread = 16.0 / alleySteps
  const alleyRise = HILL_Y / alleySteps
  for (let i = 0; i < alleySteps; i++) {
    const cz = -8.0 - (i + .5) * alleyTread
    const topY = (i + 1) * alleyRise
    const treadH = .21
    const baseH = max(.1, topY - treadH + .64)
    // Mid-landing (踊り場) stone highlight on steps 10-11
    const stepColor = (i === 10 || i === 11) ? stoneLight : (i % 2 ? stoneMid : mossStone)
    obj.box(alleyCX, -.6 + baseH / 2, cz, alleyW - .02, baseH, alleyTread + .01, stoneDark)
    obj.step(alleyCX, topY - treadH / 2, cz, alleyW, treadH, alleyTread + .02, stepColor, 0, 0, 0, finishes.step)
    stairTrim(obj,alleyCX,topY,cz,alleyW,alleyTread,i)
  }
  // Mossy cut-stone cheek walls + beveled coping + dark metal side handrails on both sides of 石阶横丁
  for (const [cx, hx] of [[STAIR_ALLEY_X0 - .18, STAIR_ALLEY_X0 + .08], [STAIR_ALLEY_X1 + .18, STAIR_ALLEY_X1 - .08]]) {
    obj.box(cx, HILL_Y / 2 + .28, -16.0, .36, .95, slopeLen, stoneDark, slopeAngle, 0, 0)
    craft.bevelBox(cx, HILL_Y / 2 + .78, -16.0, .44, .10, slopeLen, {
      color: stoneLight, surface: finishes.stone, rx: slopeAngle, bevel: .022, aoBottom: .74, aoTop: 1
    })
    stairRail(craft,obj,hx,-8,0x705038)
  }
  // 4 warm hanging Japanese paper lanterns (提灯) with lathe oval globes + lush hydrangeas spilling over cheek walls
  for (const [idx, [lx, lz]] of [
    [STAIR_ALLEY_X0 - .12, -10.4],
    [STAIR_ALLEY_X1 + .12, -14.2],
    [STAIR_ALLEY_X0 - .12, -18.2],
    [STAIR_ALLEY_X1 + .12, -22.0]
  ].entries()) {
    const baseY = HILL_Y * ((-8.0 - lz) / 16.0)
    const dir = lx < alleyCX ? 1 : -1
    obj.cyl(lx, baseY + 1.45, lz, .045, 2.75, ink)
    obj.box(lx + dir * .24, baseY + 2.74, lz, .52, .05, .05, ink)
    // Hanging glowing chochin lantern (authentic curved lathe globe with subtle wind sway)
    const cx = lx + dir * .44, cy = baseY + 2.46
    lanterns.push(new T.Vector3(cx, cy, lz))
    craft.withFrame({x: cx, y: cy, z: lz}, () => {
      craft.tube([[0,.244,0],[0,.293,0]],.017,6,{color:ink,surface:finishes.iron})
      for (let i = -5; i <= 5; i++) {
        const py = i*.036
        const r = .179 - .086*(py/.21)**2
        craft.lathe([[r,py-.004],[r,py+.004]],14,{color:0xb67344,surface:finishes.wood,fine:true})
      }
      craft.lathe([
        [.09, -.21, .92, .22],
        [.155, -.13, .98, .18],
        [.175, 0, 1, .14],
        [.155, .13, .98, .10],
        [.09, .21, .92, .06]
      ], 12, {color: 0xffd584, surface: finishes.bulb})
      craft.lathe([
        [.10, .19, .78, .05],
        [.125, .21, .92, .04],
        [.11, .25, .96, .02],
        [0, .26, .96, .01]
      ], 10, {color: vermilionDark, surface: finishes.lacquer, fine: true})
      craft.lathe([
        [0, -.25, .74, .24],
        [.11, -.24, .82, .24],
        [.12, -.20, .88, .22],
        [.095, -.19, .86, .22]
      ], 10, {color: vermilionDark, surface: finishes.lacquer, fine: true})
    })
    objects.add(makeGlowSprite(home, 0xffa648, cx, cy, lz, 2.5, .56))
    if (lz <= CLIFF_Z) addHydrangeaBush(craft, lx - dir * .96, HILL_Y, lz, .62, 50 + idx)
  }

  // 2D. Close, Dramatic 2-Tier Cut-Stone Retaining Wall (切石石垣) Right Behind z = 0 Shops (Z in [-12.0, -8.3], y: -0.8 -> +4.2m)
  const wallSpans = [
    [westMinX, 2.95],
    [9.4, 40.25],
    [44.75, eastMaxX]
  ]
  for (const [spanIdx, [x0, x1]] of wallSpans.entries()) {
    const w = x1 - x0
    if (w <= .2) continue
    const cx = (x0 + x1) / 2

    // Wrap each open end in masonry, right up to both courses of coping.
    for (const [edge, dir] of [[x0,-1],[x1,1]]) {
      if (edge === westMinX || edge === eastMaxX) continue
      const x = edge + dir*.01
      addRetainingSideFace(objects, wallFaceMat, x, -24, -10.03, -.4, HILL_Y, dir)
      addRetainingSideFace(objects, wallFaceMat, x, -10.03, -8.32, -.4, 2.1, dir)
    }

    // Lower Battered Cut-Stone Tier (Z = -8.3..-9.9, rising y = -0.8 -> +2.1m)
    obj.spanBox(x0, x1, .65, -9.15, 2.9, 1.6, stoneDark)
    obj.spanBox(x0, x1, 2.12, -9.1, .14, 1.72, stoneLight)
    const lowerFaceGeo = new T.PlaneGeometry(w, 2.92)
    const lfuv = lowerFaceGeo.attributes.uv
    for (let i = 0; i < lfuv.count; i++) lfuv.setXY(i, lfuv.getX(i) * (w / 6.0), lfuv.getY(i) * 1.05)
    const lowerFace = new T.Mesh(lowerFaceGeo, wallFaceMat)
    lowerFace.position.set(cx, .66, -8.314)
    lowerFace.rotation.x = -.017
    objects.add(lowerFace)

    // Upper Battered Cut-Stone Tier (Z = -10.1..-11.8, rising y = +2.0 -> +4.2m) + solid lower backing
    obj.spanBox(x0, x1, 1.7, -11.04, 5, 1.92, stoneDark)
    obj.spanBox(x0, x1, HILL_Y - .02, -11.0, .14, 2, stoneLight)
    const upperFaceGeo = new T.PlaneGeometry(w, 2.24)
    const ufuv = upperFaceGeo.attributes.uv
    for (let i = 0; i < ufuv.count; i++) ufuv.setXY(i, ufuv.getX(i) * (w / 6.0), ufuv.getY(i) * .85)
    const upperFace = new T.Mesh(upperFaceGeo, wallFaceMat)
    upperFace.position.set(cx, 3.1, -10.03)
    upperFace.rotation.x = -.022
    objects.add(upperFace)

    // Subtle chamfered stone masonry buttress pilaster blocks breaking up long battered retaining faces
    for (let bx = x0 + 2.4; bx < x1 - 1.8; bx += 7.2) {
      craft.bevelBox(bx, .98, -8.32, .56, 2.2, .18, {
        color: stoneMid, surface: finishes.stone, rx: -.08, bevel: .035, aoBottom: .58, aoTop: .94
      })
      craft.bevelBox(bx, 3.12, -10.02, .52, 2.1, .16, {
        color: stoneMid, surface: finishes.stone, rx: -.08, bevel: .032, aoBottom: .64, aoTop: .96
      })
    }

    // A recessed planting strip ties the flowering shrubs to the masonry ledge.
    obj.spanBox(x0 + .08, x1 - .08, 2.17, -9.21, .11, 1.26, 0x332e2b)
    obj.spanBox(x0 + .04, x1 - .04, 2.19, -8.55, .14, .11, stoneMid)
    let plantIdx = 0
    for (let px = x0 + .78; px < x1 - .55; px += 1.38 + .23 * sin(plantIdx * 2.1)) {
      plantIdx++
      const seed = spanIdx * 200 + plantIdx
      addHydrangeaBush(craft, px, 2.21, -9.21 + .21 * sin(seed * 4.1), .82 + .16 * cos(seed * 1.63), seed)
      for (let j = 0; j < 5; j++) {
        const tilt = sin(j + seed) * .18
        const base = px + .12 + .64 * cos(j * 2.4)
        craft.grid(1, 2, {
          color: foliageColors[(seed + j) % foliageColors.length], surface: finishes.leaf,
          doubleSided: true, botanical: 1
        }, (u, v, o) => {
          o.x = base + (u - .5) * .62 + tilt * v
          o.y = 2.22 + (.2 + .12 * sin(seed + j * 4)) * v + .18 * sin(v * PI)
          o.z = -8.92 + v * (.3 + tilt) + (u - .5) * tilt
          o.ao = .48 + .45 * v
          o.motion = .2 * v
        })
      }
      // Organic cascading green ivy draping down the lower battered cut-stone masonry
      const nearFixture = abs(px-39.13)<1.57 || abs(px-45.16)<.94 || abs(px-9.78)<.94
      if (!nearFixture && sin(seed * 1.33) > -.5) {
        addCascadingIvy(craft, px + .12, 2.02, -8.32, .76, 1.12 + .25 * cos(seed), seed)
      }
      // Upper crown hydrangea accents & ivy peeking below the +4.2m cliff railing
      if (plantIdx % 2 === 1) {
        addHydrangeaBush(craft, px + .3, HILL_Y - .05, -11.35, .56 + (plantIdx % 2) * .08, seed + 53)
        addCascadingIvy(craft, px - .15, 4.02, -10.0, .60, .88, seed + 19)
      }
    }
  }

  // =========================================================================
  wallFittings(objects,obj,craft)

  // 3. T0 Active East Terrace Pads (unoccupied cells in row = 0, 1, e.g. (3,0) & (3,1))
  // =========================================================================
  for (let col = 0; col <= layout.activeMaxX; col++) {
    const cx0 = col * SIDE - SIDE / 2
    const cx1 = col * SIDE + SIDE / 2
    const nPlot = layout.at(col, 0)
    const sPlot = layout.at(col, 1)
    if (nPlot?.empty) {
      // Sub-base + wet asphalt road (Z in [3.64, 8.0]) + rear alley (Z in [-8, -6.8]) + sidewalk (Z in [-6.8, 3.64])
      obj.box(col * SIDE, -.36, 0, SIDE, .68, SIDE, 0x171e2d)
      obj.box(col * SIDE, .075, (CURB - ALLEY_EDGE) / 2, SIDE, .15, CURB + ALLEY_EDGE, stoneMid)
      addTiledWetPlane(ground, home, cx0, cx1, -8.0, 8.0, MAIN_Y + .005, asphaltTex, 5.6, false)
      addTiledWetPlane(ground, home, cx0, cx1, -ALLEY_EDGE, CURB, SIDEWALK, sidewalkTex, 4.4, true)
      obj.box(col * SIDE, .125, 3.55, SIDE - .04, .207, .18, steel)
    }
    if (sPlot?.empty) {
      obj.box(col * SIDE, -.36, SIDE, SIDE, .68, SIDE, 0x171e2d)
      obj.box(col * SIDE, .075, SIDE - (CURB - ALLEY_EDGE) / 2, SIDE, .15, CURB + ALLEY_EDGE, stoneMid)
      addTiledWetPlane(ground, home, cx0, cx1, 8.0, 24.0, MAIN_Y + .005, asphaltTex, 5.6, false)
      addTiledWetPlane(ground, home, cx0, cx1, SIDE - CURB, SIDE + ALLEY_EDGE, SIDEWALK, sidewalkTex, 4.4, true)
      obj.box(col * SIDE, .125, SIDE - 3.55, SIDE - .04, .207, .18, steel)
    }
    // Extend shared center yellow dashed line along Z = 8.0 for unoccupied east T0 columns
    if (nPlot?.empty && sPlot?.empty) {
      const dashMap = paint(512, 64, c => {
        c.strokeStyle = '#efbc62'
        c.lineWidth = 10
        c.setLineDash([42, 32])
        c.beginPath()
        c.moveTo(12, 32)
        c.lineTo(500, 32)
        c.stroke()
      })
      const dashMesh = new T.Mesh(new T.PlaneGeometry(SIDE, .8), createWetMaterial(home, dashMap, false, {
        transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
      }))
      dashMesh.position.set(col * SIDE, MAIN_Y + .009, 8.0)
      dashMesh.rotation.x = -PI / 2
      ground.add(dashMesh)
    }
  }

  // =========================================================================
  // 4. T-1 月见川畔 (y = -2.4m, row = 3, Z in [40, 56], col = 0..activeMaxX)
  // =========================================================================
  for (let col = 0; col <= layout.activeMaxX; col++) {
    const cx0 = col * SIDE - SIDE / 2
    const cx1 = col * SIDE + SIDE / 2
    const riverCell = layout.at(col, 3)
    if (riverCell?.empty) {
      // Wide wet cut-stone waterfront promenade seamlessly continuing canal south bank (Z in [40.0, 44.36])
      obj.box(col * SIDE, -3.12, 42.18, SIDE, 1.44, 4.36, 0x1a2232)
      addTiledWetPlane(ground, home, cx0, cx1, 40.0, 44.36, RIVER_Y + .005, waterfrontTex, 5.8, true)
      // Unclaimed river-* stone courtyard pad (Z in [44.36, 56.0], y = -2.4 + SIDEWALK, base down to -3.85)
      obj.box(col * SIDE, -3.04, 50.18, SIDE, 1.6, 11.64, stoneDark)
      addTiledWetPlane(ground, home, cx0, cx1, 44.36, 56.0, RIVER_Y + SIDEWALK, waterfrontTex, 5.8, true)
      // Crisp low stone border coping framing the courtyard pad
      obj.box(col * SIDE, RIVER_Y + .125, 44.45, SIDE - .04, .207, .22, stoneLight)
      obj.box(col * SIDE, RIVER_Y + SIDEWALK + .08, 55.82, SIDE - .3, .16, .28, stoneMid)
      obj.box(cx0 + .16, RIVER_Y + SIDEWALK + .06, 50.18, .22, .12, 11.1, stoneMid)
      obj.box(cx1 - .16, RIVER_Y + SIDEWALK + .06, 50.18, .22, .12, 11.1, stoneMid)
    }
  }

  obj.finish()
  craft.finish()
  stoneLightTex.dispose()
  stoneDarkTex.dispose()
  waterfrontTex.dispose()
  cedarTex.dispose()
  asphaltTex.dispose()
  sidewalkTex.dispose()

  function canWalk(x, z) {
    if (x < westMinX || x > eastMaxX || z < -56.0 || z > 56.0) return true
    // 2-tier retaining wall band (Z in [-12.05, -8.05]): open ONLY inside 月见坂 or 石阶横丁
    if (z <= -8.05 && z >= CLIFF_Z - .05) {
      const inMainSlope = x >= SLOPE_STAIR_X0 + .1 && x <= SLOPE_ROAD_X1 - .1
      const inStairAlley = x >= STAIR_ALLEY_X0 + .1 && x <= STAIR_ALLEY_X1 - .1
      if (!inMainSlope && !inStairAlley) return false
    }
    // Cliff-edge side railings flanking both transit corridors in Z in [-24.05, -12.0]
    if (z < CLIFF_Z && z >= -24.05) {
      if ((x > 2.8 && x < 3.2) || (x > 9.08 && x < 9.58) ||
          (x > 40.12 && x < 40.6) || (x > 44.4 && x < 44.88)) {
        return false
      }
    }
    // Overlook benches (X in [12.45, 15.15] & [18.25, 20.95], Z in [-16.75, -15.65])
    if (z >= -16.75 && z <= -15.65) {
      if ((x >= 12.45 && x <= 15.15) || (x >= 18.25 && x <= 20.95)) return false
    }
    // Torii Gate #2 pillars at Z = -24.5 (X = 40.35 & 44.65)
    if (abs(z - (-24.5)) < .42 && (abs(x - 40.35) < .42 || abs(x - 44.65) < .42)) return false
    return true
  }

  function groundHeightAt(x, z) {
    if (x < westMinX || x > eastMaxX || z < -56.0 || z > 56.0) return null
    if (z < -24.0) {
      // T+1 月见丘
      const plot = layout.atWorld(x, z)
      if (plot && !plot.landmark && (z < -44.36 || (z > -35.64 && z < -24.0))) {
        return HILL_Y + SIDEWALK
      }
      if (z >= -31.0 && z <= -24.0 && x >= 9.4 && x <= 24.4) return HILL_Y + .025
      return HILL_Y + .005
    }
    if (z <= -8.0) {
      // Inside 月见坂 or 石阶横丁 transit corridors: smooth ramp rising 0 -> +4.2m
      const inMainSlope = x >= SLOPE_STAIR_X0 && x <= SLOPE_ROAD_X1
      const inStairAlley = x >= STAIR_ALLEY_X0 && x <= STAIR_ALLEY_X1
      if (inMainSlope || inStairAlley) {
        const t = T.MathUtils.clamp((-8.0 - z) / 16.0, 0, 1)
        return MAIN_Y + .005 + t * HILL_Y
      }
      // Extended T+1 (+4.2m) cliff terraces & overlook deck (Z in [-24.0, -12.0])
      if (z < CLIFF_Z) {
        if (x >= 9.4 && x <= 24.4) return HILL_Y + .025
        return HILL_Y + .005
      }
      return HILL_Y + .005
    }
    if (z < 24.0) {
      return MAIN_Y + .005
    }
    if (z > 40.0) {
      // T-1 月见川畔
      return z >= 44.36 ? RIVER_Y + SIDEWALK : RIVER_Y + .005
    }
    return null
  }

  function addBoxCollider(physics, scope, x, y, z, hx, hy, hz, rotation = null) {
    const part = physics.body({
      position: {x, y, z},
      rotation,
      shape: new R.Cuboid(hx, hy, hz),
      type: 'fixed'
    })
    scope.onDispose(part.dispose)
  }

  function addNorthSlopeCollider(physics, scope, x0, x1, zStart, yStart, zEnd, yEnd, hy = .2) {
    // Rising north: zEnd < zStart, yEnd > yStart.
    const dz = zStart - zEnd // positive 16.0
    const dy = yEnd - yStart // positive 4.2
    const len = hypot(dz, dy)
    const rx = atan2(dy, dz) // positive angle around X lifts -Z end upward
    const czMid = (zStart + zEnd) / 2
    const cyMid = (yStart + yEnd) / 2
    const cz = czMid - hy * sin(rx)
    const cy = cyMid - hy * cos(rx)
    addBoxCollider(physics, scope, (x0 + x1) / 2, cy, cz, (x1 - x0) / 2, hy, len / 2 + .04, {
      x: sin(rx / 2), y: 0, z: 0, w: cos(rx / 2)
    })
  }

  function loadCellColliders(physics, scope, col, row) {
    const cx = col * SIDE
    const x0 = cx - SIDE / 2
    const x1 = cx + SIDE / 2

    if (row === -3) {
      // T+1 North Row: stone street + raised stone pad
      addBoxCollider(physics, scope, cx, HILL_Y - .245, -42.18, SIDE / 2, .25, 2.18)
      addBoxCollider(physics, scope, cx, HILL_Y + SIDEWALK - .25, -50.18, SIDE / 2, .25, 5.82)
      return
    }

    if (row === -2) {
      // T+1 South Row: stone street + landmark/plaza or raised stone pad
      addBoxCollider(physics, scope, cx, HILL_Y - .245, -37.82, SIDE / 2, .25, 2.18)
      const cell = layout.at(col, row)
      if (cell?.landmark) {
        const deckTop = col === 1 ? HILL_Y + .025 : HILL_Y + .005
        addBoxCollider(physics, scope, cx, deckTop - .25, -29.82, SIDE / 2, .25, 5.82)
        if (col === 3) {
          // Torii Gate #2 pillars at Z = -24.5
          addBoxCollider(physics, scope, 40.35, HILL_Y + 1.5, -24.5, .22, 1.5, .22)
          addBoxCollider(physics, scope, 44.65, HILL_Y + 1.5, -24.5, .22, 1.5, .22)
        }
      } else {
        addBoxCollider(physics, scope, cx, HILL_Y + SIDEWALK - .25, -29.82, SIDE / 2, .25, 5.82)
      }
      return
    }

    if (row === -1) {
      // North transition band (Z in [-24, -8]):
      // Z in [-12, -8] is the 2-tier retaining wall (open ONLY at 月见坂 & 石阶横丁).
      // Z in [-24, -12] outside the two corridors is walkable +4.2m extended cliff terrace with perimeter railings!
      if (col === 0) {
        // 「月见坂」smooth rotated Rapier ramp covering both sloped road & side staircase (X in [3.1, 9.18])
        addNorthSlopeCollider(physics, scope, SLOPE_STAIR_X0, SLOPE_ROAD_X1, -8.0, MAIN_Y + .005, -24.0, HILL_Y + .005)
        // West Hillside Garden ground slab (X in [-8, 2.95], Z in [-24, -12], top at +4.205)
        addBoxCollider(physics, scope, (x0 + 2.95) / 2, HILL_Y + .005 - .25, -18.0, (2.95 - x0) / 2, .25, 6.0)
        // Front retaining wall & cliff railing blocker (Z in [-12.0, -8.05])
        addBoxCollider(physics, scope, (x0 + 3.05) / 2, 2.8, -10.025, (3.05 - x0) / 2, 2.8, 1.975)
        // East cliff railing flanking 月见坂 side staircase (X = 2.98, Z in [-24, -12])
        addBoxCollider(physics, scope, 2.98, 2.75, -18.0, .12, 2.75, 6.0)
      } else if (col === 1) {
        // Extended Overlook Terrace ground slab (X in [9.4, 24.4], Z in [-24, -12], top at +4.225)
        addBoxCollider(physics, scope, (9.4 + 24.4) / 2, HILL_Y + .025 - .25, -18.0, (24.4 - 9.4) / 2, .25, 6.0)
        // Front retaining wall & cliff railing blocker (Z in [-12.0, -8.05])
        addBoxCollider(physics, scope, (9.25 + x1) / 2, 2.8, -10.025, (x1 - 9.25) / 2, 2.8, 1.975)
        // West cliff railing flanking 月见坂 road (X = 9.36, Z in [-24, -12])
        addBoxCollider(physics, scope, 9.36, 2.75, -18.0, .14, 2.75, 6.0)
        // Overlook benches at Z = -16.2
        for (const bx of [13.8, 19.6]) {
          addBoxCollider(physics, scope, bx, HILL_Y + .45, -16.2, 1.2, .45, .32)
        }
      } else if (col === 2) {
        // East Hillside Garden ground slab (X in [24.0, 40.25], Z in [-24, -12], top at +4.205)
        addBoxCollider(physics, scope, (x0 + 40.25) / 2, HILL_Y + .005 - .25, -18.0, (40.25 - x0) / 2, .25, 6.0)
        // Front retaining wall & cliff railing blocker (Z in [-12.0, -8.05])
        addBoxCollider(physics, scope, (x0 + 40.35) / 2, 2.8, -10.025, (40.35 - x0) / 2, 2.8, 1.975)
        // East cliff railing flanking 石阶横丁 (X = 40.34, Z in [-24, -12])
        addBoxCollider(physics, scope, 40.34, 2.75, -18.0, .14, 2.75, 6.0)
      } else if (col === 3) {
        // 「石阶横丁」invisible smooth rotated Rapier ramp (X in [40.5, 44.5])
        addNorthSlopeCollider(physics, scope, STAIR_ALLEY_X0, STAIR_ALLEY_X1, -8.0, MAIN_Y + .005, -24.0, HILL_Y + .005)
        // Far East Terrace ground slab (X in [44.75, 56], Z in [-24, -12], top at +4.205)
        addBoxCollider(physics, scope, (44.75 + x1) / 2, HILL_Y + .005 - .25, -18.0, (x1 - 44.75) / 2, .25, 6.0)
        // Front retaining wall & cliff railing blocker (Z in [-12.0, -8.05])
        addBoxCollider(physics, scope, (44.65 + x1) / 2, 2.8, -10.025, (x1 - 44.65) / 2, 2.8, 1.975)
        // West cliff railing flanking 石阶横丁 (X = 44.66, Z in [-24, -12])
        addBoxCollider(physics, scope, 44.66, 2.75, -18.0, .14, 2.75, 6.0)
      } else {
        // Extended far-east terrace (col >= 4)
        addBoxCollider(physics, scope, cx, HILL_Y + .005 - .25, -18.0, SIDE / 2, .25, 6.0)
        addBoxCollider(physics, scope, cx, 2.8, -10.025, SIDE / 2, 2.8, 1.975)
      }
      return
    }

    if (row === 0) {
      // T0 unoccupied north cell: road + rear alley + sidewalk
      addBoxCollider(physics, scope, cx, MAIN_Y - .245, 0, SIDE / 2, .25, SIDE / 2)
      addBoxCollider(physics, scope, cx, SIDEWALK / 2, (CURB - ALLEY_EDGE) / 2, SIDE / 2, SIDEWALK / 2, (CURB + ALLEY_EDGE) / 2)
      return
    }

    if (row === 1) {
      // T0 unoccupied south cell: road + rear alley + sidewalk
      addBoxCollider(physics, scope, cx, MAIN_Y - .245, SIDE, SIDE / 2, .25, SIDE / 2)
      addBoxCollider(physics, scope, cx, SIDEWALK / 2, SIDE - (CURB - ALLEY_EDGE) / 2, SIDE / 2, SIDEWALK / 2, (CURB + ALLEY_EDGE) / 2)
      return
    }

    if (row === 3) {
      // T-1 South Waterfront: promenade (Z in [40, 44.36]) + raised stone pad (Z in [44.36, 56])
      addBoxCollider(physics, scope, cx, RIVER_Y - .245, 42.18, SIDE / 2, .25, 2.18)
      addBoxCollider(physics, scope, cx, RIVER_Y + SIDEWALK - .25, 50.18, SIDE / 2, .25, 5.82)
    }
  }

  return {canWalk, groundHeightAt, loadCellColliders}
}
