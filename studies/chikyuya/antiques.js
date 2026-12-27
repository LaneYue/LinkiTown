import {PI,tau,sides,sin,cos,around,at,box,cyl,rod,orb,ring,tube,quad,profile,turn} from './draw.js'
import {walnut,teak,wood,ebony,brass,metal,gold,ceramic,black,ink,glass,art,lettering} from './materials.js'

function dial(x,y,z,r,style=0){
  const map=art('Dial '+style,384,384,c=>{
    c.translate(192,192)
    c.fillStyle=style===2?'#edc372':'#fff0c9'
    c.beginPath();c.arc(0,0,191,0,tau);c.fill()
    for(const rad of [181,165,103,97,18]){
      c.lineWidth=rad===181?6:1.5;c.strokeStyle=rad>104?'#533427':'#ad7134'
      c.beginPath();c.arc(0,0,rad,0,tau);c.stroke()
    }
    for(let i=0;i<60;i++){
      c.rotate(PI/30);c.fillStyle='#533023'
      c.fillRect(-1.3,167,i%5?2:4,i%5?5:13)
    }
    const numerals=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']
    around(12,(a,i)=>{
      if(style===1)lettering(c,String(i||12),133*sin(a),-133*cos(a),44,'#271e18')
      else {c.save();c.rotate(a);lettering(c,numerals[i],0,-135,42,'#301c17');c.restore()}
    })
    lettering(c,'TEMPS',0,-51,19,'#75461e')
    for(let i=-3;i<=3;i++){c.fillStyle='#976c3e';c.fillRect(i*9,56-4*cos(i),4,4)}
  },{alphaTest:.47})
  at(x,y,z,0,()=>{
    cyl(0,0,-.013,1.167,.154,brass,1.132,32,[PI/2,0,0])
    ring(0,0,.078,1.03,.047,gold,[0,0,0],32)
    quad(0,0,.089,2,2,map)
    for(const [a,len]of [[.882+style*.456,.624],[-1.04+style*.12,.883]]){
      at(0,0,.112,[0,0,a],()=>{
        box(0,len*.38,0,.048,len*1.17,.014,0x271e1a)
        profile([[-.071,len*.746],[0,len],[.071,len*.746],[0,len*.55]],.002,.023,black)
      })
    }
    orb(0,0,.133,.089,.089,.034,brass)
  },r)
}
export function clock(x,y,z,r,style=0){
  at(x,y,z,0,()=>{
    const dark=style===1?teak:ebony
    if(style!==2){
      box(0,-r*.72,.054,r*1.762,2.72*r,.098,dark)
      cyl(0,-r*1.77,.086,.874*r,.127,dark,.84*r,24,[PI/2,0,0])
      cyl(0,-r*1.76,.159,.68*r,.012,0x1f1916,.68*r,24,[PI/2,0,0])
      rod([0,-r*.86,.148],[.015,-r*1.78,.172],.011,brass)
      cyl(.015,-r*1.76,.188,.42*r,.035,gold,r*.429,24,[PI/2,0,0])
      ring(.015,-r*1.76,.208,.291*r,.006,brass,[0,0,0],20)
    }
    cyl(0,0,.114,r*1.413,.166,dark,r*1.401,style===1?8:32,[PI/2,0,0])
    dial(0,0,.217,r,style)
  })
}
export function tallClock(x,z){
  at(x,0,z,0,()=>{
    const chest=wood(0x69351d)
    for(const s of sides)box(.313*s,.09,0,.144,.18,.408,ebony)
    box(0,1.245,0,.714,2.25,.421,chest)
    box(0,.429,.194,.647,.479,.073,walnut)
    box(0,.432,.242,.532,.378,.049,chest)
    for(const [h,w,d]of [[.158,.893,.535],[.231,.825,.491],[.691,.784,.531],[.744,.823,.547],[1.759,.817,.514],[1.804,.938,.607],[2.493,.87,.54],[2.541,.955,.572]]){
      box(0,h,0,w,.053,d,ebony)
      box(0,h+.031,0,w-.033,.016,d-.016,brass)
    }
    box(0,1.24,.211,.513,.906,.042,0x211919)
    rod([0,1.719,.244],[.01,1.003,.245],.019,brass)
    for(const s of sides){
      rod([s*.158,1.66,.244],[s*.158,1.34,.244],.004,gold)
      cyl(s*.158,1.336,.239,.036,.193,brass)
      for(const [y,height,r] of [[.773,.96,.046],[1.84,.61,.061]]){
        const a=(y<1?.318:.364)*s
        cyl(a,y+height/2,.238,r,height,walnut)
        for(const t of [0,.072,.926,1])cyl(a,y+height*t,.238,r*1.247,.033,brass)
      }
    }
    for(const r of [.138,.094])cyl(.01,1.034,.26,r,.021,gold,r,24,[PI/2,0,0])
    box(0,1.251,.283,.474,.952,.011,glass)
    box(0,2.153,.227,.63,.612,.063,walnut)
    dial(0,2.151,.277,.248)
    const arc=Array.from({length:25},(_,i)=>[-.375*cos(PI*i/24),2.562+.233*sin(PI*i/24)])
    profile(arc,0,.438,chest)
    tube(arc.map(a=>[...a,.231]),.031,brass,28)
    for(let i=-1;i<=1;i++)turn(i*.367,i?2.549:2.766,0,[[.058,0],[.04,.034],[.061,.072],[.018,.128],[.003,.186]],walnut,12)
    orb(0,2.668,.229,.074,.066,.021,gold)
  })
}
export function armillary(x,y,z,r){
  at(x,y,z,0,()=>{
    turn(0,0,0,[[.61,0],[.63,.086],[.519,.133],[.463,.196],[.18,.228],[.106,.287],[.183,.431],[.105,.801]],brass,16)
    at(0,1.738,0,[.29,.18,.44],()=>{
      ring(0,0,0,1.01,.048,brass,[0,0,0],32)
      ring(0,0,0,.853,.032,gold,[1.12,.32,0])
      ring(0,0,0,.867,.039,brass,[.44,1.06,0])
      cyl(0,0,0,.039,2.36,gold)
      orb(0,0,0,.35,.35,.35,ceramic(0x347080))
      orb(0,1.163,0,.099,.099,.099,gold)
    })
  },r)
}

export function carousel(x,z,yaw){
  // Turned brass pole, carved blue body and a raised leading foreleg.
  const blue=ceramic(0x245277),light=ceramic(0xeab45f),golden=metal(0xe6aa43)
  at(x,0,z,yaw,()=>{
    for(const [h,r,m] of [[.068,.739,ebony],[.132,.683,walnut]])at(0,h,0,0,()=>cyl(0,0,0,r,.075,m,r,40),[1.28,1,.634])
    cyl(0,.664,0,.033,1.09,brass)
    for(let i=0;i<9;i++)ring(0,.22+i*.054,0,.035,.009,gold,undefined,10)
    orb(.021,1.004,0,.586,.241,.217,blue)
    orb(-.368,1.008,0,.268,.261,.236,blue)
    orb(.343,1.077,0,.258,.267,.214,blue)
    orb(.422,1.338,0,.199,.421,.168,blue,[0,0,-.352])
    orb(.603,1.574,0,.278,.13,.129,blue,[0,0,-.482])
    orb(.821,1.46,0,.112,.106,.107,blue)
    for(const s of sides){
      orb(.543,1.739,s*.091,.038,.108,.037,blue,[s*.226,0,-.23])
      orb(.665,1.6,s*.112,.029,.029,.019,ink)
      orb(.841,1.49,s*.099,.03,.015,.007,ink)
      tube([[.57,1.711,.07*s],[.637,1.515,.139*s],[.777,1.4,.09*s],[.849,1.504,.072*s]],.017,brass)
      tube([[.789,1.43,.103*s],[.692,1.256,.176*s],[.167,1.305,.183*s]],.011,walnut)
      tube([[.523,1.301,s*.142],[.411,1.186,s*.217],[.182,1.128,s*.203],[.036,.919,s*.224],[-.316,1.059,s*.214]],.042,golden)
      for(let j=0;j<4;j++)orb(.112+j*.094,1.038+j*.033,s*.218,.032,.029,.016,j%2?0xb33031:0x218186)
      // Fetlock, knee and hoof, near leg lifted and far leg extended.
      for(const front of [true,false]){
        const a=front?[.342,.993,s*.138]:[-.354,.968,s*.134]
        const b=front?(s>0?[.692,.86,.135]:[.517,.674,-.154]):[-.468,.711,s*.15]
        const d=front?(s>0?[.573,.568,.148]:[.729,.414,-.15]):(s>0?[-.761,.529,.181]:[-.351,.389,-.167])
        rod(a,b,.107,blue,.069,12)
        orb(...b,.075,.078,.07,blue)
        rod(b,d,.061,blue,.041,10)
        orb(...d,.061,.067,.059,blue)
        orb(d[0]+.033,d[1]-.063,d[2],.079,.054,.062,golden,[0,0,.067])
      }
    }
    orb(-.104,1.217,0,.287,.103,.232,ceramic(0x7a292e))
    for(let i=0;i<9;i++){
      const k=i*.039
      tube([[.47-k*.367,1.687-k,-.06],[.436-k*.6,1.769-k*.737,.013],[.201-k*.51,1.684-k*.68,.053],
        [.223-.67*k,1.523-k*.71,.146],[.115-.727*k,1.569-k*.924,.173]],.038,i%2?light:golden,12)
      tube([[-.513,1.114,.023],[-.761,1.226,k*.46-.08],[-.838,1.008,k*.36-.056],[-.741,.82,.085-k*.514],[-.886,.806+.25*k,.035]],.029,i%2?light:golden,12)
    }
  })
}
