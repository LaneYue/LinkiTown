import {PI,floor,H,wood,metal,lit,paper,cedar,oak,brass,ink} from './atelier.js'

// The carpenter and the physics engine use the very same nosing lines.
export const flight={x:1.39,width:1.14,start:-.16,steps:14,run:.285}

export function stairs(s){
  const {box:B,line,group,ground:g,upper:u,cuboid,block}=s
  const {x,width,start,steps,run}=flight
  const rise=H/steps,end=start-steps*run
  const dark=0x4a2c20
  if(cuboid){
    cuboid(0,floor/2,-2.085,9.74,floor,6.47)
    cuboid(0,floor/2,1.81,1.72,floor,1.32)
    const slab=(a,b,z1,z2)=>cuboid((a+b)/2,H+.04,(z1+z2)/2,b-a,.2,z2-z1)
    slab(-4.87,.78,-5.32,1.15)
    slab(1.99,4.87,-5.32,1.15)
    slab(.78,1.99,-5.32,end)
    slab(.78,1.99,start,1.15)
    cuboid(0,H+1.45,1.105,1.83,2.63,.16)
    cuboid(.78,1.417,-2.155,.1,2.834,3.99)
    cuboid(.78,H+.635,-2.155,.093,1.02,3.99,{blocksSight:false})
    cuboid(x,H+.635,start,1.19,1.02,.08,{blocksSight:false})
  }else{
    // Keep a level-only host usable until the optional physics API is installed.
    block(x,(start+end)/2,1.25,start-end,3)
    block(.78,-2.15,.09,3.94)
  }
  const stair=group(g)
  for(let j=0;j<25;j++)B(stair,.84,1.45,-.237-j*.158,.022,2.599,.155,j%3===0?0x8a553a:0x976448)
  B(stair,.856,2.746,-2.157,.043,.068,3.99,cedar)
  B(stair,1.4,2.725,-.133,1.117,.096,.09,dark)
  B(stair,1.919,2.812,-2.178,.044,.12,4.01,cedar)
  // Marumado with a plum branch, cut to the circular rim.
  const window=group(u,1.364,1.547,-5.144)
  s.cyl(window,0,0,0,.484,.076,0x65381d,wood,.484,[PI/2,0,0],64)
  s.cyl(window,0,0,.042,.452,.016,0xfde4b9,paper,.452,[PI/2,0,0],64)
  s.ring(window,0,0,.057,.45,.022,cedar,wood,[0,0,0])
  s.ring(window,0,0,.073,.464,.004,brass,metal,[0,0,0])
  for(let i=-3;i<=3;i++){
    const t=i*.116,len=2*Math.sqrt(.445**2-t*t)
    B(window,t,0,.059,.013,len,.01,0xad7650)
    if(i%2===0)B(window,0,t,.058,len,.014,.011,0xad7650)
  }
  const bark=0x453027
  for(const [x,y,X,Y,r] of [[-.35,-.279,-.115,-.16,.022],[-.115,-.16,.017,.044,.017],
    [.017,.044,.282,.221,.009],[-.115,-.16,.174,-.128,.012],[.174,-.128,.328,-.056,.006],
    [.017,.044,-.092,.273,.009],[-.036,.162,-.212,.214,.005],[.187,.16,.219,.293,.004]]){
    line(window,[x,y,.081],[X,Y,.081],r,bark,wood,r*.56,6)
  }
  for(const [a,b,k] of [[-.214,.206,1],[-.118,.21,.62],[-.099,.272,.79],[-.054,.139,1],
    [.224,.29,.65],[.273,.221,1],[.145,.122,.76],[.33,-.053,.58],[.177,-.13,1],[.059,-.132,.66]]){
    for(let j=0;j<5;j++)s.ball(window,a+.028*k*Math.cos(1.257*j),b+.028*k*Math.sin(1.257*j),.089,.023*k,.023*k,.005,j%2?0xb53525:0xc9482b)
    s.ball(window,a,b,.096,.013*k,.013*k,.007,brass)
  }
  for(const [y,z] of [[1.982,-.864],[3.181,-2.551],[4.381,-4.238]]){
    B(stair,1.906,y,z,.056,.347,.194,dark)
    B(stair,1.851,y,z,.074,.283,.172,0xffdb9f,paper)
    for(const a of [-1,1])B(stair,1.85,y+.15*a,z,.126,.024,.214,brass,metal)
    for(let i=-1;i<=1;i++)B(stair,1.811,y,z+i*.07,.011,.28,.009,cedar)
  }
  for(let j=0;j<steps;j++){
    const h=(j+1)*rise,y=floor+h,z=start-(j+.5)*run
    cuboid?.(x,floor+h/2,z,width,h,run)
    B(stair,x,y-.029,z,width,.058,run+.023,oak)
    B(stair,x,y-.124,z+.118,width,.163,.044,cedar)
    B(stair,x,y-.035,z+.148,width,.038,.015,0xdbab72)
    for(const k of [.084,.1])B(stair,x,y+.001,z+k,1.034,.0025,.007,dark)
    for(const a of [-1,1]){
      B(stair,x+a*.55,y+.029,z,.046,.065,.288,cedar)
      B(stair,x+a*.55,y+.119,z-.124,.046,.146,.041,cedar)
    }
    if(j%3===0){
      B(stair,1.929,y+.176,z,.022,.105,.183,ink,metal)
      B(stair,1.916,y+.164,z,.012,.041,.14,0xffb05b,lit)
      B(stair,1.908,y+.193,z,.032,.018,.172,brass,metal)
    }
    if(j%3===1){
      const y0=y+.539
      line(stair,[1.94,y0,z],[1.855,y0,z],.013,brass)
      line(stair,[1.855,y0,z],[1.855,y0+.116,z],.013,brass)
      line(stair,[1.94,y0,z],[1.928,y0,z],.037,brass)
    }
  }
  const top=floor+steps*rise+.755
  line(stair,[1.855,top-H,start],[1.855,top,end],.036,oak,wood,.036,20)
  for(const [z,y] of [[start,top-H],[end,top]])line(stair,[1.855,y,z],[1.954,y,z],.036,oak,wood)
  // Hinoki landing guard. The open end is the only route onto the flight.
  for(let j=1;j<32;j++)B(u,.78,.614,start-j*(start-end)/32,.033,.929,.039,cedar)
  for(let j=1;j<10;j++)B(u,.78+j*.121,.614,start,.035,.929,.038,cedar)
  for(const y of [.176,1.084]){
    B(u,.78,y,(end+start)/2,.091,.074,start-end,dark)
    B(u,x,y,start,1.212,.074,.086,dark)
  }
  for(const [h,z] of [[g,start],[u,start],[u,end],[u,(end+start)/2]]){
    B(h,.78,.648,z,.106,1.046,.112,dark)
    B(h,.78,1.159,z,.113,.044,.117,brass,metal)
    B(h,.78,1.217,z,.095,.072,.097,0xffc779,lit)
    B(h,.78,1.268,z,.126,.03,.13,cedar)
  }
}
