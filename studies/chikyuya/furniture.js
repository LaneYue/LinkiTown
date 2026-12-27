import {PI,tau,cos,sin,sides,at,box,soft,cyl,orb,rod,ring,tube,quad,turn,surface,around,tint,rnd,pick} from './draw.js'
import {art,teak,oak,walnut,ebony,iron,brass,gold,ceramic,glow,shade,drape,sheer,blade} from './materials.js'
import {flower} from './plants.js'
export const covers=[0x663722,0x774236,0x96432d,0x274446,0x3e525e,0x385447,0x9e7132,0xb89750,0x96674e,0x60222d,0x343549]
export const fabrics=[0x742737,0x204e49,0x285265,0x78642e]
export function bookcase(x,y,z,w,h,angle=0,rows=5){
  at(x,y,z,angle,()=>{
    box(0,h/2,-.152,w,h,.07,ebony)
    for(const s of sides){
      box(s*(w/2-.042),h/2,0,.084,h,.38,walnut)
      box(s*(w/2-.044),h/2,.194,.064,h,.041,teak)
    }
    for(const [yy,over,t] of [[.06,.06,.119],[h-.11,.04,.084],[h-.05,.113,.065],[h,.189,.043]])box(0,yy,0,w+over,t,.46,walnut)
    const dy=(h-.257)/rows
    for(let j=0;j<rows;j++){
      const level=.144+j*dy
      box(0,level,0,w-.13,.037,.36,teak)
      if(j%3===1){
        books(-w/2+.103,level+.019,.136,w*.51,dy-.054)
        vase(w*.263,level+.019,.017,dy*.73,pick([0x698380,0xe2bd76,0xb66847]))
      }else books(-w/2+.1,level+.019,.133,w-.193,dy-.058)
    }
  })
}
export function books(x,y,z,w,h){
  let xx=x
  while(xx<x+w-.043){
    const thick=.03+.053*rnd(),high=h*(.631+rnd()*.364),d=high*.687,m=pick(covers)
    box(xx+thick/2,y+high/2,z-d/2,thick-.003,high,d,m)
    box(xx+thick/2,y+high+.001,z-d/2,thick-.012,.002,d-.017,0xecd2a6)
    const bands=rnd()>.44?2:1
    for(const dy of [.12,.82])for(let i=0;i<bands;i++)box(xx+thick/2,y+high*dy+.009*i,z+.001,thick-.006,.003,.003,brass)
    if(rnd()>.46)box(xx+thick/2,y+high*.61,z+.002,thick*.69,.038,.003,pick([0xdfc69b,0x927241]))
    xx+=thick
  }
}
export function drawer(x,y,z,w,h,m=teak){
  box(x,y,z,w,h,.044,m)
  box(x,y,z+.028,w-.032,h-.024,.021,tint(m,.93))
  for(const s of (w>.59?sides:[0])){
    const p=x+s*w*.305
    cyl(p,y,z+.049,.027,.013,brass,.027,12,[PI/2,0,0])
    orb(p,y,z+.066,.022,.022,.029,gold)
    if(w>.46)ring(p,y-.022,z+.065,.031,.004,brass,[0,0,0],12)
  }
}
export function dresser(x,y,z,w,h,d,m=teak){
  for(const s of sides)for(const t of sides)turn(x+s*(w/2-.085),y,z+t*(d/2-.083),[[.035,0],[.064,.019],[.075,.076],[.054,.12],[.076,.196]],m,10)
  box(x,y+h/2+.073,z,w-.023,h-.207,d-.051,walnut)
  box(x,y+.167,z,w,.067,d,m)
  const height=(h-.279)/3
  for(let i=0;i<3;i++){
    const count=i===2?3:2
    for(let j=0;j<count;j++)drawer(x+(j-(count-1)/2)*(w-.107)/count,y+.212+(i+.5)*height,z+d/2-.012,(w-.107)/count-.018,height-.013,m)
  }
  box(x,y+h-.078,z,w+.024,.046,d+.019,walnut)
  soft(x,y+h-.032,z,w+.074,.064,d+.063,m,.013)
}
export function vase(x,y,z,h,c){
  at(x,y,z,0,()=>{
    turn(0,0,0,[[0,0],[.243,.004],[.248,.05],[.187,.096],[.326,.27],[.359,.501],[.331,.611],[.143,.803],[.14,.912],[.21,.979],[.212,1],[.151,.998],[.076,.889]],ceramic(c),20)
    for(const [a,r] of [[.084,.211],[.507,.36],[.797,.154],[.966,.205]])ring(0,a,0,r,.012,brass,undefined,16)
    cyl(0,.899,0,.105,.019,0x38221a)
  },h)
}
export function bouquet(x,y,z,h){
  vase(x,y,z,h,0xfff1d4)
  at(x,y+.835*h,z,0,()=>{
    for(let i=0;i<43;i++){
      const a=i*2.399963,d=.124+.677*rnd(),b=d*sin(a),v=d*cos(a),high=1.11-d*.744+rnd()*.44
      rod([0,0,0],[b,high,v],.016,0x697037,.009,5)
      orb(.55*b,.64*high,.55*v,.072,.184,.054,blade(pick([0x7f904b,0x4a6c40,0x586e44])),[.43,a,-.68],true)
      flower(b,high,v,.134+rnd()*.122,pick([0xffcd72,0xf5a282,0xeeab98,0xffebe0,0xf3e0b6,0xbab4d1,0xe98562]),6)
    }
  },h)
}
export function chair(x,y,z,yaw,color=0x76293b,scale=1){
  at(x,y,z,yaw,()=>{
    for(const s of sides){
      for(const t of sides)turn(.186*s,0,t*.172,[[.019,0],[.024,.031],[.016,.145],[.028,.251],[.023,.279],[.036,.315],[.026,.347],[.032,.431]],walnut,10)
      rod([s*.201,.407,-.164],[s*.185,.998,-.267],.024,walnut)
      orb(s*.185,1.009,-.268,.032,.041,.032,brass)
    }
    soft(0,.414,0,.473,.079,.445,walnut,.033)
    soft(0,.469,0,.469,.105,.436,color,.047)
    soft(0,.81,-.239,.403,.369,.061,walnut,.029,[-.16,0,0])
    soft(0,.81,-.215,.351,.325,.056,color,.027,[-.16,0,0])
    for(let i=-3;i<=3;i++)orb(i*.048,.953,-.208,.006,.006,.006,gold,undefined,true)
  },scale)
}
export function stool(x,y,z,h=.52){
  around(4,a=>rod([x+sin(a)*.203,y,z+cos(a)*.203],[x+sin(a)*.109,y+h-.024,z+cos(a)*.109],.022,teak,.031))
  ring(x,y+h*.314,z,.172,.012,iron)
  cyl(x,y+h-.047,z,.185,.066,teak,.178,24)
  cyl(x,y+h-.014,z,.166,.028,oak,.166,24)
}

function medallion(c,x,y,r,n=8){
  c.save();c.translate(x,y)
  for(let i=0;i<n;i++){
    c.rotate(tau/n)
    c.beginPath();c.moveTo(0,0);c.lineTo(-r*.19,r*.65);c.lineTo(0,r);c.lineTo(r*.19,r*.65)
    c.closePath();c.fill();c.stroke()
  }
  c.restore()
}
export function rug(x,z,w,d,y=.009,green=false){
  const m=art(green?'Sage kilim':'Madder kilim',1024,768,(c,W,H)=>{
    const red=green?'#465e58':'#863029',mid=green?'#9d7943':'#d6915d',white='#f7dfb9'
    c.fillStyle=red;c.fillRect(0,0,W,H)
    c.lineWidth=3
    for(let i=0;i<9;i++){
      const k=i*13+6
      c.strokeStyle=i%2?'#daa669':white
      c.lineWidth=i===4?56:i%2?3:7;c.strokeRect(k,k,W-2*k,H-2*k)
    }
    c.strokeStyle=mid;c.fillStyle=red;c.lineWidth=2
    for(let j=0;j<2;j++){
      for(let i=54;i<W-30;i+=39.75)medallion(c,i,j?H-57:57,24)
      for(let i=94;i<H-67;i+=38.7)medallion(c,j?W-57:57,i,22)
    }
    c.fillStyle='#253c42'
    for(let i=-8;i<=8;i++)for(let j=-5;j<=5;j++){
      if((i+j)%2)continue
      const a=i*45+W/2,b=j*48+H/2
      c.fillStyle=j%2?'#1c3e39':mid
      medallion(c,a,b,29,4)
      c.fillStyle=white;medallion(c,a,b,11)
    }
    for(let i=-1;i<=1;i++){
      c.fillStyle='#1d3d3a';medallion(c,W/2+i*245,H/2,i?111:167,12)
      c.fillStyle=white;medallion(c,W/2+i*245,H/2,i?72:124,8)
      c.fillStyle=red;medallion(c,W/2+i*245,H/2,48,8)
    }
    c.fillStyle='#2316191e'
    for(let i=0;i<768;i+=3)c.fillRect(0,i,1024,1)
  })
  quad(x,y,z,w,d,m,[-PI/2,0,0])
  for(const s of sides)for(let i=0;i<87;i++)box(x+(i/87-.491)*w,y-.001,z+s*(d/2+.024),.011,.005,.059+rnd()*.023,0xe1cfb0)
}
export function curtains(x,y,z,w,h,angle,lace=false){
  at(x,y,z,angle,()=>{
    rod([-w*.5-.291,h+.057,.036],[w*.5+.291,h+.057,.036],.02,brass)
    for(const s of sides){
      orb(s*(w*.5+.316),h+.057,.036,.058,.058,.058,gold)
      const pts=[],ix=[]
      for(let j=0;j<=32;j++)for(let i=0;i<=36;i++){
        const v=j/32,u=i/36,tie=Math.exp(-((v-.362)**2)/.021)
        const width=.231+.221*v+.081*Math.cos(v*tau*1.1)-.154*tie
        const a=s*(w*.541+width*(u-.51)-.083+.145*tie)
        pts.push([a,h*v+.027*sin(u*18.85)*(1-v),.081+(.045-.029*tie)*cos(u*29.4)+.114*sin(v*PI)])
        const b=pts.length-1
        if(i*j)ix.push(b-38,b-37,b,b-38,b,b-1)
      }
      surface(pts,ix,null,drape)
      const px=s*(w*.541+.061),py=h*.362
      ring(px,py,.174,.117,.016,gold,undefined,20)
      tube([[px,py,.282],[px-.07*s,py-.06,.285],[px-.093*s,py-.22,.246]],.009,brass)
      cyl(px-.093*s,py-.242,.246,.035,.106,brass,.009)
      for(let i=-3;i<=3;i++)ring(s*w*.51+i*.068,h+.031,.047,.044,.008,brass,[0,PI/2,0],12)
    }
    if(lace)quad(0,h*.49,-.035,w,h*.948,sheer)
  })
}
export function landscape(x,y,z,w,h,style=0){
  const image=art('Hill etching '+style,432,344,(c,W,H)=>{
    const sky=c.createLinearGradient(0,0,0,H)
    sky.addColorStop(0,style?'#547480':'#31516b');sky.addColorStop(.63,'#e8b477');sky.addColorStop(1,'#e9cd91')
    c.fillStyle=sky;c.fillRect(0,0,W,H)
    c.fillStyle='#ffe0a6';c.beginPath();c.arc(W*.71,108,37,0,tau);c.fill()
    for(let i=0;i<4;i++){
      c.beginPath();c.moveTo(0,H)
      for(let j=0;j<=W;j+=3)c.lineTo(j,134+i*48+28*cos(j/66+i)+8*sin(.066*j+i*3)+rnd()*12)
      c.lineTo(W,H);c.fillStyle=['#8a7967','#686658','#4d4d3e','#303b37'][i];c.fill()
    }
    for(let j=0;j<17;j++){
      const x=(j*153)%453-14,y=180+rnd()*146
      c.fillStyle=pick(['#bb8857','#edc282','#e1a96b']);c.fillRect(x,y,33,26)
      c.beginPath();c.moveTo(x-3,y);c.lineTo(x+13,y-14);c.lineTo(x+35,y);c.fillStyle='#793f27';c.fill()
      c.fillStyle='#363632';c.fillRect(x+5,y+9,6,10);c.fillRect(x+19,y+8,7,9)
    }
  })
  box(x,y,z,w,.001+h,.047,walnut)
  box(x,y,z+.021,w-.063,h-.063,.027,0xe4c798)
  quad(x,y,z+.038,w*.744,h*.713,image)
  for(const s of sides){
    box(x+s*(w/2-.029),y,z+.027,.047,h,.042,brass)
    box(x,y+s*(h/2-.029),z+.027,w,.047,.042,brass)
  }
}
export function lamp(x,y,z,h,green=false){
  at(x,y,z,0,()=>{
    turn(0,0,0,[[.006,0],[.176,0],[.164,.048],[.126,.061],[.084,.174],[.05,.184],[.031,.28],[.022,.312],[.024,.787],[.045,.802]],brass)
    orb(0,.697,0,.094,.132,.094,glow)
    if(green){
      soft(0,.78,0,.674,.239,.384,ceramic(0x20634c),.106)
      for(const s of sides)rod([s*.31,.774,.019],[s*.292,.749,.222],.017,brass)
    }else{
      turn(0,0,0,[[.343,.625],[.186,.984],[.174,.989]],shade,28)
      ring(0,.627,0,.343,.013,brass)
      ring(0,.983,0,.184,.012,brass)
      around(24,a=>rod([sin(a)*.34,.63,.34*cos(a)],[.188*sin(a),.982,.188*cos(a)],.004,0xaf6a3b,.004,4))
      orb(0,1,0,.038,.058,.038,gold)
    }
  },h)
}
export function chandelier(x,y,z){
  at(x,y,z,0,()=>{
    rod([0,.006,0],[0,3.416-y,0],.016,brass)
    for(let k=0;k<7;k++)ring(0,.435+k*.083,0,.047,.008,brass,[0,k*PI/2,0],12)
    turn(0,0,0,[[.017,-.183],[.081,-.095],[.103,-.092],[.073,-.028],[.143,.025],[.147,.063],[.087,.111],[.047,.148],[.086,.217],[.036,.335],[.043,.396],[.007,.514]],brass)
    around(8,a=>{
      at(0,0,0,a,()=>{
        tube([[0,.121,.038],[0,-.016,.253],[0,-.048,.415],[0,.036,.517],[0,.172,.509]],.014,brass)
        tube([[0,.126,.142],[0,.211,.29],[0,.146,.375],[0,.043,.29],[0,.047,.25]],.009,gold)
        cyl(0,.153,.514,.05,.073,brass,.093)
        cyl(0,.244,.514,.029,.136,0xffe4bd)
        orb(0,.369,.514,.041,.091,.041,glow)
        for(let j=0;j<=11;j++){
          const u=j/11,angle=u*PI/4
          orb(.5*sin(angle),.161-.215*sin(PI*u),.5*cos(angle),.014,.021,.014,gold,undefined,true)
        }
        orb(0,-.138,.4,.022,.078,.022,ceramic(0xffd5a3))
      })
    })
  })
}
