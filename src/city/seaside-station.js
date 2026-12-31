import * as T from 'three'
import {createBatches, palette} from '../render/instances.js'
import {createMeshBuilder} from '../render/mesh-builder.js'
import {GROUND_PALETTE, makeAshlarFlagstoneTexture, makeTactilePavingTexture} from './ground-textures.js'
import {createWetMaterial} from './wet-shader.js'

export const SEASIDE_PLATFORM = Object.freeze({minX:-23.95, maxX:-19.04, minZ:-31, maxZ:1, topY:.155})
export const SEASIDE_CANOPY_ROOF = Object.freeze({minX:-23.3, maxX:-19.55, minZ:-23, maxZ:-3, topY:3.84})
// Mirror the same two-car consist in both directions. Door positions are measured from each car centre.
export const CAR_CENTRES = Object.freeze([-6.1,6.1])
export const DOOR_OFFSET = 2.05

const posts = [-22.7,-18.9,-15,-11,-7,-3.3]
const benches = [-20.8,-13,-9]
const lamps = [-28.7,-1.38]
const booth = [-23.24,-6.71,-21.78,-3.44]
export const STATION_BLOCKS = Object.freeze([
  booth,
  ...lamps.map(z=>[-22.96,z-.06,-22.84,z+.06]),
  ...posts.map(z=>[-23.07,z-.17,-22.73,z+.17]),
  ...benches.map(z=>[-23,z-1.25,-22.25,z+1.25])
])

const wood=GROUND_PALETTE.cedarWarmHex, trim=GROUND_PALETTE.cedarDarkHex
const slate=0x3c536c, steel=0x314354, cream=0xf0e6c8, green=0x1f6957
const glass=0x64888e, amber=0xffd994, lamp=0xfff0c9, stone=0x687080
const tags=palette({wood:[wood,trim], iron:[slate,steel,green], stone:[stone], glass:[glass], strip:[amber], bulb:[lamp]})

function board(jp,en){
  if(typeof document==='undefined')return new T.Texture()
  const c=document.createElement('canvas')
  c.width=512;c.height=128
  const p=c.getContext('2d')
  p.fillStyle='#1b5745';p.fillRect(0,0,512,128)
  p.fillStyle='#f9edc2';p.textAlign='center'
  p.font='bold 58px "Yu Gothic","Microsoft YaHei",sans-serif'
  p.fillText(jp,256,65)
  p.font='bold 31px Arial,sans-serif'
  p.fillText(en,256,111)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}

export function createSeasideStation({ground,objects,home,signMat}){
  const {add,finish}=createBatches(objects,home.environment,{tags})
  const box=add(new T.BoxGeometry())
  const round=add(new T.CylinderGeometry(1,1,1,20))
  const craft=createMeshBuilder(objects,home.environment,{tags,cellSize:64,clock:home.clock})
  const p=SEASIDE_PLATFORM,c=SEASIDE_CANOPY_ROOF
  const run=p.maxZ-p.minZ,mid=(p.minZ+p.maxZ)/2,width=p.maxX-p.minX
  const span=c.maxZ-c.minZ,center=(c.minZ+c.maxZ)/2,ridge=(c.minX+c.maxX)/2
  const plane=(group,material,x,y,z,w,h,rx=0,ry=0)=>{
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),material)
    mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,0)
    group.add(mesh)
    return mesh
  }
  function paving(material,x,y,w,spacing){
    const tile=plane(ground,material,x,y,mid,w,run,-Math.PI/2)
    const uv=tile.geometry.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/spacing,uv.getY(i)*run/spacing)
  }
  const x=(p.minX+p.maxX)/2
  box(x,-.15,mid,width,.596,run,stone)
  paving(createWetMaterial(home,makeAshlarFlagstoneTexture({tone:'plaza'}),true),x,p.topY,width,4.8)
  // The wet pavement shader desaturates bright markings to white in sunlight.
  const studs=new T.MeshBasicMaterial({map:makeTactilePavingTexture(),polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  paving(studs,-19.85,p.topY+.004,.32,.64)
  box(-19.28,p.topY,mid,.09,.012,run,cream)
  for(let z=p.minZ+.5;z<p.maxZ;z++)box(-19.13,.102,z,.18,.123,.988,0xa8aea7)
  // Keep the yellow studs continuous and the centre clear for alighting.
  for(const car of CAR_CENTRES)for(const door of [-1,1]){
    const z=mid+car+door*DOOR_OFFSET
    box(-19.47,p.topY+.005,z,.167,.008,1.43,green)
    for(const s of [-1,1]){
      box(-20.59,p.topY+.005,z+s*.784,.96,.009,.049,cream)
      box(-21.052,p.topY+.005,z+s*.92,.043,.009,.293,cream)
      box(-20.29,p.topY+.005,z+s*.972,.352,.009,.242,green)
      for(const k of [-1,1])box(-20.278,p.topY+.012,z+s*.972+k*.038,.127,.006,.028,cream,0,k*.645)
    }
  }
  box(-22.115,p.topY+.003,-14.67,.08,.009,15.49,steel)

  // Cantilevered cedar trusses keep the boarding aisle free of columns.
  for(const z of posts){
    craft.bevelBox(-22.9,.343,z,.34,.39,.34,{color:stone,bevel:.036})
    box(-22.9,1.79,z,.19,2.74,.19,wood)
    for(const y of [.61,2.82])box(-22.9,y,z,.208,.12,.21,green)
    box(ridge,3.02,z,3.56,.17,.17,wood)
    box(-22.12,2.63,z,1.55,.115,.126,wood,0,0,.44)
    box(ridge,3.32,z,.11,.56,.11,wood)
    for(const side of [-1,1])box(ridge+side*.9,3.34,z,1.89,.117,.15,wood,0,0,-side*.29)
  }
  for(const side of [-1,1]){
    const eave=ridge+side*1.815
    box(ridge+side*.933,3.448,center,1.92,.129,span,slate,0,0,-side*.29)
    box(eave,3.106,center,.11,.193,span,steel)
    box(eave,3.00,center,.087,.034,span,cream)
    box(eave+side*.11,3.073,center,.15,.067,span,green)
    box(eave+side*.17,3.14,center,.03,.083,span,green)
    for(let z=c.minZ+.18;z<c.maxZ;z+=.495){
      box(ridge+side*.934,3.526,z,1.92,.03,.035,steel,0,0,-side*.29)
    }
  }
  // Downspouts and drain covers hug the seaward column feet, away from the platform edge.
  for(const z of [posts[0],posts[3],posts.at(-1)]){
    const pipe=-23.039
    box(-23.29,3.03,z,.188,.161,.178,steel)
    box(-23.17,2.907,z,.12,.39,.11,green,0,0,.79)
    round(pipe,1.537,z,.054,2.52,.054,green)
    for(const h of [.54,1.99,2.755])box(pipe,h,z,.148,.05,.145,steel)
    box(-23.137,.168,z,.32,.021,.376,steel)
    for(let k=-2;k<=2;k++)box(-23.201,.183,z+k*.063,.18,.012,.024,0x161f2a)
  }
  box(ridge,c.topY-.066,center,.252,.132,span,steel)
  for(const z of [-20.8,-17,-13,-9,-5]){
    for(const s of [-1,1])box(-21.27,3.46,z+s*.594,.035,.39,.035,steel)
    box(-21.27,3.24,z,.251,.134,1.68,steel)
    box(-21.27,3.143,z,.181,.072,1.59,lamp)
  }
  for(const z of benches){
    for(let i=0;i<5;i++){
      craft.bevelBox(-22.78+i*.114,.603,z,.108,.063,2.5,{color:wood,bevel:.01})
      if(i<4)box(-22.86-i*.024,.77+i*.115,z,.06,.097,2.5,wood,0,0,.2)
    }
    for(const k of [-1,1]){
      const lip=z+k*1.04
      box(-22.57,.37,lip,.402,.42,.075,green)
      box(-22.56,.52,lip,.596,.112,.082,steel)
      box(-22.89,.848,lip,.083,.77,.09,green,0,0,.20)
      box(-22.37,.678,lip,.046,.216,.058,green)
      box(-22.56,.8,lip,.55,.063,.074,green)
    }
  }

  // Reuse the old station's painted nameboard on the approach and track sides.
  const aisle=-20.91
  for(const s of [-1,1]){
    box(aisle+s*.783,2.95,-3.221,.054,.19,.082,steel)
    box(-19.65,2.95,-5+s*.981,.057,.368,.051,steel)
  }
  box(aisle,2.566,-3.16,1.96,.632,.089,trim)
  box(-19.65,2.465,-5,.09,.672,2.426,green)
  box(-22.87,1.859,-16.95,.12,.85,3.16,trim)
  if(signMat){
    plane(objects,signMat,aisle,2.566,-3.11,1.89,.566)
    for(const side of [-1,1])plane(objects,signMat,-19.65+side*.05,2.465,-5,2.346,.618,0,side*Math.PI/2)
    plane(objects,signMat,-22.802,1.86,-16.95,3.04,.764,0,Math.PI/2)
  }
  const exit=new T.MeshBasicMaterial({map:board('↑ 海岸歩道','SEAFRONT WALK')})
  plane(objects,exit,aisle,2.566,-3.21,1.89,.566,0,Math.PI)
  for(const z of [-18.31,-15.59])box(-22.87,2.617,z,.045,.72,.045,steel)

  // Booth, opening, luggage ledge, sliding window and ticket dispenser.
  const [x0,z0,x1,z1]=booth,bx=(x0+x1)/2,bz=(z0+z1)/2
  box(bx,1.434,bz,x1-x0-.28,2.55,z1-z0-.12,cream)
  box(bx,.628,bz,1.254,.944,3.218,green)
  for(const z of [z0+.08,z1-.08,bz+.68,bz-.68])box(-21.922,1.426,z,.125,2.52,.125,wood)
  box(-21.888,1.672,bz,.088,.976,1.25,trim)
  box(-21.831,1.677,bz,.03,.83,1.16,lamp)
  box(-21.808,1.667,bz,.025,.85,.045,trim)
  box(-21.808,1.855,bz,.024,.048,1.2,trim)
  box(-21.935,1.164,bz,.31,.063,1.49,wood)
  box(-21.911,2.437,bz,.11,.426,1.544,wood)
  plane(objects,new T.MeshBasicMaterial({map:board('きっぷうりば','T I C K E T S')}),-21.85,2.437,bz,1.47,.365,0,Math.PI/2)
  box(bx,1.72,z1-.048,1,.82,.045,trim)
  for(const k of [-1,1])box(bx+.232*k,1.72,z1-.021,.417,.732,.02,glass)
  for(let z=z0+.21;z<z1-.12;z+=.18)box(-21.878,.64,z,.026,.928,.022,wood)
  const machine=bz+1.13
  box(-21.923,.949,machine,.258,1.56,.602,steel)
  box(-21.792,1.391,machine,.024,.356,.468,glass)
  box(-21.79,1.619,machine,.02,.067,.452,lamp)
  box(-21.796,.853,machine,.019,.117,.36,0x121b21)
  box(-21.789,1.09,machine,.017,.08,.155,0x91c2bf)
  box(-21.779,1.568,machine,.018,.038,.483,green)
  for(let i=0;i<3;i++){
    box(-21.777,1.487-i*.095,machine+.053,.009,.039,.279,i===0?lamp:cream)
    box(-21.777,1.487-i*.095,machine-.148,.009,.039,.082,i===0?0xe09b56:green)
  }
  box(-21.774,1.067,machine+.163,.016,.079,.073,0xef735b)
  box(-21.803,.784,machine,.082,.035,.397,green)
  for(const z of lamps){
    round(-22.9,1.675,z,.051,3.04,.051,steel)
    round(-22.9,3.26,z,.181,.338,.181,lamp)
    round(-22.9,3.47,z,.239,.075,.239,green)
  }
  finish()
  craft.finish()
}
