// Single automatic walnut slab in the street facade. All motion uses host frame time.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {walnutVeneer} from './walnut.js'
import {finishTile} from './night.js'
import {batchRepeatedDetails} from './rigid-details.js'

export const ENTRY=Object.freeze({z:-.275,width:1.34,bottom:.067,top:2.46,track:1.12})
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
const smooth=v=>v*v*(3-2*v)
function tint(ctx,color,surface='paint',extra={},owner=ctx.root){
 const textured=['wood','fabric','stone','metal'].includes(surface)&&!extra.transparent
 const map=textured?finishTile(owner,surface==='fabric'?'cloth':surface):null
 const m=ctx.material?.({color,surface,...extra,...(map?{map,colorSpace:'linear',vertexColors:true}:{})})??new T.MeshBasicMaterial({color,map,vertexColors:textured,...(extra.transparent?{transparent:true,opacity:extra.opacity??.2,depthWrite:false}:{})})
 if(textured)m.userData.entryFinish=surface
 if(extra.transparent)m.forceSinglePass=true
 return m
}

const group=(p,n,x=0,y=0,z=0)=>{const g=new T.Group();g.name=n;g.position.set(x,y,z);p.add(g);return g}
function add(p,n,g,m,x,y,z){
 const kind=m.userData.entryFinish
 if(kind){
   const a=g.attributes.position,v=g.attributes.normal,c=new Float32Array(a.count*3),uv=new Float32Array(a.count*2)
   const vertical=kind==='wood'&&(g.parameters?.height??0)>Math.max(g.parameters?.width??0,g.parameters?.depth??0)
   for(let i=0;i<a.count;i++){
     const X=a.getX(i),Y=a.getY(i),Z=a.getZ(i),nx=v.getX(i),ny=v.getY(i),nz=v.getZ(i)
     let u=Math.abs(ny)>.62?X:Math.abs(nx)>.68?Z:X,t=Math.abs(ny)>.62?Z:Y
     if(vertical&&Math.abs(ny)<.62)[u,t]=[t,u]
     uv[2*i]=u*.61+.29;uv[2*i+1]=t*.61+.41
     const shade=.76+.16*Math.max(0,ny)+.105*Math.max(0,nz)+.035*Math.max(0,nx)
     c.set([shade,shade,shade],i*3)
   }
   g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 }
 const o=new T.Mesh(g,m);o.name=n;o.position.set(x,y,z);p.add(o);return o
}
const box=(p,n,m,x,y,z,w,h,d,r=0)=>add(p,n,r?new RoundedBoxGeometry(w,h,d,1,Math.min(r,w*.45,h*.45,d*.45)):new T.BoxGeometry(w,h,d),m,x,y,z)
const cyl=(p,n,m,x,y,z,r,h,nS=24)=>add(p,n,new T.CylinderGeometry(r,r,h,nS),m,x,y,z)
function rod(p,n,m,a,b,r){const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),o=add(p,n,new T.CylinderGeometry(r,r,d.length(),10),m,...A.lerp(B,.5).toArray());o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o}
function ring(p,n,m,x,y,z,r,t=.004){const o=add(p,n,new T.TorusGeometry(r,t,6,24),m,x,y,z);o.rotation.x=-Math.PI/2;return o}
function glow(ctx,p,name,x,y,z,w,h,rot=-Math.PI/2){
 const N=48,data=new Uint8Array(N*N*4)
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const u=(i+.5-N/2)/(N/2),v=(j+.5-N/2)/(N/2),a=clamp((Math.exp(-3.2*(u*u+v*v))-Math.exp(-3.2))/(1-Math.exp(-3.2)));data.set([255,204,132,Math.round(a*255)],(j*N+i)*4)}
 const map=new T.DataTexture(data,N,N);map.needsUpdate=true;map.minFilter=map.magFilter=T.LinearFilter;ctx.onDispose(()=>map.dispose())
 const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.25,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-1})
 const o=add(p,name,new T.PlaneGeometry(w,h),mat,x,y,z);o.rotation.x=rot;o.renderOrder=2
 ctx.lighting?.markShadow?.(o,{cast:false,receive:false,dynamic:true});return o
}
function modestChime(ctx){
 let ac=null,nodes=[],lastMuted=false
 const stop=()=>{for(const n of nodes){try{n.stop()}catch{}}nodes.length=0}
 ctx.onDispose(()=>{stop();ac?.close?.().catch(()=>{})})
 return {mute(v){lastMuted=v;if(v)stop()},play(){
   if(lastMuted)return
   const A=globalThis.AudioContext||globalThis.webkitAudioContext
   if(!A)return
   try{
     ac??=new A()
     if(ac.state==='suspended')ac.resume().catch(()=>{})
     stop()
     // Two quiet non-musical mechanical bell strikes, original partials.
     for(const [f,when] of [[740,0],[520,.24]])for(const ratio of [1,2.18,3.31]){
       const osc=ac.createOscillator(),gain=ac.createGain(),t=ac.currentTime+when
       osc.type='sine';osc.frequency.value=f*ratio;gain.gain.setValueAtTime(.0001,t)
       gain.gain.exponentialRampToValueAtTime(.018/(ratio*ratio),t+.017)
       gain.gain.exponentialRampToValueAtTime(.0001,t+.62)
       osc.connect(gain);gain.connect(ac.destination);osc.start(t);osc.stop(t+.65);nodes.push(osc)
       osc.onended=()=>{osc.disconnect();gain.disconnect();nodes=nodes.filter(n=>n!==osc)}
     }
   }catch{}
 }}
}

// Subdivision gates at actual leaf width: closed portion occupies only its
// own leaf footprint, open leaves stored behind permanent side glazing.
// All XZ gates clear upstairs; fixed side panels have real-height cuboids.
export function createEntrance(ctx,settings,change,carry){
 const root=group(ctx.root,'R5-genkan')
 const tone=(color,surface,extra={})=>tint(ctx,color,surface,extra,settings)
 const oak=tone(0xa48b6c,'wood',{roughness:.77}),dark=tone(0x242b2b,'metal',{roughness:.49}),bronze=tone(0x977c51,'metal',{roughness:.35}),ivory=tone(0xd5cbb8,'stone',{roughness:.8}),cloth=tone(0xc5beaf,'fabric',{roughness:.9})
 const lampMat=new T.MeshBasicMaterial({color:0xd1c5a1}),ledMat=new T.MeshBasicMaterial({color:0x586c61})
 const z=ENTRY.z,H=ENTRY.top-ENTRY.bottom,cy=ENTRY.bottom+H/2,w=ENTRY.width/2
 // Keep the host arrival strip clear. All seals, skin and track sit in
 // one recessed frame, with an open stone porch up to the facade.
 const portal=group(root,'entry-portal',0,0,z-.755)
 for(const s of [-1,1]){
   box(root,'entry-reveal',oak,s*.928,1.34,.473,.144,2.55,.974)
   ctx.cuboid(s*.928,1.34,.473,.144,2.55,.974)
 }
 box(root,'entry-porch-soffit',oak,0,2.547,.466,1.712,.12,.946)
 box(root,'entry-porch-stone',ivory,0,.074,.35,1.712,.029,1.09)
 // One reinforced walnut slab runs inside the facade, with a clear pull at full travel.
 for(const s of [-1,1]){
   box(portal,'entry-jamb',dark,s*.77,cy,.946,.20,H,.16,.006)
   ctx.cuboid(s*.77,cy,z+.191,.20,H,.16)
   // Rebated stops overlap the closed face without entering its travel.
   box(portal,'entry-stop',dark,s*.747,cy,.847,.238,H+.018,.058,.002)
   box(portal,'entry-weatherstrip',dark,s*.649,cy,.812,.04,H+.018,.012)
   box(portal,'entry-return',dark,s*.932,cy,.931,.13,H+.008,.133)
 }
 box(portal,'entry-head-seal',dark,0,2.516,.879,2.0,.215,.134)
 box(portal,'entry-bottom-seal',dark,0,.09,.825,1.41,.042,.032)
 box(root,'entry-lintel',oak,0,ENTRY.top+.053,z,1.86,.106,.18,.012)
 box(root,'entry-track',dark,-.54,ENTRY.top+.007,z,2.58,.054,.110,.008)
 box(root,'entry-stone-threshold',ivory,0,.073,z,1.38,.025,.24,.003)
 // Warm flush welcome panel and inset a ribbed stone mat.
 box(root,'entry-diffuse-ceiling-sensor-light',lampMat,0,2.475,.22,.38,.029,.23,.018)
 box(root,'entry-sensor-small-window',ledMat,0,2.458,.297,.047,.015,.042,.004)
 const lightPool=glow(ctx,root,'entry-warm-floor-pool',0,.090,.13,1.63,1.51)
 for(let j=0;j<16;j++)box(root,'entry-mat-rib',cloth,0,.084,-.405-j*.060,1.42,.009,.019,.003)

 const leaf=group(root,'entry-oak-security-door',0,0,z)
 // registerBuilding inspects ancestors after all panels and hardware are batched.
 leaf.userData.moving=true
 const veneer=walnutVeneer()
 const brass=new T.MeshStandardMaterial({color:0xbd9262,metalness:.44,roughness:.31,
    emissive:0x654326,emissiveIntensity:.46})
 const trim=tone(0x382a22,'metal',{roughness:.42})
 // 76 mm body, with 12 mm skins. The exterior face clears the seals by 1 mm.
 box(leaf,'entry-steel-core',trim,0,cy,0,2*w,H-.046,.076,.004)
 const faceHeight=H-.094
 for(const dz of [-1,1]){
   function panel(a,b,depth=.012){
     const o=box(leaf,'entry-walnut-veneer',veneer,(a+b)/2,cy,dz*(.038+depth/2),b-a,faceHeight,depth,.002)
     const {position:p,uv}=o.geometry.attributes
     for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)+(a+b)/2+.648)/1.296,p.getY(i)/faceHeight+.5)
   }
   for(let i=0;i<4;i++)panel(-.648+i*.2592,-.648+(i+1)*.2592-.002)
   box(leaf,'entry-bronze-inlay',brass,.391,cy,dz*.044,.004,faceHeight,.012)
   for(let i=0;i<6;i++)panel(.4+i*.016,.411+i*.016,.009)
   panel(.5,.648)
   for(const s of [-1,1]){
     box(leaf,'entry-leaf-vertical-stile',trim,s*.659,cy,dz*.043,.022,H-.046,.010,.002)
     box(leaf,'entry-leaf-end-rail',trim,0,cy+s*(faceHeight/2+.012),dz*.043,1.296,.024,.010,.002)
   }
   const handle=box(leaf,'entry-pull-'+(dz<0?'inside':'outside'),brass,.565,1.18,dz*.114,.039,1.19,.035,.011)
   for(const yy of [.715,1.645]){
     box(leaf,'entry-handle-bracket',trim,.565,yy,dz*.077,.034,.041,.054,.004)
     box(leaf,'entry-rosette',brass,.565,yy,dz*.054,.056,.066,.008,.004)
   }
   ctx.interact(handle,()=>{
     if(settings.entryLocked&&dz>0){ctx.say('玄关已锁，请点击右侧门锁解锁。');return}
     manual=2.7
     ctx.say('通过后自动缓闭。')
   },2.55)
 }
 // Door lock reader both faces, street-facing recessed bell outside canopy.
 for(const s of [-1,1]){
   const px=s>0?.76:.79,pz=s>0?.023:z-.022
   if(s<0)box(root,'entry-lock-post',dark,px,cy,z+.029,.15,H,.074)
   box(root,'entry-lock-backplate',dark,px,1.294,pz,.142,.224,.028,.009)
   const button=box(root,'entry-lock-reader-'+(s>0?'outside':'inside'),bronze,px,1.294,pz+s*.022,.106,.142,.020,.008)
   ctx.interact(button,()=>{
     change('entryLocked',!settings.entryLocked);manual=settings.entryLocked?0:2.5
     ctx.say(settings.entryLocked?'玄关已锁。室内感应出门仍有效；门外可解锁。':'玄关已解锁，自动开启。')
   },2.2)
 }
 const bell=modestChime(ctx)
 box(root,'entry-bell-back',dark,-.78,1.24,1.042,.132,.184,.022,.009)
 const doorbell=box(root,'entry-doorbell',bronze,-.78,1.24,1.065,.085,.102,.020,.009)
 const bellLed=new T.MeshBasicMaterial({color:0x9a9b87})
 box(root,'entry-doorbell-indicator',bellLed,-.78,1.171,1.071,.039,.012,.008,.003)
 let ringTime=0,manual=0,progress=1,active=new Set(),idle=0,light=.14
 ctx.interact(doorbell,()=>{ringTime=1.4;bell.play();ctx.say('按响了玄关门铃。');if(!settings.entryLocked)manual=1.8},2.7)
 const segments=[]
 for(let i=0;i<12;i++){
   const x=-w+(i+.5)*2*w/12
   segments.push({x,set:ctx.gate(x,z,2*w/12+.002,.10)})
 }
 function mask(q){const edge=w-ENTRY.track*smooth(q);return new Set(segments.filter(o=>o.x-w/12<edge-.001))}
 function sync(next){
   const added=[]
   for(const o of next)if(!active.has(o)){if(!o.set(true)){for(const a of added)a.set(false);return false}added.push(o)}
   for(const o of active)if(!next.has(o))o.set(false)
   active=next;return true
 }
 sync(mask(progress))
 const draw=()=>{leaf.position.x=-ENTRY.track*smooth(progress)}
 draw()

 // Shoe cupboard / seat to the left, behind the weather enclosure. Cabinet
 // sits against original left wall, leaving the central line unobstructed.
 const shoe=group(root,'entry-shoe-cabinet',-1.486,0,-1.432)
 box(shoe,'shoe-cabinet-back',oak,-.195,.745,0,.044,1.36,.488,.008)
 for(const s of [-1,1])box(shoe,'shoe-cabinet-side',oak,0,.745,s*.241,.412,1.36,.038,.008)
 for(const y of [.075,.38,.70,1.02,1.42])box(shoe,'shoe-cabinet-shelf',oak,0,y,0,.412,.035,.50,.007)
 ctx.cuboid(-1.486,.745,-1.432,.42,1.38,.50,{blocksSight:false})
 const sliders=[]
 for(const s of [-1,1]){
   const panel=group(shoe,'shoe-cabinet-sliding-'+s,.218+(s>0?.013:0),0,s*.122);panel.userData.moving=true
   box(panel,'shoe-sliding-door-leaf',oak,0,.744,0,.028,1.34,.232,.007)
   for(let i=0;i<4;i++)box(panel,'shoe-door-grain-seam',dark,.016,.744,-.086+i*.056,.004,1.29,.002)
   const handle=box(panel,'shoe-cabinet-pull-'+s,bronze,.028,.73,-s*.074,.025,.123,.042,.007)
   ctx.interact(handle,()=>{cabinetOpen=cabinetOpen===s?0:s;ctx.say(cabinetOpen?'打开鞋柜，可以看见鞋履。':'合上鞋柜。')},2.35)
   sliders.push([panel,s])
 }
 let cabinetOpen=0,cabinetShift=0
 function pair(parent,name,x,y,z,shade,slipper=false,rotate=0){
   const pairRoot=group(parent,name,x,y,z);pairRoot.rotation.y=rotate
   const upper=tone(shade,'fabric',{roughness:.88}),sole=tone(0x51483d,'paint')
   for(const s of [-1,1]){
     const g=group(pairRoot,'shoe-'+s,0,0,s*.085)
     box(g,'shoe-sole',sole,0,.015,0,.22,.022,.085,.013)
     box(g,'shoe-rounded-upper',upper,.025,slipper?.034:.052,0,.142,slipper?.035:.079,.082,.027)
     if(!slipper){box(g,'shoe-heel',upper,-.075,.041,0,.072,.064,.079,.012)
       for(let j=0;j<3;j++)box(g,'shoe-lace',cloth,.005+j*.025,.086,0,.004,.005,.056,.0015)}
     else box(g,'slipper-footbed',cloth,-.06,.029,0,.084,.009,.073,.012)
   }
   return pairRoot
 }
 for(const [i,y] of [.11,.415,.735,1.055].entries())pair(shoe,'cabinet-shoes-'+i,-.015,y,-.025,[0x4d4840,0xa28567,0x747972,0xc1a98d][i],i===3)
 const bench=group(root,'entry-shoe-bench',-1.486,0,-.914)
 box(bench,'shoe-bench-low-frame',oak,0,.235,0,.405,.272,.465,.021)
 box(bench,'shoe-bench-cushion',cloth,0,.387,0,.409,.099,.472,.038)
 const seat=bench.getObjectByName('shoe-bench-cushion')
 ctx.cuboid(-1.486,.245,-.914,.42,.41,.48,{blocksSight:false})
 ctx.interact(seat,()=>{ctx.rest([-1.38,1.18,-.914],[-.58,.96,-.914])},2.5)
 const standingSlippers=pair(root,'entry-house-slippers',-1.112,.077,-1.10,0x8a9b80,true)
 const streetShoes=pair(root,'entry-outdoor-shoes',-1.112,.077,-1.10,0x79624c,false)
 streetShoes.visible=false;streetShoes.userData.moving=true;standingSlippers.userData.moving=true
 const mat=box(root,'entry-shoe-tray',ivory,-1.114,.082,-1.10,.36,.014,.313,.006)
 let slippers=false
 ctx.interact(mat,()=>{slippers=!slippers;standingSlippers.visible=!slippers;streetShoes.visible=slippers;ctx.say(slippers?'已换室内拖鞋，街鞋放在鞋托。':'换回了外出的鞋。')},2.3)
 const native=mat.raycast
 mat.raycast=function(ray,hits){native.call(this,ray,hits);const obj=slippers?streetShoes:standingSlippers;const start=hits.length;obj.traverse(o=>{if(o.isMesh&&o.visible)o.raycast(ray,hits)});for(let i=start;i<hits.length;i++)hits[i].object=this}

 // Umbrella stand and a simple real take/replace action, no rain-system edits.
 const stand=group(root,'entry-umbrella-stand',1.39,.078,-.58)
 ctx.cuboid(1.39,.37,-.58,.267,.57,.267,{blocksSight:false})
 const rack=group(root,'entry-open-shoe-rack',-1.47,.08,.37)
 for(const s of [-1,1])box(rack,'rack-side',oak,0,.278,s*.402,.346,.555,.026,.008)
 for(const [i,y] of [.05,.215,.38,.543].entries()){
   box(rack,'rack-shelf',oak,0,y,0,.34,.022,.78,.006)
   if(i<3)for(const s of [-1,1])pair(rack,'rack-shoes-'+i+'-'+s,.01,y+.012,s*.19,[0x483e36,0xa0805d,0x8c9686,0x646776,0xe4dcca,0x69504a][i*2+(s+1)/2],i===2)
 }
 ctx.cuboid(-1.47,.36,.37,.346,.56,.83,{blocksSight:false})
 const base=cyl(stand,'umbrella-drip-tray',dark,0,.026,0,.135,.044)
 ring(stand,'umbrella-stand-top-ring',bronze,0,.56,0,.126,.008)
 for(let j=0;j<8;j++){const a=j*Math.PI/4;rod(stand,'umbrella-stand-rail',dark,[.116*Math.cos(a),.045,.116*Math.sin(a)],[.126*Math.cos(a),.56,.126*Math.sin(a)],.009)}
 function umbrella(parent,name,x,y,z,col){
   const g=group(parent,name,x,y,z)
   const silk=tone(col,'fabric',{roughness:.84})
   add(g,'umbrella-folded-canopy',new T.CylinderGeometry(.026,.009,.51,9),silk,0,.29,0)
   rod(g,'umbrella-steel-shaft',bronze,[0,.10,0],[0,.81,0],.004)
   for(let i=0;i<6;i++){const a=i*Math.PI/3;rod(g,'umbrella-folded-seam',dark,[.009*Math.cos(a),.06,.009*Math.sin(a)],[.027*Math.cos(a),.54,.027*Math.sin(a)],.002)}
   const points=[];for(let i=0;i<=12;i++){const a=i*Math.PI/12;points.push(new T.Vector3(.039*(1-Math.cos(a)),.806+.039*Math.sin(a),0))}
   add(g,'umbrella-bent-grip',new T.TubeGeometry(new T.CatmullRomCurve3(points),15,.009,6),dark,0,0,0)
   return g
 }
 const one=umbrella(stand,'entry-folded-umbrella',-.051,.04,0,0x46565e),two=umbrella(stand,'entry-cream-umbrella',.047,.04,.022,0xb4a58b)
 one.userData.moving=true;const hand=new T.Group();hand.name='entry-held-folded-umbrella';hand.position.set(.18,-.31,-.42);hand.rotation.z=-.62;umbrella(hand,'hand-umbrella',0,-.18,0,0x46565e);hand.scale.setScalar(.58)
 const umbrellaItem={id:'entry-umbrella',kind:'tool',title:'折伞',label:'收好的折伞',model:hand,use(){if(carry.isHeld(this))ctx.say('折伞已收好；拿回玄关伞架即可放回。')}}
 const umbrellaHook=one.getObjectByName('umbrella-bent-grip')
 // Let the curved grip, shaft and folded canopy share a single pick.
 const parasolBounds=new T.Box3(new T.Vector3(-.05,.04,-.05),new T.Vector3(.102,.871,.05))
 const localRay=new T.Ray(),inverse=new T.Matrix4(),contact=new T.Vector3()
 umbrellaHook.raycast=function(rc,hits){
   if(!one.visible)return
   localRay.copy(rc.ray).applyMatrix4(inverse.copy(one.matrixWorld).invert())
   if(!localRay.intersectBox(parasolBounds,contact))return
   contact.applyMatrix4(one.matrixWorld)
   const distance=contact.distanceTo(rc.ray.origin)
   if(distance>=rc.near&&distance<=rc.far)hits.push({object:this,point:contact.clone(),distance})
 }
 ctx.interact(umbrellaHook,()=>{if(carry.take(umbrellaItem)){one.visible=false;ctx.say('拿起了折伞。点击伞架可以归还。')}else ctx.say('请先放回手里的物品。')},2.3)
 ctx.interact(base,()=>{if(carry.release(umbrellaItem)){one.visible=true;ctx.say('将折伞放回接水架。')}else ctx.say('玄关接水伞架。')},2.3)
 ctx.onDispose(()=>hand.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}}))
 const repeated=new Set(['entry-walnut-veneer','entry-bronze-inlay','entry-rosette','entry-mat-rib','entry-pocket-black-jamb','entry-vestibule-end-jamb','entry-leaf-vertical-stile','entry-leaf-end-rail','entry-handle-bracket','entry-leaf-compression-seal','shoe-door-grain-seam','shoe-cabinet-shelf','shoe-lace','umbrella-folded-seam','umbrella-stand-rail'])
 batchRepeatedDetails(root,repeated);batchRepeatedDetails(hand,repeated)
 return {
   get openness(){return progress},get locked(){return settings.entryLocked},
   update(p,dt,muted=false){
     dt=clamp(Number.isFinite(dt)?dt:0,0,.15);manual=Math.max(0,manual-dt);ringTime=Math.max(0,ringTime-dt)
     bell.mute(muted);bellLed.color.setHex(ringTime?0xf2c66f:0x9a9b87)
     const ground=!p||p.y<2.80
     const near=!!p&&ground&&Math.abs(p.x)<1.12&&Math.abs(p.z-z)<1.7
     const insideSide=!!p&&p.z<z-.1,occupies=!!p&&ground&&Math.abs(p.x)<1.10&&Math.abs(p.z-z)<.26
     const desired=(near&&(insideSide||!settings.entryLocked)||occupies||manual>0)?1:0
     const q=progress,next=clamp(q+Math.sign(desired-q)*Math.min(Math.abs(desired-q),dt*.76))
     if(!ground){sync(new Set());progress=next}
     else if(sync(mask(next)))progress=next
     else {manual=Math.max(manual,.7);const safe=clamp(q+dt*.76);if(sync(mask(safe)))progress=safe}
     draw()
     const targetLight=!!p&&ground&&Math.abs(p.x)<1.75&&p.z<1.8&&p.z>-1.83?1:.12
     light+=Math.sign(targetLight-light)*Math.min(Math.abs(targetLight-light),dt*2.7)
     lampMat.color.setRGB(.29+.71*light,.23+.59*light,.16+.41*light);ledMat.color.setHex(settings.entryLocked?0xb66d47:0x83b39a);lightPool.material.opacity=.28*light
     const desiredCab=cabinetOpen===1?1:cabinetOpen===-1?-1:0
     cabinetShift+=Math.sign(desiredCab-cabinetShift)*Math.min(Math.abs(desiredCab-cabinetShift),dt*2.6)
     for(const [g,s] of sliders)g.position.z=s*.122+(Math.sign(cabinetShift)===s?-s*.225*Math.abs(cabinetShift):0)
     if(slippers&&p&&p.y<1&&p.z>1.14){slippers=false;standingSlippers.visible=true;streetShoes.visible=false}
   }
 }
}
