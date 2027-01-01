import {openStore} from './store.js'
import {diffusers} from './shelves.js'
import {nightSky} from '../city/night.js'
import {wetShader, createWetMaterial} from '../city/wet-shader.js'
import {GROUND_PALETTE,shopApron,sidewalkPattern} from '../city/ground-textures.js'
import {CURB} from '../city/layout.js'
import {cityBike} from './bike.js'
import {vending} from './vending.js'
import {plantPots} from './plants.js'
import {createProfile} from '../runtime/storage/profile.js'
import {finishes,surfaceMaterial} from '../render/surface.js'
import {createMeshBuilder} from '../render/mesh-builder.js'
import {buildOrganicTree} from '../city/craft.js'
import {sunLayer} from '../render/sun.js'
import {addContact,movingMaterial} from '../render/moving.js'
import {windowGlass} from '../render/probes.js'
import {createShopLighting} from '../render/shop-lighting.js'
import * as T from 'three'

// The original corner occupies lot zero. Its shop interactions stay private to this module.
export function createHomeBlock(scene,{storageBackend,environment,sharedStreet=false}={}){
  const pi=Math.PI, H=pi/2, {sin,cos}=Math, V=T.Vector3, col=c=>new T.Color(c)
  let seed=883
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const pick=a=>a[Math.floor(rand()*a.length)]
  const ground=new T.Group(), town=new T.Group()
  scene.add(ground,town)
  const obstacles=[],radius=.21
  let parent=ground, frame=new T.Matrix4()
  function local(x,y,z,a,fn){
    const saved=frame
    frame=frame.clone().multiply(new T.Matrix4().makeRotationY(a).setPosition(x,y,z))
    fn()
    frame=saved
  }
  function mesh(geo,mat,x,y,z,rx=0,ry=0,rz=0){
    const m=new T.Mesh(geo,mat)
    m.rotation.set(rx,ry,rz,'YXZ')
    m.position.set(x,y,z)
    m.applyMatrix4(frame)
    parent.add(m)
    return m
  }
  // Bake cel lighting into the static geometry, and batch the ink lines separately.
  const cube=new T.BoxGeometry(), ball=new T.IcosahedronGeometry(1,0)
  const tube=new T.CylinderGeometry(1,1,1,10), edges=new T.EdgesGeometry(cube)
  let pos=[],rgb=[],ink=[],normals=[],unlit=[],interior=null
  const up=new V(0,1,0),p=new V(),n=new V(),q=new T.Quaternion(),mat=new T.Matrix4()
  function shape(g,x,y,z,w,h,d,color,line=false,rotation){
    q.identity()
    if(rotation?.isQuaternion) q.copy(rotation)
    else if(rotation) q.setFromEuler(new T.Euler(...rotation,'YXZ'))
    mat.compose(p.set(x,y,z),q,n.set(w,h,d)).premultiply(frame)
    // Keep walking bounds in sync with the individual parts before batching.
    if(parent===town){
      if(!g.boundingBox)g.computeBoundingBox()
      const b=g.boundingBox.clone().applyMatrix4(mat)
      if(b.max.y>.30 && b.min.y<1.93)obstacles.push(b.expandByScalar(radius))
    }
    const a=g.attributes, base=col(color), normal=new T.Matrix3().getNormalMatrix(mat)
    let kind
    if(interior){
      kind=interior.wood.has(color)?finishes.wood+(h>Math.max(w,d)?16:0):
        interior.metal.has(color)?finishes.iron:interior.emit.has(color)?finishes.bulb:
        y<.28?finishes.stone:finishes.paint
    }

    for(let i=0;i<(g.index?.count??a.position.count);i++){
      const j=g.index?g.index.getX(i):i
      p.fromBufferAttribute(a.position,j).applyMatrix4(mat)
      n.fromBufferAttribute(a.normal,j).applyMatrix3(normal).normalize()
      const k=n.y>.65?1.18:n.y<-.6?.41:n.x>.5?.63:n.z>.5?.94:n.x<-.5?.76:.57
      pos.push(p.x,p.y,p.z)
      if(interior)interior.tags.push(kind)
      const outside=parent===town && (p.y>4.45 || p.x>3.22 || p.x< -6.6 || p.z>1.25 || p.z< -6.5)
      if(environment&&parent.userData.moving){
        normals.push(n.x,n.y,n.z)
        rgb.push(base.r,base.g,base.b)
        continue
      }
      if(environment&&parent===town&&!interior){
        normals.push(n.x,n.y,n.z)
        unlit.push(base.r,base.g,base.b,outside||p.z>.74||p.x>3?1:0)
      }
      if(outside){
        const lamp=Math.max(0,1-((p.x-5.96)**2+(p.y-6)**2+(p.z-2.98)**2)/26)
        const warm=Math.max(0,1-((p.z-.5)**2+(p.y-2)**2)/10)
        const vending=Math.max(0,1-((p.x+5.8)**2+(p.z-1.67)**2)/7)
        rgb.push(base.r*k*(.45+warm+vending*1.5+lamp*.68),base.g*k*(.55+warm*.52+lamp*1.49),base.b*k*(.75+lamp*2+vending*.2))
      }else rgb.push(base.r*k,base.g*k,base.b*(k*.85+.15))
    }
    if(line){
      const e=(g===cube?edges:new T.EdgesGeometry(g,38)).attributes.position
      for(let i=0;i<e.count;i++){
        p.fromBufferAttribute(e,i).applyMatrix4(mat)
        ink.push(p.x,p.y,p.z)
      }
    }
  }
  function box(x,y,z,w,h,d,c,l=false,a=0){shape(cube,x,y,z,w,h,d,c,l,a?[0,a,0]:null)}
  function rod(x,y,z,X,Y,Z,r,c){
    const v=new V(X-x,Y-y,Z-z)
    const h=v.length()
    shape(tube,(x+X)/2,(y+Y)/2,(z+Z)/2,r,h,r,c,false,new T.Quaternion().setFromUnitVectors(up,v.normalize()))
  }
  function cyl(x,y,z,r,h,c){shape(tube,x,y,z,r,h,r,c)}
  function wire(points,r,c,steps=16){
    const line=new T.CatmullRomCurve3(points.map(a=>new V(...a)))
    shape(new T.TubeGeometry(line,steps,r,8),0,0,0,1,1,1,c)
  }
  function geo(vertices){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    return g
  }
  function flush(){
    console.assert(pos.length===rgb.length && pos.every(Number.isFinite) && ink.every(Number.isFinite), "Invalid model geometry")
    const g=geo(pos)
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    const material=unlit.length?surfaceMaterial(environment,{corner:true}):movingMaterial(normals.length?environment:null)
    if(interior){
      g.setAttribute('aFinish',new T.Uint8BufferAttribute(interior.tags,1))
      lighting.finish(material,'mixed',[[-4.3,3.18,-2.45,2.5],[-1.1,3.18,-.6,-2.6],
        [1.39,3.18,-2.45,2.2],[-1.1,3.18,-4.6,-3.2]])
    }
    Object.assign(material,{polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})
    const batch=new T.Mesh(g,material)
    if(interior&&environment?.shadows)batch.layers.enable(sunLayer)
    if(normals.length){
      g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
      if(unlit.length){
        g.setAttribute('unlit',new T.Float32BufferAttribute(unlit,4))
        batch.layers.enable(sunLayer)
      }
      normals=[];unlit=[]
    }
    parent.add(batch)
    if(ink.length) parent.add(new T.LineSegments(geo(ink),new T.LineBasicMaterial({color:0x10132c,transparent:true,opacity:.56})))
    pos=[];rgb=[];ink=[]
  }
  function texture(w,h,draw){
    const el=document.createElement('canvas')
    el.width=w;el.height=h
    const c=el.getContext('2d')
    draw(c,w,h)
    const tex=new T.CanvasTexture(el)
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
    return tex
  }
  function rect(c,color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function disc(c,color,x,y,r){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,pi*2);c.fill()}
  function text(c,s,x,y,size,color,weight=900){
    c.fillStyle=color
    c.font=weight+' '+size+'px Arial,"Yu Gothic","Microsoft YaHei",sans-serif'
    c.textAlign='center';c.textBaseline='middle'
    c.fillText(s,x,y)
  }
  function panel(map,x,y,z,w,h,angle=0,opacity=1,tilt=0){
    return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:opacity<1,opacity,depthWrite:opacity===1}),x,y,z,tilt,angle)
  }
  function label(str,bg,fg='#fff',ratio=3,size=.63){
    return texture(128*ratio,128,(c,w,h)=>{
      rect(c,bg,0,0,w,h);text(c,str,w/2,69,h*size,fg)
    })
  }
  const glowMap=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    for(const [t,f] of [[0,1],[.13,.63],[.33,.25],[.65,.065],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+f+')')
    rect(c,g,0,0,128,128)
  })
  function glow(x,y,z,w,h,color,opacity){
    const s=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,opacity,blending:T.AdditiveBlending,depthWrite:false}))
    s.position.set(x,y,z).applyMatrix4(frame);s.scale.set(w,h,1)
    parent.add(s);return s
  }
  function shade(x,y,z,w,d,opacity=.75){
    const m=panel(glowMap,x,y,z,w,d,0,opacity,-H)
    m.material.color.set(0x090e26)
    return m
  }
  const dark=0x22253b,metal=0x586383,steel=0x9eb2d7,ivory=0xffe7ba,teal=0x17d6c1, gold=0xffb331,red=0xf43e54
  const moon='#154174',mint='#12d4b1',lemon='#ffbd30',pink='#fb4754'
  function logo(c,x,y,r){
    disc(c,moon,x,y,r)
    disc(c,'#ffcf49',x,y,r*.74)
    disc(c,moon,x+r*.26,y-r*.21,r*.64)
    text(c,'✦',x+r*.33,y-r*.22,r*.76,'#fffbde')
  }
  function lightbox(c,w){
    const wash=c.createLinearGradient(0,0,0,160)
    wash.addColorStop(0,'#17243e88')
    wash.addColorStop(.17,'#40230008')
    wash.addColorStop(.46,'#fffde81d')
    wash.addColorStop(.9,'#17243e09')
    wash.addColorStop(1,'#17243e88')
    rect(c,wash,0,0,w,160)
    for(let x=0;x<=w;x+=320){
      rect(c,'#17243e68',x-1,0,2,160)
      for(const y of [8,152])disc(c,'#44536b',x< w?x+6:x-6,y,1.4)
    }
  }
  const brand=texture(1600,160,(c,w,h)=>{
    rect(c,'#fffce3',0,0,w,h)
    for(const x of [0,1190]){
      rect(c,mint,x,19,410,63)
      rect(c,lemon,x,90,410,19);rect(c,pink,x,117,410,24)
    }
    logo(c,509,80,71)
    text(c,'月見マート',880,88,111,moon)
    lightbox(c,w)
  })
  const sideBrand=texture(1280,160,(c,w,h)=>{
    rect(c,'#fffce3',0,0,w,h)
    for(const x of [0,1020]){
      rect(c,mint,x,19,260,63);rect(c,lemon,x,90,260,19);rect(c,pink,x,117,260,24)
    }
    logo(c,359,80,71);text(c,'TSUKIMI',711,85,131,moon)
    lightbox(c,w)
  })
  const logoSign=texture(512,576,(c,w,h)=>{
    rect(c,'#fffce6',0,0,w,h);logo(c,256,197,167)
    text(c,'月見マート',256,441,86,moon)
    rect(c,mint,0,520,w,30);rect(c,pink,0,550,w,26)
  })
  function poster(i){
    return texture(512,728,c=>{
      c.scale(2,2)
      const bg=['#d83832','#0a7778','#f29528','#272d68'][i],fg='#fffbdf'
      rect(c,fg,0,0,256,364);rect(c,bg,6,6,244,352)
      for(let k=0;k<30;k++){
        const a=k*2.4
        disc(c,'#ffd69585',128+107*cos(a),178+103*sin(a),1+k%3)
      }
      disc(c,'#fff7cf25',128,182,92)
      if(i===0){
        disc(c,'#742942',128,180,77);disc(c,fg,128,176,74)
        for(let j=0;j<10;j++){
          const x=125+cos(j*2.4)*Math.sqrt(j)*17,y=176+sin(j*2.4)*Math.sqrt(j)*17
          disc(c,'#a7451e',x,y,23);disc(c,'#eb7722',x-2,y-5,19)
          for(let m=0;m<13;m++)disc(c,'#ffb535',x+sin(m*3)*14,y-6+cos(m*7)*12,3)
        }
        disc(c,'#ffdd4a',183,207,21);disc(c,fg,183,207,16)
        for(let k=0;k<7;k++)disc(c,'#eed147',183+cos(k*.9)*9,207+sin(k*.9)*9,5)
      }else if(i===1){
        c.fillStyle='#90502e'
        c.fill(new Path2D('M75 147 H181 L169 254 H87 Z'))
        for(let j=0;j<7;j++)rect(c,'#c66e35',85+13*j,158,6,80)
        rect(c,fg,70,139,116,14)
        rect(c,'#153954',80,172,96,52)
        logo(c,128,198,25)
        for(let j=0;j<3;j++){
          c.lineWidth=4;c.strokeStyle=fg
          c.beginPath();c.moveTo(106+21*j,128);c.bezierCurveTo(118+21*j,110,89+21*j,101,109+21*j,86);c.stroke()
        }
      }else if(i===2){
        c.fillStyle=fg
        c.fill(new Path2D('M51 207 L108 111 Q128 82 148 111 L207 207 Q222 239 192 243 H64 Q35 239 51 207'))
        for(let j=0;j<60;j++)rect(c,'#c9a25f5e',128+sin(j*7)*(26+j*.55),129+j*1.63,4,2)
        rect(c,'#1a3041',97,178,62,66)
        rect(c,'#fc6b4d',108,196,40,23)
        text(c,'紅鮭',128,208,16,fg)
      }else{
        for(const [x,y,r,col] of [[93,173,70,'#ffc662'],[177,128,46,'#fd869b'],[163,204,51,'#68cfff']]){
          for(let j=0;j<26;j++)for(let k=1;k<8;k++){
            const a=pi*j/13,d=r*k/7
            disc(c,col,x+cos(a)*d,y+sin(a)*d+12*(k/7)**2,1+k*.108)
          }
        }
      }
      rect(c,fg,38,18,180,12)
      text(c,'T S U K I M I    M A R T',128,24,8,bg)
      text(c,['新 発 売','深夜限定','おにぎり','夏  祭'][i],128,59,45,fg)
      text(c,['からあげ','月見珈琲','紅鮭 入荷','花火大会'][i],128,291,44,'#fff9ab')
      text(c,['サクサクの衣に、旨みたっぷり','淹れたてをどうぞ','おいしさを包んで','月見坂   8.17   19時'][i],128,333,14,fg)
    })
  }
  const ads=[0,1,2,3].map(poster)

  // The street and the raised pavement share one reflected view.
  const mirror=new T.PerspectiveCamera()
  const reflection=new T.WebGLRenderTarget(1024,768,{type:T.UnsignedByteType,samples:0})
  const riverReflection=new T.WebGLRenderTarget(512,384,{type:T.UnsignedByteType,samples:0})
  const clock={value:0}
  const mirrorY={value:0}
  const wetHome={wetShader,reflection,clock,mirrorY,environment}
  function surface(x,y,z,w,d,walk,draw){
    const paint=texture(2048,2048,(c,W,D)=>{
      c.scale(W/w,D/d);c.translate(w/2-x,d/2-z)
      draw(c)
    })
    const apron=sharedStreet&&walk
    const geo=apron?shopApron(w,d,x,z):new T.PlaneGeometry(w,d)
    mesh(geo,createWetMaterial(wetHome,paint,walk,{apron}),x,y,z,-H)
  }
  function light(c,x,z,w,h,rgb){
    c.save();c.translate(x,z);c.scale(w,h)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,rgb);g.addColorStop(1,rgb.slice(0,7)+'00')
    rect(c,g,-1,-1,2,2);c.restore()
  }
  box(0,-.36,0,16,.65,16,0x171e2d)
  box(0,-.695,0,15.84,.12,15.84,0x101522)
  box(0,-.54,0,16,.036,16,0x364258)
  box(0,-.045,0,16,.09,16,0x2f384a)
  shade(0,-.85,0,30,28,.97)
  const apronEnd=sharedStreet?CURB:8
  surface(0,.005,(apronEnd-8)/2,16,8+apronEnd,0,c=>{
    rect(c,GROUND_PALETTE.asphalt,-8,-8,16,16)
    light(c,0,3,7,5,'#ff7b4396')
    light(c,-5.8,3.8,1.9,4,'#ff185eae')
    light(c,6,-2,3,7,'#266dbc88')
    light(c,6.8,-6,1.2,3,'#19dbda88')
    const white='#ccd6e4'
    for(let j=0;j<6;j++)rect(c,white,1.82,4+j*.69,2.65,.39)
    rect(c,white,1.16,4.08,.16,3.92)
    rect(c,white,-8,4,8.4,.095)
    rect(c,white,5.08,-8,.09,10.5)
    c.save();c.translate(6.23,.15);c.rotate(-H)
    text(c,'止 ま れ',0,0,.76,white);c.restore()
    for(let i=0;i<5200;i++)rect(c,'#10152438',rand()*16-8,rand()*16-8,rand()*.06,.014)
  })
  box(-1.65,.075,-2.18,12.7,.15,11.64,0x374052,true)
  surface(-1.65,.159,-2.18,12.7,11.64,1,c=>{
    rect(c,sharedStreet?sidewalkPattern(c):GROUND_PALETTE.sidewalk,-8,-8,13,12)
    if(!sharedStreet)for(let j=-10;j<6;j++)for(let i=-10;i<7;i++){
      rect(c,'#1b223255',i*.8,j*.8,.8,.018)
      rect(c,'#1b223255',i*.8,j*.8,.018,.8)
      rect(c,pick(['#2b33443c','#4752662a','#2f384a34']),i*.8+.018,j*.8+.018,.782,.782)
      rect(c,'rgba(176,194,220,0.11)',i*.8+.018,j*.8+.018,.782,.014)
    }
    light(c,-1,.6,7.5,sharedStreet?3.02:4.35,sharedStreet?'#ff9a50a8':'#ff9a50ef')
    light(c,3,-1,2,4,'#ff995cbb')
    light(c,-5.8,1.4,1.8,sharedStreet?2.2:3,'#ff336688')
    light(c,-7.2,2.6,2,sharedStreet?1:2,'#35ffd577')
    light(c,4,sharedStreet?2.02:3,1.9,sharedStreet?1.6:2,'#39a7ffab')
    for(const x of [-6.99,-5,-2.09,.02,2.34,3.91])light(c,x,1.35,.83,2.3,'#16194666')
    for(let x of [-4.65,-2.38]){
      rect(c,'#f3e3c9',x,1.28,.066,2.04)
      rect(c,'#f3e3c9',x-.1,3.25,.27,.07)
    }
    rect(c,'#f3e3c9',-4.65,1.28,2.3,.06)
    text(c,'P',-3.47,2.6,.69,'#ebd7b8')
    for(let x=-7.5;x<4.7;x+=.5)light(c,x,.67,.95,.53,'#160d2f9a')
    for(const [x,z,w,d] of [[-5.83,1.1,1.42,1],[-7.25,2.3,.7,.6],[2.6,1.4,1.6,.68],[3.95,-2,.62,.7],[3.4,-5,1.8,2.4],[-7,-4,1.8,5]])light(c,x,z,w,d,'#090c22ff')
  })
  for(let i=0;i<14;i++)box(4.59,.125,-7.59+i*.82,.2,.22,.808,0x8392b1,true)
  if(!sharedStreet){
    for(let i=0;i<16;i++)box(-7.61+i*.79,.125,3.57,.778,.22,.2,0x8594ad,true)
    box(4.663,.125,3.57,.062,.22,.2,0x8392b1)
    for(let i=0;i<8;i++){
      box(2.11+i*.28,.175,3.23,.273,.034,.37,0xe59d3d)
      for(let k=0;k<3;k++)for(let j=0;j<4;j++)cyl(2.02+i*.28+k*.084,.2,3.11+.08*j,.021,.019,gold)
    }
  }
  function drain(x,z,a){
    local(x,.019,z,a,()=>{
      box(0,0,0,.86,.027,.25,dark,true)
      for(let i=0;i<13;i++)box(-.39+i*.065,.02,0,.026,.02,.23,metal)
    })
  }
  if(!sharedStreet)for(let x of [-6.4,-1,4.2])drain(x,3.84,0)
  for(let z of [-4,.7])drain(4.88,z,H)
  for(let [x,z] of sharedStreet?[[5.86,2.68]]:[[-2,5.55],[5.86,2.68]]){
    cyl(x,.014,z,.49,.02,metal);cyl(x,.026,z,.458,.012,dark)
    for(let k=0;k<3;k++)for(let i=0;i<12;i++){
      const r=.13+k*.12,a=i*pi/6+k*.22
      box(x+r*sin(a),.035,z+r*cos(a),.058+.039*k,.009,.05,metal,false,a)
    }
  }
  flush()
  parent=town

  // Interior
  const wood=0xd7884c,white=0xfff8db,coffee=0x6e4147
  const lighting=createShopLighting(environment,town)
  interior={tags:[],wood:new Set([wood,coffee,0x743e34,0xb76c43,0xae6a44,0xc59258,0xb27e51,0xaa6e42]),
    metal:new Set([steel,metal,0x7794aa,0xb4b5a9]),emit:new Set([white,0xfffdef,0xdbffff,0xacefff])}
  box(-1.85,.21,-2.85,9.4,.1,6.7,0xdfb18d,true)
  for(let i=0;i<13;i++)for(let j=0;j<9;j++)box(-6.19+i*.72,.266,-5.805+j*.738,.715,.015,.733,pick([0xeedfc9,0xe5d5bf,0xeaddcb]))
  box(-1.85,1.86,-6.14,9.4,3.26,.15,0x616682,true)
  box(-6.48,1.86,-2.85,.15,3.26,6.7,metal,true)
  box(-5.7,1.86,.445,1.73,3.26,.12,0x90849a,true)
  box(2.78,1.86,-4.8,.15,3.26,2.8,metal,true)
  box(-1.85,1.86,-6.05,9.14,3.2,.05,ivory)
  box(-6.39,1.86,-2.85,.05,3.2,6.5,ivory)
  box(2.69,1.86,-4.76,.05,3.2,2.63,ivory)
  const staffDoorX=-5.57
  box(staffDoorX,1.42,-5.98,1.22,2.3,.1,coffee,true)
  box(staffDoorX,1.4,-5.91,1.11,2.24,.06,0xbc8e77)
  box(staffDoorX,1.978,-5.874,.921,.51,.024,0x805242)
  box(staffDoorX,1.978,-5.856,.855,.462,.018,0x47557a)
  for(let i=-2;i<=2;i++)box(staffDoorX+i*.177,1.978,-5.84,.023,.51,.018,metal)
  panel(label('STAFF ONLY','#4c3a43','#fffedd',5),staffDoorX,1.46,-5.87,.78,.156)
  box(staffDoorX+.37,1.27,-5.83,.14,.06,.12,steel)
  const fixtures=[]
  function shopBox(...args){
    const count=obstacles.length
    box(...args)
    // Undo the walking clearance for the actual shelf boards and counter.
    if(obstacles.length>count)fixtures.push(obstacles.at(-1).clone().expandByScalar(-radius))
  }
  const profile=createProfile(new URLSearchParams(location.search).get('profile'),storageBackend)
  const store=openStore({town,local,box:shopBox,fixtures,cyl,rod,panel,shade,glow,texture,rect,disc,text,label,logo,ads,profile})
  for(let i=0;i<3;i++){
    box(-.77,.28,-.48-i*.63,.35,.006,.075,0xf68443)
    for(let s of [-1,1])box(-.77+s*.09,.283,-.63-i*.63,.262,.007,.052,0xf68443,false,-s*.56)
  }
  // Recessed twin diffusers sit below the rails of the suspended ceiling.
  for(const z of diffusers.z)for(const x of diffusers.x){
    box(x,3.271,z,2.09,.126,.337,0xd6c8af,true)
    box(x,3.204,z,2.016,.018,.29,0x70655c)
    for(const s of [-1,1]){
      box(x,3.179,z+s*.07,1.97,.039,.117,0xfffdef)
      box(x+s,3.18,z,.044,.064,.32,0xeee4d4)
    }
    glow(x,3.11,z,3.8,1.7,0xffb14d,.43)
  }
  for(let x=-6.35;x<2.72;x+=.9)box(x,3.315,-2.85,.016,.017,6.66,0xb9ad98)
  for(let z=-5.97;z<.5;z+=.6)box(-1.85,3.314,z,9.34,.018,.016,0xc3b69f)
  for(const x of [-4.1,-.5]){
    box(x,3.294,-3.57,.82,.06,.55,white)
    box(x,3.26,-3.57,.76,.018,.49,metal)
    for(let j=-5;j<=5;j++)box(x,3.245,-3.57+j*.043,.76,.019,.023,0xdfdace)
  }
  // One continuous printed valance on the five-door refrigerated case.
  const cooler=texture(1792,196,(c,w,h)=>{
    const sea='#154257',cream='#fff4d1'
    rect(c,sea,0,0,w,h)
    for(let j=0;j<11;j++){
      const x=j*186-36,y=168+29*sin(j*1.4)
      disc(c,'#2b7880',x,y,89)
      disc(c,'#25616b',x+84,y+56,108)
    }
    logo(c,132,88,68)
    text(c,'ひとやすみ、月見坂。',720,81,84,cream)
    text(c,'T S U K I M I    /    C O L D   D R I N K S',695,152,27,'#a0efdf')
    for(let i=0;i<3;i++){
      c.save();c.translate(1300+i*134,118);c.rotate((i-1)*.29)
      rect(c,cream,-49,-48,98,160)
      rect(c,['#ae562b','#75904e','#ee8931'][i],-43,-28,86,116)
      logo(c,0,17,29)
      rect(c,cream,-55,-61,110,11)
      rect(c,'#ef7450',19,-111,10,62)
      c.restore()
    }
    rect(c,'#e9b055',0,h-6,w,6)
  })
  box(-1.89,2.872,-5.79,5.69,.793,.48,0x785040)
  box(-1.89,2.87,-5.54,5.625,.675,.058,dark)
  panel(cooler,-1.89,2.87,-5.506,5.55,.606)
  for(const y of [2.506,3.244])box(-1.89,y,-5.44,5.72,.049,.325,wood)
  box(-1.89,2.478,-5.372,5.57,.019,.081,white)
  for(let i=0;i<3;i++){
    const x=-4.76+i*1.61
    for(let dx of [-.25,.25])cyl(x+dx,3.216,-2.37,.009,.232,metal)
    for(let side of [-1,1])panel(ads[i],x,2.67,-2.37,.606,.86,side<0?pi:0)
  }
  box(-1.85,3.385,-2.85,9.4,.126,6.7,ivory)
  // Glass, transoms and sliding door tracks
  const glass=windowGlass(environment)
  if(!environment)lighting.finish(glass,'glass')
  function windows(x,z,w,divs,a){
    local(x,0,z,a,()=>{
      mesh(new T.PlaneGeometry(w,3),glass,0,1.83,0)
      for(const y of [.364,3.236,2.86]){
        box(0,y,0,w,y===.364?.221:.073,.098,dark,true)
        box(0,y+.02,.054,w,.027,.015,steel)
      }
      for(let i=0;i<=divs;i++){
        const X=w*(i/divs-.5)
        box(X,1.855,0,.082,3.14,.13,dark,true)
        box(X-.018,1.86,.068,.019,3.04,.018,steel)
      }
      for(const [y,h,color] of [[1.38,.061,teal],[1.31,.03,gold],[1.263,.032,red]])box(0,y,.082,w,h,.013,color)
      box(0,2.994,.092,w,.503,.044,0x524440)
      for(let i=0;i<6;i++)box(0,2.795+i*.08,.132,w-.035,.048,.08,0xaa6e42)
      box(0,2.722,.121,w,.055,.145,dark)
      box(0,.474,.094,w,.047,.159,steel)
    })
  }
  windows(-3.34,.51,3.04,2,0)
  windows(1.61,.51,2.48,2,0)
  windows(2.85,-1.46,3.94,3,H)
  box(-.725,3.027,.51,2.23,.52,.15,0x374766,true)
  box(-.725,2.733,.633,2.38,.152,.15,steel,true)
  box(-.725,2.69,.745,.29,.096,.093,dark)
  // Projecting entrance canopy, tied back to the fascia above the door tracks.
  local(-.725,0,0,0,()=>{
    box(0,2.823,1.18,2.87,.105,1.19,dark,true)
    box(0,2.778,1.196,2.765,.035,1.084,0xb27e51)
    for(let i=-6;i<=6;i++)box(i*.208,2.757,1.2,.012,.014,1.066,coffee)
    box(0,2.813,1.785,2.88,.067,.037,teal)
    box(0,2.949,1.746,1.979,.268,.091,dark)
    panel(label('いらっしゃいませ','#dc652d','#fff',8,.7),0,2.948,1.796,1.931,.228)
    for(const s of [-1,1]){
      const x=s*1.218
      rod(x,2.867,1.616,x,3.441,1.205,.017,metal)
      rod(x,2.947,1.559,x,3.099,1.45,.032,steel)
      box(x,3.443,1.25,.122,.122,.071,metal)
      cyl(x,2.889,1.616,.047,.04,steel)
      cyl(x*.61,2.75,1.438,.089,.033,dark)
      cyl(x*.61,2.73,1.438,.067,.012,white)
    }
  })
  box(-.725,.225,.63,2.21,.117,.31,steel,true)
  const doors=[]
  flush()
  interior=null
  lighting.floorShadow(.2735,[-6.35,-6.02,2.68,.38])
  for(const sign of [-1,1]){
    const door=new T.Group()
    door.userData.moving=true
    addContact(door,environment,1.12,.28,.29,{clipX:[-1.825,.375]})
    town.add(door);parent=door
    mesh(new T.PlaneGeometry(1.084,2.362),glass,0,1.47,0)
    for(const x of [-.517,.517])box(x,1.47,0,.06,2.39,.066,dark,true)
    for(const y of [.35,2.6])box(0,y,0,1.09,.111,.067,metal,true)
    for(const y of [1.32,1.41])box(0,y,.043,1.049,.051,.01,y===1.32?gold:teal)
    panel(label(sign===1?'自動  ▶':'◀  自動',moon,'white',4),-sign*.207,1.53,.052,.442,.118)
    flush();doors.push(door)
  }
  parent=town
  box(-.73,.18,1.065,2.23,.038,.76,0x194764,true)
  panel(label('T S U K I M I','#16465d','#75c7be',6),-.73,.204,1.06,1.31,.28,0,1,-H)
  for(let x of [-4.35,-2.37,2.38])panel(ads[x===2.38?1:x===-2.37?0:2],x,2.232,.605,.61,.879)
  panel(ads[3],2.95,2.21,-2.74,.6,.89,H)
  panel(label('24 H','#ef3542','#fff',2),-1.5,2.26,.62,.516,.258)


  // Wraparound lightbox and roof
  box(-1.85,3.44,-2.63,10.01,.169,7.73,0x283551,true)
  box(-1.85,3.99,-2.63,9.97,1,7.69,0x667496,true)
  box(-1.85,4.53,-2.63,10.02,.15,7.74,0x344264,true)
  for(const y of [3.52,4.46]){
    box(-1.85,y,1.243,10.06,.038,.055,steel)
    box(3.154,y,-2.63,.055,.038,7.79,steel)
  }
  for(const x of [-6.825,3.126])box(x,3.988,1.218,.069,.946,.077,metal)
  const signs=[panel(brand,-1.85,3.99,1.225,9.95,.96),panel(sideBrand,3.144,3.99,-2.63,7.67,.96,H)]
  for(let x of [-6,-4,-2,0,2]){
    box(x,3.326,1,1.86,.065,.163,white)
    glow(x,3.24,1,3.6,2.3,0xff9947,.48)
  }
  for(let z of [-.35,-2.3,-4.25]){
    box(3.008,3.326,z,.164,.065,1.8,white)
    glow(3.06,3.24,z,2.89,1.73,0xffad57,.44)
  }
  for(let x of [-5.52,-3.24,-.74,1.602]){
    glow(x,3.399,1.421,5.45,4.4,0xff8b31,.303)
    glow(x,1.48,.861,4.21,3.71,0xff8836,.277)
  }
  const vendingHalos=[]
  function vendingGlow(x,y,z,w,h,color,opacity){
    const sprite=glow(x,y,z,w,h,color,opacity)
    vendingHalos.push({sprite,w,h})
    return sprite
  }
  function setVendingGlow(scale=environment?.id==='classic'?1:.6){
    for(const {sprite,w,h} of vendingHalos)sprite.scale.set(w*scale,h*scale,1)
  }
  vendingGlow(-5.844,1.92,1.78,3.47,4.68,0xff153b,.385)
  glow(2.421,3.88,1.35,3.47,2.6,0x32ffec,.28)
  glow(-5.98,3.88,1.35,3.47,2.6,0x32ffec,.28)
  glow(-1.61,4,1.29,10,2.96,0xffcf80,.28)
  glow(3.28,4,-1.46,6,3.6,0x57ffc8,.193)
  for(let z of [-6.39,1.125])box(-1.85,4.693,z,9.975,.198,.184,metal,true)
  for(let x of [-6.735,3.035])box(x,4.693,-2.63,.18,.198,7.42,metal,true)
  const rooftop=texture(1024,768,(c,w,h)=>{
    rect(c,'#2b3556',0,0,w,h)
    light(c,1010,156,620,730,'#6369b498')
    light(c,365,58,780,170,'#070c26d9')
    light(c,923,577,299,390,'#50a9fa51')
    light(c,262,762,520,204,'#5188c43e')
    for(let i=0;i<16;i++){
      const y=rand()*760,x=rand()*1024
      for(let j=0;j<32;j++){
        c.beginPath()
        c.ellipse(x+rand()*126,y+rand()*64,rand()*59,rand()*23,0,0,pi*2)
        c.fillStyle='#8899e10b';c.fill()
      }
    }
    for(let i=0;i<65;i++){
      c.strokeStyle='#bce3ff51';c.lineWidth=1.6
      c.beginPath();c.arc(rand()*w,rand()*h,rand()*14,0,pi*1.55);c.stroke()
    }
    for(let x of [145,321,742,879])light(c,x,151,164,140,'#070b21fc')
    for(let i=0;i<22;i++)rect(c,'#11142c4f',i*53+16,0,3,h)
  })
  panel(rooftop,-1.85,4.609,-2.63,9.64,7.35,0,1,-H)
  for(let i=0;i<19;i++)box(-6.45+i*.513,4.611,-2.63,.031,.035,7.35,0x4b597d)
  for(let z of [-4.8,-2.2,.1])box(-1.85,4.613,z,9.56,.023,.025,dark)
  function ac(x,y,z,a=0){
    local(x,y,z,a,()=>{
      shade(0,.004,0,2.65,1.65,.94)
      for(let X of [-.5,.5]){
        box(X,.081,0,.176,.162,.81,metal,true)
        box(X,.018,0,.207,.036,.841,dark)
      }
      box(0,.66,0,1.473,1,.77,0x929cbc,true)
      box(.471,.655,.388,.45,.92,.019,0x7886aa,true)
      box(.448,.943,.409,.29,.069,.02,0x254c82)
      for(let k=0;k<6;k++)box(.459,.286+k*.063,.414,.283,.023,.024,dark)
      rod(-.209,.66,.381,-.209,.66,.401,.417,dark)
      shape(new T.TorusGeometry(.414,.019,7,36),-.209,.66,.452,1,1,1.37,steel)
      rod(-.209,.66,.394,-.209,.66,.472,.06,steel)
      for(let k=0;k<5;k++){
        const a=k*2*pi/5
        shape(ball,-.209+.214*cos(a),.66+.214*sin(a),.423,.218,.10,.014,metal,false,[0,0,a+.43])
        rod(-.209+.414*cos(a),.66+.414*sin(a),.379,-.209+.414*cos(a),.66+.414*sin(a),.45,.018,metal)
      }
      for(let i=-5;i<=5;i++){
        let w=Math.sqrt(.409**2-(.074*i)**2)
        rod(-.209-w,.66+i*.074,.466,-.209+w,.66+i*.074,.466,.014,steel)
      }
      rod(-.209,.66,.446,-.209,.66,.483,.081,steel)
    })
  }
  for(let x of [-5.34,-3.63])ac(x,4.609,-4.92)
  for(let z of [-4.3,-5.95])ac(3.36,.159,z,H)
  for(let i=0;i<3;i++){
    const z=-3.27-i*.18, start=-5.04+i*.19, end=.43-i*.181
    wire([[start,4.96,-4.551],[start,4.891,-4.43],[start,4.726,z-.21],[start+.16,4.726,z],
      [start+.4,4.726,z],[end-.38,4.726,z],[end-.17,4.726,z],[end,4.726,z-.18],
      [end,4.726,-4.41],[end,4.777,-4.61]],.048,i===1?dark:metal,92)
  }
  for(const x of [-3.97,-2.34,-.7])box(x,4.643,-3.45,.113,.068,.654,dark)
  for(let x of [.28,1.55]){
    shade(x,4.64,-5.12,2.7,2.8)
    box(x,4.787,-5.12,1.09,.356,1.15,metal,true)
    cyl(x,5.067,-5.12,.436,.226,dark)
    cyl(x,5.21,-5.12,.507,.11,steel)
    cyl(x,5.286,-5.12,.402,.043,metal)
    for(let j=0;j<14;j++){
      const a=j*pi/7
      box(x+.44*sin(a),5.059,-5.12+.44*cos(a),.039,.215,.026,steel,false,a)
    }
  }
  for(let x of [-6.41,2.706])for(let z of [-6.27]){
    cyl(x,1.85,z,.091,3.46,steel)
    for(let y of [.44,2.5,3.23])cyl(x,y,z,.119,.068,dark)
  }
  for(let i=0;i<7;i++)box(-1.85,.514+i*.409,-6.233,9.14,.026,.026,0x374562)
  for(let i=0;i<14;i++)rod(-4.621,.459+i*.322,-6.526,-3.957,.459+i*.322,-6.526,.025,steel)
  for(let x of [-4.621,-3.957]){
    cyl(x,2.51,-6.526,.033,4.702,metal)
    for(const y of [.52,2.58,4.26])rod(x,y,-6.526,x,y,-6.196,.023,steel)
    wire([[x,4.815,-6.526],[x,5.106,-6.526],[x,5.268,-6.43],[x,5.268,-6.20],[x,5.106,-6.082],[x,4.614,-6.082]],.033,metal,34)
  }
  for(let z of [-4.6,-1.3])ac(-7,.159,z,-H)
  for(let i=0;i<2;i++)panel(ads[i+1],-6.627,1.96,-2.96+.733*i,.661,.942,-H)
  // Vending machine and recycling stations
  vending({T,town,local,box,cyl,rod,shape,shade,glow:vendingGlow,panel,texture,rect,disc,text,label,logo,store,white,ivory,dark,moon,steel,metal})
  if(environment)setVendingGlow()
  box(-5.73,2.972,.545,1.456,.708,.096,coffee,true)
  for(let i=0;i<4;i++)panel(ads[i],-6.24+i*.341,2.97,.603,.308,.554)
  // Freestanding sign
  local(-7.09,.16,2.76,.14,()=>{
    box(0,.157,0,.76,.314,.662,metal,true)
    cyl(0,2.75,0,.136,5.32,0x687493)
    box(0,5.36,0,1.724,1.962,.377,dark,true)
    box(0,4.03,0,1.638,.568,.311,dark,true)
    for(const a of [0,pi])local(0,0,0,a,()=>{
      signs.push(panel(logoSign,0,5.36,.199,1.622,1.853))
      panel(label('24 H   P →','#164685','white',3.4,.602),0,4.03,.167,1.574,.487)
    })
    glow(0,5.18,.28,4.6,4.38,0x6afff6,.46)
  })

  const bikeParts={T,local,box,rod,cyl,shape,shade,ball,dark,steel,metal,coffee}
  cityBike(bikeParts,2.48,1.518,-.186,0xff9931)
  cityBike(bikeParts,3.61,-.64,-H,0x4cd6dc)
  // Indigo shop banner, with the fabric attached to a pavement stand.
  local(-4.904,.16,1.82,-.19,()=>{
    shade(0,.004,0,.96,.67)
    box(0,.075,0,.397,.15,.372,0x526489,true)
    cyl(0,1.21,0,.026,2.31,steel)
    rod(-.052,2.36,0,.704,2.36,0,.021,steel)
    const flag=texture(236,640,c=>{
      rect(c,'#25295a',0,0,236,640)
      for(let i=0;i<62;i++)disc(c,'#ffedb6',21+93*(1+sin(i*5.81)),12+i*10,i%3+1)
      logo(c,118,108,89)
      for(let i=0;i<3;i++)text(c,'星花糖'[i],121,238+110*i,102,'#ffeeb5')
      rect(c,'#f36657',0,527,236,75)
      text(c,'限定入荷',119,568,43,'white')
    })
    for(const a of [0,pi])panel(flag,.344,1.482,0,.591,1.648,a)
    for(let i=0;i<5;i++)box(.032,.724+i*.388,0,.061,.052,.019,ivory)
    for(let i=0;i<3;i++)box(.107+.226*i,2.331,0,.048,.081,.026,ivory)
  })
  // Umbrella stand with drained pan, dividers and ferrules.
  local(-2.153,.159,1.036,0,()=>{
    shade(0,.003,0,1.01,.56)
    box(0,.041,0,.594,.082,.334,metal,true)
    box(0,.085,0,.562,.008,.293,dark)
    for(const z of [-.156,.156]){
      box(0,.107,z,.59,.061,.022,steel)
      box(0,.584,z,.59,.031,.027,steel)
      for(const x of [-.28,.28])cyl(x,.34,z,.016,.515,metal)
    }
    for(const x of [-.28,-.093,.093,.28]){
      box(x,.584,0,.018,.024,.319,steel)
      if(Math.abs(x)>.2)box(x,.107,0,.024,.061,.318,steel)
    }
    for(let i=0;i<3;i++){
      const x=(i-1)*.183,h=.862+.026*sin(i*4)
      const fabric=[0xde4677,0x719cfd,ivory][i]
      const tip=h-.636
      cyl(x,(tip+.105)/2,0,.014,tip-.065,dark)
      shape(new T.CylinderGeometry(.079,.015,.636,10),x,h-.318,0,1,1,1,fabric)
      cyl(x,h-.187,0,.064,.028,metal)
      cyl(x,h-.06,0,.007,.25,steel)
      wire([[x,h+.04,0],[x,h+.11,0],[x-.038,h+.15,0],[x-.084,h+.119,0],[x-.084,h+.076,0]],.015,dark,20)
      shape(ball,x-.084,h+.076,0,.016,.016,.016,dark)
    }
  })
  function rail(x,z,w,a){
    local(x,.159,z,a,()=>{
      // One sweep with tangent quarter-circle bends, not capped cylinders at the joints.
      const path=new T.CurvePath(),half=w/2,r=.152,h=.849,k=.55228475*r
      const pt=(x,y)=>new V(x,y,0)
      const ends=[pt(-half,.063),pt(-half,h-r),pt(-half+r,h),pt(half-r,h),pt(half,h-r),pt(half,.063)]
      path.add(new T.LineCurve3(ends[0],ends[1]))
      path.add(new T.CubicBezierCurve3(ends[1],pt(-half,h-r+k),pt(-half+r-k,h),ends[2]))
      path.add(new T.LineCurve3(ends[2],ends[3]))
      path.add(new T.CubicBezierCurve3(ends[3],pt(half-r+k,h),pt(half,h-r+k),ends[4]))
      path.add(new T.LineCurve3(ends[4],ends[5]))
      shape(new T.TubeGeometry(path,88,.042,14),0,0,0,1,1,1,0xdbeaf1)
      rod(-half,.39,0,half,.39,0,.025,0xacbfd0)
      for(const s of [-1,1]){
        const X=s*half
        shade(X,.002,0,.56,.44)
        cyl(X,.014,0,.105,.028,metal)
        cyl(X,.071,0,.066,.092,steel)
        cyl(X,.124,0,.072,.018,metal)
        for(let i=0;i<4;i++){
          const angle=pi*(i+.5)/2
          cyl(X+cos(angle)*.086,.035,sin(angle)*.086,.011,.014,steel)
        }
        rod(X,.39,0,X-.069*s,.39,0,.032,metal)
        shape(new T.CylinderGeometry(.044,.044,.102,28),X,.609,0,1,1,1,0xff7a21)
        for(const y of [.567,.651])shape(new T.CylinderGeometry(.045,.045,.009,28),X,y,0,1,1,1,0xffeca5)
      }
    })
  }
  rail(-5.867,3.247,1.72,0)
  rail(.8,3.258,1.76,0)
  rail(4.287,1.34,2.04,H)
  rail(4.287,-1.111,2.04,H)
  function post(x,z,height){
    cyl(x,height/2+.159,z,.103,height,metal)
    cyl(x,.179,z,.204,.04,dark)
    cyl(x,.616,z,.179,.91,0x324564)
    for(let y of [.273,1.056,height-.22])cyl(x,y,z,.193,.086,steel)
    shade(x,.17,z,1.15,1)
  }
  post(4.243,2.84,5.67)
  wire([[4.243,5.46,2.84],[4.243,5.882,2.84],[4.372,6.098,2.88],[4.58,6.148,2.91],[5.97,6.148,2.98]],.071,metal)
  box(6.054,6.114,2.98,.86,.178,.43,metal,true)
  box(6.068,5.99,2.98,.717,.094,.36,0xf9ffff)
  glow(6.073,5.929,3.015,3.987,3.8,0x8cdeff,.68)
  glow(6.063,5.917,3.022,1.74,1.524,0xdbfcff,.88)
  glow(6.01,4.88,3.031,3.983,5.824,0x4acbff,.28)
  const crossing=texture(256,256,c=>{
    rect(c,'#eff6ff',0,0,256,256);rect(c,'#1461ad',10,10,236,236)
    c.beginPath();c.moveTo(128,27);c.lineTo(226,206);c.lineTo(31,206);c.fillStyle='white';c.fill()
    for(let i=0;i<5;i++)rect(c,'#2560a1',69+i*26,178,13,22)
    text(c,'↑',128,117,116,moon)
  })
  local(4.243,0,2.84,.21,()=>{
    box(0,2.82,.08,1,.27,.076,metal,true)
    box(0,3.54,.129,.866,.866,.107,dark,true)
    panel(crossing,0,3.54,.187,.84,.84)
    panel(label('月見坂  2-4','#155081','white',4),0,2.82,.124,.977,.257)
  })
  post(4.33,-6.86,4.87)
  rod(4.33,4.712,-6.86,6.46,4.712,-6.86,.082,steel)
  box(6.303,4.722,-6.736,1.903,.735,.323,dark,true)
  const signals=[0x23ffc0,0xffb314,0xff2c41].map((color,i)=>{
    const x=5.718+i*.584
    rod(x,4.72,-6.574,x,4.72,-6.458,.281,metal)
    box(x,5.007,-6.433,.512,.049,.229,dark)
    return [mesh(new T.CircleGeometry(.211,20),new T.MeshBasicMaterial({color}),x,4.725,-6.452),glow(x,4.725,-6.317,2.36,2.36,color,.57)]
  })
  box(6.286,4.063,-6.849,1.906,.388,.077,metal,true)
  for(const x of [5.674,6.941])cyl(x,4.309,-6.837,.04,.266,metal)
  panel(label('月見坂  Tsukimizaka','#edfaff','#143455',6,.52),6.286,4.063,-6.805,1.85,.35)
  function pole(x,z,h){
    local(x,0,z,0,()=>{
      cyl(0,h/2,0,.155,h,0x59617e)
      shade(0,.168,0,1.26,1.1)
      cyl(0,1.023,0,.173,1.45,dark)
      for(let i=0;i<5;i++)cyl(0,.59+i*.233,0,.176,.097,gold)
      for(let y of [2.33,3.32,h-2,h-1.59,h-.825,h-.248])cyl(0,y,0,.187,.092,dark)
      for(let i=0;i<6;i++)rod(-.251,2.89+i*.42,0,.251,2.89+i*.42,0,.027,steel)
      for(let y of [h-1.832,h-.475]){
        box(0,y,0,.124,.122,1.819,metal,true)
        for(let Z of [-.747,-.336,.334,.752]){
          cyl(0,y+.173,Z,.057,.291,steel)
          for(let j=0;j<3;j++)cyl(0,y+.117+j*.065,Z,.082,.027,0xb5c5dd)
        }
      }
      for(const y of [h-1.378,h-.83])box(0,y,0,1.13,.073,.10,metal,true)
      for(let X of [-.38,.38]){
        cyl(X,h-1.066,0,.214,.874,metal)
        for(let Y of [h-1.443,h-1.114,h-.68])cyl(X,Y,0,.237,.069,steel)
        wire([[X,h-.677,0],[X,h-.266,.1],[X/2,h-.049,.208],[0,h-.192,.337]],.024,dark)
      }
      box(0,2.52,.159,.301,.696,.055,steel,true)
      panel(label('注意','#f9c64d',moon,2),0,2.625,.189,.28,.16)
      wire([[0,h-1.536,.337],[.243,h-2.1,.45],[.147,h-2.35,.537],[0,h-1.51,.746]],.027,dark)
    })
  }
  const eastHeight=7.97,westHeight=7.85
  pole(4.215,-3.289,eastHeight)
  pole(-7.249,-6.88,westHeight)
  for(let i=0;i<6;i++){
    const d=[-.747,-.336,.334,.752,-.747,.752][i],offset=i>3?1.535:.18
    const y=eastHeight-offset,sag=i>3?.45+(i-4)*.064:.66+i*.085
    wire([[-7.249,westHeight-offset,-6.88+d],[-4.3,y-sag*.79,-5.968+d],[-1.45,y-sag,-5.084+d],[1.49,y-sag*.73,-4.184+d],[4.215,y,-3.289+d]],i===5?.028:.019,0x10162a,38)
  }
  wire([[4.215,eastHeight-1.535,-4.036],[4.384,5.385,-5.338],[4.33,4.7,-6.86]],.029,dark)
  wire([[-7.249,westHeight-1.535,-6.128],[-7.28,4.88,-2.8],[-7.168,4.76,.052],[-7.09,4.509,2.66]],.023,dark)

  // Keep the original trunk footprint and align the crowns parallel to the narrow alley.
  const wind={value:1}
  const planting=createMeshBuilder(town,environment,{clock,wind})
  for(const [x,z,height,id] of [[-3.74,-7.072,3.5,31],[-1.21,-7.073,3.8,32],[2.134,-7.061,3.6,33],[-7.245,-3.673,3.28,34]]){
    cyl(x,1.15,z,.123,2.3,0x574231)
    const west=x< -7
    planting.withFrame({x,y:2.17,z,ry:west?H:0,sx:.83,sz:west?.22:.30},()=>{
      buildOrganicTree(planting,0,0,0,{height,seed:id,trunkRadius:.14,barkColor:coffee,leanZ:-.53})
    })
  }
  for(let i=0;i<12;i++){
    const x=-6.623+i*.875,z=-7.39
    if(Math.abs(x-staffDoorX)<=1.1)continue
    obstacles.push(new T.Box3(new V(x-.34,.16,z-.34),new V(x+.34,.79,z+.34)).expandByScalar(radius))
    planting.withFrame({x,y:.36,z,ry:i*2.4},()=>{
      planting.displacedDome(.31,.22,.29,7,4,{surface:finishes.leaf,color:0x214933,wobble:.24})
      for(let j=0;j<8;j++){
        const a=j*2.4
        planting.grid(1,2,{botanical:1,surface:finishes.leaf,doubleSided:true,
          color:[0x447744,0x315d44,0x537e45][(i+j)%3]},(u,v,o)=>{
          const side=(u-.5)*.44,reach=v*(j%2?.36:.24)
          o.x=cos(a)*reach-sin(a)*side
          o.z=sin(a)*reach+cos(a)*side
          o.y=v*(j%2?.12:.46)+.15*sin(v*pi)
          o.ao=.52+.48*v
          o.motion=.26*v
        })
      }
    })
  }
  planting.finish()
  plantPots({T,local,shape,cyl,rod,shade,ball})
  box(-1.717,.67,-7.88,12.1,1.11,.205,metal,true)
  for(let i=0;i<22;i++)box(-7.52+i*.541,1.59,-7.88,.035,.85,.041,steel)
  box(-1.717,2.015,-7.88,12.1,.064,.062,steel)
  panel(label('通り抜け禁止','#e8d8c0','#b94b39',5),-2.75,.851,-7.989,1.54,.347,pi)
  local(staffDoorX,.159,-6.276,pi,()=>{
    box(0,.058,.152,1.36,.116,.44,metal,true)
    box(0,1.261,0,1.22,2.298,.164,dark,true)
    box(0,1.237,.092,1.11,2.24,.055,0x416383,true)
    box(0,1.819,.131,.923,.51,.042,0xffc86e,true)
    for(let i=-2;i<=2;i++)box(i*.177,1.819,.164,.023,.514,.026,dark)
    box(-.37,1.111,.17,.21,.067,.126,steel)
    box(0,.286,.124,1.043,.283,.018,metal)
    for(const y of [.356,1.155,2.113])cyl(.549,y,.129,.022,.14,steel)
    box(-.3,2.219,.159,.37,.087,.062,metal)
    rod(-.3,2.26,.2,-.1,2.333,.276,.016,steel)
    rod(-.1,2.333,.276,.137,2.353,.083,.016,steel)
    panel(label('立入禁止','#20354d','white',4),0,1.301,.127,.724,.18)
    box(0,2.706,.035,1.18,.214,.276,dark,true)
    box(0,2.681,.188,.996,.123,.049,0xffe19b)
    glow(0,2.581,.286,3.9,3.33,0xff9036,.682)
    glow(0,1.863,.216,2.36,1.53,0xffaf58,.482)
  })
  local(-.318,.159,-6.276,pi,()=>{
    for(let X of [2.539,3.143,-1.192]){
      box(X,1.743,.123,.497,.746,.276,metal,true)
      box(X,1.863,.269,.31,.163,.026,dark)
      box(X,1.863,.287,.23,.09,.021,0x86bbac)
      cyl(X,.706,.109,.044,1.412,dark)
      wire([[X,2,.086],[X,2.735,.096],[X+.166,3,.101],[X+.662,3,.101],[X+.83,3.344,.091]],.036,steel)
    }
  })
  local(-6.553,0,-2.6,-H,()=>{
    box(.036,1.938,.018,1.56,1.156,.07,wood,true)
    box(.036,2.566,.102,1.703,.119,.343,metal,true)
    box(.036,2.491,.117,1.389,.058,.16,white)
    glow(.036,2.448,.146,2.88,2.7,0xff9a3b,.55)
    for(const x of [-2.49,2.683]){
      cyl(x,1.958,.103,.053,2.91,steel)
      for(let i=0;i<5;i++)cyl(x,1+i*.485,.103,.071,.047,dark)
    }
    for(let x of [-1.791,1.857]){
      box(x,2.236,.059,.884,.692,.082,dark,true)
      for(let k=0;k<7;k++)box(x,1.961+k*.09,.136,.835,.048,.091,metal)
    }
  })
  const drops=[],rings=[],legacyRainNodes=[]
  let legacyRainEnabled=true
  const city=nightSky(texture,rect,disc,light,rand,pick,environment)
  scene.add(city)
  flush()
  // Keep the rain out of the shop. Each drop cycles between its own ceiling and surface.
  function rain(count,create,color,opacity,bulk=false){
    const a=new Float32Array(count*6)
    const g=new T.BufferGeometry(),attr=new T.BufferAttribute(a,3).setUsage(T.DynamicDrawUsage)
    g.setAttribute('position',attr)
    const rain=new T.LineSegments(g,new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}))
    rain.frustumCulled=false
    ground.add(rain)
    if(bulk)legacyRainNodes.push(rain)
    const seeds=Array.from({length:count},create)
    drops.push({bulk,update:(t,intensity)=>{
      const total=Math.min(count,Math.ceil(count*intensity))
      g.setDrawRange(0,total*2)
      rain.material.opacity=opacity*(.62+.38*intensity)
      for(let i=0;i<total;i++){
        const [x,z,y0,range,speed,len,drift,phase]=seeds[i]
        const f=(phase+t*speed/range)%1,y=y0+range*(1-f)
        attr.setXYZ(i*2,x+drift*f,y,z)
        const trail=Math.min(len,range*f)
        attr.setXYZ(i*2+1,x+drift*(f-trail/range),y+trail,z)
      }
      attr.needsUpdate=true
    }})
  }
  for(let k=0;k<2;k++)rain(k?442:853,()=>{
    const x=rand()*15.67-7.946,z=rand()*15.92-7.96
    const y=x>-7.06&&x<3.22&&z>-6.52&&z<1.245?4.693:x<4.68&&z<3.62?.175:.02
    return [x,z,y,8.116+rand()*1.04-y,8+rand()*4,.089+rand()*.316,.306,rand()]
  },0x9acdff,k?.358:.153,true)
  rain(67,()=>{
    const f=rand()<.66
    return [f?-6.76+9.84*rand():3.171,f?1.249:1.13-7.326*rand(),.16,3.239,3.5+rand()*2,.045+rand()*.128,.005,rand()]
  },0xb7efff,.523)
  rain(123,()=>{
    const f=rand()<.654
    const x=-4.771+rand()*5.262
    return [f?(x< -1.82?x:x+2.208):2.911,f?.547:-3.28+rand()*3.762,.458,2.739,.12+rand()*.59,.045+rand()*.215,0,rand()]
  },0xb0edff,.464)
  const ring=new T.RingGeometry(.907,1,26)
  parent=ground
  for(let i=0;i<155;i++){
    const front=rand()<.62
    const x=front?rand()*15.5-7.75:4.956+rand()*2.79,z=front?3.958+rand()*3.828:rand()*11.36-7.732
    const m=mesh(ring,new T.MeshBasicMaterial({color:0x9fcfff,transparent:true,depthWrite:false}),x,.064,z,-H)
    legacyRainNodes.push(m)
    rings.push([m,rand(),.637+rand()*1.447,.082+rand()*.192])
  }
  function setLegacyRain(enabled){
    legacyRainEnabled=Boolean(enabled)
    for(const node of legacyRainNodes)node.visible=legacyRainEnabled
  }
  function moveRain(t,intensity){
    for(const {bulk,update} of drops){
      if(!bulk || legacyRainEnabled)update(t,intensity)
    }
    if(legacyRainEnabled){
      for(const [m,start,speed,r] of rings){
        const v=(start+t*speed)%1
        m.scale.setScalar(.019+v*r)
        m.material.opacity=(1-v)*.76
      }
    }
    const phase=t%22
    signals.forEach(([m,s],i)=>{
      const lit=i===(phase<10?0:phase<12?1:2)
      m.material.color.setScalar(lit?1:.058).multiply(col([0x23ffc0,0xffb314,0xff2c41][i]))
      s.visible=lit
    })
  }

  return {ground,town,obstacles,radius,store,clock,wind,reflection,riverReflection,mirrorY,mirror,city,moveRain,setLegacyRain,doors,signs,rand,wetShader,glowMap,storage:profile.storage,environment,setVendingGlow}
}
