import * as T from 'three'
import {glazing,spots} from './finishes.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { phaseAt, PRERINSE_SECONDS } from './wash.js'

// Machine coordinates: +Z is the service side, rotated onto shop +X.
const centers=[-4.60,-3.81,-3.02,-2.23,-1.44,-.65]
const specs=[['WASH + DRY','洗濯乾燥機','12 kg'],['WASH + DRY','洗濯乾燥機','12 kg'],['TUMBLE DRY','ガス乾燥機','14 kg'],['TUMBLE DRY','ガス乾燥機','14 kg'],['SHOE WASH','スニーカー洗い','2 pairs'],['SHOE DRY','スニーカー乾燥','2 pairs']]
const PI=Math.PI,TAU=PI*2
// The town intentionally does not light MeshStandardMaterial inside imported shops.
// Paint local illumination into the geometry (no renderer access and no town lights).
function surface(color,metalness=0,roughness=.58){
 const mat=new T.MeshBasicMaterial({color,vertexColors:true,toneMapped:false});mat.userData.bakeMetal=metalness;mat.userData.bakeGrain=roughness;return mat
}
function paintLight(geometry,material,serviceAlongX=false){
 const a=geometry.attributes.normal,p=geometry.attributes.position, values=new Float32Array(a.count*3)
 const metal=material.userData.bakeMetal??0,rough=material.userData.bakeGrain??.7
 for(let i=0;i<a.count;i++){
  const x=serviceAlongX?-a.getZ(i):a.getX(i),y=a.getY(i),z=serviceAlongX?a.getX(i):a.getZ(i)
  // Neutral track lamps, broad glass reflection, and shadow under upper rims.
  const lit=Math.max(0,x*-.38+y*.62+z*.69),reflect=Math.pow(Math.max(0,x*-.32+y*.46+z*.83),5+6*(1-rough))
  const grade=.37+.55*lit+(.10+.34*metal)*reflect+Math.max(0,z)*.09
  const nearFloor=serviceAlongX?.89+.11*Math.min(1,Math.max(0,p.getY(i))*2):1
  const bank=serviceAlongX&&metal>.35
  const yPos=p.getY(i)
  const c=grade*nearFloor*(bank?.73+.36*Math.min(1,yPos/1.24):1),o=i*3
  values[o]=c*1.014;values[o+1]=c;values[o+2]=c*.984
 }
 geometry.setAttribute('color',new T.BufferAttribute(values,3))
}
function canvas(w,h){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas');c.width=w;c.height=h
  const g=c.getContext?.('2d'); if(!g)return null
  const texture=new T.CanvasTexture(c); texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
  return {g,texture}
}
function face(g,fallback){return new T.MeshBasicMaterial({map:g?.texture??null,color:g?0xffffff:fallback,toneMapped:false})}
const uiFont='"Noto Sans CJK SC","Microsoft YaHei","PingFang SC",sans-serif'
const uiPalette={
 hint:{fill:'#263235',stroke:'#4c6265',highlight:'#cad5d3',sub:'#c2ceca'},
 ready:{fill:'#182e30',stroke:'#9abea9',highlight:'#e6f3e6',sub:'#b9dbcb'},
 start:{fill:'#2d281f',stroke:'#efc991',highlight:'#fff1d7',sub:'#f4d7a8'},
 running:{fill:'#19292b',stroke:'#688a82',highlight:'#d7efe7',sub:'#afd0c7'},
 done:{fill:'#c5e4ce',stroke:'#609c80',highlight:'#143f37',sub:'#315947'},
}
const steps={open:1,load:2,close:3,start:4}
function panelGraphic(id){
 const c=canvas(768,450), mat=face(c,0x253336);let last=''
 function draw(action){
  if(!action||!c)return
  const {key,title,detail,enabled,remaining}=action, r=key==='running'||key==='prerinse', pct=r?Math.max(0,Math.min(99,Math.floor((action.progress||0)*100))):0
  const sig=[key,title,detail,enabled,remaining,pct].join('|');if(last===sig)return;last=sig
  const pal=uiPalette[r?'running':!enabled?'hint':key==='start'?'start':key==='collect'?'done':'ready'];const g=c.g
  g.fillStyle='#171f20';g.fillRect(0,0,768,450)
  g.fillStyle=pal.fill;g.fillRect(14,14,740,421);g.strokeStyle=pal.stroke;g.lineWidth=5;g.strokeRect(19,19,730,411)
  g.fillStyle=pal.stroke;g.fillRect(20,20,729,13)
  const step=steps[key],number=String(id).padStart(2,'0')
  const hint=step?'第 '+step+' / 4 步':r?'剩余时间':key==='collect'?'程序完成':enabled?'当前操作':'操作提示'
  g.textBaseline='middle';g.textAlign='left';g.fillStyle=pal.highlight;g.font=`650 46px ${uiFont}`
  g.fillText(number+' 号   /   '+hint,50,86,638)
  g.font=`700 ${r?68:97}px ${uiFont}`
  g.fillText(r?(key==='prerinse'?'空筒冲洗':detail.split(' · ')[0]):title,49,197,r?341:595)
  if(r){
   const n=Math.max(0,remaining||0), clock=`${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`
   g.font='700 98px monospace';g.textAlign='right';g.fillText(clock,706,205,310);g.textAlign='left'
  }else if(enabled){
   g.strokeStyle=pal.highlight;g.lineWidth=8;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(668,171);g.lineTo(692,196);g.lineTo(668,221);g.stroke()
  }
  g.fillStyle=pal.stroke;g.fillRect(52,279,662,3)
  g.font=`600 49px ${uiFont}`;g.fillStyle=pal.sub
  g.fillText(key==='running'?'门已锁 · 完成后点这里取出':detail||'',52,337,658)
  if(r){g.fillStyle='#354f4d';g.fillRect(52,386,662,13);g.fillStyle=pal.sub;g.fillRect(52,386,662*pct/100,13)}
  else if(step)for(let i=0;i<4;i++){
    g.fillStyle=i<step?pal.stroke:'#435453';g.fillRect(52+i*168,389,154,11)
  }
  c.texture.needsUpdate=true
 }
 return {mat,draw}
}
function nameplate(id){
 const c=canvas(272,419), mat=face(c,0x6e7775);if(!c)return mat;const g=c.g,s=specs[id-1]
 g.fillStyle='#101419';g.fillRect(0,0,272,419);g.fillStyle=id<=2?'#e3783f':id<=4?'#498eae':'#56897d';g.fillRect(0,0,272,21)
 g.fillStyle='#f8f5eb';g.font='700 112px sans-serif';g.textAlign='center';g.fillText(String(id).padStart(2,'0'),136,157)
 g.fillRect(40,189,192,3);g.font=`700 25px ${uiFont}`;g.fillText(s[1],136,245,207)
 g.font='700 20px sans-serif';g.fillText(s[0],136,284,204);g.font='600 30px sans-serif';g.fillText(s[2],136,347,208)
 c.texture.needsUpdate=true;return mat
}
// A steady annunciator above each cabinet is readable from the waiting chairs.
// It reports the same phase as the fascia and never participates in picking.
const stationStatus={
 idle:{label:'空闲',back:'#14191c',ink:'#dae3dd',cap:'#799e91',rim:'#202326'},
 prep:{label:'准备中',back:'#455458',ink:'#e3edf0',cap:'#b1c3c0',rim:'#748985'},
 running:{label:'运行中',back:'#483925',ink:'#f8e2b6',cap:'#d3a76f',rim:'#a48958'},
 prerinse:{label:'清筒中',back:'#2d4749',ink:'#dcf0e8',cap:'#83aaa3',rim:'#648783'},
 done:{label:'可取',back:'#b7d6bc',ink:'#173727',cap:'#2f7053',rim:'#94ba9a'},
 unloaded:{label:'已取',back:'#425850',ink:'#dfe8dc',cap:'#aebcaa',rim:'#738d7c'},
}
function mountStatus(dyn,id,y){
 const c=canvas(672,192), material=face(c,0x374240), number=String(id).padStart(2,'0')
 const screen=use(dyn,new T.PlaneGeometry(.39,.110),material,.164,y,.015,`station-${id}-status`)
 screen.userData.stationId=id
 let previous
 return function updateStatus(phase){
  const key=Object.hasOwn(stationStatus,phase)?phase:'prep';if(previous===key)return;previous=key
  const {back,ink,cap,label,rim}=stationStatus[key]
  screen.userData.statusKey=key;screen.userData.statusLabel=label
  if(!c){material.color.setStyle(back);return}
  const g=c.g;g.fillStyle='#283433';g.fillRect(0,0,672,192)
  g.fillStyle=rim;g.fillRect(6,6,660,180);g.fillStyle=back;g.fillRect(11,11,650,170)
  g.fillStyle=cap;g.fillRect(11,11,650,8);g.fillRect(192,38,3,116)
  g.fillStyle=ink;g.textBaseline='middle';g.textAlign='center';g.font='700 104px sans-serif';g.fillText(number,102,101,150)
  g.font=`700 112px ${uiFont}`;g.fillText(label,426,103,415)
  c.texture.needsUpdate=true
 }
}
// Separate factory button for the optional free barrel rinse on 01/02.
// Its small brushed fascia sits under the main panel, not on the moving glass.
function mountPreRinse(parent,id,x,y){
 const c=canvas(544,156),mat=face(c,0x465e59)
 const key=use(parent,new T.PlaneGeometry(.362,.099),mat,x,y,.025,`station-${id}-rinse-button`)
 let last=''
 function paint(action){
  if(!action)return
  const {key:state,title,remaining}=action
  const active=state==='rinse-active',ready=state==='rinse-start'
  const detail=active?'免费 · 门已锁':ready?`${action.detail} · 可跳过`:action.detail
  const sig=[state,title,detail,remaining].join('|');if(last===sig)return;last=sig
  key.userData.actionKey=state;key.userData.actionLabel=title;key.userData.detailLabel=detail;key.userData.remaining=remaining
  if(!c){mat.color.setStyle(active?'#406565':ready?'#596461':'#444d4a');return}
  const g=c.g;g.fillStyle='#394344';g.fillRect(0,0,544,156)
  g.fillStyle=active?'#2d5354':ready?'#4d6058':'#494e4e';g.fillRect(5,5,534,146)
  g.strokeStyle=active?'#94c3bd':ready?'#bfc4ab':'#7b8b85';g.lineWidth=3;g.strokeRect(10,10,524,136)
  g.fillStyle=active?'#b5ddd2':ready?'#cdd5b5':'#9ba7a1';g.beginPath();g.arc(58,57,7,0,TAU);g.fill()
  g.textAlign='left';g.textBaseline='middle';g.fillStyle=ready?'#f2f0dd':'#e0eddf';g.font=`700 48px ${uiFont}`
  g.fillText(title,85,57,active?320:410)
  if(active&&Number.isInteger(remaining)){g.font='700 40px monospace';g.textAlign='right';g.fillText(`${remaining}s`,506,58,76);g.textAlign='left'}
  g.font=`500 29px ${uiFont}`;g.fillStyle=active?'#b4dbd2':ready?'#d8dec9':'#c6d0c8';g.fillText(detail,85,111,411)
  c.texture.needsUpdate=true
 }
 return {key,paint}
}
function cachedGraphic(type){
 const steel=type==='metal',c=canvas(512,512);if(!c)return null
 const g=c.g
 if(steel){
  // Rolled horizontally. Two diffuse light banks and dark returns at the folds.
  const grad=g.createLinearGradient(0,0,512,0)
  for(const [at,v] of [[0,128],[.014,240],[.038,186],[.16,168],[.32,245],[.43,213],[.64,179],[.84,228],[.95,198],[.987,246],[1,136]])
    grad.addColorStop(at,'rgb('+v+','+(v+2)+','+(v+4)+')')
  g.fillStyle=grad;g.fillRect(0,0,512,512)
  for(let j=0;j<512;j++){
   g.fillStyle='rgba(32,50,64,'+(.04+.034*Math.sin(j*2.714)+.024*Math.sin(j*4.31))+')'
   g.fillRect(0,j,512,1)
  }
 }else{
  const grad=g.createRadialGradient(252,238,12,256,256,288)
  grad.addColorStop(0,'#b7bdba');grad.addColorStop(1,'#5b696d')
  g.fillStyle=grad;g.fillRect(0,0,512,512)
  for(let y=0;y<=512;y+=20)for(let x=-12;x<=512;x+=24){
   const xx=x+(y%40?12:0)
   for(const [dy,r,color] of [[2,6,'#c3cdca'],[0,5.6,'#202a2e'],[-1,4.3,'#101619']]){
    g.fillStyle=color;g.beginPath();g.arc(xx,y+dy,r,0,TAU);g.fill()
   }
  }
 }
 c.texture.wrapS=c.texture.wrapT=T.RepeatWrapping
 c.texture.needsUpdate=true;return c.texture
}
const box=(w,h,d)=>new T.BoxGeometry(w,h,d)
const ring=(r,t=.014,seg=36)=>new T.TorusGeometry(r,t,7,seg)
const disc=(r)=>new T.CircleGeometry(r,40)
function barrel(r,len,seg=32){return new T.CylinderGeometry(r,r,len,seg,1,true).rotateX(PI*.5)}
function use(parent,geom,mat,x=0,y=0,z=0,name=''){
 const mesh=new T.Mesh(geom,mat);mesh.position.set(x,y,z);if(name)mesh.name=name;parent.add(mesh);return mesh
}
function framePlate(w,h,mid,r){
 const sh=new T.Shape(),a=-w/2,b=w/2,e=.033
 sh.moveTo(a+e,0);sh.lineTo(b-e,0);sh.quadraticCurveTo(b,0,b,e);sh.lineTo(b,h-e);sh.quadraticCurveTo(b,h,b-e,h);sh.lineTo(a+e,h);sh.quadraticCurveTo(a,h,a,h-e);sh.lineTo(a,e);sh.quadraticCurveTo(a,0,a+e,0)
 const hole=new T.Path();hole.absarc(0,mid,r,0,TAU,true);sh.holes.push(hole)
 const plate=new T.ShapeGeometry(sh,36),uv=plate.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,.5+uv.getX(i)/w,uv.getY(i)*1.48)
 return plate
}
// Flatten small hardware by finish; keep moving/focusable objects as separate meshes.
function flatten(g,serviceAlongX=false){
 g.updateWorldMatrix(true,true);const inv=g.matrixWorld.clone().invert(), by=new Map(), used=[]
 g.traverse(o=>{if(!o.isMesh)return;let b=by.get(o.material);if(!b)by.set(o.material,b=[])
  const tr=inv.clone().multiply(o.matrixWorld);const base=o.geometry;const geo=base.index?base.toNonIndexed():base.clone();geo.applyMatrix4(tr);paintLight(geo,o.material,serviceAlongX);b.push(geo);used.push(base)})
 g.clear();for(const [mat,parts] of by){const result=mergeGeometries(parts,false);if(result){const m=use(g,result,mat);m.name='batched-hardware';}for(const p of parts)p.dispose()}
 for(const geo of new Set(used))geo.dispose()
}
const clamp01=x=>Math.max(0,Math.min(1,x))
const ease=(x,lo,hi)=>{const n=clamp01((x-lo)/(hi-lo));return n*n*(3-2*n)}
const motion=(id,stage,t,p)=>{
 if(stage==='prerinse')return 2.7*Math.sin(1.08*t)*ease(p,0,.09)*(1-ease(p,.81,1))
 if(stage==='wash'||stage==='rinse'){
  const swing=Math.sin(t*(id===5?.92:stage==='rinse'?.62:.56))
  return Math.sign(swing)*Math.pow(Math.abs(swing),1.25)*(id===5?3:stage==='rinse'?2.98:2.5)
 }
 if(stage==='spin')return id===5?4.6*(1-ease(p,.94,1)):3.6+8.2*ease(p,.55,.62)
 if(stage==='dry'&&id!==6)return (2.24+.30*Math.sin(t*.88))*(1-ease(p,.955,1))
 return 0
}
function makeFabric(material,j){
 const shape=new T.SphereGeometry(1,28,18),p=shape.attributes.position,v=new T.Vector3()
 for(let k=0;k<p.count;k++){
  v.fromBufferAttribute(p,k);const ripple=.92+.18*Math.cos(7*v.x+3*v.z+j)*Math.cos(6*v.y-j*.74)+.112*Math.sin(11*v.z+5*v.y+j*.94)-.15*Math.exp(-28*Math.sin(6*v.x-2*v.y+j)**2)
  p.setXYZ(k,v.x*(.092-j*.002)*ripple,v.y*(.052+(j%2)*.012)*ripple,v.z*.046*ripple)
 }
 shape.computeVertexNormals();paintLight(shape,material)
 return shape
}
// A circular water cross-section behind the glass. The wash and rinse
// clocks drive the surface, two sizes of suds and their subsequent drainage.
function waterWindow(parent,r,y,id){
 const uniforms={seconds:{value:0},fill:{value:0},turn:{value:0},soap:{value:0}}
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms,
  vertexShader:`
   varying vec2 p;
   void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
  fragmentShader:`
   varying vec2 p;
   uniform float seconds,fill,turn,soap;
   float hash(vec2 q){return fract(sin(dot(q,vec2(17.71,91.41)))*813.9);}
   float bubbles(vec2 q){
     vec2 cell=floor(q),uv=fract(q);
     float n=hash(cell);
     vec2 d=uv-.5+.13*vec2(sin(seconds*1.6+31.*n),cos(seconds*1.5+49.*n));
     float edge=length(d)-.17-.21*n;
     return (1.-smoothstep(-.06,.03,edge))*(.42+.5*smoothstep(-.16,-.07,edge)+.25*max(d.y-d.x,0.));
   }
   void main(){
     float t=seconds,x=p.x;
     float wave=.064*sin(x*5.+t*3.4)+.035*cos(x*11.-t*4.)-.039*turn*x;
     float top=mix(-1.,-.187,fill)+wave*fill;
     float depth=top-p.y;
     float foam=soap*fill*(.118+.048*sin(8.*x-t*2.)+.057*cos(5.*x+t));
     if(depth < -foam-.075)discard;
     vec2 q=vec2(x+.055*sin(t*2.+x*3.),depth*.84+.023*sin(t*3.+x*12.));
     float air=max(bubbles(q*14.),.84*bubbles(q*29.+.38));
     float cap=smoothstep(-.04,.02,depth+foam+.064*air)*(1.-smoothstep(.02,.14,depth));
     float froth=cap*soap+max(0.,1.-abs(depth)*46.);
     float caustic=.5+.5*sin(41.*depth+sin(x*12.-t)*1.55+t);
     vec3 water=mix(vec3(.055,.265,.31),vec3(.21,.51,.60),caustic*.26+.61*exp(-3.*max(0.,depth)));
     float alpha=.63*smoothstep(-.014,.009,depth);
     vec3 color=mix(water,vec3(.58,.76,.80)+air*.46,clamp(froth,0.,1.));
     gl_FragColor=vec4(color,max(alpha,min(.96,froth*(.75+.35*air))));
     #include <colorspace_fragment>
   }`
 })
 const body=use(parent,new T.CircleGeometry(r,64),material,0,y,.013,`station-${id}-rinse`)
 body.visible=false
 return {body,draw(level,t,drift,stage){
   body.visible=level>.022;body.userData.fill=level
   uniforms.seconds.value=t;uniforms.fill.value=level;uniforms.turn.value=drift
   uniforms.soap.value=stage==='wash'?ease(level,0,.61):stage==='rinse'?.39:stage==='spin'?.17:0
 }}
}
function dryTint(parent,r,y,id){
 const material=new T.MeshBasicMaterial({color:0xf5cca1,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,toneMapped:false})
 const upper=new T.RingGeometry(r*.80,r*.890,38,1,.25,PI-.5)
 const mesh=use(parent,upper,material,0,y,-.133,`station-${id}-dry-air`);mesh.visible=false
 return {mesh,draw(air){mesh.visible=air>.02;material.opacity=air*.22}}
}
function applyFabric(st,show,p,stage,dt){
 const isSpin=stage==='spin'&&st.id<=2, inDrum=st.id<=4
 st.cloth.visible=show
 if(!show)return
 if(inDrum){
  const wanted=isSpin?ease(p,.542,.59):0
  const tumble=stage&&stage!=='spin'?1-ease(p,.958,.994):0
  st.pinned=st.entering?wanted:T.MathUtils.damp(st.pinned,wanted,isSpin?8:4.1,dt)
  st.tumble=st.entering?tumble:T.MathUtils.damp(st.tumble,tumble,5,dt)
  const a=st.ang,r=st.r,pinned=st.pinned
  st.cloth.userData.wallPin=pinned
  st.wads.forEach(({m,x,y,z,rest},k)=>{
   const lifted=a+rest,fall=ease(Math.sin(lifted),.18,.94),warm=stage==='dry'?.022:0
   const orbit=r*(.56+warm+.022*(k%2))
   const looseX=Math.cos(lifted)*orbit*(1-.45*fall),looseY=Math.sin(lifted)*orbit-r*.36*fall
   const pinnedAngle=a+k*TAU/st.wads.length+.18
   const pinnedR=r*(.717+(k%2)*.021)
   const tx=T.MathUtils.lerp(T.MathUtils.lerp(x,looseX,st.tumble),Math.cos(pinnedAngle)*pinnedR,pinned)
   const ty=T.MathUtils.lerp(T.MathUtils.lerp(y,looseY,st.tumble),Math.sin(pinnedAngle)*pinnedR,pinned)
   m.position.set(tx,ty,z+.009*st.tumble*Math.sin(a*1.6+k))
   m.rotation.z=(rest*.43+(lifted-rest)*.29*st.tumble)*(1-pinned)+(pinnedAngle+PI/2)*pinned
   m.scale.set(1+.12*pinned,1-.62*pinned,1-.21*pinned)
  })
 }else if(st.id===5){
  // Fixed shoe load and oscillating center brush; the shape does not orbit the drum.
  const jiggle=stage?Math.sin(st.ang)*.018:0;st.cloth.position.x=jiggle
  st.cloth.rotation.z=jiggle*.6
 }
}
export function buildStations(ctx,controls){
 const fixed=new T.Group();fixed.name='stations-service-bank';ctx.root.add(fixed)
 const moving=new T.Group();moving.name='stations-moving';ctx.root.add(moving)
 moving.userData.moving=true
 const satin=surface(0xe5e4e0,.49,.46);satin.map=cachedGraphic('metal');satin.side=T.DoubleSide
 const bright=surface(0xe1e6e2,.65,.28), smoke=surface(0x454f52,.25,.48), deep=surface(0x242d2f,.14,.5), rubber=surface(0x252a2b,.04,.79), black=surface(0x182224,.15,.43)
 const drumMat=surface(0x96a2aa,.45,.4);drumMat.side=T.DoubleSide;drumMat.map=cachedGraphic('drum')
 const gl=glazing(true)
 const bezel=surface(0x8e9a9f,.62,.40)
 const glEdge=surface(0xc3d1d0,.45,.28), drumEdge=surface(0xa1acaf,.63,.37), deepSeal=surface(0x485355,.05,.74), tea=surface(0xbba182,.05,.82), indigo=surface(0x596c73,.02,.92), linen=surface(0xd8dbcf,.02,.91), shoe=surface(0xf2ebda,.0,.82)
 const handle=surface(0x972e22,.12,.58)
 const copper=surface(0xa18a6b,.48,.48)
 for(const m of [satin,bright,smoke,drumMat,bezel,glEdge,drumEdge,copper])ctx.lighting?.finish?.(m,'iron',spots)
 for(const m of [indigo,linen,tea])ctx.lighting?.finish?.(m,'fabric',spots)
 // Shared galvanized extraction trunk returns through the rear service wall instead of blind-ended pipes.
 use(fixed,box(.245,.175,4.85),satin,-3.99,2.227,-3.015)
 for(const z of [-4.96,-4.01,-3.06,-2.11,-1.16]){
  use(fixed,box(.257,.187,.022),drumEdge,-3.99,2.227,z)
  if(z===-4.96||z===-2.11){for(const x of [-4.108,-3.872])use(fixed,box(.011,.69,.014),smoke,x,2.574,z)}
 }
 const cabinets=[]
 centers.forEach((cz,i)=>{
  const id=i+1, sneaker=id>=5, dryer=id===3||id===4, mid=sneaker?.70:.81,h=sneaker?1.39:dryer?1.77:1.59,r=sneaker?.239:.283
  const base=new T.Group(),dyn=new T.Group();for(const layer of [base,dyn]){layer.position.set(-3.30,.04,cz);layer.rotation.y=PI/2};fixed.add(base);moving.add(dyn)
  const block=(x,y,z,w,h,d,mat)=>use(base,box(w,h,d),mat,x,y,z)
  block(0,.065,-.443,.737,.13,.84,rubber);block(0,h*.5,-.86,.744,h-.06,.04,smoke)
  for(const sx of [-1,1])block(sx*.366,h*.5,-.434,.024,h-.013,.845,satin)
  block(0,h-.013,-.433,.733,.026,.845,satin);block(0,.12,-.42,.73,.04,.83,smoke)
  use(base,framePlate(.753,h-.1,mid-.1,r*.903),satin,0,.1,0)
  // Top-mounted service duct and collars rise out of the steel housing; heavier dryer branch.
  const ductR=dryer?.109:.066
  use(base,new T.CylinderGeometry(ductR,ductR,2.15-h,15),smoke,0,(h+2.15)*.5,-.69)
  for(let k=0;k<3;k++)use(base,new T.CylinderGeometry(ductR+.006,ductR+.006,.013,16),bright,0,h+.04+k*.14,-.69)
  const wall=barrel(r*.9,.32,56),uv=wall.attributes.uv
  for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*3,uv.getY(j)*.63)
  use(base,wall,drumMat,0,mid,-.157)
  use(base,disc(r*.899),drumMat,0,mid,-.313)
  // Continuous moulded bellows, including the dark groove behind the lip.
  function profile(section){
   return new T.LatheGeometry(section.reverse().map(([inset,d])=>new T.Vector2(r+inset,d)),64).rotateX(PI/2)
  }
  use(base,profile([[-.054,-.054],[-.047,-.015],[-.04,-.007],[-.032,-.014],[-.026,.011],[-.017,.017],[.006,.011],[.012,-.005]]),rubber,0,mid,0)
  use(base,ring(r-.044,.007,60),deepSeal,0,mid,-.005)
  const drum=new T.Group();drum.name=`station-${id}-drum`;drum.position.set(0,mid,-.176);dyn.add(drum)
  for(let k=0;k<3;k++){
   const a=k*TAU/3;const b=use(drum,box(.023,.040,.20),drumEdge,Math.sin(a)*r*.808,Math.cos(a)*r*.808,-.012);b.rotation.z=-a
  }
  // Molded axial agitator at the back. Sneaker 05 has a tan brush, air-only 06 a slotted manifold.
  if(sneaker){
   use(drum,barrel(.033,.133,16),copper,0,0,-.034);use(drum,disc(.033),black,0,0,.033)
   for(let k=0;k<8;k++){const y=-.082+k*.018;use(drum,ring(id===5?.047:.033,.0055,15),id===5?tea:deep,0,0,y)}
  }else{use(drum,ring(r*.45,.009,24),drumEdge,0,0,-.13);use(drum,ring(r*.24,.006,20),smoke,0,0,-.13)}
  flatten(drum)
  // Heater/air inlet and removable lint screen, grounded kickplate, face fasteners.
  const ventY=mid-r-.199
  block(0,ventY,-.001,.585,.099,.019,smoke)
  for(let k=0;k<15;k++)block(-.254+k*.036,ventY,.012,.011,.067,.006,deep)
  block(0,.13,.005,.67,.02,.009,bright)
  for(const x of [-.334,.334])for(const y of [.177,h-.145])use(base,disc(.0085),deepSeal,x,y,.009)
  if(dryer){for(let k=0;k<4;k++)block(0,1.275+k*.025,.006,.48,.006,.008,smoke)}
  // Industrial cabinet: permanent Japanese ID on left, one large active plate on upper right.
  const graphics=panelGraphic(id), py=h-.190
  const panel=use(dyn,new T.PlaneGeometry(.514,.301),graphics.mat,.105,py,.030,`station-${id}-panel`)
  block(0,py,.004,.751,.338,.018,black)
  block(.105,py,.019,.530,.319,.016,deep)
  use(dyn,new T.PlaneGeometry(.185,.285),nameplate(id),-.260,py,.016,`station-${id}-identity`)
  block(-.260,py,.011,.198,.299,.008,smoke)
  // Small round pilot light carries no click target.
  use(base,disc(.014),smoke,.302,py-.184,.008);const pilot=new T.MeshBasicMaterial({color:0x9dc9a1});use(dyn,disc(.009),pilot,.302,py-.184,.015)
  let showPreRinse=null
  if(id<=2&&controls.getRinse&&controls.rinse){
   const keyX=-.126,keyY=h-.416,pre=mountPreRinse(dyn,id,keyX,keyY)
   block(keyX,keyY,.001,.379,.111,.033,smoke)
   let shown
   showPreRinse=()=>{const action=controls.getRinse(id);if(!action)return;shown=action.key;pre.paint(action)}
   showPreRinse()
   ctx.interact(pre.key,()=>{controls.rinse(id,shown);showPreRinse()},2.65)
  }
  // Recess the indicator into the machine's continuous service fascia.
  const statusY=h+.044
  block(0,h+.064,-.42,.754,.128,.845,satin)
  block(0,statusY,.007,.75,.136,.012,black)
  const showStatus=mountStatus(dyn,id,statusY)
  showStatus('idle')
  const placard=canvas(640,218)
  if(placard){
   const g=placard.g
   g.fillStyle='#15191d';g.fillRect(0,0,640,218)
   g.fillStyle=sneaker?'#3e8c78':dryer?'#277fa9':'#ca622d'
   g.beginPath();g.arc(92,109,79,0,TAU);g.fill()
   g.fillStyle='#fff9ec';g.textAlign='center';g.font='700 56px Arial'
   g.fillText(sneaker?'靴':dryer?'乾燥':'全自動',92,128,136)
   g.textAlign='left';g.font='700 62px sans-serif';g.fillText(specs[i][1],200,96,421)
   g.fillStyle='#c5cace';g.font='500 41px sans-serif';g.fillText('標準コース   /   '+specs[i][2],200,168,413)
   placard.texture.needsUpdate=true
   use(dyn,new T.PlaneGeometry(.322,.111),face(placard),-.195,statusY,.015)
  }
  // Coin return and stamped caution plate beside the moving assembly.
  const coinY=sneaker?1.002:1.185
  block(.225,coinY,.012,.137,.094,.022,smoke)
  block(.225,coinY,.025,.123,.079,.008,drumEdge)
  block(.225,coinY,.031,.081,.014,.005,black)
  block(.225,coinY-.012,.035,.088,.009,.011,bright)
  const caution=canvas(480,208)
  if(caution){
    const g=caution.g
    g.fillStyle='#202327';g.fillRect(0,0,480,208)
    g.fillStyle='#f9c54d';g.beginPath();g.moveTo(26,163);g.lineTo(97,33);g.lineTo(168,163);g.fill()
    g.fillStyle='#242624';g.font='bold 92px Arial';g.fillText('!',81,146)
    g.fillStyle='white';g.font='bold 57px sans-serif';g.fillText('運転中',194,92);g.font='44px sans-serif';g.fillText('ドアロック',194,155)
    caution.texture.needsUpdate=true
    use(dyn,new T.PlaneGeometry(.158,.068),face(caution),-.28,mid+r*.884,.006)
  }
  // Single moving assembly with connected rim, convex glass and grip; only the action panel handles taps.
  const hinge=new T.Group();hinge.name=`station-${id}-hinge`;hinge.position.set(-r-.004,mid,.032);dyn.add(hinge)
  const optics=[],mats=[];function addGeometry(geo,mat){const p=geo.index?geo.toNonIndexed():geo.clone();geo.dispose();paintLight(p,mat);optics.push(p);mats.push(mat)}
  const mount=(geo,mat)=>addGeometry(geo.translate(r+.004,0,0),mat)
  mount(profile([[-.031,-.012],[-.033,.009],[-.023,.024],[.013,.03],[.044,.027],[.059,.012],[.058,-.014],[.04,-.025],[-.024,-.025],[-.031,-.012]]),bezel)
  mount(ring(r+.045,.004,64).translate(0,0,.024),bright)
  mount(profile([[-.056,-.004],[-.048,.018],[-.041,.022],[-.031,.019],[-.022,.026],[-.018,.021],[-.021,-.012],[-.056,-.004]]),rubber)
  mount(ring(r-.049,.005,64).translate(0,0,.012),glEdge)
  const points=[]
  for(let j=0;j<=12;j++){const t=j/12;points.push([(r-.05)*t-r,.012+.044*(1-t*t)])}
  points.push([-.049,0],[-.054,-.012],[-.060,-.013])
  mount(profile(points),gl)
  addGeometry(new RoundedBoxGeometry(.041,.143,.058,2,.011).translate(2*r+.003,0,.033),rubber)
  if(id<=2)mount(new T.TorusGeometry(.053,.011,10,24,PI).rotateZ(PI/2).translate(r-.005,0,.059),handle)
  use(hinge,mergeGeometries(optics,true),mats,0,0,0,`station-${id}-door`);for(const geom of optics)geom.dispose()
  const cloth=new T.Group(),wads=[];cloth.name=`station-${id}-load`;cloth.position.set(0,mid,-.176);dyn.add(cloth);cloth.visible=false
  if(!sneaker){
   for(const [j,mat] of [linen,indigo,tea,linen].entries()){
    const aa=j*.91-2.89,x=.104*Math.sin(aa),y=-.100-.034*Math.cos(aa),z=.055+(j%2)*.030
    const wad=new T.Group();use(wad,makeFabric(mat,j),mat)
    const stitch=new T.TorusGeometry(.032,.0018,5,14,2.4);stitch.scale(1,.72,1);stitch.rotateZ(.12+j*.43);paintLight(stitch,j===1?linen:indigo)
    use(wad,stitch,j===1?linen:indigo,0,.012,.042);flatten(wad);cloth.add(wad)
    wad.position.set(x,y,z);wad.rotation.z=aa*.43;wads.push({m:wad,x,y,z,rest:aa})
   }
  }else{
   for(const side of [-1,1]){const foot=new T.Group();foot.position.set(side*.072,-.082,.052);foot.rotation.z=side*-.24;cloth.add(foot)
    use(foot,new T.SphereGeometry(1,12,8).scale(.074,.039,.054),shoe);use(foot,box(.143,.009,.091),linen,0,-.032,0)
    for(let q=-1;q<=1;q++)use(foot,box(.007,.010,.039),indigo,q*.019,.031,.005)
   }
   flatten(cloth)
  }
  const bath=(id<=2||id===5)?waterWindow(dyn,r*.806,mid,id):null
  const tint=id!==5?dryTint(dyn,r,mid,id):null
  // The cabinet's solid is inset so it cannot occlude the interactive surfaces.

  const front=-3.37,back=-4.18
  if(ctx.cuboid)ctx.cuboid((front+back)*.5,.04+h*.5,cz,front-back,h,.742);else ctx.block((front+back)*.5,cz,front-back,.742)
  let displayed
  function showAction(){
   const action=controls.getAction(id);if(!action)return
   displayed=action.key;panel.userData.actionKey=displayed;panel.userData.actionLabel=action.title
   graphics.draw(action)
  }
  showAction()
  ctx.interact(panel,()=>{controls.action(id,displayed);showAction()},2.65)
  cabinets.push({id,hinge,drum,cloth,showAction,showStatus,pilot,bath,tint,wads,r,showPreRinse,speed:0,ang:0,pinned:0,tumble:0,air:0,active:false})
 })
 flatten(fixed,true)
 return {update(frame,state){
  const dt=Math.max(0,Math.min(.20,frame.dt||0)),rows=state?.machines||[]
  for(const st of cabinets){const m=rows[st.id];if(!m)continue
   const phase=m.phase||'idle',open=phase==='open'||phase==='loaded'||phase==='unloaded';const target=open?-1.41:0
   st.hinge.rotation.y=T.MathUtils.damp(st.hinge.rotation.y,target,8.5,dt)
   const preRinse=st.id<=2&&phase==='idle'&&m.rinse
   const t=preRinse?m.rinse.elapsed||0:m.elapsed||0,d=preRinse?PRERINSE_SECONDS:m.duration||1,p=clamp01(t/d)
   const stage=preRinse?'prerinse':phase==='running'?phaseAt(st.id,p):null
   const entering=!!stage&&!st.active;st.entering=entering;st.active=!!stage
   const v=motion(st.id,stage,t,p)
   // A resumed machine starts in the current program phase, not in a fake wash opening.
   if(entering){st.ang=(t*v*.63)%TAU;st.speed=v}
   else st.speed=T.MathUtils.damp(st.speed,v,5.8,dt)
   st.ang+=st.speed*dt;st.drum.rotation.z=st.ang
   st.drum.userData.programPhase=stage;st.drum.userData.angularSpeed=st.speed
   applyFabric(st,['loaded','closed','running','done'].includes(phase),p,stage,dt)
   if(st.bath){
    let level=stage==='prerinse'?.70*ease(p,0,.27)*(1-ease(p,.69,.96)):0
    if(stage==='wash')level=ease(p,0,.065)*(st.id===5?.75:.86)
    if(stage==='rinse')level=.86+.08*Math.sin((p-.4)/.14*PI)
    if(stage==='spin')level=(st.id===5?.75:.86)*(1-ease(p,st.id===5?.76:.54,st.id===5?.89:.61))
    st.bath.draw(level,t,st.speed,stage)
   }
   if(st.tint){const wanted=stage==='dry'?.76:0;st.air=entering?wanted:T.MathUtils.damp(st.air,wanted,9,dt);st.tint.draw(st.air)}
   const status=preRinse?'prerinse':phase
   if(st.last!==status){st.pilot.color.setHex(preRinse?0x88c6bf:phase==='running'?0xefb565:phase==='done'?0x96d8ad:0x9ba99d);st.showStatus(status);st.last=status}
   st.showAction();st.showPreRinse?.()
  }
 }}
}
