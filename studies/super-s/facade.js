import * as T from 'three'
import {paint,parts,seeded} from './parts.js'

// Broad surfaces have evenly spaced vertices for the baked lighting.
export function panel(group){
  const {mesh}=parts(group)
  return (x,y,z,w,h,d,m,step=.24)=>mesh(new T.BoxGeometry(w,h,d,...[w,h,d].map(x=>Math.ceil(x/step))),x,y,z,m)
}

function poster(kind){
  return paint(384,540,(ctx,w,h)=>{
    const colors=['#558240','#c03a26','#267766','#be2d28','#33723a']
    const bg=colors[kind],rand=seeded(14+kind)
    ctx.fillStyle='#fff9db';ctx.fillRect(0,0,w,h)
    ctx.strokeStyle=bg;ctx.lineWidth=12;ctx.strokeRect(8,8,w-16,h-16)
    ctx.fillStyle=bg;ctx.fillRect(14,14,w-28,62)
    const text=(s,y,size,col)=>{
      ctx.font='900 '+size+'px "Yu Gothic",sans-serif';ctx.fillStyle=col
      ctx.textAlign='center';ctx.fillText(s,w/2,y,w-36)
    }
    text(['旬 の 野 菜','お肉の日','火 曜 市','本日限定','旬のくだもの'][kind],63,46,'#fffadd')
    const ellipse=(x,y,rx,ry,angle,col)=>{
      ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,Math.PI*2);ctx.fillStyle=col;ctx.fill()
    }
    ctx.save();ctx.beginPath();ctx.rect(16,78,352,297);ctx.clip()
    ctx.fillStyle=['#678832','#e89d88','#faebbb','#c64937','#558842'][kind];ctx.fillRect(14,76,w-28,305)
    if(kind===1){
      for(let i=0;i<6;i++){
        let x=i*62+10
        ellipse(x,218,67,203,-.64,'#fff2df')
        ellipse(x,218,53,181,-.64,'#bc413a')
        for(let j=0;j<25;j++){
          const t=rand()-.5;ellipse(x+t*182,218+t*247,rand()*15+4,2,.4,'#fca89d')
        }
      }
    }else{
      for(let i=0;i<9;i++){
        const x=i%3*129+42+rand()*50,y=Math.floor(i/3)*108+102+rand()*49
        const g=ctx.createRadialGradient(x-20,y-25,6,x,y,93)
        g.addColorStop(0,kind>1?'#ffdf63':'#ff8649');g.addColorStop(.62,kind>1?'#fb9220':'#eb3720');g.addColorStop(1,'#8d1c13')
        ellipse(x,y,87,72,rand(),g)
        ellipse(x-32,y-27,15,7,-.4,'#fff6c870')
        for(let j=0;j<5;j++)ellipse(x+Math.sin(j*1.24)*17,y-57+Math.cos(j*1.24)*8,6,19,-j*1.24,'#366426')
      }
    }
    ctx.restore()
    text(['トマト','国産牛','お買得','本日特売','みかん'][kind],427,43,'#2a4430')
    text(['1袋　198円','100g　298円','ポイント 5 倍','朝 9 時 から','1袋　398円'][kind],504,69,'#c32a22')
  })
}

function cloth(group,x,z,color,phase){
  const {rod,mesh,box,mat}=parts(group)
  const tex=paint(250,1080,(c,w,h)=>{
    c.fillStyle=color;c.fillRect(0,0,w,h)
    c.fillStyle='#fff8dd';c.textBaseline='middle';c.textAlign='center'
    c.font='900 128px "Yu Gothic",sans-serif'
    Array.from('スーパーS感謝祭').forEach((a,i)=>{
      c.save();c.translate(126,89+i*129)
      if(a==='ー') c.rotate(Math.PI/2)
      if(a==='S') c.font='bold 142px Arial'
      c.fillText(a,0,0);c.restore()
    })
  })
  const shade=0xf3eee0
  box(x,.051,z,.31,.092,.32,shade)
  mesh(new T.CylinderGeometry(.074,.158,.091,12),x,.138,z,shade)
  const X=x+.185
  rod([X,.16,z],[X,2.35,z],.014,0xece8d8)
  rod([x,.14,z],[X,.21,z],.027,0xd8d5cb)
  rod([x-.31,2.301,z],[X+.035,2.301,z],.012,shade)
  for(let j=0;j<5;j++)box(X+.01,.525+j*.413,z,.068,.032,.023,shade)
  const g=new T.PlaneGeometry(.405,1.84,18,32),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const u=.202-p.getX(i),v=.92-p.getY(i)
    p.setXYZ(i,p.getX(i)-.055*u*v+.009*Math.sin(v*5),p.getY(i)-.028*u,.16*u*Math.sin(v*3+phase+u*12)+.035*u*Math.sin(v*5+u*36))
  }
  g.computeVertexNormals()
  mesh(g,x-.032,1.347,z+.018,mat(0xffffff,{map:tex,side:T.DoubleSide}))
}

export function addFacade(group,{open=false}={}){
  const {mat,box,mesh,rod}=parts(group),wall=panel(group)
  const iron=mat(0x625e59,{metalness:.28,roughness:.36}),dark=0x302e36
  const cream=0xd5c7b8,stone=0xb7aaa0,base=0x756e66,sash=0x918677
  const glass=mat(0xbccbde,{transparent:true,opacity:.155,side:T.DoubleSide,depthWrite:false,roughness:.15,metalness:.13})
  // The soffit wraps the corner. Its outer face stands 0.85 m proud of the upper sign.
  wall(0,4.447,1.26,23.56,1.73,2.94,0xc1c7cf,.19)
  wall(0,6.525,.805,23.04,2.56,2.14,0x2158b2,.112)
  box(0,7.82,.805,23.10,.058,2.2,0x5277b5)
  box(0,7.774,1.89,23.067,.023,.028,0x192d67)
  box(0,5.316,2.733,23.64,.052,.1,0xd0d4da)
  box(0,5.257,2.745,23.62,.035,.036,0x777c89)
  box(0,3.592,2.743,23.62,.048,.073,0x878683)
  wall(0,3.561,1.344,23.45,.052,2.79,0xdfdaca,.15)
  for(const [y,h] of [[4.58,.239],[4.30,.092]]){
    wall(0,y,2.737,23.56,h,.015,0x517599)
    for(const k of [-1,1])box(11.79*k,y,1.26,.025,h,2.96,0x517599)
  }
  for(let i=-11;i<=11;i++){
    const x=i*1.037
    box(x,4.44,2.748,.009,1.65,.005,0x727986)
    box(x+.009,4.44,2.748,.008,1.65,.004,0xd9dde0)
    if(i%2===0)box(x,3.534,1.32,.009,.004,2.7,0x928679)
  }
  for(const z of [.68,2.03])box(0,3.534,z,23.4,.004,.009,0xa8a29a)
  const lamp=mat(0xfff9dd,{emissive:0xffebc4,emissiveIntensity:4.3})
  for(let i=-5;i<=5;i++){
    const x=i*2.083+1.04
    rod([x,3.536,1.51],[x,3.505,1.51],.138,0xac9e90,24)
    rod([x,3.505,1.51],[x,3.498,1.51],.118,lamp,24)
  }
  function pier(a,b,d=.33){
    const x=(a+b)/2,w=b-a
    wall(x,1.77,.03,w,3.54,d,cream,.145)
    wall(x,.075,.032,w+.004,.15,d+.015,base)
    for(let j=1;j<w-1;j+=1.165)box(a+j,1.84,.034+d*.5,.009,3.39,.01,stone)
  }
  pier(-11.5,-7.45);pier(-1.65,-.83,.56);pier(9.60,10.4,.56);pier(10.4,11.5)
  // Window sills and transoms, with separate recessed glazing and door leaves.
  function glazing(a,b,divs,isDoor=false){
    const x=(a+b)/2,w=b-a,low=isDoor?.03:.697
    if(!isDoor){
      wall(x,.33,0,w,.66,.192,stone)
      box(x,.658,.008,w,.052,.237,sash)
      box(x,.053,.01,w,.102,.204,base)
    }
    for(let i=0;i<=divs;i++){
      const X=a+w*i/divs
      if(!isDoor||i===0||i===divs){
        box(X,(3.54+low)/2,0,.063,3.54-low,.134,iron)
        box(X-.018,(3.54+low)/2,.068,.011,3.54-low,.004,sash)
      }else box(X,3.187,0,.056,.66,.123,iron)
      if(i<divs){
        const mid=X+w/divs/2
        mesh(new T.PlaneGeometry(w/divs-.05,.591),mid,3.19,-.01,glass)
        if(!isDoor)mesh(new T.PlaneGeometry(w/divs-.047,2.08),mid,1.753,-.007,glass)
      }
    }
    box(x,3.482,0,w,.08,.14,iron)
    box(x,2.811,0,w,.085,.14,iron)
    box(x,low,0,w,.068,.13,iron)
  }
  glazing(-7.45,-1.65,4);glazing(-.83,4.15,4);glazing(4.15,7.08,2,true);glazing(7.08,9.6,2)
  box(5.615,2.698,.028,3.026,.239,.225,iron)
  box(5.615,2.815,.145,3,.011,.01,sash)
  box(5.615,2.653,.158,.262,.069,.061,dark)
  box(5.625,2.65,.19,.075,.026,.007,0x181c23)
  box(5.72,2.65,.192,.011,.012,.008,0x5bf67c)
  const auto=paint(280,192,(c,w,h)=>{
    c.fillStyle='#fff';c.fillRect(0,0,w,h)
    c.fillStyle='#3873ae';c.fillRect(0,135,w,57)
    c.font='bold 47px "Yu Gothic",sans-serif';c.fillStyle='white';c.fillText('自 動 ド ア',22,184)
    c.fillStyle='#eed034';c.beginPath();c.moveTo(140,0);c.lineTo(220,129);c.lineTo(60,129);c.fill()
    c.fillStyle='#252631';c.font='bold 90px Arial';c.fillText('!',128,115)
  })
  for(const k of [-1,1]){
    const x=5.615+k*(open?2.18:.735)
    for(const d of [-1,1])box(x+d*.71,1.298,.051,.049,2.556,.103,iron)
    for(const y of [.077,2.515])box(x,y,.051,1.427,.115,.105,iron)
    mesh(new T.PlaneGeometry(1.38,2.36),x,1.323,.038,glass)
    mesh(new T.PlaneGeometry(.149,.102),x-k*.58,1.24,.047,mat(0xffffff,{map:auto}))
  }
  box(5.615,.013,.025,3.01,.024,.36,0x858280)
  box(5.615,.027,.045,2.91,.005,.028,dark)
  // Side window for the left storage bay, glazed but translucent.
  box(-9.325,2.724,.224,2.56,.664,.126,dark)
  for(let i=-1;i<=1;i++)box(-9.325+i*.827,2.723,.293,.787,.552,.027,
    mat([0x8e8b83,0xfde1b3,0xdbc4a4][i+1],{emissive:0xffd89e,emissiveIntensity:[.12,.56,.26][i+1]}))
  box(-9.325,2.373,.263,2.61,.053,.194,0xb1a28d)
  const posterAt=(i,x,y,w)=>mesh(new T.PlaneGeometry(w,w*1.406),x,y,.028,mat(0xffffff,{map:poster(i),side:T.DoubleSide}))
  posterAt(0,-6.74,1.685,.74);posterAt(1,-5.27,1.685,.74)
  posterAt(2,.975,1.67,.565);posterAt(3,3.48,1.689,.45);posterAt(4,8.948,1.707,.629)
  const notice=paint(240,316,c=>{
    c.fillStyle='white';c.fillRect(0,0,240,316);c.save();c.translate(120,110)
    c.fillStyle='#403b3c';c.fillRect(-69,0,115,20);c.fillRect(53,0,15,20)
    c.lineWidth=5;c.strokeStyle='#666';c.beginPath();c.moveTo(60,-5);c.bezierCurveTo(66,-35,13,-36,19,-65);c.stroke()
    c.strokeStyle='#cf191d';c.lineWidth=20;c.beginPath();c.arc(0,0,93,0,Math.PI*2);c.stroke()
    c.beginPath();c.moveTo(-64,-65);c.lineTo(64,65);c.stroke();c.restore()
    c.fillStyle='#aa282b';c.font='bold 60px "Yu Gothic"';c.fillText('禁 煙',48,280)
    c.fillStyle='#393a48';c.font='bold 20px Arial';c.fillText('NO SMOKING',54,305)
  })
  mesh(new T.PlaneGeometry(.256,.335),-1.254,1.69,.314,mat(0xffffff,{map:notice}))
  cloth(group,-2.67,1.136, '#d04a17',.45);cloth(group,-1.923,1.09,'#f2b00c',-.4)
}
