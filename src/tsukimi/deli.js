import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {PI:pi,sin,cos}=Math
// The first column is part of the saved SKU. Keep it with the product when reordering.
const menu={
  salad:[
    [201,'彩りサラダ',248,'#2c955e','GARDEN'],
    [202,'蒸し鶏サラダ',328,'#dc8135','CHICKEN'],
    [203,'ポテトサラダ',218,'#bc9531','POTATO'],
    [204,'海老サラダ',358,'#dd5a52','SHRIMP']
  ],
  pasta:[
    [205,'ナポリタン',438,'#ce4730','NAPOLITAN'],
    [206,'カルボナーラ',498,'#ba7626','CARBONARA'],
    [207,'ざるそば',398,'#245c65','SOBA'],
    [208,'冷し中華',518,'#236fab','HIYASHI']
  ],
  dessert:[
    [209,'苺ショート',318,'#d13f62','STRAWBERRY'],
    [210,'抹茶パフェ',295,'#477539','MATCHA'],
    [211,'みかんゼリー',228,'#ec8725','MANDARIN'],
    [212,'珈琲ゼリー',258,'#6d3d43','COFFEE']
  ]
}
const clear=new T.MeshBasicMaterial({color:0xc9ebff,transparent:true,opacity:.115,depthWrite:false})
const paper=0xfff6de,egg=0xffb326,basil=0x439549,red=0xf03928

// One atlas per flavour. The same selling price is used on both stickers and the till.
const face=[0,0,512,132],seal=[0,144,360,206],rear=[0,360,476,148]
function label([name,price,color,flavour],category,code){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const c=canvas.getContext('2d')
  const navy='#1b3448',ivory='#fff9e7'
  function block(x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}
  function dot(x,y,r,fill){c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,2*pi);c.fill()}
  function text(s,x,y,h,w,fill){
    c.font='900 '+h+'px Arial, "Yu Gothic", "Microsoft YaHei", sans-serif'
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=fill;c.fillText(s,x,y,w)
  }
  block(0,0,512,512,'#fff')
  block(...face,color)
  block(86,6,418,120,ivory)
  dot(42,63,30,'#ffe077');dot(55,52,28,color)
  text('✦',55,55,31,43,ivory)
  text(name,233,55,54,267,navy)
  text('¥'+price,436,57,43,118,'#bb3d31')
  text('T S U K I M I   /   '+flavour,291,105,23,341,color)
  block(...seal,color);block(6,150,348,194,ivory)
  block(6,150,348,48,color)
  text('月見マート    '+({salad:'サラダ',pasta:'めん工房',dessert:'甘味堂'})[category],180,174,28,313,ivory)
  text(name,180,248,52,314,navy)
  block(25,295,128,34,'#256984');text('要 冷 蔵',89,312,24,118,ivory)
  text(price+' 円',251,312,36,150,color)
  block(...rear,ivory);block(0,360,476,8,color)
  text(name+'   '+price+' 円',125,398,29,236,navy)
  text('10℃以下で保存',125,442,25,221,navy)
  text('製造者　月見キッチン',125,480,20,218,navy)
  for(let i=0,x=256;x<457;i++){
    const w=1+(i*code)%5
    block(x,383,w,73+i%4*2,navy)
    x+=w+2+i%2
  }
  text('49 205 00'+code,357,485,24,194,navy)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}

function pack(item,category,index,code){
  // Build in millimetres. Each tray is reduced to an opaque mesh and its clear cover.
  const [name,price,color]=item
  const food=[],plastic=[]
  function part(geometry,x,y,z,fill,print){
    const g=geometry.index?geometry.toNonIndexed():geometry
    g.translate(x,y,z)
    if(fill===null){plastic.push(g);return}
    const {normal,uv}=g.attributes
    const tint=new T.Color(fill),rgb=new Float32Array(normal.count*3)
    for(let i=0;i<normal.count;i++){
      const k=print?1:.835+.25*normal.getY(i)+.13*normal.getZ(i)-.13*normal.getX(i)
      rgb.set([tint.r*k,tint.g*k,tint.b*k],3*i)
      if(print)uv.setXY(i,(print[0]+2+uv.getX(i)*(print[2]-4))/512,1-(print[1]+2+(1-uv.getY(i))*(print[3]-4))/512)
      else uv.setXY(i,.88,.49)
    }
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    food.push(g)
  }
  function round(y,r,h,fill,b=r,x=0,z=0,sides=20){
    part(new T.CylinderGeometry(r,b,h,sides),x,y,z,fill)
  }
  function bead(x,y,z,w,h,d,fill,a=0){
    part(new T.IcosahedronGeometry(1,0).scale(w,h,d).rotateY(a),x,y,z,fill)
  }
  function bar(x,y,z,w,h,d,fill,a=0){
    part(new T.BoxGeometry(w,h,d).rotateY(a),x,y,z,fill)
  }
  function band(y,r,b,h,span,print,a=0){
    part(new T.CylinderGeometry(r,b,h,14,1,true,-span/2,span).rotateY(a),0,y,0,'white',print)
  }
  function topLabel(x,y,z,w,h,a){
    part(new T.PlaneGeometry(w,h).rotateX(-pi/2).rotateY(a),x,y,z,'white',seal)
  }
  function dome(y,h,r,b){
    part(new T.CylinderGeometry(r,b,h,24,1,true),0,y+h/2,0,null)
    part(new T.CircleGeometry(r,24).rotateX(-pi/2),0,y+h,0,null)
    for(const a of [.86,-2.26]){
      part(new T.CylinderGeometry(r+.2,b+.2,h,2,1,true,a,.025),0,y+h/2,0,0xe8faff)
      part(new T.RingGeometry(r-1.7,r-.3,7,1,a,.87).rotateX(-pi/2),0,y+h+.1,0,0xebfcff)
    }
  }
  function herbs(x,y,z){
    bead(x-4,y,z-1,8,2,4,basil,-.3)
    bead(x+4,y+1,z-4,4,2,7,0x82b632,-.5)
    bead(x+2,y+2,z+4,4,2,7,0x5aa136,.56)
  }
  function tomato(x,y,z){
    bead(x,y,z,10,9,10,red)
    bead(x-2,y+6,z+4,3,1.5,2,0xffb18b)
  }
  if(category==='salad'){
    round(19,63,38,0xeef2db,49)
    round(36,64,3,color)
    round(39,66,3,paper)
    round(44.75,52,10.5,index===2?0xf0da9a:0x6b9a3a,61)
    band(20,61,52.9,22,1.53,face)
    band(20,61,52.9,22,1.48,rear,pi)
    for(let i=0;i<21;i++){
      const a=i*2.4,r=10+38*Math.sqrt(i/20)
      bead(cos(a)*r,44+(i%3)*1.8,sin(a)*r,13,7,17,[0x7cbd42,0xa6cc46,0x5ba44a,0xd8e978,0x9b3660][i%5],-a)
    }
    if(index===0){
      for(let i=0;i<14;i++)bead(-19+13*cos(i*2.4),51+i%4*.5,13+12*sin(i*1.93),5,4,4,0xffca21)
      for(let i=0;i<6;i++)bar(5+i*5,51+i%3*.5,-10+3*i,3,5,34,0xff8835,.52)
      tomato(30,53,23);tomato(8,55,31)
    }else if(index===1){
      for(let i=0;i<5;i++){
        const x=-27+i*13,z=23-i*7
        bead(x,54,z,14,7,26,0xffe5bb,-.32)
        bar(x,59,z,2,2,19,0xe9b071,-.32)
      }
      tomato(29,52,21);herbs(10,62,9)
    }else if(index===2){
      for(let i=0;i<7;i++){
        const a=i*pi/3,r=i?29:0
        bead(r*cos(a),51,r*sin(a),27,15,22,0xffeda6)
        bar(29*cos(a),62,28*sin(a),6,3,7,0xff7940,a)
      }
      for(const [x,z] of [[-25,17],[21,24],[27,-8]]){
        round(60,12,4,0x488447,12,x,z,10)
        round(62,9,2,0xc9e984,9,x,z,10)
      }
    }else{
      for(const [x,z,a] of [[-27,18,.4],[7,31,2.2],[32,-6,1.1]]){
        for(let i=0;i<7;i++){
          const t=a+i*.63
          bead(x+11*cos(t),54,z+11*sin(t),9-i*.6,7,8-i*.5,i%2?0xffaa83:0xff764f,-t)
        }
      }
      round(55,15,8,paper,15,4,-2,12);round(60,9,3,egg,9,4,-2,12)
      tomato(33,53,23)
    }
    dome(40,28,57,64)
    topLabel(-16,68.3,-23,54,32,.18)
  }else if(category==='pasta'){
    part(new RoundedBoxGeometry(180,33,137,1,7),0,16.5,0,0x332431)
    part(new RoundedBoxGeometry(184,5,142,1,2),0,34,0,color)
    part(new RoundedBoxGeometry(174,3,132,1,1),0,37,0,index>=2?0x57342c:0x983422)
    part(new T.PlaneGeometry(108,24),0,17,69,'white',face)
    part(new T.PlaneGeometry(96,24).rotateY(pi),0,17,-69,'white',rear)
    const noodles=[0xf99837,0xffe2a7,0xb59663,0xffd44b][index]
    const base=[0xbf4220,0xedbf72,0x84604b,0xe59e43][index]
    const offset=index===2?-19:0,width=index===2?53:72
    // Under the loops the sauce follows their rise and supports the toppings.
    part(new T.CylinderGeometry(1.09,1.06,4,24).scale(width,1,52),offset,40,0,base)
    part(new T.CylinderGeometry(.38,1.09,8.5,24).scale(width,1,52),offset,46.25,0,base)
    for(let i=0;i<9;i++){
      const s=1-i*.084
      const g=new T.TorusGeometry(1,.047/s,4,16)
      g.scale(width*s,52*s,45*s).rotateX(-pi/2).rotateY(.1*sin(3*i))
      part(g,offset+6*cos(i),44+i*.89,5*sin(i),i%3?noodles:base)
    }
    if(index===0){
      for(const [x,z] of [[-23,22],[25,-22],[50,12],[15,33]]){
        round(51.5,11,9,0xa82d1d,11,x,z,10)
        round(56,8,2,0xff9072,8,x,z,10)
      }
      for(const [x,z] of [[-51,12],[35,30],[41,-25]])part(new T.TorusGeometry(12,2.8,4,10).rotateX(-pi/2),x,48.5,z,0x539530)
      herbs(-12,51,1)
    }else if(index===1){
      for(let i=0;i<9;i++){
        const a=i*2.4,x=cos(a)*49,z=sin(a)*31
        bar(x,50,z,19,7,9,0xc56547,a)
        bar(x,53.5,z,17,1,3,0xffdb9e,a)
      }
      bead(0,53,0,30,8,25,paper);bead(0,59,0,15,8,15,egg)
      for(let i=0;i<14;i++){
        const x=51*sin(i*3),z=36*cos(i*1.2)
        bar(x,51-6*Math.hypot(x/72,z/52),z,2,4,2,0x442d28,i)
      }
    }else if(index===2){
      for(let i=0;i<13;i++)bar(-18+25*cos(i*2.4),51+i%4*.4,19*sin(i*2.4),4,2,27,0x273d31,i*.94)
      round(48.5,21,21,paper,18,60,20);round(59,18,3,0x562820,18,60,20)
      round(42,22,8,paper,20,56,-23)
      for(let i=0;i<6;i++)part(new T.TorusGeometry(5,2,4,8).rotateX(-pi/2),56+10*cos(2.3*i),47+i*.15,-23+9*sin(2.3*i),0x86c34a)
      bead(41,50,-22,12,9,11,0xb5d75f)
    }else{
      for(let i=0;i<6;i++){
        bar(-35+i*4,50+i%2*2,15,4,6,43,0x55a548,.44)
        bar(-2+i*4,52+i%2*2,3,4,6,59,0xff7c72,.44)
        bar(32+i*4,50+i%2*2,-9,4,6,49,0xffbf25,.44)
      }
      tomato(35,53,30);tomato(54,52,21);herbs(15,55,14)
    }
    part(new RoundedBoxGeometry(180,32,138,1,7),0,51,0,null)
    for(const s of [-1,1]){
      bar(0,67.2,58*s,149,.4,1.5,0xe9fbff)
      bar(78*s,67.2,0,1.5,.4,107,0xfaffff)
    }
    topLabel(-42,67.6,-32,68,41,-.09)
  }else{
    const layer=[0xe4425b,0x659639,0xff982f,0x482331][index]
    const filling=[0xffd298,0xa6c557,0xffc349,0x6a3a2a][index]
    function radius(y){return 29+y*.15}
    let previous=0
    for(const [y,col] of [[13,layer],[31,filling],[39,paper],[50,layer],[57,filling],[66,paper]]){
      round((previous+y)/2,radius(y),y-previous,col,radius(previous))
      previous=y
    }
    part(new T.CylinderGeometry(40,30,66,24,1,true),0,33,0,null)
    band(34,36.8,33.9,19,1.92,face)
    band(34,36.8,33.9,19,1.84,rear,pi)
    round(67,44,3.2,color)
    round(69,39,2,paper)
    round(74,19,10,paper,34)
    for(let i=0;i<9;i++){
      const a=i*2*pi/9
      bead(23*sin(a),75,23*cos(a),12,10,12,paper)
    }
    if(index===0){
      for(const [x,z] of [[0,14],[15,-2],[-16,8]]){
        part(new T.CylinderGeometry(5,11,20,10),x,85,z,0xeb2f46)
        for(let i=0;i<7;i++){
          const a=i*2*pi/7
          bead(x+8.6*cos(a),84,z+8.6*sin(a),1.25,2,1.25,0xffdd88)
        }
      }
      herbs(10,96,6)
    }else if(index===1){
      bead(12,82,0,20,17,20,0x739637)
      bead(-10,82,-9,14,14,15,0x692938)
      for(let i=0;i<3;i++)bead(-18+i*11,84,13+i*3,9,10,10,0xfff2d6)
      bar(19,92,-12,19,4,10,0xe7b960,.54)
    }else if(index===2){
      for(let i=0;i<5;i++){
        const a=i*2*pi/5
        bead(20*sin(a),83,20*cos(a),14,9,9,0xff9226,a)
      }
      bead(1,87,0,12,12,12,0xef3b46);herbs(8,97,0)
    }else{
      for(let i=0;i<6;i++){
        const a=i*pi/3
        bar(21*cos(a),82,21*sin(a),14,17,14,0x5d2e27,a)
      }
      for(let i=0;i<4;i++)round(82+i*4,13-3*i,6,paper,17-3*i,0,0,12)
      bead(6,96,1,6,3,4,0x53291b)
    }
    dome(68,34,35,42)
    topLabel(-8,102.3,-14,36,20,.15)
  }
  const model=new T.Group()
  model.name=name
  const material=new T.MeshBasicMaterial({map:label(item,category,code),vertexColors:true})
  model.add(new T.Mesh(mergeGeometries(food).scale(.001,.001,.001),material),
    new T.Mesh(mergeGeometries(plastic).scale(.001,.001,.001),clear))
  const size=new T.Box3().setFromObject(model).getSize(new T.Vector3())
  return {name,price,category,model,size,sku:category+'-'+code}
}

export function makeDeli(){
  return Object.fromEntries(Object.entries(menu).map(([category,list])=>[
    category,list.map(([code,...item],index)=>pack(item,category,index,code))
  ]))
}
