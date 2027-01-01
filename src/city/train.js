import {createBatches,palette} from '../render/instances.js'
import {createMeshBuilder} from '../render/mesh-builder.js'
import {buildHydrangeaBush,buildOrganicTree} from './craft.js'
import {addContact} from '../render/moving.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {finishes,surfaceMaterial} from '../render/surface.js'
import {addCascadingIvy,hillWallV,HILL_Y,MAIN_Y,RIVER_Y} from './terrain.js'
import {canalWallV} from './canal.js'
import {createWetMaterial} from './wet-shader.js'
import {GROUND_PALETTE, WALL_SCALE, tilePlane, makeAshlarFlagstoneTexture, makeWeatheredStoneWallTexture} from './ground-textures.js'
import {R} from '../runtime/physics/index.js'
import {CAR_CENTRES,DOOR_OFFSET,createSeasideStation,SEASIDE_PLATFORM} from './seaside-station.js'
import {stationAccess,accessHeight,addStationColliders} from './station-access.js'
import {RADIUS} from './shop.js'

const {PI, abs, cos, hypot, max, min, sin} = Math

export const RAIL_X = -17.2
export const TRAIN_CYCLE = 35.0
const stopZ = (SEASIDE_PLATFORM.minZ + SEASIDE_PLATFORM.maxZ) / 2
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
const smokedGlass = 0x50636a
const frontPosts = [14,17.8,21.6]
const postX = -11.65, postHalf = .119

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
  stone:[stoneDark,stoneMid,stoneLight],iron:[ink,railSteel,mastGrey,trussGreen,trussDark],
  wood:[cedar,cedarDark,sleeperWood],bulb:[warmBulb,windowAmber],glass:[smokedGlass]
})

function shapes(parent,environment,casts=true) {
  const {add,finish}=createBatches(parent,environment,{tags,casts})
  const addBox = add(new T.BoxGeometry())
  const addCyl = add(new T.CylinderGeometry(1, 1, 1, 10))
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
    // The station approach keeps the full width at the main street seam.
    // Pull in the road markings before the gate, leaving two pedestrian margins.
    for(const edge of [0,512]){
      const dy=edge===0 ? 1 : -1
      c.fillStyle='#46495481'
      c.beginPath()
      c.moveTo(316,edge)
      c.lineTo(316,edge+73*dy)
      c.lineTo(512,edge)
      c.fill()
      c.strokeStyle='#d2c7ad9c'
      c.lineWidth=4
      c.beginPath()
      c.moveTo(330,edge+69*dy)
      c.lineTo(512,edge+3*dy)
      c.stroke()
      c.fillStyle='#10131b'
      c.fillRect(315,edge+5*dy,197,7*dy)
      for(let x=315;x<512;x+=17){
        c.fillStyle='#435069'
        c.fillRect(x,edge+13*dy,16,12*dy)
      }
    }
    c.strokeStyle = '#bea05d'
    c.lineWidth = 6
    c.setLineDash([28, 22])
    c.beginPath()
    c.moveTo(403, 256)
    c.lineTo(506, 256)
    c.stroke()
    c.setLineDash([])
    // White crossing stop lines on east (-13.9) and west (-20.4) approaches
    c.fillStyle = '#ccd6e4'
    c.fillRect(326, 65, 9, 382)
    c.fillRect(114, 65, 9, 382)
    // An inset crossing leads south to the entrance, never across the rails.
    c.fillStyle='#adb3b1b3'
    for(let y=63;y<435;y+=42)c.fillRect(349,y,42,21)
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
    c.fillStyle = '#11192853'
    for(let i=0;i<1950;i++)c.fillRect(316+(i*67)%196,(i*197)%512,1+(i%2),2)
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

function buildTrainModel(home) {
  const trainGroup = new T.Group()
  trainGroup.name = 'enoden-train'
  const tObj = shapes(trainGroup,home?.environment,false)
  const destMap = makeDestinationTexture()
  const destMat = new T.MeshBasicMaterial({map: destMap})

  // The same centres and door offset place the queue markings on the platform.
  const carLen = 11.6
  const carW = 2.42

  for (const [carIdx, cz] of CAR_CENTRES.entries()) {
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
    for (const side of [-1,1]) {
      tObj.cyl(side*1.065,3.131,cz,.134,carLen-.18,roofGrey,PI/2)
      tObj.box(side*1.19,2.945,cz,.097,.067,carLen,ink)
      tObj.box(side*1.156,.686,cz,.123,.083,carLen-.047,ink)
      for(const dz of [-3.6,3.6])tObj.box(side*.979,.415,cz+dz,.14,.117,2.04,railSteel)
    }
    for (const az of [cz - 2.6, cz + 2.6]) {
      tObj.box(0, 3.38, az, 1.28, .24, 1.75, mastGrey)
      tObj.box(0, 3.51, az, 1.05, .05, 1.45, dark)
    }

    // Recessed sliding pairs, door sills and split passenger sashes.
    for (const side of [-1,1]) {
      for (const d of [-1,1]) {
        const z=cz+d*DOOR_OFFSET
        tObj.box(side*1.227,1.817,z,.035,2.153,1.473,ink)
        tObj.box(side*1.25,1.279,z,.028,.97,1.366,enodenGreen)
        tObj.box(side*1.25,2.292,z,.028,1.075,1.366,enodenCream)
        tObj.box(side*1.271,2.271,z,.022,.914,1.189,dark)
        tObj.box(side*1.285,2.277,z,.014,.832,1.102,windowAmber)
        tObj.box(side*1.296,1.794,z,.027,2.095,.087,ink)
        tObj.box(side*1.263,.714,z,.198,.066,1.468,railSteel)
        tObj.box(side*1.264,.678,z,.19,.034,1.459,enodenGold)
      }
      for (const dz of [-4.11,0,4.11]) {
        const z=cz+dz
        tObj.box(side*1.222,2.293,z,.057,.942,1.851,dark)
        tObj.box(side*1.253,2.293,z,.018,.842,1.746,windowAmber)
        tObj.box(side*1.269,2.551,z,.032,.041,1.772,ink)
        tObj.box(side*1.27,2.293,z,.031,.898,.053,ink)
        tObj.box(side*1.269,1.832,z,.067,.039,1.86,railSteel)
      }
    }

    // Soft warm exterior glow halos casting reflections onto wet asphalt & Tsukimi Canal
    trainGroup.add(makeGlowSprite(home, 0xffc66e, 1.55, 2.15, cz, 5.2, .42))
    trainGroup.add(makeGlowSprite(home, 0xffc66e, -1.55, 2.15, cz, 5.2, .36))

    // Diamond pantograph on leading car roof touching the 4.95m catenary contact wire
    if (carIdx === 0) {
      const pz = cz - 1.2
      tObj.box(0, 3.34, pz, 1.1, .12, 1.1, dark)
      for(const s of [-1,1]){
        tObj.box(0,3.775,pz+s*.325,.06,1.019,.06,railSteel,s*.69)
        tObj.box(0,4.545,pz+s*.325,.055,1.019,.055,railSteel,-s*.69)
      }
      tObj.box(0,4.917,pz,1.28,.06,.18,mastGrey)
    }
  }

  // Articulated dark accordion gangway coupling the 2 cars at z = 0
  tObj.box(0, 1.85, 0, carW - .44, 2.25, .68, dark)
  tObj.box(0, 1.85, 0, carW - .38, 2.18, .22, ink)

  // Cab windows & backlit destination rollsigns on both noses (z = -11.9 and z = +11.9)
  const noseLights = {north: [], south: []}
  for (const [dirName, nz, rotY] of [['north', -11.92, PI], ['south', 11.92, 0]]) {
    const sign = nz < 0 ? -1 : 1
    // Cab windshields, waist grab rail, windscreen wipers and lamp bezels.
    tObj.box(0,1.848,nz,.716,2.177,.06,ink)
    tObj.box(0,1.269,nz+sign*.034,.641,.894,.022,enodenGreen)
    tObj.box(0,2.253,nz+sign*.038,.557,.816,.029,windowAmber)
    tObj.box(0,1.028,nz+sign*.07,.419,.042,.073,enodenGold)
    tObj.box(0,.663,nz,2.326,.135,.135,dark)
    tObj.box(0,.45,nz,1.717,.32,.109,roofGrey)
    tObj.box(0,.443,nz+sign*.067,.406,.294,.099,dark)
    tObj.box(0,.479,nz+sign*.162,.218,.132,.273,ink)
    for (const s of [-1,1]) {
      const wx=s*.761
      tObj.box(wx,2.284,nz,.737,.865,.054,dark)
      tObj.box(wx,2.284,nz+sign*.027,.646,.771,.028,smokedGlass)
      tObj.box(wx,2.582,nz+sign*.04,.644,.109,.011,windowAmber)
      tObj.box(wx,2.129,nz+sign*.069,.023,.52,.023,dark,0,0,s*.71)
      tObj.box(wx,1.829,nz+sign*.067,.732,.036,.077,railSteel)
      tObj.cyl(wx,1.32,nz,.191,.114,dark,PI/2)
      tObj.cyl(wx,1.32,nz+sign*.055,.157,.027,enodenGold,PI/2)
      tObj.box(s*.893,.454,nz-sign*.083,.298,.316,.109,roofGrey,0,s*sign*.729)
      for(const h of [.373,.459,.545])tObj.box(s*.521,h,nz+sign*.057,.433,.039,.029,dark)
    }
    // Backlit destination rollsign above cab windows
    const destMesh = new T.Mesh(new T.PlaneGeometry(1.15, .28), destMat)
    destMesh.position.set(0, 2.84, nz + sign * .065)
    destMesh.rotation.y = rotY
    trainGroup.add(destMesh)

    // Dual front/rear lamp lenses + additive glow sprites (swapped dynamically by travel direction)
    for (const lx of [-.76, .76]) {
      const mat = new T.MeshBasicMaterial({color: 0xfff2c6})
      const lens = new T.Mesh(new T.CircleGeometry(.14, 12), mat)
      lens.position.set(lx, 1.32, nz + sign * .071)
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
  if(home?.environment){
    for(const part of trainGroup.children)if(part.isInstancedMesh)part.material.name='town-moving'
    addContact(trainGroup,home.environment,3.05,25.2,.078)
  }

  return {trainGroup, setDirection}
}

// Across the railway a handful of lobes preserves the shrub silhouette at low cost.
export function tracksideShrubs(b,x,y,z,r,seed){
  b.withFrame({x,y,z,anchorCell:true},()=>{
    for(const [i,color] of [0x385537,0x527142,0x466836,0x627e42].entries()){
      const phase=seed+i*2.4,h=r*(.53+.2*sin(phase))
      b.withFrame({x:r*.55*cos(phase),y:-.035,z:r*.338*sin(phase)},()=>
        b.displacedDome(.731*r,h,.56*r,7,3,{surface:finishes.leaf,color,phase,wobble:.37,aoBottom:.35}))
    }
  })
}

// The rail cut and abutments share one weathered masonry pass. Keep the
// abutment returns aligned with the two canal walls, outside the track bed.
function railMasonry(objects,home){
  const faces=[]
  function wall(x,z,bottom,top,w,yaw,centerU=x,dir=1){
    const face=new T.PlaneGeometry(w,top-bottom)
    const {position,uv}=face.attributes
    const course=bottom<=RIVER_Y ? canalWallV : hillWallV
    for(let i=0;i<uv.count;i++){
      uv.setXY(i,(centerU+dir*position.getX(i))/WALL_SCALE,course((top+bottom)/2+position.getY(i)))
    }
    faces.push(face.rotateY(yaw).translate(x,(top+bottom)/2,z))
  }
  wall(-14.814,-27.985,-.08,HILL_Y-.13,40,-PI/2,-14.814-20)
  wall(-11.407,-7.985,-.08,HILL_Y-.13,6.814,0)
  wall(-21.9,-45.983,-.08,3.785,4.2,0)
  for(const s of [-1,1]){
    const z=s<0 ? 24.35 : 33.85
    wall(RAIL_X,z-s*.59,BED_Y,-.142,4.33,s<0 ? 0 : PI,RAIL_X,-s)
    for(const edge of [-1,1]){
      const x=RAIL_X+edge*2.165
      wall(x,z,BED_Y,-.142,1.18,edge*PI/2,x+edge*.59,-s)
    }
    wall(RAIL_X+s*1.816,45.2,RIVER_Y,0,21.6,s*PI/2)
  }
  const map=makeWeatheredStoneWallTexture({mossTop:true})
  const material=home?.environment ? surfaceMaterial(home.environment,{wallMap:map}) : new T.MeshBasicMaterial({map})
  objects.add(new T.Mesh(mergeGeometries(faces),material))
}

export function createTrain({ground, objects, home}) {
  const obj = shapes(objects,home?.environment)
  const plants = createMeshBuilder(objects, home?.environment, {
    cellSize: 48, clock: home?.clock, wind: home?.wind, seed: 103
  })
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
  const plazaMesh = new T.Mesh(plazaGeo, createWetMaterial(home, plazaTex, true))
  plazaMesh.position.set((PLAZA_MIN_X + PLAZA_MAX_X) / 2, MAIN_Y + .006, (12.36 + PLAZA_MAX_Z) / 2)
  tilePlane(plazaGeo,plazaMesh.position.x,plazaMesh.position.z,4.8)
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
  buildHydrangeaBush(plants, -12.6, 0, 2.3, {radius: .72, seed: 101})
  buildHydrangeaBush(plants, -9.6, 0, 2.1, {radius: .68, seed: 102})
  buildOrganicTree(plants, -11.4, 0, -2.4, {height: 4.1, seed: 103, planted:true})
  obj.box(-14.057,.028,-1.601,.214,.056,9.994,ink)
  for(let i=0;i<23;i++)obj.box(-14.057,.061,-6.36+i*.427,.193,.017,.383,stoneMid)

  // =========================================================================
  // 2. Continuous Single-Track Enoden Ballasted Railway (X = -17.2, Z in [-130, +130])
  // =========================================================================
  // Gravel ballast bed (skipping open canal water span Z in [24.4, 33.8])
  obj.spanZBox(RAIL_X, -.08, -130, 24.4, 3.1, .22, ballastDark)
  obj.spanZBox(RAIL_X, -.23, -42, 24.4, 5.25, .28, ballastDark)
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
  for(let i=1;i<8;i++)obj.box(RAIL_X,.07,3.95+i*1.012,2.51,.009,.029,dark)
  for(const side of [-1,1]){
    obj.box(RAIL_X+side*.676,.073,8,.143,.027,8.1,ink)
    obj.box(RAIL_X+side*1.24,.068,8,.058,.013,8.1,railSteel)
  }
  // Twin narrow-gauge dark-steel rails (1067mm Cape Gauge)
  for (const rx of [RAIL_X - .56, RAIL_X + .56]) {
    obj.spanZBox(rx, .11, -130, 130, .085, .11, railSteel)
  }
  // Overhead catenary support masts & twin overhead wires
  for (let mz = -40; mz <= 112; mz += 18) {
    if (mz > 22 && mz < 36) continue // keep bridge clear of side mast
    const side = mz < 0 ? 1 : -1
    const mx = RAIL_X + side * 2.05
    obj.box(mx, 2.85, mz, .16, 5.7, .16, mastGrey)
    obj.box(mx, .32, mz, .34, .64, .34, stoneDark)
    // Cantilever bracket arm reaching over RAIL_X
    obj.box(RAIL_X + side * .95, 5.38, mz, 2.45, .09, .09, mastGrey)
    obj.box(RAIL_X + side * 1.05, 5.06, mz, 2.35, .065, .065, mastGrey, 0, 0, side * .26)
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
  obj.box(-11.4,HILL_Y-.037,-8.015,6.835,.18,.263,stoneLight)
  obj.box(-11.4,.105,-7.321,6.79,.21,1.389,stoneMid)
  obj.box(-11.4,.173,-6.639,6.79,.206,.19,stoneLight)
  for(const [i,x] of [-14.19,-13.14,-10.33,-9.26,-8.6].entries())
    tracksideShrubs(plants,x,.216,-7.262,.57+.13*cos(i*3),170+i)
  for(const [i,x] of [-13.04,-9.77].entries())addCascadingIvy(plants,x,4.05,-7.92,1.36,1.62+i*.42,152+i*4)
  for(const [i,z] of [-13.82,-24.53,-36.29].entries())addCascadingIvy(plants,-14.79,4.05,z,1.62,1.2+i*.54,160+i*4,-PI/2)
  // West hillside cut embankment
  obj.spanZBox(-21.9, (HILL_Y - .8) / 2 - .2, -56, -46, 4.2, HILL_Y + .4, stoneDark)
  obj.spanZBox(-21.9, -.37, -46, -8, 4.2, .72, stoneDark)
  for (let tz = -28; tz <= -12; tz += 7.5) {
    const seed = Math.round(abs(tz))
    buildOrganicTree(plants, -10.8, HILL_Y, tz, {height: 4.4, seed: 200 + seed, compact: true})
    buildHydrangeaBush(plants, -14.1, HILL_Y, tz + 1.5, {radius: .74, seed: 280 + seed})
  }
  // Southern railway masonry viaduct descending into T-1 (-2.4m) + 远岸树影
  obj.spanZBox(RAIL_X, (RIVER_Y + MAIN_Y) / 2, 33.8, 56.0, 3.6, MAIN_Y - RIVER_Y, stoneDark)
  obj.spanZBox(-11.4, RIVER_Y - .5, 33.8, 56.0, 6.8, 1.0, 0x192130)
  obj.spanZBox(-21.8, RIVER_Y - .5, 33.8, 56.0, 4.4, 1.0, 0x192130)
  for (let fz = 36.5; fz <= 53.5; fz += 5.5) {
    buildOrganicTree(plants, -11.8, RIVER_Y, fz, {height: 4.6, seed: 300 + Math.round(fz), compact: true})
    buildOrganicTree(plants, -21.4, RIVER_Y, fz + 1.4, {height: 4.9, seed: 340 + Math.round(fz), compact: true})
  }

  // =========================================================================
  // 4. (-1, 2) 复古钢桁架跨河铁道桥 (Steel Deck-Truss Railway Bridge, Z in [24.2, 34.0])
  // =========================================================================
  // Solid cut-stone masonry bridge abutments descending to riverbed (-3.95m)
  for (const az of [24.35, 33.85]) {
    obj.box(RAIL_X, (BED_Y + MAIN_Y) / 2, az, 4.3, MAIN_Y - BED_Y, 1.15, stoneDark)
    obj.box(RAIL_X, -.04, az, 4.5, .18, 1.32, stoneLight)
    obj.box(RAIL_X,-1.472,az,4.47,.194,1.433,stoneMid)
    obj.box(RAIL_X,-1.582,az,4.391,.111,1.38,ink)
    for(const s of [-1,1])obj.box(RAIL_X+s*1.55,-.855,az,.556,1.012,1.342,stoneDark)
  }
  railMasonry(objects,home)
  // Twin dark-green riveted steel side girders & Warren truss diagonal bracing
  const brZ0 = 24.4, brZ1 = 33.8, brLen = brZ1 - brZ0, brMidZ = (brZ0 + brZ1) / 2
  const bays = 6, bayLen = brLen / bays
  for (const side of [-1,1]) {
    const gx=RAIL_X+side*1.55
    obj.box(RAIL_X+side*.335,.093,brMidZ,.069,.085,brLen+.97,ink)
    // Longitudinal stringers seat every sleeper, including those between floor beams.
    obj.box(RAIL_X+side*.56,-.127,brMidZ,.158,.251,brLen,trussDark)
    obj.box(RAIL_X+side*.56,-.232,brMidZ,.248,.051,brLen,trussGreen)
    obj.box(gx, -.14, brMidZ, .24, .22, brLen, trussGreen)
    obj.box(gx, -1.32, brMidZ, .24, .22, brLen, trussDark)
    obj.box(gx,-1.415,brMidZ,.334,.071,brLen,trussGreen)
    // The inspection walk is supported by the floor beams, outside the moving car.
    const rail=gx+side*.628
    obj.box(gx+side*.321,-.026,brMidZ,.646,.086,brLen,stoneMid)
    obj.box(rail,-.066,brMidZ,.072,.179,brLen,trussGreen)
    for(const y of [.398,.812])obj.box(rail,y,brMidZ,.043,.042,brLen,trussGreen)
    for (let i = 0; i <= bays; i++) {
      const bz = brZ0 + i * bayLen
      obj.box(gx, -.73, bz, .16, 1.18, .16, trussGreen)
      obj.box(rail,.351,bz,.061,.985,.069,trussGreen)
      obj.box(gx+side*.307,-.336,bz,.744,.091,.088,trussGreen,0,0,side*.623)
      for(const y of [-.253,-1.211]){
        obj.box(gx+side*.134,y,bz,.049,.368,.399,trussGreen)
        for(const s of [-1,1])obj.cyl(gx+side*.161,y,bz+s*.117,.037,.022,railSteel,0,0,PI/2)
      }
      if (i < bays) {
        const diagZ = bz + bayLen / 2
        const diagLen = hypot(bayLen, 1.18)
        const dirSign = i % 2 === 0 ? 1 : -1
        obj.box(gx, -.73, diagZ, .12, .12, diagLen, trussGreen, dirSign*Math.atan2(1.18,bayLen))
      }
    }
  }
  // Cross floor beams under the rails
  for (let i=0;i<=bays;i++) {
    const bz=brZ0+i*bayLen
    obj.box(RAIL_X, -.16, bz, 4.414, .16, .18, trussDark)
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
  for (const pz of frontPosts) {
    obj.box(-15.29, 1.88, pz, .16, 3.05, .16, cedarDark)
    obj.box(postX, 1.65, pz, .15, 3.3, .15, cedarDark)
    obj.box(postX,.176,pz,postHalf*2,.352,postHalf*2,stoneLight)
    obj.box(postX,.38,pz,.188,.087,.188,trussGreen)
    obj.box(postX,2.61,pz,.174,.072,.174,trussGreen)
    obj.box(-11.967,2.89,pz,.868,.116,.127,cedarDark,0,0,-.736)
    obj.box(-15.004,2.89,pz,.84,.116,.127,cedarDark,0,0,.761)
    // Cross tie beam spanning canopy
    obj.box(-13.6, 3.22, pz, 4.3, .16, .14, cedar)
  }
  // Sloped Kamakura slate station roof canopy (sheltering X in [-15.8, -11.4], Z in [13.5, 22.0])
  obj.box(-13.6, 3.46, 17.75, 4.55, .18, 8.75, slateRoof, 0, 0, -.09)
  obj.box(-13.6, 3.34, 17.75, 4.4, .08, 8.5, cedar, 0, 0, -.09)
  // Fascia trim beam facing east toward the plaza
  obj.box(-11.42, 3.24, 17.75, .12, .26, 8.72, cedarDark)
  obj.box(-11.317,3.216,17.75,.142,.09,8.736,trussGreen)
  obj.box(-11.259,3.286,17.75,.036,.084,8.745,trussGreen)
  obj.box(-15.29,3.347,17.75,.148,.232,8.703,cedarDark)
  for(let i=0;i<17;i++)obj.box(-13.59,3.561,13.54+i*.519,4.53,.036,.041,ink,0,0,-.09)
  // Recess the downpipe against the back of the outer posts to keep the queue clear.
  for (const pz of [frontPosts[0],frontPosts[2]]) {
    obj.box(-11.247,3.156,pz,.18,.147,.19,trussGreen)
    obj.box(-11.404,2.983,pz,.459,.114,.099,trussGreen,0,0,.731)
    obj.cyl(-11.568,1.46,pz+.064,.046,2.826,trussGreen)
    for(const y of [.44,2.555])obj.box(-11.572,y,pz+.058,.136,.045,.11,mastGrey)
    obj.box(-11.466,.016,pz,.577,.022,.433,ink)
    for(let i=-2;i<=2;i++)obj.box(-11.317,.028,pz+i*.073,.26,.013,.025,mastGrey)
  }
  obj.box(-11.136,.013,17.75,.078,.013,8.65,ink)
  for(let i=0;i<15;i++)obj.box(-11.302,.014,13.61+i*.59,.232,.015,.572,stoneMid)
  for(let i=0;i<11;i++)obj.box(-14.074,.209,13.272+i*.944,.089,.385,.923,cedar)
  for(const z of [15.6,20.6]){
    obj.box(-13.834,.015,z,.449,.014,1.16,0x9a6e3d)
    for(let i=-3;i<=3;i++)obj.box(-13.836,.026,z+i*.142,.36,.013,.051,0xcb9b52)
  }

  // Backlit Japanese station sign「月見坂駅  TSUKIMIZAKA」facing east plaza & west tracks
  const signTex = makeStationSignTexture()
  const signMat = new T.MeshBasicMaterial({map: signTex})
  createSeasideStation({ground,objects,home,signMat})
  stationAccess(obj,ground,home,objects)
  obj.box(-11.34, 2.74, 17.75, .12, .86, 2.76, cedarDark)
  const eastSign = new T.Mesh(new T.PlaneGeometry(2.68, .78), signMat)
  eastSign.position.set(-11.27, 2.74, 17.75)
  eastSign.rotation.y = PI / 2
  objects.add(eastSign)
  obj.box(-15.415,2.62,17.75,.092,.713,2.285,cedarDark)
  const westSign = new T.Mesh(new T.PlaneGeometry(2.2, .64), signMat)
  westSign.position.set(-15.469, 2.62, 17.75)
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

  // Bench, glazed service window and IC reader all stay behind the platform edge.
  for(let i=0;i<4;i++){
    obj.box(-14.995+i*.137,.894,17.8,.121,.061,2.63,cedar)
    obj.box(-15.019-i*.024,1.02+i*.121,17.8,.064,.098,2.63,cedar,0,0,.195)
  }
  for (const bz of [16.8,18.8]){
    obj.box(-14.823,.686,bz,.42,.401,.102,ink)
    obj.box(-15.092,1.097,bz,.083,.728,.093,trussGreen,0,0,.195)
    obj.box(-14.796,1.128,bz,.583,.058,.083,trussGreen)
    obj.box(-14.584,.999,bz,.055,.249,.083,trussGreen)
  }
  obj.box(-14.947,1.61,20.6,1.112,2.26,1.757,cedarDark)
  obj.box(-14.963,2.754,20.6,1.253,.089,1.897,cedar)
  obj.box(-14.383,1.59,20.6,.067,.941,1.482,ink)
  obj.box(-14.349,1.59,20.6,.034,.836,1.382,windowAmber)
  for(const sz of [20.214,20.6,20.986])obj.box(-14.307,1.59,sz,.057,.85,.039,cedarDark)
  obj.box(-14.298,1.795,20.6,.064,.054,1.417,cedarDark)
  obj.box(-14.344,1.089,20.6,.268,.091,1.593,cedar)
  obj.box(-14.303,1.197,20.6,.134,.081,.359,trussGreen)
  obj.box(-14.368,2.362,20.6,.135,.325,1.265,trussGreen)
  for(let i=0;i<12;i++)obj.box(-14.38,.762,19.867+i*.133,.043,.515,.041,cedar)
  const ticket = new T.Mesh(new T.PlaneGeometry(1.204,.272), new T.MeshBasicMaterial({
    map:paint(384,88,c=>{
      c.fillStyle='#efe5c7'
      c.fillRect(0,0,384,88)
      c.fillStyle='#225944'
      c.textAlign='center'
      c.font='bold 46px "Yu Gothic","Microsoft YaHei",sans-serif'
      c.fillText('きっぷうりば',192,57)
    })
  }))
  ticket.rotation.y=PI/2
  ticket.position.set(-14.295,2.362,20.6)
  objects.add(ticket)
  objects.add(makeGlowSprite(home, 0xffc66e, -14.115, 1.48, 20.6, 2.2, .45))
  obj.box(-14.423,.912,15.6,.244,.868,.307,trussGreen)
  obj.box(-14.38,1.253,15.6,.311,.19,.316,ink,0,0,-.31)
  obj.box(-14.312,1.351,15.6,.186,.036,.215,0x38d0ff,0,0,-.31)
  obj.box(-14.28,1.056,15.6,.05,.115,.242,enodenCream)
  objects.add(makeGlowSprite(home, 0x45d6ff, -14.183, 1.38, 15.6, 1.3, .45))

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
    obj.box(x,.09,z,.56,.18,.57,stoneMid)
    obj.cyl(x,1.02,z,.14,.481,ink,0,0,PI/2)
    obj.cyl(x,1.02,z,.087,.499,railSteel,0,0,PI/2)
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
      obj.box(x+faceSignX*.107,2.54,z+dz,.392,.034,.338,dark,0,0,-faceSignX*.09)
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
  plants.finish()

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
        trainZ: stopZ,
        direction: -1
      }
      setDirection(-1)
      trainGroup.position.set(RAIL_X, 0, stopZ)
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
      // Reverse the same journey on alternate runs. Both cars clear the crossing at rest.
      const elapsed = direction < 0 ? phaseTime - 21 : 30 - phaseTime
      trainZ = elapsed < 5 ? stopZ + (125 - stopZ) * (1 - elapsed / 5) ** 2
        : elapsed < 7 ? stopZ : stopZ - (stopZ + 65) * ((elapsed - 7) / 2) ** 2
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
    if (x >= PLAZA_MIN_X && z >= PLAZA_MIN_Z && z <= PLAZA_MAX_Z)
      return abs(x-postX)>=RADIUS+postHalf || frontPosts.every(p=>abs(z-p)>=RADIUS+postHalf)
    return accessHeight(x,z) != null
  }

  function groundHeightAt(x, z) {
    if (x >= -8.0 || x < -24.0 || z < -56.0 || z > 56.0) return null
    return accessHeight(x,z) ?? MAIN_Y + .005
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
    addStationColliders(physics,scope,row)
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
        for(const postZ of frontPosts)addBoxCollider(physics,scope,postX,1.6,postZ,postHalf,1.6,postHalf)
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
