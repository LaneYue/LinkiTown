import * as T from 'three'
import {menu} from './service.js'

const serif='"Noto Serif CJK SC","Songti SC","SimSun",serif'
const sans='"Noto Sans CJK SC","Microsoft YaHei",sans-serif'
const green='#174840',cream='#fff2d3',warm='#fac678'

function word(g,txt,x,y,size,color,font=sans,align='left',weight='600',max=1000){
  g.fillStyle=color;g.textAlign=align;g.textBaseline='middle'
  g.font=weight+' '+size+'px '+font
  g.fillText(txt,x,y,max)
}
function leaf(g,x,y,r,ink){
  g.save();g.translate(x,y);g.rotate(-.48)
  g.fillStyle=ink;g.beginPath()
  g.ellipse(0,0,r*.66,r,0,0,Math.PI*2);g.fill()
  g.globalCompositeOperation='source-over'
  g.strokeStyle=green;g.lineWidth=r*.13;g.beginPath()
  g.moveTo(0,-r);g.bezierCurveTo(-r*.48,0,r*.48,0,0,r);g.stroke()
  g.restore()
}

// The framed print and the movable counter tablet share all labels, groups,
// prices and line numbers. The print has no interaction or invisible hit plane.
export function tastingNotes(g,w,h){
  g.save()
  g.scale(w/1536,h/600)
  const oak=g.createLinearGradient(0,0,80,600)
  oak.addColorStop(0,'#94684a');oak.addColorStop(.65,'#6d4633');oak.addColorStop(1,'#956545')
  g.fillStyle=oak;g.fillRect(0,0,1536,600)
  g.fillStyle=green;g.fillRect(12,10,1512,94)
  leaf(g,66,56,25,warm)
  word(g,'Sonder',113,55,58,cream,'Georgia,serif','left','400')
  word(g,'种  子   /   BAR & CAFÉ',343,57,25,warm)
  word(g,'本日菜单',768,55,42,cream,serif,'center')
  word(g,'吧台点单结账   ·   JPY',1484,56,29,cream,sans,'right','400')
  const rows=Math.ceil(menu.length/2)
  g.translate(0,114);g.scale(1,4/rows)
  for(const [i,item] of menu.entries()){
    const x=13+760*Math.floor(i/rows),y=121*(i%rows)
    g.fillStyle='#3520146b';g.fillRect(x+4,y+3,749,112)
    const paper=g.createLinearGradient(x,y,x+740,y+90)
    paper.addColorStop(0,'#f2d8b1');paper.addColorStop(.3,'#fff2d4');paper.addColorStop(1,'#efd6af')
    g.fillStyle=paper;g.fillRect(x,y,749,109)
    g.fillStyle=green;g.beginPath();g.arc(x+43,y+54,24,0,2*Math.PI);g.fill()
    word(g,String(i+1).padStart(2,'0'),x+43,y+56,25,cream,'Georgia,serif','center')
    word(g,item.label,x+86,y+40,37,'#33281f',serif,'left','700',504)
    word(g,item.group,x+88,y+82,22,'#806045')
    g.fillStyle='#9a744c';g.fillRect(x+183,y+80,391,1.5)
    word(g,'¥'+item.priceJPY,x+720,y+56,42,green,'Georgia,serif','right')
    for(const xx of [x+10,x+739]){
      g.fillStyle='#704430';g.beginPath();g.arc(xx,y+54,4,0,Math.PI*2);g.fill()
      g.fillStyle='#d9ac64';g.beginPath();g.arc(xx-1,y+53,3,0,Math.PI*2);g.fill()
    }
  }
  g.restore()
}

function texture(w,h,draw,color){
  const mat=new T.MeshBasicMaterial({color})
  const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):
    typeof document!=='undefined'?document.createElement('canvas'):null
  if(!canvas)return {mat,paint(){}}
  canvas.width=w;canvas.height=h
  const g=canvas.getContext('2d')
  if(!g)return {mat,paint(){}}
  mat.map=new T.CanvasTexture(canvas)
  mat.map.colorSpace=T.SRGBColorSpace;mat.map.anisotropy=4;mat.color.set(0xffffff)
  const paint=status=>{g.save();draw(g,status);g.restore();mat.map.needsUpdate=true}
  paint()
  return {mat,paint}
}

function tabletFace(g,status){
  const tone=g.createLinearGradient(0,0,340,602)
  tone.addColorStop(0,'#24665a');tone.addColorStop(.64,green);tone.addColorStop(1,'#11322d')
  g.fillStyle=tone;g.fillRect(0,0,900,600)
  // A fine brass arc repeats the form of the pendant above the bar.
  g.strokeStyle='#fbe1a325';g.lineWidth=2
  for(let i=0;i<=7;i++){
    g.beginPath();g.arc(904,628,174+i*32,0,Math.PI*2);g.stroke()
  }
  leaf(g,242,128,45,warm)
  word(g,'Sonder',481,126,118,cream,'Georgia,serif','center','400')
  word(g,'种 子     /     BAR & CAFÉ',450,226,33,warm,sans,'center')
  const state={preparing:'制作中',ready:'右侧取餐',carrying:'请选座',served:'用餐中'}[status]??'点单结账'
  g.fillStyle=cream;g.beginPath();g.roundRect(170,281,560,157,80);g.fill()
  word(g,state,440,352,80,green,sans,'center')
  g.beginPath();g.moveTo(632,338);g.lineTo(652,358);g.lineTo(632,378);g.lineCap='round';g.lineWidth=8;g.strokeStyle=green;g.stroke()
  word(g,'C O F F E E     •     C A K E     •     B A R',450,516,26,cream,'Georgia,serif','center')
  g.fillStyle='#fcf4e612';g.beginPath();g.moveTo(0,0);g.lineTo(282,0);g.lineTo(52,600);g.lineTo(0,600);g.fill()
  g.fillStyle='#f7f5e3';g.beginPath();g.roundRect(378,579,144,6,3);g.fill()
}

function pickupFace(g,ready){
  g.fillStyle=ready?'#fff0b7':green;g.fillRect(0,0,900,320)
  const ink=ready?green:cream
  g.lineWidth=4;g.strokeStyle=ready?green:warm;g.strokeRect(14,14,872,292)
  word(g,ready?'请 取 餐':'取 餐',513,114,115,ink,serif,'center')
  word(g,ready?'ORDER   READY':'P I C K   U P',513,233,51,ink,'Georgia,serif','center')
  g.beginPath();g.moveTo(159,213);g.lineTo(159,99);g.moveTo(105,151);g.lineTo(159,98);g.lineTo(213,151)
  g.lineWidth=17;g.lineCap='round';g.lineJoin='round';g.strokeStyle=ink;g.stroke()
}

function rounded(w,h,r,depth=0){
  const curve=new T.Shape()
  const a=w/2,b=h/2,half=Math.PI/2
  curve.moveTo(-a+r,-b)
  for(const [i,[x,y]] of [[a-r,-b+r],[a-r,b-r],[-a+r,b-r],[-a+r,-b+r]].entries()){
    curve.absarc(x,y,r,(i-1)*half,i*half,false)
  }
  curve.closePath()
  if(depth)return new T.ExtrudeGeometry(curve,{
    depth,bevelSegments:1,bevelSize:.0006,bevelThickness:.0006,curveSegments:5
  }).translate(0,0,-depth/2)
  const geo=new T.ShapeGeometry(curve,5)
  const {position,uv}=geo.attributes
  for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/w+.5,position.getY(i)/h+.5)
  return geo
}

export function orderDesk(root,[x,y,z]){
  const group=new T.Group(),panel=new T.Group()
  root.add(group)
  group.position.set(x+.05,y,z+.38);group.rotation.y=1.10
  group.name='Sonder · oak tablet dock'
  panel.name='Sonder · detachable tablet'
  panel.position.set(0,.161,.005)
  panel.rotation.x=-.49
  group.add(panel)
  function add(parent,name,geo,material,x,y,z){
    const mesh=new T.Mesh(geo,material.isMaterial?material:new T.MeshBasicMaterial({color:material}))
    mesh.name=name;mesh.position.set(x,y,z);parent.add(mesh)
    return mesh
  }
  const foot=add(group,'Satin walnut base',rounded(.303,.187,.027,.018),0x663722,0,.011,-.018)
  foot.rotation.x=-Math.PI/2
  const lip=add(group,'Burnished brass edge',rounded(.297,.180,.024,.004),0xd29e69,0,.022,-.018)
  lip.rotation.x=-Math.PI/2
  const stand=add(group,'Tapered mount',new T.BoxGeometry(.175,.135,.021),0x53534f,0,.088,-.059)
  stand.rotation.x=.17
  add(panel,'Chamfered champagne metal',rounded(.413,.287,.022,.013),0xabaaa2,0,0,-.004)
  add(panel,'Black ceramic bezel',rounded(.409,.283,.021,.003),0x151e20,0,0,.004)
  add(panel,'Front camera',new T.CircleGeometry(.003,12),0x4a5c62,0,.133,.006)
  add(panel,'Power button',new T.BoxGeometry(.026,.003,.005),0xe2dbce,.132,.144,-.004)
  const screen=texture(900,600,tabletFace,0x174840)
  const glass=add(panel,'sonder-menu',rounded(.374,.24933,.012),screen.mat,0,0,.0065)
  const paper=texture(900,320,pickupFace,0x174840)
  const pickup=add(root,'sonder-pickup',rounded(.431,.153,.013),paper.mat,x+.246,y+.0016,z-.23)
  pickup.rotation.set(-Math.PI/2,Math.PI/2,0,'YXZ')
  let last
  return {glass,pickup,paint(status){
    if(status===last)return
    last=status
    screen.paint(status);paper.paint(status==='ready')
  }}
}
