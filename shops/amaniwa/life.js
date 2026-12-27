import {aquarium} from './pond.js'
import {evening} from './evening.js'
import {PI,wood,stucco,metal,silk,lit,slate,paper,water,leaf,oak,brass,ink,cedar,cream} from './atelier.js'
import * as T from 'three'

export function pendant(s,g,x,y,z,r){
  const {line,lathe,cyl,ring}=s
  line(g,[x,2.77,z],[x,y+.15,z],.009,ink)
  cyl(g,x,2.725,z,.079,.063,ink,metal)
  lathe(g,x,y,z,[[.04,.218],[r*.42,.172],[r*.83,.09],[r,.009],[r,-.018],[r*.97,-.022],[r*.76,.075],[.038,.199]],0x34343c,metal)
  cyl(g,x,y-.011,z,r*.934,.01,0xffde94,lit)
  ring(g,x,y-.02,z,r,.009,brass)
  cyl(g,x,y+.205,z,.052,.083,brass,metal)
}

export function sprig(s,g,x,y,z,size=1){
  const {lathe,line,rand,ball}=s
  lathe(g,x,y,z,[[0,0],[.068*size,0],[.09*size,.046*size],[.09*size,.115*size],[.036*size,.178*size],[.031*size,.246*size],[.023*size,.249*size],[.018*size,.188*size]],0x537477,0)
  for(let j=0;j<6;j++){
    const a=rand()*6.28,k=(.15+rand()*.18)*size
    const dx=Math.cos(a)*k,dz=Math.sin(a)*k,dy=(.37+rand()*.32)*size
    line(g,[x,y+.213*size,z],[x+dx,y+dy,z+dz],.003*size,0x746037,wood,.0013*size,5)
    for(let i=1;i<=5;i++){
      const t=.17*i
      ball(g,x+dx*t,y+.21*size+(dy-.21*size)*t,z+dz*t,.052*size,.012*size,.024*size,j%2?0x74924e:0x426b47,leaf,[.3,a+i,.46])
    }
    if(j%2===0)for(let i=0;i<5;i++)ball(g,x+dx+.019*size*Math.sin(i*1.26),y+dy,z+dz+.019*size*Math.cos(i*1.26),.016*size,.019*size,.016*size,0xffe1c0,silk)
  }
}

function chair(s,g,x,z,direction,tour){
  const {box:B,line,group}=s
  const seat=group(g,x,.14,z)
  seat.rotation.y=direction
  if(tour)s.action(seat,'在餐桌旁坐下',()=>tour.sit([x,1.287,z],[x,.9,-1.43]))
  for(let a of [-1,1])for(let b of [-1,1])
    line(seat,[a*.218,.002,b*.214],[a*.167,.45,b*.158],.021,cedar,wood,.03)
  B(seat,0,.436,0,.488,.062,.46,oak,wood,0,.027)
  B(seat,0,.484,.006,.454,.064,.413,0x6f8477,silk,0,.028)
  // Bent oak crest rail and fan of spindles follow the curve of the seat.
  for(let i=-3;i<=3;i++){
    const x=i*.071,z=.269-.006*i*i
    line(seat,[i*.059,.451,.192],[x,.884,z],Math.abs(i)===3?.021:.012,oak,wood,.015)
    B(seat,x,.871-.003*i*i,z,.078,.099,.041,oak,wood,[.14,.163*i,0],.005)
  }
  for(const a of [-1,1]){
    line(seat,[a*.19,.209,-.188],[a*.19,.209,.188],.014,cedar,wood)
    B(seat,0,.401,a*.148,.352,.039,.043,cedar)
    s.cyl(seat,a*.193,.854,.242,.009,.012,brass,metal,.009,[PI/2,0,0])
  }
  line(seat,[-.19,.209,0],[.19,.209,0],.014,cedar,wood)
}

function diningJoinery({ground:g,box:b,line,cyl,ring},x,z,shade){
  // Mat ends and stepped borders are laid below the chair feet.
  const indigo=0x405b65
  b(g,x,.144,z,2.593,.009,2.523,indigo,silk)
  for(const d of [-1,1]){
    for(const t of [1.092,1.148,1.207]){
      b(g,x,.15,z+d*t,2*t+.071,.002,.013,0xbca381,silk)
      b(g,x+d*(t+.035),.15,z,.013,.002,2*t,0xbca381,silk)
    }
    for(let i=-15;i<=15;i++){
      b(g,x+i*.071,.152,z+d*1.172,.032,.003,.032,0xe0c299,silk,PI/4)
      b(g,x+i*.081,.144,z+d*1.282,.045,.005,.046,0xbfa37a,silk)
    }
    b(g,x,.816,z+d*.487,1.868,.025,.022,0x693c28)
    b(g,x,.761,z+d*.369,1.476,.077,.022,0x885431)
    b(g,x,.75,z+d*.389,.196,.014,.022,brass,metal)
  }
  for(let i=0;i<25;i++)b(g,-4.737,.486,.92-i*.208,.039,.581,.204,i%3?0x85543a:0x764831)
  for(const y of [.191,.801])b(g,-4.702,y,-1.576,.097,.071,5.216,cedar)
  // Frames, pulls and inset centre panels of the kitchen cupboards.
  for(let i=-2;i<=2;i++){
    const xx=-2.726+i*.534
    for(const [y,zz] of [[.51,-4.444],[2.31,-4.749]]){
      for(const d of [-1,1]){
        b(g,xx+.229*d,y,zz,.055,.538,.024,cedar)
        b(g,xx,y+.244*d,zz,.404,.05,.024,cedar)
        b(g,xx+.095*d,y+.194,zz+.024,.017,.021,.053,brass,metal)
      }
      b(g,xx,y+.194,zz+.046,.206,.019,.019,brass,metal)
    }
  }
  // Woven shade on the existing pendant. The brass collar and dark gaps
  // keep the profile legible when the light is switched off.
  for(let i=0;i<28;i++){
    const a=i*PI/14,c=Math.cos(a),t=Math.sin(a)
    line(shade,[x+.168*c,2.23,z+.168*t],[x+.381*c,2.067,z+.381*t],.012,oak,wood,.023,5)
  }
  for(const [y,r] of [[2.043,.382],[2.152,.279],[2.232,.166]])ring(shade,x,y,z,r,.009,cedar,wood)
  cyl(shade,x,2.347,z,.035,.117,brass,metal)
}

function cup(s,g,x,y,z,c=0xa6bcb4){
  s.lathe(g,x,y,z,[[0,.002],[.025,.002],[.027,.009],[.034,.018],[.041,.076],[.038,.081],[.034,.08],[.031,.03],[0,.027]],c)
  s.cyl(g,x,y+.065,z,.034,.002,0x97662d,metal)
}

function dinner(s,g,x,z,a,index){
  const {group,cyl:C,box:B,lathe,ball,line,rand,ring,state,action,animate,say}=s
  const set=group(g,x,.904,z)
  set.rotation.y=a
  const meal=group(set)
  meal.userData.moving=true
  const key='meal'+index
  B(set,0,0,0,.636,.008,.42,0x353e44,silk,0,.003)
  for(let j of [-1,1])B(set,0,.004,j*.195,.614,.002,.003,brass)
  lathe(set,-.034,0,-.047,[[0,.009],[.087,.009],[.118,.021],[.13,.037],[.126,.039],[.092,.021],[0,.017]],0xd8ddd4)
  ring(set,-.034,.037,-.047,.127,.002,0x244967)
  for(let i=0;i<2;i++){
    let xx=-.205+i*.42
    lathe(set,xx,.006,.065,[[0,0],[.041,0],[.044,.012],[.069,.044],[.075,.079],[.071,.081],[.068,.054],[.032,.021],[0,.021]],i?0x852d20:cream)
    ball(meal,xx,.078,.065,.067,i?.008:.029,.067,i?0xae6734:0xfff4dc)
    for(let n=0;n<24;n++){
      const h=rand()*6.28,r=rand()*.056
      ball(meal,xx+r*Math.sin(h),i?.086:.106-r*r*4.8,.065+r*Math.cos(h),.004,.002,.006,i?0x658544:0xfffae9)
    }
  }
  // Glazed salmon, slices of sudachi and pickles.
  B(meal,-.05,.047,-.056,.158,.045,.071,0xc55e2e,stucco,-.25,.015)
  B(meal,-.056,.043,-.027,.148,.018,.009,0x503622,slate,-.25,.004)
  for(let i=-3;i<=3;i++)B(meal,-.05+i*.019,.069,-.056+i*.005,.0036,.003,.058,i%3?0xffb47d:0x7b3b1d,0,-.48)
  for(let j=0;j<4;j++)ball(meal,.063,.035+j*.004,-.05+j*.013,.024,.006,.02,j%2?0x798944:0xdab347,0,[.3,0,.1])
  C(meal,-.102,.057,.017,.025,.012,0xe4c355,0,.025,[.3,.3,.51])
  cup(s,set,.212,.005,-.129)
  for(let i=0;i<2;i++)line(set,[-.16,.021,.15+i*.014],[.15,.019,.15+i*.014],.002,0xc88a47,wood,.004)
  B(set,-.106,.012,.158,.025,.012,.048,cream,0,0,.005)
  action(set,'享用晚餐 · 重新摆饭',()=>{
    state[key]=!state[key]
    say(state[key]?'ごちそうさま。烤鲑鱼和味噌汤都吃完了。':'又盛好一份热饭。')
  })
  action(meal,'享用晚餐',()=>{state[key]=true;say('いただきます。柚子汁挤在烤鲑鱼上，刚刚好。')})
  const heat=Array.from({length:3},()=>{
    const w=group(meal)
    ball(w,0,0,0,.013,.052,.016,0xffead8,water,0,.074)
    return w
  })
  animate(({time})=>{
    meal.visible=!state[key]
    heat.forEach((w,i)=>{
      const t=(time*.55+i/3)%1
      w.position.set(.215+.024*Math.sin(time*2+i),.119+.14*t,.067+.026*Math.cos(time+i))
      w.scale.setScalar(Math.sin(t*PI))
    })
  })
}

function kitchen(s){
  const {ground:g,box:B,cyl:C,ring,line,lathe,group,block,ball,action,state,animate,approach,say,pick}=s
  B(g,-2.726,.469,-4.828,2.68,.658,.693,oak)
  block(-2.726,-4.87,2.65,.51,0,.89)
  // Four stone pieces form a real cutout around the stainless sink.
  for(const [a,b,near,far] of [[-4.086,-2.5,-5.197,-4.449],[-1.85,-1.366,-5.197,-4.449],
    [-2.5,-1.85,-5.197,-5.006],[-2.5,-1.85,-4.62,-4.449]]){
    B(g,(a+b)/2,1.014,(near+far)/2,b-a,.06,far-near,0xb6b1a7,slate)
  }
  B(g,-2.724,.893,-4.532,2.669,.194,.055,oak)
  for(let i=0;i<5;i++){
    let x=-3.794+.534*i
    for(const [y,h] of [[.51,.553],[.89,.185],[2.31,.558]]){
      B(g,x,y,-4.47-(y>2?.305:0),.524,h,.043,y>2?0x947058:0x845335)
      if(y===.89)B(g,x,y+h*.35,-4.435,.21,.019,.026,brass,metal)
    }
  }
  B(g,-2.73,2.331,-5,2.687,.613,.434,cedar)
  for(let j=0;j<8;j++)for(let i=0;i<12;i++)B(g,-3.95+i*.222,1.11+j*.121,-5.186,.218,.116,.026,pick([0x749590,0x91aba0,0x96aca4]),0)
  B(g,-2.68,2.013,-4.859,2.446,.016,.043,0xffe2ac,lit)
  const sink=group(g,-2.175,1.043,-4.813)
  B(sink,0,-.18,0,.654,.023,.39,0x778890,metal,0,.009)
  for(const a of [-1,1]){
    B(sink,.321*a,-.083,0,.014,.18,.384,0x9baaaa,metal)
    B(sink,0,-.083,.19*a,.641,.18,.014,0x9baaaa,metal)
    B(sink,.335*a,.005,0,.039,.012,.435,0xcdd3cf,metal,0,.006)
    B(sink,0,.005,.202*a,.65,.012,.032,0xcdd3cf,metal,0,.005)
  }
  C(sink,0,-.166,0,.058,.008,0x324044,metal)
  for(const r of [.024,.04,.055])ring(sink,0,-.16,0,r,.003,0xc2bfb0)
  for(let i=0;i<6;i++)B(g,-2.54-i*.021,1.045,-4.812,.008,.006,.34,0x989484,metal)
  B(g,-1.935,1.064,-5.102,.118,.034,.077,0xa1b55d,silk,0,.011)
  B(g,-1.935,1.081,-5.102,.119,.01,.078,0x4a6842,silk)
  C(g,-2.421,1.122,-5.097,.041,.154,0x557567,0,.032)
  C(g,-2.421,1.221,-5.097,.015,.056,brass,metal)
  B(g,-2.397,1.25,-5.097,.074,.012,.018,brass,metal)
  const tap=group(g,-2.175,1.052,-5.075)
  line(tap,[0,0,0],[0,.246,0],.022,0xb9c3c5)
  line(tap,[0,.246,0],[0,.246,.219],.019,0xcdc9be)
  line(tap,[0,.246,.215],[0,.188,.215],.023,0xcdc9be)
  B(tap,.05,.12,0,.118,.029,.028,brass,metal)
  const flow=group(g,-2.175,.884,-4.86)
  C(flow,0,.181,0,.011,.362,0xbbe9f2,water,.009,0,12,.69)
  for(let i=0;i<3;i++)ring(flow,0,.006+i*.001,0,.029+i*.026,.002,0x91b0b5,water)
  action(tap,'厨房水龙头',()=>{state.tap=!state.tap;say(state.tap?'打开厨房水龙头。':'水关好了。')})
  animate(({time})=>{flow.visible=!!state.tap;flow.scale.x=flow.scale.z=1+.12*Math.sin(time*33)})
  B(g,-3.52,1.054,-4.82,.83,.021,.527,ink,metal,0,.009)
  for(const x of [-3.7,-3.31]){
    ring(g,x,1.07,-4.82,.146,.009,0x606361)
    C(g,x,1.067,-4.82,.082,.009,0x36363a,metal)
  }
  const pot=group(g,-3.655,1.072,-4.82)
  lathe(pot,0,0,0,[[0,0],[.111,.003],[.143,.042],[.145,.145],[.136,.171],[.13,.164],[0,.158]],0xb13c24)
  C(pot,0,.177,0,.147,.026,0xcf4925,metal,.097)
  ball(pot,0,.211,0,.039,.028,.039,ink)
  for(let a of [-1,1])B(pot,a*.163,.114,0,.085,.029,.054,ink,metal,0,.013)
  const steam=group(pot)
  const vapor=Array.from({length:8},()=>{const v=group(steam,0,.32,0);ball(v,0,0,0,.03,.078,.032,0xffebd9,water,0,.12);return v})
  ring(steam,0,.004,0,.13,.008,0xff643c,lit)
  action(pot,'煨汤 · 关火',()=>{state.boil=!state.boil;say(state.boil?'小火温着一锅味噌汤。':'关火，让汤静一会儿。')})
  animate(({time})=>{
    steam.visible=!!state.boil
    vapor.forEach((v,i)=>{const f=(time*.48+i/8)%1;v.position.set(.073*Math.sin(time+i),.22+f*.48,.06*Math.cos(i));v.scale.setScalar(Math.sin(f*3.14))})
  })
  B(g,-2.9,1.064,-4.77,.41,.039,.3,0xc68f5b,wood,.13,.016)
  for(let i=0;i<4;i++)ball(g,-3+i*.06,1.113,-4.8+.042*(i%2),.04,.034,.039,i%2?0xb7452f:0x759640)
  const fridge=group(g,-4.39,.14,-4.75)
  B(fridge,0,.324,0,.666,.646,.727,0xabb4af,metal,0,.031)
  B(fridge,0,1.23,-.323,.665,1.29,.079,0xbfc8bb,metal,0,.016)
  for(const a of [-1,1]){
    B(fridge,.312*a,1.277,0,.046,1.287,.727,0xc4c7bf,metal,0,.018)
    B(fridge,0,1.281+.615*a,0,.623,.052,.726,0xb7c5bd,metal,0,.012)
  }
  B(fridge,0,.321,.388,.661,.606,.084,0xc5cbc5,metal,0,.018)
  block(-4.39,-4.79,.661,.71,0,1.923)
  const door=group(fridge,-.334,.656,.398)
  door.userData.moving=true
  B(door,.331,.634,0,.663,1.261,.099,0xc9ceca,metal,0,.023)
  B(door,.591,.544,.077,.028,.726,.061,ink,metal)
  B(door,.253,.858,.056,.221,.281,.004,cream,silk,.0)
  for(let i=0;i<5;i++)B(door,.252,.91-i*.031,.059,.165,.005,.002,0x746353)
  ball(door,.236,.988,.064,.023,.023,.012,0xcc533a)
  B(fridge,0,1.282,-.274,.58,1.176,.015,0xcdf4ff,paper)
  for(let i=0;i<4;i++){
    const y=.715+i*.283
    B(fridge,0,y,.01,.59,.017,.543,0xbecbc7,0)
    B(fridge,0,y,.277,.587,.022,.022,cream)
    if(i===0){
      B(fridge,0,y+.077,.261,.552,.143,.016,0xb0d5db,water,0,0,.49)
      for(let j=0;j<12;j++)ball(fridge,(j%4-1.5)*.125,y+.075,.167-.157*Math.floor(j/4),.062,.058,.058,pick([0xef8e1a,0x78b149,0xcd5135]))
    }else if(i===1){
      for(let j=-1;j<2;j++){
        B(fridge,j*.177,y+.05,.136,.157,.08,.235,j?0xae6547:0xb7cdaa,0,0,.012)
        B(fridge,j*.177,y+.094,.136,.16,.016,.239,cream,0,0,.007)
      }
    }else for(let j=-2;j<=2;j++){
      const x=j*.107,base=i===2?0xbebc99:j<0?0xfbedd7:0x6c8350
      C(fridge,x,y+.095,.157,.042,.17,base,0,.042)
      C(fridge,x,y+.198,.157,.042,.036,base,0,.018)
      C(fridge,x,y+.229,.157,.019,.027,j<0?0xb5553a:0x395565,metal)
      C(fridge,x,y+.099,.157,.043,.065,j<0?0x55798d:cream,silk)
    }
  }
  for(const y of [.236,.747]){
    B(door,.331,y,-.09,.523,.019,.087,cream)
    B(door,.331,y+.044,-.129,.522,.071,.012,0x95b2b5,water,0,0,.6)
    for(let i=0;i<4;i++)C(door,.167+i*.11,y+.083,-.086,.032,.146,i%2?0xe9c343:0xc85836,0,.022)
  }
  action(door,'开关冰箱',()=>{state.cold=!state.cold;say(state.cold?'冰箱里还有麦茶和牛奶。':'关好冰箱。')})
  animate(({player,dt})=>{if(!player||player.y>2.81||player.z> -2.5)state.cold=false;door.rotation.y=approach(door.rotation.y,state.cold?-1.39:0,dt)})
}

export function tank(s){
  const {ground:g,group,box:B,line,cyl:C,ball,action,say,animate,state,rand,pick,uniforms,block}=s
  const h=group(g,.432,0,-2.35)
  h.rotation.y=-PI/2
  B(h,0,.523,0,1.61,.76,.53,cedar)
  block(.431,-2.35,.543,1.616,0,1.686)
  for(let i=-1;i<=1;i++){
    B(h,i*.52,.526,.27,.512,.684,.029,0x915c3e)
    B(h,i*.52+.181,.696,.301,.058,.019,.028,brass,metal)
  }
  B(h,0,.925,0,1.653,.071,.623,ink,metal)
  B(h,0,1.346,-.257,1.581,.802,.032,0x0d4545)
  B(h,0,1.023,0,1.564,.113,.49,0x77604a,slate)
  B(h,0,1.788,0,1.62,.079,.568,ink,metal)
  B(h,0,1.741,0,1.49,.021,.38,0x8ffff5,lit)
  const glass=group(h)
  B(glass,0,1.353,.266,1.57,.793,.009,0x469ea9,water,0,0,.067)
  B(h,0,1.698,0,1.568,.006,.506,0x70e8dc,water,0,0,.41)
  for(const x of [-.79,.79]){
    B(h,x,1.36,0,.009,.8,.535,0x6fefe4,water,0,0,.093)
    B(h,x,1.35,.26,.018,.8,.021,0x70b4ab,metal)
  }
  for(let i=0;i<96;i++){
    const x=rand()*1.49-.745,z=rand()*.398-.21
    ball(h,x,1.083,z,.02+rand()*.039,.018+rand()*.035,.031,pick([0x888d77,0xb9aa89,0x666068]),slate)
  }
  for(let i=0;i<7;i++)ball(h,.43-i*.159,1.115,-.11,.115,.067+rand()*.11,.099,0x4c5a55,slate,[.2,i,.6])
  const fish=aquarium(s,h)
  const bubbles=Array.from({length:14},()=>{const g=group(h,0,1.25,0);ball(g,0,0,0,.006,.007,.006,0xabfffc,water,0,.69);return g})
  const flakes=group(h,0,1.59,0)
  for(let i=0;i<15;i++)ball(flakes,rand()*.35-.17,rand()*.07,rand()*.12,.004,.003,.004,0xffba4e)
  let feed=0
  action(h,'观察金鱼 · 投喂',feedFish)
  function feedFish(){
    if(feed>0)return say('先让它们把这几粒吃完吧。')
    feed=7
    say('撒下一撮鱼食，金鱼正游向水面。')
  }
  action(glass,'投喂金鱼',feedFish)
  animate(({time:t,dt})=>{
    feed=Math.max(0,feed-dt)
    const m=Math.min(1,feed*.57,(7-feed)*.72)
    flakes.position.y=1.39+feed*.036
    flakes.visible=feed>1.6
    fish.forEach(({f,tail},i)=>{
      const a=t*(.39+i*.031)+i*1.97,w=.59-m*.419
      f.position.set(w*Math.sin(a),1.372+(.136-m*.068)*Math.sin(a*1.86+i)+m*.16,.098+.085*Math.cos(a))
      f.rotation.set(0,Math.atan2(.094*Math.sin(a),w*Math.cos(a)),.14*Math.cos(t+i))
      tail.rotation.y=.46*Math.sin(t*(7+m*3)+i)
    })
    bubbles.forEach((b,i)=>b.position.set(-.661+.023*Math.sin(t*4+i),1.09+((t*.223+i*.044)%.594),.103+.027*Math.cos(i)))
  })
}

export function downstairs(s,tour){
  const {ground:g,group,box:B,cyl:C,block,ball,action,say,state,animate,uniforms}=s
  kitchen(s)
  tank(s)
  evening(s)
  const x=-2.55,z=-1.43
  const table=group(g)
  action(table,'摆好两份晚餐',()=>{state.meal0=state.meal1=false;say('两份鲑鱼定食摆好了。点餐盘就能享用。')})
  B(table,x,.856,z,1.926,.084,1.012,0xb67c4c,wood,0,.028)
  for(const a of [-1,1])for(const b of [-1,1]){
    B(g,x+a*.797,.484,z+b*.368,.082,.69,.083,cedar,wood,0,.009)
    chair(s,g,x+.5*a,z+.77*b,b===1?0:PI,tour)
  }
  B(g,x,.742,z,1.7,.133,.73,cedar)
  block(x,z,1.86,.92,0,.758)
  for(const b of [-1,1])for(let a of [-1,1])block(x+.5*a,z+.767*b,.4,.41,0,.47)
  for(let i=0;i<2;i++)dinner(s,g,x+(i?.462:-.46),z+(i?-.244:.244),i?PI:0,i)
  sprig(s,g,x,.901,z,.87)
  const shade=group(g)
  pendant(s,shade,x,2.055,z,.371)
  diningJoinery(s,x,z,shade)
  action(shade,'餐桌吊灯',toggleLamp)
  const mandarins=[[-2.066,-1.332],[-1.934,-1.323],[-2.003,-1.218]]
  mandarins.forEach(([mx,mz],i)=>{
    ball(g,mx,.981,mz,.064,.056,.062,[0xe87f0f,0xe3780c,0xe88915][i],stucco)
    ball(g,mx,1.036,mz,.01,.003,.008,0x625025,leaf)
    ball(g,mx+.009,1.04,mz,.016,.002,.005,0x58662b,leaf,[.28,i*.6,.19])
  })
  C(g,-1.987,.919,-1.29,.133,.036,0xcda86c,wood,.174)
  // Window bench with feather cushions and a woven indigo rug.
  B(g,3.27,.157,-.91,2.133,.023,2.719,0x556b72,silk,0,.011)
  for(let i=0;i<13;i++)B(g,3.27,.171,-2.204+i*.216,2.12,.003,.008,0xb6ae93,silk)
  B(g,4.184,.353,-.973,.882,.347,2.36,oak,wood,0,.054)
  B(g,4.518,.73,-.973,.232,.798,2.356,0x9e9782,silk,0,.094)
  const cushions=group(g)
  if(tour)action(cushions,'坐在沙发上',()=>tour.sit([4.061,1.351,-1.086],[2.16,1.237,-1.363]))
  for(let a of [-1,0,1]){
    B(cushions,4.088,.563,-.973+a*.71,.728,.212,.693,0xc8bfaa,silk,0,.088)
    B(cushions,4.321,.868,-.973+a*.71,.244,.631,.693,0xbeb290,silk,[0,0,.144],.103)
  }
  for(const a of [-1,1]){
    B(g,4.185,.608,-.973+a*1.121,.841,.288,.122,cedar,wood,0,.039)
    B(g,4.067,.87,-.973+a*.723,.187,.402,.424,a>0?0x34515a:0xab552d,silk,[.37,a*.29,.35],.081)
  }
  block(4.22,-.973,.851,2.316,0,1.01)
  C(g,3.071,.497,-.948,.438,.049,oak,wood,.441)
  for(let i=0;i<3;i++)B(g,3.071+.269*Math.cos(i*2.094),.329,-.948+.269*Math.sin(i*2.094),.062,.321,.062,cedar)
  block(3.071,-.948,.649,.649,0,.38)
  // A travel album opens toward the vacant side of the table.
  const diary=group(g,3.021,.534,-.93)
  diary.rotation.y=1.38
  const lid=group(diary,0,.022,0)
  lid.userData.moving=true
  B(diary,.101,0,0,.202,.019,.276,cream,silk,0,.004)
  B(diary,.101,-.009,0,.209,.006,.281,0x723427)
  B(lid,.101,-.008,0,.206,.018,.279,0x913928,silk,0,.004)
  B(lid,.101,-.019,0,.192,.006,.263,cream)
  for(let a of [-1,1])B(lid,.101,.003,a*.117,.179,.002,.003,brass,metal)
  C(lid,.101,.004,-.018,.044,.002,brass,metal)
  C(lid,.112,.006,-.026,.039,.002,0x973b26)
  B(lid,.101,.004,.069,.083,.002,.005,brass)
  B(lid,.1,-.024,-.019,.153,.002,.171,0x4b686c)
  C(lid,.128,-.027,-.048,.029,.002,0xffb157)
  for(let j=0;j<5;j++)B(lid,.045+j*.029,-.028,.026,.027,.003,.03+.04*s.rand(),0x2f3943)
  for(let i=0;i<9;i++)B(diary,.098,.011,-.082+i*.019,.078+s.rand()*.072,.001,.002,ink)
  function read(){
    state.journal=!state.journal
    say(state.journal?'「镰仓，初秋。赶上了最后一班海边的电车。下次和你一起去。」':'合上旅行手账。')
  }
  action(lid,'翻开旅行手账',read)
  action(diary,'合上旅行手账',read)
  animate(({dt})=>{lid.rotation.z=s.approach(lid.rotation.z,state.journal?3.046:0,dt)})
  cup(s,g,3.272,.522,-1.121)
  pendant(s,g,3.42,2.38,-.98,.262)
  const sw=group(g)
  B(sw,-1.162,1.398,.986,.142,.196,.065,cream,0,0,.012)
  B(sw,-1.162,1.423,.948,.08,.081,.018,brass,metal)
  function toggleLamp(){state.dim=!state.dim;say(state.dim?'调暗餐厅的灯。':'餐桌灯亮了。')}
  action(sw,'餐厅吊灯',toggleLamp)
  animate(()=>{uniforms.power.value[0]=state.dim?.12:2})
}
