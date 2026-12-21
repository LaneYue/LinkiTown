import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {disposeTree} from './shop.js'
import {addContact,movingMaterial} from '../render/moving.js'

// Preserve the baked colors in classic. Lit parts start from the raw pigment.
function shapeBuilder(material) {
  const parts = []
  function add(geometry, color, x, y, z, angle = 0) {
    const mesh = geometry.index ? geometry.toNonIndexed() : geometry
    mesh.deleteAttribute('uv')
    mesh.rotateZ(angle)
    mesh.translate(x, y, z)
    const normals = mesh.attributes.normal
    const tint = new T.Color(color)
    const colors = new Float32Array(normals.count * 3)
    for (let i = 0; i < normals.count; i++) {
      const shade = material.isShaderMaterial ? 1 : .76 + .27 * normals.getY(i) + .17 * normals.getZ(i) - .12 * normals.getX(i)
      colors[i * 3] = tint.r * shade
      colors[i * 3 + 1] = tint.g * shade
      colors[i * 3 + 2] = tint.b * shade + (material.isShaderMaterial ? 0 : .025)
    }
    mesh.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(mesh)
  }
  function box(x, y, z, w, h, d, color, angle = 0) {
    add(new RoundedBoxGeometry(w, h, d, 1, .018), color, x, y, z, angle)
  }
  function oval(x, y, z, rx, ry, rz, color, angle = 0) {
    add(new T.SphereGeometry(1, 16, 12).scale(rx, ry, rz), color, x, y, z, angle)
  }
  function join(parent, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(mergeGeometries(parts.splice(0)), material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  return {add, box, oval, join}
}

function makeLabel(name) {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 96
  const g = canvas.getContext('2d')
  g.fillStyle = '#142840'
  g.strokeStyle = '#ffe4ad'
  g.lineWidth = 5
  g.beginPath()
  g.roundRect(4, 4, 376, 78, 26)
  g.fill()
  g.stroke()
  g.fillStyle = '#fff4d9'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = 'bold 40px "Microsoft YaHei", sans-serif'
  g.fillText(name + ' · 交谈', 192, 44, 342)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return new T.Mesh(new T.PlaneGeometry(.9, .225),
    new T.MeshBasicMaterial({map, transparent: true, depthWrite: false, side: T.DoubleSide}))
}

export function createResidentModel({id, name, coat}, environment) {
  const root = new T.Group()
  root.name = id
  const ink = 0x26203a, hair = 0x492e43, skin = 0xffd2ac, teal = 0x24716c
  const ivory = 0xffedc3, red = 0xc34b42, leather = 0x794138, brass = 0xffce69
  const {add, box, oval, join} = shapeBuilder(movingMaterial(environment))
  for (const s of [-1, 1]) {
    const x = s * .119
    box(x, .425, 0, .144, .5, .16, ink)
    box(x, .204, 0, .169, .24, .19, red)
    box(x, .304, 0, .18, .037, .204, leather)
    box(x, .093, .04, .18, .123, .282, red)
    box(x, .03, .04, .19, .055, .295, ink)
  }
  join(root)
  const torso = new T.Group()
  root.add(torso)
  add(new T.CylinderGeometry(.204, .307, .62, 16).scale(1, 1, .76), coat, 0, .846, 0)
  add(new T.CylinderGeometry(.313, .316, .049, 16).scale(1, 1, .76), ivory, 0, .599, 0)
  oval(0, 1.125, 0, .26, .104, .18, coat)
  box(0, 1.168, .04, .41, .115, .32, teal)
  for (let i = 0; i < 4; i++) oval(.011, 1.054 - i * .112, .164 + i * .014, .017, .017, .012, leather)
  box(0, .947, .204, .048, .643, .042, leather, .715)
  box(.212, .763, .198, .306, .231, .151, ink, .08)
  box(.212, .803, .224, .315, .165, .117, teal, .08)
  box(.212, .738, .288, .053, .067, .022, brass)
  box(.212, .83, .288, .115, .063, .012, ivory)
  for (const s of [-1, 1]) box(.212 + s * .025, .838, .296, .065, .009, .006, red, s * .55)
  box(.284, .933, .033, .155, .416, .18, coat, .16)
  oval(.323, .75, .103, .083, .09, .085, leather)
  join(torso)

  // The raised arm rotates around its shoulder. The elbow is bent toward the street.
  box(0, -.146, 0, .161, .344, .188, coat)
  box(-.042, -.328, .045, .155, .241, .162, coat, -.31)
  box(-.071, -.425, .066, .16, .052, .17, ivory, -.31)
  oval(-.1, -.507, .09, .076, .098, .078, leather, -.31)
  const arm = join(torso, -.239, 1.088, 0)

  oval(0, .058, -.027, .35, .373, .322, coat)
  oval(0, .018, .078, .31, .32, .262, hair)
  oval(0, -.021, .152, .261, .256, .218, skin)
  for (const s of [-1, 1]) {
    oval(s * .248, -.044, .175, .055, .196, .097, hair, s * .13)
    oval(s * .167, -.09, .304, .046, .022, .015, 0xf08c76)
  }
  for (const [x, y, angle] of [[-.18,.142,-.64],[-.079,.156,-.5],[.049,.166,.43],[.159,.143,.7]]) {
    oval(x, y, .282, .079, .128, .053, hair, angle)
  }
  oval(0, .23, .15, .325, .093, .28, red)
  box(0, .302, .22, .11, .075, .033, ivory)
  box(0, .302, .24, .051, .04, .012, red)
  for (const s of [-1,1]) box(s * .022, -.115, .354, .057, .012, .01, leather, s * .24)
  const head = join(torso, 0, 1.426, 0)
  for (const s of [-1,1]) {
    oval(s * .105, 0, 0, .032, .05, .023, ink)
    oval(s * .105 - .008, .016, .022, .01, .012, .006, ivory)
  }
  const eyes = join(head, 0, -.012, .352)
  const parts = []
  root.traverse(node => { if (node.isMesh) parts.push(node) })
  addContact(root,environment,.91,.63,.005)
  const label = makeLabel(name)
  if (label) {
    label.position.y = 2.08
    root.add(label)
  }
  function update(time, near, reducedMotion) {
    const t = reducedMotion ? 0 : time
    torso.position.y = .008 * Math.sin(t * 2.3)
    head.rotation.z = near ? .075 : 0
    eyes.scale.y = t % 4.2 > 4.05 ? .12 : 1
    arm.rotation.z = near ? -2.19 + .17 * Math.sin(t * 4.6) : -.16
    if (label) label.visible = near
  }
  return {root, parts, label, update, dispose: () => disposeTree(root)}
}
