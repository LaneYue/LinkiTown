import {T,PI,tau,cos,sin,sides,at,box,rod,beam,cyl,orb,turn,ring,tube,quad,profile,layer,tint,rnd,put,soft} from './draw.js'
import {pot} from './plants.js'
import {cityBike} from '../../src/tsukimi/bike.js'
import {F} from './house.js'
import {wood,rock,ivory,cream,snow,green,teak,walnut,ebony,black,iron,brass,glow,print,art,lettering} from './materials.js'

function insignia(){
  const plaque=art('Armillary emblem',512,384,(c,w,h)=>{
    c.fillStyle='#193e38';c.fillRect(0,0,w,h)
    c.strokeStyle='#dfb76e';c.lineWidth=6
    c.beginPath();c.roundRect(12,12,w-24,h-24,45);c.stroke()
    c.translate(256,171)
    for(let i=0;i<14;i++){
      c.rotate(tau/14);c.beginPath();c.moveTo(0,111);c.lineTo(0,i%2?122:146);c.stroke()
    }
    c.fillStyle='#427e8b';c.beginPath();c.arc(0,0,106,0,tau);c.fill();c.stroke()
    c.lineWidth=4
    for(const a of [0,.51,1.04]){
      c.beginPath();c.ellipse(0,0,106,35,a*Math.PI,0,tau);c.stroke()
    }
    c.lineWidth=10;c.beginPath();c.ellipse(0,0,190,38,-.36,0,tau);c.stroke()
    for(const s of sides){
      c.fillStyle='#f4d99f';c.beginPath();c.arc(173*s,85*s,12,0,tau);c.fill()
    }
    lettering(c,'地 球 屋',0,147,58,'#fce6b2')
  })
  box(0,7.134,.055,1.067,.816,.114,walnut)
  quad(0,7.134,.118,1.038,.794,plaque)
  const scroll=art('Lime sgraffito',512,768,(c)=>{
    c.strokeStyle='#ffeac1';c.lineWidth=6;c.lineCap='round'
    c.beginPath();c.moveTo(3,60);c.lineTo(364,60);c.lineTo(364,458)
    c.bezierCurveTo(359,530,317,531,326,471);c.bezierCurveTo(333,421,423,461,420,542)
    c.bezierCurveTo(419,603,355,600,326,639);c.bezierCurveTo(263,727,409,778,425,680)
    c.bezierCurveTo(431,638,381,604,358,648);c.bezierCurveTo(349,673,385,687,393,664)
    c.moveTo(318,675);c.bezierCurveTo(311,622,279,533,187,535)
    c.bezierCurveTo(78,536,129,681,194,630);c.bezierCurveTo(228,592,174,569,165,593)
    c.moveTo(112,650);c.bezierCurveTo(62,693,37,627,17,684)
    c.moveTo(444,682);c.quadraticCurveTo(483,615,501,681);c.stroke()
    c.lineWidth=2.7
    for(let i=0;i<5;i++){
      c.beginPath();c.moveTo(35,82);c.lineTo(97+i*54,451-i*51);c.stroke()
      c.fillStyle='#ffedc9';c.fillRect(91+i*54,446-i*51,10,10)
    }
  },{alphaTest:.32})
  for(const s of sides)quad(s*1.688,5.149,.01,1.523,2.707,scroll,s<0?PI:0)
  box(0,3.557,.051,8.165,.221,.137,ebony)
  const tile=art('Glass inlay',1024,48,c=>{
    c.fillStyle='#4d4034';c.fillRect(0,0,1024,48)
    for(let j=0;j<51;j++){
      c.fillStyle=['#ecd79c','#4a9d98','#d67743','#b49861','#c6d6ad'][j%5]
      c.fillRect(2+j*20,8+5*sin(j),14,27)
    }
  })
  quad(0,3.555,.123,8.15,.152,tile)
  box(1.242,1.779,.077,.54,.417,.082,walnut)
  quad(1.242,1.779,.122,.489,.357,print('Name plate','地球屋','#f0dbb2','#443023',360,242))
}
function balustrade(){
  const point=t=>[1.482*sin(t),.036+.873*cos(t)]
  for(const [y,h,a,d,m] of [[3.482,.198,1.527,.925,snow],[3.35,.091,1.445,.85,cream],[3.59,.062,1.562,.942,ivory]]){
    putHalf(y,h,a,d,m)
  }
  function putHalf(y,h,a,d,m){
    const pts=Array.from({length:39},(_,i)=>[a*sin(PI*i/38-PI/2),-d*cos(PI*i/38-PI/2)])
    at(0,y,0,[PI/2,0,0],()=>profile(pts.map(([x,z])=>[x,-z]),0,h,m))
  }
  const ts=Array.from({length:14},(_,i)=>i*PI/13-PI/2)
  const pts=ts.map(point)
  for(const [x,z] of pts){
    turn(x,3.602,z,[[.085,0],[.088,.066],[.057,.099],[.076,.135],[.083,.187],[.055,.299],[.036,.51],[.042,.59],[.076,.635],[.078,.689],[.061,.712]],snow,12)
    cyl(x,4.33,z,.086,.078,ivory)
  }
  for(const [y,r] of [[4.39,.076],[4.442,.039],[3.616,.044]])tube(pts.map(([x,z])=>[x,y,z]),r,ivory,40,false,10)
}
function awning(x,w,y,depth){
  at(x,y,.081,0,()=>{
    const angle=.281
    box(0,.087,0,w+.059,.087,.188,teak)
    for(let i=0;i<7;i++){
      box((i-3)*w/7,-.054,depth*.482,w/7+.001,.041,depth+.016,i%2?0xe8cd9b:0xf6dfae,[angle,0,0])
    }
    box(0,-.08-depth*.14,depth*.963,w,.077,.037,0xe6c99a)
    for(const s of sides){
      const X=s*(w*.5-.047)
      rod([X,-.697,0],[X,-.072-depth*.167,depth*.95],.012,iron)
      rod([X,.111,0],[X,-.072-depth*.167,depth*.96],.014,iron)
      cyl(X,-.698,0,.043,.048,brass,.043,8,[PI/2,0,0])
    }
  })
}
export function lantern(x,y,z,s=1){
  at(x,y,z,0,()=>{
    box(0,.09,0,.084,.306,.077,black)
    tube([[0,.106,0],[0,.246,.146],[0,.239,.28],[0,.155,.288]],.021,iron)
    cyl(0,.017,.283,.078,.242,glow,.121,6)
    cyl(0,.18,.283,.163,.121,black,.022,6)
    cyl(0,-.134,.283,.054,.064,iron,.12,6)
    orb(0,-.191,.283,.027,.054,.027,brass)
    for(let i=0;i<6;i++){
      const a=i*PI/3
      rod([.08*sin(a),-.104,.283+.08*cos(a)],[.127*sin(a),.15,.283+.127*cos(a)],.008,black)
    }
  },s)
}
function portals(){
  // A separate arch set back from the entry stoop, flush with the upper path.
  at(-6.046,-.18,F-.29,0,()=>{
    const points=Array.from({length:29},(_,i)=>[-1.386*cos(i*PI/28),1.421+1.199*sin(i*PI/28)])
    profile([[-1.394,3.02],...points,[1.394,3.02]],0,.25,cream)
    for(const s of sides)box(s*1.675,1.51,0,.573,3.02,.277,cream)
    for(let j=0;j<20;j++){
      const x=(j-9.5)*.136,h=1.412+1.176*Math.sqrt(1-(x/1.376)**2)
      box(x,(h+.028)/2,0,.132,h-.028,.109,tint(green,.79+.29*rnd()))
    }
    for(let j=0;j<28;j++){
      const [x,y]=points[j],[u,v]=points[j+1]
      beam([x,y,.121],[u,v,.121],.108,.067,snow)
    }
    for(const s of sides){
      for(const y of [.354,1.486]){
        box(s*1.005,y,.076,.715,.056,.047,black)
        cyl(s*1.32,y,.129,.044,.248,black)
        for(const v of sides)rod([s*.656,y,.094],[s*.789,y+v*.098,.095],.024,black)
      }
      box(s*.038,1.122,.076,.052,2.197,.066,walnut)
      ring(.137*s,1.017,.156,.075,.016,brass,[0,0,0])
      orb(.137*s,1.095,.129,.049,.051,.054,brass)
    }
    box(0,3.019,0,4.032,.076,.391,walnut)
    for(let i=-10;i<=10;i++)cyl(i*.19,3.09,0,.102,.474,tint(rock(0xca693f),.84+.3*rnd()),.099,10,[PI/2,0,0])
  })
  at(4.73,-.18,F-.344,0,()=>{
    box(0,1.986,0,1.322,1.083,.24,cream)
    for(let i=-4;i<=4;i++)box(.136*i,.747,0,.131,1.46,.146,green)
    box(.733,1.254,0,.293,2.525,.392,cream)
    box(.01,2.573,0,1.789,.136,.534,rock(0x987054))
    box(.41,.821,.084,.128,.045,.073,brass)
  })
}
export function entrance(){
  layer('Porch',()=>{
    at(0,0,F,0,()=>{
      layer("GableTrim",()=>{insignia();balustrade()})
      awning(0,2.843,3.178,.816)
      for(const s of sides)awning(s*2.58,1.243,3.188,.591)
      lantern(1.234,2.467,.038,.93)
      box(0,-.106,.562,8.45,.165,1.184,rock(0x95654c))
      for(let i=-12;i<=12;i++)for(let j=0;j<3;j++)box(.336*i,-.033,.19+.376*j,.332,.059,.372,tint(rock(0xc3926f),.866+rnd()*.21))
      for(let i=-4;i<=4;i++)box(i*.378,-.127,1.299,.375,.095,.324,rock(0xcea57f))
      quad(0,.002,.401,1.513,.651,print('Doormat','BIENVENUE','#95623f','#482d22'),[-PI/2,0,0])
    })
    layer('Gate',portals)
    dressing()
  })
}

function dressing(){
  const flowers=[0xffd9c5,0xff91a0,0xe9515e,0xffecca]
  pot(-1.328,0,F+.584,.346,flowers,true)
  pot(-2.019,0,F+.328,.155,0xe4d1ee)
  pot(3.82,0,F+.367,.202,flowers)
  pot(-3.742,0,F+.39,.296,0)
  pot(3.46,0,F+.611,.163,0xddbf79)
  layer('GableTrim',()=>{
    for(let i=-2;i<=2;i++)pot(.412*i,3.615,F+.411,.192,flowers)
  })
  at(1.335,0,F+.486,-.365,()=>{
    const blue=wood(0x5d97a7)
    soft(0,.464,0,.485,.065,.432,blue)
    for(const s of sides){
      for(const v of sides)rod([s*.215,.009,v*.193],[s*.171,.45,v*.138],.019,blue,.025)
      rod([.189*s,.16,-.166],[.189*s,.16,.166],.014,blue)
      rod([s*.174,.43,-.164],[s*.215,1.139,-.274],.024,blue)
    }
    for(let j=-2;j<=2;j++)rod([j*.052,.48,-.163],[j*.062,1.063,-.267],.014,blue)
    soft(0,1.075,-.266,.474,.125,.046,blue,.019,[-.136,0,0])
  })
  at(2.909,-.18,F+1.68,PI-.19,()=>{
    const steel=0xb5bcc1,metal=0x7a7e87
    cityBike({T,shape:(g,x,y,z,w,h,d,c,outline,r)=>put(g,x,y,z,w,h,d,c,r),
      box:(...a)=>box(...a.slice(0,7)),rod:(x,y,z,X,Y,Z,r,m)=>rod([x,y,z],[X,Y,Z],r,m),
      cyl,ball:new T.IcosahedronGeometry(1,1),dark:0x25242a,steel,metal,coffee:0x74412a,
      local:(_x,_y,_z,_a,draw)=>draw(),shade(){}},0,0,0,0x4b7984)
    for(let i=1;i<=6;i++)for(const s of sides){
      const t=i/7,w=.13+t*.03,d=.155+t*.039,y=.754+t*.242
      rod([.661-w,y,s*d],[.661+w,y,s*d],.003,metal)
      rod([.661+s*w,y,-d],[.661+s*w,y,d],.003,metal)
    }
    rod([-.43,.321,.031],[-.569,.009,.228],.012,black)
    for(let j=-1;j<=1;j++)rod([-.716,.741,.084*j],[-.222,.741,.084*j],.009,iron)
    for(const s of sides)rod([-.539,.336,s*.04],[-.619,.743,s*.08],.009,iron)
    for(let k=0;k<4;k++)soft(-.543,.783+.022*k,.008,.296,.052,.247,0xe5a339,.022,[.054,.11*k,.042])
    for(let k=0;k<6;k++)rod([-.65+k*.037,.829,-.116],[-.663+k*.037,.57+sin(k)*.037,-.13],.046,k%2?0xd79631:0xe9b445,.036)
  })
  layer('UpperBalcony',()=>{
    at(2.422,2.163,-F,PI,()=>lantern(0,0,0,.817))
    pot(-2.77,0,-5.944,.278,flowers,true)
    pot(-2.234,0,-6.043,.174,0xe2dbd8)
    pot(3.38,0,-5.208,.267)
  })
  layer('LowerBalcony',()=>{
    at(-.217,-1.313,-F,PI,()=>lantern(0,0,0,.827))
    pot(-3.26,-3.42,-6.374,.289,0xb27e9d)
    pot(2.917,-3.42,-6.488,.191,0xffd749)
  })
}
