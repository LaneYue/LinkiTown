import {T,PI,sides,at,box,soft,cyl,rod,beam,orb,tube,profile,put,turn,tint} from './draw.js'
import {wood,oak,pine,teak,walnut,ebony,brass,metal,ivory,black} from './materials.js'

// Lower bout to scroll runs along local +Y. One shape drives the ribs, plates and moulds.
const dark=0x211919
const contour=[
  [0,.354],[.029,.353],[.065,.34],[.081,.311],[.078,.276],[.065,.251],
  [.072,.236],[.058,.236],[.052,.225],[.051,.207],[.054,.186],[.063,.176],
  [.081,.174],[.079,.161],[.098,.133],[.104,.098],[.098,.053],[.079,.022],[.039,.005],[0,0]
]
const curve=new T.CatmullRomCurve3(contour.map(([x,y])=>new T.Vector3(x,y,0)))
const half=curve.getPoints(36).map(p=>[p.x,p.y])
const shape=half.concat(half.slice(1,-1).reverse().map(([x,y])=>[-x,y]))
const plate=new T.ExtrudeGeometry(new T.Shape(shape.map(a=>new T.Vector2(...a))),{depth:1,bevelEnabled:false})
export function plateBlank(x,y,z,m=pine,scale=1){
  put(plate,x,y,z,scale,scale,.012,m)
}
function body(m,finished){
  put(plate,0,0,-.016,.974,1,.032,m)
  for(const side of sides){
    const z=.017*side
    put(plate,0,0,z-.0025,1,1,.005,tint(m,1.12))
    if(finished){
      const pts=shape.map(([x,y])=>[x*.948,(y-.177)*.978+.177,side*.0202])
      tube(pts,.0013,0x5b2d19,72,true,4)
    }
  }
}
export function instrument(x,y,z,rotation=0,scale=1,finish=0xb25920,complete=true){
  const maple=wood(finish)
  at(x,y,z,rotation,()=>{
    body(maple,complete)
    // Fingerboard, scroll and the neck of an instrument hanging from its heel.
    rod([0,.329,-.005],[0,.502,.008],.018,maple,.014,10)
    box(0,.514,.002,.021,.064,.023,maple)
    orb(0,.565,0,.018,.026,.022,maple)
    for(const s of sides){
      cyl(.018*s,.567,.002,.014,.007,oak,.014,10,[0,0,PI/2])
      cyl(.022*s,.567,.002,.008,.004,walnut,.008,10,[0,0,PI/2])
    }
    if(!complete)return
    profile([[-.022,.222],[-.014,.491],[.014,.491],[.022,.222]],.033,.012,dark)
    profile([[-.007,.019],[-.014,.059],[-.024,.089],[.024,.089],[.014,.059],[.007,.019]],.035,.013,dark)
    orb(-.051,.033,.035,.042,.023,.006,dark,[0,0,-.32])
    for(let i=0;i<4;i++){
      const s=i%2?1:-1,y=.493+.016*i
      rod([0,y,.003],[.026*s,y,.003],.0036,dark)
      orb(s*.029,y,.003,.009,.007,.004,dark)
      const u=(i-1.5)*.0053
      rod([u*1.9,.073,.041],[u*1.9,.161,.052],.00066,metal(0xd3bda5),.00066,4)
      rod([u*1.9,.161,.052],[u,.494,.041],.0006,metal(0xded2bd),.0006,4)
    }
    box(0,.047,.042,.017,.005,.0024,brass)
    box(0,.159,.043,.043,.006,.019,ivory)
    for(const s of sides){
      rod([s*.017,.159,.019],[s*.014,.159,.048],.004,pine)
      const cut=[[.029,.205],[.026,.208],[.028,.211],[.037,.205],[.039,.186],[.047,.162],[.05,.151],[.047,.14],[.052,.138],[.055,.145]]
      tube(cut.map(([p,t])=>[s*p,t,.0202]),.00234,dark,18,false,5)
      for(const i of [0,9])orb(s*cut[i][0],cut[i][1],.02,.0048,.005,.0018,dark)
    }
  },scale)
}
export function cello(x,y,z,yaw){
  at(x,y,z,yaw,()=>{
    rod([0,0,.091],[0,.291,.05],.007,black)
    instrument(0,.185,.067,[-.192,0,0],2.302,0xb9652e)
    for(const s of sides){
      beam([0,.505,-.093],[s*.226,.025,-.201],.041,.049,walnut)
      rod([s*.134,.321,-.094],[s*.127,.265,.149],.016,walnut)
      rod([s*.229,.027,-.206],[s*.176,.028,.135],.018,ebony)
    }
    rod([.316,.039,.052],[.204,1.213,.025],.008,walnut)
    rod([.332,.036,.042],[.216,1.219,.021],.003,ivory)
  })
}
export function piano(x,y,z,yaw){
  at(x,y,z,yaw,()=>{
    const ivoryPanel=wood(0xe7d8b7)
    soft(0,.673,0,1.527,1.281,.431,ivoryPanel,.017)
    for(const s of sides){
      box(s*.719,.394,.276,.089,.773,.54,ivoryPanel)
      turn(s*.724,.042,.455,[[.042,0],[.047,.11],[.03,.46],[.052,.578],[.043,.673]],ivoryPanel,10)
      orb(s*.724,.042,.443,.048,.046,.046,brass)
      box(s*.729,.814,.29,.111,.124,.516,ivoryPanel)
    }
    box(0,1.13,.229,1.314,.287,.041,0xffebcf)
    soft(0,1.332,0,1.609,.062,.525,ivory,.013)
    box(0,.718,.368,1.451,.096,.371,ebony)
    for(let i=0;i<52;i++){
      const a=(i-25.5)*.0259
      box(a,.78,.39,.0246,.035,.253,0xfff9df)
      if(![1,4].includes(i%7)&&i<51)box(a+.0129,.811,.336,.014,.037,.138,0x241f1d)
    }
    box(0,.848,.265,1.371,.085,.038,teak)
    box(0,.957,.286,.675,.041,.121,brass)
    for(const i of [-1,0,1])box(i*.078,.084,.307,.055,.029,.195,brass)
    box(0,.119,.207,.345,.096,.064,ebony)
    for(const s of sides)box(.441*s,1.121,.252,.246,.009,.01,brass)
    box(0,.469,.948,.75,.086,.37,walnut)
    soft(0,.528,.95,.709,.101,.33,0x4d2929,.038)
    for(const s of sides)for(const t of sides)box(s*.306,.219,.948+t*.135,.046,.461,.046,walnut)
  })
}
