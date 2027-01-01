import * as T from 'three'
import {parts,paint,seeded} from './parts.js'
import {panel} from './facade.js'
import {dockX,addCanopy} from './service.js'

const half=Math.PI/2
export function paving(style,w,h){
  const rand=seeded(770)
  const surf=paint(1024,1024,(c,size)=>{
    const tile=style==='tile'
    c.fillStyle=tile?'#907e6d':style==='road'?'#71727b':'#a7aaa4'
    c.fillRect(0,0,size,size)
    if(tile){
      for(let x=0;x<size;x+=128)for(let y=0;y<size;y+=128){
        c.fillStyle='#e1d5bd';c.fillRect(x+1,y+1,126,126)
        c.fillStyle=['#bfae9c','#bfae98','#c6b29d','#b6a38e','#c0aa95'][Math.floor(rand()*5)]
        c.fillRect(x+3,y+3,124,124)
      }
    }
    const pixels=c.getImageData(0,0,size,size),b=pixels.data
    for(let i=0;i<b.length;i+=4){
      const k=(rand()+rand()-1)*(tile?13:style==='road'?48:55)
      b[i]+=k;b[i+1]+=k;b[i+2]+=k
    }
    c.putImageData(pixels,0,0)
    if(style==='concrete'){
      // Small aggregate and rubbed patches stay visible at grazing angles.
      for(let j=0;j<18000;j++){
        c.fillStyle=j%3?'#35403950':'#f7f4e877'
        c.fillRect(rand()*size,rand()*size,rand()*4+1,rand()*4+1)
      }
      for(let j=0;j<240;j++){
        const x=rand()*size,y=rand()*size,r=rand()*84+15
        const wash=c.createRadialGradient(x,y,0,x,y,r)
        wash.addColorStop(0,j%2?'#3c413a24':'#fdf3df32');wash.addColorStop(1,'#544f4800')
        c.fillStyle=wash;c.fillRect(x-r,y-r,2*r,2*r)
      }
      for(const count of [4,2]){
        for(let i=0;i<size;i+=size/count){
          c.fillStyle='#272a26be';c.fillRect(i,0,2.1,size)
          c.fillStyle='#fffce45a';c.fillRect(i+2.1,0,1.4,size)
          for(let j=0;j<36;j++){
            c.fillStyle='#42403844'
            c.fillRect(i-rand()*3,rand()*size,rand()*6,rand()*12)
          }
        }
        c.translate(size,0);c.rotate(half)
      }
    }
    if(!tile){
      for(let i=0;i<3600;i++){
        c.fillStyle=i%2?'#f6d6b631':'#28222737'
        c.fillRect(rand()*size,rand()*size,rand()*4+1,rand()*3+1)
      }
    }
  })
  surf.wrapS=surf.wrapT=T.RepeatWrapping
  const period=style==='tile'?3.2:7
  if(style==='concrete')surf.repeat.set(w/4.128,h/4.8)
  else surf.repeat.set(w/period,h/period)
  return surf
}

export function addSite(group){
  const {box,mat,mesh,rod}=parts(group)
  function ground(style,w,h,z,y,step){
    mesh(new T.PlaneGeometry(w,h,Math.ceil(w/step),Math.ceil(h/step)),0,y,z,
      mat(0xffffff,{name:({tile:"Porch",road:"Asphalt",concrete:"Yard"})[style],map:paving(style,w,h),roughness:style==='tile'?.58:.91}),[-half,0,0])
  }
  ground('road',30,17,8.5,-.12,.235)
  ground('concrete',28,28,-14,-.12,.15)
  ground('tile',23.68,3.2,1.45,0,.12)
  box(0,-.087,1.45,23.68,.158,3.2,0xaca298)
  // A kerb ramp connects the trolley lane and automatic doors.
  const ramp=new T.Shape()
  ramp.moveTo(0,-.12);ramp.lineTo(0,.007);ramp.lineTo(-1.48,-.12);ramp.closePath()
  mesh(new T.ExtrudeGeometry(ramp,{depth:2.52,bevelEnabled:false}),4.355,0,3.2,0xc0b6a7,[0,half,0])
  for(let j=1;j<=10;j++)box(5.615,.009-j*.01073,3.2+j*.125,2.495,.004,.014,0xa0978c,[.0856,0,0])
  const edge=0xc1beb5
  for(let k=0;k<24;k++)box(k*.986-11.34,-.058,3.127,.977,.131,.154,edge)
  for(const k of [-1,1]){
    box(11.871*k,-.059,1.516,.065,.13,3.36,edge)
    for(let j=0;j<27;j++)box(13.24*k,-.111,-j*.78,.33,.022,.77,0x50525c)
  }
  const stop= new T.Shape()
  stop.moveTo(-.166,0);stop.lineTo(-.092,.138);stop.lineTo(.092,.138);stop.lineTo(.166,0);stop.closePath()
  const chock=new T.ExtrudeGeometry(stop,{depth:1.19,bevelSegments:1,bevelSize:.008,bevelThickness:.007})
  for(const x of [-10.45,-7.4,-4.35,-1.3,1.75,9.75]){
    mesh(chock,x-.595,-.114,4.106,0xb5b2aa,[0,half,0])
    for(const k of [-1,1])rod([x+k*.382,.024,4.10],[x+k*.382,.029,4.10],.025,0x747272)
  }
  for(const x of [-11.98,-8.93,-5.88,-2.83,.22,3.27,8.22,11.27]){
    box(x,-.116,6.72,.104,.008,6.72,0xe2dfd7)
    box(x,-.116,10.06,.297,.008,.08,0xe5e4df)
  }
  // Recessed slot at the foot of the service yard.
  box(.02,-.115,-20.45,24,.009,.214,0x57575a)
  for(const z of [-20.535,-20.365])box(0,-.105,z,24,.015,.022,0x999897)
  for(let k=0;k<240;k++)box(k*.1-11.95,-.108,-20.45,.024,.014,.172,0x939495)
}

const left=dockX-3.61,right=dockX+3.61
const cap=0xbcc0c6
export function dockRoof(group){
  const slab=panel(group),{box}=parts(group)
  slab(dockX,4.14,-15.426,7.22,2.018,.148,0xc1b7a9)
  slab(dockX,4.91,-14.55,7.22,.175,1.80,0x8c9097,.48)
  box(dockX,5.17,-15.406,7.22,.045,.231,cap)
  for(let x=Math.ceil(left);x<right;x++){
    box(x,4.158,-15.506,.016,1.924,.014,0x8a8d94)
    box(x,5.007,-14.505,.023,.022,1.8,0x72757d)
  }
  addCanopy(group)
}

function addFences(group,{rearZ=-27.36,woven=true}={}){
  const {box,mesh,rod,mat}=parts(group)
  // Each diamond spans two staggered steps, about 135 × 153 px in the dock view.
  const stepX=.0418,stepY=.04725
  const wire=paint(256,256,c=>{
    for(const sign of [-1,1]){
      c.beginPath()
      c.moveTo(0,sign<0?256:0)
      c.lineTo(122,128-sign*6)
      c.bezierCurveTo(125,128+sign*4,131,128-sign*4,134,128+sign*6)
      c.lineTo(256,sign<0?0:256)
      for(const [w,color] of [[15,'#2f3837'],[11,'#61716d'],[4,'#95a3a0']]){
        c.lineWidth=w;c.strokeStyle=color;c.stroke()
      }
    }
  })
  wire.wrapS=wire.wrapT=T.RepeatWrapping
  const green=mat(0x566651,{roughness:.52,metalness:.23})
  // The first bay passes close to the lens. The two wires separate at every twist.
  function weave(x,z,w){
    const metal=mat(0x586452,{metalness:.28,roughness:.51})
    const cols=Math.round(w/stepX),rows=Math.round(1.96/stepY)
    for(let i=0;i<cols;i++){
      const path=[]
      for(let j=0;j<=rows;j++){
        const u=(i+j+1)%2
        path.push(new T.Vector3(x-.008-stepX*(i+u),.0265+stepY*j,z+(u?-.0028:.0028)))
      }
      mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path,false,'catmullrom',.24),rows*2,.0028,4),0,0,0,metal)
    }
  }
  function run(x,z,dx,dz){
    const w=Math.hypot(dx,dz),n=Math.round(w/2),map=wire.clone()
    const angle=Math.atan2(-dz,dx)
    const near=woven&&dz===0?w/n:0
    if(near)weave(x,z,near)
    map.repeat.set((w-near)/(2*stepX),1.96/(2*stepY))
    mesh(new T.PlaneGeometry(w-near,1.96,Math.ceil(w),3),x+(dx-near)/2,.99,z+dz/2,
      mat(0xffffff,{map,alphaTest:.22,side:T.DoubleSide}),[0,angle,0])
    box(x+dx/2,-.071,z+dz/2,w,.098,.142,0x969898,[0,angle,0])
    for(const y of [.01,1.97])rod([x,y,z],[x+dx,y,z+dz],.019,green)
    rod([x,1.11,z],[x+dx,1.11,z+dz],.0028,green)
    for(let i=0;i<=n;i++){
      const px=x+dx*i/n,pz=z+dz*i/n
      rod([px,-.04,pz],[px,2,pz],.027,green)
      for(const h of [.008,1.97,2.003])rod([px,h-.012,pz],[px,h+.012,pz],.032,green)
    }
  }
  for(const s of [-1,1])run(s*13.58,-.23,0,rearZ+.23)
  const gate=dockX-.189
  run(gate,rearZ,-13.58-gate,0)
}

export function addEnvelope(group,fence){
  const {box,rod,mesh,mat}=parts(group),slab=panel(group)
  const concrete=0x9b9da1,metal=mat(0xbcc0c6,{roughness:.48,metalness:.24}),dark=0x51545e
  // Steel cladding over a low concrete plinth with a parapet and flat, drained roof.
  for(const [a,b] of [[-11.5,left],[right,11.5]]){
    slab((a+b)/2,2.524,-15.426,b-a,5.25,.148,0xc1b7a9)
    slab((a+b)/2,4.91,-14.55,b-a,.175,1.80,0x8c9097,.48)
    box((a+b)/2,5.17,-15.406,b-a,.045,.231,cap)
  }
  slab(0,4.91,-6.9,22.90,.175,13.5,0x8c9097,.48)
  box(0,3.8,-.14,22.85,.5,.26,0xd0c8be)
  box(0,-.07,-7.75,22.98,.135,15.46,concrete)
  for(let i=-11;i<=11;i++){
    const inside=i>left&&i<right
    if(!inside)box(i,2.53,-15.506,.016,5.18,.014,0x8a8d94)
    box(i,5.007,inside?-6.83:-7.73,.023,.022,inside?13.47:15.27,0x72757d)
  }
  addFences(group,fence)
  for(const s of [-1,1]){
    slab(11.425*s,2.52,-7.75,.15,5.25,15.5,0xb6b5b3)
    box(11.425*s,5.171,-7.75,.237,.049,15.59,metal)
    box(11.516*s,.118,-7.75,.046,.467,15.5,concrete)
    for(let j=0;j<15;j++)box(11.502*s,2.761,-j-1,.012,4.8,.018,0x7f7f81)
    for(const h of [1.899,3.39])box(s*11.51,h,-7.75,.024,.022,15.5,0x899098)
    for(const z of [-.27,-9.09,-15.20]){
      rod([s*11.618,.05,z],[s*11.618,5.04,z],.059,metal)
      for(let j=0;j<4;j++){
        const y=.26+1.334*j
        rod([s*11.618,y,z],[s*11.618,y+.048,z],.072,dark)
        box(11.541*s,y,z,.164,.046,.041,metal)
      }
      box(11.60*s,5.019,z,.236,.185,.257,metal)
    }
    for(const z of [-4.9,-11.98]){
      box(s*11.534,1.079,z,.066,2.389,1.284,dark)
      box(s*11.591,1.063,z,.047,2.305,1.16,0x777e8a)
      for(let i=0;i<8;i++)box(11.621*s,.151+.037*i,z,.022,.011,.67,dark)
      box(s*11.65,.956,z+.46,.061,.172,.067,0xc3c3c1)
      box(s*11.54,2.639,z,.154,.129,.565,dark)
      box(s*11.56,2.575,z,.132,.039,.484,mat(0xf5f6ff,{emissive:0xefeaff,emissiveIntensity:1.55}))
    }
    // Corner of the front apron and downpipe, visible from the car park.
    const pipeX=s===1?10.52:-10.93
    rod([pipeX,0,.251],[pipeX,3.51,.251],.055,metal)
    for(const y of [.32,1.93,3.26])rod([pipeX,y,.251],[pipeX,y+.048,.251],.07,dark)
  }
  box(10.996,1.125,.21,.749,2.25,.072,dark)
  box(10.996,1.095,.248,.682,2.157,.024,0x999793)
  for(let j=0;j<6;j++)box(11,.178+j*.027,.269,.40,.009,.019,dark)
  box(10.744,1.12,.299,.042,.146,.075,dark)
  box(11.017,2.57,.235,.23,.343,.164,concrete)
  box(11.017,2.602,.322,.185,.167,.05,0x606269)
  // A small rack of roof condensers with raised fan guards.
  for(const x of [-8,-5.8,5.4,7.6]){
    for(const v of [-.6,.6])box(x+v,5.087,-10.46,.139,.17,2.23,dark)
    box(x,5.55,-10.46,1.65,.81,2.14,0xb6b8bc)
    for(const z of [-10.954,-9.96]){
      rod([x,5.95,z],[x,5.986,z],.432,0x343641,32)
      for(let j=1;j<6;j++)mesh(new T.TorusGeometry(j*.078,.009,4,24),x,5.998,z,metal,[half,0,0])
      box(x,6,z,.81,.014,.024,metal)
    }
    for(let j=0;j<9;j++)box(x,5.275+j*.067,-9.382,1.415,.034,.026,dark)
  }
  box(0,5.118,-11.81,14.8,.226,.357,metal)
  for(const x of [-2,3.3])box(x,5.18,-7.9,.46,.34,7.53,metal)
}
