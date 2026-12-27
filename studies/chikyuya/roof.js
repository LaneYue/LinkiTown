import {F,eaves,windowFrame} from './house.js'
import {PI,sides,at,box,rod,beam,orb,profile,turn,ring,layer,tint,rnd} from './draw.js'
import {ivory,peach,roof,ebony,walnut,teak,oak,green,sash,snow,black,brass,gold,wood,rock,iron,metal} from './materials.js'

const crest=8.42,knee=7.14,loft=3.625,outer=4.735,kx=2.67,lip=2.59
const slope=(knee-lip)/(outer-kx)
const height=x=>knee-(x-kx)*slope
const offset=y=>kx+(knee-y)/slope
const bays=[-2.52,2.28]
function gable(front){
  const w=offset(eaves)-.18,h=height(w)
  const p=front?.923:.586,bottom=front?loft:4.365,top=front?6.11:5.93
  for(const s of sides){
    profile([[s*p,eaves],[s*w,eaves],[s*w,h-.24],[s*(kx-.11),knee-.163],[s*p,knee-.163]],0,.218,peach)
  }
  profile([[-kx+.108,knee-.167],[0,crest-.19],[kx-.108,knee-.167]],0,.218,peach)
  box(0,(top+knee-.16)/2,0,p*2,knee-.16-top,.218,peach)
  box(0,(eaves+bottom)/2,0,p*2,bottom-eaves,.218,peach)
  windowFrame(0,bottom,2*p,top-bottom,front?sash:ivory,front?6:3,front?5:4,!front)
  if(front){
    // Recessed panel and louvred shutters under the shallow hood.
    for(const s of sides){
      box(s*.06,(loft+6.1)/2,.056,.065,6.1-loft,.1,sash)
      at(s*.93,3.7,.132,s*.38*-1,()=>{
        box(s*.256,.965,0,.512,1.95,.063,green)
        for(let j=0;j<21;j++)box(s*.252,.12+j*.084,.043,.402,.073,.045,green,[.45,0,0])
        for(const yy of [.21,1.69])box(s*.08,yy,.06,.17,.03,.022,black)
      })
    }
    box(0,6.226,.34,2.97,.16,.674,ivory,[.124,0,0])
    box(0,6.31,.34,3.05,.051,.742,roof,[.124,0,0])
  }else{
    box(0,3.77,.58,6.18,.146,1.1,ivory,[.154,0,0])
    box(0,3.85,.58,6.25,.067,1.17,roof,[.154,0,0])
    for(let i=-3;i<=3;i++)beam([i*.943,3.134,.125],[i*.943,3.686,.994],.08,.08,ivory)
  }
}
function wing(s){
  function strip(start,end,width,z){
    const [x1,y1]=start,[x2,y2]=end
    const len=Math.hypot(x2-x1,y2-y1),rot=Math.atan2((y2-y1)*s,x2-x1)
    at(s*(x1+x2)/2,(y1+y2)/2,z,[0,0,rot],()=>{
      box(0,-.109,0,len+.008,.178,width,ebony)
      box(0,-.015,0,len+.021,.056,width,roof)
      const rows=Math.max(1,Math.round(len/.282)),sl=len/rows
      for(let i=0;i<rows;i++){
        let pos=-width/2,j=0
        while(pos<width/2-.001){
          const stop=Math.min(width/2,pos+(j===0&&i%2?.245:.49))
          box(-len/2+(i+.5)*sl,.02,(pos+stop)/2,sl+.025,.039,stop-pos-.005,tint(roof,.81+.36*rnd()),[0,0,.048*s])
          pos=stop;j++
        }
      }
    })
  }
  const D=F+.42
  strip([0,crest],[kx,knee],D*2,0)
  // These are real gaps in both pitched surfaces for the projecting shed dormers.
  const out=4.12,base=height(out),join=offset(6.123)
  let start=-D
  for(const z of bays){
    strip([kx,knee],[outer,lip],z-.672-start,(start+z-.672)/2)
    start=z+.672
    strip([kx,knee],[join,height(join)],1.344,z)
    strip([out,base],[outer,lip],1.344,z)
    at(s*(out-.091),0,z,s*PI/2,()=>{
      const y=base+.19,h=1.565
      windowFrame(0,y,.804,h,sash,2,4)
      for(const t of sides){
        box(t*.541,base+1,0,.278,2,.188,peach)
        at(t*.632,0,0,-PI/2,()=>{
          profile([[-(out-join),6.124],[.092,5.814],[.092,base-.1]],0,.103,peach)
        })
      }
      box(0,base+.031,0,.89,.318,.187,peach)
      box(0,(y+h+5.833)/2,0,1.38,5.833-y-h,.188,peach)
      box(0,5.976,-.406,1.606,.115,1.446,ivory,[.245,0,0])
      box(0,6.064,-.406,1.72,.067,1.56,roof,[.245,0,0])
      box(0,5.80,.289,1.65,.117,.084,snow)
    })
  }
  strip([kx,knee],[outer,lip],D-start,(start+D)/2)
  for(const t of sides){
    const z=t*(D+.012)
    for(const [[x0,y0],[x1,y1]] of [[[0,crest],[kx,knee]],[[kx,knee],[outer,lip]]]){
      beam([s*x0,y0-.107,z],[s*x1,y1-.107,z],.281,.209,snow)
      beam([s*x0,y0+.043,z],[s*x1,y1+.043,z],.046,.242,roof)
      beam([s*x0,y0-.237,z],[s*x1,y1-.237,z],.038,.237,ivory)
    }
    at(0,0,t*(F-.028),0,()=>profile([[s*4.05,2.364],[s*4.574,2.364],[s*4.05,3.741]],0,.148,ivory))
  }
  box(s*outer,lip-.141,0,.122,.19,D*2,ivory)
  box(s*(outer+.075),lip-.118,0,.144,.115,D*2,metal(0x55625f))
  for(let j=-7;j<=7;j++)box(s*4.37,2.356,j*.641,.622,.132,.104,walnut,[0,0,-s*.12])
  for(const z of [-4.37,4.37]){
    const bottom=z>0?.08:-3.465
    rod([s*4.46,1.98,z],[s*4.807,2.455,z],.048,iron)
    rod([s*4.46,1.98,z],[s*4.229,1.806,z],.047,iron)
    rod([s*4.229,1.806,z],[s*4.229,bottom,z],.048,iron)
    for(let y=1.58;y>bottom;y-=1.4)box(s*4.168,y,z,.247,.045,.124,iron)
  }
}
function attic(){
  at(0,0,F-.11,0,()=>gable(true))
  at(0,0,-F+.11,PI,()=>gable(false))
  for(let i=-3;i<=3;i++){
    const z=i*1.352
    box(0,6.72,z,5.04,.13,.136,walnut)
    for(const s of sides){
      beam([0,crest-.286,z],[s*2.448,6.85,z],.202,.118,teak)
      beam([s*2.448,6.85,z],[s*3.83,loft,z],.184,.127,teak)
      box(s*3.23,4.116,z,.111,.977,.113,teak)
    }
  }
  box(0,8.015,0,.216,.229,9.22,walnut)
  for(const z of [-2.937,-1.297,1.323]){
    for(let i=-2;i<=2;i++){
      const y=4.228+i*.206
      box(2.91,y,z+.011*i,.538,.174,1.12,teak)
      box(2.604,y,z+.011*i,.106,.133,.963,oak)
      box(2.526,y,z+.011*i,.033,.071,.205,brass)
    }
  }
  box(0,3.411,1.31,.96,.079,.893,teak)
  ring(0,3.311,1.244,.056,.012,brass,[0,0,0])
  for(let i=0;i<49;i++)box((i-24)*.16,loft+.015,0,.156,.03,9.04,tint(wood(0x966348),.75+.33*rnd()))
  for(const s of sides)box(s*3.31,4.13,0,.142,1,9.1,teak)
  for(let j=0;j<12;j++){
    const w=.64+rnd()*.376,h=.362+rnd()*.44
    at(j%2?2.67:-2.65,loft+.03,(Math.floor(j/2)-2.5)*1.29,rnd()*.14,()=>{
      if(j===3||j===8||j===11)return
      box(0,h/2,0,w,h,.64,teak)
      box(0,h+.014,0,w+.035,.071,.684,walnut)
      for(const s of sides)box(.35*w*s,h*.5,0,.062,h+.131,.695,brass)
      box(0,h-.032,.329,.097,.13,.019,gold)
    })
  }
}
export function roofline(){
  layer('Attic',attic)
  layer('Roof',()=>{
    for(const s of sides)wing(s)
    rod([0,crest+.04,-F-.46],[0,crest+.04,F+.46],.096,roof,.096,12)
    for(const z of [-F-.15,F+.15]){
      turn(0,crest,z,[[.109,0],[.108,.117],[.05,.2],[.028,.367],[.045,.41],[.052,.442],[.01,.783]],black,10)
      orb(0,crest+.292,z,.065,.084,.065,brass)
    }
    for(const s of sides)at(s*3.47,6.613,s===1?.629:-1.28,0,()=>{
      box(0,-1.189,0,.592,3.948,.756,peach)
      for(let j=0;j<9;j++)box(0,-1.48-j*.162,0,.603,.009,.768,rock(0x8f6244))
      box(0,.081,0,.648,.236,.809,roof)
      box(0,.74,0,.68,.11,.833,ivory)
      for(let i=0;i<5;i++)box(0,.798+i*.089,0,.5,.053,.65,iron)
      for(const u of sides)for(const v of sides)box(u*.244,.974,v*.286,.058,.422,.06,ivory)
      box(0,1.227,0,.619,.095,.723,ivory)
      box(0,1.299,0,.656,.051,.762,roof)
    })
  })
}
