import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// All fittings face local +Z. The same water station can consequently sit on
// both the courtyard buffet and the shallow west-facing library cabinet.
const {sin,cos,PI}=Math
const steel=0xc9c2ad, bright=0xfff3d1, rim=0x776957, dark=0x352c2b, green=0x26534a
const red=0xe02335, cherry=0xa81726, cream=0xffebbd, pink=0xff9ca7
const face=[PI/2,0,0]
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>(x=clamp(x),x*x*(3-2*x))
function group(parent,name,x=0,y=0,z=0,yaw=0){
  const obj=new T.Group();obj.name=name
  obj.position.set(x,y,z);obj.rotation.y=yaw;parent.add(obj)
  return obj
}
function mesh(parent,name,geo,options,x,y,z){
  const obj=new T.Mesh(geo,new T.MeshBasicMaterial(options))
  obj.position.set(x,y,z);obj.name=name;parent.add(obj);return obj
}

// The decorative parts of a fixture are one draw call, with a baked warm
// skylight on the upward faces and a cooler glint on rolled metal edges.
function joinery(parent){
  const verts=[],colors=[],ids=[]
  const tint=new T.Color(),pos=new T.Vector3(),normal=new T.Vector3(),q=new T.Quaternion()
  function add(g,x,y,z,c,rot){
    const {position,normal:n}=g.attributes,base=verts.length/3
    q.identity()
    if(rot)q.setFromEuler(new T.Euler(...rot))
    tint.setHex(c)
    for(let i=0;i<position.count;i++){
      pos.fromBufferAttribute(position,i).applyQuaternion(q)
      normal.fromBufferAttribute(n,i).applyQuaternion(q)
      verts.push(x+pos.x,y+pos.y,z+pos.z)
      const lit=.56+.34*normal.y+.20*normal.z-.13*normal.x
      const wood=c===0x9f6339
      const stripe=wood ? .055*sin((y+pos.y)*1040+sin(pos.x*63)*3):0
      const k=lit+.15*Math.max(0,normal.z)+stripe
      const shine=(c===steel||c===rim) ? .37*Math.pow(Math.max(0,-.51*normal.x+.5*normal.y+.7*normal.z),8):0
      colors.push(tint.r*k+shine,tint.g*k+shine,tint.b*k+shine)
    }
    if(g.index)for(const ix of g.index.array)ids.push(base+ix)
    else for(let i=0;i<position.count;i++)ids.push(base+i)
    g.dispose()
  }
  const box=(x,y,z,w,h,d,c,r=0,rot)=>add(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),x,y,z,c,rot)
  const cyl=(x,y,z,r,h,c,rot,count=20,lower=r)=>add(new T.CylinderGeometry(r,lower,h,count),x,y,z,c,rot)
  const ring=(x,y,z,r,t,c,rot=face,count=22)=>add(new T.TorusGeometry(r,t,5,count),x,y,z,c,rot)
  const line=(pts,t,c,n=12)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),n,t,5),0,0,0,c)
  const turned=(x,y,z,path,c)=>add(new T.LatheGeometry(path.map(([r,h])=>new T.Vector2(r,h)),24),x,y,z,c)
  function finish(name){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setIndex(ids)
    return mesh(parent,name,g,{vertexColors:true,side:T.DoubleSide},0,0,0)
  }
  return {box,cyl,ring,line,turned,finish}
}
function enamel(parent,name,x,y,z,w,h,bg,paint,round=false){
  let options={color:bg}
  if(typeof document!=='undefined'){
    const c=document.createElement('canvas')
    c.width=512;c.height=Math.round(c.width*h/w)
    const pen=c.getContext('2d')
    pen.scale(c.width/512,c.height/512)
    pen.fillStyle=bg;pen.fillRect(0,0,512,512)
    paint(pen)
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    options={map}
  }
  return mesh(parent,name,round?new T.CircleGeometry(w/2,44):new T.PlaneGeometry(w,h),options,x,y,z)
}
function type(p,text,y,size,color,stretch=1){
  p.save();p.translate(256,y);p.scale(1,stretch)
  p.fillStyle=color;p.textAlign='center';p.textBaseline='middle'
  p.font='bold '+size+'px "Yu Gothic","Microsoft YaHei",sans-serif'
  p.fillText(text,0,0,474);p.restore()
}
// An enamel cone in a sunburst, drawn in the lightbox's physical aspect ratio.
function shopSign(parent){
  enamel(parent,'Sonder / soft serve marquee',0,2.215,.144,.974,.642,'#cb2333',p=>{
    const paper='#fff3d8',honey='#ffca72'
    p.save()
    p.scale(1,512/338)
    p.lineJoin='round';p.lineCap='round'
    p.strokeStyle=honey;p.lineWidth=2
    p.beginPath();p.roundRect(10,10,492,318,13);p.stroke()
    p.translate(256,113)
    for(const side of [-1,1]){
      for(let i=-3;i<=3;i++){
        const a=i*.278
        p.beginPath();p.moveTo(side*76*cos(a),76*sin(a))
        p.lineTo(side*(i%2?90:105)*cos(a),(i%2?90:105)*sin(a));p.stroke()
      }
    }
    p.fillStyle=honey;p.beginPath();p.moveTo(-36,7);p.lineTo(36,7);p.lineTo(0,86)
    p.closePath();p.fill()
    p.save();p.clip();p.strokeStyle='#a9562d'
    for(let i=-4;i<=4;i++)for(const side of [-1,1]){
      p.beginPath();p.moveTo(i*17,6);p.lineTo(i*17+side*84,90);p.stroke()
    }
    p.restore()
    p.fillStyle=paper
    p.beginPath();p.moveTo(-40,1);p.bezierCurveTo(-55,-4,-49,-19,-32,-23)
    p.bezierCurveTo(-44,-47,10,-47,-5,-83)
    p.bezierCurveTo(20,-76,30,-57,23,-50);p.bezierCurveTo(42,-45,44,-32,35,-23)
    p.bezierCurveTo(54,-17,51,-3,40,1);p.closePath();p.fill()
    p.strokeStyle='#cc4439';p.lineWidth=3.7
    p.beginPath();p.moveTo(-36,-22);p.quadraticCurveTo(-8,-21,18,-34)
    p.moveTo(24,-51);p.quadraticCurveTo(16,-42,-6,-40);p.stroke()
    p.restore()
    type(p,'种 子 冰 淇 淋',373,45,paper,1.48)
    type(p,'S O N D E R    /    S O F T   S E R V E',451,16,honey,1.5)
  })
}
function portal(ctx,parent){
  // Front plane x=.25, 1.22 m clear behind the longitudinal staircase wall.
  // A continuous carcass closes the dead end; only the counter projects below.
  const k=joinery(parent),{box,cyl,ring}=k
  box(0,1.435,-.352,1.222,2.852,.445,0x69564a)
  box(0,2.723,-.042,1.218,.312,.222,0xb39b81)
  box(0,2.214,-.005,1.212,.691,.219,red,.013)
  box(0,2.55,.106,1.20,.015,.008,0xff6670)
  box(0,1.875,.081,1.022,.034,.089,cherry)
  for(const s of [-1,1]){
    box(s*.547,.951,-.001,.118,1.875,.232,red,.009)
    box(s*.482,.941,.002,.016,1.852,.226,cherry)
    box(s*.59,.945,.117,.007,1.849,.006,0xf85257)
    box(s*.545,.041,.012,.117,.055,.23,rim)
    box(s*.451,1.422,-.09,.036,.816,.051,0x70443a)
    box(s*.426,1.439,-.074,.007,.771,.018,bright)
  }
  // Single vertical light as in the reference's narrow painted reveal.
  box(.545,1.847,.136,.073,.371,.065,0x742e32,.012)
  box(.545,1.848,.17,.047,.333,.017,0xffefcd,.008)
  box(0,1.856,.01,.87,.018,.108,0xffedba)
  box(0,1.831,-.039,.891,.026,.019,0xffc385)
  box(0,1.362,-.069,.856,.894,.151,0x8e8277,.023)
  box(0,1.171,.014,.803,.429,.047,0x534545,.014)
  for(let i=0;i<13;i++)box(-.337+i*.056,1.178,.038,.004,.322,.003,0x6f6259)
  box(0,1.572,.011,.811,.375,.11,steel,.02)
  box(0,1.765,.061,.705,.032,.018,0x534841,.005)
  for(let i=0;i<18;i++)box(-.306+.036*i,1.765,.071,.008,.018,.004,rim)
  box(0,.468,-.005,.976,.908,.288,0x87242b,.015)
  box(0,.461,.128,.937,.796,.055,0xb52a32,.009)
  for(let i=0;i<11;i++)box(-.417+i*.0834,.44,.158,.026,.709,.008,0xca3340)
  box(0,.083,.157,.964,.068,.028,0x6c3731)
  box(0,.907,.039,.996,.078,.465,0xe2ccb0,.018)
  box(0,.923,.27,.965,.014,.009,bright)
  box(0,.949,.161,.807,.009,.204,0x534740)
  for(let i=0;i<24;i++)box(-.385+i*.033,.956,.161,.014,.006,.193,steel)
  // Recessed lightbox with a thin rolled enamel lip. No lower copy panel.
  box(0,2.215,.114,1.006,.674,.044,cherry,.014)
  box(0,2.215,.136,.988,.654,.01,0xff8071,.005)
  for(const side of [-1,1]){
    // Recessed machine fascia, side vents, countersunk fasteners and an
    // independent pressure gauge beside each dispensing group.
    const x=side*.394
    box(x,1.569,.072,.056,.347,.021,0x8f887d,.008)
    for(let i=0;i<6;i++)box(x,1.434+i*.017,.085,.039,.007,.006,0x403a37,.002)
    cyl(x,1.598,.095,.034,.025,steel,face,28)
    cyl(x,1.598,.109,.028,.005,0xf4edd7,face,28)
    for(let i=-4;i<=4;i++){
      const a=i*.57
      box(x+.022*sin(a),1.598+.022*cos(a),.113,.0017,.006,.002,
        i>2?red:dark,0,[0,0,-a])
    }
    box(x-.004,1.604,.115,.0024,.023,.002,red,0,[0,0,.56])
    cyl(x,1.598,.117,.003,.003,dark,face,10)
    for(const y of [1.704,1.558,1.418]){
      cyl(x,y,.088,.006,.008,bright,face,12)
      box(x,y,.093,.008,.0018,.002,rim)
    }
    // Chamfered steel rails and highlights frame the ribbed drip tray.
    box(.419*side,.971,.149,.024,.034,.243,steel,.007)
    box(.419*side,.989,.149,.009,.002,.22,bright)
    box(.422*side,1.184,.056,.021,.41,.047,steel,.007)
    box(.424*side,1.184,.081,.005,.38,.004,bright)
  }
  box(0,1.372,.076,.811,.024,.044,0x6c635a,.006)
  box(0,1.358,.085,.794,.01,.028,bright,.003)
  box(0,1.793,.058,.779,.011,.013,0xfde3ab)
  box(0,.963,.269,.825,.012,.012,steel,.004)
  k.finish('Sonder / narrow red soft-serve counter')
  shopSign(parent)
  ctx.cuboid?.(.14,1.442,-4.98,.409,2.862,1.22)
  ctx.cuboid?.(.44,.481,-4.98,.16,.937,.991,{blocksSight:false})
}
function coneModel(parent,flavor){
  const k=joinery(parent),{cyl,ring,line}=k
  cyl(0,.078,0,.049,.156,0xd79947,undefined,20,.008)
  for(let j=0;j<9;j++)for(const side of [-1,1]){
    const pts=[]
    for(let i=0;i<8;i++){
      const u=i/7,r=.009+.041*u,a=2*j*PI/9+u*side*1.70
      pts.push([r*sin(a),u*.156,r*cos(a)])
    }
    line(pts,.00145,0xf8bd69,8)
  }
  for(const y of [.146,.151,.159])ring(0,y,0,.049,.0026,0xf5b95e)
  cyl(0,.083,0,.033,.079,flavor==='original'?0xffe5b8:0xffbbc7,undefined,20,.012)
  ring(0,.12,0,.033,.0016,0xb52c34)
  ring(0,.113,0,.032,.0017,0xcb2a31)
  return k.finish('sonder-cone-'+flavor)
}

// A piped strand is a real variable-section tube. Grow its draw range from
// the bottom up while the cradle tracks the tip immediately under the nozzle.
function swirl(parent,flavor){
  const steps=108,segments=12
  const positions=[],ids=[],colors=[],c=new T.Color(flavor==='original'?0xfff0cf:0xffa9b5)
  for(let i=0;i<=steps;i++){
    const u=i/steps,a=2*PI*3.78*u,r=.04*(1-u*u),body=.0188*(1-.27*u)*clamp((1-u)*7.2)*ease(u/.044)
    const cx=r*sin(a)+.009*Math.pow(u,8),cz=r*cos(a)
    for(let j=0;j<segments;j++){
      const b=j*2*PI/segments,rb=body*(j%2 ? .85 : 1.05)
      positions.push(cx+rb*cos(b)*sin(a),.163+.117*u+.014*u**7+rb*sin(b),cz+rb*cos(b)*cos(a))
      const k=.82+.19*sin(b)+.05*cos(a)-.11*sin(a)+(j%2?-.06:.06)
      colors.push(c.r*k,c.g*k,c.b*k)
      if(i===0)continue
      const p=i*segments+j,n=i*segments+(j+1)%segments
      ids.push(p-segments,n-segments,n,p-segments,n,p)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(ids)
  const top=mesh(parent,'sonder-swirl-'+flavor,g,{vertexColors:true,side:T.DoubleSide},0,0,0)
  return u=>g.setDrawRange(0,Math.round(steps*clamp(u))*segments*6)
}
function softServe(station,flavor,x){
  const original=flavor==='original'
  const port=group(station,'ice cream / '+flavor,x,0,0)
  const k=joinery(port),{box,cyl,ring}=k
  const trim=joinery(port)
  trim.box(0,1.589,.081,.326,.273,.046,dark,.013)
  trim.finish('Sonder / selector bezel')
  box(0,1.4,.116,.156,.067,.162,rim,.011)
  cyl(0,1.352,.145,.046,.058,steel)
  cyl(0,1.315,.145,.026,.037,bright,undefined,12,.013)
  cyl(0,1.295,.145,.013,.01,rim)
  ring(0,1.34,.145,.045,.004,bright)
  cyl(0,1.408,.172,.038,.066,dark,face)
  for(const side of [-1,1]){
    cyl(.059*side,1.408,.199,.009,.009,steel,face,14)
    box(.059*side,1.408,.204,.011,.002,.002,dark)
  }
  // Knurled collar, ceramic nozzle and a rolled chrome edge on each handle.
  for(let i=0;i<16;i++){
    const a=PI*i/8
    cyl(.046*cos(a),1.358,.145+.046*sin(a),.0027,.025,i%2?rim:bright,undefined,6)
  }
  for(const y of [1.334,1.325,1.301])ring(0,y,.145,y>1.31?.026:.016,.002,steel)
  ring(0,1.408,.206,.032,.003,steel,[0,0,0])
  const nozzle=k.finish('sonder-nozzle-'+flavor)
  const select=enamel(port,'sonder-soft-'+flavor,0,1.588,.106,.297,.244,original?'#ffefcf':'#ffc4cc',p=>{
    type(p,original?'原 味':'草 莓',202,110,'#882834',1.26)
    type(p,original?'MILK':'STRAWBERRY',372,46,'#aa3b40',1.25)
  })
  const pilot=mesh(port,'Sonder / status '+flavor,new T.CircleGeometry(.006,16),{color:0x79e7ad},0,1.691,.109)
  const cradle=group(port,'sonder-cradle-'+flavor,0,.965,.145)
  cradle.userData.moving=true
  const m=joinery(cradle)
  m.ring(0,.055,0,.028,.004,steel);m.cyl(0,.008,0,.057,.012,rim)
  for(const d of [-1,1])m.box(.025*d,.031,0,.005,.043,.006,steel)
  m.finish('Sonder / cone stand')
  const lever=group(port,'soft-serve handle',0,1.41,.195)
  lever.userData.moving=true
  const b=joinery(lever)
  b.cyl(0,.033,.018,.007,.065,steel,[.49,0,0])
  b.box(0,.068,.038,.123,.033,.036,original?cream:pink,.012)
  b.box(0,.078,.055,.097,.003,.002,bright)
  for(const side of [-1,1])b.cyl(.061*side,.068,.038,.014,.006,steel,[0,0,PI/2])
  const handle=b.finish('sonder-handle-'+flavor)
  const cone=group(port,'Sonder / waffle cone',0,.965,.145)
  cone.userData.moving=true
  const target=coneModel(cone,flavor)
  const fill=swirl(cone,flavor)
  const base=mesh(cone,'milk heart',new T.CylinderGeometry(.045,.046,.028,22),{color:original?cream:pink},0,.157,0)
  const heart=mesh(cone,'swirl core',new T.CylinderGeometry(.018,.036,.106,18),{color:original?0xfce6c2:0xf297a6},0,.22,0)
  function pipe(u){
    fill(u);base.visible=u>.006;heart.visible=u>.023
    heart.scale.y=Math.max(.001,u);heart.position.y=.164+.053*u
  }
  const stem=mesh(port,'dispenser lift',new T.CylinderGeometry(.014,.016,1,10),{color:0x958372},0,.964,.145)
  stem.userData.moving=true
  function support(){
    const h=cradle.position.y-.959
    stem.position.copy(cradle.position);stem.position.y-=h*.5;stem.scale.y=h
  }
  const strand=mesh(port,'soft-serve thread',new T.CylinderGeometry(.014,.015,1,10),{color:original?cream:pink},0,1.2,.145)
  strand.userData.moving=true
  const label=original?'原味':'草莓味'
  return {
    port,select,handle,target,vessel:cone,nozzle,top:cone.getObjectByName('sonder-swirl-'+flavor),
    word:label+'甜筒',ready:'甜筒做好了。点它拿在手里，按 F 吃一口。',finish:original?'牛乳绵密，最后是脆脆的蛋筒。':'草莓微酸，蛋筒还带着麦香。',
    duration:2.85,
    reset(){
      pilot.material.color.setHex(0x79e7ad);lever.rotation.x=0;strand.visible=false;cone.visible=false;cone.rotation.set(0,0,0)
      cradle.position.set(0,.965,.145);support();pipe(0)
    },
    make(t){
      pilot.material.color.setHex(t<2.8?0xffad40:0x79e7ad)
      const dispense=ease((t-.64)/1.63),out=ease((t-2.32)/.46)
      const angle=dispense*2*PI*3.78,r=.041*(1-dispense**2)
      const follow=ease(t/.56)*(1-out)
      const y=.965+.144*ease(t/.55)-.117*dispense-.014*dispense**7-.013*out
      const z=.145+.061*out-r*cos(angle)*follow
      cradle.position.set(-r*sin(angle)*follow,y,z)
      cone.visible=true;cone.position.copy(cradle.position)
      cone.scale.setScalar(Math.max(.001,ease(t/.31)))
      support();pipe(dispense)
      lever.rotation.x=1.065*ease(t/.31)*(1-ease((t-2.2)/.35))
      strand.visible=t>.54&&t<2.42;strand.position.y=1.28
      strand.scale.y=.033*(1-ease((t-2.25)/.17))
    },
    portion(fraction){pipe(fraction)},
    release(){lever.rotation.x=0;cradle.position.set(0,.965,.145);support()}
  }
}

// The spigot is intentionally high enough for the cup to clear it. The last
// cup is a loose object, not a replacement appearing under a running tap.
function waterStation(parent,suffix,x,y,z,yaw){
  const port=group(parent,'Sonder / lemon service'+suffix,x,y,z,yaw)
  const k=joinery(port),{cyl,ring,line,box,turned}=k
  const sx=.278,sz=.038
  // Contact shadows at the two separated bases, baked locally to keep the
  // glass readable even where the host has no dynamic shadow pass.
  for(const [a,b,r] of [[0,0,.159],[sx,sz,.076]]){
    const shade=mesh(port,'buffet contact',new T.CircleGeometry(r,24),
      {color:0x342117,transparent:true,opacity:.31,depthWrite:false},a,.0015,b)
    shade.rotation.x=-PI/2
  }
  const teak=0x9f6339
  cyl(0,.011,0,.148,.021,teak,undefined,28)
  for(const s of [-1,1])for(const d of [-1,1])box(s*.085,.079,d*.082,.032,.124,.032,teak,.004)
  cyl(0,.143,0,.151,.027,teak,undefined,28)
  ring(0,.151,0,.146,.003,0xe5b77d)
  cyl(0,.165,0,.125,.014,0xa9b0a2)
  for(const yy of [.175,.184,.446,.466])ring(0,yy,0,.131,.0035,0xe8e7cf)
  cyl(0,.484,0,.137,.026,teak,undefined,26)
  ring(0,.493,0,.133,.003,0xeab478)
  cyl(0,.509,0,.025,.028,rim)
  cyl(0,.522,0,.034,.009,steel)
  // Thin citrus wheels and pith set against a pale, translucent tea-gold jar.
  for(let i=0;i<5;i++){
    const a=-1.21+i*.57,xx=.096*sin(a),zz=.089*cos(a),yy=.307+.078*sin(4.6*i+.29)
    const angle=[PI/2,0,0]
    cyl(xx,yy,zz,.041,.009,0xffc52b,angle,20)
    cyl(xx,yy,zz+.005,.037,.003,0xffefae,angle,18)
    cyl(xx,yy,zz+.007,.033,.002,0xeab52d,angle,18)
    for(let j=0;j<4;j++){
      const b=(j+.25)*PI/4+i*.529
      line([[-.033*cos(b)+xx,yy-.033*sin(b),zz+.009],[xx,yy,zz+.009],[.033*cos(b)+xx,yy+.033*sin(b),zz+.009]],.0009,bright,2)
    }
  }
  // Two narrow glints, one broad reflection running down the other shoulder.
  for(const [a,width] of [[-.86,.002],[-.79,.001],[1.09,.0035]]){
    const xx=.133*sin(a),zz=.133*cos(a)
    line([[xx,.204,zz],[xx,.33,zz],[xx,.416,zz]],width,0xf1f8e4,3)
  }
  cyl(0,.236,.136,.036,.024,rim,face)
  cyl(0,.236,.164,.022,.049,steel,face)
  cyl(0,.236,.205,.017,.055,steel,face)
  cyl(0,.210,.223,.015,.053,steel);ring(0,.185,.223,.015,.0025,bright)
  cyl(0,.182,.223,.012,.004,dark)
  cyl(0,.26,.201,.008,.042,rim)
  box(0,.006,.221,.144,.011,.126,rim,.004)
  for(let i=0;i<8;i++)box(-.061+i*.017,.013,.221,.008,.004,.116,steel)
  k.finish('Sonder / lemon wheels and brass spigot')
  const select=mesh(port,'sonder-water'+suffix,new T.CylinderGeometry(.133,.133,.292,28),
    {color:0xcde7d9,transparent:true,opacity:.22,depthWrite:false},0,.321,0)
  const water=mesh(port,'handblown carafe'+suffix,new T.CylinderGeometry(.128,.127,.239,28),
    {color:0xe9cd77,transparent:true,opacity:.32,depthWrite:false},0,.296,0)
  water.renderOrder=1;select.renderOrder=2
  const knob=group(port,'Sonder / spigot handle',0,.28,.201)
  knob.userData.moving=true
  const brass=joinery(knob)
  brass.box(0,.009,.002,.088,.02,.036,green,.006)
  brass.box(0,.02,.004,.052,.002,.011,steel)
  const handle=brass.finish('sonder-tap'+suffix)
  const cups=joinery(port)
  cups.cyl(sx,.008,sz,.067,.014,green)
  cups.turned(sx,.015,sz,[[.028,0],[.033,.018],[.043,.178],[.04,.178],[.03,.116],[0,.115]],0xf7ead3)
  for(let i=0;i<7;i++)cups.ring(sx,.119+i*.012,sz,.043,.0025,0xd4bea2)
  cups.cyl(sx,.058,sz,.041,.065,green,undefined,20,.036)
  cups.ring(sx,.062,sz,.041,.002,0xd7a878)
  const stack=cups.finish('sonder-stack'+suffix)
  const cup=group(port,'Sonder / loose paper cup'+suffix,sx,.101,sz)
  cup.userData.moving=true
  const paper=joinery(cup)
  paper.turned(0,0,0,[[0,0],[.031,0],[.043,.102],[.04,.102],[.029,.003],[0,.003]],0xfff3d9)
  paper.ring(0,.101,0,.0425,.0024,0xffeed1)
  for(const yy of [.035,.039])paper.ring(0,yy,0,.032+.012*yy/.101,.00125,green)
  paper.cyl(0,.066,.039,.010,.003,green,face,12)
  const target=paper.finish('sonder-cup'+suffix)
  const liquid=mesh(cup,'sonder-fill'+suffix,new T.CylinderGeometry(.039,.029,1,24),{color:0xf2d27c},0,.04,0)
  const stream=mesh(port,'sonder-stream'+suffix,new T.CylinderGeometry(.004,.005,1,8),
    {color:0xd9f3f4,transparent:true,opacity:.84,depthWrite:false},0,.15,.223)
  stream.userData.moving=true
  function volume(h){
    liquid.visible=h>.003;liquid.position.y=.003+h*.5
    liquid.scale.set(.73+.27*h/.089,Math.max(.001,h),.73+.27*h/.089)
  }
  return {
    port,select,handle,stack,target,vessel:cup,
    word:'柠檬水',ready:'接好了。点击纸杯拿走，按 F 喝，入座会放到桌上。',finish:'喝完了，杯沿还留着柠檬香。',duration:2.25,
    reset(){
      cup.position.set(sx,.101,sz);cup.rotation.set(0,0,0);cup.visible=true;cup.scale.setScalar(1)
      knob.rotation.x=0;stream.visible=false;volume(0)
    },
    make(t){
      // Draw straight up from the nested stack, arc forward, and only then
      // slide under the tap. No part of the paper cup passes through the jar.
      const slide=ease((t-.38)/.48),raise=ease(t/.25),lower=ease((t-.30)/.345)
      const amount=ease((t-.94)/1.04),out=ease((t-1.995)/.24)
      cup.position.set(sx*(1-slide)+out*.032,.101+.139*raise-.224*lower,sz+(.223-sz)*ease((t-.213)/.35)+out*.018)
      cup.rotation.z=-.144*sin(slide*PI)
      knob.rotation.x=-.93*ease((t-.80)/.16)*(1-ease((t-1.901)/.14))
      volume(amount*.089)
      const h=.177-(cup.position.y+.003+.089*amount)
      stream.visible=t>.931&&t<2.015;stream.position.y=.18-h*.5
      const width=1+.11*sin(82*t)
      stream.scale.set(width,Math.max(.001,h),width)
    },
    portion(fraction){volume(.089*fraction)}
  }
}

export function mountSelfServe(ctx,startMood=()=>{}){
  const counter=group(ctx.root,'Sonder / behind the stairs',.25,0,-4.98,PI/2)
  portal(ctx,counter)
  const stations=[
    softServe(counter,'original',-.184),
    softServe(counter,'strawberry',.184),
    waterStation(ctx.root,'',3.402,.959,-5.185,0),
    waterStation(ctx.root,'-2',-5.135,3.951,-2.04,PI/2)
  ]
  // The very same cup or cone travels from the machine into view and
  // onto a table. There is no second collectible left on the drip tray.
  const grip=new T.Group()
  grip.name='Sonder / carried serving'

  let job=null,t=0,phase='idle',inside=false,first=true,left=0,table=null,seat=null
  let step=0,walking=0,entered=0,waterProgress=null
  function initialize(){
    if(!first)return
    first=false
    for(const station of stations)station.reset()
  }
  const previous=new T.Vector3(),local=new T.Vector3()
  const portionCount=3
  const item={model:grip,use:taste,get label(){
    return (job.stack?'喝柠檬水':'吃'+job.word)+'　'+left+'/'+portionCount
  }}
  function clear(){
    if(job){job.port.add(job.vessel);job.reset()}
    job=null;phase='idle';t=0;left=0;waterProgress=null
  }
  function hold(){
    const v=job.vessel
    job.release?.()
    grip.add(v)
    v.position.set(0,0,0);v.rotation.set(0,0,0);v.scale.setScalar(1);v.visible=true
    phase='held';t=0;entered=0
  }
  function taste(){
    if(phase!=='held'&&phase!=='table')return
    if(phase==='table')hold()
    phase='tasting';t=0
  }
  function serve(){
    if(!job?.stack||!table||phase!=='held')return
    const v=job.vessel
    ctx.root.add(v)
    v.position.copy(table)
    v.rotation.set(0,0,0)
    phase='table'
  }
  function use(s){
    if(!inside)return
    if(phase==='table'&&s===job){taste();return}
    if(phase==='held'||phase==='tasting'||phase==='table'){
      ctx.say(phase==='table'?'点击桌上的柠檬水享用。':'还有'+job.word+'，按 F 享用。');return
    }
    if(job&&job!==s){ctx.say('先取用刚做好的'+job.word+'吧。');return}
    if(phase==='idle'){
      startMood()
      job=s;t=0;phase='making';s.make(0)
      ctx.say(s.stack?'取一只纸杯，接一杯柠檬水。':'压下手柄，卷一支'+s.word+'。')
    }else if(phase==='ready'){
      left=portionCount;hold();serve()
      ctx.say(s.stack?'柠檬水拿好了。按 F 喝，坐下会自动放到桌上。':'拿好'+s.word+'了。边走边吃，按 F 尝一口。')
    }
  }
  for(const s of stations){
    for(const target of [s.select,s.handle,s.target,s.stack,s.nozzle,s.top].filter(Boolean))
      ctx.interact(target,()=>use(s),2)
  }
  function carry(dt,time,player){
    // Sway gently with the steps. Only the serving is visible in first person.
    const distance=player?Math.min(.18,previous.distanceTo(player)):0
    if(player)previous.copy(player)
    walking+=(Math.min(1,distance/Math.max(.001,dt*1.9))-walking)*Math.min(1,dt*8)
    step+=distance*4.8;entered+=dt
    const drink=!!job.stack,u=phase==='tasting'?clamp(t/.96):0
    const lift=ease(u/.39)*(1-ease((u-.61)/.39))
    const finish=left===1?ease((u-.65)/.35):0
    const bob=.006*sin(step*2)*walking+.0018*sin(time*2.7)
    const rise=.12*(1-ease(entered/.27))
    grip.position.set(.178*(1-lift)+.009*cos(step)*walking,
      (drink?-.181:-.23)+bob-rise+(drink?.094:.031)*lift-.24*finish,
      (drink?-.479:-.61)+(drink?.296:.372)*lift+.01*walking*sin(step))
    grip.rotation.set((drink?.17:.02)+(drink?.72:.23)*lift,-.12+.08*lift,
      .058+.024*walking*sin(step)+.042*lift)
    if(phase==='tasting'){
      job.portion((left-ease((u-.37)/.25))/portionCount)
      if(u>=1){
        left--
        waterProgress?.(left)
        if(!left){ctx.say(job.finish);clear()}
        else{phase='held';t=0;serve()}
      }
    }
  }
  return {
    get heldItem(){return phase==='held'||phase==='tasting'?item:null},
    get canAddWater(){return !job},
    addWater(portions=portionCount,onChange){
      initialize()
      if(job||!portions)return
      waterProgress=onChange
      job=stations[2];job.make(job.duration);left=portions
      job.portion(left/portionCount)
      hold();serve()
    },
    sit(at){
      seat=at
      table=at?new T.Vector3(...at.table):null
      if(table){
        local.set(at.x-table.x,0,at.z-table.z).normalize()
        table.addScaledVector(local,.123);table.y+=.005
        serve()
      }else if(phase==='table')hold()
    },
    update({dt,inside:inShop,player,time=0,resting}){
      initialize()
      inside=!!player&&inShop
      if(seat&&!resting)this.sit(null)
      if(!job)return
      const delta=Math.max(0,Math.min(.1,dt||0))
      t+=delta
      if(phase==='held'||phase==='tasting'){
        carry(delta,time,player)
        return
      }
      if(phase==='table')return
      if(!inside){clear();return}
      job.port.getWorldPosition(local)
      ctx.root.worldToLocal(local)
      if(Math.abs(player.y+1.575-local.y)>2.35||Math.hypot(player.x-local.x,player.z-local.z)>2.55){clear();return}
      if(phase==='making'){
        job.make(Math.min(job.duration,t))
        if(t>=job.duration){phase='ready';ctx.say(job.ready)}
      }
    },
    dispose:clear
  }
}
