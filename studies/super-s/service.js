import * as T from 'three'
import {parts,paint,seeded} from './parts.js'
import {panel} from './facade.js'
import {addBreak} from './break.js'
import {addImpact} from './impact.js'

// Local origin at the foot of the dock. +Z faces the yard, +X points right in the reference.
export const dockX=6.63
export const yardPoint=(x,y,z)=>[dockX-x,y-.12,-15.5-z]
function dockSpace(parent){
  const local=new T.Group()
  local.position.set(...yardPoint(0,0,0))
  local.rotation.y=Math.PI
  parent.add(local)
  return local
}

const slate=0x595e62,steel=0x858888,edge=0x484748,concrete=0xb0b1ae
function finish(color,seed){
  const rand=seeded(seed)
  const map=paint(512,512,(c,w,h)=>{
    const img=c.createImageData(w,h),data=img.data
    for(let i=0;i<w*h;i++){
      const n=245+(rand()+rand()-1)*13
      data.set([n,n,n,255],4*i)
    }
    c.putImageData(img,0,0)
    const grime=c.createLinearGradient(0,0,0,h)
    grime.addColorStop(0,'#392e2528');grime.addColorStop(.12,'#392e2500')
    grime.addColorStop(.74,'#392e2500');grime.addColorStop(1,'#2f282241')
    c.fillStyle=grime;c.fillRect(0,0,w,h)
    for(let i=0;i<140;i++){
      c.fillStyle=i%2?'#efeddf0c':'#2722170b'
      c.fillRect(rand()*w,h,rand()*6,-(rand()**2)*90)
    }
  })
  return new T.MeshStandardMaterial({color,map,roughness:.84})
}

export function addService(group){
  yardEquipment(group)
  const dock=dockSpace(group)
  const {box,rod,mat}=parts(dock),slab=panel(dock)
  const brushed=mat(0xaaa9a2,{metalness:.34,roughness:.46})
  const wall=finish(0x7b655b,63),base=finish(0xc1c2bd,75)
  // Nine facing slabs under the steel nosing and four back wall panels.
  box(0,.412,-.867,6.7,.824,1.586,edge)
  for(let i=-4;i<=4;i++)slab(i*6.7/9,.412,-.039,6.7/9-.007,.824,.078,base,.105)
  slab(0,.841,-.82,6.72,.035,1.67,slate,.14)
  box(0,.837,.018,6.7,.037,.019,brushed)
  box(0,.812,.009,6.7,.012,.015,edge)
  for(let i=-9;i<=9;i++)rod([i*.35,.837,.028],[i*.35,.837,.03],.006,slate,8)
  for(const d of [.055,.109,.163])box(0,.86,d-.23,6.66,.003,.014,edge)
  for(const i of [-1.5,-.5,.5,1.5])slab(1.675*i,2.045,-1.73,1.674,2.438,.14,wall,.125)
  for(const x of [-1.675,0,1.675])box(x,2.045,-1.654,.039,2.432,.015,0x625046)
  box(0,.894,-1.64,6.7,.078,.048,0x403831)
  for(const s of [-1,1]){
    const x=s*3.48
    slab(x,1.636,0,.26,3.27,.10,steel,.14)
    box(x+s*.122,1.63,.051,.014,3.26,.005,slate)
    box(x,.05,.003,.263,.1,.102,slate)
  }
  addImpact(dock)
  addBreak(dock)
  // Clear span for deliveries under the awning.
  for(const x of [-5.94,5.94]){
    for(const z of x<0?[.12,3.19]:[3.19]){
      slab(x,1.84,z,.157,3.68,.157,steel)
      box(x,.064,z,.263,.128,.263,concrete)
      box(x,.143,z,.229,.03,.229,slate)
      for(const dx of [-.09,.09])for(const dz of [-.09,.09]){
        rod([x+dx,.158,z+dz],[x+dx,.181,z+dz],.012,brushed,6)
      }
    }
    rod([x-.122,.065,3.296],[x-.122,3.77,3.296],.041,slate)
    for(const h of [.28,2.6,3.28])box(x-.078,h,3.276,.18,.029,.038,brushed)
    rod([x-.122,.066,3.296],[x-.122,.056,3.439],.042,slate)
  }
}

// Separate only the roof over the recess so the cutaway never hides its side walls.
export function addCanopy(group){
  const local=dockSpace(group)
  const {box,rod,mat}=parts(local),slab=panel(local)
  const lamp=mat(0xf2f5ef,{emissive:0xfffdf6,emissiveIntensity:2.6})
  slab(0,3.365,-.76,7.22,.21,1.866,steel)
  slab(0,3.222,-.844,6.7,.085,1.688,0x665d58)
  box(0,3.244,.112,7.22,.033,.122,edge)
  for(const x of [-1.42,1.42]){
    box(x,3.159,-.95,.766,.048,.188,edge)
    box(x,3.13,-.95,.716,.017,.158,0xaaa59a)
  }
  const slope=[.024,0,0]
  slab(0,3.973,1.69,12.7,.055,3.51,slate,.33).rotation.x=.024
  for(let i=-50;i<=50;i++)box(i*.126,3.968,1.69,.064,.148,3.51,steel,slope)
  for(const z of [.12,1.84,3.19]){
    const y=3.764-(z-1.69)*.024
    box(0,y,z,12.62,.236,.082,steel)
    for(const d of [-.118,.118])box(0,y+d,z,12.62,.021,.179,slate)
  }
  for(const x of [-5.94,-3.7,-1.28,1.12,3.55,5.94]){
    box(x,3.568,1.70,.117,.228,3.31,slate)
    box(x,3.464,1.62,.22,.072,3.31,0xb8baba)
    for(const z of [.78,2.35]){
      box(x,3.419,z,.186,.025,1.46,0xcdcdca)
      for(const dz of [-.711,.711])box(x,3.39,z+dz,.153,.054,.045,steel)
      for(const dx of [-.04,.04])rod([x+dx,3.388,z-.692],[x+dx,3.388,z+.692],.016,lamp)
    }
  }
  box(0,3.884,3.463,12.78,.194,.051,steel)
  box(0,3.782,3.372,12.78,.024,.225,slate)
  for(const s of [-1,1])box(s*6.35,3.971,1.68,.051,.162,3.55,slate,slope)
}

function yardEquipment(group){
  const {box,rod,mesh,mat}=parts(group)
  const metal=mat(0x969d9e,{metalness:.28,roughness:.46})
  const dark=0x373e46,slate=0x56616a,white=0xd7d8ce
  // Refrigeration condensers with individual fan guards and wall conduits.
  const ring=new T.TorusGeometry(.286,.009,5,32)
  for(const x of [-6.55,-5.25,-3.95]){
    for(const d of [-.38,.38])box(x+d,-.045,-16.17,.16,.15,.86,0x918f88)
    box(x,.823,-16.17,1.12,1.586,.644,white)
    box(x+.301,.823,-16.496,.009,1.55,.014,metal)
    for(const y of [.462,1.19]){
      rod([x-.148,y,-16.49],[x-.148,y,-16.515],.304,dark,32)
      for(let i=0;i<5;i++){
        const a=2*Math.PI*i/5
        box(x-.148+.152*Math.cos(a),y+.152*Math.sin(a),-16.521,.221,.11,.01,slate,[0,0,a+.26])
      }
      rod([x-.148,y,-16.52],[x-.148,y,-16.55],.071,metal,20)
      mesh(ring,x-.148,y,-16.553,metal)
      for(let i=-5;i<=5;i++){
        const d=.048*i,l=Math.sqrt(.286**2-d*d)
        box(x-.148,y+d,-16.553,l*2,.009,.009,metal)
      }
    }
    box(x+.419,1.416,-16.496,.171,.063,.018,0x367986)
    for(const d of [-.23,-.09]){
      rod([x+d,.18,-15.697],[x+d,2.098,-15.697],.043,white)
      rod([x+d,2.098,-15.697],[x+d,2.098,-15.5],.043,white)
    }
  }
  box(-8.24,1.21,-15.654,1.13,1.465,.309,metal)
  box(-8.24,1.21,-15.825,1.05,1.37,.047,0xbcb9ae)
  for(const y of [.64,.694,.748,.802])box(-8.24,y,-15.851,.72,.021,.018,slate)
  for(const x of [-8.5,-8.26,-8.02])rod([x,-.12,-15.647],[x,.495,-15.647],.042,slate)
  for(const x of [-10.65,-10.08]){
    rod([x,.17,-15.8],[x,5.99,-15.8],.029,metal)
    for(const y of [.65,2.69,4.73])rod([x,y,-15.8],[x,y,-15.5],.022,slate)
  }
  for(let i=0;i<17;i++)rod([-10.65,.35+.3*i,-15.8],[-10.08,.35+.3*i,-15.8],.019,metal)
}
