import {PI,cos,sin,sides,at,box,cyl,rod,orb,ring,tube,quad,turn,layer,tint,rnd,pick,around,profile} from './draw.js'
import {wood,ebony,walnut,teak,oak,pine,ivory,green,ceramic,metal,brass,black,iron,glow,art,lettering,print} from './materials.js'
import {low} from './house.js'
import {instrument,cello,piano,plateBlank} from './instruments.js'
import {stool,bookcase,books,drawer,vase,lamp,dresser,chair,landscape} from './furniture.js'
const steel=metal(0xbdc0b7)
function drill(x,y,z,kind=0){
  at(x,y,z,0,()=>{
    cyl(0,.041,0,.019,.094,kind%2?teak:oak,.023,10)
    cyl(0,.099,0,.022,.022,brass,.023,10)
    if(kind===0){
      rod([0,.116,0],[0,.244,0],.006,steel)
      box(0,.249,0,.016,.027,.008,steel)
    }else{
      box(0,.176,0,.022,.138,.009,steel)
      box(0,.24,0,kind===2?.032:.023,.037,.011,steel)
    }
  })
}
function hammer(x,y,z,angle=0){
  at(x,y,z,[0,0,angle],()=>{
    rod([0,0,0],[0,.33,0],.023,oak,.016)
    box(.013,.323,0,.154,.048,.052,iron)
    cyl(-.069,.323,0,.037,.045,steel,.024,10,[0,0,PI/2])
    box(.083,.337,0,.087,.017,.052,black,[0,0,-.16])
  })
}
function pegboard(x){
  at(x,0,0,0,()=>{
    box(0,1.766,.033,2.211,1.272,.083,teak)
    for(let j=0;j<11;j++)box((j-5)*.193,1.733,.082,.191,1.233,.031,tint(wood(0xb2703c),.823+.289*rnd()))
    for(const s of sides){
      box(s*1.094,1.735,.162,.061,1.265,.249,walnut)
      box(0,1.735+s*.625,.16,2.236,.063,.226,walnut)
    }
    box(0,1.857,.125,2.136,.046,.061,walnut)
    box(0,1.43,.119,2.132,.059,.047,walnut)
    for(let i=0;i<11;i++){
      const u=.437+i*.055
      at(u,1.257,.169,0,()=>drill(0,0,0,i%3),.86+rnd()*.58)
      cyl(u,1.457,.188,.01,.066,brass,.01,6,[PI/2,0,0])
    }
    box(.705,1.357,.214,.614,.031,.024,oak)
    for(let k=0;k<3;k++)hammer(-.891+.182*k,1.49,.18,(k-1)*.067)
    // Coping saw, dividers, brass square, three arched profile gauges.
    rod([-.169,1.304,.18],[-.095,1.734,.163],.009,steel)
    rod([-.008,1.304,.18],[-.095,1.734,.163],.009,steel)
    orb(-.095,1.709,.193,.021,.024,.013,brass)
    box(.147,1.585,.181,.04,.458,.019,steel)
    box(.218,1.369,.182,.185,.056,.024,brass)
    for(let i=0;i<3;i++){
      const u=-.952+i*.143
      tube([[u,1.885,.164],[u,2.151,.164],[u+.048,2.206,.164],[u+.092,2.168,.164],[u+.092,1.89,.164]],.016,ivory,14)
    }
    for(let j=0;j<6;j++){
      box(.564+j*.077,2.067,.176,.04,.306+.09*rnd(),.029,j%3===0?steel:walnut)
      for(let k=0;k<2;k++)box(.564+j*.077,2.146+k*.04,.195,.041,.009,.007,brass)
    }
    for(let j=0;j<4;j++){
      const a=-.947+.104*j
      cyl(a,1.387,.179,.026,.389,teak,.017,8)
      box(a+.022,1.241,.182,.095,.032,.039,iron)
    }
    tube([[.091,2.277,.187],[.081,1.963,.187],[.31,1.923,.187],[.386,2.219,.187]],.012,iron)
    rod([.083,2.216,.187],[.388,2.215,.187],.004,steel)
    rod([.342,2.217,.187],[.471,2.216,.187],.028,walnut)
    for(let j=0;j<8;j++)box(-.451+j*.062,2.091,.177,.026,.209+.148*rnd(),.037,oak)
    box(-.241,2.081,.214,.527,.027,.028,walnut)
    for(let j=0;j<9;j++){
      const u=-.943+j*.231
      if(j%2){
        cyl(u,1.212,.188,.058,.159,pick([0x414741,0xa04b1e,0xe5c480,0x5a4129]))
        cyl(u,1.283,.188,.06,.033,brass)
      }else{
        box(u,1.161,.171,.184,.05,.071,teak)
        box(u,1.21,.154,.044,.067,.064,iron,[0,0,.35])
      }
    }
    rod([0,2.467,.018],[0,2.467,.484],.014,black)
    cyl(0,2.388,.473,.174,.131,black,.052)
    cyl(0,2.319,.473,.145,.013,glow)
  })
}
function planeTool(x,y,z,yaw=0){
  at(x,y,z,yaw,()=>{
    box(0,.028,0,.227,.056,.071,oak)
    box(-.012,.067,0,.019,.107,.068,iron,[0,0,-.45])
    rod([.066,.031,0],[.082,.119,0],.024,walnut)
    orb(-.078,.067,0,.031,.026,.03,teak)
  })
}
function worklamp(x,z,s){
  at(x,.931,z,0,()=>{
    const red=ceramic(s===1?0xe1deb5:0xb6351b)
    for(const px of sides){
      rod([.01,.034,px*.029],[.238*s,.519,px*.029],.011,iron)
      rod([.238*s,.519,px*.029],[-.19*s,.873,px*.029],.011,steel)
    }
    for(const [a,b] of [[0,.039],[.238,.519],[-.19,.873]])cyl(a*s,b,0,.035,.109,black,.035,12,[PI/2,0,0])
    cyl(0,.012,0,.084,.031,black)
    at(-.19*s,.859,0,[0,0,-s*.44],()=>{
      cyl(0,-.057,0,.058,.112,red,.049)
      cyl(0,-.172,0,.149,.129,red,.061,24)
      cyl(0,-.237,0,.136,.011,glow)
      orb(0,-.241,0,.044,.049,.044,glow)
    })
  })
}
function table(side){
  const x=side*1.488
  pegboard(x)
  at(x,0,0,0,()=>{
    const maple=wood(0xdfac6a)
    for(const s of sides)for(const z of [.158,.829]){
      box(s*.966,.446,z,.125,.881,.123,oak)
      box(s*.966,.038,z,.135,.072,.133,walnut)
    }
    box(0,.254,.236,1.985,.121,.105,teak)
    for(let i=0;i<5;i++)box(0,.861,.107+i*.183,2.234,.149,.181,tint(maple,.869+.176*rnd()))
    for(let i=0;i<13;i++)cyl(i*.148-.923,.936,.776,.012,.003,walnut,.012,9)
    box(.486,.48,.454,.841,.681,.741,walnut)
    for(let j=0;j<5;j++)for(let k=0;k<3;k++){
      const xx=.232+k*.257,y=.229+.126*j
      drawer(xx,y,.828,.24,.116,teak)
      box(xx+.072,y,.873,.058,.023,.009,0xf3d9a3)
    }
    box(-.698,.813,.982,.435,.128,.141,teak)
    cyl(-.697,.802,1.105,.053,.157,iron,.06,16,[PI/2,0,0])
    rod([-.863,.681,1.128],[-.531,.923,1.128],.016,black)
    for(const s of sides)orb(-.697+.174*s,.802+s*.127,1.128,.031,.032,.03,brass)
    for(const s of sides)cyl(-.697+.161*s,.824,1.058,.019,.037,brass,.018,10,[PI/2,0,0])
    const diagram=art('Luthier drawing',512,384,(c,w,h)=>{
      c.fillStyle='#efe5ca';c.fillRect(0,0,w,h)
      c.strokeStyle='#547d8047';c.lineWidth=1
      for(let i=0;i<w;i+=19){c.beginPath();c.moveTo(i,0);c.lineTo(i,h);c.moveTo(0,i);c.lineTo(w,i);c.stroke()}
      c.strokeStyle='#734733';c.lineWidth=2
      for(const s of sides){
        c.save();c.translate(259,198);c.scale(s,1);c.beginPath();c.moveTo(0,174)
        c.bezierCurveTo(132,174,101,34,60,24);c.bezierCurveTo(34,22,37,-55,73,-60)
        c.bezierCurveTo(108,-125,63,-162,0,-162);c.stroke();c.restore()
      }
      lettering(c,'FORMA',84,40,21,'#4a3521')
    })
    at(-.225,.941,.572,-.084,()=>quad(0,0,0,.841,.593,diagram,[-PI/2,0,0]))
    if(side===-1){
      at(-.388,.959,.519,[-PI/2,0,.369],()=>plateBlank(0,-.189,0,pine))
      planeTool(.381,.938,.632,-.665)
      for(let j=0;j<6;j++)rod([-.007+.034*j,.95,.441],[.05+.031*j,.951,.684],.0088,j%2?ebony:oak)
    }else{
      instrument(-.171,.97,.615,[-PI/2,0,-.671],.951,0xb66329,false)
      box(.63,.962,.513,.347,.053,.257,oak,.315)
      box(.63,.994,.513,.33,.014,.244,0xfff1dc,.315)
      planeTool(-.789,.938,.519,.5)
    }
    worklamp(-.756*side,.425,side)
    const sx=side===1?-.376:-.259
    stool(sx,0,1.359,.576)
    for(let j=0;j<16;j++){
      const xx=-.846+j*.113
      if(j%3===0){
        cyl(xx,2.529,.116,.041,.241,pick([0x925123,0x6e381d,0xbb7928,0x4a666c]))
        cyl(xx,2.679,.116,.022,.072,brass)
      }
    }
  })
}
function workshopWall(){
  // Pair of maple benches on the west wall. Dense fittings never enter the stair opening.
  at(-3.801,0,-.14,PI/2,()=>{
    for(const side of sides)table(side)
    box(0,1.772,.087,.689,1.291,.043,green)
    for(const s of sides){
      box(.354*s,1.774,.118,.033,1.331,.052,pine)
      box(0,1.771+.654*s,.118,.739,.029,.057,pine)
      for(const t of sides){
        const x=s*.161,y=1.563+t*.282
        plateBlank(x,y,.119,ivory,1.097)
        for(const yy of [y+.073,y+.313])cyl(x,yy,.145,.023,.019,black,.023,8,[PI/2,0,0])
        box(x,y+.187,.136,.022,.117,.012,walnut)
      }
    }
    for(const yy of [2.447,2.861])box(0,yy,.109,5.498,.042,.394,walnut)
    for(let i=0;i<7;i++)plateBlank(-.962+i*.259,2.46,.169,tint(pine,.694+.318*rnd()))
    for(const s of sides){
      for(let i=0;i<3;i++){
        box(s*(1.111+.317*i),2.544,.146,.292,.161,.271,teak)
        box(s*(1.111+.317*i),2.536,.285,.132,.056,.015,0xe8d8b3)
      }
    }
    rod([-2.803,2.65,1.228],[2.815,2.65,1.228],.019,iron)
    for(const u of [-2.672,-.022,2.635])rod([u,2.652,1.228],[u,3.147,1.228],.012,iron)
    const finishes=[0x984312,0xbf6627,0xcf812b,0xe8a544,0x974219,0xc17531]
    for(let j=0;j<6;j++){
      const x=-2.278+j*.901,py=1.873+.091*sin(j*2.15)
      const complete=j===0||j===4
      const top=py+.577
      tube([[x-.011,top-.034,1.221],[x-.017,2.599,1.211],[x,2.708,1.231],[x+.032,2.689,1.254],[x+.024,top+.015,1.227]],.0048,brass,10)
      instrument(x,py,1.232,[0,(j===3?PI:0)+.31*sin(j*4.4),.038*cos(j)],1,finishes[j],complete)
    }
    bookcase(-3.282,0,.242,1.025,2.103,0,4)
    bookcase(3.176,0,.206,.889,1.984,0,4)
    cello(-3.056,0,.984,.621)
    for(const x of [-.481,.219]){
      cyl(x,.166,.464,.14,.331,metal(0x797963),.174,20)
      ring(x,.327,.464,.174,.013,iron)
      cyl(x,.301,.464,.144,.021,0x9a8564)
    }
  })
  for(let j=0;j<273;j++){
    const x=-3.174+1.893*rnd(),z=(rnd()-.488)*4.824
    box(x,.009,z,.004+rnd()*.022,.006,.021+rnd()*.049,pick([0xc38a49,0xeac688,0xe1ab69]),rnd()*6)
  }
}

function draftingStand(x,y,z,yaw){
  at(x,y,z,yaw,()=>{
    around(3,a=>rod([0,.256,0],[sin(a)*.303,.016,cos(a)*.303],.011,black))
    cyl(0,.563,0,.015,1.063,iron)
    at(0,1.124,0,[-.345,0,0],()=>{
      box(0,0,0,.542,.35,.022,walnut)
      box(0,-.173,.034,.589,.024,.093,ebony)
      for(const s of sides){
        box(.119*s,-.008,.021,.23,.31,.012,0xffedc9)
        plateBlank(.121*s,-.098,.022,teak,.529)
        for(const v of sides)box(.119*s,v*.124,.029,.184,.002,.001,0x514538)
      }
    })
  })
}
function repair(){
  piano(.834,0,4.041,PI)
  at(1.1,0,4.024,PI,()=>{
    lamp(-.25,1.365,.02,.436)
    vase(.321,1.37,0,.223,0x577773)
    landscape(.271,2.151,-.277,1.203,.652)
  })
  at(-1.369,0,3.883,PI,()=>{
    dresser(0,0,0,2.193,.78,.717)
    box(0,.856,0,2.33,.086,.826,pine)
    stool(.462,0,.836,.52)
    lamp(-.847,.907,.043,.514,true)
    for(let i=-2;i<=2;i++){
      at(.31*i+.081,0,-.364,0,()=>{
        if(i%2===0)instrument(0,1.53,.065,0,1.14,0xac5022,false)
        else plateBlank(0,1.54,.054,pine,1.1)
      })
    }
    for(let i=0;i<5;i++)plateBlank(i*.251-.55,.967,-.233,pine,.682)
    for(let i=0;i<5;i++)box(.396,.924+i*.061,.194,.428,.057,.227,[0x71342b,0x455856,0x755537][i%3],.22*i)
    box(0,2.32,-.202,2.524,.069,.423,teak)
    books(-.936,2.355,.008,.94,.319)
    box(.535,2.489,-.163,.684,.241,.312,teak)
    quad(0,1.351,-.419,1.686,.14,print('Atelier sign','弦 楽 器　修 理 工 房','#3a4740','#fff2c9',992,84))
  })
  // The underside of the flight is used for finish and repairs, with the tall end by the window.
  at(3.268,0,-1.298,-PI/2,()=>{
    dresser(0,0,0,1.593,.781,.703)
    box(0,.823,0,1.778,.079,.754,oak)
    stool(.216,0,.756,.531)
    worklamp(-.529,.057,-1)
    for(let i=0;i<9;i++){
      const u=.202+i*.064
      cyl(u,.94,-.154,.029,.158,pick([0x614229,0xab592a,0x51351a,0x855422]))
      cyl(u,1.032,-.154,.022,.047,brass)
      box(u,.94,-.121,.041,.062,.003,ivory)
    }
    planeTool(.468,.878,.196,-.467)
    at(.02,.871,.111,[-PI/2,0,1.055],()=>plateBlank(0,-.182,0,pine))
    for(let i=0;i<9;i++){
      const x=.911+.094*i
      box(x,.508+.12*sin(i),-.234,.09,1.048+.248*sin(i),.069,tint(pine,.56+rnd()*.414),[-.22,0,-.06])
    }
  })
  cello(1.874,0,-.718,-.727)
  draftingStand(1.247,.012,-.406,-.891)
  stool(.612,0,.182,.437)
  chair(-.598,0,3.092,PI-.48,0x636635)
  for(const s of sides){
    at(.612+s*1.171,1.763,-4.265,0,()=>{
      box(0,0,0,.099,.265,.12,iron)
      orb(0,.034,.104,.081,.129,.078,glow)
    })
  }
  for(const [x,z] of [[-.521,-1.24],[.29,2.217],[2.36,3.204]]){
    cyl(x,2.756,z,.013,.583,black)
    turn(x,2.263,z,[[.214,0],[.213,.019],[.069,.128],[.05,.187],[.029,.203]],green)
    orb(x,2.296,z,.076,.096,.076,glow)
  }
}
export function atelier(){
  layer('Luthier',()=>at(0,low,0,0,workshopWall))
  layer('MusicRoom',()=>at(0,low,0,0,repair))
}
