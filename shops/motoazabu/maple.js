// A small Acer palmatum, not a cluster of generic triangulated spheres.
// All curves are in the existing courtyard's original local coordinate frame.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {bake,makeSurfaces} from './night.js'
export const MAPLE_ORIGIN=[10.71,.046,-.796]
const palette=[0x97391e,0xbc4721,0xcd5a2b,0x9b2428,0xc84922,0xdf7837,0xbc5727,0xb56d32,0xe19848]
const bark=[0x695545,0x5e503f,0x75634b,0x584939,0x807258]
const P=(x,y,z)=>new T.Vector3(x+MAPLE_ORIGIN[0],y+MAPLE_ORIGIN[1],z+MAPLE_ORIGIN[2])
const V=(x,y,z)=>new T.Vector3(x,y,z)
export function maple(random,ctx,settings){
 const lod=new T.LOD(),center=P(0,2.55,0);lod.position.copy(center);lod.name='r9-maple';ctx.root.add(lod)
 const close=new T.Group(),far=new T.Group();close.position.copy(center).negate();far.position.copy(center).negate();lod.addLevel(close,0);lod.addLevel(far,30,.12);far.visible=false
 let branch=[],fine=[],nearLeaves=[],farLeaves=[],cluster=0
 const seed=()=>random(),pick=a=>a[Math.min(a.length-1,Math.floor(random()*a.length))]
 function branchTube(points,a,b,bin,sides=8,steps=10){
   const curve=new T.CatmullRomCurve3(points),frames=curve.computeFrenetFrames(steps,false),pos=[],idx=[],colors=[],uv=[]
   const col=new T.Color();const stripe=Array.from({length:sides},()=>.82+random()*.32)
   for(let j=0;j<=steps;j++){
     const t=j/steps,c=curve.getPointAt(t),rad=T.MathUtils.lerp(a,b,t)*(1+.07*Math.sin(t*14.6+2*a));
     for(let i=0;i<sides;i++){
       let ang=2*Math.PI*i/sides,m=rad*(1+(stripe[i]-.95)*.47+.045*Math.sin(j*2.2+i*1.3));const q=c.clone().addScaledVector(frames.normals[j],Math.cos(ang)*m).addScaledVector(frames.binormals[j],Math.sin(ang)*m)
       pos.push(...q);col.set(bark[(i*3+Math.floor(j/3))%bark.length]).multiplyScalar(stripe[i]*.93);colors.push(col.r,col.g,col.b);uv.push(i/sides,j/steps)
       if(j<steps){const x=j*sides+i,y=j*sides+(i+1)%sides;idx.push(x,y,x+sides,y,y+sides,x+sides)}
     }
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();if(a>.05){const n=g.attributes.normal;for(let i=0;i<n.count;i++){const q=new T.Vector3().fromBufferAttribute(n,i),o=new T.Vector3().fromBufferAttribute(g.attributes.position,i),p=curve.getPointAt(Math.floor(i/sides)/steps);if(q.dot(o.sub(p))<0)n.setXYZ(i,-q.x,-q.y,-q.z)}}
   bin.push(g.toNonIndexed());g.dispose();return curve
 }
 function leaf(c,sz,yaw,tilt,clr,bin){
   const spine=V(Math.cos(yaw),.08+tilt,Math.sin(yaw)).normalize(),right=V(-Math.sin(yaw),0,Math.cos(yaw)),normal=right.clone().cross(spine)
   // Five palmate lobes, two shorter basal lobes and alternate fringe teeth.
   const shape=[[-.04,-.31],[-.30,-.16],[-.45,-.24],[-.39,.02],[-.73,.17],[-.40,.23],[-.58,.56],[-.17,.40],[-.13,.79],[0,1.03],[.10,.75],[.19,.43],[.55,.59],[.35,.24],[.73,.15],[.37,.04],[.43,-.21],[.16,-.15]]
   const pos=[],rgb=[],uv=[],col=new T.Color(clr),center=c.clone().addScaledVector(spine,sz*.22).addScaledVector(normal,sz*.046)
   const pts=shape.map(([x,z],i)=>c.clone().addScaledVector(right,x*sz).addScaledVector(spine,z*sz).addScaledVector(normal,sz*(i%2?.018:-.026)-Math.abs(x)*sz*.08));
   for(let i=0;i<pts.length;i++){
     for(const [v,w] of [[center,1.05],[pts[i],.88+(i%3)*.037],[pts[(i+1)%pts.length],.91+((i+1)%3)*.04]]){pos.push(...v);rgb.push(col.r*w,col.g*w,col.b*w);uv.push(0,0)}
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();bin.push(g)
 }
 // The lowest trunk is asymmetrical and visibly widens at the root flare.
 const paths=[
   [[0,0,0],[-.14,.54,.09],[-.19,1.2,-.05],[.03,1.8,-.12],[.02,2.46,-.31],[.38,3.25,-.51],[.44,3.84,-.73],[.36,4.47,-.96]],
   [[-.02,.12,.01],[.19,.62,.08],[.44,1.20,.04],[.63,1.72,.35],[.58,2.33,.57],[.83,2.86,.48],[.79,3.45,.64]],
   [[-.08,.36,.03],[-.26,.83,-.09],[-.65,1.39,-.27],[-.81,2.02,-.50],[-1.10,2.65,-.76],[-1.16,3.20,-.93]],
   [[-.09,1.05,-.04],[.06,1.61,-.36],[.14,2.13,-.66],[-.05,2.82,-1.13],[-.16,3.67,-1.38],[-.37,4.10,-1.41]]
 ]
 const curves=paths.map((a,i)=>branchTube(a.map(p=>P(...p)),[.087,.068,.059,.048][i],.009,branch,10,24))
 for(let i=0;i<4;i++){let a=i*2.22+.45,l=.28+seed()*.20;branchTube([P(Math.cos(a)*l,.007,Math.sin(a)*l),P(Math.cos(a)*.16,.06,Math.sin(a)*.16),P(0,.22,0)],.018,.054,branch,7,8)}
 const safe=q=>q.x>8.98&&q.x<12.21&&q.z> -3.09&&q.z<.94&&q.y<5.01
 // Spread through the actual upper canopy, don't reach through windows.
 for(const [stemIndex,c] of curves.entries()){
   const n=stemIndex===0?10:8
   for(let i=0;i<n;i++){
     const f=.39+.57*i/(n-1),origin=c.getPointAt(f),a=2.399*i+stemIndex*1.83+(seed()-.5)*.6,len=(.46+.39*seed())*(1.18-f*.25),r=.04*(1-f)+.01
     // Main forks point toward clear space, with two subordinate tips.
     let center=origin.clone().add(V(Math.cos(a)*len*.54,.16+seed()*.22,Math.sin(a)*len*.54));if(!safe(center))continue
     let end=center.clone().add(V(Math.cos(a+.13)*len*.65,.16+seed()*.23,Math.sin(a+.13)*len*.65));if(!safe(end))end=center.clone().lerp(origin,.1).add(V(0,.25,0));if(!safe(end))continue
     branchTube([origin,origin.clone().lerp(center,.53),center,end],r,.006,branch,6,12)
     for(let q=-1;q<=1;q++){
       let t=end.clone().lerp(center,.25+seed()*.20),ang=a+q*.88+.2*seed(),l=.30+seed()*.25,tip=t.clone().add(V(Math.cos(ang)*l,.12+seed()*.16,Math.sin(ang)*l));if(!safe(tip))continue
       branchTube([t,t.clone().lerp(tip,.5).add(V(0,.027,0)),tip],.0045,.0015,fine,5,5)
       const C=pick(palette);const count=13+Math.floor(seed()*13)
       for(let j=0;j<count;j++){
         let a2=ang+2.399*j,rr=(.09+seed()*.25),p=tip.clone().add(V(Math.cos(a2)*rr,(seed()-.46)*.255,Math.sin(a2)*rr))
         if(!safe(p))continue
         const color=seed()<.46?C:pick(palette),size=.058+seed()*.079
         leaf(p,size,seed()*6.283,(seed()-.46)*1.36,color,nearLeaves)
         // A deliberately sparse reduced leaf cluster, not a solid sphere, at distance.
         if(j%4===0)leaf(p,size*1.65,a2,(seed()-.4)*.9,color,farLeaves)
       }
       cluster++
     }
   }
 }
 function merged(arr,name,kind,m,parent){
   const g=mergeGeometries(arr);for(const x of arr)x.dispose();bake(g,kind)
   // Gentle uplight in the courtyard, distinct from sun gain. Turn the red
   // leaf underside towards a single warm local fixture, never the whole street.
   if(kind==='leaves'){const p=g.attributes.position,col=g.attributes.color
     for(let i=0;i<p.count;i++){let d=Math.hypot(p.getX(i)-10.18,p.getY(i)-1.82,p.getZ(i)+.61),fade=Math.max(0,1-d/3.3);col.setXYZ(i,col.getX(i)*(1.15+.32*fade)+.014*fade,col.getY(i)*(1.10+.22*fade),col.getZ(i)*1.06)}
   }
   const m0=new T.Mesh(g,m);m0.name=name;parent.add(m0);return m0
 }
 const surf=makeSurfaces(ctx.weather,settings,ctx.lighting),trunkMat=surf('wood'),leafMat=surf('leaves'),fineMat=trunkMat.clone()
 // Use the town-compatible finish and preserve the daylight compile hook.
 const wind={value:0},strength={value:.20}
 function windify(m,source){const build=source.onBeforeCompile.bind(source),key=source.customProgramCacheKey.bind(source);m.onBeforeCompile=shader=>{build(shader);shader.uniforms.r9Wind=wind;shader.uniforms.r9Strength=strength;shader.vertexShader='uniform float r9Wind,r9Strength;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\nfloat flex=smoothstep(1.10,4.8,position.y);float sway=(sin(r9Wind*1.45+position.x*2.7+position.z*2.1)+.37*sin(r9Wind*3.+position.z*3.2));transformed.x+=sway*flex*r9Strength*.034;transformed.z+=cos(r9Wind*1.1+position.x*3.1)*flex*r9Strength*.023;`)};m.customProgramCacheKey=()=>key()+'-r9-branch-wind'}
 // Store source hook before mutating the leaf material or clone.
 const leafBase=surf('leaves');const original={onBeforeCompile:leafBase.onBeforeCompile,customProgramCacheKey:leafBase.customProgramCacheKey};windify(leafMat,original);windify(fineMat,trunkMat)
 const trunk=merged(branch,'r9-maple-trunk-and-forks','wood',trunkMat,close),twigs=merged(fine,'r9-maple-twigs','wood',fineMat,close),leafMesh=merged(nearLeaves,'r9-maple-near-palms','leaves',leafMat,close)
 const farTrunk=new T.Mesh(trunk.geometry,trunkMat);farTrunk.name='r9-maple-far-branches';far.add(farTrunk)
 const distant=merged(farLeaves,'r9-maple-far-palms','leaves',leafMat,far)
 // Moving leaves are deliberately excluded from static baked contact shadows.
 for(const m of [twigs,leafMesh,distant]){m.userData.moving=true;ctx.lighting?.markShadow?.(m,{cast:false,receive:true,dynamic:true})}
 return {lod,close,far,leafMesh,distant,cluster,update(dt){wind.value+=Math.max(0,Math.min(dt||0,.12));strength.value=.45+.49*(ctx.weather?.rain??.8)}}
}
