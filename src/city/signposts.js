import * as T from 'three'
import {TIERS} from './town-plan.js'

const {PI, cos, sin} = Math

const freeze = obj => Object.freeze(obj)

export const SIGNPOST_HUBS = freeze([
  freeze({
    id: 'station',
    name: '月见坂站前广场',
    shortName: '月见坂站',
    tier: 'main',
    district: 'district:main',
    elevation: 0.0,
    desc: '江之电踏切、月见坂木质小站与主街西口',
    signPos: freeze({x: -10.6, y: 0.0, z: 14.4}),
    signYaw: PI * 0.75,
    spawn: freeze({x: -10.6, z: 16.0, yaw: PI})
  }),
  freeze({
    id: 'seaside',
    name: '月见坂站 · 海侧站台',
    shortName: '海侧站台',
    tier: 'main',
    district: 'district:coast',
    elevation: 0,
    desc: '海岸步道、北侧站台和通往月见丘的跨线桥',
    signPos: freeze({x: -23.5, y: 0, z: 7.04}),
    signYaw: PI / 2,
    spawn: freeze({x: -21.4, z: 6.4, yaw: 0})
  }),
  freeze({
    id: 'overlook',
    name: '月见展望台',
    shortName: '展望台',
    tier: 'hill',
    district: 'district:hill',
    elevation: 4.2,
    desc: 'T+1 镰仓石板静街、木栏观景台与稻荷鸟居',
    signPos: freeze({x: 11.6, y: 4.2, z: -23.2}),
    signYaw: PI * 0.15,
    spawn: freeze({x: 13.2, z: -21.2, yaw: 0})
  }),
  freeze({
    id: 'canal',
    name: '运河 1 号石桥头',
    shortName: '1号石桥',
    tier: 'river',
    district: 'district:river',
    elevation: -2.4,
    desc: 'T-1 亲水长廊、石拱桥与洗墙灯运河夜景',
    signPos: freeze({x: 0.4, y: -2.4, z: 34.45}),
    signYaw: 0,
    spawn: freeze({x: -1.6, z: 36.2, yaw: PI})
  })
])

const ironDark = 0x1a2236
const ironMid = 0x2c3852
const stoneBase = 0x3a4864
const cedar = 0x6f4738
const cedarDark = 0x482d26
const roofSlate = 0x232d44
const warmLamp = 0xffd98a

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

export function addFingerpost(objects,box,x,y,z,yaw,text) {
  const map=paint(512,118,c=>{
    c.fillStyle='#28423e'
    c.fillRect(0,0,512,118)
    c.strokeStyle=c.fillStyle='#f9ecd1'
    c.lineWidth=3
    c.strokeRect(7,7,498,104)
    c.font='bold 60px "Yu Gothic",sans-serif'
    c.textAlign='center'
    c.textBaseline='middle'
    c.fillText(text,256,60,458)
  })
  box(x,y+1.04,z,.096,2.08,.096,cedarDark)
  box(x,y+1.74,z,1.61,.4,.136,cedar,0,yaw)
  const face=new T.Mesh(new T.PlaneGeometry(1.54,.35),new T.MeshBasicMaterial({map}))
  face.position.set(x+.071*sin(yaw),y+1.74,z+.071*cos(yaw))
  face.rotation.y=yaw
  objects.add(face)
}

function shapes(parent) {
  const parts = new Map(), transform = new T.Object3D()
  transform.rotation.order = 'YXZ'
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
  const addBox = add(new T.BoxGeometry())
  const addCyl = add(new T.CylinderGeometry(1, 1, 1, 10))
  return {
    box: addBox,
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

function formatElev(y) {
  return y > 0 ? '+' + y.toFixed(1) + 'm' : y.toFixed(1) + 'm'
}

function makeGuideMapTexture(activeHub) {
  const tier = TIERS[activeHub.tier] ?? TIERS.main
  return paint(512, 384, c => {
    // Deep indigo Japanese night-map backdrop
    c.fillStyle = '#0d182f'
    c.fillRect(0, 0, 512, 384)
    c.strokeStyle = '#d9b066'
    c.lineWidth = 4
    c.strokeRect(10, 10, 492, 364)

    // Header bar
    c.fillStyle = '#18294a'
    c.fillRect(14, 14, 484, 56)
    c.fillStyle = '#ffe0a2'
    c.font = 'bold 26px "Yu Gothic","Microsoft YaHei",sans-serif'
    c.textAlign = 'left'
    c.textBaseline = 'middle'
    c.fillText('月見坂 · 街区案内板', 28, 42)
    c.fillStyle = '#9fd8ff'
    c.font = 'bold 20px Consolas,monospace'
    c.textAlign = 'right'
    c.fillText(tier.code + ' ' + formatElev(activeHub.elevation), 482, 42)

    // 3-tier miniature schematic map (x: 28..484, y: 84..310)
    const mx = 28, mw = 456
    // T+1 Hill band
    c.fillStyle = '#2b2d56'
    c.fillRect(mx, 84, mw, 64)
    // Slope transition
    c.fillStyle = '#1e3c42'
    c.fillRect(mx, 148, mw, 22)
    // T0 Main street band
    c.fillStyle = '#1c355c'
    c.fillRect(mx, 170, mw, 64)
    // Yellow dashed center street line
    c.strokeStyle = '#efc064'
    c.lineWidth = 3
    c.setLineDash([12, 10])
    c.beginPath()
    c.moveTo(mx + 62, 202)
    c.lineTo(mx + mw - 12, 202)
    c.stroke()
    c.setLineDash([])
    // Canal water band
    c.fillStyle = '#145b88'
    c.fillRect(mx, 234, mw, 32)
    // T-1 Riverfront band
    c.fillStyle = '#174852'
    c.fillRect(mx, 266, mw, 44)

    // West Enoden rail corridor
    c.fillStyle = '#151f33'
    c.fillRect(mx, 84, 54, 226)
    c.strokeStyle = '#97b2d4'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(mx + 20, 86); c.lineTo(mx + 20, 308)
    c.moveTo(mx + 34, 86); c.lineTo(mx + 34, 308)
    c.stroke()

    // Bridges & north ramps
    c.fillStyle = '#c9a66b'
    c.fillRect(mx + 104, 148, 22, 22) // Tsukimizaka slope
    c.fillRect(mx + 334, 148, 18, 22) // Stair alley
    c.fillRect(mx + 96, 232, 24, 36)  // Stone bridge 1
    c.fillRect(mx + 348, 232, 24, 36) // Wood bridge 2

    // Tier labels on right edge
    c.font = 'bold 17px "Yu Gothic","Microsoft YaHei",sans-serif'
    c.textAlign = 'right'
    c.fillStyle = '#d3caff'
    c.fillText('T+1 月见丘', mx + mw - 12, 110)
    c.fillStyle = '#d7e9ff'
    c.fillText('T0 月见本通', mx + mw - 12, 194)
    c.fillStyle = '#a4f0e8'
    c.fillText('T-1 月见川', mx + mw - 12, 289)

    // Highlight the active hub with a red 現在地 marker.
    const pinPos = {
      overlook: {x: mx + 172, y: 128, label: '展望台'},
      station: {x: mx + 68, y: 214, label: '月见坂站'},
      seaside: {x: mx + 8, y: 169, label: '海侧站台'},
      canal: {x: mx + 114, y: 274, label: '1号石桥'}
    }
    for (const hub of SIGNPOST_HUBS) {
      const p = pinPos[hub.id]
      const isHere = hub.id === activeHub.id
      if (isHere) {
        c.fillStyle = '#ff4b5c44'
        c.beginPath()
        c.arc(p.x, p.y, 20, 0, PI * 2)
        c.fill()
      }
      c.fillStyle = isHere ? '#ff4655' : '#ffd278'
      c.beginPath()
      c.arc(p.x, p.y, isHere ? 10 : 7, 0, PI * 2)
      c.fill()
      c.strokeStyle = '#ffffff'
      c.lineWidth = 2
      c.stroke()

      c.textAlign = 'left'
      c.font = isHere ? 'bold 17px "Yu Gothic","Microsoft YaHei",sans-serif' : '15px "Yu Gothic","Microsoft YaHei",sans-serif'
      c.fillStyle = isHere ? '#ff9ea7' : '#ffe9b8'
      c.fillText(isHere ? '現在地 · ' + p.label : p.label, p.x + 15, p.y + 1)
    }

    // Bottom prompt bar
    c.fillStyle = '#132340'
    c.fillRect(14, 322, 484, 48)
    c.textAlign = 'center'
    c.fillStyle = '#ffe0a2'
    c.font = 'bold 20px "Yu Gothic","Microsoft YaHei",sans-serif'
    c.fillText('按 E / 点击 · 跨片区快传至其他枢纽', 256, 346)
  })
}

export function createSignposts({objects, home}) {
  const obj = shapes(objects)
  const targets = []

  for (const hub of SIGNPOST_HUBS) {
    const {x, y, z} = hub.signPos
    const yaw = hub.signYaw
    const cY = cos(yaw), sY = sin(yaw)

    const toW = (lx, ly, lz) => ({
      x: x + cY * lx + sY * lz,
      y: y + ly,
      z: z - sY * lx + cY * lz
    })
    const lBox = (lx, ly, lz, w, h, d, rgb, rx = 0, ry = 0, rz = 0) => {
      const p = toW(lx, ly, lz)
      obj.box(p.x, p.y, p.z, w, h, d, rgb, rx, yaw + ry, rz)
    }

    // Cut-stone plinth anchored cleanly below surface
    lBox(0, .06, 0, 1.14, .22, .34, stoneBase)
    // Twin dark iron posts
    for (const px of [-.47, .47]) {
      lBox(px, 1.16, 0, .075, 2.22, .075, ironDark)
      lBox(px, .22, 0, .12, .12, .12, ironMid)
    }
    // Lower cross-bar & dark steel backlit display housing (0.96m x 0.78m x 0.10m)
    lBox(0, .86, 0, .94, .06, .06, ironDark)
    lBox(0, 1.48, 0, .98, .78, .10, ironDark)
    lBox(0, 1.48, 0, .92, .72, .106, ironMid)

    // Traditional pitched cedar rain roof (切妻屋根) shielding the guide map
    lBox(0, 2.19, 0, 1.24, .07, .12, cedarDark)
    lBox(0, 2.13, .19, 1.26, .05, .44, roofSlate, .30, 0, 0)
    lBox(0, 2.13, -.19, 1.26, .05, .44, roofSlate, -.30, 0, 0)
    lBox(0, 2.04, 0, 1.14, .06, .34, cedar)

    // Warm top downlight bar & gentle night-beacon glow sprite
    lBox(0, 1.94, .10, .78, .04, .07, warmLamp)
    lBox(0, 1.94, -.10, .78, .04, .07, warmLamp)
    const gp = toW(0, 1.92, .22)
    objects.add(makeGlowSprite(home, 0xffc870, gp.x, gp.y, gp.z, 2.6, .52))
    const gpBack = toW(0, 1.92, -.22)
    objects.add(makeGlowSprite(home, 0xffc870, gpBack.x, gpBack.y, gpBack.z, 2.2, .38))

    // Double-sided crisp backlit 3-tier town guide map so approaching from either side works cleanly
    const mapTex = makeGuideMapTexture(hub)
    const mapGeo = new T.PlaneGeometry(.88, .68)
    const mapMat = new T.MeshBasicMaterial({map: mapTex})

    const frontMesh = new T.Mesh(mapGeo, mapMat)
    const fp = toW(0, 1.48, .058)
    frontMesh.position.set(fp.x, fp.y, fp.z)
    frontMesh.rotation.y = yaw
    frontMesh.name = 'signpost-board-front:' + hub.id
    objects.add(frontMesh)

    const backMesh = new T.Mesh(mapGeo, mapMat)
    const bp = toW(0, 1.48, -.058)
    backMesh.position.set(bp.x, bp.y, bp.z)
    backMesh.rotation.y = yaw + PI
    backMesh.name = 'signpost-board-back:' + hub.id
    objects.add(backMesh)

    const tierCode = TIERS[hub.tier]?.code ?? 'T0'
    const outlineGroup = {children: [frontMesh, backMesh]}
    const target = {
      obj: outlineGroup,
      hubId: hub.id,
      hub,
      kind: 'signpost',
      use() {
        if (home?.openSignpost) home.openSignpost(hub)
        else home?.store?.announce?.(`街区案内板：${hub.name}（${tierCode}）`)
      }
    }
    targets.push({hubId: hub.id, hub, meshes: [frontMesh, backMesh], range: 4.2, target})
  }

  obj.finish()

  const raycaster = new T.Raycaster()
  const allMeshes = targets.flatMap(entry => entry.meshes)

  function pick(camera, x = 0, y = 0) {
    if (!allMeshes.length) return null
    objects.updateWorldMatrix(true, true)
    raycaster.setFromCamera({x, y}, camera)
    for (const hit of raycaster.intersectObjects(allMeshes, false)) {
      const entry = targets.find(t => t.meshes.includes(hit.object))
      if (entry && hit.distance <= entry.range) return entry.target
    }
    return null
  }

  return {hubs: SIGNPOST_HUBS, pick, targets}
}
