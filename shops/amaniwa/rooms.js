import {linen,study,wardrobe} from './study.js'
import * as T from 'three'
import {PI,H,wood,stucco,metal,silk,lit,rush,slate,water,leaf,paper,oak,brass,cream,ink,cedar} from './atelier.js'
import {pendant,sprig} from './life.js'
import {shoji} from './house.js'

// Original miniature landscapes cut from layers of ridgeline silhouettes.
function print(s,parent,x,y,z,w,h,yaw=0,red=false){
  const {group,box,part,cyl,line,rand}=s
  const g=group(parent,x,y,z)
  g.rotation.y=yaw
  box(g,0,0,0,w,.999*h,.056,0x3b2a25)
  box(g,0,0,.032,w-.048,h-.048,.01,0xefe2c0,silk)
  box(g,0,0,.039,w*.802,h*.76,.008,red?0xe6aa81:0xb8cdcb,stucco)
  cyl(g,w*.159,h*.173,.045,h*.102,.005,red?0xffe0a4:0xbc4a32,0,h*.102,[PI/2,0,0],40)
  for(let j=0;j<5;j++){
    const sh=new T.Shape()
    sh.moveTo(-w*.4,-h*.38)
    let v=0
    for(let i=0;i<=65;i++){
      v=.86*v+.047*(rand()-.5)
      sh.lineTo(w*(i/65-.5)*.8,h*(.06-j*.077+.062*Math.sin(i*.137+j*3)+v))
    }
    sh.lineTo(w*.4,-h*.38)
    part(g,new T.ShapeGeometry(sh),0,0,.05+j*.002,1,1,1,[0x9aaca8,0x69848a,0x4b646c,0x344953,0x1c3134][j],0)
  }
  for(let j=0;j<4;j++){
    const a=w*(rand()*.24-.28),b=h*(rand()*.1+.206)
    for(let i of [-1,1])line(g,[a,b,.051],[a+i*.024*w,b+.018*h,.051],.002,ink,0,.0008)
  }
}

function books(s,g,x,y,z,count){
  const {box:B,rand,pick}=s
  let d=0
  for(let i=0;i<count;i++){
    const a=.018+rand()*.038,h=.176+rand()*.101
    B(g,x+d+a/2,y+h/2,z,a,h,.175,pick([0x285051,0x913e26,0xd6c398,0x485469,0xb08048,0xe3dbca,0x616646]),0)
    for(let l of [.031,h-.032])B(g,x+d+a/2,y+l,z+.088,a*.84,.004,.003,brass,metal)
    d+=a+.002
  }
}

function lamp(s,parent,x,y,z,index){
  const {group,box:B,cyl:C,action,animate,state,say,uniforms}=s
  const g=group(parent,x,y,z)
  C(g,0,.021,0,.125,.042,0x604333,wood)
  C(g,0,.176,0,.017,.313,brass,metal)
  const shade=group(g)
  C(shade,0,.345,0,.179,.25,0xffce84,paper,.123)
  C(g,0,.344,0,.175,.247,0x926d4e,silk,.119)
  for(let i=0;i<=12;i++)s.ring(g,0,.221+i*.02,0,.179-i*.00449,.0026,0x926a43)
  const key='lamp'+index
  action(g,'床头灯',switchLight)
  action(shade,'床头灯',switchLight)
  function switchLight(){state[key]=!state[key];say(state[key]?'关掉床头灯。':'床头灯亮了。')}
  animate(()=>{
    shade.visible=!state[key]
    uniforms.power.value[index]=state[key]?.01:1.43
  })
}

function bedroom(s,tour){
  const {upper:g,box:B,group,block,action,animate,approach,say,state,rand,uniforms}=s
  const x=-2.55,z=-1.43
  B(g,x,.278,z,2.007,.254,2.264,cedar,wood,0,.034)
  B(g,x,.403,z,2.078,.073,2.31,oak,wood,0,.022)
  B(g,x,.819,-2.633,3.17,1.363,.132,0x654132,wood,0,.026)
  for(let i=0;i<33;i++)B(g,x-1.487+i*.093,.95,-2.557,.086,1.072,.043,oak)
  B(g,x,1.509,-2.629,3.24,.053,.186,cedar)
  // A short translucent screen borrows daylight from the study. The two
  // upholstered panels sit proud of its slatted base, behind the pillows.
  for(const a of [-1,1]){
    const at=x+.512*a
    shoji(s,g,at,1.531,-2.633,1.019,.526)
    B(g,at,1.141,-2.495,1.008,.612,.108,0x607470,silk,0,.053)
    for(const j of [-1,0,1])for(const k of [-1,1])
      s.ball(g,at+j*.298,1.146+k*.124,-2.441,.017,.017,.009,0x384a45,silk)
    B(g,x+a*1.021,1.472,-2.549,.054,1.208,.086,cedar)
    B(g,x+a*1.021,2.018,-2.555,.065,.043,.105,brass,metal)
    for(const y of [1.554,2.041])B(g,at,y,-2.584,1.028,.042,.082,cedar)
    B(g,at,1.773,-2.586,.049,.406,.066,cedar)
  }
  B(g,x,2.089,-2.619,2.191,.066,.162,cedar)
  B(g,x,1.785,-2.584,.052,.548,.068,cedar)
  B(g,x,.541,z,1.925,.232,2.126,0xe9e1cd,silk,0,.106)
  for(const a of [-1,1]){
    B(g,x+a*.466,.878,-2.202,.873,.246,.512,0xffecd5,silk,[-.69,.066*a,.034*a],.122)
    const bolster=group(g,x+a*.475,.918,-1.971)
    bolster.rotation.set(-.24,a*.086,.039*a)
    const tone=a>0?0xb36840:0x355c67
    B(bolster,0,0,0,.613,.32,.213,tone,silk,0,.1)
    for(const d of [-1,1]){
      for(const offset of [.154,.19,.201]){
        const at=d*offset
        B(bolster,at,0,.107,.008,.12,.003,0xe9c891,silk)
        for(const k of [-1,1])for(let j=0;j<6;j++){
          const a=(j+.5)*PI/12
          B(bolster,at,k*(.06+.101*Math.sin(a)),.007+.101*Math.cos(a),.008,.027,.003,0xe9c891,silk,[-k*a,0,0])
        }
      }
      s.ball(bolster,d*.079,0,.106,.014,.014,.009,0xc29761,silk)
    }
    const nx=x+1.297*a
    B(g,nx,.431,-2.185,.472,.57,.531,cedar,wood,0,.02)
    B(g,nx,.593,-1.91,.449,.151,.032,oak)
    B(g,nx,.593,-1.877,.066,.019,.045,brass,metal)
    B(g,nx,.356,-1.914,.409,.228,.017,0x392621)
    B(g,nx,.351,-1.898,.371,.189,.024,0xaf8959,rush)
    for(let j=-3;j<=3;j++)B(g,nx,.351+j*.026,-1.884,.362,.007,.007,0x865732,rush)
    B(g,nx,.402,-1.879,.127,.035,.011,0x502f22,wood,0,.005)
    B(g,nx,.721,-2.185,.511,.034,.556,oak,wood,0,.012)
    lamp(s,g,nx,.72,-2.155,a<0?4:5)
  }
  const bed=group(g,x,.692,-1.099)
  // A soft overhang, stitched rows, and an indigo woven runner at the foot.
  const quilt=new T.PlaneGeometry(2.13,1.765,74,56)
  quilt.rotateX(-PI/2)
  const pos=quilt.attributes.position
  for(let i=0;i<pos.count;i++){
    let a=pos.getX(i),b=pos.getZ(i)
    const drop=Math.max(0,Math.abs(a)-.897,b-.665)
    const seams=Math.pow(Math.abs(Math.sin(a*7.36)*Math.cos(b*7.21)),.39)
    const wrinkle=Math.sin(b*17+a*6)*.011+Math.sin(31*a+5*b)*.009+Math.cos(11*a-10*b)*.007
    pos.setXYZ(i,a,.064-7.6*drop*drop+.041*seams+wrinkle,b)
  }
  quilt.computeVertexNormals()
  s.part(bed,quilt,0,0,0,1,1,1,0xe2d4b7,silk)
  B(bed,0,.132,-.725,1.963,.126,.273,0xf6e7c9,silk,[.047,0,0],.06)
  linen(s,bed)
  B(g,x,.151,-.997,2.807,.019,2.53,0x956a50,silk)
  for(const i of [-1,1]){
    B(g,x+i*1.279,.163,-.997,.065,.005,2.516,0xb6895b,silk)
    B(g,x+i*1.34,.163,-.997,.019,.005,2.516,0xc5b99d,silk)
  }
  block(x,z,2.063,2.225,1,.683)
  block(x,-2.412,3.125,.467,1)
  s.cuboid?.(x,H+.819,-2.633,3.17,1.363,.132)
  action(bed,'躺下休息 · 起身',()=>{
    const resting=tour?tour.rest():!state.resting
    if(resting===null)return
    state.resting=resting
    state.lamp4=state.lamp5=state.resting
    say(state.resting?(tour?'晚安。按移动键起身。':'晚安。床头灯已关，再点床起身。'):'拉好被子，起床啦。')
  })
  animate(({inside,resting})=>{
    if(state.resting&&(!inside||resting===false)){
      state.resting=state.lamp4=state.lamp5=false
    }
  })
  print(s,g,-4.69,1.647,-1.73,1.52,.87,PI/2,true)
  // Study behind the headboard, facing the back window.
  B(g,-2.934,.891,-4.766,2.636,.082,.766,oak,wood,0,.021)
  for(let a of [-1,1])B(g,-2.934+a*1.212,.53,-4.77,.063,.73,.726,cedar)
  block(-2.934,-4.803,2.611,.682,1,.79)
  books(s,g,-4.08,.935,-4.927,12)
  sprig(s,g,-1.839,.933,-4.772,1.07)
  B(g,-2.868,.948,-4.711,.617,.026,.38,ink,metal,0,.011)
  const computer=group(g,-2.868,.964,-4.884)
  computer.userData.moving=true
  B(computer,0,.18,0,.616,.365,.024,ink,metal,0,.011)
  B(computer,0,.18,.015,.591,.34,.008,0x3f7880,paper)
  for(let i=0;i<15;i++)B(computer,-.18+rand()*.11,.309-i*.018,.022,.077+rand()*.168,.007,.003,i%3?0xbfe7c8:0xffaf6a,lit)
  for(let i=0;i<11;i++)for(let j=0;j<4;j++)B(g,-3.115+i*.049,.964,-4.833+j*.043,.045,.006,.038,0x42444c,0)
  action(computer,'开合笔记本',()=>{state.closed=!state.closed;say(state.closed?'电脑已合上。':'写到一半的日记还在。')})
  animate(({dt})=>{computer.rotation.x=approach(computer.rotation.x,state.closed?1.554:-.123,dt)})
  block(-2.823,-3.949,.353,.353,1,.503)
  study(s,tour,books)
  wardrobe(s)
  pendant(s,g,-2.84,2.285,-4.13,.235)
}

function teaRoom(s,tour){
  const {box:B,upper:g,ball,group,ring,cyl:C,line,block,action,animate,state,say,approach}=s
  // Six full mats with staggered short seams, two lengths per width.
  for(const [i,j,across] of [[0,0,true],[2,0,false],[0,1,false],[1,1,false],[2,2,false],[0,3,true]]){
    const mat=group(g,2.08+(i+(across?1:.5))*.88,0,-2.629+(j+(across?.5:1))*.88)
    if(!across)mat.rotation.y=PI/2
    B(mat,0,.169,0,1.754,.056,.877,(i+j)%2?0xcaba88:0xc5b47e,rush)
    for(let a of [-1,1]){
      B(mat,0,.198,.417*a,1.753,.004,.042,0x31433f,silk)
      B(mat,0,.201,.41*a,1.751,.003,.002,0xba9d6a,silk)
    }
  }
  const t=group(g,3.179,.2,-.942)
  C(t,0,.33,0,.531,.068,0x7b4934,wood,.527)
  for(let i=0;i<4;i++)B(t,.325*Math.cos(i*1.57),.148,.325*Math.sin(i*1.57),.065,.296,.065,cedar)
  block(3.179,-.942,.768,.768,1,.42)
  const tea=group(t,.04,0,.319)
  for(let i of [-1,1]){
    const cushion=group(g,3.166,.267,-.942+i*.845)
    cushion.rotation.y=.09*i
    if(tour)action(cushion,'坐下喝茶',()=>tour.sit([3.166,H+1.018,-.942+i*.845],[3.18,H+.533,-.942]))
    B(cushion,0,0,0,.639,.139,.61,i>0?0x566b62:0xab673f,silk,0,.065)
    for(let x of [-1,1])for(let z of [-1,1]){
      line(cushion,[x*.278,0,z*.268],[x*.345,-.066,z*.332],.009,0xdac49c,silk,.015)
      ball(cushion,x*.143,.069,z*.133,.01,.005,.01,0xc19a72,silk)
    }
    const cup=group(t,.04,.377,.319*i)
    C(cup,0,-.007,0,.084,.01,cedar,wood,.087)
    s.lathe(cup,0,0,0,[[0,.001],[.032,.001],[.033,.009],[.049,.018],[.06,.088],[.054,.089],[.043,.023],[0,.02]],cream)
    ring(cup,0,.074,0,.058,.0026,0x1c4756)
    ring(cup,0,.082,0,.06,.0019,0x1c4756)
    if(i<0)C(cup,0,.07,0,.051,.002,0x94591b)
    else action(cup,'喝茶',()=>{
      if(state.tea)return
      if(!state.teaReady)return say('点铁壶，先斟一杯焙茶。')
      state.teaReady=false
      say('慢慢喝完，杯底还留着一点烘焙香。')
    })
  }
  C(tea,0,0,0,.051,.003,0x9a561a)
  // Nerikiri on a lacquered plate with kuromoji picks.
  C(t,.233,.374,-.112,.122,.018,0x472020,wood,.137)
  ring(t,.233,.387,-.112,.124,.0026,brass)
  const sweets=group(t,.233,.39,-.112)
  for(let a of [-1,1]){
    for(let i=0;i<5;i++)ball(sweets,.056*a+.021*Math.cos(i*1.257),.026,.021*Math.sin(i*1.257),.021,.029,.021,a>0?0x82914c:0xf0afa3)
    ball(sweets,.056*a,.051,0,.012,.008,.012,0xe9c55c)
    line(t,[.155,.371,-.285+a*.012],[.31,.374,-.285+a*.012],.004,cedar,wood,.002)
  }
  action(sweets,'品尝和果子',()=>{state.snack=15;say('抹茶和樱花两种口味，正好配焙茶。')})
  const pot=group(t,-.127,.372,-.045)
  pot.userData.moving=true
  ball(pot,0,.089,0,.129,.097,.122,0x212b31,metal)
  for(let n=0;n<4;n++)ring(pot,0,.089+n*.014,0,.13*Math.sqrt(1-(n*.014/.097)**2),.0018,0x665856)
  C(pot,0,.17,0,.087,.026,ink,metal,.04)
  ball(pot,0,.194,0,.026,.02,.026,brass,metal)
  line(pot,[-.08,.08,0],[-.196,.174,0],.043,ink,metal,.021)
  ring(pot,0,.189,0,.098,.009,0x3c342e,metal,[0,0,0])
  const stream=group(t,.04,.449,.319)
  C(stream,0,.5,0,.0045,1,0xb4752d,water,.007,0,9,.87)
  const vapor=Array.from({length:4},()=>{
    const mist=group(t,.04,.46,.319)
    ball(mist,0,0,0,.014,.046,.012,0xffecd7,water,0,.097)
    return mist
  })
  action(pot,'斟茶',()=>{
    if(state.tea)return
    if(state.teaReady)return say('茶杯满了，点杯子慢慢喝。')
    state.tea=2.9
    say('热焙茶倒进了手边的杯子。')
  })
  animate(({time,dt})=>{
    state.snack=Math.max(0,(state.snack||0)-dt)
    sweets.visible=!state.snack
    const previous=state.tea||0
    state.tea=Math.max(0,previous-dt)
    const elapsed=2.9-state.tea
    const ease=n=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,n)))
    const k=ease(Math.min(elapsed,state.tea)/.85)
    const tilt=.94*ease((Math.min(elapsed,state.tea)-.3)/.71)
    pot.position.y=.372+.219*k
    pot.rotation.z=tilt
    pot.position.z=-.045+.364*k
    pot.position.x=-.127+(.167+.196*Math.cos(tilt)+.174*Math.sin(tilt))*k
    stream.visible=elapsed>=1&&state.tea>1
    stream.scale.y=Math.max(.001,pot.position.y-.449-.196*Math.sin(tilt)+.174*Math.cos(tilt))
    if(previous>1&&state.tea<=1)state.teaReady=true
    tea.visible=!!state.teaReady||stream.visible
    tea.position.y=state.teaReady?.448:.402+.046*ease((elapsed-1)/.88)
    vapor.forEach((m,i)=>{
      const f=(time*.67+i*.25)%1
      m.visible=!!state.teaReady
      m.position.set(.04+.019*Math.sin(time*3+i),.473+f*.19,.319+.014*Math.cos(i))
      m.scale.setScalar(Math.sin(f*PI))
    })
  })
  B(g,4.432,.311,-.96,.552,.333,2.921,cedar)
  B(g,4.432,.509,-.96,.602,.063,2.965,oak)
  block(4.434,-.96,.553,2.922,1,.401)
  print(s,g,4.702,1.543,-.938,.857,1.648,-PI/2)
  sprig(s,g,4.337,.541,-1.812,1.527)
  const shade=group(g,3.23,2.204,-1.24)
  line(shade,[0,.23,0],[0,.56,0],.008,ink)
  ball(shade,0,0,0,.347,.285,.347,0xffdb93,paper)
  for(let i=-9;i<=9;i++)ring(shade,0,i*.028,0,.349*Math.sqrt(1-(i*.028/.286)**2),.0029,0xb98953)
  // Linen cupboard and library behind the tatami room.
  B(g,3.409,1.43,-5.031,2.613,2.57,.311,0x51332a)
  for(let j=0;j<6;j++){
    B(g,3.41,.279+j*.394,-4.886,2.615,.046,.409,oak)
    for(let i=0;i<3;i++){
      if((j+i)%3!==0)books(s,g,2.28+i*.819,.305+j*.394,-4.784,12)
      else B(g,2.555+i*.819,.435+j*.394,-4.8,.532,.259,.24,0xc0ab88,silk,0,.013)
    }
  }
  for(let i=0;i<4;i++)B(g,2.165+i*.831,1.433,-4.887,.055,2.58,.418,oak)
  block(3.415,-4.985,2.57,.524,1,2.466)
  const door=group(g)
  door.userData.moving=true
  shoji(s,door,3.051,.15,-2.586,1.034,2.007)
  action(door,'推拉障子',()=>{state.shoji=!state.shoji;say(state.shoji?'打开书房。':'合上障子。')})
  animate(({player,dt})=>{
    const near=player&&player.y>H&&Math.abs(player.z+2.71)<.72&&Math.abs(player.x-3.05)<.64
    door.position.x=approach(door.position.x,state.shoji||near?1.043:0,dt)
  })
}

function bath(s,tour){
  const {box:B,ground:g,cyl:C,group,ring,line,ball,block,state,action,say,animate,approach}=s
  B(g,3.42,.164,-3.965,2.681,.042,2.385,0x595a5b,slate)
  for(let i=0;i<8;i++)for(let j=0;j<7;j++)B(g,2.235+.333*i,.189,-5.002+.337*j,.329,.012,.333,0x918e82,slate)
  state.privacy??=true
  // Glazed tile splashback, towel rack and removable wash bucket.
  for(let j=0;j<13;j++)for(let i=0;i<8;i++){
    B(g,3.506+i*.156,.865+.13*j,-5.183,.153,.127,.024,s.pick([0x94afb0,0x97aaa7,0x899b9a]),0)
  }
  for(const y of [1.298,1.676]){
    B(g,3.75,y,-5.086,.487,.033,.164,cedar)
    for(let j=0;j<3;j++){
      const x=3.605+.128*j
      C(g,x,y+.105,-5.057,.043,.175,[0x607e70,cream,0xae7048][j],0,.038)
      C(g,x,y+.106,-5.057,.042,.058,j===1?0x6e7366:cream,silk)
      C(g,x,y+.216,-5.057,.012,.047,brass,metal)
      B(g,x+.012,y+.244,-5.057,.055,.011,.017,brass,metal)
    }
  }
  B(g,2.672,1.451,-5.06,1.07,.057,.259,oak)
  for(let i=0;i<3;i++){
    B(g,2.496,1.538+i*.108,-5.051,.512,.109,.211,i===1?0x607373:cream,silk,0,.045)
    B(g,2.664,1.547+i*.108,-4.941,.029,.067,.007,0xad8b63,silk)
  }
  sprig(s,g,3.021,1.48,-5.071,.676)
  C(g,2.193,.904,-4.346,.069,.127,cream,0,.069,[0,0,PI/2])
  B(g,2.232,.827,-4.273,.1,.151,.009,cream,silk)
  line(g,[2.063,.91,-4.346],[2.287,.91,-4.346],.012,brass)
  for(const z of [-3.824,-5.121])B(g,3.348,1.256,z,.048,2.139,.043,brass,metal)
  B(g,3.348,2.324,-4.477,.051,.042,1.346,brass,metal)
  B(g,3.258,.204,-3.331,.924,.019,.52,0xb0b5a2,silk,0,.009)
  for(const i of [-1,1])for(let j=0;j<2;j++)B(g,3.258+i*(.352+j*.038),.215,-3.331,.014,.004,.505,0x607e70,silk)
  // Deep timber tub with a lowered water plane, shower rail and controls.
  const tub=group(g,4.08,.196,-4.59)
  B(tub,0,.052,0,1.272,.098,1.113,cedar)
  for(let i of [-1,1]){
    B(tub,.607*i,.306,0,.082,.607,1.118,oak,wood,0,.024)
    B(tub,0,.306,.517*i,1.163,.607,.084,oak,wood,0,.021)
  }
  for(let j=0;j<14;j++)B(tub,-.574+j*.088,.297,.563,.085,.56,.017,0xc49057)
  for(let i=0;i<11;i++)B(tub,-.509+i*.102,.107,0,.099,.022,.936,oak)
  C(tub,.121,.119,-.161,.037,.005,ink,metal)
  ring(tub,.121,.122,-.161,.038,.003,brass)
  B(tub,-.442,.631,-.007,.203,.041,1.136,cedar,wood,0,.017)
  s.lathe(tub,-.442,.652,.195,[[0,0],[.086,.002],[.099,.118],[.09,.119],[.077,.014],[0,.014]],0xc79a62,wood)
  for(const y of [.675,.738])ring(tub,-.442,y,.195,.089+(y-.675)*.117,.004,brass)
  const pool=group(tub)
  pool.userData.moving=true
  B(pool,0,.102,0,1.121,.027,.947,0x73c4c7,water,0,0,.84)
  block(4.08,-4.641,1.187,.992,0,.61)
  function runBath(){
    state.filling=!state.filling
    say(state.filling?'打开花洒，水满后会自动停。':'关掉花洒，拔掉木塞放水。')
  }
  action(tub,'浴缸蓄水 · 排水',runBath)
  action(pool,'排水',runBath)
  const shower=group(g)
  line(shower,[4.203,.928,-5.076],[4.203,2.185,-5.076],.021,0xd6d3c5)
  line(shower,[4.203,2.185,-5.076],[4.203,2.185,-4.753],.017,0xd6d3c5)
  C(shower,4.203,2.159,-4.753,.119,.054,0x9eaaa9,metal,.053)
  for(let x of [4.07,4.284])C(shower,x,1.062,-5.097,.052,.177,brass,metal,.052,[PI/2,0,0])
  const jets=group(g)
  jets.userData.moving=true
  for(let i=0;i<21;i++)line(jets,[4.203+.085*Math.sin(i*9),2.142,-4.753+.085*Math.cos(i*9)],[4.203+.142*Math.sin(i*9),.32,-4.753+.142*Math.cos(i*9)],.0017,0x94e6ec,water,.0023)
  action(shower,'花洒',runBath)
  const ripples=Array.from({length:4},(_,i)=>{
    const r=group(pool,.123,.119+i*.0004,-.163)
    ring(r,0,0,0,.199,.0017,0xc5ecdf,water)
    return r
  })
  const steam=Array.from({length:9},()=>{
    const w=group(pool)
    ball(w,0,0,0,.045,.116,.046,0xffead8,water,0,.054)
    return w
  })
  animate(({dt,time})=>{
    pool.position.y=approach(pool.position.y,state.filling?.436:.011,dt,.61)
    pool.visible=pool.position.y>.021
    jets.visible=!!state.filling&&pool.position.y<.428
    jets.scale.y=(2.142-.313-pool.position.y)/1.822
    jets.position.y=2.142*(1-jets.scale.y)
    ripples.forEach((r,i)=>{
      r.visible=jets.visible
      r.scale.setScalar(.03+((time*1.12+i*.25)%1))
    })
    steam.forEach((m,i)=>{
      const f=(time*.41+i/9)%1
      m.position.set(.29*Math.cos(i*4)+.034*Math.sin(time),.171+f*.328,.293*Math.sin(i*4))
      m.scale.setScalar(Math.sin(f*PI)*pool.position.y*2.8)
    })
  })
  B(g,3.348,1.265,-4.486,.04,2.15,1.361,0x799199,water,0,0,.285)
  block(3.348,-4.486,.04,1.36,0,2.065)
  const wc=group(g,2.625,.198,-4.646)
  if(tour)action(wc,'坐下',()=>{state.lid=true;tour.sit([2.625,1.372,-4.596],[2.809,1.117,-2.74])})
  B(wc,0,.52,-.312,.505,.814,.254,0xe6e8df,0,0,.077)
  ball(wc,0,.281,.072,.234,.21,.319,0xeeeade)
  C(wc,0,.121,0,.165,.23,0xeeeade,0,.199)
  ball(wc,0,.458,.068,.185,.027,.247,0x629499)
  const lid=group(wc,0,.48,-.183)
  lid.userData.moving=true
  ball(lid,0,0,.261,.238,.046,.286,0xfef9ef)
  action(lid,'马桶盖',()=>{state.lid=!state.lid;say(state.lid?'掀开马桶盖。':'放下马桶盖。')})
  animate(({dt})=>{lid.rotation.x=approach(lid.rotation.x,state.lid?-1.48:0,dt)})
  block(2.672,-4.69,.47,.766,0,.54)
  B(g,4.437,.613,-3.326,.588,.837,.844,cedar)
  B(g,4.117,.93,-3.326,.04,.034,.61,brass,metal)
  B(g,4.088,.801,-3.231,.041,.331,.297,cream,silk,0,.016)
  for(let i=0;i<3;i++)B(g,4.066,.703-.014*i,-3.231,.003,.006,.281,0x577975,silk)
  C(g,4.533,1.166,-3.624,.053,.169,0x647462)
  for(let i of [-1,1])line(g,[4.532,1.14,-3.624],[4.556,1.366,-3.624+i*.041],.007,i>0?cream:ink)
  B(g,4.405,1.051,-3.326,.648,.062,.899,cream,slate)
  s.lathe(g,4.366,1.081,-3.334,[[0,0],[.137,.008],[.218,.09],[.214,.126],[.203,.127],[.119,.036],[0,.031]],cream)
  C(g,4.718,1.763,-3.394,.366,.057,brass,metal,.366,[0,0,PI/2],44)
  C(g,4.683,1.763,-3.394,.341,.021,0x9eaeb2,metal,.341,[0,0,PI/2],44)
  block(4.476,-3.326,.526,.833,0)
  const faucet=group(g)
  action(faucet,'洗面台水龙头',()=>{state.wash=!state.wash;say(state.wash?'打开洗面台的水。':'关好水龙头。')})
  const tapWater=group(g)
  C(tapWater,4.414,1.245,-3.325,.009,.25,0xbadaec,water,.008,0,12,.71)
  animate(()=>{tapWater.visible=!!state.wash})
  line(faucet,[4.626,1.09,-3.325],[4.626,1.372,-3.325],.019,brass)
  line(faucet,[4.626,1.372,-3.325],[4.414,1.372,-3.325],.019,brass)
  C(g,3.65,2.633,-4,.159,.108,0xffe3ae,lit)
  const door=group(g)
  door.userData.moving=true
  B(door,4.076,1.161,-2.604,1.043,2.041,.066,0xa67e55)
  for(let i=-5;i<=5;i++)B(door,4.076+.088*i,1.523,-2.56,.055,1.072,.033,cedar)
  B(door,3.681,1.105,-2.546,.048,.299,.041,brass,metal)
  action(door,'浴室移门',()=>{state.privacy=!state.privacy;say(state.privacy?'合上浴室门。':'拉开浴室门。')})
  animate(({player,dt})=>{
    const near=player&&player.y<H&&Math.abs(player.z+2.69)<.79&&Math.abs(player.x-3.05)<.641
    door.position.x=approach(door.position.x,state.privacy&&!near?-1.029:0,dt,9)
  })
}

export function rooms(s,tour){
  bedroom(s,tour)
  teaRoom(s,tour)
  bath(s,tour)
  print(s,s.ground,-4.695,1.686,-1.742,1.416,.892,PI/2)
  print(s,s.ground,4.686,1.85,-.856,1.388,.776,-PI/2,true)
  print(s,s.upper,-.047,1.529,.978,1.258,.86,PI)
}
