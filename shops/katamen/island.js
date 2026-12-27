import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {sleeveCanvas,palette,rng} from './sleeves.js'
const PI=Math.PI, TAU=2*PI
const Z=y=>-y-1.76   // source drawings measure y back from the street
function dataMap(w,h,paint,alpha=false){
 const bytes=new Uint8Array(w*h*4)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const a=4*(j*w+i),r=paint(i,j)
  bytes[a]=r[0];bytes[a+1]=r[1];bytes[a+2]=r[2];bytes[a+3]=alpha?r[3]:255
 }
 const t=new T.DataTexture(bytes,w,h,T.RGBAFormat)
 t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
 t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true
 return t
}
function surfaceMaps(){
 const r=rng(571)
 const fibres=Array.from({length:256},()=>r())
 const wood=dataMap(256,128,(x,y)=>{
  // Lengthwise fibers with cathedrals and restrained pores, not stripes.
  const u=x+.46*(2.1*Math.sin(y*.049+x*.035)+1.1*Math.sin(y*.087-x*.089))
  const stripe=.30*Math.sin(u*.48+Math.sin(y*.059)*.41)+.31*Math.sin(u*.19-y*.016)
  const band=.15*Math.cos(u*1.4+.5*Math.sin(y*.046))+fibres[Math.max(0,Math.min(255,Math.floor(u)))]*.45
  const v=(stripe+band-.22)*12+(r()-.5)*4
  return [108+v,69+v*.74,47+v*.55]
 })
 const brushed=Array.from({length:128},()=>r())
 const metal=dataMap(128,128,(x,y)=>{
  const v=157+20*Math.sin(x/127*PI)+18*brushed[y]+(r()-.50)*10
  return [v,v+2,v+5]
 })
 const cloth=dataMap(192,192,(x,y)=>{
  const p=.25*Math.sin(x*1.21)*Math.sin(y*1.19)+.14*Math.sin((x+y)*.205)+r()*.61
  const n=p*9
  return [82+n,98+n,109+n]
 })
 return {wood,metal,cloth}
}
function artwork(i){
 const c=sleeveCanvas(i);if(!c)return null
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}
function circleLabel(i){
 const x=palette[i]
 const co=new T.Color(x).convertLinearToSRGB()
 const rgb=[co.r,co.g,co.b].map(a=>Math.round(a*255))
 return dataMap(128,128,(u,v)=>{
  const a=u-63.5,b=v-63.5,l=Math.hypot(a,b)
  if(l>62)return [24,27,30,0]
  if(l>=57 || (l>=26&&l<=28) || (l>=49&&l<=50))return [214,196,152,255]
  if(l<4)return [19,20,23,255]
  if(b>17&&b<30&&Math.abs(a)<29&&Math.floor(b)%4<2)return [221,206,178,255]
  if(l<49&&a>14&&b<-18)return [Math.min(255,rgb[0]+33),Math.min(255,rgb[1]+30),Math.min(255,rgb[2]+24),255]
  return [...rgb,255]
 },true)
}
/**
 * Rebuilt island. Only the east long side is listening furniture;
 * sleeves lie flat on the rest, preserving the view of the folded sculpture.
 */
export function island(ctx,controls,spots){
 const root=new T.Group();root.name='katamen-island';ctx.root.add(root)
 const m=surfaceMaps()
 const mats={
  wood:new T.MeshBasicMaterial({map:m.wood,vertexColors:true}),
  steel:new T.MeshBasicMaterial({map:m.metal,vertexColors:true}),
  rug:new T.MeshBasicMaterial({map:m.cloth,vertexColors:true}),
  ink:new T.MeshBasicMaterial({color:0x292727,vertexColors:true}),
  dark:new T.MeshBasicMaterial({color:0x343c42,vertexColors:true}),
  stone:new T.MeshBasicMaterial({color:0xdedbd0,vertexColors:true}),
  paper:new T.MeshBasicMaterial({color:0xeae4d2,vertexColors:true}),
  warm:new T.MeshBasicMaterial({color:0xffcd89,vertexColors:true}),
  orange:new T.MeshBasicMaterial({color:0xc38550,vertexColors:true})
 }
 const batches=new Map(),turntables=[],headsets=[],sources=new Map()
 ctx.lighting?.finish?.(mats.wood,'wood',spots,true)
 ctx.lighting?.finish?.(mats.rug,'fabric',spots)
 ctx.lighting?.finish?.(mats.steel,'iron',spots)
 let requestedDeck=-1
 const art=Array.from({length:6},(_,i)=>{
  const map=artwork(i)
  return map?new T.MeshBasicMaterial({map,color:0xf9f3e6})
   :new T.MeshBasicMaterial({color:palette[i]})
 })
 // This display follows the speakers, never the record in the headphones.
 const sleeve=new T.Mesh(new T.PlaneGeometry(.875,.875),art[0])
 sleeve.position.set(0,1.99,-5.546)
 sleeve.name='katamen-now-playing'
 root.add(sleeve)
 const labels=Array.from({length:6},(_,i)=>new T.MeshBasicMaterial({
  map:circleLabel(i),color:0xf3edda,alphaTest:.4
 }))
 const p=new T.Vector3(),n=new T.Vector3(),q=new T.Quaternion(),dummy=new T.Object3D()
 const vector=new T.Vector3(0,1,0)
 const source=(point,normal,extract)=>({point,extract,pose:new T.Quaternion().setFromUnitVectors(vector,normal)})
 const bevel=(w,h,d,r)=>r>=.005?new RoundedBoxGeometry(w,h,d,r>=.023?3:2,r):new T.BoxGeometry(w,h,d)
 const cyl=(r,h,r1=r,segments=32)=>new T.CylinderGeometry(r1,r,h,segments,1,false)
 function place(geo,mat,at,rot,name='',separate=false,parent=root,shaded=true){
  if(rot?.isQuaternion)q.copy(rot);else q.setFromEuler(new T.Euler(...(rot||[0,0,0])))
  dummy.position.set(...at);dummy.quaternion.copy(q);dummy.updateMatrix()
  geo.applyMatrix4(dummy.matrix)
  const z=geo.getAttribute('normal'),v=geo.getAttribute('position')
  if(mat.vertexColors){
   const result=[]
   for(let a=0;a<z.count;a++){
    n.fromBufferAttribute(z,a);p.fromBufferAttribute(v,a)
    const passive=.73+.22*n.y+.076*n.x+.045*n.z
    const corner=shaded?Math.max(.78,1-Math.abs(p.x)*.020-Math.max(0,-p.z-3.5)*.037):1
    const light=shaded?passive*corner:1
    result.push(light*(n.y>.4?1.045:1),light,light*(n.y<0?.95:1.02))
   }
   geo.setAttribute('color',new T.Float32BufferAttribute(result,3))
  }
  if(separate){
   const o=new T.Mesh(geo,mat);o.name='katamen-'+name;parent.add(o);return o
  }
  const g=geo.index?geo.toNonIndexed():geo
  if(g!==geo)geo.dispose()
  if(!batches.has(mat))batches.set(mat,[])
  batches.get(mat).push(g)
  return g
 }
 const block=(x,y,z,w,h,d,mat,r=0,rot,opt={})=>place(bevel(w,h,d,r),mat,[x,y,z],rot,opt.name,opt.separate,opt.parent)
 const pillar=(x,y,z,r,h,mat,opts={})=>place(cyl(r,h,opts.r1,opts.segments),mat,[x,y,z],opts.rot,opts.name,opts.separate,opts.parent)
 function rod(a,b,r,mat,opt={}){
  const x=new T.Vector3(...a),v=new T.Vector3(...b).sub(x)
  q.setFromUnitVectors(vector,v.clone().normalize())
  return place(cyl(r,v.length(),r,opt.segments||12),mat,x.addScaledVector(v,.5).toArray(),q,opt.name,opt.separate,opt.parent)
 }
 const fallbackBox=(x,y,z,w,h,d,noSight=false)=>{
  if(ctx.cuboid)ctx.cuboid(x,y,z,w,h,d,{blocksSight:!noSight})
  else ctx.block(x,z,w,d)
 }
 function panel(mat,points){
  // 6 mm folded sheet, with actual exposed edges on the upper and lower faces.
  const front=points.map(a=>new T.Vector3(...a))
  const normal=front[1].clone().sub(front[0]).cross(front[2].clone().sub(front[0])).normalize()
  const back=front.map(a=>a.clone().addScaledVector(normal,-.006))
  const all=[...front,...back],geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(all.flatMap(v=>v.toArray()),3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1,0,0,1,0,1,1,0,1],2))
  geometry.setIndex([0,1,2,0,2,3,4,6,5,4,7,6,0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0])
  const g=geometry.toNonIndexed();geometry.dispose();g.computeVertexNormals()
  place(g,mat,[0,0,0])
 }
 const blur=dataMap(64,64,(u,v)=>{
  const f=Math.max(0,1-Math.hypot(u-31.5,v-31.5)/31.5)
  return [255,255,255,Math.round(222*f**1.65)]
 },true)
 const shadowMat=new T.MeshBasicMaterial({map:blur,color:0x253039,transparent:true,opacity:.53,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})
 function shadow(x,y,z,w,d){
  const o=new T.Mesh(new T.PlaneGeometry(w,d),shadowMat)
  o.name='katamen-soft-island-contact';o.rotation.x=-PI/2;o.position.set(x,y,z);o.renderOrder=3;root.add(o)
 }
 // Furniture body is below both player eyes and does not swallow deck targets.
 block(0,.0055,-2.16,2.78,.006,3.29,mats.dark)
 block(0,.0085,-2.16,2.75,.008,3.26,mats.rug)
 for(const sign of [-1,1]){
  for(const [inset,width,mat] of [[.037,.024,mats.dark],[.067,.009,mats.orange]]){
   block(sign*(1.375-inset),.013,-2.16,width,.002,3.26-2*inset,mat)
   block(0,.013,-2.16+sign*(1.63-inset),2.75-2*inset,.002,width,mat)
  }
 }
 shadow(0,.017,-2.16,2.59,3.1)
 for(const x of [-.56,.56])for(const y of [-.53,1.32]){
  pillar(x,.376,Z(y),.128,.731,mats.wood,{r1:.122})
  pillar(x,.029,Z(y),.131,.022,mats.wood)
  pillar(x,.065,Z(y),.130,.033,mats.orange)
  pillar(x,.663,Z(y),.129,.07,mats.ink)
  shadow(x,.018,Z(y),.62,.59)
 }
 block(0,.792,-2.16,1.58,.155,2.55,mats.wood,.064)
 block(0,.708,-2.16,1.472,.020,2.457,mats.wood,.009)
 block(0,.654,-2.16,1.281,.086,2.237,mats.ink,.016)
 block(0,.613,-2.16,1.285,.011,2.241,mats.orange)
 block(.792,.792,Z(.82),.023,.020,1.035,mats.steel,.007)
 fallbackBox(0,.438,-2.16,1.55,.875,2.52)
 // The street cases face out behind fixed glass. Keep the motorized leaves
 // clear of the display and reuse the six original sleeves as framed prints.
 for(const side of [-1,1]){
  const x=side*2.18
  fallbackBox(x,.32,1.858,1.902,.64,.428)
  block(x,.297,1.858,1.784,.524,.368,mats.wood,.012)
  block(x,.564,1.858,1.902,.056,.428,mats.wood,.016)
  block(x,.537,2.045,1.78,.014,.025,mats.orange)
  for(let i=-1;i<=1;i++){
   const px=x+i*.569,slot=i+1+(side>0?3:0)
   block(px,.286,2.049,.548,.407,.018,mats.ink)
   block(px,.287,2.061,.516,.384,.018,mats.wood)
   block(px,.816,1.946,.420,.444,.03,mats.ink)
   block(px,.817,1.964,.396,.409,.01,mats.paper)
   place(new T.PlaneGeometry(.362,.362),art[slot],[px,.817,1.970])
   block(px,.611,1.943,.45,.035,.09,mats.wood)
  }
 }
 // Exact coordinate proportions from the approved front view, now with sheet thickness.
 const lighterSteel=new T.MeshBasicMaterial({map:m.metal,color:0xefece3,vertexColors:true})
 const steelWeb=new T.MeshBasicMaterial({map:m.metal,color:0xbbc5ca,vertexColors:true})
 const steelFold=new T.MeshBasicMaterial({map:m.metal,color:0xd5dadd,vertexColors:true})
 for(const s of [-1,1]){
  const pf=(mat,list)=>panel(mat,list.map(([x,y,z])=>[x*s,z,Z(y)]))
  pf(lighterSteel,[[.186,-.535,1.169],[.498,-.607,1.131],[.477,.122,1.132],[.177,.194,1.165]])
  pf(steelFold,[[.002,-.466,1.008],[.186,-.535,1.169],[.177,.194,1.165],[.002,.117,1.012]])
  pf(steelWeb,[[.002,-.466,1.008],[.264,-.560,.871],[.235,.166,.871],[.002,.117,1.012]])
  pf(mats.steel,[[.498,-.607,1.131],[.498,-.607,1.117],[.477,.122,1.117],[.477,.122,1.132]])
  rod([s*.186,1.169,Z(-.535)],[s*.177,1.165,Z(.194)],.0021,mats.steel)
 }
 const amber=new T.Mesh(new T.PlaneGeometry(.52,.81),new T.MeshBasicMaterial({map:blur,color:0xff9c48,opacity:.80,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 amber.name='katamen-concealed-amber-reflection';amber.position.set(0,.871,Z(-.239));amber.rotation.x=-PI/2;amber.renderOrder=4;root.add(amber)
 function faceUp(x,y,i,turn=0,size=.282,interactive=false){
  const z=Z(y),qty=2+i%3
  for(let j=0;j<qty;j++)block(x,.873+j*.005,z,size,.0048,size,j%2?mats.paper:mats.dark,.001,[0,turn,0])
  const h=.874+qty*.005
  block(x,h,z,size,.004,size,mats.paper,.001,[0,turn,0])
  const cover=place(new T.PlaneGeometry(size-.002,size-.002),art[i],[x,h+.0027,z],[-PI/2,0,-turn],'island-sleeve-'+i,interactive)
  if(interactive){
   const key='table:'+i
   cover.userData.source=key
   sources.set(key,source(new T.Vector3(x,h+.004,z),vector,new T.Vector3(.255*Math.sign(x),0,0)))
   ctx.interact(cover,()=>controls.pickup(i,key),1.70)
  }
 }
 // The six jackets are six actual titles. No decorative seventh sleeve to click in vain.
 ;[[-.595,-.636],[-.595,-.166],[-.595,.43],[-.595,1.235],[.593,-.630],[.593,-.185]]
  .forEach(([x,z],i)=>faceUp(x,z,i,[.009,-.021,.011,0,.017,-.012][i],.304,true))
 // Keep the forward silhouettes low; both listening desks face the east aisle.
 block(.454,.973,Z(.864),.468,.212,.026,mats.wood,.008)
 block(.454,1.081,Z(.864),.459,.007,.021,mats.wood,.003)
 // A pressing is not a jacket texture: the cut edge, the off-black groove
 // field and printed centre are separate surfaces. A narrow silvery lobe and
 // concentric runouts read when tilted near the listener.
 const recordMap=dataMap(224,224,(x,y)=>{
  const u=(x-111.5)/111.5,v=(y-111.5)/111.5,r=Math.hypot(u,v),a=Math.atan2(v,u)
  const glint=Math.pow(Math.abs(Math.cos(a+.64)),10)
  const band=(r>.36&&r<.963)?(1+Math.cos(r*390+.15*Math.sin(a*3)))*3.3:0
  let b=22+glint*(19+5*Math.sin(r*7))+band
  if(r>.963||r>.31&&r<.33)b+=8
  return [b,b+.8,b+3]
 })
 const pressingMat=new T.MeshBasicMaterial({map:recordMap})
 const edgeMat=new T.MeshBasicMaterial({color:0x1e2023})
 function pressing(name){
  const group=new T.Group();group.name='katamen-'+name
  const edge=new T.Mesh(cyl(.151,.0024,.151,72),edgeMat)
  group.add(edge)
  // UV of CircleGeometry is local XY, so this includes the physical grooves on both sides.
  for(const sign of [-1,1]){
   const surface=new T.Mesh(new T.CircleGeometry(.151,72),pressingMat)
   surface.rotation.x=-sign*PI/2;surface.position.y=sign*.00135;group.add(surface)
  }
  const faces=[]
  for(const sign of [-1,1]){
   const label=new T.Mesh(new T.CircleGeometry(.048,48),labels[0])
   label.rotation.x=-sign*PI/2;label.position.y=sign*.0017;faces.push(label);group.add(label)
  }
  return {group,faces,setTitle(i){group.userData.track=i;for(const f of faces)f.material=labels[i]}}
 }
 // Printed face of the return cradle; the slab itself is the sole hit target.
 function returnFace(){
  const c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(384,208):
    typeof document!=='undefined'?document.createElement('canvas'):null
  if(!c)return new T.MeshBasicMaterial({color:0xbfac8c})
  c.width=384;c.height=208;const g=c.getContext('2d')
  if(!g)return new T.MeshBasicMaterial({color:0xbfac8c})
  g.fillStyle='#24282a';g.fillRect(0,0,384,208);g.strokeStyle='#bbaa8a';g.lineWidth=5;g.strokeRect(8,8,368,192)
  g.fillStyle='#ecdbb6';g.font='bold 54px sans-serif';g.textAlign='center';g.fillText('放回耳机',192,100)
  g.fillStyle='#c9c4b2';g.font='bold 27px monospace';g.fillText('↳   RETURN',191,153)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return new T.MeshBasicMaterial({map})
 }
 const returnPrint=returnFace(),returnRim=new T.MeshBasicMaterial({color:0x818487})
 function headphone(x,z,id,base=.871){
  const y=base+.202
  pillar(x,base+.012,z,.057,.012,mats.steel)
  rod([x,base+.015,z],[x,base+.263,z],.007,mats.steel)
  block(x,base+.257,z,.059,.019,.039,mats.dark,.007)
  // All pads, shells, brackets and the band share a single selectable Mesh. Baked
  // per-vertex colors keep the silver housing trim distinct when the whole set is lit.
  const parts=[]
  function mould(geometry,col,at=[0,0,0],rx=0){
   const g=geometry.index?geometry.toNonIndexed():geometry
   if(g!==geometry)geometry.dispose()
   g.rotateX(rx);g.translate(...at)
   const c=new T.Color(col),ns=g.getAttribute('normal'),cs=[]
   for(let k=0;k<ns.count;k++){
    const l=.74+.22*ns.getY(k)+.08*ns.getX(k)
    cs.push(c.r*l,c.g*l,c.b*l)
   }
   g.setAttribute('color',new T.Float32BufferAttribute(cs,3));parts.push(g)
  }
  for(const [a,radius,raise] of [[.008, .090,0],[.008,.083,.004]]){
   const arc=[]
   for(let j=0;j<=28;j++){const t=j*PI/28;arc.push(new T.Vector3(0,raise+.091*Math.sin(t),radius*Math.cos(t)))}
   mould(new T.TubeGeometry(new T.CatmullRomCurve3(arc),30,a,8,false),raise?0x4a4a4a:0x28282a)
  }
  for(const sign of [-1,1]){
   mould(cyl(.041,.025,.042,32),0x383a3c,[0,-.023,sign*.084],PI/2)
   mould(cyl(.036,.005,.035,32),0x909496,[0,-.023,sign*.098],PI/2)
   mould(cyl(.032,.005,.028,32),0x47484a,[0,-.023,sign*.1015],PI/2)
   mould(cyl(.041,.012,.038,32),0x252324,[0,-.023,sign*.067],PI/2)
  }
  const combined=mergeGeometries(parts,false)
  for(const g of parts)g.dispose()
  const hp=new T.Mesh(combined,new T.MeshBasicMaterial({vertexColors:true}))
  hp.position.set(x,y,z);hp.name='katamen-island-headphones-'+id;root.add(hp)
  ctx.interact(hp,()=>controls.headphones(id),2.05)
  // Empty hook remains actionable to remove / put back the same set.
  const tag=new T.Mesh(new T.BoxGeometry(.184,.014,.104),
   [returnRim,returnRim,returnPrint,returnRim,returnRim,returnRim])
  tag.name='katamen-island-return-headphones-'+id;tag.position.set(x,base+.151,z)
  tag.rotation.set(.55,PI/2,0,'YXZ');root.add(tag)
  ctx.interact(tag,()=>controls.headphones(id),2.05)
  const stand=new T.Vector3(x,y,z)
  headsets[id]={mesh:hp,tag,stand,progress:1,target:0,from:stand.clone(),qFrom:hp.quaternion.clone()}
 }
 function deck(x,z,id,level,finish){
  // Raised plinth, softly rounded corners, mechanical cue lever and machined rim.
  block(x,level+.018,z,.607,.034,.460,mats.dark,.016)
  block(x,level+.038,z,.580,.039,.430,finish,.018)
  block(x,level+.057,z,.517,.005,.376,finish,.003)
  for(const a of [-1,1])for(const b of [-1,1])pillar(x+.247*a,level+.007,z+.17*b,.029,.014,mats.ink)
  const X=x-.075
  // Recessed pitch fader, speed selector and a metal collar at the tonearm.
  block(x+.247,level+.060,z+.004,.036,.004,.227,mats.ink)
  for(let i=-4;i<=4;i++)block(x+.217,level+.061,z+.004+i*.024,i?.012:.021,.003,.003,mats.paper)
  block(x+.247,level+.068,z+.004,.056,.015,.020,mats.steel)
  for(const s of [-1,1])pillar(x+.105+s*.023,level+.064,z+.158,.014,.012,mats.ink,{segments:12})
  pillar(x+.171,level+.068,z-.134,.045,.020,mats.ink)
  pillar(x+.171,level+.081,z-.134,.039,.007,mats.orange)
  const spin=new T.Group();spin.position.set(X,level+.078,z);spin.name='katamen-deck-spin-'+id;root.add(spin)
  pillar(0,-.004,0,.160,.023,mats.steel,{separate:true,parent:spin})
  const matDisc=pillar(0,.009,0,.156,.009,mats.dark,{separate:true,name:'island-deck-'+id,parent:spin,segments:56})
  const load=()=>{requestedDeck=controls.mount(id)?id:-1}
  ctx.interact(matDisc,load,1.78)
  const vinyl=pressing('island-mounted-vinyl-'+id)
  vinyl.group.position.set(0,.017,0);spin.add(vinyl.group);vinyl.group.visible=false
  pillar(0,.021,0,.0047,.017,mats.steel,{separate:true,parent:spin})
  const arm=new T.Group();arm.position.set(x+.171,level+.083,z-.134);root.add(arm)
  pillar(x+.171,level+.079,z-.134,.027,.062,mats.steel)
  const aa=[0,.026,0],bb=[-.058,.024,.080],cc=[-.103,.006,.132]
  rod(aa,bb,.008,mats.steel,{parent:arm,separate:true})
  rod(bb,cc,.006,mats.steel,{parent:arm,separate:true})
  rod([.019,.030,-.026],aa,.014,mats.ink,{parent:arm,separate:true})
  block(cc[0]-.006,cc[1]-.004,cc[2]+.008,.024,.012,.029,mats.ink,.003,null,{parent:arm,separate:true})
  const button=block(x+.242,level+.064,z+.178,.037,.013,.029,mats.stone,.004,null,{name:'island-start-'+id,separate:true})
  ctx.interact(button,load,1.78)
  const led=pillar(x+.199,level+.064,z+.178,.0055,.006,mats.warm,
   {name:'island-led-'+id,separate:true,segments:12})
  const indicator=pillar(x+.220,level+.065,z+.178,.0042,.006,mats.orange,
   {name:'island-headphone-lamp-'+id,separate:true,segments:12})
  turntables[id]={spin,vinyl,arm,led,indicator,angle:0,armMix:0,center:new T.Vector3(X,level+.095,z)}
  headphone(.155,z-.254,id,level)
 }
 function chair(x,z,id){
  // One drawable, one input target: no seat/back outline split. The three
  // material groups preserve the walnut, dark frame and upholstered back.
  const parts=new T.Group()
  const opts={separate:true,parent:parts}
  pillar(x,.454,z,.166,.036,mats.wood,opts)
  for(const s of [-1,1]){
   for(const a of [-1,1])rod([x+.127*s,.437,z+.114*a],[x+.150*s,.016,z+.135*a],.010,mats.dark,opts)
   rod([x+.128,.444,z+.123*s],[x+.190,.803,z+.120*s],.011,mats.dark,opts)
   rod([x-.115,.275,z+.118*s],[x+.15,.282,z+.118*s],.007,mats.dark,opts)
  }
  block(x+.180,.765,z,.036,.114,.287,mats.ink,.017,[0,0,-.105],opts)
  const chairMats=[mats.wood,mats.dark,mats.ink]
  const byMaterial=chairMats.map(material=>{
   const geos=parts.children.filter(o=>o.material===material).map(({geometry:g})=>g.index?g.toNonIndexed():g)
   const joined=mergeGeometries(geos,false)
   for(const g of geos)g.dispose()
   return joined
  })
  const geometry=mergeGeometries(byMaterial,true)
  for(const g of byMaterial)g.dispose()
  for(const part of parts.children)if(part.geometry.index)part.geometry.dispose()
  const seat=new T.Mesh(geometry,chairMats)
  seat.name='katamen-island-seat-'+id;root.add(seat)
  ctx.interact(seat,()=>{
   if(!ctx.rest?.([x+.052,1.192,z],[.413,.984,z-.018]))return
   const {headphoneDeck,deckTracks,heldTrack}=controls.snapshot()
   const hint=headphoneDeck===id?'正在试听，点归还牌摘下耳机':
    heldTrack>=0?'点唱盘放下手中的黑胶':
    deckTracks[id]>=0?'唱片已就位，点耳机试听':'从架上或桌上取碟，再点唱盘和耳机'
   ctx.say?.('试听位 '+(id+1)+' · '+hint+' · Q 起身')
  },2.64)
  fallbackBox(x+.032,.244,z,.34,.484,.36,true)
  shadow(x,.019,z,.57,.60)
 }
 for(let i=0;i<2;i++){
  const z=Z([.510,1.220][i])
  deck(.433,z,i,.871,i===0?mats.steel:mats.dark)
  chair(1.06,z,i)
 }
 // Back service counter: recessed wood bays below the house controller.
 block(0,.429,-5.32,2.30,.82,.67,mats.wood,.025)
 block(0,.854,-5.32,2.31,.044,.678,mats.wood,.012)
 block(0,.061,-5.31,2.17,.119,.590,mats.dark,.017)
 for(const x of [-.745,0,.745]){
  block(x,.417,-4.983,.712,.643,.012,mats.wood,.005)
  block(x,.693,-4.973,.087,.010,.015,mats.steel,.004)
 }
 fallbackBox(0,.438,-5.32,2.30,.875,.69)
 shadow(0,.017,-5.22,2.56,.64)
 // Low stainless wall ledges, discontinuous at the concrete column.
 for(const [section,by,d] of [[0,-1.00,2.43],[1,2.57,1.95]]){
  const z=Z(by)
  fallbackBox(-3.378,.780,z,.436,1.56,d,true)
  for(let tier=0;tier<3;tier++){
   const y=.628+tier*.446
   block(-3.365,y,z,.455,.043,d,mats.steel,.009)
   block(-3.143,y-.018,z,.017,.009,d-.028,mats.warm)
   block(-3.135,y+.026,z,.019,.067,d,mats.steel,.006)
   block(-3.569,y+.112,z,.024,.192,d,mats.dark,.006)
   // bracket strips and fine vertical seams interrupt long steel reflections
   for(const s of [-1,1]){
    block(-3.370,y-.048,z+s*(d/2-.162),.134,.060,.028,mats.dark,.008)
    block(-3.357,y+.024,z+s*(d/2-.104),.386,.005,.005,mats.dark,0)
   }
   for(let j=0;j<6;j++){
    const zv=z+(j-2.5)*d/6,i=(j+2*tier+(by>0?3:0))%6,w=.311+(j%3)*.004
    // The top leans IN (-X), never toward the aisle. The lower front
    // corner seats on the lip; the printed normal faces upward and outward.
    const lean=PI/6, cx=-3.161-w*.5*Math.sin(lean), cy=y+.026+w*.5*Math.cos(lean)
    block(cx,cy,zv,.015,w,w,mats.paper,0,[0,0,lean])
    // The narrow side is only .015 m; the artwork faces the east aisle.
    const print=new T.PlaneGeometry(w-.005,w-.005)
    print.rotateY(PI/2);print.translate(.010,0,0);print.rotateZ(lean)
    const canonical=section===0&&tier===1,copy=section+'-'+tier+'-'+j
    const key='rack:'+i+(canonical?'':':'+copy)
    const target=place(print,art[i],[cx,cy,zv],null,'island-rack-'+i+(canonical?'':'-copy-'+copy),true)
    target.userData.source=key
    const facing=new T.Vector3(Math.cos(lean),Math.sin(lean),0)
    sources.set(key,source(new T.Vector3(cx,cy,zv).addScaledVector(facing,.011),facing,facing.clone().multiplyScalar(.235)))
    ctx.interact(target,()=>controls.pickup(i,key),1.80)
    // low dark backrest contacts the jacket 60% of the way up; no floating prop.
    block(cx-.010,cy-.010,zv,.019,.070,.056,mats.dark,.003,[0,0,lean])
    rod([cx-.013,cy-.013,zv],[cx-.110,y+.029,zv],.012,mats.dark)
    if(j%2===0)block(-3.498,y+.063,zv+.149,.094,.055,.024,mats.dark,.003)
   }
  }
 }
 for(const [mat,gs] of batches){
  const merged=mergeGeometries(gs,false)
  for(const g of gs)g.dispose()
  const mesh=new T.Mesh(merged,mat);mesh.name='katamen-island-static';root.add(mesh)
 }
 const carried=pressing('island-carried-vinyl'),returned=pressing('island-returned-vinyl')
 root.add(carried.group,returned.group);carried.group.visible=returned.group.visible=false
 const V=()=>new T.Vector3(),Y=new T.Vector3(0,1,0),identity=new T.Quaternion()
 const eye=V(),fwd=V(),right=V(),up=V(),hand=V(),temp=V(),normal=V(),landing=V()
 const handQ=new T.Quaternion(),orientQ=new T.Quaternion(),startQ=new T.Quaternion()
 const smooth=t=>{const k=Math.min(1,Math.max(0,t));return k*k*(3-2*k)}
 const archiveSource=source(new T.Vector3(3.402,1.527,-3.750),new T.Vector3(-1,0,0),new T.Vector3(-.255,.032,0))
 sources.set('archive:0',archiveSource)
 let held=-1,heldKey=null,heldFrom=null,phase='idle',elapsed=0,loading=-1,origin=V()
 let returning=null,returnT=0,returnOrigin=V(),returnQ=new T.Quaternion()
 function startReturn(title,from){
  if(!from||!carried.group.visible)return
  returning=from;returnT=0;returnOrigin.copy(carried.group.position);returnQ.copy(carried.group.quaternion)
  returned.setTitle(title);returned.group.userData.source=heldKey;returned.group.visible=true
 }
 const lastDeck=turntables.map(()=>-1)
 ctx.onDispose?.(()=>{
  // Materials for off-rack records may no longer be reachable from the scene.
  const attached=new Set([carried,returned,...turntables.map(d=>d.vinyl)].map(d=>d.faces[0].material))
  for(const l of labels)if(!attached.has(l)){l.map?.dispose();l.dispose()}
 })
 return ({dt=0,track=0,player=null,view=null,inside=true,heldTrack=-1,heldSource,archivePickupPoint,deckTracks=[],headphoneDeck=-1,privatePlaying=false}={})=>{
  sleeve.material=art[track]??art[0]
  if(archivePickupPoint?.isVector3)archiveSource.point.copy(archivePickupPoint)
  const delta=Math.min(.10,Math.max(0,dt||0))
  const nextHeld=Number.isInteger(heldTrack)&&heldTrack>=0&&heldTrack<6?heldTrack:-1
  const nextKey=nextHeld<0?null:sources.has(heldSource)?heldSource:'table:'+nextHeld
  const phone=headphoneDeck!==null&&headsets[headphoneDeck]?headphoneDeck:-1
  // No renderer, DOM or camera ownership here. The host optionally supplies
  // a read-only local eye and direction; standalone shops fall back to feet.
  const haveView=!!(view?.eye && view?.direction)
  if(haveView){eye.copy(view.eye);fwd.copy(view.direction).normalize()}
  else if(player){eye.copy(player);eye.y+=1.56;fwd.set(-1,-.17,-.1).normalize()}
  else{eye.set(1.35,1.47,-2.13);fwd.set(-1,-.16,0).normalize()}
  right.crossVectors(fwd,Y)
  if(right.lengthSq()<.00001)right.set(1,0,0);else right.normalize()
  up.crossVectors(right,fwd).normalize()
  hand.copy(eye).addScaledVector(fwd,.50).addScaledVector(right,.193).addScaledVector(up,-.167)
  normal.copy(fwd).negate().addScaledVector(up,.40).addScaledVector(right,-.24).normalize()
  handQ.setFromUnitVectors(Y,normal)
  if(!inside){
   carried.group.visible=false;returned.group.visible=false;held=-1;heldKey=heldFrom=returning=null
   loading=-1;elapsed=0;phase='idle';requestedDeck=-1
   for(const h of headsets){h.progress=1;h.target=0;h.mesh.visible=true;h.mesh.position.copy(h.stand);h.mesh.quaternion.identity();h.tag.visible=false}
  }else if(nextHeld!==held||nextKey!==heldKey){
   if(nextHeld>=0){
    if(held>=0)startReturn(held,heldFrom)
    held=nextHeld;heldKey=nextKey;heldFrom=sources.get(nextKey)
    phase='lifting';loading=-1;elapsed=0
    origin.copy(heldFrom.point);carried.setTitle(held)
    carried.group.userData.source=heldKey
    carried.group.visible=true;carried.group.position.copy(origin);carried.group.quaternion.copy(heldFrom.pose)
   }else{
    const d=requestedDeck>=0&&deckTracks[requestedDeck]===held?requestedDeck:
      deckTracks.findIndex((track,i)=>track===held&&lastDeck[i]!==held)
    if(d!==undefined&&d>=0){
     loading=d;phase='placing';elapsed=0;origin.copy(carried.group.position);startQ.copy(carried.group.quaternion)
    }else{startReturn(held,heldFrom);carried.group.visible=false;phase='idle';loading=-1}
    held=-1;heldKey=heldFrom=null
   }
   requestedDeck=-1
  }
  if(phase==='lifting'&&held>=0){
   elapsed+=delta
   const t=Math.min(1,elapsed/.73)
   // Extract along the particular sleeve: slides over the table, outward
   // from an angled retail jacket or in from the archive display.
   if(t<.31){carried.group.position.copy(origin).addScaledVector(heldFrom.extract,smooth(t/.31))}
   else{
    const u=smooth((t-.31)/.69)
    carried.group.position.copy(origin).add(heldFrom.extract)
    carried.group.position.lerp(hand,u);carried.group.position.y+=Math.sin(PI*u)*.065
    carried.group.quaternion.slerpQuaternions(heldFrom.pose,handQ,u)
   }
   if(t===1)phase='holding'
  }else if(phase==='holding'){
   carried.group.position.copy(hand);carried.group.quaternion.copy(handQ)
  }else if(phase==='placing'&&loading>=0){
   elapsed+=delta
   const t=Math.min(1,elapsed/.69),d=turntables[loading],u=smooth(Math.min(t/.78,1))
   landing.copy(d.center);landing.y+=.084
   carried.group.position.copy(origin).lerp(landing,u)
   carried.group.position.y+=Math.sin(PI*u)*.080-.084*smooth((t-.78)/.22)
   carried.group.quaternion.slerpQuaternions(startQ,identity,smooth(Math.min(t/.76,1)))
   if(t===1){phase='idle';loading=-1;carried.group.visible=false}
  }
  if(returning){
   returnT+=delta;const t=Math.min(1,returnT/.56),u=smooth(t/.73)
   landing.copy(returning.point).add(returning.extract)
   if(t<.73){
    returned.group.position.copy(returnOrigin).lerp(landing,u)
    returned.group.position.y+=.09*Math.sin(PI*u)
   }else returned.group.position.copy(landing).lerp(returning.point,smooth((t-.73)/.27))
   returned.group.quaternion.slerpQuaternions(returnQ,returning.pose,u)
   if(t===1){returned.group.visible=false;returning=null}
  }
  for(let i=0;i<turntables.length;i++){
   const d=turntables[i],idx=deckTracks[i],valid=Number.isInteger(idx)&&idx>=0&&idx<6
   const play=valid&&phone===i&&privatePlaying&&inside&&loading!==i
   d.vinyl.group.visible=valid&&loading!==i
   if(valid&&idx!==lastDeck[i])d.vinyl.setTitle(idx)
   lastDeck[i]=valid?idx:-1
   if(play)d.angle=(d.angle+delta*(33+1/3)*TAU/60)%TAU
   d.spin.rotation.y=-d.angle;d.armMix+=((play?1:0)-d.armMix)*(1-Math.exp(-delta*6))
   d.arm.rotation.y=-.32*(1-d.armMix);d.led.visible=!!play;d.indicator.visible=phone===i&&inside
  }
  if(inside){
   for(let i=0;i<headsets.length;i++){
    const h=headsets[i],wear=i===phone
    if((wear?1:0)!==h.target){
     // On doff the physical set starts at the current head, even after walking away.
     if(!h.mesh.visible){h.mesh.position.copy(eye).addScaledVector(up,.045);h.mesh.quaternion.setFromAxisAngle(Y,Math.atan2(right.x,right.z))}
     h.from.copy(h.mesh.position);h.qFrom.copy(h.mesh.quaternion);h.progress=0;h.target=wear?1:0
     h.mesh.visible=true
    }
    h.tag.visible=wear
    if(h.progress>=1){h.mesh.visible=!wear;continue}
    h.progress=Math.min(1,h.progress+delta/(wear?.81:.69))
    const k=h.progress
    if(wear){
     // Raise from cradle -> present in front of the eye -> slide over temples.
     landing.copy(eye).addScaledVector(fwd,.36).addScaledVector(up,-.07)
     orientQ.setFromAxisAngle(Y,Math.atan2(right.x,right.z))
     if(k<.63){
      const u=smooth(k/.63);h.mesh.position.copy(h.from).lerp(landing,u)
      h.mesh.position.y+=.060*Math.sin(PI*u);h.mesh.quaternion.slerpQuaternions(h.qFrom,orientQ,u)
     }else{
      const u=smooth((k-.63)/.37)
      h.mesh.position.copy(landing).lerp(temp.copy(eye).addScaledVector(up,.047).addScaledVector(fwd,-.037),u)
      h.mesh.position.addScaledVector(up,.039*Math.sin(u*PI));h.mesh.quaternion.copy(orientQ)
     }
     if(k===1)h.mesh.visible=false
    }else{
     const u=smooth(k);h.mesh.position.copy(h.from).lerp(h.stand,u)
     h.mesh.position.y+=.078*Math.sin(PI*u);h.mesh.quaternion.slerpQuaternions(h.qFrom,identity,u)
    }
   }
  }
 }
}
