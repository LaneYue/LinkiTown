import * as T from 'three'
import {parts,paint,seeded} from './parts.js'
import {panel} from './facade.js'
import {addBreak} from './break.js'
import {addImpact} from './impact.js'

// Local origin at the foot of the dock. +Z faces the yard, +X points right in the reference.
export const dockX=6.63
export const yardPoint=(x,y,z)=>[dockX-x,y-.12,-15.5-z]
export const lampRows=[-5.64,-3.51,-1.10,1.15,3.46,5.64]
export const fixtures=[[.75,1.21],[2.28,1.21],[3.274,.238]]
export const lampHeight=3.367
function dockSpace(parent){
  const local=new T.Group()
  local.position.set(...yardPoint(0,0,0))
  local.rotation.y=Math.PI
  parent.add(local)
  return local
}

const slate=0x595e62,steel=0x858888,edge=0x484748,concrete=0xb0b1ae
function finish(color,metal){
  const rand=seeded(metal?63:75)
  const map=paint(512,512,(c,w,h)=>{
    const img=c.createImageData(w,h),data=img.data
    for(let i=0;i<w*h;i++){
      const n=244+(rand()+rand()-1)*(metal?16:32)
      data.set([n,n,n,255],4*i)
    }
    c.putImageData(img,0,0)
    if(metal){
      for(let i=0;i<360;i++){
        c.fillStyle=i%2?'#fffefc29':'#4741380b'
        c.fillRect(rand()*w,rand()*h,rand()*w*.45,1)
      }
      const fold=c.createLinearGradient(0,0,w,0)
      for(const [x,tint] of [[0,'#392e283a'],[.035,'#ffeed419'],[.25,'#8175680a'],[.95,'#776e6000'],[1,'#362d2530']])fold.addColorStop(x,tint)
      c.fillStyle=fold;c.fillRect(0,0,w,h)
    }
    const grime=c.createLinearGradient(0,0,0,h)
    grime.addColorStop(0,'#352d264f');grime.addColorStop(.08,'#392e2500')
    grime.addColorStop(.82,'#392e2500');grime.addColorStop(1,'#2f282238')
    c.fillStyle=grime;c.fillRect(0,0,w,h)
    for(let i=0;i<140;i++){
      c.fillStyle=i%2?'#efeddf0c':'#2722170b'
      c.fillRect(rand()*w,h,rand()*6,-(rand()**2)*90)
    }
  })
  return new T.MeshStandardMaterial({color,map,roughness:metal ? .55 : .87,metalness:metal ? .07 : 0})
}

export function addService(group){
  yardEquipment(group)
  const dock=dockSpace(group)
  const {box,rod,mat}=parts(dock),slab=panel(dock)
  const brushed=mat(0xaaa9a2,{metalness:.34,roughness:.46})
  const wall=finish(0x806b5e,true),base=finish(0xc4c6c6,false)
  // The centre joint divides eight full panels with a half panel at each end.
  box(0,.412,-.869,6.7,.824,1.582,edge)
  const pitch=6.7/9
  for(let i=-5;i<5;i++){
    const a=Math.max(-3.35,i*pitch),b=Math.min(3.35,(i+1)*pitch)
    slab((a+b)/2,.401,-.039,b-a-.007,.802,.078,base,.102)
  }
  const deck=paint(1024,256,(c,w,h)=>{
    c.fillStyle='#d9d9d6';c.fillRect(0,0,w,h)
    for(let i=0,rand=seeded(56);i<23000;i++){
      c.fillStyle=i%2?'#ffffff76':'#38373847'
      c.fillRect(rand()*w,rand()*h,1+rand()**6*6,1+rand())
    }
    // The top face meets three walls. Leave the yard-facing edge open.
    const back=c.createLinearGradient(0,0,0,27)
    back.addColorStop(0,'#19181399');back.addColorStop(1,'#19181300')
    c.fillStyle=back;c.fillRect(0,0,w,27)
    for(const x of [0,w]){
      const side=c.createLinearGradient(x,0,x?x-24:24,0)
      side.addColorStop(0,'#15151588');side.addColorStop(1,'#15151500')
      c.fillStyle=side;c.fillRect(x,0,x?-24:24,h)
    }
  })
  slab(0,.841,-.8275,6.7,.035,1.655,mat(0xacb0af,{name:'Dock',map:deck,roughness:.88}),.14)
  box(0,.834,.01,6.7,.049,.02,brushed)
  box(0,.80575,-.023,6.7,.0075,.063,edge)
  for(let i=-4;i<=4;i++)rod([i*pitch,.834,.02],[i*pitch,.834,.023],.005,slate,8)
  for(const z of [-.06,-.115,-.17])box(0,.86,z,6.66,.003,.008,0x828582)
  for(const i of [-1.5,-.5,.5,1.5])slab(1.675*i,2.045,-1.73,1.675,2.438,.14,wall,.125)
  for(const x of [-1.675,0,1.675])slab(x,2.045,-1.654,.046,2.432,.012,0x66574f,.125)
  box(0,.88,-1.636,6.7,.043,.048,0x403831)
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
      const height=3.51-(z-.92)*.024
      slab(x,height/2,z,.157,height,.157,steel)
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
  const {box,rod,mat,mesh}=parts(local),slab=panel(local)
  const lamp=mat(0xf2f5ef,{emissive:0xfffef9,emissiveIntensity:2.45})
  slab(0,3.393,-.82,7.22,.226,1.68,steel)
  slab(0,3.222,-.844,6.7,.085,1.688,0x665d58)
  box(0,3.259,-.018,7.22,.042,.08,edge)
  box(0,3.509,.014,12.6,.029,.061,slate)
  for(const x of [-1.42,1.42]){
    box(x,3.169,-.63,.726,.021,.159,edge)
    box(x,3.151,-.63,.694,.015,.134,0xaaa59a)
  }
  const slope=[.024,0,0]
  slab(0,3.973,1.69,12.7,.055,3.51,slate,.33).rotation.x=.024
  for(let i=-50;i<=50;i++)box(i*.126,3.968,1.69,.064,.148,3.51,steel,slope)
  // Ribbed return from the wall flashing to the first crossbeam.
  const liner=new T.PlaneGeometry(12.6,.9,90*8,5)
  const p=liner.attributes.position
  for(let i=0;i<p.count;i++){
    const z=p.getY(i)+.45
    p.setXYZ(i,p.getX(i),3.517+.204*z+.011*Math.cos(p.getX(i)*2*Math.PI/.14),z)
  }
  liner.computeVertexNormals()
  mesh(liner,0,0,0,slate)
  for(const x of [-5.94,5.94])box(x,3.567,1.71,.157,.152,3.36,steel,slope)
  for(const z of [.92,2.31,3.19]){
    const y=3.792-(z-.92)*.024
    slab(0,y,z,12.62,.208,.048,steel,.29)
    for(const d of [-.117,.117])slab(0,y+d,z,12.62,.026,.157,0x989c9c,.29)
    const bracket=y-.13-3.599
    for(const x of lampRows)box(x,3.599+bracket/2,z,.106,bracket,.103,steel)
  }
  for(const x of lampRows){
    box(x,3.525,1.69,.064,.148,3.34,slate)
    box(x,3.433,1.716,.202,.036,3.392,steel)
    for(const [z,length] of fixtures){
      box(x,3.406,z,.23,.018,length+.093,0xc7cac7)
      for(const s of [-1,1]){
        box(x+s*.109,3.376,z,.012,.045,length+.093,0xa9aaa4,[0,0,s*.16])
        box(x,3.37,z+s*(length/2+.029),.205,.054,.022,0x9c9f9d)
        const tx=x+s*.052
        rod([tx,lampHeight,z-length/2],[tx,lampHeight,z+length/2],.015,lamp)
        for(const end of [-1,1]){
          const tip=z+end*length/2
          rod([tx,lampHeight,tip],[tx,lampHeight,tip+end*.018],.021,0x747976,8)
        }
      }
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
