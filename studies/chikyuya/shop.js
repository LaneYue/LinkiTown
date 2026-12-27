import {T,surface,finish,PI,tau,cos,sin,sides,at,box,soft,rod,cyl,orb,ring,tube,quad,profile,turn,around,layer,pick,rnd} from './draw.js'
import {teak,ivory,walnut,ebony,cream,green,rock,brass,gold,black,glass,ceramic,ember,glow,art} from './materials.js'
import {lamp,rug,bouquet,landscape,chair,chandelier,dresser,books,bookcase,vase,curtains} from './furniture.js'
import {armillary,carousel,clock,tallClock} from './antiques.js'
import {pot} from './plants.js'
function linen(){
  return art('Lacework',512,512,(c,w,h)=>{
    c.translate(256,256)
    c.fillStyle='#ffeac9';c.beginPath();c.arc(0,0,188,0,tau);c.fill()
    c.strokeStyle=c.fillStyle;c.lineWidth=4
    for(let j=0;j<32;j++){
      c.rotate(PI/16)
      for(const [r,s] of [[204,25],[229,19],[239,9]]){
        c.beginPath();c.arc(0,r,s,0,tau);c.stroke()
      }
    }
    for(let i=0;i<64;i++){
      c.rotate(PI/32);c.fillRect(-1,0,3,237)
    }
    for(let i=1;i<11;i++){
      c.beginPath();c.arc(0,0,161+i*7,0,tau);c.stroke()
    }
  },{alphaTest:.4})
}
function display(){
  at(-.827,0,1.721,0,()=>{
    rug(0,0,2.421,2.173)
    turn(0,0,0,[[.271,.039],[.286,.117],[.134,.161],[.107,.244],[.126,.316],[.084,.448],[.109,.465],[.099,.523],[.157,.597],[.199,.717]],teak,24)
    around(4,a=>at(0,0,0,a,()=>{
      tube([[0,.176,0],[0,.119,.211],[0,.111,.326],[0,.052,.414]],.05,walnut)
      orb(0,.05,.424,.063,.044,.079,ebony)
    }))
    cyl(0,.739,0,.715,.085,walnut,.716,64)
    cyl(0,.791,0,.746,.061,teak,.745,64)
    ring(0,.767,0,.731,.018,brass,undefined,60)
    quad(0,.824,0,1.358,1.358,linen(),[-PI/2,0,0])
    bouquet(-.046,.826,.002,.356)
    armillary(.344,.829,.286,.16)
    lamp(-.431,.825,.174,.401)
    for(let j=0;j<3;j++)box(.008,.848+j*.043,.448,.286,.039,.202,[0x324d54,0xa76b2e,0x803a29][j],j*.183)
    chair(-.055,.014,.914,PI+.183,0x76243d)
    chair(.167,.012,-.905,-.249,0x305479)
    chair(.967,.013,-.078,-1.408,0x8c2c24)
  })
  chandelier(-.817,2.394,1.734)
}
function clocks(){
  tallClock(-1.795,-.239)
  // The clock wall and its lower display cases face the entrance.
  const wall=-.52
  for(const [x,y,r,type] of [[-3.378,2.376,.216,0],[-2.704,2.472,.204,1],[-2.671,1.773,.148,2],[-.952,2.432,.227,1],[-.613,1.844,.132,2],[-1.014,1.532,.129,0]]){
    clock(x,y,wall,r,type)
  }
  for(const [x,w] of [[-2.858,1.158],[-.812,.925]]){
    dresser(x,0,-.201,w,.944,.533)
    vase(x+.178,.944,-.143,.282,0x748e87)
    if(x>-1)armillary(x-.213,.944,-.155,.145)
    else books(x-.479,.944,-.028,.429,.224)
  }
  box(-1.996,2.992,-.518,3.333,.134,.097,ebony)
  for(let i=0;i<50;i++)box(-3.57+.065*i,2.981,-.453,.026,.092,.059,brass)
}
function gramophone(x,y,z){
  at(x,y,z,0,()=>{
    box(0,.091,0,.476,.171,.381,walnut)
    box(0,.184,0,.522,.046,.419,teak)
    cyl(0,.226,0,.164,.022,black,.164,32)
    cyl(0,.241,0,.057,.015,brass)
    tube([[-.171,.171,-.132],[-.219,.339,-.132],[-.261,.426,-.163],[-.218,.54,-.197],[-.175,.561,-.116]],.027,brass)
    tube([[-.179,.32,-.112],[-.049,.306,.076],[.047,.259,.092]],.011,gold)
    at(-.189,.559,-.115,[1.115,.49,-.397],()=>{
      turn(0,0,0,[[.025,0],[.041,.043],[.056,.106],[.107,.182],[.19,.246],[.273,.286],[.272,.294],[.181,.248],[.096,.183],[.046,.113],[.037,.053],[.015,.012]],brass,16)
      ring(0,.298,0,.273,.009,gold,undefined,16)
    })
  })
}
function windowDisplay(){
  for(const s of sides)curtains(s*2.58,1.084,4.201,1.113,2.026,PI,true)
  curtains(-3.716,.762,2.323,1.225,2.09,PI/2)
  for(const s of sides)at(s*2.66,0,3.939,PI,()=>{
    dresser(0,0,0,1.86,.927,.562,walnut)
    if(s===1)gramophone(.254,.927,0)
    else lamp(-.175,.927,.073,.619)
    books(-.773,.929,.19,.34,.306)
    vase(.636,.927,.004,.38,s>0?0x416b71:0x788dac)
  })
  at(-3.616,0,1.445,PI/2,()=>{
    dresser(0,0,0,2.19,.883,.486)
    for(let i=0;i<11;i++)vase(-.959+.182*i,.883,rnd()*.17-.07,.138+.187*rnd(),pick([0xd4b787,0x5d9991,0xdfe7d7,0xa95534]))
    lamp(.93,.884,.122,.789)
  })
  bookcase(-3.632,0,.228,.664,2.371,PI/2)
  carousel(-2.67,2.71,-.76)
  pot(-3.343,0,3.17,.262,0xe4cb7b)
  rug(2.921,3.144,1.816,1.024)
  at(3.088,0,2.914,-1.522,()=>{
    chair(0,0,0,0,0x33635a,1.176)
    lamp(.519,.021,.216,1.459)
  })
  landscape(2.088,1.854,-.476,.45,.576)
  at(3.822,0,1.721,-PI/2,()=>{
    landscape(0,1.928,0,.898,.702,1)
    landscape(.865,2.168,0,.419,.526)
    landscape(.865,1.644,0,.342,.393)
  })
  box(2.224,1.56,-.621,.185,3.119,.224,walnut)
  box(2.224,2.989,-.621,.336,.201,.316,teak)
}
export function showroom(){
  layer('AntiqueShop',()=>{
    clocks()
    display()
    windowDisplay()
  })
}

function fireplace(){
  at(-3.732,0,-1.686,PI/2,()=>{
    box(0,1.624,-.01,1.613,3.237,.365,cream)
    box(0,.602,.198,1.218,1.208,.097,0x291813)
    for(const s of sides){
      box(s*.768,.553,.227,.279,1.113,.406,walnut)
      for(let i=-2;i<=2;i++)box(.763*s+i*.042,.578,.449,.022,.79,.019,teak)
      box(.763*s,.173,.243,.316,.316,.445,teak)
      box(.763*s,1.08,.234,.326,.209,.401,teak)
    }
    box(0,.059,.462,1.878,.12,.821,rock(0x755348))
    for(let j=0;j<2;j++)for(const s of sides)box(s*(.57+j*.027),.627,.318,.029,1.008,.166,j?brass:black)
    for(let j=0;j<6;j++){
      const a=.356*j
      rod([-.427,.186+j*.018,.436+.074*sin(a)],[.41,.23+j*.03,.498+.133*cos(a)],.056,j<3?ebony:teak)
    }
    for(let i=0;i<21;i++){
      const x=(rnd()-.5)*.84,h=.103+.381*rnd()*(1-.77*Math.abs(x))
      at(x,.295,.402+rnd()*.153,[0,rnd()-.48,0],()=>{
        profile([[-.023,0],[-.035,h*.19],[.003,h*.613],[-.011,h],[.041,h*.68],[.057,h*.32],[.022,.03]],0,.011,ember)
      })
    }
    rod([-.459,.361,.545],[.333,.391,.48],.044,ebony)
    rod([-.353,.292,.468],[.423,.424,.487],.037,teak)
    for(const y of [.204,.291,.363])box(0,y,.658,1.102,.024,.025,black)
    for(const x of [-.543,-.29,.29,.543])rod([x,.113,.66],[x,.49,.66],.015,black)
    box(0,1.171,.297,1.714,.179,.385,teak)
    box(0,1.259,.264,2.009,.067,.52,ebony)
    box(0,1.321,.264,2.073,.066,.548,teak)
    landscape(0,2.151,.223,1.174,.927,1)
    for(const s of sides)turn(.687*s,1.347,.426,[[.095,0],[.096,.025],[.032,.09],[.05,.213],[.05,.239],[.084,.329],[.09,.365]],brass)
    clock(0,1.581,.183,.144,2)
  })
}
const shadePanel=c=>finish('Leaded glass '+c,c,{side:T.DoubleSide,emissive:c,emissiveIntensity:.79,roughness:.31})
function tiffany(x,z){
  at(x,2.112,z,0,()=>{
    cyl(0,.85,0,.013,1.024,brass)
    cyl(0,.341,0,.112,.073,black,.071)
    orb(0,.085,0,.133,.114,.128,glow)
    const palette=[0xe6862a,0xffc84a,0x71a67b,0xffda89,0xe47229,0xa84327]
    const curve=[[.472,0],[.453,.102],[.361,.205],[.234,.283],[.096,.319]]
    const point=([r,h],a)=>[r*sin(a),h,r*cos(a)]
    for(const [r,h] of curve)ring(0,h,0,r,.005,black,undefined,36)
    around(28,(a,i)=>{
      const b=a+tau/28
      for(let j=0;j<4;j++){
        const p=point(curve[j],a),q=point(curve[j],b),r=point(curve[j+1],b),s=point(curve[j+1],a)
        const color=j===2?palette[i%3===0?2:5]:palette[(j*3+i%2)%5]
        const mat=shadePanel(color)
        surface([p,q,r,s],[0,1,2,0,2,3],null,mat)
        rod(p,s,.004,black,.004,4)
        if(j===1)rod(p,r,.003,black,.003,4)
      }
      orb(.464*sin(a),.06,.464*cos(a),.019,.031,.019,i%2?green:gold)
    })
  })
}
function teaSet(){
  at(-.599,0,-2.734,0,()=>{
    rug(0,0,2.428,2.373,.007,true)
    for(const s of sides)for(const t of sides){
      turn(s*.789,0,t*.336,[[.035,.01],[.051,.05],[.027,.331],[.053,.464],[.038,.521],[.057,.623],[.067,.733]],walnut,12)
    }
    box(0,.672,0,1.663,.148,.693,walnut)
    soft(0,.78,0,1.869,.102,.923,teak,.026)
    box(-.083,.835,0,.289,.008,.916,0xf4d793)
    bouquet(-.096,.843,0,.246)
    for(const s of sides){
      const x=.56*s,z=.195*s
      chair(s*.463,.012,s*.806,PI/2+s*1.605,s>0?0x395246:0x8e4831)
      chair(-s*.463,.012,s*.83,PI/2+s*1.53,s>0?0x435e50:0x72522c)
      cyl(x,.849,z,.131,.015,0xede2cc)
      turn(x,.854,z,[[.023,0],[.062,.01],[.085,.104],[.079,.11],[.068,.101],[.059,.061]],ceramic(0xf3debc),24)
      ring(x,.957,z,.084,.004,brass)
      cyl(x,.939,z,.073,.004,0x803c16)
      ring(x+s*.095,.913,z,.039,.008,ivory,[0,0,0])
    }
    const porcelain=ceramic(0xc2d5c5)
    orb(-.51,.974,.123,.127,.123,.127,porcelain)
    cyl(-.51,1.098,.123,.082,.035,porcelain,.058)
    orb(-.51,1.14,.123,.028,.03,.028,brass)
    ring(-.64,.994,.123,.083,.016,porcelain,[0,0,0])
    rod([-.433,.945,.128],[-.319,1.082,.128],.05,porcelain,.019)
  })
  tiffany(-.599,-2.734)
}
export function parlour(){
  layer('Parlour',()=>{
    fireplace()
    teaSet()
    curtains(-1.122,.414,-4.216,2.763,2.378,0,true)
    curtains(-3.676,.686,-3.372,1.181,2.147,PI/2,true)
    dresser(-1.229,0,-4.074,2.568,.729,.491)
    vase(-2.207,.737,-4.051,.236,0x648684)
    lamp(-.223,.735,-4.118,.579)
    books(-1.579,.734,-3.934,.61,.231)
    lamp(-3.104,.024,-3.947,1.52)
    chair(-2.704,0,-3.006,1.084,0x4d733d,1.217)
    bookcase(-1.467,0,-.976,2.117,2.839,PI,7)
    pot(2.715,0,-4.053,.192)
    bookcase(3.656,0,-3.774,.84,1.124,-PI/2,3)
    vase(3.649,1.155,-3.761,.244,0xe7e4d1)
  })
}
