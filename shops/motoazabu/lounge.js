// R5 • Lounge with independent, physically selectable upholstered seats.
// Keep the room's published layout and original shared weather materials.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {bake,makeSurfaces} from './night.js'
import {createReadableBook} from './book.js'
import {batchRepeatedDetails} from './rigid-details.js'
const PI=Math.PI
const C={oak:0xb18458,walnut:0x644c36,fabric:0xe1d7c7,back:0xe8decf,welt:0xc2b49c,sage:0x87917c,moss:0x718477,cinnamon:0xb59a79}
function round(w,h,d,r=.08,n=2){return new RoundedBoxGeometry(w,h,d,n,Math.min(r,w*.46,h*.46,d*.46))}
function fabric(w,h,d,r,wrinkle=.004){
 const g=new T.BoxGeometry(w,h,d,12,7,9),p=g.attributes.position,half=[w/2,h/2,d/2],q=new T.Vector3(),m=new T.Vector3()
 const radius=Math.min(r,...half.map(x=>x*.89))
 for(let i=0;i<p.count;i++){
  q.fromBufferAttribute(p,i);const a=q.x/half[0],b=q.y/half[1],c=q.z/half[2]
  m.set(...[q.x,q.y,q.z].map((v,j)=>Math.sign(v)*Math.min(Math.abs(v),half[j]-radius)))
  const no=q.sub(m).normalize(),wavy=wrinkle*(.56*Math.sin(a*16+c*5+b*2)+.36*Math.sin(c*23+a*3)+.21*Math.cos(b*14+a*17))
  m.addScaledVector(no,radius+wavy)
  m.y+=b*(1-a*a)*(1-c*c)*h*.09
  m.z+=c*(1-a*a)*(1-b*b)*d*.04
  p.setXYZ(i,m.x,m.y,m.z)
 }
 g.computeVertexNormals();return g
}
function contour(x,y,z,w,d,r){
 const path=[]
 for(let i=0;i<4;i++){
  const a0=i*PI/2,cx=x+(i===0||i===3?1:-1)*(w/2-r),cz=z+(i<2?1:-1)*(d/2-r)
  for(let j=0;j<7;j++){const a=a0+j*PI/12;path.push(new T.Vector3(cx+r*Math.cos(a),y,cz+r*Math.sin(a)))}
 }
 return path
}
export function createLounge(ctx,settings,change,carry){
 const root=new T.Group();root.name='R5-lounge';ctx.root.add(root)
 const material=makeSurfaces(ctx.weather,settings,ctx.lighting)
 const rgb=new T.Color()
 let activeSeat=null
 function mesh(g,name,kind,c,x=0,y=0,z=0,rx=0,ry=0,rz=0,parent=root){
  if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);if(rz)g.rotateZ(rz);g.translate(x,y,z)
  const p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2),color=new Float32Array(p.count*3)
  rgb.set(c)
  for(let i=0;i<p.count;i++){
   const a=p.getX(i),b=p.getY(i),d=p.getZ(i),ny=Math.abs(n.getY(i)),nx=Math.abs(n.getX(i))
   uv[2*i]=(ny>.6?a:nx>.6?d:a)*(kind==='wood'?.57:2.4);uv[2*i+1]=(ny>.6?d:b)*(kind==='wood'?.57:2.4)
   rgb.toArray(color,i*3)
  }
  g.setAttribute('color',new T.BufferAttribute(color,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));bake(g,kind)
  const m=new T.Mesh(g,material(kind));m.name=name;parent.add(m);return m
 }
 const box=(n,k,c,x,y,z,w,h,d,r=0)=>mesh(r?round(w,h,d,r):new T.BoxGeometry(w,h,d),n,k,c,x,y,z)
 const cushion=(n,c,x,y,z,w,h,d,r=.08,rx=0,ry=0,rz=0,wr=.004)=>mesh(fabric(w,h,d,r,wr),n,'cloth',c,x,y,z,rx,ry,rz)
 const cylinder=(n,k,c,x,y,z,r,h)=>mesh(new T.CylinderGeometry(r,r,h,24),n,k,c,x,y,z)
 const rod=(n,k,c,a,b,r)=>{
  const A=new T.Vector3(...a),B=new T.Vector3(...b),D=B.clone().sub(A)
  return mesh(new T.CylinderGeometry(r,r,D.length(),10).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),D.normalize())),n,k,c,...A.lerp(B,.5).toArray())
 }
 function seam(x,y,z,w,d,r,c){
  const p=contour(x,y,z,w,d,r),curve=new T.CatmullRomCurve3(p,true)
  mesh(new T.TubeGeometry(curve,80,.0044,5,true),'upholstery-piped-seam','cloth',c)
  // Discrete small stitch geometry at a measured uniform pitch, batched.
  const bits=[]
  for(let j=0;j<80;j++){
   const a=curve.getPointAt(j/80),b=curve.getPointAt((j+.37)/80),delta=b.clone().sub(a)
   bits.push(new T.CylinderGeometry(.00095,.00095,delta.length(),4).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize())).translate((a.x+b.x)/2,(a.y+b.y)/2+.002,(a.z+b.z)/2).toNonIndexed())
  }
  const geo=mergeGeometries(bits,false);bits.forEach(g=>g.dispose());mesh(geo,'individual-stitched-thread','cloth',0xe1d3bd)
 }
 // Broad visible seat surface: one selectable cushion per physical place.
 // A small thickness extension is still bounded by that cushion; actual
 // host distance and line-of-sight are authoritative.
 function seatTarget(mesh,eye,look,id){
  const cast=mesh.raycast,inv=new T.Matrix4(),ray=new T.Ray(),out=new T.Vector3()
  mesh.geometry.computeBoundingBox();const bounds=mesh.geometry.boundingBox.clone().expandByVector(new T.Vector3(.025,.045,.035))
  mesh.raycast=function(raycaster,hits){
   cast.call(this,raycaster,hits);ray.copy(raycaster.ray).applyMatrix4(inv.copy(this.matrixWorld).invert())
   if(!ray.intersectBox(bounds,out))return
   const p=out.clone().applyMatrix4(this.matrixWorld),distance=p.distanceTo(raycaster.ray.origin)
   if(distance>=raycaster.near&&distance<=raycaster.far)hits.push({distance,point:p,object:this})
  }
  ctx.interact(mesh,()=>{
    if(ctx.resting&&activeSeat!==id){ctx.say('先起身，再换另一个座位。');return}
    if(ctx.resting){ctx.rest(eye,look);activeSeat=null;return}
    if(ctx.rest(eye,look)){activeSeat=id;ctx.say('坐好了。可以环顾，拿画册或端咖啡。按 Q 起身。')}
  },2.65)
 }
 // Exact original sofa platform, orientation and chair placement.
 const SX=3.88,SZ=.216,Y=.082
 ctx.cuboid(SX,Y+.22,SZ,3.48,.44,.856,{blocksSight:false})
 box('sofa-walnut-platform','wood',C.walnut,SX,Y+.143,SZ,3.50,.093,.846,.024)
 for(const x of [2.34,5.42])for(const z of [SZ-.29,SZ+.29])rod('sofa-tapered-leg','wood',C.oak,[x,Y+.005,z],[x+(x<SX?.028:-.028),Y+.14,z],.028)
 box('sofa-lower-upholstered-base','cloth',0xc9bca9,SX,Y+.218,SZ,3.39,.13,.834,.048)
 for(let i=0;i<3;i++){
  const x=SX+(i-1)*1.16
  const c=cushion('lounge-sofa-seat-'+(i+1),C.fabric,x,Y+.319,SZ,1.078,.197,.815,.076,0,0,0,.0042)
  seam(x,Y+.419,SZ,1.048,.781,.056,C.welt)
  cushion('sofa-independent-back-'+(i+1),C.back,x,Y+.643,SZ+.298,1.078,.516,.224,.078,.105,0,0,.0044)
  seatTarget(c,[x,Y+1.15,SZ-.036],[x+.48,Y+1.18,-1.64],'sofa-'+i)
 }
 // Upholstered outer armrests, structural wood edges, three independent
 // soft cushions, contrast fabric and draped woven throw on the open end.
 for(const s of [-1,1]){
  const x=SX+s*1.717
  box('sofa-arm-walnut-side','wood',C.oak,x,Y+.326,SZ,.072,.342,.79,.028)
  cushion('sofa-rounded-arm',0xd7cbb7,x,Y+.498,SZ,.148,.218,.82,.061,0,0,0,.003)
 }
 cushion('sofa-olive-pillow',C.moss,5.055,Y+.652,SZ+.032,.42,.38,.188,.065,-.13,.10,-.09,.009)
 cushion('sofa-flax-pillow',0xd3b88e,2.595,Y+.667,SZ+.026,.44,.39,.19,.064,-.18,-.12,.09,.009)
 cushion('sofa-tactile-cream-pillow',0xf0e7d5,4.585,Y+.631,SZ+.046,.41,.34,.15,.068,-.16,.13,.08,.007)
 // Drape the throw over the seat and past the front of the timber base.
 // The fabric follows a rolled edge outside the cushion before hanging down.
 const pos=[],indices=[],NX=32,NY=32
 for(let j=0;j<=NY;j++)for(let i=0;i<=NX;i++){
  const u=i/NX,v=j/NY,along=Math.min(1,v/.40)
  const arc=Math.min(1,Math.max(0,(v-.40)/.23))*PI/2
  const fall=Math.max(0,(v-.63)/.37)
  const fold=.006*Math.sin(u*24+v*3)+.003*Math.sin(u*51-v*4)
  const r=.094+fold
  pos.push(2.362+.412*u+.009*Math.sin(v*6+u),
    Y+.361+r*Math.cos(arc)-.254*fall+.012*(1-along),
    SZ-.147-.227*along-r*Math.sin(arc)-.013*Math.sin(fall*PI))
  if(i<NX&&j<NY){const a=j*(NX+1)+i;indices.push(a,a+1,a+NX+1,a+1,a+NX+2,a+NX+1)}
 }
 const blanket=new T.BufferGeometry();blanket.setAttribute('position',new T.Float32BufferAttribute(pos,3));blanket.setIndex(indices);blanket.computeVertexNormals();mesh(blanket,'sofa-woven-throw','cloth',0xa4a18a)
 for(let i=0;i<23;i++){const a=new T.Vector3().fromArray(pos,(NY*(NX+1)+Math.round(i*NX/22))*3),b=a.clone().add(new T.Vector3(.003*Math.sin(i*3),-.035-.009*Math.cos(i*4),.004));rod('blanket-fringe','cloth',0xc3bba4,a.toArray(),b.toArray(),.0018)}
 // Original sage armchair facing the courtyard and coffee table.
 const X=2.07,Z=-2.531
 ctx.cuboid(X,.42,Z,.92,.68,.93,{blocksSight:false})
 box('armchair-oak-underframe','wood',C.oak,X,.262,Z,.89,.115,.86,.03)
 for(const a of [-1,1])for(const b of [-1,1])rod('armchair-dowel-leg','wood',C.oak,[X+a*.38,.075,Z+b*.33],[X+a*.34,.244,Z+b*.30],.025)
 const seat=cushion('lounge-armchair-seat',C.sage,X+.02,.417,Z,.84,.225,.82,.086,0,0,0,.005)
 seam(X+.02,.531,Z,.817,.79,.071,0x737e6f)
 cushion('armchair-soft-back',0x84917b,X-.326,.648,Z,.205,.611,.88,.088,0,0,.147,.005)
 for(const s of [-1,1]){
  box('armchair-oak-arm','wood',C.oak,X+.065,.61,Z+s*.422,.72,.055,.073,.023)
  rod('armchair-arm-post','wood',C.oak,[X+.32,.27,Z+s*.422],[X+.36,.60,Z+s*.422],.022)
 }
 seatTarget(seat,[X,1.235,Z],[4.64,1.31,-.6],'armchair')

 // Actual table-prop placement, one shared cup system (also R6/R7).
 carry.createDrinkSpot({id:'living',x:4.10,y:.446,z:-.565,radius:.10,label:'客厅茶几'})
 carry.createDrinkSpot({id:'courtyard',x:10.37,y:.583,z:.72,radius:.095,label:'庭院木凳'})
 // Three different original compact editions, all physically fit the existing
 // round table. Their single carry state is shared with kitchen and tea.
 const books=[
  createReadableBook(ctx,carry,{id:'living-house',title:'小住 · 屋与光',subtitle:'住宅笔记',home:[4.29,.446,-.84],yaw:.13,color:0x6a7c68,size:[.157,.194],pages:[
   {heading:'借景',figure:'中庭 · 01',art:'house',lines:['用一扇薄窗','让庭院成为客厅','四季的风景','每天重新摆放']},
   {heading:'落雨',figure:'屋檐 · 02',art:'city',lines:['让檐口轻一点','让雨声慢下来','木地板上','留一束暖光']},
   {heading:'归家',figure:'玄关 · 03',art:'house',lines:['鞋放进木柜','伞留在玄关','打开一盏灯','便到了家']}] }),
  createReadableBook(ctx,carry,{id:'living-journey',title:'电车去海边',subtitle:'小小旅行手记',home:[4.43,.446,-.613],yaw:-.20,color:0x8f725a,size:[.144,.185],pages:[
   {heading:'七里滨',figure:'海边 · 01',art:'city',lines:['早班电车很轻','车窗映着海','在站台等一阵风','就这样出发']},
   {heading:'雨中京都',figure:'小巷 · 02',art:'house',lines:['木格窗外','有一把湿伞','巷子里很安静','咖啡冒着热气']},
   {heading:'回程',figure:'街灯 · 03',art:'city',lines:['末班电车','穿过安静的街区','灯在路面','像一条河']}] }),
  createReadableBook(ctx,carry,{id:'living-photo',title:'二十七张夜色',subtitle:'街角摄影集',home:[4.025,.446,-.805],yaw:-.08,color:0x4e6265,size:[.138,.183],pages:[
   {heading:'灯在窗里',figure:'雨夜 · 01',art:'city',lines:['隔着玻璃','一盏灯亮着','有人刚回到家','有人仍在路上']},
   {heading:'竹与苔',figure:'庭院 · 02',art:'garden',lines:['苔石旁一滴雨','枝叶轻轻摇晃','黑色泥土','有新鲜的气息']},
   {heading:'最后一张',figure:'归路 · 03',art:'abstract',lines:['在清晨之前','将所有夜色收好','留下一页空白','等明天再写']}] })
 ]
 // Two genuine visible curtain pull cords; maintain original curtain
 // animation and home@1 boolean preference (true means opened).
 for(const [i,x] of [2.015,7.15].entries()){
  rod('living-curtain-cord-'+i,'metal',0xb18d61,[x,2.76,.588],[x,1.19,.588],.0045)
  const handle=cylinder('living-curtain-pull-'+i,'wood',0xa87947,x,1.18,.588,.037,.154)
  ctx.interact(handle,()=>{change('curtains',!settings.curtains);ctx.say(settings.curtains?'慢慢拉开纱帘。':'合上客厅纱帘。')},2.55)
 }
 // Actual entrance wall toggle replaces old invisible life.js switch.
 box('living-wall-switch-back','wood',0x6b5744,1.36,1.36,.808,.143,.174,.038,.009)
 const wallSwitch=box('living-room-light-switch','metal',0xc2a278,1.36,1.36,.774,.090,.114,.042,.008)
 ctx.interact(wallSwitch,()=>{change('living',!settings.living);ctx.say(settings.living?'开启客餐厅灯。':'关上客餐厅灯。')},2.4)
 // Separate floor lamp and small reading lamp on side table. Their local
 // diffuse glow does not add renderer lights or global exposure.
 const lamps=[]
 function lamp(x,y,z,key,name,scale){
  const g=new T.Group();g.name=name;g.position.set(x,y,z);root.add(g)
  const M=(color,surface)=>ctx.material?.({color,surface})??new T.MeshBasicMaterial({color})
  const dark=M(0x393d3a,'metal'),brass=M(0xa98b57,'metal'),shade=new T.MeshBasicMaterial({color:0xf5d7a2})
  function m(n,g0,mat,x0,y0,z0){const o=new T.Mesh(g0,mat);o.name=n;o.position.set(x0,y0,z0);g.add(o);return o}
  m('lamp-base',new T.CylinderGeometry(.161*scale,.183*scale,.035*scale,28),dark,0,.019*scale,0)
  m('lamp-stem',new T.CylinderGeometry(.012*scale,.014*scale,1.36*scale,18),brass,0,.69*scale,0)
  const points=[[.214,1.36],[.232,1.39],[.166,1.615],[.154,1.627]].map(([r,y1])=>new T.Vector2(r*scale,y1*scale))
  m(name+'-shade',new T.LatheGeometry(points,32),shade,0,0,0)
  m('lamp-frosted-disk',new T.CylinderGeometry(.166*scale,.166*scale,.008,24),shade,0,1.395*scale,0)
  for(let j=0;j<12;j++){const a=j*PI/6;m('lamp-shade-fine-rib',new T.CylinderGeometry(.0015*scale,.0015*scale,.22*scale,6),brass,.188*scale*Math.cos(a),1.49*scale,.188*scale*Math.sin(a))}
  const button=m(name+'-switch',new RoundedBoxGeometry(.048*scale,.064*scale,.026*scale,1,.008*scale),brass,0,.88*scale,.023*scale)
  const G=new T.Mesh(new T.PlaneGeometry(1.40*scale,1.40*scale),new T.MeshBasicMaterial({color:0xffdba4,transparent:true,opacity:.09,depthWrite:false,blending:T.AdditiveBlending}))
  // Soft (not square) local light pool generated programmatically.
  const N=32,data=new Uint8Array(N*N*4)
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=Math.pow(Math.max(0,1-((i+.5-N/2)/(N/2))**2-((j+.5-N/2)/(N/2))**2),2);data.set([255,198,112,Math.round(a*255)],(j*N+i)*4)}
  const map=new T.DataTexture(data,N,N);map.needsUpdate=true;map.minFilter=T.LinearFilter;G.material.map=map;ctx.onDispose(()=>map.dispose())
  G.name=name+'-local-warm-pool';G.rotation.x=-PI/2;G.position.set(x,y+.008,z);root.add(G)
  ctx.lighting?.markShadow?.(G,{cast:false,receive:false,dynamic:true})
  const toggle=()=>{change(key,!settings[key]);ctx.say(name+(settings[key]?'已打开。':'已关闭。'))}
  ctx.interact(button,toggle,2.4)
  ctx.interact(g.getObjectByName(name+'-shade'),toggle,2.4)
  lamps.push(()=>{shade.color.setHex(settings[key]?0xffd79c:0x8d8170);G.visible=!!settings[key];G.material.opacity=settings[key]?.36:0})
 }
 lamp(1.734,.08,.278,'loungeLamp','客厅落地灯',1)
 lamp(6.625,.565,.126,'readingLamp','边桌阅读灯',.42)
 batchRepeatedDetails(root,new Set(['blanket-fringe','lamp-shade-fine-rib','sofa-tapered-leg','armchair-dowel-leg','upholstery-piped-seam','individual-stitched-thread','sofa-arm-walnut-side','armchair-arm-post']))
 return {update(p,dt,resting,view){
   if(!resting)activeSeat=null
   for(const b of books)b.update(p,dt,resting,view)
   for(const f of lamps)f()
 }}
}
