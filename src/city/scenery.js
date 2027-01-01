import {createBatches,palette} from '../render/instances.js'
import {createMeshBuilder,createBeveledCurbGeometry} from '../render/mesh-builder.js'
import {buildGroundcover,buildOrganicTree} from './craft.js'
import {cedarSeat} from './hill-garden.js'
import {finishes} from '../render/surface.js'
import * as T from 'three'
import {ALLEY_EDGE, CURB as curb, SIDE, sidewalkBounds} from './layout.js'
import {resolveMaxHeight} from './town-plan.js'
import {createWetMaterial} from './wet-shader.js'
import {GROUND_PALETTE, sidewalkPattern} from './ground-textures.js'

const {PI, sin, cos, max} = Math
const walkY = .159, roadY = .005
const ink = 0x182541, blue = 0x3b4557, steel = 0x76859b

function normalizeHex(color, fallback = '#ff9554') {
  if (typeof color !== 'string') return fallback
  const trimmed = color.trim()
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return '#' + trimmed[1] + trimmed[1] + trimmed[2] + trimmed[2] + trimmed[3] + trimmed[3]
  }
  return fallback
}

function paint(w, h, draw) {
  if (typeof document === 'undefined') return new T.Texture()
  const canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  draw(canvas.getContext('2d'))
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// Separate the two layers so the mirror samples the trees and lamps but never itself.
const tags=palette({
  stone:[blue],iron:[ink,steel],wood:[0x56384c,0x684755],bulb:[0xeafcff,0xfff3b7]
})

function shapes(parent,environment) {
  const {add,finish}=createBatches(parent,environment,{tags,legacy:[1.22,.4,.93,.65]})
  return {
    box: add(new T.BoxGeometry()),
    curb: add(createBeveledCurbGeometry({bevel: .12})),
    cyl: add(new T.CylinderGeometry(1, 1, 1, 12)),
    leaf: add(new T.IcosahedronGeometry(1)),
    finish
  }
}

function wetSurface(ground, material, plane, x, z, isWalk) {
  const mesh = new T.Mesh(plane, material)
  mesh.position.set(x, isWalk ? walkY : roadY, z)
  mesh.rotation.x = -PI / 2
  ground.add(mesh)
}

// One repeating surface per vacant strip, without spawning idle shops or rain emitters.
export function makeVacantLand(ground, home, gaps) {
  const {box, finish} = shapes(ground,home?.environment)
  const map = paint(512, 512, c => {
    c.fillStyle = GROUND_PALETTE.asphalt
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = '#2d3647'
    c.fillRect(44, 44, 320, 320)
    for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) {
      c.fillStyle = (x * 7 + y * 13 + x * y) % 11 < 5 ? '#1c233344' : '#58678018'
      c.fillRect(44 + x * 20, 44 + y * 20, 19, 19)
    }
    c.strokeStyle = '#6f7e96'
    c.lineWidth = 2
    c.strokeRect(44, 44, 320, 320)
    c.strokeRect(53, 53, 302, 302)
    c.fillStyle = '#bcc8d8'
    for (let i = 0; i < 6; i++) {
      c.fillRect(163, 386 + i * 21, 82, 11)
      c.fillRect(386 + i * 21, 163, 11, 82)
    }
    c.strokeStyle = '#efbc62'
    c.lineWidth = 4
    c.setLineDash([37, 28])
    c.beginPath()
    for (const start of [0, 254]) {
      c.moveTo(start, 456); c.lineTo(start + 150, 456)
      c.moveTo(456, start); c.lineTo(456, start + 150)
    }
    c.stroke()
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  const material = createWetMaterial(home, map, false)
  for (const {x, z, w, d} of gaps) {
    box(x, -.37, z, w * SIDE, .74, d * SIDE, 0x171e2d)
    const plane = new T.PlaneGeometry(w * SIDE, d * SIDE)
    const uv = plane.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * d)
    wetSurface(ground, material, plane, x, z, false)
  }
  finish()
}

function paving(ground, home, meta, plot, random, alleys) {
  const {left:walkMinX,right:walkMaxX,edge} = sidewalkBounds(plot,alleys)
  const shared = plot?.sharedStreet
  const spanX = plot?.span?.[0] ?? 1
  const totalW = spanX * SIDE
  const centerX = (spanX - 1) * SIDE / 2
  const localMinX = -SIDE / 2
  const localMaxX = localMinX + totalW
  const leftSame = plot?.edges?.left === 'same-side'
  const rightSame = plot?.edges?.right === 'same-side'
  const walkW = walkMaxX - walkMinX
  const walkCX = (walkMinX + walkMaxX) / 2
  const walkMinZ = -edge
  const glowHex = normalizeHex(meta.ambientGlow, '#ff9554')
  const lampX = Math.min(walkMaxX - .55, 7.25)
  const frontage = plot?.frontage ?? 'asphalt'
  const isStone = frontage === 'stone'
  const isWaterfront = frontage === 'waterfront'

  const {box, curb: curbStone, cyl, finish} = shapes(ground,home?.environment)
  const skirtDepth = isStone ? 3.55 : isWaterfront ? .78 : .65
  const skirtCenterY = -skirtDepth / 2 - .035
  box(centerX, skirtCenterY, 0, totalW, skirtDepth, 16, isStone ? 0x222a3b : 0x171e2d)
  if (!isStone && !isWaterfront) {
    box(centerX, -.695, 0, totalW - .16, .12, 15.84, 0x101522)
    box(centerX, -.54, 0, totalW, .036, 16, 0x364258)
  }
  box(centerX, -.045, 0, totalW, .09, 16, isStone ? 0x30394b : 0x2f384a)
  box(walkCX, .075, (curb + walkMinZ) / 2, walkW, .15, curb - walkMinZ, isStone ? 0x3d4759 : 0x374052)

  function surface(x0, x1, z0, z1, isWalk) {
    const width = x1 - x0, d = z1 - z0
    const pxW = Math.min(2048, Math.round(width * (isWalk ? 64 : 64)))
    const pxH = isWalk ? 768 : 288
    const map = paint(pxW, pxH, c => {
      c.scale(pxW / width, pxH / d)
      c.translate(-x0, -z0)
      const rect = (color, ...args) => { c.fillStyle = color; c.fillRect(...args) }
      function light(x, z, w, h, color) {
        c.save(); c.translate(x, z); c.scale(w, h)
        const gradient = c.createRadialGradient(0, 0, 0, 0, 0, 1)
        gradient.addColorStop(0, color); gradient.addColorStop(1, color.slice(0, 7) + '00')
        rect(gradient, -1, -1, 2, 2)
        c.restore()
      }
      const baseColor = isWalk
        ? (isStone ? GROUND_PALETTE.hillStone : isWaterfront ? GROUND_PALETTE.waterfrontStone : GROUND_PALETTE.sidewalk)
        : (isStone ? GROUND_PALETTE.hillLane : isWaterfront ? '#2a3344' : GROUND_PALETTE.asphalt)
      rect(baseColor, x0, z0, width, d)
      if (isWalk) {
        if (shared) {
          rect(sidewalkPattern(c, plot), x0, z0, width, d)
        } else if (isStone) {
          // Kamakura rain-soaked charcoal-slate ashlar flagstones with deep dark mortar seams
          const widths = [1.32, .98, 1.44, 1.06, 1.18]
          for (let row = 0, z = -8; z < curb; row++, z += .94) {
            let x = localMinX - (row % 2) * .56
            let idx = row * 3
            while (x < localMaxX) {
              const sw = widths[idx++ % widths.length]
              const shade = random() > .56 ? '#222b3c4c' : random() > .45 ? '#48556c2a' : '#1d32332c'
              rect('#121723', x, z, sw, .94)
              rect(baseColor, x + .022, z + .022, sw - .044, .896)
              rect(shade, x + .022, z + .022, sw - .044, .896)
              rect('rgba(168,188,218,0.11)', x + .022, z + .022, sw - .044, .016)
              x += sw
            }
          }
        } else if (isWaterfront) {
          // Wide wet cut-stone waterfront ashlar promenade flagstones
          const widths = [1.46, 1.12, 1.54, 1.18, 1.28]
          for (let row = 0, z = -8; z < curb; row++, z += 1.04) {
            let x = localMinX - (row % 2) * .62
            let idx = row * 2
            while (x < localMaxX) {
              const sw = widths[idx++ % widths.length]
              rect('#121723', x, z, sw, 1.04)
              rect(baseColor, x + .024, z + .024, sw - .048, .992)
              rect(random() > .5 ? '#242d3e48' : '#4a577026', x + .024, z + .024, sw - .048, .992)
              rect('rgba(168,188,218,0.11)', x + .024, z + .024, sw - .048, .016)
              x += sw
            }
          }
        } else {
          // Clean large-format 1.0m Japanese urban concrete sidewalk slabs
          for (let z = -8; z < curb; z += 1.0) {
            for (let x = localMinX; x < localMaxX; x += 1.0) {
              rect('#1b223255', x, z, 1.0, .02)
              rect('#1b223255', x, z, .02, 1.0)
              rect(random() > .48 ? '#2b334438' : '#47526628', x + .02, z + .02, .98, .98)
              rect('rgba(176,194,220,0.11)', x + .02, z + .02, .98, .015)
            }
          }
        }
        // Permeable dark-stone Japanese narrow alley (路地) paving along shared same-side seams
        const drawRojiBand = (rx0, rx1, seamX) => {
          rect(GROUND_PALETTE.rojiStone, rx0, walkMinZ, rx1 - rx0, 1.25 - walkMinZ)
          for (let z = walkMinZ; z < 1.2; z += .55) {
            const odd = Math.round((z - walkMinZ) / .55) % 2
            for (let x = rx0; x < rx1; x += .5) {
              const shade = (Math.floor(x * 7 + z * 11) + odd) % 3 === 0 ? '#161d2c66' : '#45526b22'
              rect(shade, x + .02, z + .02, .46, .51)
            }
          }
          // Subtle warm alley lantern spill near rear mouth & soft cool edge along seam
          light(seamX, -5.8, 2.2, 2.6, '#ffa44b66')
          rect('#121826aa', seamX - .06, walkMinZ, .12, 1.25 - walkMinZ)
        }
        if (leftSame) drawRojiBand(localMinX, localMinX + 2.0, localMinX)
        if (rightSame) drawRojiBand(localMaxX - 2.0, localMaxX, localMaxX)

        const [left, rear, right, face] = meta.indoor
        const back = rear+(plot?.advance??0), front = face+(plot?.advance??0)
        if (left < right && back < front) {
          const reach=shared?Math.max(.5,curb-front-.36):3.6
          light((left + right) / 2, front + .36, (right - left) * .87, reach, glowHex + (shared?'72':'d0'))
          for (let x = left; x <= right; x += .44) light(x, front, .8, .62, '#25102999')
          for (let z = back; z < front; z += .42) for (const x of [left, right]) light(x, z, .86, .78, '#1416367f')
        }
        if (!leftSame) light(-7, -.38, 2.2, 3.1, '#101637eb')
        light(lampX, 1.42, 1.1, .83, '#0d173bee')
      } else {
        if (isStone) {
          // Kamakura dark wet stone-paved lane with larger staggered ashlar blocks
          const widths = [1.24, .96, 1.36, 1.08]
          for (let row = 0, z = z0; z < z1; row++, z += .88) {
            let x = x0 - (row % 2) * .54
            let idx = row * 3
            while (x < x1) {
              const sw = widths[idx++ % widths.length]
              const shade = random() > .5 ? '#1a223358' : random() > .5 ? '#3d496024' : '#1b30322a'
              rect('#101520', x, z, sw, .88)
              rect(baseColor, x + .022, z + .022, sw - .044, .836)
              rect(shade, x + .022, z + .022, sw - .044, .836)
              x += sw
            }
          }
          rect('#1c2e3058', x0, 3.74, width, .14)
        } else if (isWaterfront) {
          // Wide wet cut-stone waterfront promenade seamlessly matching the canal bank
          const widths = [1.4, 1.08, 1.5, 1.2]
          for (let row = 0, z = z0; z < z1; row++, z += 1.0) {
            let x = x0 - (row % 2) * .58
            let idx = row * 2
            while (x < x1) {
              const sw = widths[idx++ % widths.length]
              rect('#121723', x, z, sw, 1.0)
              rect(baseColor, x + .024, z + .024, sw - .048, .952)
              rect(random() > .48 ? '#20283948' : '#45526a22', x + .024, z + .024, sw - .048, .952)
              rect('rgba(168,188,218,0.10)', x + .024, z + .024, sw - .048, .016)
              x += sw
            }
          }
          rect('#121826aa', x0, 7.82, width, .16)
        } else {
          // Road asphalt: only paint alley shoulder lines on non-same-side edges;
          // shared yellow center lines & intersections are painted cleanly by street-fabric.js.
          if (alleys) {
            if (!leftSame) rect('#7b8a9f', localMinX + (SIDE / 2 - edge) - .16, -edge, .06, edge + curb)
            if (!rightSame) rect('#7b8a9f', localMaxX - (SIDE / 2 - edge) + .1, -edge, .06, edge + curb)
            rect('#7b8a9f', walkMinX, -edge - .16, walkW, .06)
          }
          if (!shared) rect('#bcc8d8', x0, 4, width, .087)
        }
        const [left, back, right, front] = meta.indoor
        if (left < right && back < front) {
          light((left + right) / 2, 4.6+(plot?.advance??0), (right - left) * .72, 2.4, glowHex + '48')
        }
        const grainCount = (isStone || isWaterfront ? 700 : 1600) * spanX
        for (let i = 0; i < grainCount; i++) {
          rect('#0e132044', x0 + random() * width, z0 + random() * d, random() * .07, .02)
        }
      }
      if(!shared)light(lampX + .3, 3.05, 3.7, 4, isStone ? '#ffb96a64' : '#46a6ff89')
    })
    wetSurface(ground, createWetMaterial(home, map, isWalk), new T.PlaneGeometry(width,d), (x0 + x1) / 2, (z0 + z1) / 2, isWalk)
  }

  surface(walkMinX, walkMaxX, walkMinZ, curb, true)
  surface(localMinX, localMaxX, alleys ? -8 : curb, shared ? curb : 8, false)
  if (shared) {
    finish()
    return
  }

  // Continuous front curb stones across walkMinX..walkMaxX (zero breaks across same-side seams)
  const curbBlocks = Math.round(walkW / .74)
  const step = walkW / curbBlocks
  const curbColor = isStone ? 0x556278 : isWaterfront ? 0x505e75 : 0x728199
  for (let i = 0; i < curbBlocks; i++) {
    curbStone(walkMinX + (i + .5) * step, .125, 3.55, step * .96, .207, .18, curbColor)
  }
  if (isStone) {
    // Warm cedar low curb trim along Kamakura hill lane
    box(walkCX, .17, 3.43, walkW, .06, .06, GROUND_PALETTE.cedarDarkHex)
  } else if (isWaterfront) {
    // Low dark-iron waterside edging along promenade curb
    box(walkCX, .04, 7.9, totalW, .06, .1, ink)
  }

  if (!isStone && !isWaterfront) {
    for (let cell = 0; cell < spanX; cell++) {
      const ox = cell * SIDE
      for (const x of [-5.76 + ox, 3.6 + ox]) {
        box(x, .017, 3.82, .84, .02, .247, ink)
        for (let i = -6; i <= 6; i++) box(x + i * .063, .035, 3.82, .024, .016, .215, blue)
      }
      cyl(-2.46 + ox, .014, 5.22, .44, .017, .44, blue)
      cyl(-2.46 + ox, .026, 5.22, .408, .016, .408, ink)
      for (let i = 0; i < 18; i++) {
        const a = i * PI / 9
        box(-2.46 + ox + sin(a) * .28, .037, 5.22 + cos(a) * .28, .048, .007, .171, blue, 0, a)
      }
    }
  }
  finish()
}

// Keep the through path clear. Plant inside the side returns, with the
// crown trained towards the street rather than through an upper window.
function shopGarden(b,plot,block){
  const hill=plot.tier==='hill', seed=90+plot.lot*17
  const right=['komorebi','amaniwa','motoazabu','katamen'].includes(plot.id)
  const sx=right?1:-1
  const x=(right?(plot.span[0]-1)*SIDE:0)+sx*6.36
  const z=right?(plot.id==='katamen'?-1.55:-.36):hill?2.6:2.23
  const color=hill?0x424440:0x4c4d50
  const bed={color,surface:finishes.stone,bevel:.021,skipBottom:true}
  b.withFrame({x,y:walkY,z,anchorCell:true},()=>{
    b.bevelBox(0,.109,0,.68,.218,1.03,bed)
    b.bevelBox(0,.25,0,.736,.084,1.084,bed)
    b.bevelBox(0,.29,0,.58,.028,.93,{color:0x332922,surface:finishes.paint,bevel:.005})
    for(const dz of [-.3,.29])buildGroundcover(b,0,.305,dz,.275,seed+(dz>0?1:0))
    if(['komorebi','riverside-xiaochao','amaniwa','motoazabu','katamen'].includes(plot.id)){
      b.withFrame({ry:-sx*PI/2},()=>buildOrganicTree(b,0,.296,0,{
        height:hill?4.25:3.86,seed,trunkRadius:.094,compact:true,
        leanX:sx*.55,leanZ:-.16,wallZ:1.04
      }))
    }else{
      for(let j=0;j<3;j++)b.withFrame({x:.06*sin(seed+j),y:.45,z:(j-1)*.31},()=>{
        b.displacedDome(.31,.37+.09*cos(j),.29,8,4,{color:0x3b6538,surface:finishes.leaf,
          phase:j+seed,wobble:.17,aoBottom:.48,motion:.15})
      })
    }
  })
  block(x,z,.74,1.09)
}

// A small public seating recess against the record shop's west gable. The
// display faces down the stone lane and stays out of the entrance sightline.
function recordCorner(b,objects,block,advance){
  const x=3.865,z=.22+advance
  const cedar={color:0x663f2c,surface:finishes.wood,bevel:.012}
  const iron={color:0x26313a,surface:finishes.iron,bevel:.009}
  b.withFrame({x,y:walkY,z,ry:PI/2},()=>{
    b.withFrame({z:.365},()=>cedarSeat(b))
    b.bevelBox(0,1.81,0,2.04,1.35,.125,cedar)
    for(const side of [-1,1]){
      b.bevelBox(side*1.04,1.31,0,.1,2.62,.146,cedar)
      b.bevelBox(side*1.04,.108,0,.134,.216,.163,iron)
      b.tube([[side*1.04,2.14,.06],[side*1.04,2.59,.49]],.023,5,iron)
    }
    b.bevelBox(0,2.63,.24,2.44,.079,.7,{...iron,rx:.11})
    b.bevelBox(0,2.57,.34,1.32,.046,.066,{color:0xffdc99,surface:finishes.strip})
  })
  block(x+.218,z,.89,2.35)
  const map=paint(768,480,c=>{
    c.fillStyle='#e2d5b3'
    c.fillRect(0,0,768,480)
    c.fillStyle='#263839'
    c.fillRect(9,9,750,462)
    c.textAlign='center'
    c.font='bold 39px "Yu Mincho",serif'
    c.fillStyle='#efe2c0'
    c.fillText('月 見 丘　・　音 の 散 歩 道',384,65)
    for(const [i,paper] of ['#c97343','#e2c989','#669a8a'].entries()){
      c.save()
      c.translate(131+i*253,265)
      c.rotate((i-1)*.036)
      c.fillStyle=paper
      c.fillRect(-112,-164,224,328)
      c.fillStyle='#202c32'
      c.beginPath();c.arc(0,-32,88,0,2*PI);c.fill()
      for(let r=30;r<84;r+=11){
        c.strokeStyle='#b8c4b444'
        c.beginPath();c.arc(0,-32,r,0,2*PI);c.stroke()
      }
      c.fillStyle='#f9efc3'
      c.beginPath();c.arc(0,-32,26,0,2*PI);c.fill()
      c.fillStyle='#23343a'
      c.font='bold 36px "Yu Mincho",serif'
      c.fillText(['海 岸','月 見','川 辺'][i],0,117)
      c.restore()
    }
  })
  const poster=new T.Mesh(new T.PlaneGeometry(1.965,1.235),new T.MeshBasicMaterial({map}))
  poster.position.set(x+.067,walkY+1.81,z)
  poster.rotation.y=PI/2
  objects.add(poster)
}

function furniture(objects, home, meta, plot, block, random, alleys) {
  const {box, cyl, finish} = shapes(objects,home?.environment)
  const craft = createMeshBuilder(objects, home?.environment, {
    cellSize: 24,
    farDist: 28,
    tags,
    casts: true,
    clock: home?.clock,
    wind: home?.wind,
    legacy: [1.22, .4, .93, .65],
    seed: (meta.lot | 0) * 97 + 31
  })
  const spanX = plot?.span?.[0] ?? 1
  const localMaxX = -SIDE / 2 + spanX * SIDE
  const leftEdge = plot?.edges?.left
  const rightEdge = plot?.edges?.right
  const leftSame = leftEdge === 'same-side'
  const rightSame = rightEdge === 'same-side'
  const leftOpen = leftEdge !== 'same-side' && leftEdge !== 'cross-street'
  const rightOpen = rightEdge !== 'same-side' && rightEdge !== 'cross-street'
  const walkMaxX = !alleys || rightSame ? localMaxX : localMaxX - (SIDE / 2 - ALLEY_EDGE)

  // All furniture stays in side/rear verges; keep front sidewalk & 4m same-side roji open.
  const leaves = [0x1d4956, 0x27595c, 0x267064, 0x417c69, 0x2c625c]
  let treeIdx = 0
  function tree(x, z, h, ry = 0) {
    treeIdx++
    const size = alleys ? .69 : 1.26
    block(x, z, size, size)
    // Chamfered stone planter with beveled coping & recessed soil bed
    craft.bevelBox(x, .34, z, size, .37, size, {
      color: blue, surface: 0, bevel: .035, aoBottom: .62, aoTop: .96
    })
    craft.bevelBox(x, .545, z, size + .08, .075, size + .08, {
      color: steel, surface: 0, bevel: .022, aoBottom: .78, aoTop: 1
    })
    box(x, .585, z, size - .11, .03, size - .11, ink)
    // Train the canopy along the verge, leaning away from the 6 m shop envelope.
    craft.withFrame({x, z, ry}, () => buildOrganicTree(craft, 0, .54, 0, {
      height: h,
      wallZ: verge - 6.08,
      leanZ: -h * .15,
      seed: (meta.lot | 0) * 131 + treeIdx * 19,
      trunkRadius: .118,
      barkColor: 0x56384c,
      foliageColors: leaves
    }))
    // Low organic planter-base shrub tufts
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2 + treeIdx * .7
      const r = size * .30
      craft.withFrame({x: x + sin(a) * r, y: .66, z: z + cos(a) * r, ry: a}, () => {
        craft.displacedDome(.22, .16, .22, 6, 3, {
          color: leaves[(i + treeIdx) % leaves.length],
          surface: 4,
          wobble: .18,
          phase: a,
          aoBottom: .58,
          aoTop: .98,
          motion: .18,
          fine: true
        })
      })
    }
  }

  const verge = alleys ? ALLEY_EDGE - .4 : 7
  // Topology-aware organic tree placement: rear verge trees with subtle variation,
  // and side trees only along outer/vacant verges (never blocking 4m narrow alleys or intersections).
  if (leftOpen) tree(-verge, -.38 - (random() - .5) * .9, 3.35 + random() * .5, PI/2)
  for (let cell = 0; cell < spanX; cell++) {
    const ox = cell * SIDE
    tree(-4.76 + ox + (random() - .5) * .6, -verge, 4.2 + random() * .75)
    tree(1.72 + ox + (random() - .5) * .6, -verge, 3.85 + random() * .65)
  }
  if (rightOpen) tree(localMaxX - (SIDE / 2 - verge), -4.72 + (random() - .5) * .9, 3.7 + random() * .55, -PI/2)

  if (!alleys) {
    const totalW = spanX * SIDE
    const centerX = (spanX - 1) * SIDE / 2
    box(centerX, .74, -7.884, totalW, 1.16, .213, blue)
    box(centerX, 1.34, -7.884, totalW, .079, .23, steel)
    block(centerX, -7.88, totalW, .21)
  }

  if(plot?.advance)shopGarden(craft,plot,block)
  if(plot?.advance && plot.id==='katamen')recordCorner(craft,objects,block,plot.advance)
  // The shopkeeper's name belongs on the real street plate, not on the HUD.
  const x = Math.min(walkMaxX - .55, 7.25), z = 1.42
  block(x, z, .44, .44)
  cyl(x, 2.94, z, .086, 5.56, .086, blue)
  cyl(x, .77, z, .168, 1.22, .168, ink)
  for (const y of [.23, 1.28, 4.96, 5.55]) cyl(x, y, z, .182, .073, .182, steel)
  box(x, 5.69, z + .704, .124, .128, 1.52, blue)
  box(x, 5.64, z + 1.503, .412, .207, .89, ink)
  box(x, 5.509, z + 1.503, .319, .071, .75, 0xeafcff)
  const glow = new T.Sprite(new T.SpriteMaterial({
    map: home.glowMap.clone(), color: 0x8bdcff,
    transparent: true, depthWrite: false, opacity: .71, blending: T.AdditiveBlending
  }))
  glow.scale.set(3.5, 3.5, 1); glow.position.set(x, 5.48, z + 1.503)
  if(home?.environment)glow.onBeforeRender=()=>{glow.material.opacity=.71*home.environment.profile.lamps}
  objects.add(glow)
  box(x, 2.65, z + .13, 1.87, .85, .11, ink)
  box(x, 3.121, z + .13, 1.98, .095, .28, blue)
  box(x, 3.058, z + .19, 1.7, .029, .17, 0xfff3b7)
  const map = paint(640, 272, c => {
    c.fillStyle = '#f6efcb'; c.fillRect(0, 0, 640, 272)
    c.fillStyle = '#163e60'; c.fillRect(7, 7, 626, 258)
    c.textAlign = 'center'; c.textBaseline = 'middle'
    c.font = 'bold 40px sans-serif'; c.fillStyle = '#fdc877'
    c.fillText('月見坂  ·  ' + String(meta.lot).padStart(2, '0'), 320, 49, 600)
    c.font = 'bold 75px sans-serif'; c.fillStyle = '#fff7d9'
    c.fillText(meta.name, 320, 137, 590)
    c.font = '38px sans-serif'; c.fillStyle = '#bde7ec'
    c.fillText(meta.author, 320, 220, 590)
  })
  const plaque = new T.Mesh(new T.PlaneGeometry(1.8, .78), new T.MeshBasicMaterial({map}))
  plaque.position.set(x, 2.65, z + .192)
  objects.add(plaque)
  finish()
  craft.finish()
}

function weather(ground, meta, plot, random) {
  const [left, back, right, front] = meta.indoor
  const spanX = plot?.span?.[0] ?? 1
  const maxHeight = plot?.maxHeight ?? resolveMaxHeight(meta)
  const ceiling = max(8.6, maxHeight + 1.6)
  const count = 980
  const drops = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array(6 * count), 3).setUsage(T.DynamicDrawUsage)
  drops.setAttribute('position', pos)
  const streaks = new T.LineSegments(drops, new T.LineBasicMaterial({color: 0x9bccff, transparent: true, depthWrite: false}))
  streaks.frustumCulled = false
  ground.add(streaks)
  const spanWidth = spanX * SIDE - .31
  const seeds = Array.from({length: count}, () => {
    const x = -8 + spanWidth * random(), z = -8 + 16 * random()
    // Cover tilted rain, eaves, and front awnings all the way to the height limit.
    const roof = left < right && back < front && x > left - .67 && x < right + .38 && z > back - .4 && z < front + 1.35
    const y = roof ? maxHeight + .18 : z < curb ? walkY : roadY
    return {x, z, y, h: ceiling - y, speed: 8.5 + random() * 3, length: .11 + random() * .29, offset: random()}
  })
  // A single instanced draw handles all splash rings. Their opacity fades as they grow.
  const rings = new T.InstancedBufferGeometry().copy(new T.RingGeometry(.9, 1, 24).rotateX(-PI / 2))
  const n = 66, splashes = new Float32Array(4 * n)
  for (let i = 0; i < n; i++) {
    splashes.set([random() * (spanX * SIDE - .46) - 7.77, 3.96 + random() * 3.79, random(), .74 + random() * 1.03], i * 4)
  }
  rings.setAttribute('splash', new T.InstancedBufferAttribute(splashes, 4))
  rings.instanceCount = n
  const uniforms = {time: {value: 0}, intensity: {value: 1}}
  const ripple = new T.Mesh(rings, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `
      attribute vec4 splash;
      uniform float time,intensity;
      varying float opacity;
      void main(){
        float f=fract(time*splash.w+splash.z);
        opacity=(1.-f)*.66*intensity;
        vec3 center=vec3(splash.x,.042,splash.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(center+position*(.015+f*.18),1.);
      }`,
    fragmentShader: `
      varying float opacity;
      void main(){
        gl_FragColor=vec4(.35,.62,1.,opacity);
        #include <colorspace_fragment>
      }`
  }))
  ripple.frustumCulled = false
  ground.add(ripple)
  return (time, rainLevel = 1) => {
    const amount = T.MathUtils.clamp(rainLevel, 0, 1)
    uniforms.time.value = time
    uniforms.intensity.value = amount
    const active = Math.ceil(count * amount)
    drops.setDrawRange(0, 2 * active)
    streaks.material.opacity = .18 + .08 * amount
    for (let i = 0; i < active; i++) {
      const {x, z, y, h, speed, length, offset} = seeds[i]
      const f = (offset + time * speed / h) % 1, head = y + (1 - f) * h
      const trail = Math.min(f * h, length)
      pos.setXYZ(i * 2, x + .3 * f, head, z)
      pos.setXYZ(i * 2 + 1, x + .3 * (f - trail / h), head + trail, z)
    }
    pos.needsUpdate = true
  }
}

export function makeScenery({ground, objects, home, meta, plot, block, alleys = false, worldRain = false}) {
  let seed = 883 + (meta.lot % 1000000) * 1249
  const random = () => ((seed = seed * 16807 % 2147483647) / 2147483647)
  paving(ground, home, meta, plot, random, alleys)
  furniture(objects, home, meta, plot, block, random, alleys)
  return worldRain ? () => {} : weather(ground, meta, plot, random)
}
