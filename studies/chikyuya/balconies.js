import {PI,sides,at,box,beam,cyl,layer,tint,rnd} from './draw.js'
import {F,low,windowFrame} from './house.js'
import {walnut,teak,oak,ebony,wood,brass,ivory,roof,rock,iron,metal} from './materials.js'

function railing(a,b,y,z){
  const length=b-a
  for(const dy of [.091,.924])box((a+b)/2,y+dy,z,length,.075,.102,walnut)
  box((a+b)/2,y+.995,z,length,.076,.161,teak)
  const n=Math.round(length/.194)
  for(let i=0;i<n;i++)box(a+(i+.5)*length/n,y+.50,z,.063,.868,.084,tint(teak,.79+.31*rnd()))
}
function deck(y,depth,l,r,studio){
  const n=Math.ceil(depth/.143),d=depth/n,z=-F-depth
  for(let i=0;i<n;i++)box((l+r)/2,y-.04,-F-(i+.5)*d,r-l,.066,d-.005,tint(wood(0x946041),.79+.33*rnd()))
  const beams=Math.ceil((r-l)/.59)
  for(let i=0;i<=beams;i++)box(l+.07+(r-l-.14)*i/beams,y-.171,-F-depth/2,.134,.236,depth,walnut)
  box((l+r)/2,y-.167,z,r-l+.155,.296,.162,teak)
  box((l+r)/2,y-.067,z-.087,r-l+.155,.049,.03,oak)
  const stops=studio?[-6.37,-4.069,-1.374,1.374,4.069]:[-4.069,-1.374,1.374,4.069]
  const start=studio? -4.1:l
  const postZ=z+.049
  railing(start,r,y,postZ)
  for(const s of sides){
    if(studio&&s<0)continue
    at(s>0?r-.065:l+.065,y,z+.04,-PI/2,()=>railing(0,depth-.04,0,0))
  }
  for(const x of stops){
    box(x,y+.492,postZ,.138,1.08,.148,walnut)
    box(x,y+1.024,postZ,.166,.085,.172,teak)
    if(studio){
      const foot=-6.42
      box(x,(y-.31+foot)/2,postZ,.244,y-.31-foot,.256,walnut)
      box(x,-5.976,postZ,.405,.801,.424,rock(0xafa28a))
      for(const s of sides)if(x+s*.8>l&&x+s*.8<r)beam([x,y-1.22,postZ],[x+.81*s,y-.276,postZ],.151,.195,teak)
      beam([x,y-1.575,postZ],[x,y-.276,postZ+1.187],.136,.198,teak)
    }else{
      box(x,low/2-.126,postZ,.181,-low-.254,.193,walnut)
      for(const s of sides)if(x+s*.73>l&&x+s*.73<r)beam([x,-.985,postZ],[x+s*.613,-.302,postZ],.137,.124,teak)
    }
  }
}
function dryingRoom(){
  // Small glazed annex hung from the western end of the lower gallery.
  const x=-5.258,z=-5.723
  at(x,low,z,0,()=>{
    for(const [px,pz,r,len] of [[0,-1.115,PI,2.26],[-1.142,0,-PI/2,2.19],[0,1.07,0,2.262],[1.127,0,PI/2,2.19]]){
      at(px,0,pz,r,()=>{
        if(r!==PI/2){
          box(0,.511,0,len,1.023,.146,walnut)
          for(let i=0;i<19;i++)box(len*((i+.5)/19-.5),.495,.067,len/19-.007,.987,.045,tint(teak,.78+.42*rnd()))
          windowFrame(0,1,len,1.212,ivory,6,3)
        }else{
          box(len/2-.318,1.11,0,.636,2.22,.095,teak)
          windowFrame(-len/2+.205,1,.41,1.2,ivory,1,3)
          box(-len/2+.205,.5,0,.41,1,.131,walnut)
          box(0,2.138,0,2.22,.182,.171,walnut)
        }
        box(0,2.282,0,len+.18,.177,.151,ebony)
      })
    }
    box(0,2.421,0,2.675,.135,2.616,roof,[-.109,0,0])
    for(let j=-4;j<=4;j++)box(j*.315,2.497,0,.032,.044,2.634,iron,[-.109,0,0])
    cyl(-.71,2.79,.319,.079,3.23,metal(0xbebeb4))
    cyl(-.71,4.405,.319,.12,.075,iron)
    cyl(-.71,4.535,.319,.187,.17,iron,.015)
    box(0,.454,.678,1.98,.91,.632,teak)
    for(let j=0;j<21;j++){
      const h=.13+.16*rnd()
      const x=-.82+(j%7)*.254,z=.414+.169*Math.floor(j/7)
      cyl(x,.91+h/2,z,.059,h,[0x82431b,0x44665f,0x90805a][j%3])
      cyl(x,.917+h,z,.049,.041,brass)
    }
  })
}
function bench(x,y,z,width){
  at(x,y,z,PI/2,()=>{
    for(let j=-2;j<=2;j++)box(0,.46,j*.101,width,.058,.09,teak)
    for(let j=0;j<4;j++)box(0,.618+j*.115,-.239-j*.022,width,.094,.048,teak,[-.16,0,0])
    for(const s of sides){
      for(const t of sides)beam([s*width*.374,0,t*.221],[s*width*.374,.447,t*.179],.065,.065,walnut)
      beam([s*width*.374,.417,-.19],[s*width*.374,1.027,-.31],.06,.063,walnut)
    }
  })
}
export function terraces(){
  layer('UpperBalcony',()=>{
    deck(0,1.725,-4.152,4.152,false)
    bench(-3.722,0,-5.53,1.46)
  })
  layer('LowerBalcony',()=>{
    deck(low,2.24,-6.472,4.155,true)
    bench(3.691,low,-5.573,1.59)
    dryingRoom()
    box(-5.29,low-.16,-4.4,2.405,.3,1.05,teak)
  })
  layer('Footings',()=>{
    box(0,(low-.242-6.58)/2,0,8.159,low-.242+6.58,9.285,rock(0xbfb39b))
    for(let i=-4;i<=4;i++){
      box(i*.847,-4.974,-4.652,.016,2.591,.017,rock(0x817c72))
      for(const y of [-4.07,-4.83,-5.59])cyl(i*.847+.42,y,-4.649,.023,.016,iron,.023,8,[PI/2,0,0])
    }
  })
}
