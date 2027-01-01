import {carveMasonry,courses} from './masonry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'

const {PI, floor, round} = Math

// Metres per repeat across adjoining meshes.
export const STONE_SCALE=5.8, SIDEWALK_SCALE=4.4, WALL_SCALE=5.2

// Wet surfaces sample raw UVs. Project before rotating the plane onto the ground.
export function tilePlane(geometry, x, z, scale) {
  const {position, uv} = geometry.attributes
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (x + position.getX(i)) / scale, (position.getY(i) - z) / scale)
  }
}

// Shop canvases include painted light pools, but their joints must follow the street UVs.
let hillPavers, mainPavers
function sidewalkMap(hill){
  return hill ? (hillPavers ??= makeAshlarFlagstoneTexture()) : (mainPavers ??= makeConcreteSidewalkTexture())
}
export function sidewalkPattern(c, {x=0, z=0, cos=1, frontage}={}) {
  const hill = frontage === 'stone'
  const tile = sidewalkMap(hill).image
  const pattern = c.createPattern(tile, 'repeat')
  const scale = cos * (hill ? STONE_SCALE : SIDEWALK_SCALE) / tile.width
  pattern.setTransform({a:scale, d:scale, e:-cos*x, f:-cos*z})
  return pattern
}

// The front strip follows the public walk, while the back of the lot keeps
// its separate alley pattern. Restore the shop's painted UVs after cutting.
export function shopApron(width,depth,cx,cz,{x=0,z=0,cos=1,frontage}={}){
  const hill=frontage==='stone',tile=sidewalkMap(hill)
  const scale=hill?STONE_SCALE:SIDEWALK_SCALE
  const rear=depth/2+1.25-cz
  const strip=new T.PlaneGeometry(width,depth-rear).translate(0,-rear/2,0)
  const {position,uv}=strip.attributes
  for(let i=0;i<uv.count;i++)
    uv.setXY(i,(x+cos*(cx+position.getX(i)))/scale,(cos*(position.getY(i)-cz)-z)/scale)
  const front=carveMasonry(strip,tile)
  const back=new T.PlaneGeometry(width,rear).translate(0,(depth-rear)/2,0)
  const geometry=mergeGeometries([front,back])
  const p=geometry.attributes.position
  for(let i=0;i<p.count;i++)geometry.attributes.uv.setXY(i,p.getX(i)/width+.5,p.getY(i)/depth+.5)
  return geometry
}

// Unified rainy-night palette sampled from the Tsukimizaka concept renders
// (overview, slope, canal) to eliminate pale-blue/purple-blue surface drift.
export const GROUND_PALETTE = Object.freeze({
  asphalt: '#171d2c',
  sidewalk: '#374052',
  hillStone: '#2e3748',
  hillLane: '#232c3d',
  waterfrontStone: '#30394a',
  plazaStone: '#2c3546',
  rojiStone: '#222a3b',
  cedarDark: '#3f2920',
  cedarMid: '#4f352a',
  cedarWarm: '#5d3f31',
  tactileYellow: '#dea13e',
  asphaltHex: 0x171d2c,
  sidewalkHex: 0x374052,
  stoneDarkHex: 0x262f40,
  stoneMidHex: 0x3b4557,
  stoneLightHex: 0x536074,
  mossStoneHex: 0x31404c,
  cedarDarkHex: 0x3f2920,
  cedarMidHex: 0x4f352a,
  cedarWarmHex: 0x5d3f31,
  tactileYellowHex: 0xdea13e
})

function makeRand(seed) {
  let s = (seed | 0) || 1
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function paint(w, h, draw, repeat = true) {
  if (typeof document === 'undefined') return new T.Texture()
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  if (repeat) {
    map.wrapS = T.RepeatWrapping
    map.wrapT = T.RepeatWrapping
  }
  return map
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : round(v)
}

function rgba(r, g, b, a = 1) {
  return `rgba(${clampByte(r)},${clampByte(g)},${clampByte(b)},${a})`
}

function drawWrappedRect(c, x, y, w, h, sizeW, sizeH) {
  for (const ox of [0, -sizeW, sizeW]) {
    if (x + ox + w < 0 || x + ox > sizeW) continue
    for (const oy of [0, -sizeH, sizeH]) {
      if (y + oy + h < 0 || y + oy > sizeH) continue
      c.fillRect(x + ox, y + oy, w, h)
    }
  }
}

function drawWrappedRadial(c, cx, cy, r, innerColor, outerColor, sizeW, sizeH) {
  for (const ox of [0, -sizeW, sizeW]) {
    if (cx + ox + r < 0 || cx + ox - r > sizeW) continue
    for (const oy of [0, -sizeH, sizeH]) {
      if (cy + oy + r < 0 || cy + oy - r > sizeH) continue
      const g = c.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, r)
      g.addColorStop(0, innerColor)
      g.addColorStop(1, outerColor)
      c.fillStyle = g
      c.fillRect(cx + ox - r, cy + oy - r, r * 2, r * 2)
    }
  }
}

const ASHLAR_TONES = {
  hill: {
    base: [46, 55, 72],
    mortar: '#121723',
    seed: 1031,
    moss: true,
    bevelAlpha: .11,
    delta: 11
  },
  'hill-lane': {
    base: [35, 44, 61],
    mortar: '#101520',
    seed: 1747,
    moss: true,
    bevelAlpha: .09,
    delta: 9
  },
  waterfront: {
    base: [48, 57, 74],
    mortar: '#121723',
    seed: 2293,
    moss: false,
    bevelAlpha: .12,
    delta: 11
  },
  plaza: {
    base: [44, 53, 70],
    mortar: '#121723',
    seed: 3119,
    moss: false,
    bevelAlpha: .10,
    delta: 9
  }
}

// 512x512 seamless irregular-rhythm ashlar flagstone texture.
// Each row's stone widths sum to 512 and wrap mod 512 so tiling is 100% seamless.
export function makeAshlarFlagstoneTexture({tone = 'hill'} = {}) {
  const cfg = ASHLAR_TONES[tone] ?? ASHLAR_TONES.hill
  // 7 irregular architectural flagstone courses summing cleanly to 512px
  const rowHeights = [74, 68, 78, 70, 76, 72, 74]
  const rowPatterns = [
    [118, 92, 134, 86, 82],
    [88, 126, 98, 114, 86],
    [132, 84, 112, 96, 88],
    [96, 116, 82, 128, 90],
    [122, 90, 108, 94, 98],
    [84, 130, 96, 110, 92],
    [110, 96, 124, 88, 94]
  ]
  const rowOffsets = [0, 56, 118, 34, 148, 76, 22]

  const map=paint(512, 512, (c, W, H) => {
    const rand = makeRand(cfg.seed)
    c.fillStyle = cfg.mortar
    c.fillRect(0, 0, W, H)

    let y = 0
    for (let r = 0; r < rowHeights.length; r++) {
      const rh = rowHeights[r]
      const widths = rowPatterns[r]
      let x = rowOffsets[r]
      for (let i = 0; i < widths.length; i++) {
        const sw = widths[i]
        const shade = (rand() - .5) * 2 * cfg.delta
        const warmShift = (rand() - .5) * 5
        const cr = cfg.base[0] + shade + warmShift
        const cg = cfg.base[1] + shade + warmShift * .45
        const cb = cfg.base[2] + shade - warmShift * .7

        const gap = 3
        const sx = x + gap * .5
        const sy = y + gap * .5
        const bw = sw - gap
        const bh = rh - gap

        // Draw wrapped mod 512 horizontally so every slab tiles seamlessly
        for (const ox of [0, -W]) {
          const dx = sx + ox
          if (dx + bw <= 0 || dx >= W) continue
          const grad = c.createLinearGradient(dx, sy, dx, sy + bh)
          grad.addColorStop(0, rgba(cr + 4, cg + 4, cb + 5, 1))
          grad.addColorStop(1, rgba(cr - 5, cg - 5, cb - 4, 1))
          c.fillStyle = grad
          c.fillRect(dx, sy, bw, bh)

          // Delicate top & left wet bevel highlight
          c.fillStyle = `rgba(168,188,218,${cfg.bevelAlpha})`
          c.fillRect(dx, sy, bw, 1.6)
          c.fillRect(dx, sy, 1.4, bh)

          // Soft bottom & right carved seam shadow
          c.fillStyle = 'rgba(10,14,24,0.24)'
          c.fillRect(dx, sy + bh - 1.6, bw, 1.6)
          c.fillRect(dx + bw - 1.5, sy, 1.5, bh)
        }
        x = (x + sw) % W
      }
      y += rh
    }

    // Soft low-frequency weathered rain / damp moss washes (wrapped mod 512)
    for (let i = 0; i < 14; i++) {
      const px = rand() * W
      const py = rand() * H
      const rad = 42 + rand() * 68
      if (cfg.moss && i % 2 === 0) {
        drawWrappedRadial(c, px, py, rad, 'rgba(28,48,46,0.12)', 'rgba(28,48,46,0)', W, H)
      } else {
        drawWrappedRadial(c, px, py, rad, 'rgba(16,22,36,0.12)', 'rgba(16,22,36,0)', W, H)
      }
    }

    // Subtle stone mineral grain
    for (let i = 0; i < 950; i++) {
      const gx = rand() * W
      const gy = rand() * H
      const bright = rand() > .55
      c.fillStyle = bright ? 'rgba(170,188,214,0.055)' : 'rgba(12,16,26,0.085)'
      drawWrappedRect(c, gx, gy, 1.5 + rand() * 2.5, 1.5 + rand() * 2.0, W, H)
    }
  }, true)
  const rows=courses(rowHeights,rowPatterns,rowOffsets)
  map.userData.masonry={rows,du:.0038,dv:.0038,depth:.007}
  return map
}

// 512x512 seamless weathered Japanese ishigaki cut-stone retaining & canal masonry.
export function makeWeatheredStoneWallTexture({mossTop = false} = {}) {
  // 8 cut-stone courses summing to 512px (slightly taller lower courses like real ishigaki)
  const rowHeights = [58, 60, 62, 64, 66, 66, 68, 68]
  const rowPatterns = [
    [84, 72, 96, 76, 92, 92],
    [74, 94, 80, 98, 78, 88],
    [96, 78, 86, 82, 94, 76],
    [80, 92, 76, 96, 84, 84],
    [90, 84, 102, 74, 86, 76],
    [78, 96, 82, 90, 82, 84],
    [94, 80, 88, 92, 78, 80],
    [86, 94, 78, 88, 90, 76]
  ]
  const rowOffsets = [0, 44, 18, 62, 30, 78, 12, 52]

  const map=paint(512, 512, (c, W, H) => {
    const rand = makeRand(mossTop ? 4127 : 5209)
    c.fillStyle = '#151b26'
    c.fillRect(0, 0, W, H)

    let y = 0
    for (let r = 0; r < rowHeights.length; r++) {
      const rh = rowHeights[r]
      const widths = rowPatterns[r]
      let x = rowOffsets[r]
      // Subtle lower-course darkening (ground/water dampness)
      const depthShade = (r / (rowHeights.length - 1)) * -6
      for (let i = 0; i < widths.length; i++) {
        const sw = widths[i]
        const tone = (rand() - .5) * 22 + depthShade
        const warm = (rand() - .5) * 4
        const cr = 68 + tone + warm
        const cg = 75 + tone + warm * .4
        const cb = 88 + tone - warm * .5

        const gap = 3.2
        const sx = x + gap * .5
        const sy = y + gap * .5
        const bw = sw - gap
        const bh = rh - gap

        for (const ox of [0, -W]) {
          const dx = sx + ox
          if (dx + bw <= 0 || dx >= W) continue
          // Cut-stone faceted bevel shading (lighter upper face, carved shadow base)
          const g = c.createLinearGradient(dx, sy, dx, sy + bh)
          g.addColorStop(0, rgba(cr + 10, cg + 10, cb + 11, 1))
          g.addColorStop(.22, rgba(cr + 3, cg + 3, cb + 4, 1))
          g.addColorStop(.82, rgba(cr - 6, cg - 6, cb - 5, 1))
          g.addColorStop(1, rgba(cr - 14, cg - 14, cb - 12, 1))
          c.fillStyle = g
          c.fillRect(dx, sy, bw, bh)

          // Crisp chiseled top/left chamfer & bottom/right deep shadow edge
          c.fillStyle = 'rgba(154,170,196,0.14)'
          c.fillRect(dx, sy, bw, 2.2)
          c.fillRect(dx, sy, 1.8, bh)
          c.fillStyle = 'rgba(10,14,22,0.34)'
          c.fillRect(dx, sy + bh - 2.4, bw, 2.4)
          c.fillRect(dx + bw - 2.2, sy, 2.2, bh)

          // Subtle faceted center-face chisel sheen on selected blocks
          if ((r + i) % 3 === 0) {
            c.fillStyle = 'rgba(150,166,192,0.05)'
            c.fillRect(dx + 4, sy + 4, bw * .55, bh * .42)
          }
        }
        x = (x + sw) % W
      }
      y += rh
    }

    // Subtle vertical rainwater streaks running down the stonework
    for (let i = 0; i < 28; i++) {
      const rx = rand() * W
      const ry = rand() * H * .5
      const rw = 2 + rand() * 5
      const rh = 70 + rand() * 190
      const sg = c.createLinearGradient(rx, ry, rx, ry + rh)
      sg.addColorStop(0, 'rgba(12,17,28,0.02)')
      sg.addColorStop(.35, 'rgba(12,17,28,0.13)')
      sg.addColorStop(1, 'rgba(12,17,28,0)')
      c.fillStyle = sg
      drawWrappedRect(c, rx, ry, rw, rh, W, H)
    }

    // Retaining-wall weep holes (水抜き穴) & damp emerald moss along top 2 courses
    if (mossTop) {
      c.fillStyle = '#0d1320'
      for (const wx of [96, 256, 416]) {
        c.beginPath()
        c.arc(wx, 354, 7.5, 0, PI * 2)
        c.fill()
        // Faint water drip beneath weep hole
        const dg = c.createLinearGradient(wx, 360, wx, 456)
        dg.addColorStop(0, 'rgba(10,15,24,0.28)')
        dg.addColorStop(1, 'rgba(10,15,24,0)')
        c.fillStyle = dg
        c.fillRect(wx - 5, 360, 10, 96)
        c.fillStyle = '#0d1320'
      }

      // Delicate dark-emerald damp moss creeping across the top 2 courses (canvas y = 0..135)
      for (let i = 0; i < 22; i++) {
        const mx = rand() * W
        const my = 6 + rand() * 108
        const mr = 18 + rand() * 34
        const alpha = (1 - my / 136) * .22
        if (alpha > .02) {
          drawWrappedRadial(
            c, mx, my, mr,
            `rgba(26,56,48,${alpha.toFixed(3)})`,
            'rgba(26,56,48,0)',
            W, H
          )
        }
      }
    }

    // Subtle stone grain
    for (let i = 0; i < 800; i++) {
      c.fillStyle = rand() > .5 ? 'rgba(165,180,204,0.05)' : 'rgba(10,14,22,0.08)'
      drawWrappedRect(c, rand() * W, rand() * H, 2, 2, W, H)
    }
  }, true)
  const rows=courses(rowHeights,rowPatterns,rowOffsets)
  map.userData.masonry={rows,du:.004,dv:.006,depth:.009}
  return map
}

// 512x512 seamless rain-soaked dark Japanese cedar planks.
export function makeWetCedarDeckTexture() {
  return paint(512, 512, (c, W, H) => {
    const rand = makeRand(6197)
    c.fillStyle = '#1a100f'
    c.fillRect(0, 0, W, H)

    const planks = 12
    const ph = H / planks
    for (let i = 0; i < planks; i++) {
      const y0 = i * ph
      const tone = (rand() - .5) * 18
      const r = 79 + tone
      const g = 53 + tone * .72
      const b = 42 + tone * .55

      const grad = c.createLinearGradient(0, y0 + 1.5, 0, y0 + ph - 1.5)
      grad.addColorStop(0, rgba(r + 6, g + 4, b + 3, 1))
      grad.addColorStop(.5, rgba(r, g, b, 1))
      grad.addColorStop(1, rgba(r - 7, g - 5, b - 4, 1))
      c.fillStyle = grad
      c.fillRect(0, y0 + 1.4, W, ph - 2.6)

      // Longitudinal wood grain fibers
      for (let f = 0; f < 14; f++) {
        const fy = y0 + 3 + rand() * (ph - 6)
        c.fillStyle = f % 3 === 0 ? 'rgba(136,96,74,0.11)' : 'rgba(26,14,12,0.19)'
        c.fillRect(0, fy, W, .9 + rand() * 1.4)
      }

      // Delicate wet top bevel highlight
      c.fillStyle = 'rgba(176,150,136,0.09)'
      c.fillRect(0, y0 + 1.4, W, 1.3)

      // Staggered plank butt-end seam
      const buttX = ((i * 173 + 91) % (W - 64)) + 32
      c.fillStyle = 'rgba(20,12,11,0.72)'
      c.fillRect(buttX, y0 + 1.2, 2.2, ph - 2.4)
      c.fillStyle = 'rgba(20,12,11,0.18)'
      c.fillRect(buttX - 8, y0 + 1.4, 8, ph - 2.6)
      c.fillRect(buttX + 2.2, y0 + 1.4, 8, ph - 2.6)
    }
  }, true)
}

// 512x512 seamless deep rainy-night wet charcoal asphalt.
export function makeWetAsphaltTexture() {
  return paint(512, 512, (c, W, H) => {
    const rand = makeRand(7001)
    c.fillStyle = GROUND_PALETTE.asphalt
    c.fillRect(0, 0, W, H)

    // Soft broad tire-track shading along X (wraps cleanly)
    for (const ty of [136, 376]) {
      const tg = c.createLinearGradient(0, ty - 56, 0, ty + 56)
      tg.addColorStop(0, 'rgba(11,15,24,0)')
      tg.addColorStop(.5, 'rgba(11,15,24,0.18)')
      tg.addColorStop(1, 'rgba(11,15,24,0)')
      c.fillStyle = tg
      c.fillRect(0, ty - 56, W, 112)
    }

    // Soft broad damp tonal patches
    for (let i = 0; i < 10; i++) {
      drawWrappedRadial(
        c, rand() * W, rand() * H, 45 + rand() * 75,
        i % 2 === 0 ? 'rgba(34,44,66,0.09)' : 'rgba(10,14,22,0.13)',
        'rgba(17,23,36,0)', W, H
      )
    }

    // Fine low-contrast wet mineral aggregate speckle
    for (let i = 0; i < 1200; i++) {
      c.fillStyle = rand() > .55 ? 'rgba(110,128,158,0.05)' : 'rgba(9,12,20,0.09)'
      drawWrappedRect(c, rand() * W, rand() * H, 1.5 + rand() * 2.5, 1.2 + rand() * 1.4, W, H)
    }
  }, true)
}

// The hill street has short staggered setts and a pair of long dressed-stone
// runners. The pattern repeats over a whole block, not once per paving slab.
export function makeHillLaneTexture(length,width) {
  const rand=makeRand(5233),rows=[],stones=[]
  function course(z,depth,count,shade){
    const step=length/count,offset=step*rand()
    const joints=Array.from({length:count},(_,i)=>(i+.24*rand())*step+offset)
    rows.push({bottom:1-(z+depth)/width,top:1-z/width,joints:joints.map(x=>x/length)})
    for(let j=0;j<count;j++){
      const w=(joints[j+1]??joints[0]+length)-joints[j]
      stones.push({start:joints[j],w,z,depth,tone:shade+(rand()-.5)*12,warmth:rand()*7-3})
    }
  }
  for(const y of [0,width-.14])course(y,.14,22,50)
  const depth=(width-.28)/13
  for(let i=0;i<13;i++){
    const runner=i===3||i===9
    course(.14+i*depth,depth,runner?16:i%2?32:28,runner?49:36+(i%3)*2)
  }
  const map=paint(1536,round(1536*width/length),(c,W,H)=>{
    c.scale(W/length,H/width)
    c.fillStyle='#161b23'
    c.fillRect(0,0,length,width)
    for(const {start,w,z,depth,tone,warmth} of stones){
      for(const x of [start,start-length]){
        if(x+w<0||x>length)continue
        c.fillStyle=rgba(tone+warmth,tone+4,tone+10-warmth)
        c.fillRect(x+.006,z+.008,w-.012,depth-.016)
        c.fillStyle='#c7c4ab22'
        c.fillRect(x+.01,z+.01,w-.022,.009)
        c.fillStyle='#0b101b77'
        c.fillRect(x+.01,z+depth-.022,w-.022,.012)
      }
    }
    for(let j=0;j<4200;j++){
      c.fillStyle=j%3?'#12142244':'#bca68627'
      c.fillRect(rand()*length,rand()*width,.012+rand()*.022,.014)
    }
  })
  map.userData.masonry={rows,du:.014/length,dv:.016/width,depth:.007}
  return map
}

// Paint onto the asphalt itself so the markings receive the same shadows,
// aggregate wear and rain as the road. All measurements below are in metres.
export function makeStreetTexture(asphalt,length,span,width,col,crossings,last) {
  return paint(1536,round(1536*span/length),(c,W,H)=>{
    const rand=makeRand(4170+col)
    c.scale(W/length,H/span)
    c.translate(0,span/2)
    for(let x=0;x<length;x+=width)for(let z=-1.5*width;z<span/2;z+=width)
      c.drawImage(asphalt.image,x,z,width,width)
    const rect=(x,z,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,z,w,h)}
    const half=col===0?3:width/2
    // Gravel and leaf fragments collect against the channel, clear of the crossings.
    const grit=makeRand(9413+col)
    for(const side of [-1,1])for(let i=0;i<115;i++){
      const x=grit()*length,world=x+(col-.5)*length
      if(crossings.some(([a,b])=>world>a-.32&&world<b+.32))continue
      const z=side*(half-.06-.28*grit()**3)
      c.save()
      c.translate(x,z)
      c.rotate(grit()*PI)
      const size=.017+.048*grit()
      c.fillStyle=i%8===0?'#ab8049b5':i%3?'#0b0e169e':'#7c736967'
      c.beginPath();c.ellipse(0,0,size,size*.42,0,0,2*PI);c.fill()
      c.restore()
    }
    // Longitudinal roller seams, aggregate patches and shallow tyre wear.
    for(const side of [-1,1]){
      for(const track of [.61,2.03]){
        const z=side*track
        const worn=c.createLinearGradient(0,z-.36,0,z+.36)
        worn.addColorStop(0,'#73819e00')
        worn.addColorStop(.5,'#73819e14')
        worn.addColorStop(1,'#73819e00')
        rect(0,z-.36,length,.72,worn)
      }
      const dirt=c.createLinearGradient(0,side*(half-.42),0,side*half)
      dirt.addColorStop(0,'#06091200')
      dirt.addColorStop(1,'#060912cb')
      rect(1.5,side*half,length-1.5,-side*.42,dirt)
    }
    for(const [x,z,w,d] of [[3.8+rand()*3,1.71,1.14,.85],[8+rand()*3,-2.85,1.6,1.39],[11+rand()*2,.17,2.12,.44]]){
      rect(x,z,w,d,'#0a0e1799')
      rect(x+.026,z+.03,w-.05,d-.06,'#29303cb3')
    }
    const origin=(col-.5)*length
    const [a,b]=crossings.find(([x])=>x>=origin&&x<origin+length)??[]
    const paint='#c8c7b9e0'
    if(a!==undefined){
      for(let i=-3;i<=3;i++)rect(a-origin,i*.77-.195,b-a,.39,'#cdcbbceb')
      for(let i=0;i<3600;i++){
        const x=a-origin+rand()*(b-a),z=(rand()-.5)*width
        rect(x,z,.008+rand()*.064,.008+rand()*.021,rand()<.11?'#23253193':'#45434549')
      }
      if(col<2)rect((col===0?a-.55:b+.42)-origin,-half+.33,.14,2*half-.66,paint)
    }
    const from=col===0?2.8:b===undefined?0:b-origin+.68
    const to=col===0?a-origin-.7:last?length-.27:length
    for(const side of [-1,1]){
      const z=side*(half-.26)-.043
      if(col>1&&a!==undefined)rect(0,z,a-origin-.68,.086,paint)
      rect(from,z,to-from,.086,paint)
    }
    for(let i=0;i<5200;i++){
      const x=rand()*length,z=(rand()-.5)*width
      rect(x,z,.006+rand()*.04,.007+rand()*.021,rand()>.52?'#979fad22':'#0c10175c')
    }
    // Cast-iron water cover with the town's crescent and concentric grip lugs.
    c.save()
    c.translate([5.9,10.5,8.1,5.84,11,6.7][col],col%2?1.37:-1.16)
    function disc(r,fill,x=0,z=0){
      c.beginPath()
      c.arc(x,z,r,0,PI*2)
      c.fillStyle=fill
      c.fill()
    }
    disc(.371,'#16191f')
    disc(.352,'#656769')
    disc(.331,'#171e25')
    disc(.303,'#414852')
    disc(.29,'#1f262d')
    for(let j=0;j<24;j++){
      c.rotate(PI/12)
      for(const r of [.148,.237])rect(-.011,r-.028,.022,.056,'#626974')
    }
    disc(.108,'#57606a')
    disc(.095,'#20252c')
    disc(.068,'#858578')
    disc(.06,'#20252c',.026,-.019)
    c.restore()
  },false)
}

// 512x512 seamless clean large-format Japanese concrete sidewalk slabs.
export function makeConcreteSidewalkTexture() {
  const grid=4
  const map=paint(512, 512, (c, W, H) => {
    const rand = makeRand(8111)
    c.fillStyle = '#1b2232'
    c.fillRect(0, 0, W, H)

    const step = W / grid
    for (let gy = 0; gy < grid; gy++) {
      for (let gx = 0; gx < grid; gx++) {
        const delta = (rand() - .5) * 14
        const r = 56 + delta
        const g = 65 + delta
        const b = 83 + delta
        const x = gx * step + 1.3
        const y = gy * step + 1.3
        const s = step - 2.6

        const grad = c.createLinearGradient(x, y, x, y + s)
        grad.addColorStop(0, rgba(r + 3, g + 3, b + 4, 1))
        grad.addColorStop(1, rgba(r - 4, g - 4, b - 3, 1))
        c.fillStyle = grad
        c.fillRect(x, y, s, s)

        // Delicate recessed joint bevel highlight & shadow
        c.fillStyle = 'rgba(176,194,220,0.10)'
        c.fillRect(x, y, s, 1.4)
        c.fillRect(x, y, 1.3, s)
        c.fillStyle = 'rgba(12,16,26,0.20)'
        c.fillRect(x, y + s - 1.4, s, 1.4)
      }
    }

    // Subtle rain weathering clouds & fine mineral speckle
    for (let i = 0; i < 10; i++) {
      drawWrappedRadial(
        c, rand() * W, rand() * H, 40 + rand() * 60,
        'rgba(18,24,38,0.10)', 'rgba(18,24,38,0)', W, H
      )
    }
    for (let i = 0; i < 700; i++) {
      c.fillStyle = rand() > .5 ? 'rgba(176,192,216,0.045)' : 'rgba(14,18,28,0.075)'
      drawWrappedRect(c, rand() * W, rand() * H, 2, 2, W, H)
    }
  }, true)
  const rows=Array.from({length:grid},(_,i)=>({bottom:i/grid,top:(i+1)/grid,joints:Array.from({length:grid},(_,j)=>j/grid)}))
  map.userData.masonry={rows,du:.0035,dv:.0035,depth:.006}
  return map
}

// Broom-finished concrete with darker wheel paths and repaired expansion joints.
export function makeSlopeORingTexture(widthM = 4.46, lengthM = 16.54) {
  return paint(512, 2048, (c, W, H) => {
    const rand = makeRand(9029)

    const slabs = round(lengthM / 2.75)
    for (let i = 0; i < slabs; i++) {
      const t = rand() * 13
      c.fillStyle = rgba(42+t, 51+t, 65+t)
      c.fillRect(0, i*H/slabs, W, H/slabs + 1)
    }
    for (const side of [-1,1]) {
      const x = W * (.5 + side * .79 / widthM)
      const band = c.createLinearGradient(x-50,0,x+50,0)
      band.addColorStop(0,'#11172500')
      band.addColorStop(.5,'#10182a59')
      band.addColorStop(1,'#11172500')
      c.fillStyle = band
      c.fillRect(x-50,0,100,H)
    }
    for (let y = 0; y < H; y += 5 + rand() * 4) {
      c.fillStyle = '#1017204d'
      c.fillRect(27, y, W - 54, 1.4)
      c.fillStyle = '#c1cada2b'
      c.fillRect(27, y + 1.5, W - 54, .8)
    }

    // Recessed anti-slip circles in the two wheel tracks. Keep a bare joint
    // between casts and wear down the concrete nearest each tyre.
    const pitch = W / widthM * .25
    for(let row=0;row<slabs;row++){
      const y0=H*row/slabs
      for(let j=0;j<11;j++){
        const y=y0+(j+.5)*H/(slabs*11)
        for(const side of [-1,1])for(let k=0;k<5;k++){
          const x=W*(.5+side*.83/widthM)+pitch*(k-2+(j%2 ? .25 : -.25))
          const r=pitch*(.321+.023*rand())
          c.lineWidth=2.1
          c.strokeStyle='#b7c6d142'
          c.beginPath();c.arc(x,y+1.4,r,0,2*PI);c.stroke()
          c.lineWidth=1.7
          c.strokeStyle=k===2?'#0f14238c':'#0f1423ae'
          c.beginPath();c.arc(x,y,r,0,2*PI);c.stroke()
        }
      }
    }

    for (let s = 1; s < slabs; s++) {
      const jy = round((H / slabs) * s)
      c.fillStyle = 'rgba(16,21,32,0.68)'
      c.fillRect(24, jy, W - 48, 3.5)
      c.fillStyle = 'rgba(132,150,180,0.14)'
      c.fillRect(24, jy + 3.5, W - 48, 1.5)
    }

    // Dark recessed curb gutter strips along both edges
    c.fillStyle = '#19202f'
    c.fillRect(0, 0, 22, H)
    c.fillRect(W - 22, 0, 22, H)
    c.fillStyle = 'rgba(128,148,182,0.12)'
    c.fillRect(21, 0, 2, H)
    c.fillRect(W - 23, 0, 2, H)

    // Crisp slightly-weathered white side curb stripes
    c.fillStyle = '#bac7d8'
    c.fillRect(26, 0, 11, H)
    c.fillRect(W - 37, 0, 11, H)

    for (let y = 0; y < H; y += 66) {
      for (const x of [0,W-22]) {
        c.fillStyle = '#59647a'
        c.fillRect(x+1,y+1,20,63)
        c.fillStyle = '#141a27'
        c.fillRect(x+7,y+5,8,4)
        c.fillRect(x+7,y+56,8,4)
        c.fillStyle = '#323a49a0'
        c.fillRect((x===0?26:W-37)+5*rand(),y+rand()*58,6,2)
      }
    }
    for (let i = 0; i < 26000; i++) {
      c.fillStyle = rand() > .68 ? '#bec8d322' : '#10152344'
      c.fillRect(rand() * W, rand() * H, 1+rand()*2, 1+rand()*1.5)
    }
  }, false)
}

// 256x256 seamless Japanese yellow tactile paving tiles (点字ブロック)
// with subtle raised-dot braille pattern for Scramble intersection curb corners.
export function makeTactilePavingTexture() {
  return paint(256, 256, (c, W, H) => {
    c.fillStyle = '#8b611e'
    c.fillRect(0, 0, W, H)

    const tiles = 2
    const step = W / tiles
    for (let ty = 0; ty < tiles; ty++) {
      for (let tx = 0; tx < tiles; tx++) {
        const x0 = tx * step + 2
        const y0 = ty * step + 2
        const s = step - 4
        c.fillStyle = GROUND_PALETTE.tactileYellow
        c.fillRect(x0, y0, s, s)

        // Subtle tile top highlight
        c.fillStyle = 'rgba(255,226,154,0.28)'
        c.fillRect(x0, y0, s, 2)

        // 5x5 embossed circular warning studs per tile
        const studs = 5
        const pad = s / (studs + .6)
        for (let sy = 0; sy < studs; sy++) {
          for (let sx = 0; sx < studs; sx++) {
            const cx = x0 + pad * (sx + .8)
            const cy = y0 + pad * (sy + .8)
            c.fillStyle = 'rgba(120,78,20,0.45)'
            c.beginPath()
            c.arc(cx + 1.2, cy + 1.6, 5.2, 0, PI * 2)
            c.fill()
            c.fillStyle = '#f2bf5a'
            c.beginPath()
            c.arc(cx, cy, 4.9, 0, PI * 2)
            c.fill()
            c.fillStyle = 'rgba(255,238,184,0.45)'
            c.beginPath()
            c.arc(cx - 1.2, cy - 1.2, 2.1, 0, PI * 2)
            c.fill()
          }
        }
      }
    }
  }, true)
}
