import {stairs} from './stair.js'
import {PI,H,wood,stucco,metal,lit,paper,slate,water,cedar,oak,ink,brass,cream} from './atelier.js'

export function house(s){
  const {box:B,cyl:C,line,ring,group,ground:g,upper:u,garden,root,shell,block,pick,animate,action,approach,say}=s
  const dark=0x462d25, chalk=0xe3d7c0, frame=0x523329
  // All elevations, including the landing and continuous stair flight, share one datum.
  for(const h of [g,u]){
    const up=h===u
    const rear=(x,y,z,w,height,d,c,t)=>B(h,x,y,z,w,height,d,c,t)
    if(!up)B(h,0,.058,-2.085,9.74,.11,6.47,dark)
    else {
      B(h,-2.045,.058,-2.085,5.65,.11,6.47,dark)
      B(h,3.43,.058,-2.085,2.88,.11,6.47,dark)
      B(h,1.385,.058,-4.735,1.21,.11,1.17,dark)
      B(h,1.385,.058,.495,1.21,.11,1.31,dark)
    }
    for(let i=0;i<38;i++){
      const z=1.065-i*.169
      const board=(a,b)=>B(h,(a+b)/2,.126,z,b-a,.027,.167,pick([0xb7835c,0x996542,0xb27e51,0xad7750,0xa97049]))
      const gap=up&&z<-.15&&z> -4.18
      board(-4.82,gap?.8:1.01)
      board(gap?1.98:1.014,4.82)
    }
    for(const x of [-4.83,4.83]){
      B(h,x,1.43,-2.085,.145,2.74,6.49,chalk,stucco)
      for(let i=0;i<54;i++)B(h,x*1.018,1.42,1.085-i*.12,.045,2.72,.116,pick([0x49352e,0x624035,0x50372c]))
      B(h,x*.982,.23,-2.06,.045,.18,6.34,frame)
      for(let z=-5.2;z<1.2;z+=1.57)B(h,x*.979,1.44,z,.14,2.66,.14,frame)
    }
    for(const [x,w] of [[-3.12,3.54],[2.81,4.14]]){
      rear(x,1.46,-5.27,w,2.77,.14,chalk,stucco)
      rear(x,.24,-5.17,w,.18,.08,dark)
    }
    for(let i=0;i<4;i++){
      const x=-1.335+.51*i
      B(h,x,1.42,-5.22,.052,2.62,.095,cedar)
      B(h,x+.25,1.4,-5.26,.498,2.44,.012,0x628694,water,0,0,.14)
    }
    B(h,-.32,2.55,-5.24,2.1,.46,.14,cedar)
    B(h,-.32,.21,-5.2,2.1,.21,.2,frame)
    for(const y of [.34,2.32])B(h,-.32,y,-5.2,2.15,.075,.09,cedar)
    for(const [x,w] of [[-4.48,.76],[-1.37,.92],[1.37,.92],[4.48,.76]]){
      B(h,x,1.42,1.11,w,2.75,.16,up?chalk:frame,up?stucco:wood)
    }
    for(const side of [-1,1]){
      const x=side*2.97
      B(h,x,.43,1.1,2.34,.68,.16,up?chalk:dark,up?stucco:wood)
      B(h,x,2.535,1.1,2.34,.5,.16,chalk,stucco)
      B(h,x,1.53,1.096,2.31,1.53,.018,0x82a594,water,0,0,.155)
      for(const y of [.76,2.29])B(h,x,y,1.12,2.46,.106,.29,frame)
      for(let j=-2;j<=2;j++)B(h,x+j*.562,1.53,1.11,.049,1.52,.124,frame)
      if(!up){
        for(let j=-12;j<=12;j++){
          const l=j%3===0?1.62:1.42
          B(h,x+j*.094,.74+l*.5,1.259,.034,l,.058,cedar)
        }
        for(let j=-10;j<=10;j++)B(h,x+j*.111,.417,1.2,.108,.54,.05,cedar)
      }else{
        for(let j=0;j<2;j++)shoji(s,h,x+(side===1?1:-1)*(.287+j*.565),.79,1.034,.562,1.46)
        for(let j=-9;j<=9;j++)B(h,x+j*.123,.985,1.37,.034,.45,.038,dark)
        for(let y of [.78,1.22])B(h,x,y,1.37,2.36,.065,.074,dark)
      }
    }
    for(const x of [-4.77,-4.12,-1.82,-.92,.92,1.82,4.12,4.77])B(h,x,1.42,1.205,.125,2.74,.168,dark)
    for(const y of [2.36,2.74])B(h,0,y,1.19,9.78,.14,.195,dark)
    for(let j=0;j<41;j++){
      const x=-4.72+j*.236
      if(up||x<.8||x>1.98)B(h,x,2.77,-2.065,.233,.05,6.31,up?0x996044:0x986546)
      else{
        B(h,x,2.77,-4.715,.233,.05,1,cedar)
        B(h,x,2.77,.54,.233,.05,1.26,cedar)
      }
    }
    for(const x of [-4.44,-1.32,.756,2.04,4.52])B(h,x,2.665,-2.055,.145,.19,6.35,dark)
    for(let z of [-5.07,-3.17,-.22,.94]){
      B(h,-2.03,2.63,z,5.62,.138,.136,frame)
      B(h,3.42,2.63,z,2.84,.138,.136,frame)
    }
    // Quiet wing and screened wet area or upper reading alcove.
    for(const [x,w] of [[2.27,.57],[4.18,1.3]])B(h,x,1.46,-2.71,w,2.66,.105,chalk,stucco)
    for(const x of [2.53,3.55])B(h,x,1.39,-2.7,.083,2.54,.152,frame)
    B(h,3.05,2.46,-2.71,1,.6,.105,cedar)
    B(h,2,1.43,-3.96,.108,2.63,2.56,chalk,stucco)
    if(!up){
      B(h,.78,1.43,-1.86,.1,2.79,3.39,frame)
      for(let i=0;i<32;i++)B(h,.715,1.425,-.224-i*.106,.046,2.63,.101,pick([0x875739,0x925b3a,0x74412d]))
    }
    B(h,1.996,1.45,-1.47,.115,2.67,2.55,chalk,stucco)
    if(!up){
      B(h,.78,1.44,-3.85,.1,2.7,.7,cedar)
      B(h,1.386,1.448,-4.129,1.115,2.625,.066,0x825438)
      for(let x=0;x<7;x++)B(h,.912+x*.151,1.427,-4.178,.038,2.54,.053,cedar)
    }
    for(let j=0;j<3;j++)B(h,j*.6-1.13,1.49,-5.165,.03,2.2,.048,dark)
  }
  // Open the second storey slab over the stairwell. The joists carry the perimeter.
  B(u,-.01,1.45,1.105,1.83,2.63,.16,chalk,stucco)
  for(let i=-7;i<=7;i++)B(u,i*.112,1.46,1.23,.05,1.17,.107,frame)
  for(let y of [.875,2.055])B(u,0,y,1.238,1.78,.084,.124,dark)
  B(g,0,2.54,1.1,1.84,.45,.169,frame)
  // Pair of cedar sliding leaves parked in the jamb pockets.
  for(const side of [-1,1]){
    const door=group(g,side*1.35,0,.977)
    door.userData.moving=true
    B(door,0,.61,0,.882,.948,.068,cedar)
    B(door,0,1.68,0,.866,1.18,.028,0xdcb17d,paper)
    for(let i=-5;i<=5;i++)B(door,i*.081,1.69,0,.028,1.24,.082,dark)
    for(const y of [.207,1.08,2.25])B(door,0,y,0,.894,.085,.097,dark)
    for(const x of [-.426,.426])B(door,x,1.21,0,.063,2.14,.09,dark)
    for(const z of [-.067,.067])B(door,-side*.34,1.03,z,.028,.32,.04,brass,metal)
    animate(({player,dt})=>{
      const open=player&&player.y<H&&Math.abs(player.x)<1.44&&Math.abs(player.z-1.1)<1.85
      door.position.x=approach(door.position.x,side*(open?1.355:.449),dt,9)
    })
  }
  for(let i=-2;i<=2;i++)for(let j=0;j<4;j++)B(g,i*.337,.148,.874-j*.305,.334,.026,.302,0x6d6966,slate)
  B(g,0,.163,-.204,1.68,.068,.11,oak)
  stairs(s)
  for(const x of [-4.83,4.83])block(x,-2.09,.146,6.53)
  block(0,-5.27,9.7,.13)
  for(const x of [-2.896,2.896])block(x,1.12,3.99,.19)
  block(1.996,-1.47,.115,2.55)
  block(2,-3.96,.108,2.56)
  block(2.27,-2.71,.57,.105)
  block(4.18,-2.71,1.3,.105)
  // A shallow tiled kirizuma roof plus the lower continuous street eave.
  const pitch=Math.atan(.295)
  for(const side of [-1,1]){
    const roof=group(shell,0,6.736,-1.89)
    roof.rotation.x=side*pitch
    const len=side>0?3.99:4.0
    B(roof,0,-.077,side*len/2,10.27,.141,len,0x292833)
    for(let i=0;i<15;i++)B(roof,0,.018,side*(i+.5)*len/15,10.36,.065,.276,i%2?0x39445a:0x364054,slate,[side*.107,0,0])
    for(let i=-23;i<=23;i++){
      C(roof,i*.221,.066,side*len/2,.049,len+.02,0x41495d,slate,.049,[PI/2,0,0],10)
      C(roof,i*.221,.055,side*len,.057,.039,0x697084,metal,.057,[PI/2,0,0],12)
    }
    B(roof,0,-.141,side*(len-.043),10.35,.168,.139,dark)
    B(roof,side*5.148,-.06,side*len/2,.099,.23,len,frame)
    for(let i=-20;i<=20;i++)B(roof,i*.248,-.183,side*(len-.369),.075,.094,.693,cedar)
    for(let i=0;i<33;i++){
      const z=(i-16)*.207,y=1.01-Math.abs(z)*.295
      B(shell,side*4.825,5.49+y/2,-1.89+z,.145,y+.155,.21,chalk,stucco)
    }
  }
  B(shell,0,6.842,-1.89,10.46,.14,.24,0x39394a,slate)
  C(shell,0,6.901,-1.89,.089,10.5,0x4d5162,slate,.089,[0,0,PI/2])
  const eave=group(shell,0,3.038,1.025)
  eave.rotation.x=.202
  B(eave,0,0,.639,10.24,.148,1.24,frame)
  B(eave,0,.077,.649,10.36,.068,1.29,0x343944,metal)
  for(let i=-22;i<=22;i++){
    B(eave,i*.232,.119,.643,.034,.039,1.27,0x5b5961,metal)
    B(eave,i*.232,-.104,.65,.076,.107,1.17,oak)
  }
  B(eave,0,-.057,1.25,10.34,.154,.086,ink,metal)
  for(let x of [-4.63,4.63]){
    line(shell,[x,2.77,1.36],[x,.13,1.36],.051,0x4b403b)
    line(shell,[x,5.53,1.4],[x,3,1.4],.042,0x484345)
    line(shell,[x,2.748,2.26],[x,2.55,1.36],.048,0x4b403b)
    for(let y of [.31,1.8,3.49,4.91])ring(shell,x,y,y>3?1.4:1.36,.054,.012,brass)
  }
  for(const y of [2.69,5.49])line(shell,[-5.1,y,y>3?1.93:2.276],[5.1,y,y>3?1.93:2.276],.063,ink)
  elevations(s)
}

function elevations({shell:g,box:b,cyl,line,ring}){
  const frame=0x4d3229,zinc=0x516a66
  // A round lattice window above the entrance, under the deep eave.
  cyl(g,0,4.28,1.304,.548,.046,0xffce8c,paper,.548,[PI/2,0,0],48)
  for(const [r,k] of [[.556,.045],[.507,.014]])ring(g,0,4.28,1.346,r,k,frame,wood,0)
  for(let i=-3;i<=3;i++){
    const d=i*.133,span=2*Math.sqrt(.51**2-d*d)
    b(g,d,4.28,1.341,.018,span,.026,cedar)
    if(i%2===0)b(g,0,4.28+d,1.355,span,.024,.023,frame)
  }
  // Paired bamboo blinds, rolled to different heights over the shoji.
  for(const side of [-1,1]){
    const x=side*2.97
    b(g,x,5.23,1.401,2.546,.064,.297,frame)
    b(g,x,3.536,1.346,2.524,.091,.38,cedar)
    for(const a of [-1,1]){
      const xx=x+a*1.09
      b(g,xx,3.484,1.349,.101,.132,.278,frame)
      line(g,[xx,3.231,1.184],[xx,3.43,1.45],.058,frame,wood,.058,4)
      b(g,xx,3.814,1.37,.067,.548,.086,frame)
      b(g,xx,4.102,1.37,.086,.042,.1,brass,metal)
      const at=x+a*.573,n=a===side?(side>0?19:11):5
      for(let j=0;j<n;j++)b(g,at,5.146-j*.038,1.45,1.113,.033,.024,j%3?0xb77f4b:0xcf9b64)
      line(g,[at-.561,5.1-n*.038,1.464],[at+.561,5.1-n*.038,1.464],.064,oak,wood)
      for(const v of [-.445,0,.445])b(g,at+v,5.149-n*.019,1.467,.022,n*.038+.14,.017,frame)
    }
    // Ridge ends and verge timbers close off the two gables.
    for(const d of [-1,1]){
      line(g,[side*4.927,6.571,-1.89],[side*4.927,5.547,-1.89+d*3.469],.098,frame,wood,.098,4)
    }
    line(g,[side*5.045,6.853,-1.89],[side*5.298,6.876,-1.89],.109,0x394155,slate,.123)
    for(let j=-2;j<=2;j++)b(g,side*4.922,6.04-Math.abs(j)*.162,-1.89+j*1.12,.083,1.11-Math.abs(j)*.323,.099,frame)
    b(g,side*5.017,5.522,-1.896,.337,.127,6.98,frame)
    b(g,side*5.017,6.86,-1.89,.264,.127,.319,0x374452,slate)
  }
  // Rear service bays are screened, with the existing garden window left open.
  for(const y of [2.887,3.485,5.128,5.459])b(g,0,y,-5.363,9.864,.118,.135,frame)
  for(const x of [-4.819,-3.905,-1.36,.728,1.948,4.039,4.819])b(g,x,4.143,-5.382,.128,2.721,.141,frame)
  for(const [x,w] of [[-3.097,3.391],[2.774,3.942]]){
    for(let i=0;i<5;i++)b(g,x,3.001+i*.099,-5.364,w,.095,.067,i%2?0x774935:0x714733)
    b(g,x,3.541,-5.491,w,.063,.33,zinc,metal,[-.13,0,0])
  }
  for(const [x,w] of [[-2.633,2.37],[2.991,1.933]]){
    b(g,x,4.303,-5.382,w,1.463,.093,ink)
    b(g,x,4.307,-5.437,w-.09,1.359,.026,0x756452)
    for(const a of [-1,1]){
      const at=x+a*w*.25
      b(g,at,4.292,-5.46,w*.479,1.384,.031,a>0?0xe5bb89:0xbac4b2,paper)
      for(let j=-4;j<=4;j++)b(g,at+j*w*.051,4.295,-5.506,.034,1.401,.047,cedar)
    }
    for(const y of [3.602,4.515,5.014])b(g,x,y,-5.532,w,.069,.077,frame)
    for(const a of [-1,0,1])b(g,x+a*w*.486,4.307,-5.514,.068,1.477,.086,frame)
    b(g,x,5.128,-5.511,w+.209,.081,.429,zinc,metal,[-.194,0,0])
  }
  for(let j=0;j<8;j++)b(g,1.335,4.165+j*.093,-5.409,.896,.076,.12,cedar,wood,[-.35,0,0])
  line(g,[-5.11,5.491,-5.778],[5.11,5.491,-5.778],.067,zinc)
  for(const x of [-4.684,4.684]){
    line(g,[x,5.491,-5.77],[x,5.169,-5.45],.045,zinc)
    line(g,[x,5.169,-5.45],[x,.13,-5.45],.045,zinc)
    for(const y of [3.076,4.769])ring(g,x,y,-5.45,.048,.012,brass)
  }
}

export function shoji(s,g,x,y,z,w,h){
  const {box:B}=s
  B(g,x,y+h/2,z,w,h,.024,0xffdca4,paper)
  for(let j=-2;j<=2;j++)B(g,x+w*j/4,y+h/2,z,Math.abs(j)===2?.036:.013,h,.051,0x74412d)
  for(let j=0;j<=7;j++)B(g,x,y+h*j/7,z,w,.022,.054,0x734330)
}
