import {MathUtils} from 'three'
import {createMeshBuilder} from '../render/mesh-builder.js'
import {finishes} from '../render/surface.js'
import {buildOrganicTree} from './craft.js'
import {addCascadingIvy,HILL_Y} from './terrain.js'
import {RAIL_X,tracksideShrubs} from './train.js'
import {SIDE} from './layout.js'
import {CORE_MIN_X, PLAN_MAX_X, PLAN_MIN_Z} from './town-plan.js'

const {sin, cos, abs, PI} = Math
const {smoothstep, lerp} = MathUtils
const TUNNEL_Z = -48
const foot = (PLAN_MIN_Z - .5) * SIDE
const west = (CORE_MIN_X - .5) * SIDE
const east = (PLAN_MAX_X + .5) * SIDE
const farEdge = -108
const masonry = [0x63615e, 0x69716e, 0x565960, 0x6c6660]
const green = [0x426d56, 0x526d49, 0x355f54, 0x617946, 0x3c6a4a]

// The crown continues under the hillside. At the street edge the shoulders
// sit on the existing rail cut, leaving the hill-n0 lot entirely untouched.
function crest(x) {
  return HILL_Y + 4.43 * (1 - smoothstep(abs(x - RAIL_X), 3.48, 6.8))
}

function portal(b) {
  const r = 2.3, spring = 4.35
  const depth = 29
  const stone = {color: 0x414853, surface: finishes.stone}
  const lining = {color: 0x0b0f19, surface: finishes.paint}
  const arch = (p, a, radius) => {
    p.x = -cos(a) * radius
    p.y = spring + sin(a) * radius
  }
  b.withFrame({x: RAIL_X, z: TUNNEL_Z, cellKey: 'c2:portal'}, () => {
    // The contact and suspension wires run through the open centre of the vault.
    b.grid(32, 2, {...lining, flip: true}, (u, v, p) => {
      arch(p, u * PI, r)
      p.z = -v * depth
      p.ao = 1 - .74 * v
    })
    // A dark backing beyond a full train length hides the far scenery through the bore.
    b.grid(1, 1, {color: 0x03050b, surface: finishes.paint}, (u,v,p) => {
      p.x = (u * 2 - 1) * r
      p.y = lerp(-.21, spring + r, v)
      p.z = -depth
    })
    b.bevelBox(0, -.23, 3 - depth / 2, 5.25, .28, depth + 6, lining)
    b.grid(32, 1, stone, (u, v, p) => {
      arch(p, u * PI, r)
      p.y = lerp(p.y, 8.63, v)
    })
    for (const side of [-1, 1]) {
      const edge = side < 0 ? RAIL_X - west : -8 - RAIL_X
      b.grid(24, 1, {...stone, flip: side < 0}, (u, v, p) => {
        p.x = side * lerp(r, edge, u)
        p.y = v * crest(RAIL_X + p.x)
      })
      b.bevelBox(side * (r + .22), spring / 2, -depth / 2, .44, spring + .03, depth, {...lining, bevel: .005})
      for (let i = 0; i < 9; i++) {
        b.bevelBox(side * (r + .31), (i + .5) * spring / 9, .06, .62, spring / 9 - .008, .35,
          {color: masonry[i % 4], bevel: .022})
      }
      b.bevelBox(side * 3.37, 4.1, .098, .37, 8.2, .52, stone)
      for (let i = 0; i < 6; i++) {
        b.bevelBox(side * 3.77, 4.57 + .52 * i, .04, 1.52 - .17 * i, .49, .21,
          {color: i % 2 ? 0x424b51 : 0x464f51, bevel: .015})
      }
      b.bevelBox(side * 2.62, spring, .11, .85, .17, .43, stone)
      // Drain channels and conduits follow the bore, tucked outside the rolling stock.
      b.bevelBox(side*1.853,-.008,-.42,.357,.145,11.47,{...stone,bevel:.017})
      b.bevelBox(side*1.854,.064,-.42,.125,.014,11.38,{...lining,bevel:.004})
      b.tube([[side*2.231,1.183,-8],[side*2.231,1.183,.298],[side*2.298,.43,.298],
        [side*2.298,.052,.298]],.038,6,{surface:finishes.iron,color:0x475865})
      for (const z of [-1.5, -4.8]) {
        b.bevelBox(side * 2.25, 3.1, z, .11, .14, .89, {color: 0xffd692, surface: finishes.strip})
      }
    }
    // Individual voussoirs with recessed mortar joints and a raised keystone.
    for (let j = 0; j < 17; j++) {
      const relief = j === 8 ? .34 : .23
      const block = {color: masonry[(j * 3) % 4]}
      const angle = u => PI * (j + .02 + u * .96) / 17
      b.grid(3, 1, block, (u, v, p) => {
        arch(p, angle(u), r + v * (j === 8 ? .81 : .61))
        p.z = relief
      })
      b.grid(3, 1, {...stone, flip: true}, (u, v, p) => {
        arch(p, angle(u), r)
        p.z = (1 - v) * relief
      })
    }
    b.bevelBox(0, 8.21, .13, 7.32, .27, .65, {color: 0x727469})
    b.bevelBox(0, 7.72, .08, 1.53, .5, .18, {color: 0x272f38})
    for (let i = -1; i <= 1; i++) {
      b.bevelBox(i * .38, 7.72, .18, .13, .13, .035, {color: 0xb58a45, rz: PI / 4})
    }
    b.grid(50, 6, {surface: finishes.leaf, color: 0x415b41}, (u, v, p) => {
      p.x = west + 16 * u - RAIL_X
      p.y = crest(p.x + RAIL_X) + sin(v * PI) * (1.1 + .4 * cos(p.x))
      p.z = -8 * v
    })
    for (const x of [west - RAIL_X, -8 - RAIL_X]) {
      b.grid(6, 1, {...stone, flip: x > 0}, (u, v, p) => {
        p.x = x
        p.y = lerp(3.8, crest(x + RAIL_X) + sin(u * PI) * (1.1 + .4 * cos(x)), v)
        p.z = -8 * u
      })
    }
  })
}

function roadZ(x) {
  return -71 - 4.7 * sin(.104 * x) - 1.4 * cos(.21 * x)
}

function roadY(x) {
  return 10.4 + 1.75 * cos(.11 * x) + .059 * (x + 6)
}

function hill(x, z) {
  const lane = roadZ(x)
  const base = lerp(crest(x), roadY(x), smoothstep(-z, -foot, -lane - 2))
  const ridge = smoothstep(lane - z, 6, 23) * (11 + 4 * sin(x * .14) + 2 * cos(z * .21 + x * .06))
  // Bury the irregular margins beneath the horizon apron at y=4.15. Keep the
  // portal crown unchanged at the south seam and clear of the catenary.
  const shore = smoothstep(x - west, 0, 5.2 + .9 * sin(z * .36))
  const inland = smoothstep(east - x, 0, 15 + 2 * cos(z * .29))
  const far = smoothstep(z - farEdge, 0, 17 + 3 * sin(x * .21))
  const blend = lerp(1, shore, smoothstep(foot - z, 0, 4)) * inland * far
  return lerp(HILL_Y - .46, base + ridge, blend)
}

function cottage(b, x, yaw) {
  const z = roadZ(x) - 7
  const wall = {color: x % 2 ? 0x9d927e : 0xad9b8e, surface: finishes.paint}
  const roof = {color: yaw > .24 ? 0x5b4849 : 0x3c464f, surface: finishes.iron}
  const wood = {color: 0x70422f, surface: finishes.wood}
  b.withFrame({x, y: hill(x,z), z, ry: yaw, sx: 1 + yaw * .5, sy: x % 2 ? 1.18 : 1}, () => {
    b.bevelBox(0, -1.85, 0, 6.1, 4.7, 5.3, {color: 0x606569})
    b.bevelBox(0, 1.94, 0, 5.4, 3, 4.7, wall)
    for (const side of [-1, 1]) {
      b.bevelBox(0, 3.94, side * 1.42, 6.4, .2, 3.18, {...roof, rx: side * .4})
      b.grid(2, 1, {...wall, flip: side > 0}, (u, v, p) => {
        p.x = side * 2.7; p.z = (u - .5) * 4.7
        p.y = 3.39 + v * 1.1 * (1 - abs(2 * u - 1))
      })
      b.bevelBox(side * 1.65, 1.89, 2.39, 1.68, 1.4, .13, wood)
      for (const sash of [-.38, .38]) {
        b.bevelBox(side * 1.65 + sash, 1.9, 2.47, .69, 1.22, .04,
          {color: 0xf2b477, surface: finishes.strip})
      }
    }
    b.bevelBox(0, 4.62, 0, 6.5, .24, .24, roof)
    b.bevelBox(0, 1.64, 2.41, 1.13, 2.3, .17, wood)
    b.bevelBox(0, .27, 2.85, 2, .46, .95, wood)
  })
}

export function createHeadland({objects, home}) {
  const b = createMeshBuilder(objects, home?.environment, {
    cellSize: 48, farDist: 37, seed: 382, clock: home?.clock, wind: home?.wind
  })
  portal(b)
  for(const [i,x] of [-22.91,-21.45,-13.41,-11.65].entries()){
    const y=i<2 ? 3.8 : HILL_Y
    tracksideShrubs(b,x,y,-46.815,.705+i*.094,540+i)
    if(i===1||i===2)addCascadingIvy(b,x,crest(x)-.157,TUNNEL_Z+.123,.95,1.73+.48*sin(i*2.23),712+i*4)
  }
  const width = east - west
  const forest = {color: 0x486149, surface: finishes.leaf, cellKey: 'c2:foothills'}
  // The road and both verges use the same cross sections to avoid terrain clipping.
  for (const [south, north, steps, surface] of [
    [() => foot, x => roadZ(x) + 2, 10, forest],
    [x => roadZ(x) + 2, x => roadZ(x) - 2, 1, {color: 0x333b4a, cellKey: forest.cellKey}],
    [x => roadZ(x) - 2, () => farEdge, 22, forest]
  ]) {
    b.grid(width, steps, surface, (u, v, p) => {
      p.x = west + u * width
      p.z = lerp(south(p.x), north(p.x), v)
      p.y = hill(p.x, p.z)
      if (p.x < west + 8 || p.x > east - 13) p.color = forest.color
      p.ao = .88 + .1 * sin(p.x * .41 + p.z * .52)
    })
    // Reuse the terrain's exact samples for the sea-facing return. A regular
    // grid here leaves cracks where the road and verges have different pitch.
    b.grid(steps, 1, {color: 0x525c61, cellKey: forest.cellKey}, (u, v, p) => {
      p.x = west
      p.z = lerp(south(west), north(west), u)
      p.y = lerp(hill(west, p.z), -4, v)
    })
  }
  // Hide the joint to the differently tessellated tunnel roof and the low eastern skirt.
  b.grid(width, 1, forest, (u, v, p) => {
    p.x = west + u * width
    p.y = hill(p.x, foot) - (1 - v) * .34
    p.z = foot
  })
  for (const [x, yaw] of [[-3,.35],[8,.17],[25,-.32],[39,-.23],[52,.22],[68,.42]])cottage(b,x,yaw)
  for (let x = west + 9; x < east - 14; x += 4) {
    const end = x + 1.8
    b.tube([[x,hill(x,roadZ(x))+.045,roadZ(x)],[end,hill(end,roadZ(end))+.045,roadZ(end)]],
      .062, 4, {color:0xd6b47e, surface:finishes.paint})
  }
  let seed = 913
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const tree = (x,y,z,h) => woodlandTree(b,x,y,z,h,random(),random())
  for(let i = 0; i < 342; i++){
    const x = west + 5.6 + random() * (width - 11.2)
    const z = -62 - random() * 35
    if (z > roadZ(x) - 12 && z < roadZ(x) + 3.2) continue
    tree(x, hill(x,z) - .35, z, 4 + random() * 5)
  }
  for (const x of [west + 6.4, east - 11]) {
    for (let dz = -8; dz <= 8; dz += 2) {
      const z = roadZ(x) + dz
      tree(x, hill(x,z), z, 4 + random() * 2)
    }
  }
  for(const x of [-21,-19,-15,-12]){
    const y = crest(x)
    buildOrganicTree(b,x,y-.1,-53.7,{height:4+random()*3,seed:900+x,compact:true})
  }
  b.finish()
}

export function woodlandTree(b,x,y,z,height,shape,tint) {
  const color = green[Math.floor(tint * green.length)]
  b.withFrame({x,y,z}, () => {
    b.lathe([[.19,-.7],[.11,height*.73]], 5, {color: 0x543d30, surface: finishes.bark})
    if (shape > .47) {
      const profile = [[.23,.26,.53],[.13,.5],[.2,.43,.53],[.09,.69],[.14,.62,.6],[0,1]]
      b.lathe(profile.map(([r,h,ao])=>[r*height,h*height,ao]), 7, {color, surface: finishes.leaf})
    } else {
      const r = height * .32
      for (let k=0;k<3;k++) {
        const a = k*2.4 + x, d = k===0?0:r*.75
        b.withFrame({x:d*cos(a), y:height*(.76-k*.101),z:d*sin(a)}, () => b.displacedDome(r,r*.83,r,6,3,{
          color, surface: finishes.leaf, wobble: .33, aoBottom: .35
        }))
      }
    }
  })
}
