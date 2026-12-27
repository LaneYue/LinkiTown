import {PI,half,wood,metal,enamel,cloth,bamboo,lamp,oak,beam,cedar,chrome,
  cream,ink,honey,copper} from './studio.js'
import drinks from './offers.json' with {type:'json'}

const celadon=0x33857e

export function lounge(s,visit){
  for(const d of [-1,1]){
    cooler(s,d)
    chair(s,visit,d)
    fanAndShelf(s,d)
    veranda(s,visit,d)
  }
}

function cooler(s,d){
  const {unit,hall,ctx,box:b,cyl,turned,label,bind,solid,rod,tick}=s
  // Local +Z points out of the case towards the dry aisle.
  const g=unit(hall,2.406*d,0,.51,d*half)
  solid(2.406*d,.51,.542,.947,1.81,true)
  b(g,0,.979,-.031,.951,1.658,.465,0xd3dbc8,enamel,0,.04)
  b(g,0,1.128,.209,.859,1.153,.027,0x75b6b2,enamel)
  b(g,0,.979,.233,.059,1.005,.099,chrome,metal)
  b(g,0,1.765,.214,.874,.202,.108,0xb62720,enamel,0,.025)
  label(g,0,1.769,.273,.807,.17,'つめたい 牛 乳','#ac3021','#fff8d9',0,{light:true,size:52})
  for(let i=0;i<6;i++)b(g,0,.227+i*.034,.212,.673,.014,.026,0x404744,metal)
  for(const x of [-.445,.445]){
    b(g,x,1.032,.258,.073,1.245,.183,cream,enamel)
    b(g,x*.893,1.094,.251,.025,1.013,.02,0xfffeda,lamp)
  }
  for(let i=0;i<=3;i++)b(g,0,.67+i*.324,.309,.819,.027,.203,i===3?0xffe8c9:chrome,i===3?lamp:metal)
  b(g,0,.548,.252,.902,.208,.25,0x2b3332,enamel)
  const bottle=(parent,x,y,z,coffee,i)=>{
    const col=coffee?(i%3===0?0xfbe9c7:0xbd7641):0x68cabb
    const shape=coffee?[[.047,0],[.051,.009],[.052,.139],[.047,.168],[.033,.193],[.032,.214],[.036,.222]]:
      [[.039,0],[.044,.01],[.044,.126],[.029,.148],[.043,.177],[.027,.213],[.028,.247]]
    turned(parent,x,y,z,shape,col,enamel,0,12)
    const height=coffee?.226:.249
    cyl(parent,x,y+height,z,.036,.019,coffee?0xcc3320:0x1c6095,enamel)
    cyl(parent,x,y+.103,z,.053,.059,coffee?0xfff0c3:0x20709e,enamel)
    b(parent,x,y+.099,z+.053,.038,.023,.003,coffee?0xd34725:cream,enamel)
    b(parent,x+.027,y+.151,z+.041,.009,.102,.006,0xffeed9,enamel)
  }
  for(const [j,offer] of drinks.entries()){
    const x=j?.205:-.205
    for(let k=0;k<3;k++)for(let i=-1;i<=1;i++)bottle(g,x+i*.117,.694+.324*k,.309,!j,i+2*k)
    const pay=unit(g,x,.561,.401)
    b(pay,0,0,0,.378,.159,.064,j?0x195574:0x9e3019,enamel,0,.018)
    // The host associates the live quote with the exact price tag mesh.
    // A purchase makes a sealed bottle; only the phone can consume it.
    const title=(j?'ラムネ':'珈琲牛乳')
    const style={bg:j?'#1c536d':'#9b2a18',fg:'#fff7de',yaw:d*half}
    const pos=[g.position.x+d*.438,.561,g.position.z-d*x,.369,.136,style]
    const card=ctx.priceTag?ctx.priceTag({...offer,name:title},...pos):ctx.sign(title+' ¥'+offer.price,...pos)
    card.name=title+' · '+offer.name
    const bottleOut=unit(g,x,.79,.466)
    bottle(bottleOut,0,0,0,!j,1)
    let left=0
    tick(({dt})=>{
      left=Math.max(0,left-dt)
      bottleOut.visible=left>0
      bottleOut.position.y=.674+.37*Math.sin((3-left)*PI/3)
      bottleOut.position.z=.49+.345*Math.sin((3-left)*PI/3)
      bottleOut.rotation.x=-.27*Math.sin((3-left)*PI/3)
    })
    if(ctx.sell)ctx.sell(card,offer.id,receipt=>{
      left=3
      ctx.say(offer.name+'已放入背包。按 P 打开手机使用或转存。余额 ¥'+receipt.balance+'。')
    },2.07)
    else ctx.interact(card,()=>ctx.say('柜里有老式瓶装咖啡牛奶和弹珠汽水。'),2.07)
  }
  const body=unit(g)
  b(body,0,.965,.389,.032,1.261,.046,chrome,metal)
  for(const y of [.91,1.277])rod(body,[.036,y,.328],[.036,y,.447],.013,chrome)
  rod(body,[.036,.91,.447],[.036,1.277,.447],.016,chrome)
  bind(body,'冷蔵庫',()=>ctx.say('点下方红色或蓝色价签购买，会从街区账户扣款。'))
}

function chair(s,v,d){
  const {hall,unit,box:b,cyl,ring,rod,ball,turned,bind,tick,solid,label,ease}=s
  const dryer=d<0,coat=dryer?0xf0e3c9:0xaa342a,x=4.076*d
  const g=unit(hall,x,.148,-1.34)
  solid(x,-1.362,.723,.742,1.053)
  cyl(g,0,.036,0,.348,.065,ink)
  cyl(g,0,.157,0,.124,.226,chrome)
  ring(g,0,.062,0,.303,.017,chrome)
  ring(g,0,.105,0,.147,.021,0x64534a)
  const body=unit(g)
  b(body,0,.197,-.012,.618,.212,.622,coat,enamel,0,.051)
  b(body,0,.333,.024,.513,.142,.482,dryer?0xce9764:0xde5b3c,cloth,0,.047)
  b(body,0,.577,-.246,.534,.762,.147,coat,enamel,[-.104,0,0],.067)
  for(const k of [-1,1]){
    b(body,k*.305,.371,0,.113,.34,.642,coat,enamel,0,.051)
    b(body,k*.311,.558,.06,.126,.079,.504,0x8c4d2e,wood,0,.038)
    b(body,k*.31,.521,.058,.112,.023,.473,chrome,metal,0,.011)
    b(body,k*.305,.382,.32,.075,.188,.014,0x322722,wood,0,.007)
    for(let j=0;j<5;j++)b(body,k*.305,.326+j*.029,.329,.069,.012,.011,copper,metal)
    for(const h of [.296,.462])cyl(body,k*.305,h,.333,.006,.009,chrome,metal,.006,[half,0,0],8)
    // Pivot caps and chrome strips follow the reclining seat.
    cyl(body,k*.363,.389,-.095,.102,.013,chrome,metal,.094,[0,0,half],18)
    cyl(body,k*.371,.389,-.095,.069,.015,ink,metal,.069,[0,0,half],18)
    cyl(body,k*.378,.389,-.095,.04,.011,copper,metal,.033,[0,0,half],12)
    for(const h of [.262,.488])b(body,k*.362,h,.017,.011,.014,.421,chrome,metal)
    rod(body,[k*.253,.456,-.141],[k*.253,.96,-.195],.012,copper)
  }
  b(body,d*.309,.595,.248,.079,.043,.112,ink,metal,0,.013)
  const button=unit(g,d*.312,.625,.261)
  cyl(button,0,0,0,.023,.016,0xff492b,lamp)
  const id=dryer?'dryer':'massage'
  bind(body,dryer?'お釜ドライヤー':'マッサージ椅子',()=>{
    v.seat(id,[x,1.303,-1.247],[3.397*d,1.204,.943],dryer?
      '罩式吹风机落下，暖风把头发慢慢吹干。':'老式按摩椅开始轻轻振动，背后的滚轮缓缓向上。')
  })
  const accessory=unit(g)
  if(dryer){
    rod(g,[0,.52,-.368],[0,1.658,-.368],.031,chrome)
    rod(g,[0,1.658,-.371],[0,1.658,.036],.028,chrome)
    turned(accessory,0,1.636,-.005,[[0,.223],[.164,.195],[.233,.102],[.261,.038],[.26,-.033],[.234,-.046],[.205,.028],[.091,.12],[0,.128]],cream,enamel)
    turned(accessory,0,1.624,-.005,[[.259,-.014],[.25,-.149],[.234,-.198],[.221,-.205],[.216,-.187],[.235,-.063]],0x345471,metal)
    ring(accessory,0,1.599,0,.256,.013,copper)
    ring(accessory,0,1.426,0,.222,.014,chrome)
    cyl(accessory,0,1.876,0,.073,.067,0x478587,enamel)
  }else{
    for(let j=0;j<3;j++){
      const h=.491+.146*j
      b(accessory,0,h,-.139,.451,.139,.077,0xb84b2e,cloth,[-.104,0,0],.036)
      for(const k of [-1,1])ball(accessory,k*.122,h,-.102,.012,.012,.006,0x7b301e,cloth)
    }
    b(body,0,.979,-.282,.506,.246,.168,0xdb583e,enamel,[-.1,0,0],.058)
    // A folded cotton headrest cover drapes over the lacquered frame.
    b(body,0,1.097,-.282,.331,.029,.196,cream,cloth,0,.014)
    b(body,0,1.029,-.182,.331,.158,.024,cream,cloth,[-.1,0,0],.012)
    for(const h of [.967,.978])b(body,0,h,-.162,.323,.005,.004,celadon,cloth)
    b(body,0,.196,.343,.463,.281,.137,0xbb4428,enamel,[.194,0,0],.034)
    b(body,0,.181,.42,.409,.193,.023,0x372927,cloth,[.194,0,0],.01)
    for(let j=-4;j<=4;j++)b(body,j*.041,.181,.432,.016,.17,.011,0x61453e,cloth,[.194,0,0])
  }
  // The old name board was behind the transom. Set it inside the wall bay.
  b(g,0,1.584,-.452,.735,.251,.049,beam)
  label(g,0,1.584,-.425,.701,.213,dryer?'ドライヤー':'マッサージ','#f1dfad','#7a3624',0,{border:true})
  for(const k of [-1,1])rod(g,[k*.24,1.697,-.446],[k*.24,1.822,-.456],.005,copper)
  const timerX=-d*.31
  b(body,timerX,.61,-.132,.137,.182,.111,0x2c514f,enamel,0,.021)
  cyl(body,timerX,.641,-.071,.047,.021,copper,metal,.047,[half,0,0])
  cyl(body,timerX,.641,-.059,.039,.009,cream,enamel,.039,[half,0,0])
  b(body,timerX,.647,-.053,.004,.049,.003,ink,metal,[0,0,-.64])
  b(body,timerX,.568,-.073,.077,.013,.009,ink,metal)
  tick(({time,dt})=>{
    const active=v.trip.seat===id
    button.position.y=active?.613:.625
    accessory.position.y=ease(accessory.position.y,active?(dryer?-.144:.054*Math.sin(time*3)):0,dt)
    if(!dryer)body.rotation.x=active?.008*Math.sin(20*time):0
  })
}

function fanAndShelf(s,d){
  const {hall,unit,box:b,ball,cyl,ring,rod,bind,solid,tick,ctx,label,paint,panel,ease}=s
  const X=3.531*d
  const g=unit(hall,X,.147,1.083,PI)
  g.scale.x=.90
  solid(X,1.076,1.116,.412,.91)
  b(g,0,.343,0,1.228,.686,.355,cedar)
  for(const y of [.071,.354,.669])b(g,0,y,.135,1.296,.045,.271,oak)
  b(g,0,.719,0,1.345,.088,.579,oak,wood,0,.021)
  const books=unit(g)
  for(let j=0;j<2;j++)for(let i=0;i<19;i++){
    const x=(i-9)*.059,h=.176+.067*s.random(),y=.098+j*.285
    const col=s.pick([cream,0xc2813a,0x994034,0xe9d1ac,0x31576a,0x378989,cream])
    b(books,x,y+h*.5,.192,.052,h,.153,col,cloth,[0,0,.023])
    b(books,x,y+h*.35,.269,.046,h*.39,.004,cream,enamel)
    for(let m=0;m<3;m++)b(books,x,y+h*(.26+.104*m),.272,.016,.009,.005,ink,wood)
  }
  const page=unit(g,.231,1.09,.199)
  const spreads=[0,1,2].map(i=>unit(page))
  for(const [i,card] of spreads.entries()){
    const art=paint.tile('manga'+i,225,264,(c,w,h,r)=>{
      c.fillStyle='#fff2d4';c.fillRect(0,0,w,h)
      c.fillStyle=['#24557b','#d25c37','#458574'][i];c.fillRect(6,6,213,252)
      paint.oval(c,126,139,76,76,'#ffbe66')
      for(let k=0;k<10;k++){
        c.fillStyle='#1d3543'
        c.fillRect(8+21*k,134+r()*78,22,82)
      }
      c.drawImage(c.canvas,1025*i%2048,126,500,258,8,122,209,99)
      paint.text(c,['湯上がり','夕暮れ坂','東京さんぽ'][i],113,43,36,'#fff9d8',198)
      paint.text(c,['月 見 文 庫','第 十 二 巻','北区特集'][i],112,238,20,'#fff3da',173)
    })
    b(card,0,0,0,.383,.421,.034,cream,cloth)
    panel(card,0,0,.019,.366,.409,art)
  }
  let pageNo=0
  const next=()=>{
    pageNo=(pageNo+1)%3
    ctx.say(['《湯上がり》里说，木桶碰到瓷砖的那声脆响，是街坊都听得懂的晚安。','翻到《夕暮れ坂》第十二卷，主人公推着自行车，沿着雨中的商店街回家。','《東京さんぽ》北区特集，稲荷湯旁的长屋修复后成了街坊见面的地方。'][pageNo])
  }
  bind(books,'湯上がり文庫',next)
  for(const card of spreads)bind(card,'翻页',next)
  const fan=unit(g,-.312,.755,0)
  cyl(fan,0,.034,0,.191,.062,celadon,enamel)
  cyl(fan,0,.264,-.048,.031,.453,chrome)
  const cage=unit(fan,0,.549,-.048)
  cyl(cage,0,0,-.021,.111,.24,celadon,enamel,.128,[half,0,0])
  for(const r of [.081,.155,.234])ring(cage,0,0,.188,r,.006,chrome,metal,0)
  ring(cage,0,0,.064,.234,.008,celadon,enamel,0)
  for(let i=0;i<21;i++){
    const x=.234*Math.cos(i*PI*2/21),y=.234*Math.sin(i*PI*2/21)
    rod(cage,[0,0,.221],[x,y,.189],.0031,chrome)
    rod(cage,[x,y,.189],[x,y,.059],.0031,chrome)
  }
  const blades=unit(cage,0,0,.131)
  for(let j=0;j<4;j++){
    const a=j*PI/2
    ball(blades,.135*Math.sin(a),.135*Math.cos(a),0,.061,.083,.014,0x30787f,enamel,[0,0,.31-a])
  }
  cyl(cage,0,0,.231,.053,.043,celadon,enamel,.053,[half,0,0])
  let power=1,speed=1
  function press(){
    power=(power+1)%3
    ctx.say(['按下停止键，扇叶慢慢停了。','一档。晚风从缘侧吹进来。','二档。风扇开始来回摇头。'][power])
  }
  bind(cage,'扇風機',press)
  bind(fan,'风扇开关',press)
  tick(({dt,time})=>{
    speed=ease(speed,power,dt,2.1)
    blades.rotation.z-=dt*speed*6
    cage.rotation.y=.4*Math.sin(time*1.52)*Math.max(speed-1,0)
    spreads.forEach((card,j)=>card.visible=j===pageNo)
  })
  label(g,.18,1.657,-.199,.799,.186,'湯上がり文庫','#294847','#ffefbd',0,{border:true,size:49})
}

function veranda(s,v,d){
  const {hall,unit,box:b,rod,cyl,ring,solid,bind}=s
  const x=d*4.19,bench=unit(hall,x,.144,.168)
  solid(x,.173,.395,1.129,.523)
  for(let i=-2;i<=2;i++)b(bench,i*.084,.347,0,.079,.068,1.134,oak,wood,0,.009)
  for(const z of [-.379,.379]){
    b(bench,0,.289,z,.382,.07,.089,beam)
    for(const i of [-1,1])b(bench,i*.131,.148,z,.075,.287,.073,cedar)
  }
  bind(bench,'縁側の腰掛け',()=>v.seat('veranda'+d,[x,1.244,.157],[d*5.09,.575,-.306],'在缘侧坐一会儿。点池里的水面，可以看锦鲤聚过来。'))
  const basket=unit(hall,d*2.372,.146,-.237)
  solid(d*2.372,-.237,.462,.411,.513)
  for(let j=0;j<=7;j++)ring(basket,0,.053+j*.041,0,.154+j*.008,.01,j%2?oak:honey,bamboo,[half,0,0],18)
  for(let i=0;i<18;i++){
    const a=PI*i/9,dx=Math.sin(a),dz=Math.cos(a)
    rod(basket,[dx*.149,.047,dz*.149],[dx*.216,.368,dz*.216],.01,honey,bamboo)
  }
  cyl(basket,0,.052,0,.157,.012,oak,wood)
  for(let j=0;j<3;j++)b(basket,.008*j,.167+.081*j,0,.304,.091,.194,j%2?0x619793:cream,cloth,[.1,j*.321,.1],.035)
  bind(basket,'脱衣籠',()=>s.ctx.say('藤篮里放着借用的小毛巾。泡汤时请把毛巾放到池边，出浴先在脚垫上擦干。'))
}
