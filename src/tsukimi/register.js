import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const halfPi=Math.PI/2
const navy=0x192c40,slate=0x35465a,rubber=0x111c2c,ivory=0xf1ead7
const silver=0xb8c5c2,teal=0x159589,mint=0x68f2c9,amber=0xffb454

// Small moulded parts are laid out in millimetres. Bake the edge highlights
// into the static surfaces so the keys and vents share a single draw call.
function housing(parent,x,y,z,tilt=0){
  const root=new T.Group()
  root.position.set(x,y,z)
  root.rotation.x=tilt
  parent.add(root)
  const parts=[]
  function block(x,y,z,w,h,d,r,color){
    const g=r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d).toNonIndexed()
    g.translate(x,y,z)
    const normals=g.attributes.normal,c=new T.Color(color),rgb=[]
    for(let j=0;j<normals.count;j++){
      const ny=normals.getY(j),nz=normals.getZ(j),nx=normals.getX(j)
      const light=.82+.29*ny+.12*nz-.15*nx
      const shine=.16*Math.pow(Math.max(0,.68*ny+.73*nz),12)
      rgb.push(c.r*light+shine,c.g*light+shine,c.b*light+shine)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    parts.push(g)
  }
  function face(map,x,y,z,w,h,rotation=0){
    const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,alphaTest:.35}))
    plane.position.set(x,y,z)
    plane.rotation.x=rotation
    root.add(plane)
    return plane
  }
  function finish(){
    const mesh=new T.Mesh(mergeGeometries(parts),new T.MeshBasicMaterial({vertexColors:true}))
    parts.length=0
    root.add(mesh)
  }
  return {root,block,face,finish}
}

function indicator(root,x,y,z,w,h,d){
  const led=new T.Mesh(new RoundedBoxGeometry(w,h,d,2,1.4),new T.MeshBasicMaterial({color:mint}))
  led.position.set(x,y,z)
  root.add(led)
  return led.material
}

function buildPrinter(root,slip){
  // A moving strip with fixed print scale, from the slot down to the counter.
  const width=76,length=135,rows=24
  const paper=new T.Mesh(new T.PlaneGeometry(width,length,1,rows),
    new T.MeshBasicMaterial({map:slip,side:T.DoubleSide,vertexColors:true}))
  paper.position.set(-56,43,85)
  paper.frustumCulled=false
  paper.visible=false
  const shadow=new T.Mesh(new T.PlaneGeometry(width,1),
    new T.MeshBasicMaterial({color:navy,transparent:true,opacity:.13,depthWrite:false}))
  shadow.rotation.x=-halfPi
  shadow.visible=false
  root.add(paper,shadow)
  const {position,uv}=paper.geometry.attributes
  const color=new T.BufferAttribute(new Float32Array(position.count*3),3)
  paper.geometry.setAttribute('color',color)
  return fraction=>{
    paper.visible=shadow.visible=fraction>0
    if(!paper.visible)return
    const run=Math.sqrt((length*slip.repeat.y)**2-39**2)
    shadow.scale.y=run*fraction
    shadow.position.set(-54,1.4,86+shadow.scale.y/2)
    for(let i=0;i<=rows;i++){
      const u=i/rows*fraction
      const bend=T.MathUtils.smoothstep(u,.02,.94)
      const light=.74+.26*T.MathUtils.smoothstep(u,0,.23)-.11*Math.sin(u*Math.PI)
      for(let side=0;side<2;side++){
        const j=i*2+side
        position.setY(j,-39*bend+2*Math.sin(2*Math.PI*u))
        position.setZ(j,run*u)
        color.setXYZ(j,light,light,light)
        uv.setY(j,fraction-u)
      }
    }
    position.needsUpdate=uv.needsUpdate=color.needsUpdate=true
  }
}

export function makeRegister({town,texture,shade,glow,rect,text,logo,slip}){
  const base=housing(town,.584,1.31,-1.518)
  base.root.scale.setScalar(.001)
  base.root.rotation.y=.29
  shade(.592,1.311,-1.503,.51,.376,.88)
  base.block(0,5,0,215,9,159,4,rubber)
  base.block(0,18,0,226,26,171,9,slate)
  base.block(0,26,0,227,6,170,3,teal)
  base.block(0,33,0,226,11,169,5,ivory)
  base.block(0,77,-57,48,95,27,6,slate)
  base.block(0,77,-42,32,87,4,1,silver)
  base.block(0,115,-59,118,23,26,9,navy)

  // Thermal printer and contactless reader on the left half of the base.
  base.block(-56,47,18,107,38,137,8,ivory)
  base.block(-56,43,84,94,11,4,2,navy)
  base.block(-56,43,86,82,6,2,1,rubber)
  base.block(-56,38,86,87,1.5,3,.7,silver)
  base.block(-56,65,17,90,6,93,3,slate)
  const reader=texture(256,256,c=>{
    rect(c,'#163448',0,0,256,256)
    c.strokeStyle='#88ead2'
    c.lineWidth=9;c.lineCap='round'
    for(const r of [17,37,57,77]){
      c.beginPath();c.arc(80,102,r,-.76,.76);c.stroke()
    }
    text(c,'IC  ·  タッチ',128,207,29,'#f4f6da')
  })
  base.face(reader,-56,68.2,17,83,86,-halfPi)
  const light=indicator(base.root,-56,66.4,71,36,2,3.2)
  for(let i=0;i<9;i++)base.block(-113,17,-53+9*i,1,10,4,0,rubber)
  const feed=buildPrinter(base.root,slip)
  base.finish()

  // Sloped key bed. Labels share one transparent texture across all keycaps.
  const pad=housing(base.root,55,48,22,-halfPi+.205)
  pad.block(0,0,-6,104,110,19,6,slate)
  const keys=['7','8','9','C','4','5','6','×','1','2','3','計','0','00','.','']
  const keysMap=texture(480,480,c=>{
    for(let i=0;i<16;i++){
      if(i===15)continue
      const x=i%4,y=Math.floor(i/4),big=i===11
      const color=big?teal:i===3?amber:x===3?silver:ivory
      pad.block(x*24-36,36-y*24-(big?12:0),5,21,big?45:21,9,3,color)
      text(c,keys[i],x*120+60,y*120+63+(big?60:0),65,big?'#f8ffe5':'#18364a')
    }
  })
  pad.face(keysMap,0,0,9.75,96,96)
  pad.finish()

  // Customer display with a thin double rim and recessed glass.
  const head=housing(base.root,0,184,-44,-.235)
  head.block(0,0,-4,274,164,26,10,ivory)
  head.block(0,0,6,270,160,9,4.5,teal)
  head.block(0,0,10,267,157,9,4,navy)
  head.block(0,2,14,253,139,2,1,rubber)
  for(let i=-6;i<=6;i++)head.block(i*10,42,-17,4,32,1,0,slate)
  head.block(0,0,-18,82,33,3,1,silver)
  const status=indicator(head.root,107,-72,14.6,16,2.5,1.8)
  const screen=texture(960,512,()=>{})
  head.face(screen,0,2,15.25,247,132)
  head.finish()

  function till(lines=[],paid=false){
    const c=screen.image.getContext('2d')
    const gradient=c.createLinearGradient(0,0,200,512)
    gradient.addColorStop(0,'#183f50')
    gradient.addColorStop(1,'#0b2438')
    rect(c,gradient,0,0,960,512)
    rect(c,paid?'#b35634':'#0c736e',0,0,960,123)
    logo(c,70,61,46)
    text(c,'月見マート',346,65,71,'#fff8df')
    text(c,paid?'精算済':'レジ 01',818,65,54,'#fff8df')
    const count=lines.length,sum=lines.reduce((s,l)=>s+l.product.price,0)
    const name=paid?'ありがとうございました':count?lines[count-1].product.name:'いらっしゃいませ'
    text(c,name,count&&!paid?330:480,212,paid?65:72,'#fff7df')
    if(count&&!paid)text(c,count+' 点',802,212,66,'#8eebda')
    rect(c,'#578487',48,285,864,3)
    text(c,'合計',152,399,70,'#acf3da')
    text(c,'¥ '+sum,594,406,sum>9999?135:162,'#ffdf91')
    c.fillStyle='#cdffff0b'
    c.beginPath();c.moveTo(180,0);c.lineTo(418,0);c.lineTo(86,512);c.lineTo(0,512);c.lineTo(0,275);c.fill()
    screen.needsUpdate=true
    status.color.set(paid?amber:mint)
    light.color.set(paid?amber:mint)
  }
  till()
  const scan=housing(town,1.204,1.31,-1.65)
  scan.root.scale.setScalar(.001)
  shade(1.204,1.311,-1.65,.63,.569,.76)
  scan.block(0,5,0,284,10,239,4,navy)
  scan.block(0,14,0,292,17,243,7,ivory)
  scan.block(0,22,0,277,9,228,4,slate)
  scan.block(0,26,0,251,5,204,2,rubber)
  const glass=texture(720,576,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,w,h)
    g.addColorStop(0,'#112133');g.addColorStop(.6,'#234956');g.addColorStop(1,'#12263a')
    rect(c,g,0,0,w,h)
    for(const x of [100,164,604]){
      c.fillStyle='#aedfff15'
      c.beginPath();c.moveTo(x,0);c.lineTo(x+38,0);c.lineTo(x-343,h);c.lineTo(x-381,h);c.fill()
    }
    for(const x of [1,-1])for(const y of [1,-1]){
      c.save();c.translate(w/2,h/2);c.scale(x,y)
      rect(c,'#97ded4',152,161,87,7);rect(c,'#97ded4',232,96,7,71)
      c.restore()
    }
    rect(c,'#62929b',273,286,174,4)
    rect(c,'#62929b',358,252,4,72)
  })
  scan.face(glass,0,28.8,0,243,195,-halfPi)
  const strip=indicator(scan.root,0,15,121,62,3.6,2)
  const laser=new T.Mesh(new T.PlaneGeometry(225,4),new T.MeshBasicMaterial({color:0xff5e58}))
  laser.rotation.x=-halfPi
  scan.root.add(laser)
  const beam=glow(1.204,1.346,-1.65,.445,.079,0xff2d43,0)
  scan.finish()

  function update(reach,phase,printAge){
    laser.visible=reach>.04
    laser.position.set(0,29.6,-76+phase*152)
    beam.position.z=-1.65+laser.position.z*.001
    beam.material.opacity=reach*.91
    strip.color.set(reach>.1?0xff7458:mint)
    const printing=printAge>=0 && printAge<1.02
    feed(printing?Math.min(1,printAge/.52):0)
    return printing
  }
  return {till,update}
}
