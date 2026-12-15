import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {PI,cos,sin}=Math
// The first column is part of the saved SKU. Keep it with the product when reordering.
const breads=[
  [180,'メロンパン',158,'#227657','MELON BUN','melon'],
  [181,'粒あんぱん',145,'#993950','RED BEAN','bean'],
  [182,'チョコリング',169,'#693754','CHOCOLATE','ring'],
  [183,'クロワッサン',179,'#24589a','CROISSANT','croissant'],
  [184,'カレーパン',192,'#b44e19','CURRY BUN','curry']
]
const sandwiches=[
  [185,'たまごサンド',268,'#c26a12','EGG SALAD','egg'],
  [186,'ハムレタス',298,'#168172','HAM & LETTUCE','ham'],
  [187,'ロースカツ',398,'#973c2c','PORK CUTLET','pork'],
  [188,'いちごサンド',378,'#ca3864','STRAWBERRY','berry']
]

// The two stickers and the solid vertex colours share one atlas per flavour.
function labels([name,price,accent,en],sandwich,code){
  const sheet=document.createElement('canvas')
  sheet.width=512;sheet.height=512
  const c=sheet.getContext('2d'),cream='#fffae8',ink='#322a45'
  function rect(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function word(s,x,y,size,width,color){
    c.font='900 '+size+'px Arial,"Yu Gothic","Microsoft YaHei",sans-serif'
    c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,width)
  }
  function dot(x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill()
  }
  rect('white',0,0,512,512)
  rect(accent,0,0,512,240)
  rect(cream,8,8,496,224)
  rect(accent,8,8,496,53)
  dot(44,33,21,'#ffd36c');dot(53,29,18,accent)
  word('✦',54,26,22,22,cream)
  word(sandwich?'月見キッチン  /  SANDWICH':'月見ベーカリー  /  BAKERY',275,34,31,412,cream)
  word(name,256,123,81,458,ink)
  rect(accent,20,177,472,3)
  word(en,143,207,26,225,accent)
  word('税込  '+price+'円',377,207,34,209,ink)
  rect(cream,0,256,512,229)
  rect(accent,0,256,512,44)
  word('月見マート　'+name,256,279,29,462,cream)
  word(sandwich?'要冷蔵　10℃以下で保存':'直射日光・高温多湿を避けて保存',256,325,24,480,ink)
  word('製造所　月見フーズ　月見坂 2-4',256,357,23,478,ink)
  for(let i=0,x=66;x<445;i++){
    const w=1+(code+3*i+i*i)%6
    rect(ink,x,382,w,57);x+=w+2+i%3
  }
  word('4 972016  84'+code,256,462,20,361,ink)
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

const wrap=new T.MeshBasicMaterial({color:0xe6fbff,transparent:true,opacity:.11,depthWrite:false})

// Extrude a folded side profile (y,z) along x. All design dimensions are mm.
function prism(width,profile){
  const shape=new T.Shape(profile.map(([y,z])=>new T.Vector2(-z,y)))
  return new T.ExtrudeGeometry(shape,{depth:width,bevelEnabled:false})
    .translate(0,0,-width/2).rotateY(PI/2)
}
function pack(item,category,code){
  const [name,price,accent,,kind]=item,parts=[],sandwich=category==='sandwich'
  const model=new T.Group()
  function add(geometry,x,y,z,color,label){
    const g=geometry.index?geometry.toNonIndexed():geometry
    const {normal,uv}=g.attributes
    const rgb=[],tint=new T.Color(color)
    for(let i=0;i<uv.count;i++){
      const k=label?1:.78+.23*normal.getY(i)+.19*normal.getZ(i)-.155*normal.getX(i)
      rgb.push(tint.r*k,tint.g*k,tint.b*k)
      if(label)uv.setXY(i,(3+uv.getX(i)*506)/512,(label==='front'?275:29)/512+uv.getY(i)*.45)
      else uv.setXY(i,.985,.021)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    parts.push(g.translate(x,y,z))
  }
  function box(x,y,z,w,h,d,color,a=0){
    add(new T.BoxGeometry(w,h,d).rotateZ(a),x,y,z,color)
  }
  function oval(x,y,z,w,h,d,color,a=0){
    add(new T.IcosahedronGeometry(1,0).scale(w,h,d).rotateZ(a),x,y,z,color)
  }
  function sticker(x,y,z,w,h,back=false,tilt=0){
    const plane=new T.PlaneGeometry(w,h).rotateY(back?PI:0).rotateX(tilt)
    add(plane,x,y,z,'white',back?'back':'front')
  }

  let film
  if(sandwich){
    // Two wedges stand with their freshly cut edges towards the customer.
    film=prism(92,[[0,39],[145,39],[145,34],[73,-40],[63,-40],[0,22]])
    const cut=[[4,35],[137,35],[69,-33]]
    for(const x of [-21,21]){
      const slice=(dx,w,color)=>add(prism(w,cut),x+dx,0,0,color)
      for(const s of [-1,1]){
        slice(s*14,12,'#fff3d8')
        for(let i=0;i<8;i++){
          const y=14+i*15,dx=s*14+sin(i*4)*3
          add(new T.CircleGeometry(.84,5).scale(.83,1.19,1),x+dx,y,35.05,'#ebd5aa')
        }
      }
      if(kind==='egg'){
        slice(0,16,'#ffc941')
        for(let i=0;i<13;i++)oval(x+sin(i*4)*4,11+i*9.7,35,3.5,6,2.1,
          i%3===0?'#f8a71f':'#fffce4',i*.7)
      }else if(kind==='berry'){
        slice(0,16,'#fffdf8')
        for(let i=0;i<4;i++){
          const y=24+i*31
          oval(x,y,35,8.2,12,2.2,'#f03c4e')
          oval(x,y+1,36.75,3.6,7.8,1.1,'#ff9f91')
          for(const s of [-1,1])oval(x+s*4.5,y-1,36.8,.63,1,.47,'#fff49c')
        }
      }else{
        const pork=kind==='pork'
        slice(-5,6,pork?'#d6dc75':'#51ac47')
        slice(0,4,pork?'#994427':'#f98084')
        slice(4.5,5,pork?'#d98339':'#f5c949')
        slice(7.5,1,'#fffdea')
        for(let i=0;i<12;i++){
          const y=12+10.4*i
          oval(x-5,y,35,3.3,7.1,2.7,i%2?'#b0d659':'#6ca442',sin(i))
          box(x+2.6,y,35.8,6+.8*sin(i*2),10.6,1.8,
            pork?(i%3?'#bf6f35':'#ebad58'):(i%2?'#f88080':'#ffaf92'),.09*sin(i))
        }
      }
    }
    box(0,2.1,30,92,4.2,18,accent)
    box(0,144,36.5,92,8,6,accent)
    box(0,142,39.55,91,1,.9,'#fff3c7')
    for(const s of [-1,1])box(s*43.5,72,39.2,2.7,139,.8,accent)
    sticker(0,31,40,80,37)
    // The reverse label adheres to the upper slope of the triangular sleeve.
    sticker(0,108.6,-4.25,76,35,true,Math.atan2(74,72))
  }else{
    film=prism(133,[[0,-12],[0,12],[14,29],[129,29],[145,3],[145,-3],[129,-29],[14,-29]])
    box(0,5,0,134,10,25,accent)
    box(0,146,0,134,10,7,accent)
    for(const y of [144,148])box(0,y,0,133,1,7.6,'#ffdf9c')
    for(const s of [-1,1]){
      box(s*64,71,29,3,114,1.2,accent)
      box(s*60,71,29,1,114,.9,'#fff6da')
      box(s*56,86,29.2,1.5,31,.7,'#fffbe0',-.18)
    }
    sticker(0,109,29.8,94,39)
    sticker(0,76,-29.8,93,42,true)
    if(kind==='ring'){
      add(new T.TorusGeometry(34,16,8,24),0,60,-3,'#ee9945')
      add(new T.TorusGeometry(34,15,8,24),0,60,5,'#633133')
      for(let i=0;i<33;i++){
        const a=i*2.4,d=34+sin(i*4)*8
        box(cos(a)*d,60+sin(a)*d,5+Math.sqrt(225-(d-34)**2)-.4,5.4,1.9,1.9,
          ['#ef87a6','#ffd778','#fff8d4'][i%3],i*.73)
      }
    }else if(kind==='croissant'){
      // Taper each rolled layer along the arc of the pastry.
      for(let i=-4;i<=4;i++){
        const a=i*.39,w=1-.16*Math.abs(i)
        const g=new T.SphereGeometry(1,9,6).scale(13*w+6,22*w,20*w).rotateZ(-a)
        add(g,49*sin(a),20+48*cos(a),0,i%2?'#db7028':'#f9a73c')
        oval(49*sin(a),20+48*cos(a)+3*w,18.9*w,9*w,2.5*w,1.72*w,'#ffe28c',-a)
      }
    }else{
      const curry=kind==='curry',melon=kind==='melon'
      const width=curry?56:50,height=curry?40:50,y=height+10
      const crust=melon?'#ffcf69':curry?'#e88a32':'#bd5720'
      const profile=[[0,-20],[.71,-19],[.92,-14],[1,-5],[.966,6],[.835,14],[.59,20],[.30,23],[0,24]]
      const bun=new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),20)
        .rotateX(PI/2).scale(width,height,1)
      add(bun,0,y,0,crust)
      if(melon){
        // Fine scored diamonds following the domed surface.
        for(const side of [-1,1])for(let j=-2;j<=2;j++){
          const offset=j*.34,points=[]
          for(let i=0;i<=9;i++){
            const t=(i/4.5-1)*Math.sqrt(.91**2-offset**2)
            const radius=Math.hypot(t,offset)
            const k=profile.findIndex(([r],i)=>i>4 && r<radius)
            const [r0,z0]=profile[k-1],[r1,z1]=profile[k]
            points.push(new T.Vector3((t-offset)*35.355,y+side*(t+offset)*35.355,
              z0+(z1-z0)*(radius-r0)/(r1-r0)-.5))
          }
          add(new T.TubeGeometry(new T.CatmullRomCurve3(points),9,1.58,4),0,0,0,'#b66925')
        }
      }else if(curry){
        for(let i=0;i<58;i++){
          const a=2.4*i,r=.91*Math.sqrt(i/58)
          box(width*r*cos(a),y+height*r*sin(a),23*Math.sqrt(1-r*r),4,2,3,
            i%3?'#ffc566':'#a84e1f',i*1.34)
        }
      }else{
        for(let i=0;i<25;i++){
          const r=3.5*Math.sqrt(i),a=i*2.4
          oval(r*cos(a),y+r*sin(a),23.84-r*r*.005,1.55,3,.94,
            i%4?'#47222b':'#ffd793',a*3.76)
        }
      }
    }
  }
  const solid=mergeGeometries(parts)
  const material=new T.MeshBasicMaterial({map:labels(item,sandwich,code),vertexColors:true})
  model.add(new T.Mesh(solid,material),new T.Mesh(film,wrap))
  model.name=name
  for(const child of model.children)child.geometry.scale(.001,.001,.001)
  const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3())
  return {model,name,price,category,size,sku:category+'-'+code}
}

export function makeBakery(){
  return {
    bread:breads.map(([code,...item])=>pack(item,'bread',code)),
    sandwich:sandwiches.map(([code,...item])=>pack(item,'sandwich',code))
  }
}
