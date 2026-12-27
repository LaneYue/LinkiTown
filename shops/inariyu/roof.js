import {PI,half,beam,cedar,oak,ink,roof,copper,wood,metal,slate,stone,lamp,windowGlass} from './studio.js'

// A steep chidori gable in front of the softer karahafu. All roof pitches
// are sampled in metres, including the upturns at the corners.
export function rooftops(s){
  const {outer:g,rod,ball,ring,box:b,cyl,surface}=s
  const ridge=0x263348,edge=0x68758b,bronze=0x559087
  function strip(fn,n,r,color,kind=slate){
    let last=fn(0)
    for(let j=1;j<=n;j++){
      const next=fn(j/n)
      rod(g,last,next,r,color,kind,r,6)
      last=next
    }
  }
  function crest(x,y,z,r){
    cyl(g,x,y,z,r,.083,ridge,slate,r,[half,0,0],24)
    ring(g,x,y,z+.045,r*.81,r*.085,edge,slate,0,20)
    for(let j=0;j<3;j++){
      const a=j*PI*2/3
      ball(g,x+Math.cos(a)*r*.37,y+Math.sin(a)*r*.37,z+.047,r*.257,r*.255,.014,edge,slate)
    }
  }
  // Sloped field of tiles with lapped seams and a row of round end caps.
  function slope(w,z1,z2,start,rise,up,num){
    const f=(u,v,dy=0)=>{
      const x=2*u-1
      return [x*w,start+rise*(.65*v+.35*v*v)+up*x**6*(1-v)+dy,z1+(z2-z1)*v]
    }
    surface(g,38,8,(u,v)=>f(u,v),roof,slate)
    surface(g,38,1,(u,v)=>f(u,0,-.143*v),ink,wood)
    for(let j=0;j<=num;j++){
      const u=(.5+j)/(num+1)
      strip(v=>f(u,v,.039),4,.038,j%4?edge:0x53637d)
      const [x,y,z]=f(u,0,.039)
      cyl(g,x,y,z,.053,.052,ridge,slate,.053,[half,0,0],10)
      cyl(g,x,y,z+.026,.031,.012,edge,slate,.031,[half,0,0],10)
      if(j%2===0)rod(g,f(u,0,-.134),f(u,.43,-.134),.053,cedar,wood,.053,4)
    }
    for(let j=1;j<Math.ceil(Math.abs(z2-z1)/.265);j++){
      const v=j/Math.ceil(Math.abs(z2-z1)/.265)
      strip(u=>f(u,v,.009),12,.016,ridge)
    }
    for(const u of [0,1])strip(v=>f(u,v,.046),6,.069,ridge)
    strip(u=>f(u,0,-.127),24,.046,bronze,metal)
  }
  slope(5.89,1.79,-1.94,3.34,1.21,.205,62)
  slope(2.51,2.32,1.22,2.97,.37,.07,27)
  b(g,0,3.27,1.15,11.54,.28,.25,beam)
  for(const d of [-1,1]){
    b(g,d*5.643,3.325,-.39,.15,.19,3.08,beam)
    surface(g,1,12,(u,v)=>[d*5.72,3.08+u*(.431+1.004*v),1.45-v*3.37],0xb99d7a,stone)
    for(let j=0;j<5;j++)b(g,d*5.75,3.49,.93-j*.645,.06,.63+j*.254,.081,beam)
  }

  function gable(w,z,base,rise,length,curved){
    const profile=t=>curved?Math.pow(1-t*t,3.5)+.078*t**12:(1-t)**1.64+.096*t**8
    const pt=(u,v,h=0,offset=0)=>[(2*u-1)*w,
      base+rise*profile(Math.abs(2*u-1))+.12*v+h,z-v*length+offset]
    const N=48
    surface(g,N,2,(u,v)=>pt(u,v),roof,slate)
    surface(g,N,1,(u,v)=>pt(u,0,-.238*v,.006),beam,wood)
    surface(g,N,1,(u,v)=>{
      const [x,y,Z]=pt(u,0,-.107,-.202)
      return [x,y+(base-.38-y)*v,Z]
    },curved?0x64371f:0xd7b68b,curved?wood:stone)
    for(const [height,r,col,kind] of [[.038,.066,edge,slate],[-.056,.051,ridge,slate],[-.153,.025,oak,wood],[-.24,.034,copper,metal]])
      strip(u=>pt(u,0,height,.028),N,r,col,kind)
    for(let j=1;j* .203<length;j++)strip(u=>pt(u,j*.203/length,.036),32,.036,edge)
    for(let j=0;j<=30;j++)rod(g,pt(j/30,0,.006),pt(j/30,1,.006),.015,ridge,slate)
    for(let j=-10;j<=10;j++){
      const t=j/10,h=rise*profile(Math.abs(t))
      b(g,t*w,base+h*.5-.22,z-.142,j%5?.045:.095,h+.103,.089,j%5?cedar:beam)
    }
    b(g,0,base-.232,z-.098,w*2+.04,.13,.173,beam)
    b(g,0,base-.162,z-.065,w*2,.032,.102,oak)
    for(const d of [-1,1]){
      strip(t=>pt(.5+d*.486*t,0,-.31,-.048),22,.05,cedar,wood)
      const x=w*.934*d
      crest(x,base+.072,z+.026,.095)
      for(let i=0;i<3;i++)b(g,x,base-.315-i*.068,z-.199,.4-i*.078,.072,.33-i*.041,i===1?oak:beam)
      // Pierced cloud ornament either side of the hanging pendant.
      for(let j=0;j<3;j++){
        const at=.169+j*.122,dy=base+rise-.415-.125*j
        ring(g,d*at,dy,z-.049,.083-.009*j,.024,oak,wood,0,14)
        rod(g,[0,dy-.064,z-.04],[d*at,dy-.084,z-.049],.027,cedar,wood)
      }
    }
    rod(g,pt(.5,0,.095),pt(.5,1,.095),.099,ridge,slate)
    crest(0,base+rise+.108,z+.044,.152)
    const y=base+rise-.449
    b(g,0,y+.123,z-.032,.152,.349,.085,beam)
    b(g,0,y,z-.016,.255,.255,.071,cedar,wood,[0,0,PI/4])
    crest(0,y,z+.038,.096)
    ball(g,0,y,z+.102,.045,.045,.02,copper,metal)
    ball(g,0,y-.174,z+.03,.04,.064,.035,copper,metal)
  }
  gable(3.675,1.512,4.027,1.025,2.92,true)
  gable(2.327,2.143,3.44,1.127,1.46,false)
  slope(2.67,2.22,1.44,3.23,.246,.241,31)

  // Raised vent over the high wet hall. The clerestory is continuous inside.
  for(const d of [-1,1]){
    const pt=(u,v,dy=0)=>[d*(5.91-4.25*v),3.97+v*1.12+.09*(2*u-1)**6+dy,-5.905+4.57*u]
    surface(g,18,3,(u,v)=>pt(u,v),roof,slate)
    for(let i=0;i<24;i++)strip(t=>pt(.014+i*.042,t,.031),1,.035,edge)
    for(let i=1;i<16;i++)strip(t=>pt(t,i/16,.009),5,.013,ridge)
    for(const v of [0,1])strip(t=>pt(t,v),12,.073,ridge)
    b(g,d*1.61,5.275,-3.709,.105,.57,4.19,0xffd99c,windowGlass)
    for(let i=0;i<10;i++)b(g,d*1.67,5.29,-1.64-i*.46,.08,.61,.055,beam)
    for(const y of [5.11,5.48])b(g,d*1.656,y,-3.7,.1,.083,4.35,beam)
    const pts=(u,v,dy=0)=>[d*1.96*(1-v),5.572+.667*v+.091*(2*u-1)**8+dy,-5.883+4.717*u]
    surface(g,20,4,(u,v)=>pts(u,v),roof,slate)
    for(let i=0;i<26;i++)rod(g,pts(i/25,0,.039),pts(i/25,1,.039),.043,edge,slate)
    for(let i=0;i<9;i++)strip(u=>pts(u,i/9,.008),8,.018,ridge)
    for(const u of [0,1]){
      rod(g,pts(u,0,-.078),pts(u,1,-.078),.087,beam,wood)
      rod(g,pts(u,0,.044),pts(u,1,.044),.077,edge,slate)
    }
  }
  for(const z of [-5.793,-1.668]){
    surface(g,12,1,(u,v)=>[(u-.5)*11.4,3.74+v*(1.42-1.14*Math.abs(u*2-1)),z],0x88705b,stone)
    b(g,0,5.318,z,3.26,.602,.112,cedar)
    surface(g,2,1,(u,v)=>[(u-.5)*3.24,5.58+v*(.72-.68*Math.abs(u*2-1)),z],0xe0cba3,stone)
    for(let i=-7;i<=7;i++)b(g,i*.201,5.354,z+.073,.061,.546,.045,beam)
  }
  rod(g,[0,6.278,-5.887],[0,6.337,-1.141],.097,ridge,slate)
  crest(0,6.334,-1.137,.145)
  // A shortened boiler stack fits under the town's seven metre envelope.
  const x=5.17,z=-5.23
  cyl(g,x,5.499,z,.349,2.692,0xb59275,stone,.244,0,32)
  cyl(g,x,4.183,z,.491,.394,bronze,metal,.369)
  for(let i=0;i<15;i++){
    const r=.353-i*.007,h=4.19+.181*i
    cyl(g,x,h,z,r,i%4?.011:.054,i%4?0x705754:ink,metal)
    if(i===14)continue
    for(let j=0;j<10;j++){
      const a=(j+.5*(i%2))*PI/5
      b(g,x+(r-.008)*Math.sin(a),h+.09,z+(r-.008)*Math.cos(a),.012,.177,.011,0x765447,stone,[-.039,a,0])
    }
  }
  for(const y of [6.69,6.83])cyl(g,x,y,z,.295,.055,0x70595a,metal)
  cyl(g,x,6.862,z,.23,.018,0x121721,stone)
  for(const a of [-.11,.11])cyl(g,x+a,5.53,z+.338,.016,2.654,ink)
  for(let i=0;i<11;i++)rod(g,[x-.12,4.31+i*.24,z+.338],[x+.12,4.31+i*.24,z+.338],.012,ink)
  for(const dx of [-.11,.11])for(const h of [4.908,5.635,6.36])
    rod(g,[x+dx,h,z+.19],[x+dx,h,z+.338],.016,ink)
}

// In multi-row layouts the side and back alleys are accessible. Keep the
// window sills high, and screen the boiler service entrance from the bath.
export function alleys(s){
  const {outer:g,box:b,unit,cyl,rod,label,halo,bind,ctx}=s
  const zinc=0x5b7775,frame=0x3f3532
  for(const d of [-1,1]){
    const side=unit(g,d*5.82,0,-3.827,d*half)
    b(side,0,2.6,0,3.61,1.767,.079,frame)
    for(let j=0;j<5;j++){
      const x=(j-2)*.692
      b(side,x,3.084,.041,.658,.651,.028,0x98cada,windowGlass)
      b(side,x,2.21,.041,.658,.91,.028,0x668d9c,windowGlass)
      for(let i=-2;i<=2;i++)b(side,x+.126*i,2.584,.069,.032,1.684,.037,beam)
    }
    for(const y of [1.741,2.744,3.434])b(side,0,y,.077,3.607,.083,.088,frame)
    for(let j=0;j<10;j++)b(side,0,1.87+j*.086,.092,3.514,.039,.082,cedar,wood,[.363,0,0])
    for(const z of [-1.898,1.384]){
      cyl(g,d*5.872,1.722,z,.039,3.342,zinc)
      for(const y of [.276,1.081,2.144,3.157])cyl(g,d*5.872,y,z,.049,.043,copper)
    }
    for(const i of [-1,1]){
      const z=-.314+.725*i
      const vent=unit(g,d*5.857,2.547,z,d*half)
      b(vent,0,0,0,1.21,.387,.049,ink,metal)
      for(let j=-2;j<=2;j++)b(vent,0,j*.072,.031,1.143,.042,.066,0x835138,wood,[.33,0,0])
    }
    const x=5.243*d
    for(const j of [0,1])cyl(g,x+j*.229,1.867,-5.952,.03,3.715,zinc)
    b(g,x,1.369,-5.949,.51,.834,.07,0x486068,metal)
    for(let j=0;j<6;j++)b(g,x,1.421+j*.047,-5.988,.392,.019,.018,ink,metal)
    rod(g,[.021,4.953,-5.867],[5.653*d,3.888,-5.867],.065,frame,wood)
  }
  b(g,0,5.042,-5.782,3.179,.486,.091,0x593725)
  b(g,0,5.629,-5.857,3.245,.084,.063,frame)
  // Let air escape from both raised gables. The lower ventilators sit
  // between the tie beam and the descending rafters, above the mural.
  b(g,0,5.313,-5.883,3.138,.469,.079,0xffd493,windowGlass)
  for(let i=-8;i<=8;i++)b(g,i*.183,5.316,-5.938,.046,.518,.064,frame)
  for(const h of [5.073,5.331,5.561])b(g,0,h,-5.948,3.23,.06,.068,beam)
  for(let i=-3;i<=3;i++){
    const height=.489-Math.abs(i)*.127
    b(g,i*.366,5.651+height/2,-5.85,.044,height,.068,frame)
  }
  for(const d of [-1,1]){
    for(let j=0;j<5;j++){
      const at=.469+j*.924,h=.992-.19*at
      b(g,d*at,3.844+h/2,-5.854,.854,h,.052,0x40312e)
      for(let m=0;m<Math.floor(h/.098);m++)
        b(g,d*at,3.889+m*.098,-5.895,.86,.071,.104,m%3?cedar:0x84543e,wood,[-.373,0,0])
    }
    for(let j=0;j<6;j++){
      const at=j*.924,h=1.128-.19*at
      if(d<0&&!j)continue
      b(g,d*at,3.806+h/2,-5.898,.093,h,.113,frame)
      b(g,d*at,3.856,-5.944,.143,.137,.063,zinc,metal)
    }
    // The boiler conduits follow a narrow chase along the rear wall.
    for(const y of [.984,1.078]){
      rod(g,[d*4.949,y,-5.96],[d*5.156,y,-5.96],.021,zinc)
      rod(g,[d*4.949,y,-5.96],[d*4.949,y+.582,-5.96],.021,zinc)
    }
    b(g,d*4.814,1.784,-5.958,.356,.471,.062,0x657879,metal)
    cyl(g,d*4.814,1.864,-5.985,.1,.024,0xe6cc99,metal,.1,[half,0,0])
    b(g,d*4.814,1.864,-5.998,.106,.044,.004,ink)
  }
  for(let j=0;j<4;j++){
    const x=-3.252+j*.93
    b(g,x,1.883,-5.936,.762,.711,.061,frame)
    for(let i=0;i<7;i++)b(g,x,1.606+i*.092,-5.97,.695,.053,.039,0x67807a,metal,[-.401,0,0])
  }
  for(const y of [.176,1.403,2.392,3.762])b(g,0,y,-5.945,11.537,.086,.064,frame)
  for(let i=-6;i<=6;i++){
    const x=i*.929
    b(g,x,1.938,-5.942,.089,3.833,.059,frame)
    if(i<6){
      b(g,x+.467,3.072,-5.937,.816,1.218,.037,0x426777,windowGlass)
      for(let k=-3;k<=3;k++)b(g,x+.467+k*.105,3.072,-5.967,.026,1.262,.023,beam)
      b(g,x+.467,3.248,-5.97,.912,.047,.03,beam)
    }
  }
  for(let i=0;i<3;i++)b(g,0,.309+i*.205,-5.946,11.428,.183,.047,0x956448)
  const door=unit(g,3.227,0,-5.971,PI)
  b(door,0,1.158,0,1.492,2.306,.019,0x684532)
  for(let i=-6;i<=6;i++)b(door,i*.111,1.151,.012,.102,2.143,.01,i%2?cedar:0x754d34)
  for(const y of [.197,1.31,2.184])b(door,0,y,.019,1.41,.067,.012,beam)
  label(door,0,1.656,.027,.708,.22,'関係者専用','#f8dcac','#843b26')
  bind(door,'釜場',()=>ctx.say('锅炉房只供员工出入。请从另一侧挂着蓝色暖帘的门进店。'))
  for(let j=0;j<3;j++){
    const x=-3.68+j*3.46
    b(g,x,2.366,-5.96,.549,.102,.068,0xffc984,lamp)
    halo(unit(g),x,2.365,-5.997,1.893,1.052,0xff9132,.486)
  }
}
