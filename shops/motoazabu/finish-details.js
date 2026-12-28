// R15 continuous oak planking. Partitions and elevation changes use one board grid.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {bake,makeSurfaces} from './night.js'

export const UPPER_FINISH_Y=3.3022
const ARC_R=(2.8**2+1.15**2)/2.3, ARC_CENTER=2.15-ARC_R
// Disjoint deck strips leave both the stair and the atrium open.
export const UPPER_FLOORS=Object.freeze([
  [-5.46,-4,-5.46,-4.09,'landing'],
  [1.40,4.60,-5.46,-4.09,'tea'],
  [-5.46,4.60,-4.09,-2.55,'hall'],
  [4.60,7.12,-5.46,-5.23,'border'],
  [4.60,7.12,-2.71,-2.55,'border'],
  [7.12,7.26,-5.46,-2.55,'border'],
  [-5.46,-2.19,-2.55,.86,'west'],
  [-2.07,.04,-2.55,.86,'bath'],
  [.16,.40,-2.55,.43,'edge'],
  [3.32,7.26,-2.55,.43,'east'],
  [.16,7.26,.43,.86,'bay'],
  [1.8,7.26,.86,1,'bay'],
])
export function bowFloorZ(x){return ARC_CENTER+Math.sqrt(Math.max(0,ARC_R**2-(x-4.6)**2))-.164}
export function createHouseFinish(ctx,settings){
 const {root}=ctx,finish=new T.Group();finish.name='R10-architectural-finish';root.add(finish)
 const materials=makeSurfaces(ctx.weather,settings,ctx.lighting),bins=new Map(),color=new T.Color()
 // Geometry-local orientation on wall feet and floorboards, preserved when
 // merged into three draw batches. No raycast targets are registered here.
 let seed=204729
 function random(){return ((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
 function emit(g,kind,tint,cross=false){
  const p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2),rgb=new Float32Array(p.count*3)
  color.set(tint)
  const a=random()*.85,b=random()*.85
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=Math.abs(n.getY(i)),k=Math.abs(n.getX(i))
   uv[2*i]=(f>.6?x:k>.7?z:x)*.59+a
   uv[2*i+1]=(f>.6?z:y)*.59+b
   if(kind==='rug'){uv[2*i]=(cross?z:x)*.72;uv[2*i+1]=(cross?x:z)*1.85}
   color.toArray(rgb,i*3)
  }
  g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setAttribute('color',new T.BufferAttribute(rgb,3));bake(g,kind)
  const h=g.index?g.toNonIndexed():g;if(h!==g)g.dispose()
  const old=bins.get(kind)??[];old.push(h);bins.set(kind,old)
 }
 const floorTones=[0xc6ac8d,0xcab18f,0xcbb28e,0xc5a98a,0xcfb99a]
 // All boards have the same longitudinal grain, including the clipped
 // ends along the curved window. Each row starts at the same datum.
 const pitch=.18,span=1.94
 function plank(left,right,back,front,y,tint,arc,kind='wood',cross=false){
   if(right-left<.0001||front-back<.0001)return
   const points=[]
   if(arc){
     const edge=Math.sqrt(Math.max(0,ARC_R**2-(back+.164-ARC_CENTER)**2))
     left=Math.max(left,4.6-edge);right=Math.min(right,4.6+edge)
     if(right-left<.0001)return
     const n=Math.max(2,Math.ceil((right-left)/.064))
     for(let i=0;i<n;i++){
       const x=left+i*(right-left)/n,u=left+(i+1)*(right-left)/n
       const v=Math.min(front,bowFloorZ(x)),w=Math.min(front,bowFloorZ(u))
       points.push(x,y,back,u,y,w,u,y,back,x,y,back,x,y,v,u,y,w)
     }
   }else points.push(left,y,back,right,y,front,right,y,back,left,y,back,left,y,front,right,y,front)
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals()
   emit(g,kind,tint,cross)
 }
 for(const [a,b,c,d,zone] of [...UPPER_FLOORS,[1.8,7.26,1,2,'arc']]){
   const y=zone==='bath'?3.336:UPPER_FINISH_Y,arc=zone==='arc'
   plank(a,b,c,d,y-.0009,0x92775e,arc)
   for(let row=Math.floor(c/pitch);row*pitch<d;row++){
     const z=row*pitch,off=((row*7%11+11)%11)*span/11
     for(let col=Math.floor((a-off)/span);off+col*span<b;col++){
       const x=off+col*span
       const tint=floorTones[Math.abs(row*29+col*13)%floorTones.length]
       plank(Math.max(x+.0007,a),Math.min(b,x+span-.0007),Math.max(z+.0007,c),Math.min(z+pitch-.0007,d),y,tint,arc)
     }
   }
 }
 // Flush half mats on one grid. The recessed joint bed replaces oak here.
 plank(4.60,7.12,-5.23,-2.71,UPPER_FINISH_Y-.001,0x7d7355,false,'solid')
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   const x=4.60+i*.84,z=-5.23+j*.84,cross=(i+j)%2===1
   plank(x+.001,x+.839,z+.001,z+.839,UPPER_FINISH_Y,cross?0xcac195:0xd4cb9f,false,'rug',cross)
 }
 // Narrow baseboard/chamfer sweep within the existing finishes, not the
 // doorway apertures. Tiny recessed edge uses neutral shadow rather than
 // black bars. The baseboard coordinates terminate at wall returns.
 const trim=0xa98b6a,groove=0x65574a
 function baseX(x,a,b,y=UPPER_FINISH_Y){
  if(b-a<.05)return
  emit(new T.BoxGeometry(.026,.063,b-a).translate(x,y+.0315,(a+b)/2),'wood',trim)
  emit(new T.BoxGeometry(.018,.007,b-a).translate(x,y+.069,(a+b)/2),'wood',0xc3aa8c)
  emit(new T.BoxGeometry(.028,.004,b-a).translate(x,y+.005,(a+b)/2),'solid',groove)
 }
 function baseZ(z,a,b,y=UPPER_FINISH_Y){
  if(b-a<.05)return
  emit(new T.BoxGeometry(b-a,.063,.026).translate((a+b)/2,y+.0315,z),'wood',trim)
  emit(new T.BoxGeometry(b-a,.007,.018).translate((a+b)/2,y+.069,z),'wood',0xc3aa8c)
  emit(new T.BoxGeometry(b-a,.004,.028).translate((a+b)/2,y+.005,z),'solid',groove)
 }
 // West bedroom: three walls, do not cross the opening in its south wall.
 baseX(-5.438,-2.565,.845);baseX(-2.207,-2.565,.845);baseZ(.842,-5.425,-2.212)
 baseZ(-2.565,-5.425,-3.582);baseZ(-2.565,-2.468,-2.21)
 // Stop the base trim at the revised pocket opening.
 baseX(7.242,-2.149,.832);baseX(4.614,-2.15,-1.59);baseX(4.614,-.47,.467)
 baseZ(-2.161,4.616,7.238)
 // North circulation; interrupted door reveals, not full threshold beams.
 baseZ(-5.438,-5.42,-4.04);baseZ(-5.438,1.43,4.15)
 // Assemble 2 or 3 finish batches; no physical solids and no interaction IDs.
 for(const [kind,geos] of bins){const g=mergeGeometries(geos,false);geos.forEach(p=>p.dispose());const m=new T.Mesh(g,materials(kind));m.name='R10-finish-'+kind;finish.add(m);ctx.lighting?.markShadow?.(m,{cast:false,receive:true})}
 return finish
}

// Soft practical light only on its actual receiving surface. This shared
// radial texture creates no additional lights/render loops and stays inside
// the room. The caller controls visibility with the existing lamp switch.
const spillByRoot=new WeakMap()
export function createPracticalSpill(ctx,name,x,y,z,w,h,wall=false){
 let map=spillByRoot.get(ctx.root)
 if(!map){
   const n=48,pixels=new Uint8Array(n*n*4)
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
     const u=(i+.5-n/2)/(n/2),v=(j+.5-n/2)/(n/2),r=u*u+v*v
     const alpha=Math.max(0,(Math.exp(-4*r)-Math.exp(-4))/(1-Math.exp(-4)))
     pixels.set([255,190,106,Math.round(255*alpha)],4*(j*n+i))
   }
   map=new T.DataTexture(pixels,n,n);map.name='motoazabu-practical-warm-spill';map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true
   spillByRoot.set(ctx.root,map);ctx.onDispose?.(()=>map.dispose())
 }
 const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:wall?.17:.23,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 const plane=new T.Mesh(new T.PlaneGeometry(w,h),mat);plane.name='R10-practical-'+name;plane.position.set(x,y,z);if(!wall)plane.rotation.x=-Math.PI/2
 ctx.root.add(plane);ctx.lighting?.markShadow?.(plane,{cast:false,receive:false,dynamic:true})
 return {mesh:plane,set(on){plane.visible=!!on}}
}
