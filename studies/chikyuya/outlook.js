// Distant setting for the viewer and still cameras only, kept out of the editable house.
import {PI,tau,sin,cos,pick,rnd,sides,at,box,rod,orb,profile,beam,layer,finish,tint,surface} from './draw.js'
import {bank,grade,road,front,back,halfWidth} from './site.js'
import {tree} from './plants.js'
import {rock} from './materials.js'

function ridge(radius,base,step,c){
  const n=300,pts=[],ix=[]
  for(let i=0;i<=n;i++){
    const a=tau*i/n,s=sin(a),t=cos(a)
    const h=base+step*(.509+.37*sin(6*a+step)+.13*sin(15*a-step)+.056*sin(33*a)+.067*rnd())
    pts.push([radius*s,-43,radius*t],[radius*s,h,radius*t])
    if(!i)continue
    const b=i*2
    ix.push(b-2,b-1,b,b,b-1,b+1)
  }
  surface(pts,ix,null,c)
}
function dwelling(x,y,z,w,h,d,lod){
  const c=lod?.16:.07
  const wall=tint(pick([0xd9ccb1,0xd9d3ca,0xc7c6b8,0x929fa7,0xa09fa0,0xd4b391]),.77+.41*rnd())
  const slate=pick([0x616b7b,0x6d6c70,0x4f6670,0x91584a,0x658782])
  at(x,y,z,PI*.5*Math.round(4*rnd())+.17*(rnd()-.5),()=>{
    box(0,h/2-1.5,0,w,h+3,d,wall)
    if(rnd()<.73){
      const rise=w*.188
      for(const s of sides)box(w*.248*s,h+rise*.468,0,w*.601,.132,d+.462,slate,[0,0,-.37*s])
      profile([[-w/2,h],[0,h+rise],[w/2,h]],0,d,wall)
      box(0,h+rise,0,.126,.133,d+.521,slate)
    }else box(0,h+.081,0,w+.146,.244,d+.151,slate)
    for(const s of sides){
      for(let j=0;j<h/3-.28;j++)for(let i=-1;i<=1;i+=2){
        const a=1.441+j*2.68
        if(a>h-.45)continue
        const glass=rnd()<.116?0xffdb98:0x5b717c
        box(i*w*.214,a,s*(d/2+c*.12),w*.243,1.029,.064,glass)
        box(i*w*.214,a,s*(d/2+.06),.056,1.034,.052,wall)
        box(i*w*.214,a+.552,s*(d/2+.083),w*.291,.076,.191,slate)
        box(s*(w/2+.014),a,d*i*.249,.07,.903,w*.215,glass)
      }
    }
  })
}
function grove(x,y,z,scale){
  const h=scale*(2.448+2*rnd())
  rod([x,y,z],[x,y+h,z],.208,0x524a38,.096)
  for(let j=0;j<7;j++){
    const a=2.4*j,r=j===0?0:scale*(.622+rnd()*.72)
    orb(x+r*sin(a),y+h-r*.511,z+r*cos(a),scale*1.26,scale*(1.22+.417*rnd()),scale,pick([0x637d4d,0x536a48,0x819659,0x647d49]),[.17,a,.2],true)
  }
}
export function outlook(){
  layer('Context',()=>{
    box(0,road-.153,16.19,55,.179,7.39,rock(0x7e7970))
    box(1.16,road-.089,14.229,9.282,.221,3.46,rock(0x7f8742))
    for(const s of sides){
      box(s*18.56,road-.155,8.51,13.46,.183,8.008,rock(0x7e7970))
      box(s*19.4,road-.56,4.89,15.11,1.04,2.74,rock(0xb9ac8e))
      box(s*19.4,road-1.893,4.445,15.11,4.626,.61,rock(0xaaa692))
      box(s*18.9,-3.919,-1.05,14.342,.335,14.452,0x75854d,[-.442,0,0])
      tree(s*14.817,-3.475,.479,8.53)
      tree(s*14.16,-6.426,-9.953,7.063)
      tree(s*19.125,-6.42,-15.42,6.48)
      box(s*18.9,-7.839,-9.851,14.342,2.12,9.816,0x638144)
      for(let i=0;i<2;i++){
        const x=s*(10.86+6.613*i)
        dwelling(x,-.33,23,5.52,5.64,5.486,false)
        if(i)grove(x,-1.328,21.683,.796)
      }
    }
    box(0,bank-.144,-18.623,64,.244,13.792,rock(0x738747))
    box(0,road-.664,29,79,1.123,23,0x939268)
    box(0,-13,-82,198,1,125,0x81937e)
    for(let j=0;j<32;j++)grove((rnd()-.5)*56,-11.748,-26.89-rnd()*8,.638+.496*rnd())
  })
  layer('Town',()=>{
    for(const s of sides)for(let i=-4;i<=4;i++){
      dwelling(s*(32.38+5*rnd()),Math.max(-10,-5.1+1.98*i),i*8.145,4.877,4.108+2.361*rnd(),5,false)
    }
    for(let j=0;j<9;j++)for(let i=-11;i<=11;i++){
      const x=i*8.137+rnd()*3.34,z=-28.617-7.182*j-rnd()
      const y=-11.39+1.71*sin(x*.077-j*.37)-1.5*sin(j*.401)
      dwelling(x,y,z,4.01+2*rnd(),3.87+3.959*rnd(),5.31,true)
      if(i%2)grove(x+3.424,y,z+2.287,1.496)
    }
    for(let i=0;i<150;i++){
      const x=rnd()*241-120,h=7+17*rnd(),w=3.111+5.716*rnd(),z=-106-41*rnd()
      box(x,-13+h/2,z,w,h,4.44,pick([0x6a7681,0x85949e,0xb1b6b0,0xa0acac]))
      for(let j=-11;j<h-14;j+=2.04)box(x,j,z+2.272,w*.864,.79,.041,0x677a8a)
    }
    ridge(240,9.338,31,0x98b5c1)
    ridge(191,4.008,21,0x7495a1)
    ridge(161,-2.337,15,0x668594)
  })
}
