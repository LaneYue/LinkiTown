import * as T from 'three'

const {PI,sin,cos}=Math
const V=T.Vector3, tau=2*PI, ink=0x402238
const skin=0xffd3b9,shirt=0xfff3d6,teal=0x077276,gold=0xffc553
const basic=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
const stroke=new T.MeshBasicMaterial({color:ink,side:T.BackSide})
function add(parent,obj,x=0,y=0,z=0){
  parent.add(obj)
  obj.position.set(x,y,z)
  return obj
}
function group(parent,...xyz){return add(parent,new T.Group(),...xyz)}
function image(w,h,paint){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const c=canvas.getContext('2d')
  paint(c)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return new T.MeshBasicMaterial({map,transparent:true,alphaTest:.25})
}
function circle(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
}
function facePaint(c,open,mouth){
  c.fillStyle='#ffe3c7';c.fillRect(0,0,768,1024)
  const shade=c.createLinearGradient(0,375,0,1024)
  shade.addColorStop(0,'#da77658c');shade.addColorStop(.35,'#ffa68000')
  shade.addColorStop(.61,'#ffe6bd36');shade.addColorStop(1,'#ed816a5a')
  c.fillStyle=shade;c.fillRect(0,0,768,1024)
  function path(d,color,w=0){
    const p=new Path2D(d)
    if(w){c.lineWidth=w;c.strokeStyle=color;c.stroke(p)}
    else{c.fillStyle=color;c.fill(p)}
  }
  for(let s of [-1,1]){
    c.save()
    c.translate(384,605);c.scale(s,1)
    const pink=c.createRadialGradient(189,75,9,189,75,98)
    pink.addColorStop(0,'#f7857c80');pink.addColorStop(1,'#fc836e00')
    c.fillStyle=pink;c.fillRect(75,-35,222,220)
    path('M56 -104 Q125 -139 216 -105 Q165 -135 119 -134 Q49 -130 56 -104','#873b36')
    path('M75 -55 Q138 -99 204 -81','#cc7158',3)
    for(let i=0;i<4;i++){
      const x=142+16*i
      path('M'+x+' 84 l11 -18','#d5545066',4)
    }
    c.translate(0,(1-open)*16)
    c.scale(1,open)
    const eye='M55 11 Q94 -67 168 -55 Q214 -53 231 -20 Q219 36 162 47 Q98 56 55 11'
    path(eye,'#fffdfa')
    c.save()
    c.clip(new Path2D(eye))
    c.translate(132,1)
    c.scale(.862,1)
    const iris=c.createLinearGradient(0,-50,0,60)
    for(const [i,k] of [[0,'#36233d'],[.36,'#6b2d37'],[.7,'#dc662b'],[1,'#ffda72']])iris.addColorStop(i,k)
    circle(c,0,0,62,'#4b242d');circle(c,0,0,55,iris)
    path('M-48 17 Q-11 47 46 12 Q30 52 0 49 Q-38 49 -48 17','#ffbf4b')
    for(let i=0;i<12;i++)circle(c,40*cos(.26+i*.235),41*sin(.26+i*.235),2.4,'#fff197')
    c.scale(.66,1)
    circle(c,0,-6,32,'#442334')
    c.restore()
    path('M55 11 Q114 -56 168 -32 Q199 -30 224 -2 L248 -56 L190 -71 L88 -48','#61374644')
    circle(c,s===1?113:161,-26,14,'#fffdf2')
    circle(c,s===1?99:175,-7,5.8,'#fffff8')
    circle(c,s===1?162:112,27,6.2,'#fff49c')
    path('M49 19 Q92 -68 164 -65 Q200 -66 221 -52 Q239 -47 256 -73 Q248 -52 241 -44 L272 -52 Q257 -21 234 -16 L221 12 Q223 -39 168 -46 Q100 -58 49 19','#392039')
    path('M213 -48 Q227 -58 230 -71 L224 -43 M221 -37 Q241 -32 253 -45 L239 -25','#392039')
    path('M171 45 Q202 39 216 24','#783536',4)
    c.restore()
    if(open<.28){
      c.save();c.translate(384,622);c.scale(s,1)
      path('M57 2 Q131 -30 219 -7 L251 -15 L222 5 Q143 -14 57 2','#432135')
      c.restore()
    }
  }
  path('M374 684 L394 694 L383 704','#be5f4d')
  circle(c,384,670,5,'#fff7e1')
  path('M353 793 Q384 810 415 793 Q384 825 353 793','#e690806e')
  if(mouth){
    path('M329 759 Q384 768 439 759 Q385 '+(788+mouth*30)+' 329 759','#862e40')
    path('M346 763 Q384 768 422 763 Q384 779 346 763','#fffef0')
    if(mouth>1)path('M358 788 Q384 777 410 788 Q384 816 358 788','#ed7882')
  }else{
    path('M328 753 Q355 774 384 771 Q422 770 444 750 Q418 783 378 778 Q348 774 328 753','#943b3e')
  }
}

// Each rigid part shares one cel-shaded vertex buffer.
function batch(parent){
  const positions=[],colors=[],edges=[]
  const p=new V(),n=new V(),color=new T.Color()
  function bake(g,tint,line=0){
    const {position,normal}=g.attributes
    for(let i=0;i<(g.index?.count??position.count);i++){
      const j=g.index?g.index.getX(i):i
      p.fromBufferAttribute(position,j);n.fromBufferAttribute(normal,j)
      const v=.29*n.x+.7*n.y+.58*n.z
      color.set(typeof tint==='function'?tint(p,n,j):tint)
      const k=v<-.32?.44:v<.13?.68:v<.78?.99:1.14
      positions.push(p.x,p.y,p.z)
      colors.push(color.r*k,color.g*(k*.97+.03),color.b*(k*.8+.2))
      if(line)edges.push(p.x+n.x*line,p.y+n.y*line,p.z+n.z*line)
    }
    g.dispose()
  }
  function oval(x,y,z,w,h,d,c,line=0,angle=0){
    bake(new T.SphereGeometry(1,16,10).scale(w,h,d).rotateZ(angle).translate(x,y,z),c,line)
  }
  function wire(pts,r,c){
    const path=new T.CatmullRomCurve3(pts.map(p=>new V(...p)))
    bake(new T.TubeGeometry(path,pts.length*3,r,7,false),c)
  }
  function body(profile,c,line=0,segments=36){bake(lathe(profile,segments),c,line)}
  function finish(){
    for(const a of [positions,edges]){
      if(!a.length)continue
      console.assert(a.length%9===0 && a.every(Number.isFinite),'Invalid clerk mesh')
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(a,3))
      if(a===positions)g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      add(parent,new T.Mesh(g,a===edges?stroke:basic))
    }
  }
  return {bake,oval,wire,body,finish}
}
function grid(rows,cols,point){
  const v=[],idx=[]
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
    v.push(...point(i,j*tau/cols))
    if(i>0){
      const a=(i-1)*cols+j,b=(i-1)*cols+(j+1)%cols
      idx.push(a,b,a+cols,b,b+cols,a+cols)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(v,3))
  g.setIndex(idx);g.computeVertexNormals()
  return g
}
function lathe(profile,n=44){
  return grid(profile.length,n,(i,a)=>{
    const [y,w,d,z=0]=profile[i]
    return [w*sin(a),y,d*cos(a)+z]
  })
}
function crescent(b,x,y,z,r){
  const moon=new T.Shape()
  moon.absarc(0,0,r,PI*.64,PI*2.15)
  moon.bezierCurveTo(-.22*r,-.19*r,-.47*r,.57*r,cos(PI*.64)*r,sin(PI*.64)*r)
  b.bake(new T.ExtrudeGeometry(moon,{depth:r*.09,bevelSize:r*.035,bevelThickness:r*.04,bevelSegments:1}).translate(x,y,z),gold)
  b.bake(new T.OctahedronGeometry(r*.25).scale(.75,1.4,.45).translate(x+r*.39,y+r*.59,z),0xffeeaa)
}

function portrait(head){
  const b=batch(head)
  const face=image(768,1024,c=>facePaint(c,1,0))
  face.color.set(0xfff3f9)
  const g=lathe([
    [0,0,0,.079],[.009,.04,.046,.067],[.028,.071,.069,.057],
    [.057,.102,.091,.046],[.093,.128,.113,.032],[.118,.136,.122,.027],
    [.152,.142,.129,.016],[.177,.144,.134,.011],[.217,.144,.136,.008],
    [.264,.136,.135,0],[.312,.102,.106,0],[.345,.044,.051,0],[.351,0,0,0]
  ],56)
  const a=g.attributes.position,uv=[]
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
    if(z>0){
      const nose=Math.exp(-((x/.015)**2+((y-.128)/.026)**2))
      a.setZ(i,z+.016*nose+.018*(x/.116)**2*Math.max(0,cos((y-.15)*11))*Math.min(1,z/.094))
    }
    uv.push(z>0?.5+x/.3:.995,y/.4)
  }
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  add(head,new T.Mesh(g,face))
  add(head,new T.Mesh(g.clone().scale(1.009,1.009,1.009).translate(0,-.0017,0),stroke))
  for(let s of [-1,1]){
    b.oval(s*.143,.128,.006,.023,.041,.022,skin,.001)
    b.oval(s*.154,.123,.019,.012,.026,.016,0xf1a189)
    b.oval(s*.158,.101,.034,.009,.009,.009,gold)
    b.wire([[s*.158,.10,.034],[s*.166,.064,.044]],.002,gold)
    b.bake(new T.OctahedronGeometry(.009).scale(1,1.8,1).translate(s*.166,.057,.044),0x65ece1)
  }
  // Rounded undercut beneath the separate curls.
  b.bake(grid(16,48,(i,a)=>{
    const f=i/15,Y=.165+.12*Math.max(0,cos(a))**2
    const theta=f*PI/2
    return [.179*sin(a)*cos(theta),Y+(.396-Y)*sin(theta),-.014+.181*cos(a)*cos(theta)]
  }),p=>p.y>.332?0x9f3d32:0x723139,.0022)
  function lock(pts,widths,thick,angle,tint){
    const path=new T.CatmullRomCurve3(pts.map(p=>new V(...p)))
    const count=24,sides=16
    const rings=[]
    for(let i=0;i<=count;i++){
      const t=i/count,f=(1-t)*(widths.length-1)
      const k=Math.min(widths.length-2,Math.floor(f))
      const w=widths[k]+(widths[k+1]-widths[k])*(f-k)
      const dir=path.getTangent(1-t).negate()
      const across=dir.clone().cross(new V(sin(angle),0,cos(angle))).normalize()
      const front=across.clone().cross(dir)
      rings.push([path.getPoint(1-t),across.multiplyScalar(w),front.multiplyScalar(thick*Math.min(1,w/.035))])
    }
    const shape=grid(rings.length,sides,(i,a)=>{
      const [p,u,v]=rings[i]
      return p.clone().addScaledVector(u,sin(a)).addScaledVector(v,cos(a)).toArray()
    })
    b.bake(shape,(p,n,i)=>{
      if(p.y<.105)return 0x833138
      const stripe=(i%sides)/sides
      const h=p.y+.04*p.x
      if((h>.271 && h<.289 && stripe>.85 || h>.278 && h<.297 && stripe<.13))return 0xf39254
      if(stripe<.1 && h>.31)return 0xcb6040
      return tint
    },.00165)
  }
  for(let i=-6;i<=6;i++){
    const a=PI+i*.315,d=sin(i*1.85)*.024
    const radial=(r,y,offset=0)=>[r*sin(a+offset),y,r*cos(a+offset)-.022]
    lock([radial(.018,.394),radial(.131,.313),radial(.159,.201),radial(.172,.08),radial(.175,.018+d,.07),radial(.114,-.023+d,.23)],
      [.006,.049,.052,.047,.04,.001],.032,a,i%2===0?0x984034:0x83303b)
  }
  for(let s of [-1,1]){
    for(let i=0;i<2;i++){
      const d=.019*i
      lock([[.034,.365,.014],[s*.129,.313,.078-d],[s*(.154+d),.197,.067-d],[s*(.15+d),.12,.081-d],[s*(.178+d),.057,.103-d],[s*.148,.018+d,.106]],
      [.003,.035,.032,.023,.021,.001],.019,s*1.05,i?0x9e3430:0xb44b36)
    }
  }
  const part=[.043,.388,.043]
  lock([part,[-.075,.339,.106],[-.141,.27,.108],[-.149,.17,.102],[-.12,.095,.118]],[.003,.044,.042,.022,.001],.017,-.89,0xac4538)
  lock([part,[.094,.327,.119],[.134,.254,.103],[.141,.157,.105],[.13,.091,.119]],[.004,.038,.043,.017,.001],.02,.92,0xae4139)
  lock([part,[.022,.333,.133],[-.025,.285,.159],[-.086,.241,.158],[-.134,.186,.109]],[.002,.048,.047,.03,.001],.021,-.35,0xb34532)
  lock([[.031,.367,.076],[.063,.32,.146],[.095,.262,.153],[.133,.217,.125]],[.002,.034,.029,.001],.018,.44,0xb94634)
  lock([[.035,.35,.121],[.029,.302,.16],[-.011,.244,.168],[-.045,.212,.161]],[.002,.026,.016,.001],.011,-.02,0xc14c32)
  lock([[.031,.326,.128],[.051,.285,.154],[.073,.221,.157]],[.003,.016,.001],.011,.48,0xb64332)
  lock([[-.04,.36,.08],[-.04,.407,.035],[.01,.427,.01],[.046,.409,.019]],[.002,.008,.006,.0001],.004,0,0xa83a2d)
  b.wire([[.102,.253,.166],[.125,.263,.153],[.148,.281,.123]],.003,gold)
  crescent(b,.126,.26,.169,.029)
  b.finish()
  let last=''
  return (t,talking)=>{
    const phase=(t+.4)%3.71
    const open=phase<.16?Math.min(1,Math.round(3*Math.abs(phase-.08)/.08)/3):1
    const mouth=talking?Math.round(1.1+.7*sin(t*18)+.35*sin(t*31)):0
    const key=open+':'+mouth
    if(last!==key){
      last=key
      facePaint(face.map.image.getContext('2d'),open,mouth)
      face.map.needsUpdate=true
    }
  }
}

function uniform(root,torso){
  const base=batch(root)
  for(const s of [-1,1]){
    base.oval(s*.094,.446,0,.075,.429,.092,0x312540,.002)
    base.oval(s*.094,.061,.054,.091,.06,.158,0x442331,.002)
  }
  base.body([[.505,.211,.152],[.925,.156,.113],[1.024,.12,.101]],0x234955,.002)
  base.finish()
  const b=batch(torso)
  b.body([[.949,.139,.105],[1.086,.138,.117],[1.189,.172,.14,.017],[1.29,.198,.124,.009],[1.341,.18,.087],[1.382,.074,.061],[1.38,0,0]],shirt,.0025)
  b.body([[1.296,.096,.079],[1.384,.058,.059],[1.483,.06,.069]],skin,.001)
  b.body([[.606,.231,.175,.008],[.799,.211,.156,.011],[.959,.159,.125],[1.04,.154,.127],[1.097,.151,.128]],(p,n,j)=>j%36===0?0x158682:teal,.0035)
  b.body([[1.017,.165,.134],[1.06,.162,.133]],0x193e5a,.002)
  b.body([[.634,.23,.176,.013],[.647,.229,.176,.013]],gold)
  b.body([[1.038,.148,.13],[1.088,.143,.126,.008],[1.18,.157,.139,.035],[1.245,.161,.139,.027],[1.265,.152,.14,.02]],teal,.002)
  for(const s of [-1,1]){
    b.wire([[s*.114,1.206,.136],[s*.133,1.29,.109],[s*.142,1.339,.065],[s*.137,1.361,.002],[s*.117,1.337,-.084],[s*.068,1.07,-.124]],.023,teal)
    b.oval(s*.115,1.253,.15,.012,.012,.008,gold,.001)
    b.oval(s*.049,1.332,.105,.036,.071,.013,0xf3d4ae,.002,s*-.58)
    b.oval(s*.049,1.336,.109,.033,.067,.014,shirt,.001,s*-.58)
    b.oval(s*.034,1.297,.132,.046,.023,.014,0xcc4040,.002,s*.25)
    b.oval(s*.015,1.267,.152,.012,.028,.01,0xd13939,.001,s*.37)
    b.wire([[s*.138,1.049,.058],[s*.164,1,.018],[s*.187,.906,-.048]],.004,0x44c8ac)
  }
  b.oval(0,1.296,.152,.02,.02,.014,0xf66447,.001)
  crescent(b,0,1.128,.169,.036)
  const name=image(384,132,c=>{
    c.fillStyle='#fff5d7';c.fillRect(0,0,384,132)
    c.fillStyle='#faac2c';c.fillRect(0,0,384,17)
    c.font='bold 83px "Yu Gothic",sans-serif'
    c.textAlign='center';c.fillStyle='#0c3657';c.fillText('あかり',192,106)
  })
  add(torso,new T.Mesh(new T.PlaneGeometry(.105,.036),name),.062,1.205,.178).rotation.y=.302
  b.finish()
}
function arm(torso,s){
  const shoulder=new V(.192*s,1.294,.003)
  const upper=group(torso,...shoulder.toArray()),lower=group(torso),hand=group(torso)
  const sleeve=batch(upper),skinPart=batch(lower),fingers=batch(hand)
  sleeve.body([[-.283,.06,.06],[-.241,.069,.067],[-.194,.076,.074],[-.11,.062,.07],[-.021,.074,.078],[.022,.062,.066],[.044,.038,.042],[.051,0,0]],shirt,.002)
  sleeve.body([[-.282,.074,.072],[-.274,.076,.074],[-.232,.077,.074],[-.225,.07,.067]],0xffdeac,.0024)
  sleeve.finish()
  skinPart.body([[-.27,.03,.025],[-.18,.038,.036],[-.074,.05,.049],[-.018,.053,.052],[.033,.045,.04],[.052,.0,.0]],skin,.002)
  if(s===1)skinPart.body([[-.249,.035,.032],[-.224,.037,.035]],0x33405a,.001)
  skinPart.finish()
  fingers.oval(0,0,.026,.042,.022,.059,skin,.001)
  for(let i=0;i<4;i++){
    const x=s*(.011-.019*i+.019)
    fingers.wire([[x,0,.055],[x,-.009,.087],[x,-.023,.107+(i===2?.008:0)],[x,-.034,.111]],.0095,skin)
    fingers.oval(x,-.034,.111,.009,.011,.01,skin)
  }
  fingers.oval(-s*.045,-.014,.05,.015,.015,.039,skin,.001,-s*.2)
  fingers.finish()
  const down=new V(0,-1,0),dir=new V(),pole=new V()
  return (scan,t)=>{
    const p=hand.position
    p.set(s*(.165-.077*scan),1.099+.024*sin(scan*PI)+.004*sin(2*t),.32+.11*scan)
    dir.subVectors(p,shoulder)
    const h=dir.length()/2
    dir.normalize()
    pole.set(s*.46,-1,-.35)
    pole.addScaledVector(dir,-pole.dot(dir)).normalize()
    lower.position.copy(shoulder).addScaledVector(dir,h).addScaledVector(pole,Math.sqrt(.27**2-h*h))
    upper.quaternion.setFromUnitVectors(down,dir.subVectors(lower.position,shoulder).normalize())
    lower.quaternion.setFromUnitVectors(down,dir.subVectors(p,lower.position).normalize())
    hand.rotation.y=-s*.33
  }
}
export function makeClerk(){
  const root=new T.Group(),torso=group(root),head=group(torso,0,1.416,0)
  const paint=portrait(head)
  uniform(root,torso)
  const left=arm(torso,-1),right=arm(torso,1),d=new V(),damp=T.MathUtils.damp
  function update(t,dt,viewer,talking,scan){
    const breathing=.004*sin(t*2.68)
    torso.position.y=breathing
    const engaged=viewer && d.subVectors(viewer,root.position).lengthSq()<17
    const yaw=engaged?T.MathUtils.clamp(Math.atan2(d.x,d.z),-1,1):sin(t*.68)*.24
    const tilt=engaged?T.MathUtils.clamp(-Math.atan2(d.y-1.585,Math.hypot(d.x,d.z)),-.45,.45):.085+.09*sin(.66*t)
    torso.rotation.y=damp(torso.rotation.y,yaw*.22*(1-scan),6,dt)
    head.rotation.set(damp(head.rotation.x,tilt+.25*scan+(talking?.023*sin(t*7.1):0),7,dt),
      damp(head.rotation.y,yaw*.78*(1-scan),7,dt),.027*sin(.79*t),'YXZ')
    left(scan,t);right(scan*.68,t);paint(t,talking)
  }
  update(0,0,null,false,0)
  return {root,update}
}
