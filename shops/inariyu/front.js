import {PI,half,beam,cedar,oak,ink,roof,copper,wood,metal,slate,lamp,stone,
  enamel,cloth,mosaic,windowGlass,paving} from './studio.js'

function fascia({paint}){
  return paint.tile('hanging board',738,172,(c,w,h,r)=>{
    c.fillStyle=paint.fade(c,h,'#9b6142','#f2be80','#dda56a','#8d5732')
    c.fillRect(0,0,w,h)
    for(let i=0;i<370;i++){
      const x=r()*w,y=r()*h
      c.strokeStyle=i%2?'#42161026':'#fff1b12e';c.lineWidth=r()*2
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+177,y+r()*13-7,x+r()*480,y);c.stroke()
    }
    c.lineWidth=3;c.strokeStyle='#724124';c.strokeRect(7,8,w-14,h-16)
    paint.text(c,'稲  荷  湯',w*.486,h*.553,143,'#291918',w*.75)
    c.fillStyle='#ba342a';c.fillRect(w*.894,89,43,47)
    paint.text(c,'滝',w*.924,115,35,'#ffe7aa',42)
  })
}
function noren(s){
  const {outer:g,unit,rod,surface,paint,tick,ease,box:b}=s
  const map=paint.tile('dyed indigo',720,246,(c,w,h,r)=>{
    c.fillStyle=paint.fade(c,h,'#091632','#183a63','#203861','#101d3d')
    c.fillRect(0,0,w,h)
    const white='#fff3d3'
    for(const x of [108,612]){
      c.strokeStyle=white;c.lineWidth=5
      c.beginPath();c.arc(x,119,59,0,PI*2);c.stroke()
      c.lineWidth=6;c.lineCap='round'
      for(let i=-1;i<=1;i++){
        c.beginPath();c.moveTo(x+i*20,128)
        c.bezierCurveTo(x-19+i*20,104,x+16+i*20,113,x+i*20,85);c.stroke()
      }
      c.beginPath();c.ellipse(x,130,36,15,0,-.45,PI+.45);c.stroke()
      c.beginPath();c.ellipse(x,130,31,22,0,.62,PI-.62);c.stroke()
    }
    paint.text(c,'ゆ',363,118,181,white,226)
    for(let k=0;k<3;k++)for(let i=-1;i<13;i++){
      c.beginPath();c.strokeStyle='#a8c7cb9c';c.lineWidth=2
      c.arc(i*63+31*(k%2),247+12*k,35,PI,PI*2);c.stroke()
    }
    for(let j=0;j<w;j++){
      c.fillStyle='rgba(3,8,27,'+(.17+.141*Math.sin(j*.071)+r()*.059)+')'
      c.fillRect(j,0,1,h)
    }
  })
  rod(g,[-1.21,2.335,1.883],[1.21,2.335,1.883],.027,oak,wood)
  for(let i=0;i<5;i++){
    const clothPanel=unit(g,(i-2)*.403,2.343,1.89)
    for(const x of [-.131,.131])b(clothPanel,x,0,0,.048,.083,.053,0x142544,cloth)
    surface(clothPanel,12,7,(u,v)=>[(u-.5)*.395,-.664*v-.024,.026*Math.sin(u*6.28+i)*(.35+v)+.037*v*v],
      0xffffff,15,[map[0]+map[2]*i/5,map[1],map[2]/5,map[3]])
    tick(({player,time,dt})=>{
      const near=player&&Math.abs(player.x-clothPanel.position.x)<.49&&Math.abs(player.z-1.89)<.72
      clothPanel.rotation.x=ease(clothPanel.rotation.x,(near?1.05:.022)+.068*Math.sin(time*1.59+.64*i),dt)
    })
  }
}
function notices(s){
  const {unit,outer,paint,panel,bind,ctx}=s
  for(let j=0;j<2;j++){
    const g=unit(outer,(j?1:-1)*1.696,.918,1.796)
    const art=paint.tile('poster'+j,146,202,(c,w,h,r)=>{
      c.fillStyle=j?'#f8d89e':'#e2f1dc';c.fillRect(0,0,w,h)
      c.fillStyle=j?'#bb3d2a':'#164f72';c.fillRect(5,6,w-10,39)
      paint.text(c,j?'冬至の湯':'銭湯巡り',w*.5,28,28,'#fff8db',123)
      if(j){
        for(let i=0;i<8;i++){
          const x=22+r()*92,y=76+r()*58
          paint.oval(c,x,y,22,20,i%2?'#e5911e':'#ffbd1b')
          paint.oval(c,x+9,y-20,11,4,'#416035',-.4)
        }
      }else{
        c.drawImage(c.canvas,1025,4,1019,405,5,54,w-10,73)
        paint.text(c,'♨',w/2,132,30,'#b5302f',50)
      }
      paint.text(c,j?'ゆず湯':'東京・北区',w/2,163,20,'#37231b',120)
      paint.text(c,'滝 野 川　稲 荷 湯',w/2,186,13,'#392f21',127)
    })
    panel(g,0,0,0,.324,.455,art)
    bind(g,j?'冬至の柚子湯':'滝野川の記憶',()=>ctx.say(j?
      '冬至的柚子汤是日本的时令风俗。今晚的浴池供应常设的绢汤、中温汤和热汤。':
      '这里取材于东京北区滝野川六丁目。昭和五年建成的稲荷湯，至今还保留着木桶和番台。'))
  }
}

function porch({outer:g,box:b,rod,cyl,ring,turned,halo,surface,paint},bloom,d){
  // Chochin hang outside the noren rail. Wrap the dyed panel around the
  // lantern so the glyph follows its curvature from the side street.
  const x=d*2.033,z=2.143,y=2.43
  b(g,x,2.846,1.978,.096,.082,.461,beam)
  rod(g,[x,2.678,1.783],[x,2.834,2.079],.032,copper)
  ring(g,x,2.782,z,.057,.009,ink,metal,0,12)
  turned(g,x,y,z,[[.106,-.282],[.167,-.235],[.201,-.149],[.205,0],[.201,.149],[.167,.235],[.106,.282]],0xe7421c,lamp)
  for(const a of [-1,1]){
    cyl(g,x,y+a*.287,z,.122,.062,ink)
    cyl(g,x,y+a*.271,z,.124,.016,copper)
    for(const [h,r] of [[.043,.205],[.097,.204],[.147,.202],[.188,.188],[.229,.171]])
      ring(g,x,y+a*h,z,r,.005,0x942813,wood,[half,0,0],18)
  }
  const print=paint.label('湯','#b42815','#fff2ca',{size:82,ratio:1})
  surface(g,10,1,(u,v)=>{
    const a=(u-.5)*1.59
    return [x+.212*Math.sin(a),y+.146-v*.292,z+.212*Math.cos(a)]
  },0xffffff,16,print)
  halo(bloom,x,y,2.399,1.472,1.584,0xff662b,.35)
  // Cedar screens rest on the stone wall, below the small tiled roof.
  for(let i=0;i<3;i++){
    const xx=d*(2.982+i*1.103)
    b(g,xx,.971,1.611,1.015,.922,.044,0x543226)
    for(let j=-4;j<=4;j++)b(g,xx+j*.108,.979,1.65,.041,.896,.049,j%2?cedar:0x824631)
    for(const h of [.528,1.379])b(g,xx,h,1.672,1.06,.066,.06,beam)
  }
  for(let i=0;i<6;i++)b(g,d*(2.598+i*.57),.292,1.605,.558,.292,.151,i%2?0x695d56:0x7c7169,stone)
  // Slatted upper bays and patinated copper shoes on the cross beams.
  for(let j=0;j<6;j++)b(g,d*4.479,1.851+.139*j,1.576,1.961,.077,.117,cedar,wood,[.31,0,0])
  for(const t of [2.397,3.661,4.687,5.61]){
    b(g,d*t,2.697,1.66,.162,.174,.059,0x53776e,metal)
    cyl(g,d*t,2.697,1.696,.032,.017,copper,metal,.031,[half,0,0],8)
  }
}
export function facade(s){
  const {outer:g,unit,box:b,cyl,rod,label,panel,halo,wall,bind,ctx}=s
  const bloom=unit(g)
  b(g,0,.022,1.99,4.59,.04,.962,0x887975,paving)
  for(let i=-5;i<=5;i++)b(g,i*.379,.049,2.24,.37,.012,.429,0x857c78,paving)
  for(const d of [-1,1]){
    b(g,d*3.882,1.625,1.406,3.69,3.25,.125,0xab9274,stone)
    wall(d*3.882,1.406,3.69,.125)
    b(g,d*1.64,1.345,1.67,1.134,2.69,.144,0x805137,wood)
    wall(d*1.64,1.67,1.134,.144)
    b(g,d*2.086,1.584,.639,.121,3.168,2.14,beam)
    wall(d*2.086,.639,.121,2.14)
    b(g,d*1.644,.603,1.756,1.051,1.121,.059,0x416579,mosaic)
    b(g,d*1.64,1.66,1.75,1.012,.91,.051,0xffbd6c,windowGlass)
    for(let i=-3;i<=3;i++)b(g,d*(1.64+i*.143),1.66,1.798,.028,.927,.04,beam)
    for(const y of [.196,1.16,1.834,2.173])b(g,d*1.645,y,1.803,1.14,.059,.075,cedar)
    for(const x of [1.085,2.208]){
      b(g,d*x,1.49,1.764,.156,2.967,.183,beam)
      b(g,d*x,.15,1.762,.208,.233,.237,0xa69380,stone)
      for(const y of [.264,2.162,2.754])b(g,d*x,y,1.77,.177,.05,.215,copper,metal)
    }
    // Cap the plaster boundary with alternating old tile and timber courses.
    for(let i=0;i<7;i++){
      const x=2.53+i*.474
      b(g,d*x,.828,1.53,.468,1.49,.148,i%3?0xaa9e89:0x948b79,stone)
      b(g,d*x,2.17,1.506,.465,1.291,.062,0x69402b)
      b(g,d*(x-.21),2.037,1.547,.062,1.365,.072,0x382729)
      b(g,d*x,2.981,1.518,.46,.439,.065,0xf7b160,windowGlass)
      for(let k=-1;k<=1;k++)b(g,d*(x+k*.158),2.969,1.576,.026,.455,.039,beam)
    }
    for(const y of [.18,1.534,2.71,3.205])b(g,d*3.989,y,1.554,3.557,.099,.18,beam)
    b(g,d*4,1.646,1.656,3.531,.065,.314,roof,slate,[.23,0,0])
    for(let i=0;i<19;i++){
      const x=d*(2.342+i*.183)
      rod(g,[x,1.739,1.485],[x,1.632,1.836],.046,roof,slate)
      cyl(g,x,1.642,1.833,.054,.036,0x54617c,slate,.054,[half,0,0],10)
    }
    for(const x of [2.397,3.661,4.687,5.61]){
      b(g,d*x,1.59,1.574,.124,3.178,.141,beam)
      for(let i=0;i<3;i++)b(g,d*x,3.046+i*.086,1.62,.192+i*.09,.071,.203+i*.025,i===1?oak:beam)
    }
    cyl(g,d*2.413,1.51,1.781,.044,2.985,0x558578)
    for(const y of [.19,1.389,2.624,2.96])cyl(g,d*2.413,y,1.781,.063,.059,copper)
    // Ribbed milk-glass sconces.
    const x=d*3.25
    b(g,x,1.964,1.675,.245,.478,.257,0xffac58,lamp,0,.037)
    for(const y of [1.683,1.823,2.023,2.24])b(g,x,y,1.683,.302,y===1.683||y===2.24?.074:.02,.306,ink,metal)
    for(const a of [-.123,.123])b(g,x+a,1.97,1.807,.024,.552,.027,beam)
    halo(bloom,x,1.942,1.887,1.95,2.23,0xff8b26,.66)
    halo(bloom,d*1.568,1.742,1.862,1.58,1.54,0xff9132,.32)
    porch(s,bloom,d)
  }
  b(g,0,2.453,1.688,4.395,.597,.172,0xffd383,windowGlass)
  for(let i=-14;i<=14;i++)b(g,i*.145,2.496,1.799,.032,.392,.046,beam)
  for(const y of [2.225,2.358,2.66,2.758,2.887])b(g,0,y,1.798,4.596,.081,.157,beam)
  b(g,0,2.565,1.934,2.026,.544,.125,0x582c1c,wood,0,.028)
  panel(g,0,2.563,2.001,1.976,.496,fascia(s),0,16)
  for(const x of [-.888,.888]){
    cyl(g,x,2.894,2.089,.097,.117,ink)
    cyl(g,x,2.829,2.089,.071,.019,0xffefa5,lamp)
    halo(bloom,x,2.74,2.106,1.283,.93,0xffab3a,.4)
  }
  const sign=unit(g,-2.813,1.468,1.923)
  b(sign,0,0,0,.491,1.359,.198,ink,metal,0,.038)
  const guide=s.paint.tile('lightbox',140,386,(c,w,h)=>{
    c.fillStyle=s.paint.fade(c,h,'#be3022','#ff7036','#e8401b','#9d291b')
    c.fillRect(0,0,w,h)
    c.strokeStyle='#ffe7b8';c.lineWidth=3;c.strokeRect(6,6,w-12,h-12)
    s.paint.text(c,'♨',70,70,69,'#fff6d1',101)
    s.paint.text(c,'ゆ',70,188,128,'#fff6d1',125)
    s.paint.text(c,'営業中',70,319,36,'#fff6d1',113)
  })
  panel(sign,0,0,.104,.447,1.261,guide,0,16)
  for(const y of [1.082,1.943])b(g,-2.813,y,1.709,.063,.055,.307,ink,metal)
  halo(bloom,-2.813,1.422,2.062,1.741,2.401,0xff4814,.49)
  bind(sign,'営業案内',()=>ctx.say('营业时间 15:00 至次日 0:30，周三休。先把鞋放进玄关两侧的下足箱。'),3.3)
  label(g,1.099,1.529,1.877,.161,.494,'わ','#f6d799','#462414',0,{vertical:true})
  noren(s)
  notices(s)
}

// A neighbourhood bicycle, the wire umbrella rack, and a small timber stool.
export function pavement(s,visit){
  const {outer,unit,box:b,ring,rod,ball,cyl,bind,solid,tick,ease,ctx}=s
  const steel=0xa5afa8,paint=0x307d75
  const bike=unit(outer,3.296,0,2.063,-.075)
  solid(3.296,2.061,1.673,.369,1.005)
  for(const k of [-1,1]){
    const x=.504*k
    ring(bike,x,.342,0,.308,.032,0x1b202b,enamel,0,42)
    ring(bike,x,.342,0,.285,.012,steel,metal,0,42)
    for(let j=0;j<20;j++){
      const a=j*PI/10
      rod(bike,[x,.342,(j%2===1?-.023:.023)],[x+Math.cos(a)*.28,.342+Math.sin(a)*.28,0],.003,steel)
      if(j<11)rod(bike,[x+.352*Math.cos(a),.342+.352*Math.sin(a),0],
        [x+.352*Math.cos(a+PI/10),.342+.352*Math.sin(a+PI/10),0],.018,paint,enamel)
    }
    cyl(bike,x,.342,0,.041,.141,steel,metal,.041,[half,0,0])
  }
  for(const [a,bx,r] of [
    [[.504,.342,0],[.172,.831,0],.016],[[.504,.342,0],[.069,.323,0],.018],
    [[.072,.317,0],[.187,.876,0],.021],[[.077,.337,0],[-.354,.71,0],.029],
    [[.103,.484,0],[-.341,.768,0],.017],[[-.502,.342,0],[-.315,.831,0],.021],
    [[.488,.374,0],[.668,.711,0],.012],[[.521,.356,0],[.228,.71,0],.009]
  ])rod(bike,a,bx,r,paint,enamel)
  rod(bike,[-.342,.802,0],[-.32,1.03,0],.019,steel)
  for(const d of [-1,1]){
    rod(bike,[-.323,1.026,0],[-.335,1.043,d*.193],.014,steel)
    rod(bike,[-.335,1.043,d*.193],[-.202,1.039,d*.223],.021,0x4a2922)
    rod(bike,[.083,.332,.113*d],[.069+d*.068,.334-.115*d,.113*d],.013,steel)
    b(bike,.069+d*.068,.334-.115*d,.149*d,.078,.026,.116,ink,metal)
  }
  b(bike,.464,.718,0,.444,.026,.203,steel,metal)
  b(bike,.715,.683,0,.047,.071,.143,0xc62319,enamel)
  rod(bike,[.336,.374,-.032],[.413,.009,.169],.011,steel)
  ball(bike,.18,.874,0,.144,.045,.106,0x3e2926,cloth)
  cyl(bike,.077,.33,.057,.103,.03,steel,metal,.103,[half,0,0])
  for(const y of [.072,-.072])rod(bike,[.066,.327+y,.061],[.505,.342+y*.42,.057],.006,ink)
  // The basket is open at the top and tied back to the headset.
  for(const y of [.756,.829,.909,.985]){
    const w=.119+(y-.75)*.184
    for(const d of [-1,1]){
      rod(bike,[-.551-w,y,w*d],[-.551+w,y,w*d],.006,ink)
      rod(bike,[-.551+w*d,y,w],[-.551+w*d,y,-w],.006,ink)
    }
  }
  for(let i=-3;i<=3;i++)for(const k of [-1,1]){
    rod(bike,[-.551+i*.04,.756,.119*k],[-.551+i*.054,.985,.162*k],.004,ink)
    rod(bike,[-.551+.119*k,.756,i*.04],[-.551+.162*k,.985,i*.054],.004,ink)
  }
  rod(bike,[-.54,.769,0],[-.353,.741,0],.022,steel)
  ball(bike,-.314,1.078,.14,.035,.027,.035,copper,metal)
  const bell=unit(bike,-.566,.702,.056)
  cyl(bell,0,0,0,.059,.074,steel,metal,.059,[0,0,half])
  cyl(bell,-.041,0,0,.047,.01,0xffeabd,lamp,.047,[0,0,half])
  let pulse=0
  bind(bike,'買い物自転車',()=>{pulse=1;ctx.say('车篮上沾着雨珠。发电车灯闪了一下。')})
  tick(({dt})=>{pulse=ease(pulse,0,dt,3);bell.scale.setScalar(1+.36*pulse)})

  const rack=unit(outer,-1.69,0,2.091)
  solid(-1.69,2.091,.79,.359,.616)
  b(rack,0,.093,0,.771,.106,.336,ink,metal,0,.019)
  for(const x of [-.35,.35])for(const z of [-.133,.133]){
    cyl(rack,x,.352,z,.016,.553,steel)
  }
  for(const z of [-.133,.133])b(rack,0,.611,z,.743,.036,.024,steel,metal)
  for(let i=-2;i<=2;i++)b(rack,i*.181,.611,0,.021,.023,.296,steel,metal)
  for(let i=0;i<3;i++){
    const umbrella=unit(rack,(i-1.34)*.183,.147,0,.486*i)
    umbrella.rotation.z=.062*(i-1)
    cyl(umbrella,0,.384,0,.014,.616,[0x2a516a,0xb74835,0x8ca898][i],cloth,.081,0,8)
    cyl(umbrella,0,.474,0,.064,.061,ink,cloth,.071)
    cyl(umbrella,0,.417,0,.01,.832,steel)
    for(let j=0;j<8;j++){
      const a=PI*j/8
      rod(umbrella,[.05-.05*Math.cos(a),.831+.05*Math.sin(a),0],
        [.05-.05*Math.cos(a+PI/8),.831+.05*Math.sin(a+PI/8),0],.013,oak,wood)
    }
    rod(umbrella,[.1,.831,0],[.1,.782,0],.013,oak,wood)
  }
  const borrowed=unit(rack,.273,.142,0)
  borrowed.userData.moving=true
  cyl(borrowed,0,.311,0,.014,.623,0xd4a768,cloth,.061)
  rod(borrowed,[0,.061,0],[0,.822,0],.014,steel)
  ball(borrowed,0,.841,0,.029,.043,.029,oak,wood)
  let held=false
  bind(rack,'貸し傘',()=>{
    held=!held
    ctx.say(held?'借了一把黄伞。下次路过，再放回架子就好。':'黄伞放回了架子。')
  })
  tick(()=>borrowed.visible=!held)
  const stool=unit(outer,-3.596,0,2.111)
  solid(-3.596,2.111,.919,.437,.437)
  for(let j=-1;j<=1;j++)b(stool,0,.434,.127*j,.932,.063,.118,oak,wood,0,.013)
  for(const x of [-.341,.341]){
    b(stool,x,.363,0,.065,.087,.381,cedar)
    for(const z of [-.134,.134])b(stool,x,.199,z,.064,.396,.063,beam)
  }
  bind(stool,'軒先の腰掛け',()=>visit.seat('street',[-3.614,1.228,2.054],[-.04,1.545,1.59],'在檐下歇脚，听一会儿雨。'))
}
