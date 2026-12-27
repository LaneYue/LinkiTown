import {PI,cos,sin,sides,at,box,rod,cyl,orb,ring,turn,profile,surface,layer,tint,rnd} from './draw.js'
import {F,W,low} from './house.js'
import {rock,cream,teak,brass,iron,black,glow} from './materials.js'

export const road=-.18,bank=-6.06,halfWidth=11.84,back=-11.78,front=12.5
const top=4.41,run=.296,platform=.834,drop=(road-bank)/32
const stairX=6.58
export function checkGardenSteps(check){
  for(let j=0;j<4;j++){
    const z=top-j*(8*run+platform)
    for(let k=0;k<8;k++)check(stairX,z-(k+.5)*run,road-drop*(8*j+k+1))
    if(j<3)check(stairX,z-8*run-platform/2,road-drop*8*(j+1))
  }
}
export function grade(x,z){
  if(z>=top)return road
  if(z<=-7.58)return bank
  const t=(top-z)/11.99,u=Math.max(0,Math.min(1,(Math.abs(x)-7.68)*.32))
  return road+(bank-road)*t+sin(t*PI)*u*(1.035+.53*sin(2.2*x+z*.47)+.266*cos(2.7*z))
}
const stone=rock(0x978d78),grout=rock(0x645f55),soil=rock(0x716957),turf=rock(0x868946)
function ground(){
  // The uphill plateau ends against the foundation. No terrain crosses an interior.
  box(0,-3.44,(front+F)/2,halfWidth*2,6.416,front-F,soil)
  box(0,-6.358,(-F+back)/2,halfWidth*2,.59,-back-F,soil)
  box(0,-6.618,0,halfWidth*2,.081,F*2,grout)
  for(const side of sides){
    const xs=25,zs=58,pts=[],indices=[]
    for(let j=0;j<=zs;j++){
      const z=j===1?top+.005:j===2?top-.005:F-(F+7.78)*j/zs
      for(let i=0;i<=xs;i++){
        let x=side*(4.083+(halfWidth-4.083)*i/xs)
        // Recess the bank under the flights. The level landings sit below a uniform slope.
        const bed=Math.abs(x-stairX)<1.084&&z<=top&&z>=-7.774?.468:0
        pts.push([x,grade(x,z)-.059-bed,z])
        if(i*j===0)continue
        const b=pts.length-1,a=b-xs-1
        if(side>0)indices.push(a-1,a,b,b,b-1,a-1)
        else indices.push(a-1,b,a,b,a-1,b-1)
      }
    }
    surface(pts,indices,null,turf)
    for(const i of [0,xs]){
      let line=[]
      for(let j=0;j<=zs;j++){
        const [x,y,z]=pts[j*(xs+1)+i]
        if(i!==0||j<=2||j>=zs-1)line.push([-z*side,y])
      }
      at(side*(i===0?4.09:halfWidth-.024),0,0,side*PI/2,()=>{
        profile([...line,[line.at(-1)[0],-6.65],[line[0][0],-6.65]],0,.05,soil)
      })
    }
  }
  box(0,bank-.056,(back-F)/2,8.218,.103,-back-F,turf)
  for(const s of sides)box(s*(halfWidth+4.10)/2,bank-.05,(back-7.25)/2,halfWidth-4.1,.095,-back-7.25,turf)
  // Lower garden walk between the posts and the planting.
  for(let j=-15;j<=15;j++){
    const x=j*.696
    for(let i=-1;i<=1;i++){
      const z=-8.532+.516*i+.106*cos(x*.72)
      box(x,bank+.008+rnd()*.008,z,.689,.037,.514,tint(rock(0xafa58a),.79+rnd()*.29),.027*sin(.72*x))
    }
  }
  // Hand-set foundation on both flanks, with a low wall along the high garden.
  for(const s of sides){
    for(let i=-6;i<=6;i++){
      const z=(i-.16)*.671,y=grade(4.17,z)
      const bottom=i<0?low-.17:low-.3,thick=.21
      for(let level=0;level<10;level++){
        const v=bottom+.16+.32*level
        if(v>y+.13||v<y-.515)continue
        box(s*(W+.102),v,z,thick,.309,.66,tint(stone,.86+.23*rnd()))
      }
    }
  }
}
function steps(){
  const X=stairX,z0=top
  const rails=teak
  for(let j=0;j<4;j++){
    const z=z0-j*(8*run+platform),y=road-j*8*drop
    for(let k=0;k<8;k++){
      const a=z-(k+.5)*run,b=y-(k+1)*drop
      box(X,b-.32,a,1.58,.654,run+.006,tint(rock(0xc3b7a0),.86+.19*rnd()))
      box(X,b+.001,a-run/2+.026,1.5,.019,.049,rock(0xdeceb2))
      for(const s of sides)box(X+s*.876,b-.281,a,.202,.871,run-.003,stone)
    }
    const h=y-8*drop,u=z-8*run
    if(j<3)box(X,h-.382,u-platform/2,1.651,.783,platform,rock(0xc1b7a0))
    for(const s of sides){
      const x=X+s*.866
      for(const i of [0,4,8]){
        box(x,y-i*drop+.466,z-i*run,.087,1.032,.085,iron)
        box(x,y-i*drop+.139,z-i*run,.147,.215,.142,black)
      }
      rod([x,y+.946,z],[x,h+.946,u],.034,rails,.034,12)
      if(j<3){
        box(x,h-.337,u-platform/2,.206,.898,platform,stone)
        rod([x,h+.946,u],[x,h+.946,u-platform],.034,rails,.034,12)
      }
    }
  }
}
export function lamp(x,y,z,h=2.54){
  at(x,y,z,0,()=>{
    turn(0,0,0,[[.18,0],[.18,.07],[.108,.112],[.108,.38],[.078,.492],[.055,.54],[.042,h-.22],[.116,h-.136],[.112,h]],iron,12)
    for(const b of [.55,h-.295,h-.184])cyl(0,b,0,b===.55?.071:.068,.035,brass)
    cyl(0,h+.228,0,.143,.455,glow,.211,6)
    cyl(0,h+.526,0,.287,.161,iron,.062,6)
    for(let i=0;i<6;i++){
      const a=i*PI/3
      rod([.154*sin(a),h,.154*cos(a)],[.223*sin(a),h+.46,.223*cos(a)],.014,black)
    }
    orb(0,h+.644,0,.051,.094,.051,brass)
  })
}
function street(){
  const pavement=rock(0xd5ba92)
  const asphalt=rock(0x7e7970)
  box(0,road-.129,(front+F)/2,halfWidth*2,.137,front-F,asphalt)
  box(0,road-.082,4.549,2*halfWidth,.141,.283,stone)
  for(let i=-4;i<=4;i++){
    const w=halfWidth*2/9
    box(i*w,road-.051,5.566,w-.009,.099,2.29,tint(pavement,.946+.082*rnd()))
  }
  for(let i=-16;i<=16;i++){
    const w=halfWidth*2/33
    box(i*w,road-.035,6.817,w-.005,.071,.218,rock(0xccb89c))
    box(i*w,road-.064,7.074,w-.005,.022,.284,stone)
    if(i%5===3||i===-2){
      box(i*w,road-.047,7.081,.52,.035,.248,black)
      for(let j=-6;j<=6;j++)box(i*w+j*.038,road-.019,7.081,.014,.024,.236,iron)
    }
  }
  box(0,road-.057,7.499,2*halfWidth,.007,.066,rock(0xe6dcbd))
  for(let j=-3;j<=3;j++){
    const x=j*3.29
    box(x,road-.056,9.18,.93,.005,.063,rock(0xdad4b1))
  }
  cyl(-2.568,road-.054,8.385,.398,.015,iron,.398,48)
  for(const r of [.16,.27,.358])ring(-2.568,road-.041,8.385,r,.0067,black,undefined,48)
  // A segment of the roundabout, centred outside the north edge of the base.
  for(let i=0;i<28;i++){
    const point=a=>[1.16+5.913*sin(a),road+.011,15.965-5.913*cos(a)]
    const a=(i-14)*.067,b=a+.067
    box(...point((a+b)/2),.391,.142,.211,rock(0xdfcdb3),-(a+b)/2)
    const edge=t=>[1.16+6.448*sin(t),road-.056,15.965-6.448*cos(t)]
    box(...edge((a+b)/2),.433,.004,.093,cream,-(a+b)/2)
  }
  const pts=Array.from({length:41},(_,j)=>[1.16+5.91*sin((j-20)*.047),-(15.965-5.91*cos((j-20)*.047))])
  at(0,road+.003,0,[-PI/2,0,0],()=>profile(pts,0,.131,turf))
  for(const s of sides){
    const a=s>0?7.58:-halfWidth,b=s>0?halfWidth:-8.01
    const w=(b-a)/6
    for(let i=0;i<6;i++){
      const x=a+w*(i+.5)
      for(let j=0;j<3;j++)box(x,road+.137+j*.275,4.82,w-.011,.265,.449,tint(stone,.77+.43*rnd()))
      box(x,road+.841,4.82,w,.083,.521,rock(0xc4b698))
    }
  }
  lamp(-8.275,road,5.313,2.87)
  lamp(7.866,road,5.341,2.67)
  lamp(7.948,bank,-9.253,2.16)
}
export function scenery(){
  layer('Hillside',ground)
  layer('GardenSteps',steps)
  layer('Roundabout',street)
}
