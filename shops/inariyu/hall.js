import {PI,half,beam,cedar,oak,honey,ink,copper,cream,chrome,wood,metal,stone,enamel,
  lamp,cloth,mosaic,windowGlass,tile} from './studio.js'

const white=0xf3ebd9,teal=0x287470
const sides=[-1,1]
export function rooms(s,visit){
  const {ctx,box:b,ball,rod,wall,cyl,hall:g,unit,halo}=s
  b(g,0,.057,-2.11,11.41,.11,7.13,beam)
  ctx.cuboid?.(0,.06,-2.094,11.39,.12,7.13)
  b(g,0,.062,1.561,4.32,.111,.267,0x8b7b62)
  b(g,0,.126,.642,4.04,.022,2.07,0xc5bfab,tile)
  // Beaded cedar ceiling over the dry zone, independent from the wet hall.
  b(g,0,3.265,-.184,11.44,.145,3.533,0x84503b)
  for(let i=-9;i<=9;i++){
    b(g,i*.62,3.154,-.164,.055,.097,3.42,beam)
    b(g,i*.62,3.094,-.164,.028,.021,3.42,oak)
  }
  for(let j=0;j<7;j++)b(g,0,3.148,-1.856+j*.555,11.39,.11,.067,beam)
  b(g,0,1.379,-1.171,.132,2.678,1.441,beam)
  wall(0,-1.155,.138,1.49)
  const glows=unit(g)
  for(const x of [0,-3.39,3.39]){
    const z=x===0?.772:-.161,y=x===0?2.596:2.547
    rod(g,[x,y,z],[x,3.18,z],.013,ink)
    cyl(g,x,y+.139,z,.081,.131,copper)
    ball(g,x,y,z,.173,.155,.173,0xffdf99,lamp)
    cyl(g,x,y+.102,z,.241,.059,teal,metal,.111)
    halo(glows,x,y,z+.18,1.36,1.121,0xffa94d,.55)
  }
  for(const d of sides){
    const x=d*5.727
    b(g,x,1.603,-2.22,.132,3.206,7.35,0xbfa980,stone)
    b(g,x,3.532,-3.827,.132,.719,4.02,0x6e4d39,wood)
    for(let j=0;j<14;j++)b(g,x+d*.089,1.62,1.297-j*.542,.052,3.23,.063,beam)
    for(const y of [.242,.832,2.873,3.158])b(g,x+d*.087,y,-2.224,.056,.077,7.344,beam)
    wall(x,-2.22,.132,7.35)
    b(g,x,1.533,-.226,.153,3.04,3.195,0x664530,wood)
    for(let i=0;i<17;i++)b(g,x-d*.103,1.72,1.285-i*.187,.055,2.65,.034,beam)
    for(const y of [.42,1.865,2.72])b(g,d*5.585,y,-.225,.045,.072,3.149,cedar)
    for(let j=0;j<22;j++){
      const z=1.296-.145*j
      b(g,d*3.335,.128,z,2.542,.029,.143,s.pick([0xad6031,0xb86c35,0xbd7546,0xaf693d]))
      if(z<-.421)b(g,d*1.07,.128,z,2.041,.029,.143,s.pick([0xb8713f,0xba7444,0xab5c39]))
    }
    // Inner face of the tall front fence. Perimeter seating looks into a
    // screened side garden, never out to the public street.
    b(g,3.357*d,1.694,1.328,2.407,3.092,.044,0xe6ca98,stone)
    for(let i=0;i<19;i++)b(g,(2.24+i*.124)*d,.552,1.293,.118,.841,.04,cedar)
    for(const y of [.998,2.063,2.837])b(g,d*3.364,y,1.281,2.42,.073,.094,beam)
    for(const at of [2.19,3.93,4.562]){
      b(g,at*d,1.653,1.247,.095,3.071,.093,beam)
      if(at===4.562)for(const z of [.52,-.86,-1.79])b(g,at*d,1.654,z,.094,3.035,.094,beam)
    }
    for(const y of [.256,.78,2.167,2.812])b(g,4.55*d,y,-.224,.085,.073,3.011,cedar)
    for(let j=0;j<16;j++)b(g,4.55*d,.521,1.135-j*.183,.039,.51,.031,beam)
    for(let j=0;j<26;j++)b(g,4.55*d,2.489,1.144-j*.112,.039,.577,.024,cedar)
    s.solid(4.556*d,-.225,.074,3.104,.812)
    b(g,4.297*d,2.952,-.22,1.876,.086,3.11,0x472c27)
    door(s,visit,d,false)
    door(s,visit,d,true)
    lockers(s,visit,d,false)
    lockers(s,visit,d,true)
  }
  reception(s,visit)
}

function door(s,visit,d,wet){
  const {ctx,hall:g,box:b,unit,rod,label,bind,wall,tick,ease}=s
  const X=wet?2.934:1.302,x=X*d,z=wet?-1.883:-.397
  const w=wet?1.39:1.307,yaw=0
  const frame=wet?0x276883:beam,edge=wet?0xb1d3d9:oak
  if(wet){
    for(const [a,bx] of [[.04,2.226],[3.628,5.695]]){
      const cx=(a+bx)*.5*d,W=bx-a
      b(g,cx,1.641,z,W,3.094,.129,0xf1ddbc,stone)
      wall(cx,z,W,.124)
      b(g,cx,2.435,z+.072,W,.738,.044,0x90ccda,windowGlass)
      for(let j=0;j<5;j++)b(g,d*(a+W*j/5),2.445,z+.114,.043,.813,.035,cedar)
      for(const y of [1.986,2.875])b(g,cx,y,z+.095,W,.115,.063,beam)
    }
  }else{
    b(g,d*2.015,1.552,z,.139,3.04,.136,beam)
    wall(d*2.015,z,.139,.136)
  }
  for(const k of sides)b(g,x+(w/2+.017)*k,1.21,z,.087,2.356,.169,frame)
  b(g,x,2.717,z,w+.119,.902,.137,0xeadcbe,stone)
  b(g,x,2.292,z,w+.119,.104,.212,frame)
  b(g,x,2.759,z,w+.169,.092,.199,frame)
  b(g,x,.143,z,w,.02,.167,copper,metal)
  const title=wet?'浴　室':d<0?'女　湯':'男　湯',col=wet?'#145472':d<0?'#a43335':'#183f78'
  label(g,x,2.505,z+.085,w-.03,.293,title,'#f7eac6',col,0,{size:56})
  label(g,x,2.505,z-.085,w-.03,.293,wet?'脱 衣 所':'出　口','#eee2be','#683321',PI,{size:39})
  const glass=unit(g,x,0,z,yaw)
  glass.userData.moving=true
  b(glass,0,1.211,0,w-.018,2.148,.052,wet?0x97d3e0:0xebca94,windowGlass)
  b(glass,0,.412,0,w-.028,.565,.078,frame)
  for(const k of sides){
    b(glass,k*(w*.5-.039),1.205,0,.067,2.177,.105,frame)
    for(const yy of [.173,.67,1.53,2.241])b(glass,0,yy,k*.035,w,.052,.041,frame)
    for(const y of [1.024,1.398])rod(glass,[-d*.464,y,0],[-d*.464,y,.088*k],.014,chrome)
    rod(glass,[-d*.464,1.024,.089*k],[-d*.464,1.398,.089*k],.017,chrome)
    label(glass,0,1.593,k*.067,.43,.158,k>0?(wet?'浴 室':title):wet?'脱衣所':'出口',
      col,'#fff6d5',k===1?0:PI,{size:45})
  }
  if(!wet){
    for(let i=-1;i<=1;i++){
      b(g,x+.418*i,2.013,z+.127,.404,.478,.023,d<0?0xa13940:0x153975,cloth)
    }
    label(g,x,2,z+.142,.397,.394,d<0?'女':'男',col,'#fff4dc',0,{size:101})
    rod(g,[x-.71,2.27,z+.129],[x+.71,2.27,z+.129],.025,oak,wood)
  }else{
    b(g,x,.155,z-.414,w-.11,.034,.572,0x6da49a,cloth,0,.018)
    for(let i=-3;i<=3;i++)b(g,x+.143*i,.174,z-.414,.019,.006,.54,0xe3dfbe,cloth)
  }
  const {trip}=visit
  const gate=ctx.gate?.(x,z,w,.07)
  let open=false,manual=0
  gate?.(true)
  function permitted(){
    if(wet)return trip.side===d
    return trip.pass&&!trip.side
  }
  bind(glass,title+'引き戸',()=>{
    if(permitted())manual=3
    else ctx.say(wet||trip.side?'请先点白色更衣柜，换好衣物再过门。':'请先在鞋柜存鞋，用正中番台的招待券入场。')
  })
  tick(({player,dt})=>{
    manual=Math.max(0,manual-dt)
    const near=player&&Math.abs(player.x-x)<(wet?1.09:.995)&&Math.abs(player.z-z)<1.17
    let next=permitted()&&(!!near||manual>0)
    if(!next&&open&&gate?.(true)===false)next=true
    if(next&&!open)gate?.(false)
    open=next
    glass.position.x=ease(glass.position.x,x+(open?d*(w+.035):0),dt,12)
  })
}

function lockers(s,visit,d,clothing){
  const {hall,unit,box:b,cyl,label,bind,solid,tick,rod}=s
  const g=clothing?unit(hall,1.153*d,0,-1.631):unit(hall,d*1.865,0,.835,-d*half)
  const W=clothing?1.964:1.382,H=clothing?1.616:1.452
  const nx=clothing?5:4,ny=clothing?4:6,step=W/nx,h=H/ny
  const key=clothing?'12':d===1?'26':'17',active=clothing?11:d===1?13:16
  const name=clothing?'脱衣ロッカー':'下足箱'
  if(clothing)solid(1.153*d,-1.631,W,.391,1.87,true)
  else solid(1.865*d,.835,.343,W,1.74,true)
  b(g,0,1.002,0,W+.036,H+.226,.326,clothing?0x856243:beam)
  const doors=unit(g),tag=unit(g)
  b(g,0,1.037+H/2,0,W+.073,.083,.413,oak)
  b(g,0,.19,0,W+.059,.128,.413,beam)
  label(g,0,1.192+H/2,.147,W*.697,.19,clothing?'脱衣ロッカー':'下 足 箱','#294a4c','#fff1c4',0,{size:45})
  b(g,0,1.192+H/2,.098,W*.72,.218,.074,cedar)
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const idx=j*nx+i,x=(i+.5)*step-W/2,y=.232+H-(j+.5)*h
    const number=idx===active?key:String(idx+1+(clothing?0:d===1?12:0)).padStart(2,'0')
    const offset=clothing?.194:.177
    b(doors,x,y,offset,step-.011,h-.012,.04,clothing?(idx%3?white:0xe1ded0):[0xa85c32,0xc3814c,0xb06d42][(i+j)%3],clothing?enamel:wood)
    b(doors,x-.084,y,offset+.028,.077,clothing?.092:.132,.018,0x362d26,metal)
    cyl(doors,x-.084,y+.021,offset+.048,.023,.034,chrome,metal,.023,[half,0,0])
    if(clothing){
      for(const yi of [-.129,-.104])b(doors,x+.053,y+yi,offset+.021,.109,.008,.004,0x706b60,metal)
    }
    label(doors,x+.058,y+.019,offset+.023,.099,.063,number,clothing?'#343330':'#f9deb5',clothing?'#f8f1dc':'#4a1f16',0,{size:30})
    if(idx===active||idx%5!==2){
      const target=idx===active?tag:doors
      rod(target,[x-.084,y+.015,offset+.068],[x-.072,y-.061,offset+.081],.006,copper)
      b(target,x-.072,y-.07,offset+.087,.05,.09,.018,
        idx===active?0xe43c26:clothing?(d===1?0x268b85:0xbd4646):honey,clothing?enamel:wood,[0,0,.22])
    }
  }
  tick(()=>{tag.visible=clothing?visit.trip.side!==d:visit.trip.key!==key})
  bind(doors,name+(d<0?'左':'右'),()=>clothing?visit.change(d):visit.shoes(key),2.45)
}

function reception(s,visit){
  const {hall:g,unit,box:b,ball,rod,cyl,ring,panel,label,paint,wall,tick,bind,ease}=s
  wall(0,-.525,1.306,.273)
  b(g,0,1.629,-.514,1.291,3.096,.199,beam)
  for(let i=-4;i<=4;i++)b(g,i*.138,.564,-.387,.133,.887,.092,cedar)
  b(g,0,1.117,-.412,1.314,.112,.351,oak,wood,0,.027)
  b(g,0,1.783,-.398,1.187,1.142,.062,0xcdc9af,mosaic)
  const fuji=unit(g)
  panel(fuji,0,1.89,-.352,1.097,.472,paint.scenes[1])
  bind(fuji,'番台の富士',visit.reception,2.66)
  for(const y of [1.644,2.136])b(g,0,y,-.352,1.14,.031,.026,oak)
  b(g,0,2.54,-.372,1.286,.522,.089,cedar)
  label(g,0,2.53,-.321,1.172,.39,'番　台','#45271d','#ffde9f',0,{size:85,border:true})
  const price=unit(g)
  b(price,0,1.536,-.327,1.145,.184,.029,0xffdfb1,enamel)
  label(price,0,1.537,-.307,1.11,.173,'大人 600円　小人 200円','#f4e4bf','#47281d',0,{size:57,border:true})
  for(let j=0;j<3;j++){
    b(g,.392,1.194+j*.055,-.302,.308,.057,.109,j%2?0xe7c98d:0xf4e6c8,cloth,0,.026)
    b(g,.477,1.194+j*.055,-.246,.023,.041,.006,0x538f90,cloth)
  }
  // Maneki-neko and the padded stamp sit either side of the invitation.
  const cat=unit(g,-.436,1.174,-.301)
  ball(cat,0,.089,0,.081,.102,.061,cream,enamel)
  ball(cat,0,.207,0,.089,.078,.072,cream,enamel)
  for(const d of sides){
    cyl(cat,d*.054,.271,0,.035,.073,cream,enamel,.004)
    ball(cat,d*.055,.27,.022,.017,.023,.008,0xe98074)
    ball(cat,d*.035,.213,.067,.012,.006,.006,ink)
    ball(cat,d*.079,.115-d*.045,.014,.031,d>0?.052:.077,.036,cream,enamel)
  }
  ball(cat,0,.188,.07,.009,.007,.009,0xda4837)
  ring(cat,0,.146,0,.061,.012,0xc13524)
  ball(cat,0,.121,.072,.025,.024,.012,copper,metal)
  const ticket=unit(g)
  b(ticket,0,.772,-.311,.981,.482,.079,beam,wood,0,.023)
  label(ticket,0,.768,-.265,.923,.417,'入浴招待券','#fee0a0','#942b16',0,{border:true,size:98,light:true})
  b(ticket,0,1.196,-.292,.382,.056,.128,0xa93927,enamel,0,.014)
  label(ticket,0,1.248,-.23,.362,.126,'入 浴 券','#fff1c9','#32241a',0,{size:50})
  const seal=unit(g,.404,.625,-.257)
  cyl(seal,0,0,0,.081,.009,0xb7201b,enamel,.081,[half,0,0])
  label(seal,0,0,.006,.112,.097,'済','#b7201b','#fff7dd')
  bind(price,'入浴料金',visit.reception,2.61)
  bind(cat,'招き猫',visit.reception,2.61)
  bind(ticket,'番台 · 招待券',visit.reception,2.7)
  tick(({dt})=>seal.scale.setScalar(ease(seal.scale.x,visit.trip.pass?1:.001,dt)))
  const clock=unit(g,0,2.937,-.261)
  cyl(clock,0,0,0,.187,.063,copper,metal,.187,[half,0,0])
  cyl(clock,0,0,.041,.165,.03,cream,enamel,.165,[half,0,0])
  for(let j=0;j<12;j++){
    const t=PI*j/6
    b(clock,Math.sin(t)*.141,Math.cos(t)*.141,.062,.009,.023,.006,ink,metal,[0,0,-t])
  }
  rod(clock,[0,0,.066],[-.089,.016,.066],.009,ink)
  rod(clock,[0,0,.066],[.102,.059,.066],.006,ink)
  const hand=unit(clock,0,0,.074)
  b(hand,0,.056,0,.005,.158,.006,0xca3930,metal)
  tick(({time})=>hand.rotation.z=-Math.floor(time)*PI/30)
}
