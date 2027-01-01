import * as T from 'three'
import {createWetMaterial} from './wet-shader.js'

const {sin,cos,PI}=Math
const {smoothstep,lerp}=T.MathUtils

// One continuous mortar bed and one draw call for the staggered slabs.
// Each course vertex stores pigment, occlusion, hue and the height of the bevel.
export function addEastPaving(ground,b,home,{bottom,porch,bend,climb,grade,lights}){
  const toss=i=>{const n=sin(123.743*i+11.37)*9165.17;return n-Math.floor(n)}
  const slabs=new T.BufferGeometry(), pos=[],normal=[],surface=[],idx=[]
  const slopeN=[0,cos(grade),sin(grade)],run=bottom-porch
  function vertex(x,z,lift,n,parameters){
    pos.push(x,climb(z)+lift,z)
    normal.push(...n)
    surface.push(...parameters)
    return pos.length/3-1
  }
  const bed=[1,.42,.44,0]
  vertex(33,bottom,-.004,slopeN,bed)
  vertex(41,bottom,-.004,slopeN,bed)
  vertex(41,porch,-.004,slopeN,bed)
  vertex(33,porch,-.004,slopeN,bed)
  idx.push(0,1,2,0,2,3)
  const rows=34
  const across=(i,r)=>32.69+.821*i+.4105*(r%2)+.112*(toss(i*9+r*43)-.5)
  const along=r=>bottom-run*(r+(r===0||r===rows?0:.11*sin(r*2.07)))/rows
  for(let r=0;r<rows;r++){
    const near=along(r),far=along(r+1),zc=(near+far)/2
    const mid=bend((bottom-zc)/run)
    for(let i=0;i<=10;i++){
      const start=Math.max(33,across(i,r)),end=Math.min(41,across(i+1,r))
      if(start>mid+2.12||end<mid-2.12||end-start<.13)continue
      const k=17*r+i+43
      const x0=start+.005,x1=end-.005,z0=near-.006,z1=far+.006,xc=(x0+x1)/2
      const height=.006+.0025*(toss(k)-.5)
      const hue=toss(k*17+3), shade=.91+.19*toss(6*k)
      const size=j=>.008+.030*toss(k*33+j)**3
      const rim=[[x0+size(0),z0,0,1],[x1-size(1),z0,0,1],[x1,z0-size(2),1,0],[x1,z1+size(3),1,0],
        [x1-size(4),z1,0,-1],[x0+size(5),z1,0,-1],[x0,z1+size(6),-1,0],[x0,z0-size(7),-1,0]]
      const occlusion=(x,z)=>1-.32*smoothstep(Math.abs(x-bend((bottom-z)/run)),1.26,1.93)
      const c=vertex(xc,zc,height+.0005,slopeN,[shade,occlusion(xc,zc),hue,1])
      for(let j=0;j<8;j++){
        const [x,z,nx,nz]=rim[j]
        const p=.006+.005*toss(k*79+j)
        const ax=x+(x<xc?p:-p),az=z+(z<zc?p:-p)
        const h=height-.0008*toss(j+k)
        const ao=occlusion(x,z)
        const n=[nx*.64,.768*slopeN[1]-.64*nz*slopeN[2],.768*slopeN[2]+.64*nz*slopeN[1]]
        const a=vertex(ax,az,h,slopeN,[shade,ao*.925,hue,1])
        vertex(ax,az,h,n,[shade,ao,hue,.8])
        vertex(x,z,h-.005,n,[shade,ao*.75,hue,.68])
        vertex(x,z,-.005,n,[shade,ao*.34,hue,.25])
        const b=c+1+((j+1)%8)*4
        idx.push(c,a,b,a+1,a+2,b+2,a+1,b+2,b+1,a+2,a+3,b+3,a+2,b+3,b+2)
      }
    }
  }
  slabs.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  slabs.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  slabs.setAttribute('course',new T.Float32BufferAttribute(surface,4))
  slabs.setIndex(idx)
  const material=createWetMaterial(home,null,true,{sloped:true,slabs:{lights,normal:new T.Vector3(...slopeN)}})
  const path=new T.Mesh(slabs,material)
  path.name='east-paving'
  ground.add(path)

  // Jointed curb stones, clumps of reed grass and a few windblown leaves.
  const green=[0x345634,0x4a6739,0x648044,0x687f40,0x375a39]
  for(const side of [-1,1]){
    for(let i=0;i<31;i++){
      const tint=[0x44423c,0x41413d,0x46453f,0x40403d][Math.floor(4*toss(i*side+51))]
      b.grid(2,5,{color:tint,surface:'stone',flip:side>0,grain:toss(i)},(u,v,p)=>{
        const t=(i+.012+.976*u)/31
        const [a,h,ao]=[[1.936,.022,.46],[1.936,.069,.7],[1.949,.081,1],[2.085,.081,.92],[2.098,.069,.66],[2.098,.018,.38]][Math.round(5*v)]
        p.x=bend(t)+side*a
        p.z=lerp(bottom,porch,t)
        p.y=climb(p.z)+h
        p.ao=ao
      })
    }
    for(let j=0;j<131;j++){
      const k=(j+413)*side,t=.02+.96*toss(61*k)
      const z=lerp(bottom,porch,t)
      const edge=.064+.69*toss(k)**1.7
      const x=bend(t)+side*(2.11+edge)
      const sy=climb(z)+.022+.288*sin(edge*.928)*smoothstep(Math.min(t,1-t),0,.12)
      const size=(.064+.124*toss(k-12))*(1+.5*sin(34*t))
      for(let blade=0;blade<5;blade++){
        const a=blade*2.39+6*toss(k+9),w=size*(.084+.104*toss(k+blade+51)),rr=size*(.41+.4*toss(5*k+blade))
        b.grid(1,2,{color:green[(blade+j)%green.length],surface:'leaf',doubleSided:true,fine:true,grain:toss(k+blade)},(u,v,p)=>{
          const offset=w*(u-.5)*(1.02-v*v)
          p.x=x+rr*cos(a)*v-offset*sin(a)
          p.z=z+rr*sin(a)*v+offset*cos(a)
          p.y=sy-.009+size*(v*(1.5+.34*sin(a))-.65*v*v)
          p.ao=.38+.62*v;p.motion=.10*v
        })
      }
    }
    for(let i=0;i<32;i++){
      const k=i*side+22,t=.04+.93*toss(k*3)
      const z=lerp(bottom,porch,t)
      const x=bend(t)+side*(1.81-.65*toss(k*71)**3)
      const a=6.28*toss(k+16),radius=.023+.032*toss(52+k)
      b.grid(4,2,{surface:'paint',fine:true,flip:true,color:[0xb89454,0x947f49,0x998b4e,0xaf7133,0x788246][i%5],grain:toss(i)},(u,v,p)=>{
        const l=radius*(u-.5)*1.98,r=sin(u*PI)*(v-.5)*radius*.97
        p.x=x+l*cos(a)-r*sin(a)
        p.z=z+l*sin(a)+r*cos(a)
        p.y=climb(p.z)+.012+.004*sin(u*PI)+.003*sin(v*PI)
        p.ao=.6+.33*v
      })
    }
  }

  // Let the mortar show between the stones, including the last cut at the landing.
  const chalk=[0x41423f,0x3f4142,0x3e4141,0x42423f,0x42423e,0x3c3d39,0x3f4144,0x414142]
  for(let row=0;row<10;row++){
    let near=-8.02
    const rise=.42, y=(row+.5)*rise
    while(near>porch+.01){
      const k=near*5+row*113
      const w=.69+.41*toss(k)
      const far=near-w<porch+.30?porch:near-w,z=(far+near)/2
      const above=climb(z)
      if(y>above-.42){
        const tone=chalk[Math.floor(toss(k+2)*chalk.length)]
        b.bevelBox(41.03+.016*toss(k+32),y,z,.162,rise-.013,near-far-.016,{
          color:tone,bevel:.012+.006*toss(k+43),surface:'stone',grain:toss(k+7),
          aoTop:.82+.18*smoothstep(y-above,0,1.3),aoBottom:.40,skipBottom:true})
      }
      near=far
    }
  }

}
