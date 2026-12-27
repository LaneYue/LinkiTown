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
  function profile(x, z, rings, depth, color) {
    const shape = new T.LatheGeometry(rings.map(([r, y]) => new T.Vector2(r, y)), 24)
    add(shape.scale(1, 1, depth), color, x, 0, z)
  }
  function cord(points, radius, color) {
    const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)))
    add(new T.TubeGeometry(path, points.length * 3, radius, 6), color, 0, 0, 0)
  }
  function join(parent, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(mergeGeometries(parts.splice(0)), material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  return {box, oval, profile, cord, join}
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
  const {box, oval, profile, cord, join} = shapeBuilder(movingMaterial(environment))
  for (const s of [-1, 1]) {
    const x = s * .119
    profile(x, 0, [[.064,.17],[.078,.44],[.087,.66]], 1.1, ink)
    profile(x, 0, [[.085,.076],[.078,.154],[.095,.31],[.07,.315]], 1.04, red)
    profile(x, 0, [[.094,.282],[.1,.29],[.1,.316],[.069,.316]], 1.04, leather)
    box(x + s * .093, .308, -.015, .021, .075, .045, brass)
    oval(x, .1, .051, .093, .074, .147, red)
    profile(x, .05, [[0,0],[.087,0],[.099,.018],[.098,.053],[.086,.064],[0,.064]], 1.58, ink)
    profile(x, .05, [[.099,.042],[.099,.055],[.095,.06]], 1.58, leather)
  }
  join(root)
  const torso = new T.Group()
  root.add(torso)
  profile(0, 0, [[0,.542],[.304,.542],[.319,.558],[.311,.61],[.232,.938],
    [.246,1.057],[.237,1.113],[.176,1.179],[0,1.19]], .79, coat)
  profile(0, 0, [[.318,.573],[.315,.601]], .79, ivory)
  profile(0, 0, [[.235,1.104],[.253,1.146],[.215,1.193],[0,1.207]], .87, teal)
  cord([[-.017,.552,.249],[-.017,.7,.229],[-.017,.936,.19],[-.017,1.105,.196]], .006, 0xc47330)
  for (const [y,z] of [[1.058,.196],[.935,.186],[.812,.211],[.688,.233]]) {
    oval(.013, y, z, .016, .016, .009, leather)
    oval(.013, y, z+.007, .009, .009, .005, brass)
  }
  cord([[-.22,.775,.135],[-.18,.752,.166],[-.11,.732,.209]], .012, 0xd78a30)
  // Continue the strap over the shoulder and around the back to the same satchel.
  const strap=[[-.206,1.12,.115],[-.164,1.057,.167],[-.048,.963,.201],[.074,.861,.205],
    [.177,.782,.185],[.276,.753,.112],[.263,.776,-.081],[.167,.84,-.177],
    [-.026,.97,-.199],[-.189,1.092,-.136],[-.208,1.158,-.036],[-.206,1.12,.115]]
  cord(strap,.024,leather)
  cord(strap.map(([x,y,z])=>[x+.015,y+.01,z]),.007,brass)
  box(-.127,1.022,.206,.069,.043,.012,brass,.715)
  box(-.127,1.022,.214,.049,.024,.008,leather,.715)
  box(.212, .763, .198, .306, .231, .151, ink, .08)
  box(.215,.909,.205,.224,.118,.013,ivory,.2)
  box(.28,.947,.214,.034,.029,.006,red,.2)
  for (const y of [.918,.934]) box(.192,y,.214,.094,.004,.004,leather,.2)
  box(.212, .803, .224, .315, .165, .117, teal, .08)
  cord([[.068,.755,.279],[.083,.72,.284],[.325,.739,.284],[.36,.769,.277]],.006,ivory)
  box(.212, .738, .288, .053, .067, .022, brass)
  box(.212, .83, .288, .115, .063, .012, ivory)
  for (const s of [-1, 1]) box(.212 + s * .025, .838, .296, .065, .009, .006, red, s * .55)
  oval(.27,1.01,.012,.089,.174,.104,coat,.34)
  oval(.324,.881,.058,.088,.134,.103,coat,.22)
  oval(.335,.827,.088,.09,.042,.099,ivory,.22)
  oval(.349,.77,.12,.066,.079,.073,leather)
  join(torso)

  // The raised arm rotates around its shoulder. The elbow is bent toward the street.
  oval(-.011,-.103,0,.097,.204,.103,coat,-.13)
  oval(-.049,-.312,.045,.085,.155,.098,coat,-.31)
  oval(-.082,-.406,.066,.088,.047,.095,ivory,-.31)
  oval(-.1, -.507, .09, .076, .098, .078, leather, -.31)
  oval(-.042,-.49,.137,.041,.057,.04,leather,-.62)
  const arm = join(torso, -.239, 1.088, 0)

  oval(0, .058, -.027, .35, .373, .322, coat)
  cord([[-.188,-.203,.14],[-.31,-.083,.102],[-.317,.1,.114],
    [0,.339,.167],[.317,.1,.114],[.31,-.083,.102],[.188,-.203,.14]],.023,ivory)
  oval(0, .018, .078, .31, .32, .262, hair)
  oval(0, -.021, .152, .261, .256, .218, skin)
  for (const s of [-1, 1]) {
    oval(s * .248, -.044, .175, .055, .196, .097, hair, s * .13)
    oval(s * .167, -.09, .304, .046, .022, .015, 0xf08c76)
  }
  for (const [x, y, angle] of [[-.18,.142,-.64],[-.079,.156,-.5],[.049,.166,.43],[.159,.143,.7]]) {
    oval(x, y, .282, .079, .128, .053, hair, angle)
  }
  oval(0,.267,.13,.305,.112,.217,red)
  oval(0,.216,.262,.32,.033,.202,0x843034)
  oval(0,.227,.263,.316,.032,.199,red)
  box(0,.301,.339,.117,.073,.018,ivory)
  for (const s of [-1,1]) box(s*.025,.311,.35,.066,.009,.006,red,s*.55)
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
  let greeting = 0, previous
  function update(time, near, reducedMotion) {
    const t = reducedMotion ? 0 : time
    const target = near ? 1 : 0
    greeting = reducedMotion || previous === undefined || time <= previous ?
      target : T.MathUtils.damp(greeting, target, 9, time - previous)
    previous = time
    torso.position.y = .008 * Math.sin(t * 2.3)
    head.rotation.z = .075 * greeting
    eyes.scale.y = t % 4.2 > 4.05 ? .12 : 1
    arm.rotation.z = -.16 + greeting * (-2.03 + .17 * Math.sin(t * 4.6))
    if (label) label.visible = near
  }
  return {root, parts, label, update, dispose: () => disposeTree(root)}
}
