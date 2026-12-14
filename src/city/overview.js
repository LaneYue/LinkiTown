import * as T from 'three'
import {SIDE} from './shop.js'

const home = {id: 'tsukimi', lot: 0, name: '月见便利店'}
const colors = [0x628583, 0x7f625e, 0x606d91, 0x766584]
export const overviewDirection = new T.Vector3(.22, .76, 1).normalize()

export function overviewShops(catalog) {
  return [home, ...catalog.map(({meta}) => meta).sort((a, b) => a.lot - b.lot)]
}

export function entryShop(catalog, requested) {
  return overviewShops(catalog).find(shop => shop.id === requested)?.id ?? null
}

// Fit box corners in camera space; horizontal and vertical FOV both matter.
export function overviewFrame(bounds, fov, aspect, direction = overviewDirection) {
  const target = bounds.getCenter(new T.Vector3())
  const back = direction.clone().normalize()
  const right = new T.Vector3(0, 1, 0).cross(back).normalize()
  const up = back.clone().cross(right)
  const vertical = Math.tan(T.MathUtils.degToRad(fov / 2))
  const horizontal = vertical * aspect
  let distance = 0
  for (const x of [bounds.min.x, bounds.max.x]) {
    for (const y of [bounds.min.y, bounds.max.y]) {
      for (const z of [bounds.min.z, bounds.max.z]) {
        const corner = new T.Vector3(x, y, z).sub(target)
        distance = Math.max(distance, corner.dot(back) + Math.max(
          Math.abs(corner.dot(right)) / horizontal,
          Math.abs(corner.dot(up)) / vertical
        ) / .84)
      }
    }
  }
  return {target, distance: distance + .5}
}

// Only public shop metadata goes into this scene. No shop factory, scripts,
// audio or colliders are instantiated by the overview.
export function createTownOverview(catalog) {
  const shops = overviewShops(catalog)
  const last = shops.at(-1).lot
  const scene = new T.Scene()
  const materials = new Map()
  const geometry = new T.BoxGeometry(1, 1, 1)
  const signGeometry = new T.PlaneGeometry(9.6, .75)
  const signs = []
  function sign(building, name, y) {
    if (typeof document === 'undefined') return
    const canvas = document.createElement('canvas')
    canvas.width = 384
    canvas.height = 32
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#172442'
    ctx.fillRect(0, 0, 384, 32)
    ctx.font = '600 24px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#fff0d1'
    ctx.fillText(name, 192, 17, 366)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    const material = new T.MeshBasicMaterial({map})
    const mesh = new T.Mesh(signGeometry, material)
    mesh.position.set(0, y, .5)
    building.add(mesh)
    signs.push(material)
  }
  function box(parent, x, y, z, w, h, d, color) {
    if (!materials.has(color)) materials.set(color, new T.MeshBasicMaterial({color}))
    const mesh = new T.Mesh(geometry, materials.get(color))
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    parent.add(mesh)
  }
  const span = (last + 1) * SIDE, center = last * SIDE / 2
  box(scene, center, -.42, 0, span, .8, SIDE, 0x273650)
  box(scene, center, .01, 5.2, span, .1, 5.6, 0x354563)
  box(scene, center, .1, .6, span, .24, 4, 0x526585)
  box(scene, center, .04, 3.05, span, .04, .1, 0x8393ab)
  for (let lot = 0; lot <= last; lot++) {
    const x = lot * SIDE
    box(scene, x, .072, 5.45, 4.2, .035, .11, 0xc6a670)
    box(scene, x + 6.4, 1.72, 2.2, .13, 3.2, .13, 0x99aac1)
    box(scene, x + 6.4, 3.38, 2.2, .48, .15, .48, 0xffdda5)
  }
  for (const shop of shops) {
    const building = new T.Group()
    building.name = shop.id
    building.position.x = shop.lot * SIDE
    scene.add(building)
    const height = shop.lot === 0 ? 3.1 : 3.4 + (shop.lot % 3) * .36
    const front = colors[shop.lot % colors.length]
    box(building, 0, height / 2, -3.3, 11.7, height, 7, 0x35435e)
    box(building, 0, height / 2, .22, 11.7, height, .15, front)
    box(building, 0, height + .07, -3.3, 12.1, .28, 7.35, 0x25334d)
    box(building, 0, height - .65, .36, 11.65, .7, .23, front)
    box(building, 0, height - 1.06, .53, 11.7, .13, .56, 0xffd8a0)
    sign(building, shop.name, height - .61)
    for (const side of [-1, 1]) {
      box(building, side * 3.43, 1.2, .35, 3.7, 1.62, .12, 0xe6b67e)
      box(building, side * 3.43, 1.2, .44, .09, 1.62, .07, 0x34435b)
    }
    box(building, 0, 1.14, .37, 1.8, 2.05, .11, 0x273454)
    box(building, .55, 1.04, .45, .13, .39, .05, 0xffd38d)
  }
  const bounds = new T.Box3().setFromObject(scene)
  return {scene, bounds, shops, dispose() {
    scene.clear()
    geometry.dispose()
    signGeometry.dispose()
    for (const material of signs) { material.map.dispose(); material.dispose() }
    for (const material of materials.values()) material.dispose()
  }}
}
