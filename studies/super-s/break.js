import * as T from 'three'
import {parts,paint,seeded} from './parts.js'
import {panel} from './facade.js'

function partition(c,w,h){
  const rand=seeded(163)
  const g=c.createLinearGradient(0,0,0,h)
  for(const [y,col] of [[0,'#d4d6d0'],[.22,'#d0d1cd'],[.81,'#bebfb9'],[1,'#a8a8a1']])g.addColorStop(y,col)
  c.fillStyle=g;c.fillRect(0,0,w,h)
  for(let i=0;i<230;i++){
    const x=rand()*w,y=i%3?rand()*h:0,d=rand()*h*.22
    const drip=c.createLinearGradient(0,y,0,y+d)
    drip.addColorStop(0,'#514e4310');drip.addColorStop(1,'#736f6000')
    c.fillStyle=drip;c.fillRect(x,y,1+rand()*2,d)
  }
  const image=c.getImageData(0,0,w,h),p=image.data
  for(let i=0;i<p.length;i+=4){
    const t=(rand()+rand()-1)*11
    p[i]+=t;p[i+1]+=t;p[i+2]+=t
  }
  c.putImageData(image,0,0)
}

function drinks(c,w,h){
  const packs=['#2a599a','#3990bf','#63b0b9','#508558','#e9af38','#bf4037','#423630','#9c7861']
  const labels=['水','SODA','ラムネ','お茶','ゆず','COLA','CAFE','BLEND']
  c.fillStyle='#ecf4ff';c.fillRect(0,0,w,h)
  c.textAlign='center'
  for(let j=0;j<3;j++)for(let i=0;i<12;i++){
    const x=i*60,y=j*160,k=(i+j*3)%8,hot=j===2&&i>3
    const top=y+(k<5?19:35)
    c.fillStyle='#bacad9';c.fillRect(x,y+106,60,54)
    c.fillStyle=packs[k]
    if(k<5)c.fillRect(x+21,y+8,18,14)
    c.beginPath();c.roundRect(x+11,top,38,y+106-top,k<5?11:4);c.fill()
    c.fillStyle='#ffffff70';c.fillRect(x+15,top+4,4,y+95-top)
    c.fillStyle='#1215264a';c.fillRect(x+43,top+5,4,y+98-top)
    c.fillStyle='white';c.font='bold 11px "Yu Gothic",sans-serif';c.fillText(labels[k],x+30,y+68,36)
    c.fillStyle=hot?'#be3b35':'#24639d';c.fillRect(x,y+108,59,17)
    c.fillStyle='white';c.fillText(hot?'あったかい':'つめたい',x+30,y+121,54)
    c.fillStyle='#1f3649';c.font='bold 14px sans-serif';c.fillText(k<5?'¥120':'¥140',x+30,y+140)
  }
}

export function addBreak(group){
  const {box,rod,mat,mesh}=parts(group),slab=panel(group)
  const metal=mat(0xa1a4a4,{metalness:.24,roughness:.43})
  const dark=0x394049,deep=0x181d26
  const sheet=mat(0xffffff,{map:paint(384,768,partition)})
  // Both faces of each screen are visible from the yard.
  for(const [x,z,w,turn] of [[-3.22,2.495,.885,0],[-2.335,2.495,.885,0],[-3.66,2.203,.54,1],[-3.66,1.663,.54,1]]){
    const frame=new T.Group()
    group.add(frame)
    frame.position.set(x,0,z)
    frame.rotation.y=turn*Math.PI/2
    const board=panel(frame),rail=parts(frame).box
    board(0,1.01,0,w-.044,1.925,.025,sheet,.15)
    for(const y of [.037,1.985])rail(0,y,0,w,.028,.044,metal)
    for(const s of [-1,1]){
      rail(s*(w/2-.011),1.011,0,.022,1.92,.044,metal)
      rail(s*(w/2-.033),.012,0,.059,.024,.056,dark)
    }
  }

  for(const [x,color,lid] of [[-2.254,0x919ba4,0x536881],[-1.42,0xdca741,0xe0ad4c]]){
    box(x,.146,.24,.441,.286,.345,color)
    for(const y of [.018,.051,.267,.302])box(x,y,.24,.463,.016,.36,color)
    for(const s of [-1,1]){
      box(x,.232,.24+s*.173,.104,.027,.004,0x514c44)
      box(x+s*.221,.232,.24,.005,.027,.094,0x514c44)
      for(const d of [-.195,-.086,.086,.195])box(x+d,.15,.24+s*.176,.011,.225,.009,color)
      for(const d of [-.14,.14])box(x+s*.225,.15,.24+d,.009,.225,.012,color)
    }
    box(x,.328,.24,.457,.04,.36,lid)
    box(x,.35,.24,.428,.007,.33,lid)
  }
  const ax=-2.944,az=.736
  slab(ax,.402,az,.285,.76,.285,0x544c46,.13)
  box(ax,.018,az,.295,.036,.295,dark)
  box(ax,.795,az,.299,.043,.299,metal)
  rod([ax,.816,az],[ax,.819,az],.109,deep,32)
  mesh(new T.TorusGeometry(.11,.006,5,32),ax,.82,az,metal,[Math.PI/2,0,0])
  for(const d of [-.019,.019])rod([ax-.11,.82,az+d],[ax+.11,.82,az+d],.004,metal,8)

  const x=-3.866,blue=mat(0x28539b,{roughness:.43})
  for(const d of [-.365,.365])box(x+d,.042,.47,.13,.084,.692,dark)
  slab(x,.957,.428,1.045,1.746,.706,blue,.15)
  box(x,.96,.784,1.041,1.731,.009,deep)
  slab(x,.96,.824,1.045,1.74,.072,blue,.15)
  for(let j=0;j<6;j++)box(x,.209+j*.021,.424,1.047,.009,.315,0x203965)
  box(x,1.33,.868,.996,.785,.02,metal)
  const map=paint(720,480,drinks)
  mesh(new T.PlaneGeometry(.966,.754,8,6),x,1.33,.881,
    mat(0xffffff,{map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:1.24}))
  const button=mat(0xdefbff,{emissive:0xb2e3ff,emissiveIntensity:1.05})
  for(let j=0;j<3;j++){
    const y=.969+j*.2513
    box(x,y,.884,.971,.028,.009,metal)
    for(let i=0;i<12;i++){
      const u=x+(i-5.5)*.0805
      box(u,y,.892,.052,.017,.008,dark)
      box(u,y,.897,.034,.006,.004,button)
    }
  }
  box(x,.298,.871,.838,.183,.027,dark)
  box(x,.298,.887,.78,.142,.013,deep)
  box(x,.365,.899,.793,.02,.026,metal)
  box(x+.349,.702,.875,.219,.334,.039,dark)
  box(x+.349,.801,.9,.178,.07,.019,deep)
  box(x+.324,.802,.911,.091,.022,.006,0x6ac49a)
  rod([x+.39,.696,.89],[x+.39,.696,.917],.041,metal,20)
  box(x+.39,.697,.918,.005,.054,.004,deep)
  box(x+.303,.68,.901,.062,.016,.02,0xd68638)
  box(x+.349,.592,.899,.17,.036,.02,deep)
}
