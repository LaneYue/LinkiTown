import {PI,sides,at,box,beam,cyl,orb,quad,profile,layer,tint,rnd} from './draw.js'
import {peach,cream,ivory,sash,green,oak,teak,walnut,wood,rock,brass,gold,glass,brick} from './materials.js'

// Street and the shop share the upper datum. The hill falls towards negative Z.
export const F=4.65, W=4.10, low=-3.42, eaves=3.48
export const stair={left:2.37,right:3.98,start:-2.68,end:2.36,count:18}
const {left:L,right:R,start:A,end:B,count:N}=stair
export const going=(B-A)/N, rise=-low/N
export const stepZ=i=>A+going*(i+.5)

function floorboards(x0,x1,z0,z1,y,m,along=false){
  const length=along?z1-z0:x1-x0,breadth=along?x1-x0:z1-z0
  const n=Math.ceil(breadth/.165),w=breadth/n
  for(let j=0;j<n;j++){
    let start=0
    while(start<length-.001){
      let end=Math.min(length,start+(start?1.52:0.35)+rnd()*2.3)
      if(length-end<.4)end=length
      const s=(start+end)/2,t=(j+.5)*w,d=end-start-.003
      box(x0+(along?t:s),y-.023,z0+(along?s:t),along?w-.003:d,.046,along?d:w-.003,tint(m,.81+.33*rnd()))
      start=end
    }
  }
}
function slab(x0,x1,z0,z1,y,m){
  box((x0+x1)/2,y-.151,(z0+z1)/2,x1-x0,.21,z1-z0,walnut)
  floorboards(x0,x1,z0,z1,y,m,true)
}
function timberFloor(){
  slab(-W,L,-F,F,0,wood(0x9f6c49))
  slab(L,W,-F,A,0,wood(0x9f6c49))
  slab(L,W,B,F,0,wood(0x9f6c49))
  box((W+R)/2,-.13,(A+B)/2,W-R,.26,B-A,walnut)
  for(let j=-5;j<=5;j++){
    const z=j*.81,x=z>A&&z<B?L:W
    box((x-W)/2,-.34,z,x+W,.19,.132,walnut)
  }
  box(L-.058,-.31,0,.137,.285,F*2,teak)
  for(const z of [A-.052,B+.052])box((L+W)/2,-.22,z,W-L,.43,.105,teak)
}
export function stairs(){
  const x=(L+R)/2
  for(let i=0;i<N-1;i++){
    const y=-(i+1)*rise,z=stepZ(i)
    box(x,y-.041,z,R-L-.09,.082,going+.024,teak)
    box(x,y-.018,z+going/2,R-L-.087,.036,.032,oak)
    for(const s of [-1,1])cyl(x+s*.55,y+.0005,z+.081,.008,.002,brass,.008,8)
  }
  for(const px of [L+.072,R-.105]){
    beam([px,-.115,A-.04],[px,low-.013,B-.15],.108,.205,walnut)
    beam([px,.902,A],[px,low+.902,B],.084,.087,teak)
    for(let i=0;i<N;i++){
      const y=-(i+1)*rise,z=stepZ(i)
      box(px,y+.452,z,.042,1.066,.042,walnut)
      box(px,y+.73,z,.063,.12,.063,oak)
    }
    for(const [z,y] of [[A,0],[B,low]]){
      box(px,y+.446,z,.123,1.17,.123,walnut)
      box(px,y+1.009,z,.16,.061,.16,teak)
      orb(px,y+1.102,z,.071,.086,.071,oak)
    }
  }
  // Guard the long edge and far end; the shop landing stays open at A.
  for(let i=0;i<=25;i++){
    const z=A+(B-A)*i/25
    box(L-.06,.45,z,.043,.95,.043,teak)
    if(i%5===0)box(L-.06,.48,z,.095,1.03,.095,walnut)
  }
  for(const h of [.075,.94]){
    box(L-.06,h,(A+B)/2,.096,.085,B-A+.12,walnut)
    box(x,h,B+.055,R-L+.18,.085,.096,walnut)
  }
  for(let i=1;i<=8;i++)box(L+i*.18,.49,B+.055,.047,.914,.047,teak)
}

export function windowFrame(x,y,w,h,m,cols=3,rows=4,sill=true){
  const mid=y+h/2
  box(x,mid,0,w-.06,h-.06,.013,glass)
  for(const s of sides){
    box(x+s*(w/2-.04),mid,0,.08,h,.165,m)
    box(x,mid+s*(h/2-.038),0,w,.076,.164,m)
    for(const out of sides)box(x+s*w/2,mid,out*.113,.065,h+.105,.046,m)
  }
  for(let j=1;j<cols;j++)box(x+w*(j/cols-.5),mid,.004,j*2===cols?.05:.029,h-.12,.058,m)
  for(let i=1;i<rows;i++)box(x,y+h*i/rows,.003,w-.126,i*2===rows?.052:.028,.067,m)
  if(sill){
    box(x,y-.041,.018,w+.19,.086,.372,ivory)
    box(x,y-.113,.108,w+.09,.057,.104,m)
  }
  box(x,y+h+.03,.107,w+.147,.069,.088,m)
}
function door(x,y,w,h,m,open){
  for(const s of sides){
    box(x+s*(w/2-.057),y+h/2,0,.115,h,.254,m)
    box(x+s*w/2,y+h/2,-.119,.094,h+.08,.066,m)
  }
  const top=h-.445
  windowFrame(x,y+top,w,.445,m,Math.round(w/.25),1,false)
  box(x,y+.012,0,w,.024,.268,brass)
  const pane=(w-.20)/2
  for(const s of sides){
    at(x+s*(w/2-.1),y,0,open?-s*1.51:0,()=>{
      const a=-s*pane/2
      box(a,.407,0,pane,.81,.066,m)
      for(const t of sides){
        box(a,.406,.039*t,pane-.149,.576,.025,m)
        box(a+t*(pane/2-.045),top/2,0,.09,top,.085,m)
      }
      box(a,top-.05,0,pane,.098,.084,m)
      windowFrame(a,.81,pane,top-.82,m,2,3,false)
      const handle=a-s*(pane*.5-.084)
      for(const t of sides){
        box(handle,.998,t*.081,.061,.192,.014,brass)
        orb(handle,1.009,t*.12,.039,.039,.045,gold)
      }
    })
  }
}
// Split the masonry at the jambs rather than painting windows on solid walls.
function wall(width,height,holes,outer,inner,trim){
  const panel=(a,b,bottom,top)=>{
    if(b<=a||top<=bottom)return
    const h=top-bottom,x=(a+b)/2,y=bottom+h/2
    box(x,y,.02,b-a,h,.18,outer)
    box(x,y,-.091,b-a,h,.042,inner)
    if(bottom===0){
      box(x,.082,-.125,b-a,.164,.055,walnut)
      if(top>.86){
        box(x,.488,-.126,b-a,.65,.032,trim)
        box(x,.837,-.144,b-a,.057,.061,walnut)
        for(let xx=a+.09;xx<b-.03;xx+=.31)box(xx,.49,-.15,.025,.646,.021,walnut)
      }
    }
  }
  let edge=-width/2
  for(const [x,y,w,h,m,n,k] of holes){
    const a=x-w/2,b=x+w/2
    panel(edge,a,0,height);panel(a,b,0,y);panel(a,b,y+h,height)
    if(!y)door(x,y,w,h,m,n)
    else windowFrame(x,y,w,h,m,n,k)
    edge=b
  }
  panel(edge,width/2,0,height)
}
function upper(open){
  at(0,0,F-.11,0,()=>wall(2*W,eaves,[
    [-2.58,1.18,.99,1.81,sash,2,4],[0,0,1.80,2.81,sash,open],[2.58,1.18,.99,1.81,sash,2,4]
  ],peach,cream,teak))
  at(0,0,-F+.11,PI,()=>wall(2*W,eaves,[
    [-1.39,0,1.12,2.38,green,true],[1.12,.84,2.68,1.69,ivory,9,4]
  ],peach,cream,green))
  for(const s of sides)at(s*(W-.11),0,0,s*PI/2,()=>{
    const windows=s===1?[[.46,1.42,1.12,1.35,ivory,3,3], [3.18,1.02,.99,1.61,ivory,3,4]]:[[-3.36,.99,1.16,1.53,ivory,3,4],[2.32,1.11,1.15,1.57,ivory,3,4]]
    wall(F*2-.44,eaves,windows,peach,cream,walnut)
  })
  // The wide arch between showroom and parlour shares a beam with the stair rail.
  const z=-.62
  for(const [x,w] of [[-2.063,3.71],[2.055,.53]]){
    box(x,1.7,z,w,3.4,.164,cream)
    box(x,.45,z,w,.9,.20,wood(0x66432e))
    box(x,.91,z,w,.08,.24,teak)
  }
  const arc=Array.from({length:29},(_,i)=>[.79-Math.cos(i*PI/28),2.16+.83*Math.sin(i*PI/28)])
  profile([[-.21,3.45],...arc,[1.79,3.45]],z,.165,cream)
  for(const u of [-.21,1.79]){
    box(u,1.08,z,.136,2.19,.244,walnut)
    box(u,2.14,z,.192,.143,.288,teak)
  }
  for(let i=0;i<28;i++)beam([...arc[i],z],[...arc[i+1],z],.113,.237,walnut)
}
function studio(){
  at(0,low,-F+.11,PI,()=>wall(W*2,-low-.25,[
    [-2.55,.89,1.74,1.59,ivory,6,4],[-.59,0,1.14,2.46,ivory,true],[1.64,.87,2.24,1.63,ivory,6,4]
  ],peach,wood(0xc68954),teak))
  for(const s of sides)at(s*(W-.11),low,0,s*PI/2,()=>{
    wall(2*F-.44,-low-.25,[],s===1?peach:rock(0xc5b8a9),walnut,teak)
    if(s===1){
      for(let j=0;j<4;j++)quad((j-1.5)*2.22,1.62,-.18,2.221,3.24,brick(),PI)
    }else{
      for(let j=0;j<53;j++)box(-4.34+j*.167,1.58,-.145,.164,3.16,.056,tint(wood(0xbf844f),.82+rnd()*.3))
    }
  })
  at(0,low,F-.11,0,()=>{
    wall(2*W,-low-.25,[],rock(0xaaa295),walnut,walnut)
    for(let j=0;j<4;j++)quad((j-1.5)*1.947,1.59,-.178,1.948,3.18,brick(),PI)
  })
}
export function shell({open=true}={}){
  layer('WorkshopFloor',()=>slab(-W,W,-F,F,low,wood(0x926444)))
  layer('WorkshopWalls',studio)
  layer('Staircase',stairs)
  layer('ShopFloor',timberFloor)
  layer('ShopWalls',()=>upper(open))
  layer('Ceiling',()=>{
    box(0,3.524,0,8.2,.202,F*2,cream)
    for(let j=-5;j<=5;j++)box(0,3.332,j*.824,8.05,.193,.12,walnut)
    for(const x of [-3.8,-1.83,2.256,3.806])box(x,3.208,0,.148,.165,9,walnut)
  })
}
