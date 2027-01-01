import * as T from 'three'
import {buildingFrame, cellAt, SIDE, toWorld} from './layout.js'
import {STATION_CANOPY_ROOF} from './train.js'
import {SEASIDE_CANOPY_ROOF} from './seaside-station.js'

const {PI, abs, cos, hypot, max, min, sin} = Math

export const WORLD_RAIN_STREAKS = 2800
export const WORLD_RAIN_SPLASHES = 110
export const MAX_RAIN_ROOFS = 16

const HOME_ROOF = Object.freeze({minX: -7.06, minZ: -6.52, maxX: 3.22, maxZ: 1.25, topY: 4.72})

export function createWorldRain({root, layout, loaded, groundHeightAt, extraRoofs=[]}) {
  // Deterministic PRNG for static GPU streak seeds & splash offsets
  let seed = 42071
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

  // =========================================================================
  // 1. Pre-Allocated O(1) GPU Vertex-Shader Rain Streaks (ZERO CPU vertex updates!)
  // =========================================================================
  const vertCount = WORLD_RAIN_STREAKS * 2
  const positions = new Float32Array(vertCount * 3)
  const seeds = new Float32Array(vertCount * 4)
  const ends = new Float32Array(vertCount)

  for (let i = 0; i < WORLD_RAIN_STREAKS; i++) {
    const sx = rand()
    const sy = rand()
    const sz = rand()
    const sw = .82 + rand() * .36
    for (let k = 0; k < 2; k++) {
      const v = i * 2 + k
      seeds[v * 4] = sx
      seeds[v * 4 + 1] = sy
      seeds[v * 4 + 2] = sz
      seeds[v * 4 + 3] = sw
      ends[v] = k
    }
  }

  const streakGeo = new T.BufferGeometry()
  streakGeo.setAttribute('position', new T.BufferAttribute(positions, 3))
  streakGeo.setAttribute('aSeed', new T.BufferAttribute(seeds, 4))
  streakGeo.setAttribute('aEnd', new T.BufferAttribute(ends, 1))

  const roofXZ = Array.from({length: MAX_RAIN_ROOFS}, () => new T.Vector4())
  const roofTop = new Float32Array(MAX_RAIN_ROOFS)
  const fogUniforms = T.UniformsUtils.clone(T.UniformsLib.fog)

  const streakUniforms = {
    ...fogUniforms,
    uCenter: {value: new T.Vector3(0, 2, 0)},
    uTime: {value: 0},
    uRain: {value: .85},
    uRoofCount: {value: 0},
    uRoofXZ: {value: roofXZ},
    uRoofTop: {value: roofTop}
  }

  const streakMat = new T.ShaderMaterial({
    fog: true,
    transparent: true,
    depthWrite: false,
    uniforms: streakUniforms,
    vertexShader: `
      attribute vec4 aSeed;
      attribute float aEnd;
      uniform vec3 uCenter;
      uniform float uTime, uRain;
      uniform int uRoofCount;
      uniform vec4 uRoofXZ[${MAX_RAIN_ROOFS}];
      uniform float uRoofTop[${MAX_RAIN_ROOFS}];
      varying float vAlpha;
      #include <fog_pars_vertex>

      void main() {
        const vec3 VOL = vec3(46.0, 24.0, 46.0);
        float wx = uCenter.x + (fract(aSeed.x - uCenter.x / VOL.x) - 0.5) * VOL.x;
        float wz = uCenter.z + (fract(aSeed.z - uCenter.z / VOL.z) - 0.5) * VOL.z;
        float speed = 10.4 * aSeed.w;
        float yRef = uCenter.y + 3.5;
        float wyPhase = fract(aSeed.y - yRef / VOL.y - uTime * speed / VOL.y);
        float wy = yRef + (wyPhase - 0.5) * VOL.y;

        float streakLen = mix(0.24, 0.54, fract(aSeed.w * 7.31));
        float dropX = wx + 0.30 * (0.5 - wyPhase) * 1.4;
        float dropY = wy;

        // Smoothly discard streaks inside any nearby shop indoor AABB or station canopy
        float sheltered = 0.0;
        for (int i = 0; i < ${MAX_RAIN_ROOFS}; i++) {
          if (i >= uRoofCount) break;
          vec4 r = uRoofXZ[i];
          if (dropX >= r.x && dropX <= r.z && wz >= r.y && wz <= r.w && dropY < uRoofTop[i]) {
            sheltered = 1.0;
          }
        }

        float intensityMask = step(fract(aSeed.x * 3.17 + aSeed.z * 5.41), clamp(uRain * 1.08, 0.0, 1.0));
        float radialFade = 1.0 - smoothstep(16.0, 23.0, length(vec2(dropX - uCenter.x, wz - uCenter.z)));
        float baseAlpha = (0.16 + 0.14 * clamp(uRain, 0.0, 1.0)) * radialFade;
        vAlpha = baseAlpha * (1.0 - sheltered) * intensityMask * mix(1.0, 0.35, aEnd);

        vec3 worldPos = vec3(dropX - aEnd * 0.08 * streakLen, dropY + aEnd * streakLen, wz);
        vec4 mvPosition = viewMatrix * vec4(worldPos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying float vAlpha;
      #include <fog_pars_fragment>
      void main() {
        if (vAlpha < 0.008) discard;
        gl_FragColor = vec4(0.62, 0.81, 1.0, vAlpha);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`
  })

  const streaks = new T.LineSegments(streakGeo, streakMat)
  streaks.name = 'world-rain-streaks'
  streaks.frustumCulled = false
  root.add(streaks)

  // =========================================================================
  // 2. Lightweight Instanced Ground Splash Rings (110 rings snapped around camera XZ)
  // =========================================================================
  const ringBase = new T.RingGeometry(.86, 1, 18).rotateX(-PI / 2)
  const splashGeo = new T.InstancedBufferGeometry().copy(ringBase)
  ringBase.dispose()

  const splashOffsets = Array.from({length: WORLD_RAIN_SPLASHES}, () => {
    const angle = rand() * PI * 2
    const r = Math.sqrt(rand()) * 16.5
    return {
      dx: cos(angle) * r,
      dz: sin(angle) * r,
      phase: rand(),
      rate: .75 + rand() * 1.05
    }
  })

  const splashData = new Float32Array(WORLD_RAIN_SPLASHES * 4)
  const splashRate = new Float32Array(WORLD_RAIN_SPLASHES * 2) // [rate, visible]
  const splashAttr = new T.InstancedBufferAttribute(splashData, 4)
  const rateAttr = new T.InstancedBufferAttribute(splashRate, 2)
  splashGeo.setAttribute('aSplash', splashAttr)
  splashGeo.setAttribute('aRate', rateAttr)
  splashGeo.instanceCount = WORLD_RAIN_SPLASHES

  const splashUniforms = {
    ...T.UniformsUtils.clone(T.UniformsLib.fog),
    uTime: {value: 0},
    uRain: {value: .85}
  }
  const splashMat = new T.ShaderMaterial({
    fog: true,
    transparent: true,
    depthWrite: false,
    uniforms: splashUniforms,
    vertexShader: `
      attribute vec4 aSplash;
      attribute vec2 aRate;
      uniform float uTime, uRain;
      varying float vOpacity;
      #include <fog_pars_vertex>
      void main() {
        float f = fract(uTime * aRate.x + aSplash.w);
        vOpacity = (1.0 - f) * 0.31 * clamp(uRain, 0.0, 1.0) * aRate.y;
        vec3 worldPos = aSplash.xyz + position * (0.012 + f * 0.135);
        vec4 mvPosition = viewMatrix * vec4(worldPos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying float vOpacity;
      #include <fog_pars_fragment>
      void main() {
        if (vOpacity < 0.008) discard;
        gl_FragColor = vec4(0.42, 0.70, 1.0, vOpacity);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`
  })

  const splashes = new T.Mesh(splashGeo, splashMat)
  splashes.name = 'world-rain-splashes'
  splashes.frustumCulled = false
  root.add(splashes)

  // =========================================================================
  // 3. O(1) Nearby Roof Collection (3x3 Neighborhood, Max 16 Roofs) & Splash Snapping
  // =========================================================================
  let lastRoofCellKey = null
  let lastSplashX = Infinity
  let lastSplashZ = Infinity
  let activeRoofs = []

  function collectRoofs(cx, cz) {
    const list = []
    if (abs(cx) <= 2 && abs(cz) <= 2) {
      list.push(HOME_ROOF)
    }
    if (abs(cx - (-1)) <= 2 && abs(cz - 1) <= 2) {
      list.push(STATION_CANOPY_ROOF)
    }
    if (abs(cx + 1) <= 2 && abs(cz + 1) <= 2) list.push(SEASIDE_CANOPY_ROOF)
    // Include roofs touching the 23 m rain radius anywhere inside the current cell.
    const reach=23+SIDE/2
    for (const roof of extraRoofs) {
      if (list.length>=MAX_RAIN_ROOFS) break
      if (roof.minX<=cx*SIDE+reach && roof.maxX>=cx*SIDE-reach &&
          roof.minZ<=cz*SIDE+reach && roof.maxZ>=cz*SIDE-reach) list.push(roof)
    }
    const seenLots = new Set()
    for (let z = cz - 1; z <= cz + 1; z++) {
      for (let x = cx - 1; x <= cx + 1; x++) {
        if (list.length >= MAX_RAIN_ROOFS) break
        const plot = layout.at(x, z)
        if (!plot || plot.lot === 0 || plot.empty || seenLots.has(plot.lot)) continue
        seenLots.add(plot.lot)
        const tile = loaded.get(plot.lot)
        if (!tile?.meta?.indoor) continue
        const [left, back, right, front] = tile.meta.indoor
        if (left >= right || back >= front) continue
        const eaves = .45
        const building = buildingFrame(plot)
        const a = toWorld(building, left - eaves, back - eaves)
        const b = toWorld(building, right + eaves, front + eaves)
        const maxH = plot.maxHeight ?? 7
        const measured = Number.isFinite(tile.measuredTopY) ? min(maxH, tile.measuredTopY) : maxH
        list.push({
          minX: min(a.x, b.x),
          minZ: min(a.z, b.z),
          maxX: max(a.x, b.x),
          maxZ: max(a.z, b.z),
          topY: (plot.y ?? 0) + measured + .12
        })
      }
    }
    activeRoofs = list
    streakUniforms.uRoofCount.value = list.length
    for (let i = 0; i < list.length; i++) {
      const r = list[i]
      roofXZ[i].set(r.minX, r.minZ, r.maxX, r.maxZ)
      roofTop[i] = r.topY
    }
  }

  function isUnderRoof(x, z) {
    for (let i = 0; i < activeRoofs.length; i++) {
      const r = activeRoofs[i]
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return true
    }
    return false
  }

  function resnapSplashes(centerX, centerZ) {
    for (let i = 0; i < WORLD_RAIN_SPLASHES; i++) {
      const o = splashOffsets[i]
      const sx = centerX + o.dx
      const sz = centerZ + o.dz
      const gy = groundHeightAt ? groundHeightAt(sx, sz) : .005
      // Skip splashes inside any roof box OR over open canal water (y < -3.0)
      const hidden = gy == null || gy < -3.0 || isUnderRoof(sx, sz)
      splashData[i * 4] = sx
      splashData[i * 4 + 1] = (gy ?? .005) + .035
      splashData[i * 4 + 2] = sz
      splashData[i * 4 + 3] = o.phase
      splashRate[i * 2] = o.rate
      splashRate[i * 2 + 1] = hidden ? 0 : 1
    }
    splashAttr.needsUpdate = true
    rateAttr.needsUpdate = true
    lastSplashX = centerX
    lastSplashZ = centerZ
  }

  function update(center, time, rainLevel = .85) {
    if (!center) return
    const amount = T.MathUtils.clamp(rainLevel, 0, 1)
    streakUniforms.uCenter.value.set(center.x, center.y, center.z)
    streakUniforms.uTime.value = time
    streakUniforms.uRain.value = amount
    splashUniforms.uTime.value = time
    splashUniforms.uRain.value = amount

    const cx = cellAt(center.x)
    const cz = cellAt(center.z)
    const cellKey = cx + ',' + cz
    if (cellKey !== lastRoofCellKey) {
      lastRoofCellKey = cellKey
      collectRoofs(cx, cz)
      resnapSplashes(center.x, center.z)
    } else if (hypot(center.x - lastSplashX, center.z - lastSplashZ) > 1.2) {
      resnapSplashes(center.x, center.z)
    }
  }

  return {
    update,
    streakCount: WORLD_RAIN_STREAKS,
    splashCount: WORLD_RAIN_SPLASHES,
    getActiveRoofs: () => activeRoofs.map(r => ({...r})),
    streakUniforms
  }
}
