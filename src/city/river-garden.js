import * as T from 'three'
import {finishes} from '../render/surface.js'
import {GROUND_PALETTE} from './ground-textures.js'
import {cellAt,SIDE} from './layout.js'
import {RIVER_Y,BRIDGE1_X0,BRIDGE1_X1,BRIDGE2_X0,BRIDGE2_X1} from './canal.js'
import {buildOrganicTree,buildHydrangeaBush,buildGroundcover} from './craft.js'

const {cos,sin,PI}=Math
const {cedarWarmHex:cedar,cedarDarkHex:dark,stoneMidHex:stone}=GROUND_PALETTE

// The lower walk remains open along the railing. Pull the garden path back to
// the public bank where a real shop has replaced a temporary courtyard.
export function riverPath(craft,layout,registerBox) {
  const occupied=[0,1,2,3].filter(col=>!layout.at(col,3)?.empty)
  const y=RIVER_Y+.005
  const west=(BRIDGE1_X0+BRIDGE1_X1)/2,east=(BRIDGE2_X0+BRIDGE2_X1)/2
  const curve=new T.CatmullRomCurve3([
    [west,34.08],[west+.03,36.5],[1,41.2],[7,42.3],[13,41.8],[21.5,38.6],
    [27,39.35],[33.6,42.7],[42.6,42.8],[48,40.5],[east-.03,36.5],[east,34.08]
  ].map(([x,z])=>new T.Vector3(x,y,z)))
  const line=curve.getSpacedPoints(80)
  for(const p of line) for(const col of occupied) {
    const f=T.MathUtils.smoothstep(Math.abs(p.x-col*SIDE),9.2,13.5)
    if(p.z>38.5)p.z=T.MathUtils.lerp(38.5,p.z,f)
  }
  const normals=line.map((_,i)=>{
    const tangent=line[Math.min(i+1,line.length-1)].clone().sub(line[Math.max(0,i-1)]).normalize()
    return new T.Vector3(tangent.z,0,-tangent.x)
  })
  // Flare the paving out to meet both abutments, then stagger the joints through the bends.
  for(let i=0;i<line.length-1;i++) {
    const seam=i%2?.26:-.26
    for(const [a,b,color] of [[-1.16,-1.02,stone],[-1,seam-.009,0x433e39],[seam+.009,1,0x403b34],[1.02,1.16,stone]]) {
      const span=b-a
      const lip=span<.2
      const start=line[i],end=line[i+1]
      const distance=start.distanceTo(end),margin=.012/distance
      const rim=.009/span
      const width=k=>1+.22*(1-T.MathUtils.smoothstep(Math.min(k,line.length-1-k),0,3))
      // Interpolate the offset edges, keeping the joints normal to the path through bends.
      craft.grid(3,3,{surface:finishes.stone,color,grain:i*.731+span},(u,v,p)=>{
        const t=[margin,margin*2,1-margin*2,1-margin][Math.round(3*u)]
        const d=a+span*[0,rim,1-rim,1][Math.round(3*v)]
        const o=start.clone().addScaledVector(normals[i],d*width(i))
        o.lerp(end.clone().addScaledVector(normals[i+1],d*width(i+1)),t)
        const edge=u===0||u===1||v===0||v===1
        p.x=o.x;p.z=o.z;p.y=y+(lip?.034:.018)-(edge?.009:0)
        p.ao=(edge?.6:.89)+.07*sin(i*13+span)
      })
    }
  }
  // Beds follow the actual offset edges, narrowing to zero at each courtyard entrance.
  const gates=[0,16,32,36.5,48]
  if(!occupied.includes(0)){
    // Landing in front of the tea house door, separate from the public bridge approach.
    gates.push(1.64)
    for(let j=0;j<3;j++)craft.bevelBox(1.64,y+.009,43.01+j*.534,1.96,.04,.523,{
      color:j===1?0x403b34:0x433e39,surface:finishes.stone,bevel:.01,skipBottom:true})
  }
  for(const side of [-1,1]){
    const edge=line.map((p,i)=>p.clone().addScaledVector(normals[i],side*1.16))
    const beds=edge.map(({x,z})=>{
      const open=side<0?Math.min(...gates.map(gate=>Math.abs(gate-x))):10
      const free=occupied.every(col=>Math.abs(x-col*SIDE)>9.7)
      const reach=side>0?37.22+.16*sin(x*.81):44.36
      const depth=free?Math.max(0,(z-reach)*side)*T.MathUtils.smoothstep(open,1.18,2.03)*T.MathUtils.smoothstep(z,37.19,39.45):0
      return {x,z,depth}
    })
    craft.grid(edge.length-1,7,{surface:finishes.paint,flip:side<0},(u,v,p)=>{
      const {x,z,depth}=beds[Math.round((edge.length-1)*u)]
      p.x=x;p.z=z-side*v*depth
      const arch=sin(PI*v)*Math.min(.28,depth*.13)
      p.y=y+.012+arch*(.8+.2*cos(x*2.16+v*5))
      const shade=sin(PI*v)**3*(.5+.5*cos(PI*(u*(beds.length-1)-1)))
      p.ao=.82-.32*shade+.1*sin(1.5*x+v)
      p.color=sin(x*.87+v*2)>.22?0x476339:0x354f34
    })
    for(let i=1;i<beds.length;i++){
      const {x,z,depth}=beds[i]
      if(depth<.92)continue
      for(let j=0;j<3;j++){
        const gx=x+.19*(j-1),gz=z-side*(.17+.12*cos(i+5*j))
        const root=y+.012+sin(PI*Math.abs(z-gz)/depth)*Math.min(.28,depth*.13)
        if(j!==1)for(let k=0;k<3;k++){
          const a=i*.87+j+k*2.39,len=.12+.06*sin(i*7+j*3+k)
          craft.grid(1,2,{surface:finishes.leaf,botanical:1,tile:k===2?13:12,
            color:k===1?0x648542:0x456a42,grain:i*.41,doubleSided:true},(u,v,p)=>{
            p.x=gx+len*(cos(a)*v-sin(a)*(u-.5))
            p.z=gz+len*(sin(a)*v+cos(a)*(u-.5))
            p.y=root-.014+len*(.68*v+.29*sin(PI*v))
            p.ao=.42+.5*v;p.motion=.12*v
          })
        }
        for(let k=0;k<5;k++)craft.grid(1,2,{surface:finishes.leaf,color:k%2?0x51682f:0x365a2b,doubleSided:true,fine:true},(u,v,p)=>{
          const lean=k*2.4+i,h=.09+.054*sin(7*j+3*k+2*i)
          p.x=gx+.085*v*cos(lean)+(u-.5)*.03*(1-v)
          p.y=root-.017+h*v+.013*j+.074*sin(PI*v)
          p.z=gz+v*.065*sin(lean)
          p.ao=.63+.34*v;p.motion=.1*v
        })
      }
      if(depth<1.48||i%2===0)continue
      const grain=4*i+side,sz=z-side*depth*(.51+.055*sin(i))
      const r=Math.min(.91,depth*.29)*(.75+.21*sin(5*i))
      buildGroundcover(craft,x,y+.14,sz,r,grain)
      if(i%5===1 && depth>2.46){
        craft.withFrame({x:x+.47,y:y+.19,z:sz+.23},()=>craft.displacedDome(.47,.4,.37,8,5,
          {phase:grain,surface:finishes.stone,color:0x334138,wobble:.32}))
      }
    }
  }
  for(const [x,z] of [[3,38.4],[12,38.5],[20.8,42.3],[27.6,42.8],[34.8,38.5],[44.8,38.4],[51,42.4]]) {
    const col=cellAt(x), row=cellAt(z)
    if(occupied.some(c=>Math.abs(x-c*SIDE)<13.5))continue
    buildOrganicTree(craft,x,y,z,{height:5.6+1.1*sin(x),seed:Math.round(x*13),leanX:.51*cos(x)})
    for(const side of [-1,1])buildHydrangeaBush(craft,x+.92*side,y+.16,z+.21*side,
      {seed:Math.round(x*11)+side,radius:.8+.14*sin(x*1.73+side)})
    registerBox(col+','+row,{minX:x-1.42,maxX:x+1.42,minZ:z-.74,maxZ:z+.74,y0:y,y1:y+1.18})
  }
}

export function courtyard(b,col,seed){
  const pond=col===2
  const fence=col===0?2:7.5
  for(const y of [.3,.85]){
    b.lBox(0,y,-7.54,15.62,.079,.083,dark)
    for(const s of [-1,1])b.lBox(s*7.62,y,-3.93,.078,.079,7.26,dark)
  }
  for(let i=0;i<25;i++){
    const x=-7.51+i*.625
    b.lCyl(x,.49,-7.54,.054,.99+.079*cos(i*6.7),cedar)
    if(i<12)for(const s of [-1,1])b.lCyl(s*7.62,.49,-.42-i*.625,.053,.95+.1*cos(i),cedar)
  }
  b.lSolid(0,-7.54,15.72,.13,1.02)
  for(const s of [-1,1]){
    b.lSolid(s*7.62,-3.93,.14,7.26,1)
    for(let i=0;i<6;i++)buildGroundcover(b.craft,...gardenPoint(b,s*6.98,-6.67+i*1.61),.76+.25*sin(i),seed+2*i+s)
    b.lSolid(6.98*s,-2.66,1.04,9.44,.7)
  }
  for(let i=0;i<10;i++){
    const x=-6.07+i*1.35
    if(x< -fence)continue
    buildGroundcover(b.craft,...gardenPoint(b,x,-6.97),.92+.22*cos(i),seed+28+i)
  }
  b.lSolid((6.61-fence)/2,-6.97,6.61+fence,1.04,.67)
  if(!pond && col!==3)return
  b.lFrame(0,.014,0,()=>b.craft.grid(30,22,{surface:finishes.paint},(u,v,p)=>{
    p.x=15.58*(u-.5);p.z=3.4-11.14*v
    p.color=sin(p.x*1.61+p.z*.8)+cos(2*p.z)<0?0x445938:0x5a7044
    p.y=.005+.024*sin(PI*v)*(.54+.44*sin(33*u))
    p.ao=.79+.18*sin(21*u+v*14)
  }))
  for(const entry of pond?[0,-4.51]:[0])for(let j=0;j<(entry?4:6);j++){
    b.lBevel(entry+.08*cos(3*j),.046,3.05-j*.787,entry?1.63:1.26,.063,.75,{
      color:j%2?0x4b4a48:0x424342,surface:finishes.stone,bevel:.021,ry:.028*sin(j*2)})
  }
}

function gardenPoint(b,x,z){
  const p=b.worldPt(x,z)
  return [p.x,b.baseY,p.z]
}

// A low stone rim follows the same lopsided outline as the water and its blocking strips.
function lilyPond(b) {
  const cx=2.55,cz=-2.8
  const edge=a=>1+.085*sin(3*a)+.055*cos(5*a)
  const shore=a=>[3.46*edge(a)*sin(a),2.49*edge(a)*cos(a)]
  b.lFrame(cx,0,cz,()=>{
    b.craft.grid(40,4,{surface:finishes.glass,wrapU:true,flip:true},(u,v,p)=>{
      const [x,z]=shore(2*PI*u)
      p.x=x*v;p.y=.14;p.z=z*v
      p.color=v<.8?0x163942:0x385950
      p.ao=.77+.14*sin(14*u+4*v)
    })
    for(let i=0;i<34;i++){
      const [x,z]=shore(2*PI*i/34)
      b.craft.withFrame({x,y:.09,z,ry:i},()=>b.craft.displacedDome(.46+.1*sin(7*i),.33+.14*cos(i),.41,7,4,
        {color:i%2?0x41403b:0x344051,surface:finishes.stone,wobble:.28,phase:i}))
    }
  })
  for(const [x,z] of [[-1.18,-4.04],[.21,-5.1],[1.77,-5.73],[4.09,-5.42],[5.62,-4.92],[6.13,-2.57],[4.71,-.43],[1.57,-.02]]){
    buildGroundcover(b.craft,...gardenPoint(b,x,z),.76,Math.round(x*46+130))
    b.lSolid(x,z,1.03,.83,.69)
  }
  for(let i=0;i<12;i++){
    const a=2*PI*i/12+.24*cos(i)
    const x=cx+2.15*sin(a)*(.75+.26*sin(i*5)),z=cz+1.55*cos(a)*(.7+.4*cos(i*4))
    b.lFrame(x,.153,z,()=>{
      b.craft.grid(14,2,{surface:finishes.leaf,color:i%2?0x477347:0x63804a,flip:true},(u,v,p)=>{
        const a=5.91*u+i*1.64,r=.185+.061*sin(i*17)
        p.x=sin(a)*v*r;p.z=cos(a)*v*r*.9;p.y=.012*v*v*(1+sin(a*4))
      })
      if(i%3!==1)return
      for(let k=0;k<8;k++)b.craft.grid(2,3,{surface:finishes.flower,color:k%2?0xffb5b6:0xffebda,doubleSided:true},(u,v,p)=>{
        const a=k*PI/4,d=.128*v,side=.115*(u-.5)*sin(PI*v)
        p.x=sin(a)*d+cos(a)*side;p.z=cos(a)*d-sin(a)*side
        p.y=.033+v*v*(k%2 ? .12 : .074)
      })
    },i)
    if(i%3===1)b.lLeaf(x,.211,z,.053,.052,.053,0xf1bc64)
  }
  for(let i=0;i<12;i++){
    const xs=[]
    const z=-3+i*.5
    for(let j=0;j<80;j++){
      const [x,d]=shore(2*PI*j/80)
      if(d>=z-.37&&d<=z+.87)xs.push(x)
    }
    if(!xs.length)continue
    const min=Math.min(...xs),max=Math.max(...xs)
    b.lSolid(cx+(min+max)/2,cz+z+.25,max-min+.72,.50,.5)
  }
}

export function pondGarden(b,roofs) {
  lilyPond(b)
  const x=-4.5,z=-2.3,eave=2.68,half=2.39
  const center=b.worldPt(x,z)
  roofs.push({minX:center.x-half,maxX:center.x+half,minZ:center.z-half,maxZ:center.z+half,topY:b.baseY+eave+1.25})
  for(let i=0;i<17;i++)b.lBox(x,.04,z-1.92+i*.24,4.08,.08,.227,cedar)
  for(const sign of [-1,1]){
    for(const side of [-1,1]){
      const px=x+1.83*side,pz=z+1.83*sign
      b.lBox(px,eave/2,pz,.17,eave,.17,cedar)
      b.lBox(px,.18,pz,.32,.36,.32,stone)
      b.lSolid(px,pz,.32,.32,eave)
    }
    b.lBox(x+sign*1.83,eave-.22,z,.16,.2,4.1,dark)
    b.lBox(x,eave-.22,z+sign*1.83,4.1,.2,.16,dark)
    b.lBox(x+sign*.96,.25,z-1.6,.13,.44,.44,dark)
  }
  b.lBox(x,.48,z-1.6,2.84,.12,.52,cedar)
  b.lSolid(x,z-1.6,2.84,.52,.56)
  b.lFrame(x,eave,z,()=>{
    for(let side=0;side<4;side++)b.craft.withFrame({ry:side*PI/2},()=>{
      b.craft.grid(16,4,{surface:finishes.iron,color:0x324559,doubleSided:true},(u,v,p)=>{
        p.x=(u*2-1)*half*(1-v)
        p.z=half*(1-v)
        p.y=1.18*v*v+.09*(u*2-1)**2*(1-v)
        p.ao=Math.round(u*16)%2?.75:1
      })
      b.craft.tube([[half,.09,half],[half*.5,.34,half*.5],[0,1.18,0]],.068,7,{surface:finishes.iron,color:stone})
      b.craft.bevelBox(0,-.02,half-.08,half*2,.15,.18,{color:dark,surface:finishes.wood})
    })
  })
  b.lCyl(x,eave+1.22,z,.145,.18,stone)
  b.lCyl(x,eave+.48,z,.028,1.28,dark)
  b.lCyl(x,eave-.33,z,.18,.44,0xffda8e)
  for(const h of [-.56,-.1])b.lCyl(x,eave+h,z,.165,.036,dark)
  b.lGlow(0xffc870,x,eave-.33,z,3.7,.62)
}
