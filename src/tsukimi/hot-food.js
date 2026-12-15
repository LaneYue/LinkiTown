import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {PI:pi,sin,cos}=Math
const paper='#fff6df',honey='#ffd269',night='#153454'
// The first column is part of the saved SKU. Keep it with the product when reordering.
const menu={
  oden:[
    [0,'大根',95,'#b9452a'],
    [1,'味付たまご',115,'#a93328'],
    [2,'おでん盛合せ',320,'#922c29']
  ],
  coffee:[
    [0,'ブレンド',150,'#153458'],
    [1,'カフェラテ',180,'#14736e'],
    [2,'モカ',210,'#753849']
  ]
}

// One texture holds the sleeve and the liquid surface. The sleeve seam sits at the back.
function artwork(coffee,kind,name,color,height){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=768
  const c=canvas.getContext('2d')
  function rect(col,x,y,w,h){c.fillStyle=col;c.fillRect(x,y,w,h)}
  function dot(col,x,y,r){
    c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,2*pi);c.fill()
  }
  function print(s,x,y,n,col,max=340){
    c.fillStyle=col;c.font='bold '+n+'px Arial,"Yu Gothic","Microsoft YaHei",sans-serif'
    c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,max)
  }
  function arc(col,x,y,r,start,end,w){
    c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(x,y,r,start,end);c.stroke()
  }
  function crest(x,y,r){
    dot(paper,x,y,r+3);dot(night,x,y,r)
    dot(honey,x,y,.78*r);dot(night,x+r*.27,y-r*.19,r*.69)
    print('✦',x+r*.31,y-r*.2,.78*r,paper)
  }
  rect('#fff',0,0,1024,768)
  rect(color,0,0,1024,height+3)
  for(const y of [11,height-14])rect(honey,0,y,1024,3)
  if(coffee){
    for(let j=0;j<125;j++){
      const x=j*257.58%1024,y=19+j*71%245
      if(Math.abs(x-512)>125)dot('#fff2cc96',x,y,j%3+1)
    }
    // A tiny night skyline wraps around the base of each paper cup.
    for(let i=0;i<32;i++){
      const x=32*i,h=30+((i*37)%6)*10
      rect('#12243c8a',x,height-20-h,32,h)
      for(let j=0;j<Math.floor(h/14);j++){
        rect(j%3?'#ffdb88':'#f19768',x+5,height-33-j*14,7,7)
        if((j+i)%2)rect('#c2ebec',x+18,height-33-j*14,7,7)
      }
    }
    print('T S U K I M I',512,46,26,paper)
    crest(512,140,72)
    print('月見珈琲',512,251,49,paper,254)
    print(name,512,303,29,honey,241)
    print(['BLEND','LATTE','MOCHA'][kind],196,185,32,honey,210)
    print('HOT  •  R',196,223,21,paper)
    print('やけどに注意',831,196,25,paper,195)
    print('月見マート',831,232,21,honey)
  }else{
    for(let i=0;i<=16;i++)for(let j=0;j<4;j++){
      const x=64*i+(j%2)*32
      if(Math.abs(x-512)<210)continue
      for(let k=0;k<3;k++)arc('#ffd18f88',x,height*(.3+j*.20),30-7*k,pi,2*pi,3)
    }
    crest(359,height*.48,41)
    print('月 見  お で ん',564,height*.35,34,honey,259)
    print(name,564,height*.67,46,paper,279)
    rect(paper,835,height*.32,119,height*.36)
    print('一番だし',894,height*.5,22,color)
  }
  // Looking down the cup, -Z is the top of the print.
  c.save();c.translate(176,596)
  const surface=coffee?['#53281e','#b56733','#8b472f'][kind]:'#d48831'
  dot(surface,0,0,168)
  arc(coffee?'#e8b36f':'#ffe68e',0,0,149,0,pi*2,6)
  for(let i=0;i<48;i++){
    const a=i*2.4,r=coffee?142-i%6*1.6:36+(i*17)%112
    const x=r*cos(a),y=r*sin(a)
    dot(coffee?'#e8b573':'#f7c86c',x,y,1.4+i%5)
    if(i%3===0)dot('#fff6d6',x-1,y-1,1.7)
  }
  c.lineCap='round'
  if(coffee && kind===1){
    // A hand-poured rosetta; each paired lobe grows towards the rim.
    c.fillStyle=paper
    for(let i=0;i<6;i++)for(const s of [-1,1]){
      const w=s*(110-i*12),y=80-i*26
      c.beginPath();c.moveTo(0,y+13)
      c.bezierCurveTo(w*.62,y+10,w*1.26,y-52,w*.9,y-68)
      c.bezierCurveTo(w*.70,y-69,w*.81,y-21,0,y)
      c.fill()
    }
    c.beginPath();c.moveTo(0,-48)
    c.bezierCurveTo(-81,-95,-25,-123,0,-99)
    c.bezierCurveTo(25,-123,81,-95,0,-48);c.fill()
    c.beginPath();c.moveTo(0,123);c.lineTo(-6,-58);c.lineTo(6,-58);c.fill()
  }else if(coffee && kind===2){
    dot('#fff1cf',0,0,123)
    c.save();c.rotate(-.51)
    for(const angle of [0,pi/2]){
      c.rotate(angle)
      for(let j=-3;j<=3;j++){
        const end=Math.sqrt(116**2-(j*31)**2)
        c.strokeStyle='#723538';c.lineWidth=9;c.beginPath()
        c.moveTo(j*31,-end);c.quadraticCurveTo(j*31+6,5,j*31,end);c.stroke()
      }
    }
    c.restore()
  }else{
    arc('#ffe1acaa',0,0,126,3.34,4.39,6)
    arc('#fff5d9b5',0,0,113,3.57,3.96,3)
    arc('#fff5d9b5',0,0,126,.32,.76,5)
  }
  c.restore()
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  return texture
}

// Model in millimetres. Bake the tabletop lighting once, sharing one mesh
// between close-up, checkout and basket copies of each food.
function makeProduct(category,[name,price,color],kind){
  const coffee=category==='coffee',platter=!coffee && kind===2
  const R=coffee?43:platter?75:54,H=coffee?108:platter?73:61
  const labelHeight=coffee?426:platter?162:182
  const parts=[]
  function part(g,tint,x=0,y=0,z=0,print=''){
    g.translate(x,y,z)
    const {uv,normal}=g.attributes,t=new T.Color(tint),rgb=[]
    for(let i=0;i<normal.count;i++){
      const k=.86+.2*normal.getY(i)+.16*normal.getZ(i)-.13*normal.getX(i)
      rgb.push(k*t.r,k*t.g,k*t.b)
      const u=uv.getX(i),v=uv.getY(i)
      if(print==='wrap')uv.setXY(i,.001+u*.998,1-(1+(1-v)*(labelHeight-2))/768)
      else if(print==='surface')uv.setXY(i,(16+u*320)/1024,(12+v*320)/768)
      else uv.setXY(i,.81,.15)
    }
    if(!g.index)g.setIndex(Array.from({length:normal.count},(_,i)=>i))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    parts.push(g)
  }
  function turn(points,tint,x=0,y=0,z=0,n=36){
    part(new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),n),tint,x,y,z)
  }
  function oval(x,y,z,w,h,d,col){
    part(new T.SphereGeometry(1,16,8).scale(w,h,d),col,x,y,z)
  }
  const foot=coffee?30:R*.75,lip=R-2
  turn([[0,1.5],[foot-2,1.5],[foot-1,0],[foot,0],[foot,6.1]],paper)
  part(new T.CylinderGeometry(lip,foot,H-10,36,1,true,-pi),'white',0,(H+2)/2,0,'wrap')
  turn([[lip,H-4],[R-.5,H-3.7],[R,H-2],[R-.7,H-.55],[lip,H],[R-3.6,H-.65],
    [R-4,H-2.5],[R-5.5,H-16]],paper)
  const level=H-9
  part(new T.CircleGeometry(R-4.55,36).rotateX(-pi/2),'white',0,level,0,'surface')
  if(!coffee){
    function daikon(x,z,r){
      turn([[r-1,-6],[r,0],[r-.6,6],[r-2,8],[r-4,8.5],[0,8.5]],'#ffda89',x,level,z,24)
      for(const a of [.42,.42+pi/2]){
        part(new T.BoxGeometry(r*1.38,.26,1.05).rotateY(a),'#e8a656',x,level+8.51,z)
      }
      for(let i=0;i<6;i++){
        const a=i*2.4,d=5+i*1.45
        part(new T.TorusGeometry(2.35,.74,5,10).rotateX(pi/2).rotateZ(i%2?.21:-.14),
          i%2?'#699842':'#409562',x+cos(a)*d,level+9.45,z+sin(a)*d)
      }
    }
    function egg(x,z,a){
      function slice(r,y,col){
        part(new T.CylinderGeometry(r,r-.65,1.1,24).scale(.735,1,1).rotateY(a),col,x,level+y,z)
      }
      const half=new T.SphereGeometry(1,22,8,0,2*pi,1.15,pi-1.15)
      part(half.scale(20,14.53,27).rotateY(a),'#d49755',x,level,z)
      slice(25.7,6.35,'#ffe4ad');slice(23.4,7.21,'#fff4ce')
      const X=x+sin(a)*2.5,Z=z+cos(a)*2.5
      oval(X,level+7.33,Z,11.1,3.5,11.1,'#f98620')
      oval(X,level+9.73,Z,7.3,1.65,7.3,'#ffbb32')
      oval(X-2.6,level+11.08,Z+2,2.44,.68,1.52,'#fff0af')
    }
    if(kind===0)daikon(0,1,30)
    if(kind===1){egg(-21,3,-.27);egg(21,-3,-.27)}
    if(platter){
      daikon(-24,16,25)
      egg(24,24,.36)
      // Toasted chikuwa, with an actual hollow centre through the fish cake.
      const roll=[[6,-28],[10,-28],[11,-26],[11,26],[10,28],[6,28],[5.4,27],[5.4,-27],[6,-28]]
      const axis=(g)=>g.rotateZ(-1.29).rotateY(-.49)
      part(axis(new T.LatheGeometry(roll.map(p=>new T.Vector2(...p)),16)),paper,23,level+3,-19)
      for(const i of [-1,0,1]){
        part(axis(new T.CylinderGeometry(11.42,11.4,8,16,1,true).translate(0,i*9,0)),
          i===0?'#b25c2a':'#cc7936',23,level+3,-19)
      }
      const triangle=new T.Shape()
      triangle.moveTo(0,0);triangle.lineTo(34,4);triangle.lineTo(4,31);triangle.closePath()
      const konjac=new T.ExtrudeGeometry(triangle,{depth:13,bevelSize:1.6,bevelThickness:1.1,bevelSegments:1})
      part(konjac.rotateX(-pi/2),'#93867f',-42,level-6,-12)
      for(let i=0;i<9;i++)oval(-36+(i%3)*5,level+8.13,-18-Math.floor(i/3)*5,1.07,.32,.85,'#574f49')
      oval(-7,level+1,-44,12.7,12.7,12.7,'#e09e50')
    }
  }
  const geometry=mergeGeometries(parts)
  geometry.scale(.001,.001,.001)
  geometry.computeBoundingBox()
  const size=geometry.boundingBox.getSize(new T.Vector3())
  const model=new T.Group()
  model.name=name
  const map=artwork(coffee,kind,name,color,labelHeight)
  model.add(new T.Mesh(geometry,new T.MeshBasicMaterial({map,vertexColors:true})))
  return {model,name,price,category,size,sku:category+'-'+kind}
}

export function makeHotFood(){
  return {
    oden:menu.oden.map(([kind,...item])=>makeProduct('oden',item,kind)),
    coffee:menu.coffee.map(([kind,...item])=>makeProduct('coffee',item,kind))
  }
}
