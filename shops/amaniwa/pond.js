import * as T from 'three'
import {PI,metal,slate,leaf,cream,ink} from './atelier.js'

// Fine fans and ribbon grasses use a double-sided strip with independent ribs.
function strip(points){
  const g=new T.BufferGeometry(),indices=[]
  g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
  for(let i=2;i<points.length;i+=2)indices.push(i-2,i-1,i,i-1,i+1,i)
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function aquarium(s,h){
  const {group,box:B,ball,line,rand,pick,part}=s
  const greens=[0x386639,0x629a4c,0x20634b,0x477d39,0x94a636]
  for(let i=0;i<102;i++){
    const x=rand()*1.45-.725,z=rand()*.137-.228,l=(.124+rand()*.419)*(.52+.48*Math.abs(x/.725))
    const bend=(rand()-.5)*.217,phase=rand()*5,points=[]
    for(let j=0;j<=9;j++){
      const y=j/9,a=phase+3*y,w=.016*Math.sin(y*PI)**.61
      for(const k of [-1,1])points.push([bend*y*y+.022*Math.sin(6*y+phase)+k*w*Math.cos(a),l*y,y*.087+k*w*Math.sin(a)])
    }
    part(h,strip(points),x,1.064,z,1,1,1,pick(greens),leaf)
  }
  for(let i=0;i<14;i++){
    const x=.738*Math.sin(i*4.83),z=.141*Math.cos(i*3.32)
    for(let k=0;k<10;k++){
      const a=k*2.4,l=.036+rand()*.081
      line(h,[x,1.064,z],[x+.05*Math.sin(a),1.064+l,z+.047*Math.cos(a)],.006,pick(greens),leaf,.0005,4)
    }
  }
  for(let j=0;j<4;j++){
    const x=.384-j*.161,y=1.126+j*.052
    line(h,[x,y,-.043],[x-.164,y+.057,-.042],.047,0x533a25,slate,.032,7)
    line(h,[x-.063,y+.015,-.041],[x-.114,y+.117,-.024],.021,0x54391d,slate,.004,6)
    for(let i=0;i<7;i++)ball(h,x-.084+rand()*.045,y+.063,-.03,.052,.018,.026,pick(greens),leaf,[rand(),rand()*6,rand()])
  }
  B(h,-.67,1.134,.102,.103,.077,.074,ink,metal)
  line(h,[-.661,1.101,.083],[-.661,1.105,-.189],.006,0xa8cebf,metal)
  line(h,[-.661,1.105,-.189],[-.661,1.73,-.189],.006,0xa8cebf,metal)
  const fan=[],dorsal=[]
  for(let j=0;j<=14;j++){
    const u=j/7-1,l=.056+.032*Math.sin(Math.abs(u)*2.47)
    fan.push([0,.012*u,0],[-l,.057*u,.012*Math.cos(u*5.82)])
    dorsal.push([.024-u*.04,.024,0],[.005-u*.048,.023+.032*(1-u*u),0])
  }
  const tailShape=strip(fan),fin=strip(dorsal)
  return Array.from({length:7},(_,i)=>{
    const f=group(h,0,1.36,0)
    f.userData.moving=true
    const c=[0xf66a20,0xea4529,0xffaf18,0xf66227,0xfc671c,0xe74418,0xeae1bb][i]
    const geo=new T.SphereGeometry(1,20,12),p=geo.attributes.position
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),w=.94+x*.258-.23*Math.max(-x,0)
      p.setXYZ(j,x,.089*x*x+p.getY(j)*w,p.getZ(j)*w)
    }
    geo.computeVertexNormals()
    part(f,geo,0,0,0,.089,.043,.029,c,12)
    part(f,fin,-.011,.005,0,1,1,1,c,12)
    const tail=group(f,-.068,.002,0)
    part(tail,tailShape,0,0,0,1,1,1,i%3?c:0xe88149,12)
    for(let j=-3;j<=3;j++){
      const u=j/3
      line(tail,[0,.012*u,0],[-.054-.031*Math.sin(Math.abs(u)*2.47),.056*u,.012*Math.cos(u*5.82)],.0014,0xffc888,12,.0005,4)
    }
    for(const a of [-1,1]){
      ball(f,.061,.009,.021*a,.01,.01,.004,0xe3bb73,12)
      ball(f,.062,.009,.024*a,.0068,.0068,.003,0x151b27)
      ball(f,.065,.012,.026*a,.0023,.0023,.001,cream,12)
      ball(f,.012,-.014,a*.029,.024,.008,.013,0xffac55,12,[0,.25*a,.44])
      if(i%3!==1){
        ball(f,.007,.015,a*.023,.018,.021,.006,i===6?0xda3813:cream,12,[0,0,-.28])
        ball(f,-.03,.007,a*.019,.013,.009,.005,i===6?0xe74421:cream,12)
      }
    }
    ball(f,.086,-.003,0,.006,.004,.008,0xce4f29,12)
    f.scale.setScalar(.644+rand()*.312)
    return {f,tail}
  })
}
