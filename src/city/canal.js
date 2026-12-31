import {createBatches,palette} from '../render/instances.js'
import {createMeshBuilder,createBeveledStepGeometry} from '../render/mesh-builder.js'
import {buildGroundcover,buildWeepingWillow} from './craft.js'
import {addCascadingIvy} from './terrain.js'
import {surfaceMaterial,finishes} from '../render/surface.js'
import {canalLight} from '../render/water.js'
import * as T from 'three'
import {cellAt,SIDE} from './layout.js'
import {RADIUS} from './shop.js'
import {CORE_MIN_X} from './town-plan.js'
import {createWetMaterial} from './wet-shader.js'
import {
  GROUND_PALETTE,
  makeAshlarFlagstoneTexture,
  makeWeatheredStoneWallTexture,
  makeWetCedarDeckTexture
} from './ground-textures.js'
import {R} from '../runtime/physics/index.js'

const {PI, abs, atan2, cos, hypot, max, min, sin} = Math

export const MAIN_Y = 0.0
export const RIVER_Y = -2.4
export const WATER_Y = -3.4
export const ESTUARY_X = (CORE_MIN_X - .5) * SIDE
const BED_Y = -3.95

// Exact canal & transition geometry bounds (row = 2, Z in [24, 40])
export const CANAL_Z0 = 24.6
export const CANAL_Z1 = 33.6
export const BRIDGE1_X0 = -4.8
export const BRIDGE1_X1 = -1.4
export const BRIDGE2_X0 = 51.0
export const BRIDGE2_X1 = 54.4
export const WEST_LANDING_X0 = 7.0
export const WEST_LANDING_X1 = 9.4
export const WEST_STAIR_X0 = -1.4
export const WEST_PIER_X0 = -5.0
export const EAST_LANDING_X0 = 39.2
export const EAST_LANDING_X1 = 41.4
export const EAST_RAMP_X1 = 50.6
export const EAST_PIER_X1 = 54.6

const ink = 0x182541
const dark = 0x1b2131
const stoneDark = GROUND_PALETTE.stoneDarkHex
const stoneMid = GROUND_PALETTE.stoneMidHex
const stoneLight = GROUND_PALETTE.stoneLightHex
const iron = 0x1e2536
const cedar = GROUND_PALETTE.cedarWarmHex
const cedarDark = GROUND_PALETTE.cedarDarkHex
const bronze = 0x856647
const warmLed = 0xffc66e
const warmBulb = 0xffd98c

const tags=palette({
  stone:[stoneDark,stoneMid,stoneLight],iron:[ink,iron,bronze],wood:[cedar,cedarDark],
  strip:[warmLed],bulb:[warmBulb],leaf:[0x1c5659,0x246b62,0x2f7d68,0x3b8c6e]
})

function shapes(parent,environment) {
  const {add,finish}=createBatches(parent,environment,{tags})
  const addBox = add(new T.BoxGeometry())
  const addStep = add(createBeveledStepGeometry({bevelZ: .065, bevelY: .16, bevelX: .012}))
  const addCyl = add(new T.CylinderGeometry(1, 1, 1, 10))
  // Split wide horizontal boxes so no InstancedMesh scale ever exceeds 15m.
  function spanBox(x0, x1, y, z, h, d, rgb) {
    const total = x1 - x0
    if (total <= .01) return
    const chunks = max(1, Math.ceil(total / 15))
    const step = total / chunks
    for (let i = 0; i < chunks; i++) {
      addBox(x0 + (i + .5) * step, y, z, step, h, d, rgb)
    }
  }
  return {
    box: addBox,
    step: addStep,
    spanBox,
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
  // Keep the thin wall strips' additive halo above the surface. A large
  // camera-facing square gets sliced by the water at grazing angles.
  const strip=home?.environment && y<WATER_Y+.5
  sprite.scale.set(scale,strip ? .56 : scale,1)
  if(home?.environment)sprite.onBeforeRender=()=>{sprite.material.opacity=opacity*home.environment.profile.lamps}
  return sprite
}

// Sample one vertical course in world metres, so both banks share a tide mark.
const masonryBottom = BED_Y + .2
const masonryHeight = MAIN_Y - .02 - masonryBottom
function canalMasonry() {
  const map = makeWeatheredStoneWallTexture({mossTop: true})
  if (!map.image) return map
  const {width, height} = map.image
  const c = map.image.getContext('2d')
  const tide = height * (1 - (WATER_Y - masonryBottom) / masonryHeight)
  for (let x = 0; x < width; x += 2) {
    const a = x / width * PI * 2
    const high = tide - 53 - 19 * sin(a * 3) - 11 * cos(a * 7) - 7 * sin(a * 37)
    const damp = c.createLinearGradient(0, high, 0, tide + 3)
    damp.addColorStop(0, '#34482c00')
    damp.addColorStop(.45, '#25392076')
    damp.addColorStop(1, '#091827da')
    c.fillStyle = damp
    c.fillRect(x, high, 2, height - high)
  }
  return map
}

function addTexturedWallFace(objects, home, map, x0, x1, y0, y1, z, normalSignZ = 1, endY = y1) {
  const w = x1 - x0, h = max(y1, endY) - y0
  if (w <= .05 || h <= .05) return
  const geo = new T.PlaneGeometry(w, h)
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    const u = normalSignZ > 0 ? uv.getX(i) : 1 - uv.getX(i)
    const y = uv.getY(i) ? T.MathUtils.lerp(y1, endY, u) : y0
    geo.attributes.position.setY(i, y - y0 - h / 2)
    uv.setXY(i, (x0 + u * w) / 5.2, (y - masonryBottom) / masonryHeight)
  }
  const cloned = map.clone ? map.clone() : map
  cloned.needsUpdate = true
  cloned.wrapS = T.RepeatWrapping
  cloned.wrapT = T.ClampToEdgeWrapping
  const material=home?.environment?surfaceMaterial(home.environment,{wallMap:cloned,canal:true}):new T.MeshBasicMaterial({map:cloned})
  const mesh = new T.Mesh(geo, material)
  mesh.position.set((x0 + x1) / 2, y0 + h / 2, z)
  if (normalSignZ < 0) mesh.rotation.y = PI
  objects.add(mesh)
}

function makeCanalWaterMaterial(home, coreMinX = -8, coreMaxX = 56) {
  const mirrorTex = home?.riverReflection?.texture ?? home?.reflection?.texture ?? new T.Texture()
  const fogUniforms = T.UniformsUtils.clone(T.UniformsLib.fog)
  return new T.ShaderMaterial({
    fog: true,
    transparent: false,
    uniforms: {
      ...fogUniforms,
      ...home?.environment?.uniforms,
      uTime: {value: 0},
      uRain: {value: .85},
      uMirror: {value: mirrorTex},
      uMirrorMix: {value: 1},
      uCoreX: {value: new T.Vector2(coreMinX, coreMaxX)}
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec4 vClip;
      #include <fog_pars_vertex>
      void main(){
        vec4 worldPos = modelMatrix * vec4(position, 1.);
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        vClip = projectionMatrix * mvPosition;
        gl_Position = vClip;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying vec3 vWorldPos;
      varying vec4 vClip;
      uniform float uTime, uRain, uMirrorMix;
      uniform vec2 uCoreX;
      uniform sampler2D uMirror;
      #include <fog_pars_fragment>

      float hash(vec2 p){return fract(52.982 * fract(dot(p, vec2(.06711056, .00583715))));}
      float noise(vec2 p){
        vec2 f = fract(p), i = floor(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
                   mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
      }

      float rainRings(vec2 p, float t){
        vec2 cell = floor(p);
        vec2 local = fract(p) - .5;
        float dropOn = step(.55, hash(cell + 7.1));
        float h = hash(cell);
        float phase = fract(t * (.56 + .38 * h) + h * 6.13);
        vec2 center = (vec2(hash(cell + 17.3), hash(cell + 41.7)) - .5) * .42;
        float dist = length(local - center);
        float radius = .035 + phase * .38;
        float outerRing = 1.-smoothstep(.0, .016, abs(dist - radius));
        float innerRing = (1.-smoothstep(.0, .012, abs(dist - radius * .62))) * .45;
        return dropOn * (outerRing + innerRing) * (1. - phase);
      }

      ${home?.environment?canalLight:''}
      void main(){
        vec2 wp = vWorldPos.xz;
        float coreDist = max(uCoreX.x - wp.x, max(wp.x - uCoreX.y, 0.));
        float washFade = mix(.08, 1., exp(-coreDist * .055));
        float reflFade = mix(.22, 1., exp(-coreDist * .025));
        float ringFade = mix(.18, 1., exp(-coreDist * .022));

        // Eastward-flowing dual-layer water wave ripples
        float w1 = noise(vec2(wp.x * 1.15 - uTime * .48, wp.y * 2.6 + uTime * .12));
        float w2 = noise(vec2(wp.x * 2.8 - uTime * .82, wp.y * 5.2 - uTime * .22));
        float wave = (w1 * .62 + w2 * .38) - .5;

        // Delicate sparse concentric raindrop splash rings
        float rings = rainRings(wp * .46, uTime) + rainRings(wp * .78 + vec2(3.7, 9.1), uTime * 1.12) * .55;
        rings *= clamp(uRain, 0., 1.) * ringFade;

        // Real-time mirror sampling with subtle water distortion
        vec2 uv = vClip.xy / vClip.w * .5 + .5;
        uv.y = 1. - uv.y;
        ${home?.environment?'vec3 rgb=canal(wp,uv,wave,rings,reflFade,washFade);':`
        vec2 distort = vec2(wave * .016, wave * .034 + rings * .009);
        vec3 refl = vec3(0.);
        for(int i = -2; i <= 2; i++){
          refl += texture2D(uMirror, clamp(uv + distort + vec2(0., float(i) * .005), .002, .998)).rgb * .2;
        }
        vec3 deepWater = vec3(.028, .062, .088) + vec3(.012, .026, .034) * w1;
        vec3 fallbackSky = vec3(.055, .102, .148) * (.75 + .35 * w2);
        vec3 mirrorColor = mix(fallbackSky, refl, clamp(uMirrorMix * reflFade, 0., 1.));

        // Shibuya-Stream golden wall-wash shimmer hugging north (Z=24.6) and south (Z=33.6) cut-stone walls
        float distEdge = min(abs(wp.y - 24.6), abs(wp.y - 33.6));
        float lampBand = .52 + .48 * cos(wp.x * 1.5707963);
        float shimmer = .72 + .42 * sin(wp.x * 3.8 - uTime * 2.4 + w2 * 5.2) * (.65 + .35 * w1);
        float wallWash = exp(-distEdge * 1.18) * (.50 + .50 * lampBand) * shimmer;
        vec3 washColor = vec3(1.0, .66, .28) * wallWash * .78 * washFade;

        vec3 rgb = mix(deepWater, mirrorColor, .54) + washColor + vec3(.42, .68, .82) * rings * .22;
        `}
        gl_FragColor = vec4(rgb, 1.);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`
  })
}

function addTiledWetPlane(ground, home, x0, x1, z0, z1, y, map, repeatScale = 3.2, isWalk = true) {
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
  const mat = createWetMaterial(home, cloned, isWalk)
  const mesh = new T.Mesh(geo, mat)
  mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2)
  mesh.rotation.x = -PI / 2
  ground.add(mesh)
  return mesh
}

function addRailSegment(obj, x0, x1, z, baseY, height = .92, postColor = iron, topColor = cedarDark) {
  const len = x1 - x0
  if (len <= .15) return
  obj.spanBox(x0, x1, baseY + height, z, .065, .07, topColor)
  obj.spanBox(x0, x1, baseY + height * .52, z, .038, .04, postColor)
  const posts = max(2, Math.round(len / 1.9) + 1)
  for (let i = 0; i < posts; i++) {
    const px = x0 + (len * i) / (posts - 1)
    obj.box(px, baseY + height / 2, z, .06, height, .06, postColor)
  }
}

function addZRailSegment(obj, x, z0, z1, baseY, height = .92, postColor = iron, topColor = cedarDark) {
  const len = z1 - z0
  if (len <= .15) return
  const cz = (z0 + z1) / 2
  obj.box(x, baseY + height, cz, .07, .065, len, topColor)
  obj.box(x, baseY + height * .52, cz, .04, .038, len, postColor)
  const posts = max(2, Math.round(len / 1.6) + 1)
  for (let i = 0; i < posts; i++) {
    const pz = z0 + (len * i) / (posts - 1)
    obj.box(x, baseY + height / 2, pz, .06, height, .06, postColor)
  }
}

function addWeepingWillow(craft, x, y, z, leanZ = 0, seed = 1) {
  buildWeepingWillow(craft, x, y, z, {
    leanZ,
    seed,
    barkColor: 0x4b3b3c,
    planterColor: stoneMid
  })
}

function addWaterline(craft, obj) {
  // Recessed outfalls and a maintenance ladder, entirely on the water side.
  for (const x of [13.1, 24.1, 34.95]) {
    const y = WATER_Y + .87
    craft.bevelBox(x, y, 24.64, .92, .84, .2, {surface: finishes.stone, color: stoneMid, bevel: .04})
    obj.cyl(x, y, 24.75, .332, .13, iron, PI / 2)
    obj.cyl(x, y, 24.82, .272, .012, 0x070d13, PI / 2)
    for (let i = -2; i <= 2; i++) obj.box(x + i * .1, y, 24.84, .024, .56 - i * i * .045, .025, bronze)
    for (const d of [-.26, .26]) for (const h of [-.26, .26]) obj.cyl(x+d, y+h, 24.75, .033, .06, iron, PI / 2)
  }
  for (const x of [15.74, 16.26]) {
    obj.cyl(x, -1.66, 24.9, .034, 3.68, iron)
    for (const y of [-.2, -1.55, -2.94]) obj.cyl(x, y, 24.75, .035, .35, iron, PI / 2)
  }
  for (let i = 0; i < 12; i++) obj.cyl(16, .08 - i * .3, 24.9, .026, .52, bronze, 0, 0, PI / 2)

  // Narrow riprap pockets and reed clumps break up the stone edge without hiding the lamps.
  for (const [x, z, side] of [[1.7,26.82,1],[10.8,24.63,1],[18.8,24.63,1],[31.7,24.63,1],
    [38.1,24.63,1],[.3,33.56,-1],[8.3,33.56,-1],[21.1,33.56,-1],[32.1,33.56,-1],[44,33.56,-1]]) {
    for (let i = 0; i < 9; i++) {
      const phase = x + i * 2.4
      const r = .23 + .097 * sin(phase)
      craft.withFrame({x: x + i*.3 - 1.2, y: WATER_Y - .06, z: z + side*(.26 + .17*cos(phase)), ry: phase}, () => {
        craft.displacedDome(r*1.28,r*.86,r,7,4,{
          color: i%3 === 0 ? 0x404c40 : 0x353941, surface: finishes.stone, wobble:.25, phase, aoBottom:.46
        })
        if (i%3 !== 1) return
        for (let j = 0; j < 15; j++) {
          const angle = j * 2.4, height = .45 + .22 * sin(phase + j)
          craft.grid(1,3,{color: j%3 === 0 ? 0x819353 : 0x466d48, surface: finishes.leaf, doubleSided:true, fine:true}, (u,v,o) => {
            const run = .08 + v*v * (.2 + .12*cos(j))
            const across = (u-.5) * .042 * (1 - .96*v)
            o.x = cos(angle)*run - sin(angle)*across
            o.z = sin(angle)*run + cos(angle)*across
            o.y = height*v
            o.ao = .48 + .52*v
            o.motion = v*v*.58
          })
        }
      })
    }
  }
}

function bridgeHeight(z, archLift) {
  if (z <= 26.8 || z >= 33.8) return RIVER_Y + .005
  // Matches the 3-segment smooth ramp/crest profile used in Rapier physics
  if (z < 29.4) return RIVER_Y + .005 + archLift * ((z - 26.8) / 2.6)
  if (z <= 31.2) return RIVER_Y + .005 + archLift
  return RIVER_Y + .005 + archLift * ((33.8 - z) / 2.6)
}

// Split the abutment joints at the sides. The clear deck stays level with the landing.
function bridgeThreshold(obj,cx,width,wood){
  for(const z of [26.68,33.97]){
    obj.box(cx,RIVER_Y+.009,z,width,.012,.136,ink)
    for(const s of [-1,1]){
      obj.box(cx,RIVER_Y+.016,z+s*.059,width,.012,.018,wood?bronze:stoneMid)
      for(let i=0;i<7;i++)obj.box(cx+s*(.11+i*.209),RIVER_Y+.018,z,.025,.01,.112,iron)
    }
  }
}

// Four-sided bronze lantern with an enclosed diffuser and a wide, turned metal cap.
function stoneBridgeLamp(craft,obj,x,y,z){
  const patina=0x3b5050
  craft.withFrame({x,y,z,ry:PI/4},()=>{
    craft.lathe([[.185,0],[.185,.046],[.121,.115],[.076,.153],[.057,.437],[.083,.48],[.175,.532],
      [.175,.58],[0,.58]],4,{color:patina,surface:finishes.iron})
    craft.lathe([[0,.929],[.269,.929],[.269,.97],[.171,1],[.06,1.087],[.045,1.147],[0,1.198]],
      4,{color:patina,surface:finishes.iron})
  })
  obj.box(x,y+.753,z,.211,.35,.211,warmBulb)
  for(const s of [-1,1])for(const t of [-1,1])obj.box(x+s*.11,y+.752,z+t*.11,.022,.375,.022,patina)
  for(const dy of [.584,.832,.915])obj.box(x,y+dy,z,.244,.024,.244,patina)
  obj.cyl(x,y+.146,z,.078,.035,bronze)
  obj.cyl(x,y+.46,z,.082,.034,bronze)
}

export function createCanal({ground, water, objects, home, layout}) {
  const eastMaxX = (layout.activeMaxX + .5) * SIDE
  // Face the first stretch of the non-walkable market embankment, stopping at legacy lots.
  const facingEnd = layout.market ? eastMaxX + 18 : eastMaxX
  const westMinX = -SIDE / 2
  const railWestX = ESTUARY_X
  const contLen = 68.0
  const obj = shapes(objects,home?.environment)
  const craft = createMeshBuilder(objects, home?.environment, {
    cellSize: 24,
    farDist: 28,
    tags,
    casts: true,
    clock: home?.clock,
    wind: home?.wind,
    seed: 709
  })
  const stoneTex = makeAshlarFlagstoneTexture({tone: 'waterfront'})
  const wallTex = canalMasonry()
  const timberTex = makeWetCedarDeckTexture()

  // 1. Riverbed, Bold 3.4m North Canal Embankment & 1.0m South Cut-Stone Canal Wall
  //    Canal water spans Z in [24.6, 33.6] at y = -3.4m, flowing continuously under the Enoden truss bridge!
  obj.spanBox(railWestX, eastMaxX, BED_Y, (CANAL_Z0 + CANAL_Z1) / 2, .22, CANAL_Z1 - CANAL_Z0 + .8, 0x0e1522)

  // Connect north & south cut-stone canal walls through the Enoden railway corridor ([-24, -8]),
  // flanking the steel truss railway bridge masonry abutments at X in [-19.35, -15.05].
  for (const [x0, x1] of [[railWestX, -19.25], [-15.15, westMinX]]) {
    obj.spanBox(x0, x1, (BED_Y + MAIN_Y) / 2, 24.3, MAIN_Y - BED_Y, .62, stoneDark)
    obj.spanBox(x0, x1, .05, 24.3, .12, .72, stoneLight)
    addTexturedWallFace(objects, home, wallTex, x0, x1, BED_Y + .2, MAIN_Y - .02, 24.62, 1)
    obj.spanBox(x0, x1, (BED_Y + RIVER_Y) / 2, 33.72, RIVER_Y - BED_Y, .28, stoneDark)
    obj.spanBox(x0, x1, RIVER_Y + .04, 33.72, .11, .38, stoneLight)
    addTexturedWallFace(objects, home, wallTex, x0, x1, BED_Y + .2, RIVER_Y - .02, 33.57, -1)
  }
  // Subtle warm amber canal-wash bars beside the Enoden steel railway bridge
  for (const bx of [-21.6, -12.8, -9.8]) {
    const ledYBridge = WATER_Y + .35
    obj.box(bx, ledYBridge + .06, CANAL_Z0 + .05, 1.55, .07, .13, dark)
    obj.box(bx, ledYBridge, CANAL_Z0 + .06, 1.4, .055, .085, warmLed)
    objects.add(makeGlowSprite(home, 0xffaa4c, bx, ledYBridge, CANAL_Z0 + .28, 2.5, .42))
    obj.box(bx, ledYBridge + .06, CANAL_Z1 - .05, 1.55, .07, .13, dark)
    obj.box(bx, ledYBridge, CANAL_Z1 - .06, 1.4, .055, .085, warmLed)
    objects.add(makeGlowSprite(home, 0xffaa4c, bx, ledYBridge, CANAL_Z1 - .28, 2.5, .42))
  }

  // Full-height 3.4m North Cut-Stone Embankment (Z = 24.0..24.6, dropping 0.0m -> -3.4m straight into water!)
  // Open-water spans have the full 0.6m-thick masonry wall directly at Z = 24.6;
  // behind West Staircase & East Ramp the wall runs along Z = 24.0..24.22 as their stone backdrop.
  const openNorthSpans = [
    [westMinX, WEST_PIER_X0],
    [WEST_LANDING_X1, EAST_LANDING_X0],
    [EAST_PIER_X1, eastMaxX]
  ]
  for (const [x0, x1] of openNorthSpans) {
    obj.spanBox(x0, x1, (BED_Y + MAIN_Y) / 2, 24.3, MAIN_Y - BED_Y, .62, stoneDark)
    obj.spanBox(x0, x1, .05, 24.3, .12, .72, stoneLight)
    const end=x0===EAST_PIER_X1 ? facingEnd : x1
    addTexturedWallFace(objects, home, wallTex, x0, end, masonryBottom, MAIN_Y - .02, 24.642, 1)
  }
  // Ivy clings to the exposed water side, clear of both wall-hugging descents.
  for(const [i,x] of [-6.48,11.21,20.7,28.2,37.46,55.27,61.34,67.11,71.7].entries()){
    if(x+.62>facingEnd)continue
    buildGroundcover(craft,x,.112,24.38,.38,13+i)
    addCascadingIvy(craft,x,-.10,24.63,.74+.17*cos(i),1.14+.37*sin(i*3.7),84+i)
  }
  // Backdrop masonry wall behind West Staircase/Pier ([-5.0, 7.0]) and East Ramp/Pier ([41.4, 54.6])
  for (const [x0, x1] of [[WEST_PIER_X0, WEST_LANDING_X0], [EAST_LANDING_X1, EAST_PIER_X1]]) {
    obj.spanBox(x0, x1, (BED_Y + MAIN_Y) / 2, 24.1, MAIN_Y - BED_Y, .24, stoneDark)
    obj.spanBox(x0, x1, .05, 24.1, .12, .34, stoneLight)
    addTexturedWallFace(objects, home, wallTex, x0, x1, RIVER_Y, MAIN_Y - .02, 24.23, 1)
  }
  // Top dark-iron safety railing along Z = 23.85 (open ONLY at the two stair/ramp alley mouths)
  for (const [x0, x1] of [
    [westMinX + .12, WEST_LANDING_X0],
    [WEST_LANDING_X1, EAST_LANDING_X0],
    [EAST_LANDING_X1, eastMaxX - .12]
  ]) {
    addRailSegment(obj, x0, x1, 23.85, MAIN_Y, .92, iron, cedarDark)
  }

  // 1.0m-Tall South Canal Cut-Stone Wall (Z = 33.6..33.86, y = -3.95 -> -2.4m)
  obj.spanBox(westMinX, eastMaxX, (BED_Y + RIVER_Y) / 2, 33.72, RIVER_Y - BED_Y, .28, stoneDark)
  addTexturedWallFace(objects, home, wallTex, westMinX, facingEnd, masonryBottom, RIVER_Y - .02, 33.536, -1)

  // Shibuya-Stream recessed warm amber linear LED wall-wash light bars (y = -3.05m, 0.35m above water!)
  const ledY = WATER_Y + .35 // -3.05m
  for (let x = westMinX + 2.0; x < facingEnd - 1.0; x += 4.0) {
    // North wall LEDs (at Z = 24.65 in open water spans, or Z = 26.85 along stair/ramp masonry faces)
    const inOpenNorth = x < WEST_PIER_X0 - .3 || (x > WEST_LANDING_X1 + .5 && x < EAST_LANDING_X0 - .5) || x > EAST_PIER_X1 + .3
    const inWestMasonry = x > BRIDGE1_X1 + .6 && x < WEST_LANDING_X1 - .4
    const inEastMasonry = x > EAST_LANDING_X0 + .4 && x < BRIDGE2_X0 - .6
    if (inOpenNorth) {
      obj.box(x, ledY + .06, CANAL_Z0 + .05, 1.8, .075, .14, dark)
      obj.box(x, ledY, CANAL_Z0 + .06, 1.65, .058, .09, warmLed)
      if(x<eastMaxX)objects.add(makeGlowSprite(home, 0xffaa4c, x, ledY, CANAL_Z0 + .28, 2.9, .48))
    } else if (inWestMasonry || inEastMasonry) {
      obj.box(x, ledY + .06, 26.85, 1.75, .075, .14, dark)
      obj.box(x, ledY, 26.86, 1.6, .058, .09, warmLed)
      objects.add(makeGlowSprite(home, 0xffaa4c, x, ledY, 27.08, 2.7, .44))
    }
    // South wall LEDs at Z = 33.55 (skipping Bridge 1 & Bridge 2 abutments)
    const inB1 = x > BRIDGE1_X0 - .6 && x < BRIDGE1_X1 + .6
    const inB2 = x > BRIDGE2_X0 - .6 && x < BRIDGE2_X1 + .6
    if (!inB1 && !inB2) {
      obj.box(x, ledY + .06, CANAL_Z1 - .05, 1.8, .075, .14, dark)
      obj.box(x, ledY, CANAL_Z1 - .06, 1.65, .058, .09, warmLed)
      if(x<eastMaxX)objects.add(makeGlowSprite(home, 0xffaa4c, x, ledY, CANAL_Z1 - .28, 2.9, .48))
    }
  }

  // 2. South Bank Waterfront Promenade (Z in [33.6, 40.0], y = -2.4m, 1.0m above water!)
  obj.spanBox(westMinX, eastMaxX, -3.18, 36.8, 1.56, 6.4, 0x1a2232)
  addTiledWetPlane(ground, home, westMinX, eastMaxX, CANAL_Z1, 40.0, RIVER_Y + .005, stoneTex, 5.6, true)
  // Dark iron waterside railing along Z = 33.75 (open cleanly at Bridge 1 & Bridge 2)
  const bankRails = [
    [westMinX + .15, BRIDGE1_X0],
    [BRIDGE1_X1, BRIDGE2_X0],
    [BRIDGE2_X1, eastMaxX - .15]
  ]
  for (const [x0, x1] of bankRails) {
    // Stop the coping at the abutments so it doesn't form a step across either deck.
    obj.spanBox(x0, x1, RIVER_Y + .04, 33.72, .11, .38, stoneMid)
    addRailSegment(obj, x0, x1, 33.75, RIVER_Y, .92, iron, cedarDark)
  }
  if(layout.market)addRailSegment(obj,eastMaxX-.15,facingEnd,33.75,RIVER_Y,.92,iron,cedarDark)
  // Cut-stone coping & periodic waterline ashlar buttress blocks along canal walls
  for (let ax = westMinX + 4.0; ax < eastMaxX - 2.0; ax += 8.0) {
    const inOpenN = ax < WEST_PIER_X0 - .6 || (ax > WEST_LANDING_X1 + .8 && ax < EAST_LANDING_X0 - .8) || ax > EAST_PIER_X1 + .6
    if (inOpenN) {
      craft.bevelBox(ax, WATER_Y + .55, CANAL_Z0 + .02, .68, 1.45, .18, {
        color: stoneMid, surface: finishes.stone, bevel: .035, aoBottom: .52, aoTop: .92
      })
    }
    const nearBridge = (ax > BRIDGE1_X0 - 1.2 && ax < BRIDGE1_X1 + 1.2) || (ax > BRIDGE2_X0 - 1.2 && ax < BRIDGE2_X1 + 1.2)
    if (!nearBridge) {
      craft.bevelBox(ax, RIVER_Y + .04, 33.72, 1.35, .13, .42, {
        color: stoneLight, surface: finishes.stone, bevel: .022, aoBottom: .72, aoTop: 1
      })
    }
  }

  addWaterline(craft, obj)
  // Reflective rescue rings mounted outside the promenade railing.
  for (const x of [9.83, 32.29]) {
    obj.box(x, RIVER_Y + 1.1, 33.72, .058, 1.04, .058, iron)
    craft.withFrame({x, y: RIVER_Y + 1.36, z: 33.63}, () => {
      craft.grid(48,8,{surface:finishes.paint, wrapU:true, wrapV:true}, (u,v,o) => {
        const a = 2*PI*u, t = 2*PI*v, r = .272 + .065*cos(t)
        o.x = r*cos(a)
        o.y = r*sin(a)
        o.z = .065*sin(t)
        o.color = abs(sin(2*a)) < .3 ? 0xffedcb : 0xe45026
      })
      const rope = Array.from({length: 49}, (_, i) => {
        const angle = i * PI / 24
        const r = .332 + .04 * sin(2 * angle)**2
        return [r*cos(angle), r*sin(angle), 0]
      })
      craft.tube(rope, .01, 5, {surface: finishes.fabric, color: 0xcaba90, fine: true})
    })
  }
  // Lush drooping weeping willows overhanging the canal from the south waterfront promenade
  const bankFixtures=[]
  for (const [i, wx] of [4.8, 15.6, 26.8, 38.4, 46.8].entries()) {
    addWeepingWillow(craft, wx, RIVER_Y, 34.18, -1, i + 1)
    bankFixtures.push({x:wx,z:34.18,r:.49,h:.36})
  }
  // Warm low riverside post lamps along south bank (clear of promenade walking strip Z in [35.2, 43.5])
  for (let lx = .5; lx < eastMaxX - 3.5; lx += 11.0) {
    if ((lx > BRIDGE1_X0 - 1.2 && lx < BRIDGE1_X1 + 1.2) || (lx > BRIDGE2_X0 - 1.2 && lx < BRIDGE2_X1 + 1.2)) continue
    bankFixtures.push({x:lx,z:34.05,r:.14,h:2.72})
    craft.withFrame({x: lx, y: RIVER_Y, z: 34.05}, () => {
      craft.lathe([
        [.14, 0, .58],
        [.11, .28, .82],
        [.062, .42, .90],
        [.052, 2.52, .96],
        [.095, 2.58, .92]
      ], 10, {color: iron, surface: finishes.iron})
      craft.bevelBox(0, 2.74, 0, .18, .23, .18, {
        color: warmBulb, surface: finishes.bulb, bevel: .018, aoBottom: 1, aoTop: 1
      })
      craft.lathe([
        [.19, 2.86, .74],
        [.22, 2.90, .92],
        [.12, 2.97, .98],
        [.04, 3.04, 1],
        [0, 3.07, 1]
      ], 8, {color: dark, surface: finishes.iron, fine: true})
    })
    objects.add(makeGlowSprite(home, 0xffb154, lx, RIVER_Y + 2.74, 34.05, 2.5, .5))
  }

  // 3. Compact Wall-Hugging West Staircase (西侧亲水石阶):
  //    Top landing X in [7.0, 9.4], Z in [24.0, 26.8], y = 0.0 -> descending WEST to X = -1.4, y = -2.4 (13 steps, 15.9 deg)
  obj.box((WEST_LANDING_X0 + WEST_LANDING_X1) / 2, (BED_Y + MAIN_Y) / 2, 25.4,
    WEST_LANDING_X1 - WEST_LANDING_X0, MAIN_Y - BED_Y, 2.8, stoneDark)
  addTexturedWallFace(objects, home, wallTex, WEST_LANDING_X0, WEST_LANDING_X1, BED_Y + .2, MAIN_Y - .02, 26.81, 1)
  addTiledWetPlane(ground, home, WEST_LANDING_X0, WEST_LANDING_X1, 24.0, 26.8, MAIN_Y + .005, stoneTex, 5.6, true)
  addRailSegment(obj, WEST_LANDING_X0, WEST_LANDING_X1, 26.75, MAIN_Y, .92, iron, cedarDark)
  addZRailSegment(obj, WEST_LANDING_X1 - .06, 24.0, 26.75, MAIN_Y, .92, iron, cedarDark)

  const westSteps = 13
  const westRun = WEST_LANDING_X0 - WEST_STAIR_X0 // 8.4m
  const westTread = westRun / westSteps
  const westRise = (MAIN_Y - RIVER_Y) / westSteps
  addTexturedWallFace(objects, home, wallTex, WEST_STAIR_X0, WEST_LANDING_X0, masonryBottom, RIVER_Y - .2, 26.797, 1, MAIN_Y - .2)
  for (let i = 0; i < westSteps; i++) {
    const sx0 = WEST_STAIR_X0 + i * westTread
    const topY = RIVER_Y + (i + 1) * westRise
    const treadH = .20
    const baseH = max(.1, topY - treadH - BED_Y + .04)
    obj.box(sx0 + westTread / 2, BED_Y + baseH / 2, 25.5, westTread + .01, baseH, 2.58, stoneDark)
    obj.step(sx0 + westTread / 2, topY - treadH / 2, 25.5, 2.6, treadH, westTread + .02, i % 2 ? 0x363b43 : stoneMid, 0, -PI / 2, 0, finishes.stone)
    obj.box(sx0+.082,topY+.003,25.5,.038,.007,2.32,0x272b2d)
    // Recessed warm amber LED step riser strip
    obj.box(sx0 + .01, topY - .04, 25.5, .035, .045, 2.25, warmLed)
  }
  // Sloped waterside iron & cedar handrail along West Staircase (Z = 26.75)
  const westAngle = atan2(MAIN_Y - RIVER_Y, westRun)
  const westLen = hypot(westRun, MAIN_Y - RIVER_Y)
  const westMidX = (WEST_STAIR_X0 + WEST_LANDING_X0) / 2
  const westMidY = (MAIN_Y + RIVER_Y) / 2
  obj.box(westMidX, westMidY + .92, 26.75, westLen, .065, .07, cedarDark, 0, 0, westAngle)
  obj.box(westMidX, westMidY + .48, 26.75, westLen, .04, .045, iron, 0, 0, westAngle)
  for (let i = 0; i <= 5; i++) {
    const t = i / 5
    const px = WEST_STAIR_X0 + westRun * t
    const py = RIVER_Y + (MAIN_Y - RIVER_Y) * t
    obj.box(px, py + .46, 26.75, .06, .92, .06, iron)
    obj.box(px,py+.116,26.75,.118,.225,.119,iron)
  }
  objects.add(makeGlowSprite(home, 0xffb357, WEST_LANDING_X0 + .35, .95, 26.6, 2.2, .45))
  objects.add(makeGlowSprite(home, 0xffb357, WEST_STAIR_X0 + .25, RIVER_Y + .95, 26.6, 2.0, .42))

  // Bridge 1 North Pier (X in [-5.0, -1.4], Z in [24.2, 26.8], y = -2.4m)
  obj.box((WEST_PIER_X0 + WEST_STAIR_X0) / 2, (BED_Y + RIVER_Y) / 2, 25.5,
    WEST_STAIR_X0 - WEST_PIER_X0, RIVER_Y - BED_Y, 2.6, stoneDark)
  addTiledWetPlane(ground, home, WEST_PIER_X0, WEST_STAIR_X0, 24.2, 26.8, RIVER_Y + .005, stoneTex, 5.6, true)
  addZRailSegment(obj, WEST_PIER_X0 + .06, 24.2, 26.75, RIVER_Y, .92, iron, iron)

  // 4. Compact Wall-Hugging East Ramp (东侧河畔缓坡):
  //    Top landing X in [39.2, 41.4], Z in [24.0, 26.8], y = 0.0 -> descending EAST to X = 50.6, y = -2.4 (9.2m run, 14.6 deg)
  obj.box((EAST_LANDING_X0 + EAST_LANDING_X1) / 2, (BED_Y + MAIN_Y) / 2, 25.4,
    EAST_LANDING_X1 - EAST_LANDING_X0, MAIN_Y - BED_Y, 2.8, stoneDark)
  addTexturedWallFace(objects, home, wallTex, EAST_LANDING_X0, EAST_LANDING_X1, BED_Y + .2, MAIN_Y - .02, 26.81, 1)
  addTiledWetPlane(ground, home, EAST_LANDING_X0, EAST_LANDING_X1, 24.0, 26.8, MAIN_Y + .005, stoneTex, 5.6, true)
  addRailSegment(obj, EAST_LANDING_X0, EAST_LANDING_X1, 26.75, MAIN_Y, .92, iron, cedarDark)
  addZRailSegment(obj, EAST_LANDING_X0 + .06, 24.0, 26.75, MAIN_Y, .92, iron, cedarDark)

  const eastRun = EAST_RAMP_X1 - EAST_LANDING_X1 // 9.2m
  const eastAngle = atan2(RIVER_Y - MAIN_Y, eastRun) // negative angle descending east
  const eastLen = hypot(eastRun, MAIN_Y - RIVER_Y)
  const eastMidX = (EAST_LANDING_X1 + EAST_RAMP_X1) / 2
  const eastMidY = (MAIN_Y + RIVER_Y) / 2
  addTexturedWallFace(objects, home, wallTex, EAST_LANDING_X1, EAST_RAMP_X1, masonryBottom, MAIN_Y - .15, 26.807, 1, RIVER_Y - .15)
  // Solid sloped masonry under-slab + stepped core plunging cleanly into riverbed (zero bars poking through!)
  obj.box(eastMidX, eastMidY - .18, 25.5, eastLen + .08, .32, 2.6, stoneDark, 0, 0, eastAngle)
  for (let i = 0; i < 8; i++) {
    const lowY = MAIN_Y + (RIVER_Y - MAIN_Y) * ((i + 1) / 8) - .24
    const bx = EAST_LANDING_X1 + eastRun * ((i + .5) / 8)
    const h = max(.2, lowY - BED_Y)
    obj.box(bx, BED_Y + h / 2, 25.5, eastRun / 8 + .04, h, 2.58, stoneDark)
  }
  // Continuous sloped wet cut-stone surface for East Ramp
  const eastPlaneGeo = new T.PlaneGeometry(eastLen, 2.6)
  const euv = eastPlaneGeo.attributes.uv
  for (let i = 0; i < euv.count; i++) euv.setXY(i, euv.getX(i) * (eastLen / 5.6), euv.getY(i) * (2.6 / 5.6))
  const eastStoneMap = stoneTex.clone ? stoneTex.clone() : stoneTex
  eastStoneMap.needsUpdate = true
  eastStoneMap.wrapS = eastStoneMap.wrapT = T.RepeatWrapping
  const eastRampMesh = new T.Mesh(eastPlaneGeo, createWetMaterial(home, eastStoneMap, true, {sloped: true}))
  eastRampMesh.position.set(eastMidX, eastMidY + .008, 25.5)
  eastRampMesh.rotation.order = 'ZYX'
  eastRampMesh.rotation.z = eastAngle
  eastRampMesh.rotation.x = -PI / 2
  ground.add(eastRampMesh)
  // Sloped waterside handrail + warm wall-side footlights
  obj.box(eastMidX, eastMidY + .92, 26.75, eastLen, .065, .07, cedarDark, 0, 0, eastAngle)
  obj.box(eastMidX, eastMidY + .48, 26.75, eastLen, .04, .045, iron, 0, 0, eastAngle)
  for (let i = 0; i <= 5; i++) {
    const t = i / 5
    const px = EAST_LANDING_X1 + eastRun * t
    const py = MAIN_Y + (RIVER_Y - MAIN_Y) * t
    obj.box(px, py + .46, 26.75, .06, .92, .06, iron)
    obj.box(px, py + .28, 24.3, .22, .08, .08, warmLed)
    obj.box(px,py+.089,26.75,.12,.176,.12,iron)
  }
  obj.box(eastMidX,eastMidY+.018,24.34,eastLen,.051,.196,iron,0,0,eastAngle)
  for(let i=0;i<=80;i++){
    const t=i/80
    obj.box(EAST_LANDING_X1+eastRun*t,MAIN_Y+(RIVER_Y-MAIN_Y)*t+.041,24.34,.077,.012,.19,0x4c5151,0,0,eastAngle)
  }
  objects.add(makeGlowSprite(home, 0xffb357, EAST_LANDING_X1 - .25, .95, 26.6, 2.2, .45))
  objects.add(makeGlowSprite(home, 0xffb357, EAST_RAMP_X1 - .25, RIVER_Y + .95, 26.6, 2.0, .42))

  // Bridge 2 North Pier (X in [50.6, 54.6], Z in [24.2, 26.8], y = -2.4m)
  obj.box((EAST_RAMP_X1 + EAST_PIER_X1) / 2, (BED_Y + RIVER_Y) / 2, 25.5,
    EAST_PIER_X1 - EAST_RAMP_X1, RIVER_Y - BED_Y, 2.6, stoneDark)
  addTiledWetPlane(ground, home, EAST_RAMP_X1, EAST_PIER_X1, 24.2, 26.8, RIVER_Y + .005, stoneTex, 5.6, true)
  addZRailSegment(obj, EAST_PIER_X1 - .06, 24.2, 26.75, RIVER_Y, .92, iron, iron)

  // 5. Bridge 1: 1 号复古石拱桥 (X in [-4.8, -1.4], Z in [26.8, 33.8], arch crest y = -1.80m -> 1.60m clear above -3.4m water!)
  const b1CX = (BRIDGE1_X0 + BRIDGE1_X1) / 2
  const b1W = BRIDGE1_X1 - BRIDGE1_X0
  const b1Lift = .60
  bridgeThreshold(obj,b1CX,b1W-.52,false)
  const b1Segs = [
    [26.8, 29.4, RIVER_Y, RIVER_Y + b1Lift],
    [29.4, 31.2, RIVER_Y + b1Lift, RIVER_Y + b1Lift],
    [31.2, 33.8, RIVER_Y + b1Lift, RIVER_Y]
  ]
  for (const [z0, z1, y0, y1] of b1Segs) {
    const dz = z1 - z0, dy = y1 - y0
    const len = hypot(dz, dy)
    const ang = atan2(-dy, dz)
    const mz = (z0 + z1) / 2, my = (y0 + y1) / 2
    // Carry the stone base and open balusters up both slopes to a level crown.
    obj.box(b1CX, my - .13, mz, b1W, .26, len + .06, stoneMid, ang, 0, 0)
    for (const px of [BRIDGE1_X0 + .12, BRIDGE1_X1 - .12]) {
      craft.bevelBox(px, my + .159, mz, .245, .34, len + .035, {
        color: stoneDark, surface: finishes.stone, rx: ang, bevel: .022, aoBottom: .50, aoTop: .89
      })
      const count=Math.round(len/.43)
      for(let i=1;i<count;i++){
        const pz=z0+dz*i/count,py=bridgeHeight(pz,b1Lift)
        obj.box(px,py+.57,pz,.118,.51,.111,stoneMid)
      }
      obj.box(px,my+.339,mz,.206,.074,len,stoneMid,ang)
      craft.bevelBox(px, my + .862, mz, .272, .15, len + .02, {
        color: 0x48505a, surface: finishes.stone, rx: ang, bevel: .022, aoBottom: .68, aoTop: .91
      })
    }
    // Wet cut-stone walking deck surface
    const deckGeo = new T.PlaneGeometry(b1W - .48, len)
    const duv = deckGeo.attributes.uv
    for (let i = 0; i < duv.count; i++) duv.setXY(i, duv.getX(i) * ((b1W - .48) / 5.6), duv.getY(i) * (len / 5.6))
    const dMap = stoneTex.clone ? stoneTex.clone() : stoneTex
    dMap.needsUpdate = true
    dMap.wrapS = dMap.wrapT = T.RepeatWrapping
    const deckMesh = new T.Mesh(deckGeo, createWetMaterial(home, dMap, true))
    deckMesh.position.set(b1CX, my + .01, mz)
    deckMesh.rotation.x = -PI / 2 + ang
    ground.add(deckMesh)
  }

  // Smooth continuous semicircular stone barrel vault + beveled voussoir rings & spandrels
  const archZC = 30.3, archHalfSpan = 3.25
  const archSpringY = -3.48, archCrownY = -1.98
  const archSegs = 16
  craft.withFrame({x: b1CX, y: 0, z: 0}, () => {
    craft.arch({
      axis: 'z',
      span: archHalfSpan * 2,
      width: b1W - .06,
      thickness: .24,
      segs: archSegs,
      profileAt: t => {
        const a = t * PI
        return [archZC - archHalfSpan * cos(a), archSpringY + (archCrownY - archSpringY) * sin(a)]
      },
      color: stoneDark,
      surface: finishes.stone,
      aoBottom: .52,
      aoTop: .90
    })
  })
  // Prominent beveled voussoir stones, central raised keystone & solid spandrel masonry walls
  for (let i = 0; i < archSegs; i++) {
    const t0 = (i / archSegs) * PI
    const t1 = ((i + 1) / archSegs) * PI
    const z0 = archZC - archHalfSpan * cos(t0)
    const y0 = archSpringY + (archCrownY - archSpringY) * sin(t0)
    const z1 = archZC - archHalfSpan * cos(t1)
    const y1 = archSpringY + (archCrownY - archSpringY) * sin(t1)
    const zm = (z0 + z1) / 2, ym = (y0 + y1) / 2
    const dz = z1 - z0, dy = y1 - y0
    const segLen = hypot(dz, dy)
    const segAng = atan2(-dy, dz)
    const isKeystone = i === 7 || i === 8
    const vColor = isKeystone ? stoneLight : (i % 2 === 0 ? stoneMid : stoneLight)
    for (const fx of [BRIDGE1_X0 + .06, BRIDGE1_X1 - .06]) {
      craft.bevelBox(fx, ym + .04, zm, isKeystone ? .22 : .18, isKeystone ? .38 : .28, segLen + .03, {
        color: vColor, surface: finishes.stone, rx: segAng, bevel: .02, aoBottom: .72, aoTop: 1, fine: !isKeystone
      })
    }
    const deckY = bridgeHeight(zm, b1Lift) - .14
    const spandrelH = deckY - (ym + .08)
    if (spandrelH > .08) {
      obj.box(b1CX, (deckY + ym + .08) / 2, zm, b1W - .04, spandrelH, abs(dz) + .06, stoneDark)
    }
  }
  // Carved beveled stone arch abutments + 4 lathe bronze bridge lamps
  for (const az of [26.88, 33.72]) {
    craft.bevelBox(b1CX, (BED_Y + RIVER_Y) / 2, az, b1W + .28, RIVER_Y - BED_Y, .66, {
      color: stoneDark, surface: finishes.stone, bevel: .04, aoBottom: .50, aoTop: .92
    })
  }
  for (const lx of [BRIDGE1_X0 + .12, BRIDGE1_X1 - .12]) {
    for (const lz of [26.93,29.4,31.2,33.67]) {
      const ly = bridgeHeight(lz, b1Lift),end=lz<28||lz>33
      const w=end ? .348 : .267
      craft.bevelBox(lx, ly + .47, lz, w, 1.04, w, {
        color: stoneMid, surface: finishes.stone, bevel: .025, aoBottom: .46, aoTop: .95
      })
      craft.bevelBox(lx, ly+1.008, lz, w+.052, .103, w+.052, {
        color: 0x495258, surface: finishes.stone, bevel: .02
      })
      if(!end)continue
      obj.box(lx,ly+.13,lz,.4,.24,.4,stoneDark)
      const outward=lz<28?-1:1
      obj.box(lx,ly+.66,lz+outward*.18,.207,.413,.018,iron)
      obj.cyl(lx,ly+.732,lz+outward*.196,.077,.015,bronze,PI/2)
      obj.cyl(lx+.021,ly+.755,lz+outward*.207,.065,.012,iron,PI/2)
      stoneBridgeLamp(craft,obj,lx,ly+1.056,lz)
      objects.add(makeGlowSprite(home, 0xffb352, lx, ly + 1.81, lz, 2.32, .48))
    }
  }

  // 6. Bridge 2: 2 号暖灯木栏步行桥 (X in [51.0, 54.4], Z in [26.8, 33.8], arch crest y = -1.85m -> 1.55m clear above water!)
  const b2CX = (BRIDGE2_X0 + BRIDGE2_X1) / 2
  const b2W = BRIDGE2_X1 - BRIDGE2_X0
  const b2Lift = .55
  bridgeThreshold(obj,b2CX,b2W-.38,true)
  const b2Segs = [
    [26.8, 29.4, RIVER_Y, RIVER_Y + b2Lift],
    [29.4, 31.2, RIVER_Y + b2Lift, RIVER_Y + b2Lift],
    [31.2, 33.8, RIVER_Y + b2Lift, RIVER_Y]
  ]
  for (const [z0, z1, y0, y1] of b2Segs) {
    const dz = z1 - z0, dy = y1 - y0
    const len = hypot(dz, dy)
    const ang = atan2(-dy, dz)
    const mz = (z0 + z1) / 2, my = (y0 + y1) / 2
    // Steel & timber side girders + warm cedar deck slab
    obj.box(b2CX, my - .12, mz, b2W, .22, len + .04, iron, ang, 0, 0)
    // Sleek chamfered cedar & iron railings with warm backlit amber handrail strip lights
    for (const px of [BRIDGE2_X0 + .1, BRIDGE2_X1 - .1]) {
      obj.box(px,my+.069,mz,.178,.15,len+.02,cedarDark,ang)
      craft.bevelBox(px, my + .92, mz, .13, .085, len + .06, {
        color: cedar, surface: finishes.wood, rx: ang, bevel: .018, aoBottom: .78, aoTop: 1
      })
      obj.box(px, my + .86, mz, .06, .04, len, warmLed, ang, 0, 0)
      obj.box(px, my + .76, mz, .06, .04, len, iron, ang)
      // The paired stays run between the sill and the upper rail, including on the incline.
      const count=dz>2?2:1
      for(let j=0;j<count;j++){
        const cZ=z0+dz*(j+.5)/count,cY=bridgeHeight(cZ,b2Lift)
        for(const s of [-1,1]){
          const run=dz/count-.1,rise=dy*run/dz+s*.61
          obj.box(px+.02*s,cY+.447,cZ,.037,.049,hypot(run,rise),0x513933,atan2(-rise,run))
        }
        obj.cyl(px,cY+.447,cZ,.056,.104,bronze,0,0,PI/2)
      }
    }
    const deckGeo = new T.PlaneGeometry(b2W - .32, len)
    const tuv = deckGeo.attributes.uv
    for (let i = 0; i < tuv.count; i++) tuv.setXY(i, tuv.getX(i) * ((b2W - .32) / 3.2), tuv.getY(i) * (len / 3.2))
    const tMap = timberTex.clone ? timberTex.clone() : timberTex
    tMap.needsUpdate = true
    tMap.wrapS = tMap.wrapT = T.RepeatWrapping
    const deckMesh = new T.Mesh(deckGeo, createWetMaterial(home, tMap, true))
    deckMesh.position.set(b2CX, my + .01, mz)
    deckMesh.rotation.x = -PI / 2 + ang
    ground.add(deckMesh)
  }
  // Graceful twin curved under-deck steel/timber arch ribs spanning Bridge 2 above the water
  for (const rx of [BRIDGE2_X0 + .22, BRIDGE2_X1 - .22]) {
    craft.withFrame({x: rx, y: 0, z: 0}, () => {
      craft.arch({
        axis: 'z',
        span: 6.4,
        width: .14,
        thickness: .16,
        segs: 14,
        profileAt: t => {
          const z = 27.1 + t * 6.4
          const y = -3.02 + sin(t * PI) * 1.06
          return [z, y]
        },
        color: iron,
        surface: finishes.iron,
        aoBottom: .62,
        aoTop: .96
      })
    })
    for(const t of [.06,.18,.82,.94]){
      const z=27.1+t*6.4,under=-3.02+sin(t*PI)*1.06,top=bridgeHeight(z,b2Lift)-.14
      obj.box(rx,(under+top)/2,z,.13,top-under,.157,iron)
    }
  }
  for (const az of [26.88, 33.72]) {
    craft.bevelBox(b2CX, (BED_Y + RIVER_Y) / 2, az, b2W + .24, RIVER_Y - BED_Y, .56, {
      color: stoneDark, surface: finishes.stone, bevel: .035, aoBottom: .52, aoTop: .92
    })
  }
  for (const px of [BRIDGE2_X0 + .1, BRIDGE2_X1 - .1]) {
    for (const pz of [26.86,28.1,29.4,31.2,32.5,33.74]) {
      const py=bridgeHeight(pz,b2Lift),end=pz<28||pz>33
      const w=end ? .218 : .113,h=end ? 1.19 : 1
      craft.bevelBox(px,py+h/2-.036,pz,w,h+.07,w,{color:cedarDark,surface:finishes.wood,bevel:.013})
      obj.box(px,py+.124,pz,w+.026,.229,w+.026,iron)
      obj.box(px,py+h,pz,w+.025,.058,w+.025,iron)
      obj.cyl(px,py+.142,pz,.029,w+.043,bronze,0,0,PI/2)
      if(!end)continue
      const dir=pz<28?-1:1
      obj.box(px,py+.73,pz+dir*.11,.133,.486,.014,iron)
      obj.box(px,py+.73,pz+dir*.122,.071,.411,.019,warmLed)
      for(const dy of [-.121,.121])obj.box(px,py+.73+dy,pz+dir*.132,.091,.027,.008,bronze)
      craft.withFrame({x:px,y:py+h+.019,z:pz},()=>{
        craft.lathe([[.087,0],[.086,.051],[.051,.078],[.064,.127],[.057,.145],[0,.204]],10,
          {color:0x4a534b,surface:finishes.iron})
      })
    }
    for (const gz of [27.2, 33.4]) {
      const gy = bridgeHeight(gz, b2Lift)
      objects.add(makeGlowSprite(home, 0xffb357, px, gy + .81, gz, 1.72, .38))
    }
  }

  // End exactly at the seawall. Extending the canal offshore would overlap the ocean plane.
  const waterMat = makeCanalWaterMaterial(home, westMinX, eastMaxX)
  const waterX0 = railWestX
  const waterX1 = 260.0
  const waterMesh = new T.Mesh(new T.PlaneGeometry(waterX1 - waterX0, CANAL_Z1 - CANAL_Z0), waterMat)
  waterMesh.position.set((waterX0 + waterX1) / 2, WATER_Y, (CANAL_Z0 + CANAL_Z1) / 2)
  waterMesh.rotation.x = -PI / 2
  water.add(waterMesh)

  obj.finish()
  craft.finish()
  stoneTex.dispose()
  wallTex.dispose()
  timberTex.dispose()

  function update(time, rainLevel = .85) {
    waterMat.uniforms.uTime.value = time
    waterMat.uniforms.uRain.value = T.MathUtils.clamp(rainLevel, 0, 1)
  }

  function setReflectionMode({walking = false, mirrorY = 0} = {}) {
    if (walking) {
      if (home?.reflection?.texture) waterMat.uniforms.uMirror.value = home.reflection.texture
      // Keep full canal reflections while strolling on T-1 waterfront (-2.4m is 1.0m above -3.4m water)
      const fade = 1 - T.MathUtils.smoothstep(abs(mirrorY - WATER_Y), 1.15, 2.4)
      waterMat.uniforms.uMirrorMix.value = fade
    } else {
      const tex = home?.riverReflection?.texture ?? home?.reflection?.texture
      if (tex) waterMat.uniforms.uMirror.value = tex
      waterMat.uniforms.uMirrorMix.value = 1
    }
  }

  function canWalk(x, z) {
    if (x < westMinX || x > eastMaxX || z < 23.82 || z > 40.0) return true
    // North embankment drop wall at Z = 24.0 (open ONLY at West Staircase mouth & East Ramp mouth)
    if (z >= 23.82 && z <= 24.28) {
      const inWestMouth = x >= WEST_LANDING_X0 + .12 && x <= WEST_LANDING_X1 - .12
      const inEastMouth = x >= EAST_LANDING_X0 + .12 && x <= EAST_LANDING_X1 - .12
      if (!inWestMouth && !inEastMouth) return false
    }
    // Compact wall-hugging stair/ramp/pier corridor (Z in (24.28, 26.72]):
    // Open ONLY inside West Staircase/Pier [-5.0, 9.4] or East Ramp/Pier [39.2, 54.6]; central span is open water!
    if (z > 24.28 && z <= 26.72) {
      const inWestCorridor = x >= WEST_PIER_X0 + .1 && x <= WEST_LANDING_X1 - .12
      const inEastCorridor = x >= EAST_LANDING_X0 + .12 && x <= EAST_PIER_X1 - .1
      if (!inWestCorridor && !inEastCorridor) return false
    }
    // The south handrail sits over the stone coping; only the openings reach the water.
    if (z > 26.72 && z < 33.75 + .05 + RADIUS) {
      const onB1 = x >= BRIDGE1_X0 + .22 && x <= BRIDGE1_X1 - .22
      const onB2 = x >= BRIDGE2_X0 + .22 && x <= BRIDGE2_X1 - .22
      if (!onB1 && !onB2) return false
    }
    if(z<35 && bankFixtures.some(p=>(x-p.x)**2+(z-p.z)**2<(p.r+RADIUS)**2))return false
    return true
  }

  function groundHeightAt(x, z) {
    if (x < westMinX || x > eastMaxX || z < 24.0 || z > 40.0) return null
    if (z >= 26.8 && z <= 33.8) {
      if (x >= BRIDGE1_X0 && x <= BRIDGE1_X1) return bridgeHeight(z, b1Lift)
      if (x >= BRIDGE2_X0 && x <= BRIDGE2_X1) return bridgeHeight(z, b2Lift)
      return WATER_Y
    }
    if (z >= 24.0 && z < 26.8) {
      if (x >= WEST_LANDING_X0 && x <= WEST_LANDING_X1) return MAIN_Y + .005
      if (x >= WEST_STAIR_X0 && x < WEST_LANDING_X0) {
        const t = (x - WEST_STAIR_X0) / (WEST_LANDING_X0 - WEST_STAIR_X0)
        return RIVER_Y + .005 + t * (MAIN_Y - RIVER_Y)
      }
      if (x >= WEST_PIER_X0 && x < WEST_STAIR_X0) return RIVER_Y + .005
      if (x >= EAST_LANDING_X0 && x <= EAST_LANDING_X1) return MAIN_Y + .005
      if (x > EAST_LANDING_X1 && x <= EAST_RAMP_X1) {
        const t = (x - EAST_LANDING_X1) / (EAST_RAMP_X1 - EAST_LANDING_X1)
        return MAIN_Y + .005 + t * (RIVER_Y - MAIN_Y)
      }
      if (x > EAST_RAMP_X1 && x <= EAST_PIER_X1) return RIVER_Y + .005
      return z >= CANAL_Z0 ? WATER_Y : MAIN_Y + .005
    }
    return RIVER_Y + .005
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

  // Smooth X-axis ramp whose top surface connects (xLeft, yLeft) -> (xRight, yRight)
  function addXRampCollider(physics, scope, xLeft, yLeft, xRight, yRight, z0, z1, hy = .2) {
    const dx = xRight - xLeft, dy = yRight - yLeft
    const len = hypot(dx, dy)
    const rz = atan2(dy, dx)
    const cxMid = (xLeft + xRight) / 2
    const cyMid = (yLeft + yRight) / 2
    const cx = cxMid + hy * sin(rz)
    const cy = cyMid - hy * cos(rz)
    const cz = (z0 + z1) / 2
    addBoxCollider(physics, scope, cx, cy, cz, len / 2 + .04, hy, (z1 - z0) / 2, {
      x: 0, y: 0, z: sin(rz / 2), w: cos(rz / 2)
    })
  }

  // Smooth Z-axis ramp whose top surface connects (z0, y0) -> (z1, y1) (z1 > z0)
  function addZRampCollider(physics, scope, x0, x1, z0, y0, z1, y1, hy = .2) {
    const dz = z1 - z0, dy = y1 - y0
    const len = hypot(dz, dy)
    const rx = atan2(-dy, dz)
    const czMid = (z0 + z1) / 2
    const cyMid = (y0 + y1) / 2
    const cz = czMid - hy * sin(rx)
    const cy = cyMid - hy * cos(rx)
    const cx = (x0 + x1) / 2
    addBoxCollider(physics, scope, cx, cy, cz, (x1 - x0) / 2, hy, len / 2 + .04, {
      x: sin(rx / 2), y: 0, z: 0, w: cos(rx / 2)
    })
  }

  function loadCellColliders(physics, scope, col, row) {
    if (row !== 2) return
    const x0 = col * SIDE - SIDE / 2
    const x1 = col * SIDE + SIDE / 2
    // South bank waterfront promenade flat slab (Z in [33.6, 40.0], top at y = -2.395)
    addBoxCollider(physics, scope, (x0 + x1) / 2, RIVER_Y + .005 - .25, 36.8, SIDE / 2, .25, 3.2)
    for(const [a,b] of bankRails){
      const l=max(x0,a),r=min(x1,b)
      if(l<r)addBoxCollider(physics,scope,(l+r)/2,RIVER_Y+.46,33.75,(r-l)/2,.46,.05)
    }
    for(const {x,z,r,h} of bankFixtures){
      if(cellAt(x)!==col)continue
      const part=physics.body({type:'fixed',position:{x,y:RIVER_Y+h/2,z},shape:new R.Cylinder(h/2,r)})
      scope.onDispose(part.dispose)
    }

    // Col 0 owns West Staircase (extending into col 1 top landing), North Pier, & Bridge 1
    if (col === 0) {
      // North Pier of Bridge 1 (X in [-5.0, -1.4], Z in [24.2, 26.8], top at y = -2.395)
      addBoxCollider(physics, scope, (WEST_PIER_X0 + WEST_STAIR_X0) / 2, RIVER_Y + .005 - .25, 25.5,
        (WEST_STAIR_X0 - WEST_PIER_X0) / 2, .25, 1.3)
      // Top landing (X in [7.0, 9.4], Z in [24.0, 26.8], top at y = +0.005)
      addBoxCollider(physics, scope, (WEST_LANDING_X0 + WEST_LANDING_X1) / 2, MAIN_Y + .005 - .25, 25.4,
        (WEST_LANDING_X1 - WEST_LANDING_X0) / 2, .25, 1.4)
      // Smooth invisible ramp from (-1.4, -2.395) up to (7.0, +0.005)
      addXRampCollider(physics, scope, WEST_STAIR_X0, RIVER_Y + .005, WEST_LANDING_X0, MAIN_Y + .005, 24.2, 26.8)
      // Bridge 1: 3 smooth segmented deck colliders (Z: 26.8 -> 29.4 -> 31.2 -> 33.8)
      addZRampCollider(physics, scope, BRIDGE1_X0, BRIDGE1_X1, 26.8, RIVER_Y + .005, 29.4, RIVER_Y + .005 + b1Lift)
      addBoxCollider(physics, scope, b1CX, RIVER_Y + .005 + b1Lift - .2, 30.3, b1W / 2, .2, .94)
      addZRampCollider(physics, scope, BRIDGE1_X0, BRIDGE1_X1, 31.2, RIVER_Y + .005 + b1Lift, 33.8, RIVER_Y + .005)
      // Parapet side blockers
      addBoxCollider(physics, scope, BRIDGE1_X0 + .1, RIVER_Y + .6, 30.3, .12, .9, 3.5)
      addBoxCollider(physics, scope, BRIDGE1_X1 - .1, RIVER_Y + .6, 30.3, .12, .9, 3.5)
    }

    // Col 3 owns East Ramp (extending into col 2 top landing), North Pier, & Bridge 2
    if (col === 3) {
      // North Pier of Bridge 2 (X in [50.6, 54.6], Z in [24.2, 26.8], top at y = -2.395)
      addBoxCollider(physics, scope, (EAST_RAMP_X1 + EAST_PIER_X1) / 2, RIVER_Y + .005 - .25, 25.5,
        (EAST_PIER_X1 - EAST_RAMP_X1) / 2, .25, 1.3)
      // Top landing (X in [39.2, 41.4], Z in [24.0, 26.8], top at y = +0.005)
      addBoxCollider(physics, scope, (EAST_LANDING_X0 + EAST_LANDING_X1) / 2, MAIN_Y + .005 - .25, 25.4,
        (EAST_LANDING_X1 - EAST_LANDING_X0) / 2, .25, 1.4)
      // Smooth ramp from (41.4, +0.005) down to (50.6, -2.395)
      addXRampCollider(physics, scope, EAST_LANDING_X1, MAIN_Y + .005, EAST_RAMP_X1, RIVER_Y + .005, 24.2, 26.8)
      // Bridge 2: 3 smooth segmented deck colliders (Z: 26.8 -> 29.4 -> 31.2 -> 33.8)
      addZRampCollider(physics, scope, BRIDGE2_X0, BRIDGE2_X1, 26.8, RIVER_Y + .005, 29.4, RIVER_Y + .005 + b2Lift)
      addBoxCollider(physics, scope, b2CX, RIVER_Y + .005 + b2Lift - .2, 30.3, b2W / 2, .2, .94)
      addZRampCollider(physics, scope, BRIDGE2_X0, BRIDGE2_X1, 31.2, RIVER_Y + .005 + b2Lift, 33.8, RIVER_Y + .005)
      // Railing side blockers
      addBoxCollider(physics, scope, BRIDGE2_X0 + .08, RIVER_Y + .6, 30.3, .1, .9, 3.5)
      addBoxCollider(physics, scope, BRIDGE2_X1 - .08, RIVER_Y + .6, 30.3, .1, .9, 3.5)
    }
  }

  return {update, setReflectionMode, canWalk, groundHeightAt, loadCellColliders}
}
