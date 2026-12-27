// 石白洗衣所 • Public frontage, fixed envelope and paired automatic glass.
// All positions use shop-local metres; +Z looks out into the street.
// Static parts share a handful of draw calls. Illumination is encoded in vertex colors,
// including the puddle-facing entrance apron. No scene lights or DOM UI.
import * as T from 'three'
import {mark} from './identity.js'
import {glazing,oakMaterial,ashFloor,spots} from './finishes.js'

function mineralMap() {
  const n=128,data=new Uint8Array(n*n*4)
  let seed=107
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const field=Array.from({length:64},random)
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const px=i/16,py=j/16,x=px|0,y=py|0
    let u=px-x,v=py-y;u=u*u*(3-2*u);v=v*v*(3-2*v)
    const k=(a,b)=>field[(a&7)+((b&7)<<3)]
    const cloud=(k(x,y)*(1-u)+k(x+1,y)*u)*(1-v)+(k(x,y+1)*(1-u)+k(x+1,y+1)*u)*v
    const r=random(),base=244+cloud*8+r*4-(r<.02?13:0)
    const p=4*(j*n+i);data[p]=base;data[p+1]=base;data[p+2]=base;data[p+3]=255
  }
  const tex=new T.DataTexture(data,n,n,T.RGBAFormat)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true
  tex.minFilter=T.LinearMipmapLinearFilter;tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true
  return tex
}
// Unit normal + axes of an oriented rectangle, all consistently CCW from outside.
const faces=[
  [[1,0,0],[0,0,-1],[0,1,0]], [[-1,0,0],[0,0,1],[0,1,0]],
  [[0,1,0],[1,0,0],[0,0,-1]], [[0,-1,0],[1,0,0],[0,0,1]],
  [[0,0,1],[1,0,0],[0,1,0]], [[0,0,-1],[-1,0,0],[0,1,0]]
]
function batch(parent,mat,title) {
  const P=[],N=[],C=[],U=[],I=[]
  const col=new T.Color()
  function box(x,y,z,sx,sy,sz,tint,shading,frontOnly=false) {
    const center=[x,y,z],dims=[sx,sy,sz]
    col.set(tint)
    faces.forEach(([norm,ex,ey],fi)=>{
      if(frontOnly&&fi!==4)return
      const span=a=>a.reduce((s,v,i)=>s+Math.abs(v)*dims[i],0)
      const w=span(ex),h=span(ey),d=span(norm),kface=[.82,.74,1.04,.64,1,.88][fi]
      // Retain the fine floor light field on its visible top only. The
      // underside and edge of the 26 mm screed have no visible light pools.
      const pitch=sy<.04&&fi===2?.145:sy<.04?Infinity:.265
      const A=shading?Math.max(1,Math.ceil(w/pitch)):1
      const B=shading?Math.max(1,Math.ceil(h/pitch)):1
      const base=P.length/3
      for(let b=0;b<=B;b++)for(let a=0;a<=A;a++){
        const p=center.map((v,i)=>v+norm[i]*d*.5+ex[i]*(a/A-.5)*w+ey[i]*(b/B-.5)*h)
        const light=shading?shading(...p,fi):1
        P.push(...p);N.push(...norm)
        if(Array.isArray(light))C.push(col.r*kface*light[0],col.g*kface*light[1],col.b*kface*light[2])
        else C.push(col.r*kface*light,col.g*kface*light,col.b*kface*light)
        if(mat.map?.userData.planks)U.push(p[2]/2.2,p[0]/1.72)
        else if(mat.map&&mat.map.userData.oak){
          const upright=sy>sx
          U.push(upright?p[1]:p[0],(upright?p[0]+p[2]:p[2]+p[1])*2.4)
        }else U.push((p[0]-p[2])*.56,(Math.abs(norm[1])?p[2]:p[1])*.56)
      }
      for(let b=0;b<B;b++)for(let a=0;a<A;a++){
        const l=base+b*(A+1)+a;I.push(l,l+1,l+A+2,l,l+A+2,l+A+1)
      }
    })
  }
  // Bake curved sheet-metal and the tilted awning into the existing trim.
  function profile(geometry,x,y,z,tint,rx=0,rz=0){
    geometry.rotateX(rx).rotateZ(rz)
    const offset=P.length/3,{position:p,normal:n}=geometry.attributes
    col.set(tint)
    for(let i=0;i<p.count;i++){
      const light=.75+.19*n.getY(i)+.13*n.getZ(i)+.07*n.getX(i)
      P.push(x+p.getX(i),y+p.getY(i),z+p.getZ(i))
      N.push(n.getX(i),n.getY(i),n.getZ(i))
      C.push(col.r*light,col.g*light,col.b*light)
      U.push(0,0)
    }
    for(const i of geometry.index.array)I.push(offset+i)
    geometry.dispose()
  }
  function finish(){
    if(!I.length)return
    const g=new T.BufferGeometry()
    for(const [key,arr,size] of [['position',P,3],['normal',N,3],['uv',U,2],['color',C,3]])
      g.setAttribute(key,new T.Float32BufferAttribute(arr,size))
    g.setIndex(I);g.computeBoundingSphere()
    const mesh=new T.Mesh(g,mat);mesh.name=title;parent.add(mesh)
  }
  return {box,profile,finish}
}

export function buildShell(ctx) {
  const shell=new T.Group();shell.name='石白｜建築';ctx.root.add(shell)
  const mineral=new T.MeshBasicMaterial({map:mineralMap(),vertexColors:true})
  const solids=new T.MeshBasicMaterial({vertexColors:true})
  const veneer=oakMaterial(),boards=ashFloor()
  ctx.lighting?.finish?.(mineral,'stone',spots)
  ctx.lighting?.finish?.(veneer,'wood',spots)
  ctx.lighting?.finish?.(boards,'wood',spots,true)
  const gl=ctx.lighting?.finish?.(new T.MeshBasicMaterial({
    color:0x82a8b5,transparent:true,depthWrite:false,opacity:.044
  }),'glass')??glazing()
  const oak=batch(shell,veneer,'Oak • hatch and fins')
  const soft=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.26,depthWrite:false})
  const s=batch(shell,solids,'Metalwork, timber and lighting'),c=batch(shell,mineral,'Cast concrete • screed'),g=batch(shell,gl,'Shop windows')
  const pane=(b,x,y,z,w,h,d,t='#b8c7c8')=>b.box(x,y,z,w,h,d,t)
  const b=s.box,con=c.box
  const pipe=(x,y,z,r,h,color,rx=0,rz=0)=>s.profile(new T.CylinderGeometry(r,r,h,16),x,y,z,color,rx,rz)
  const aluminum='#a8b2af',ink='#253838',frame='#7e8a88',cloud='#d9dbd6'
  const solid=(x,y,z,w,h,d,blocksSight=true)=>{
    if(ctx.cuboid)ctx.cuboid(x,y,z,w,h,d,{blocksSight})
    else ctx.block(x,z,w,d)
  }
  const glow=(x,z,a,b,wx,dz)=>Math.exp(-(((x-a)/wx)**2+((z-b)/dz)**2))
  const breakAt=(v,lo,hi)=>{
    const a=T.MathUtils.clamp((v-lo)/(hi-lo),0,1);return a*a*(3-2*a)
  }
  const warmTint=(gray,k)=>[gray+k*.62,gray+k*.30,gray+k*.07]
  const accent=(x,z)=>.58*glow(x,z,3.25,-1.67,1.20,2.22)+.42*glow(x,z,3.56,.49,.90,1.09)
  const windowSpill=(x,z)=>
    .26*glow(x,z,.11,.90,2.35,1.32)*breakAt(z,.57,.91)*(1-breakAt(z,1.03,1.92))+
    .28*glow(x,z,3.50,1.15,.93,1.14)*(1-breakAt(z,1.02,1.90))
  const floorShade=(x,y,z)=>{
    const exterior=breakAt(z,.86,1.27)
    const left=.31*glow(x,z,-2.51,-2.16,1.0,3.56)
    const center=.19*glow(x,z,.23,-2.13,1.8,2.4)
    // Under-table/base and perimeter contacts anchor furniture without projected shadow meshes.
    const table=.25*glow(x,z,0,-2.44,.78,1.18)
    const contact=.34*glow(x,z,-3.52,-2.7,.43,3.5)+.27*glow(x,z,3.12,-1.9,.45,2.85)
      +.22*glow(x,z,-.53,-5.12,2.42,.50)+.24*glow(x,z,-3,.66,1.23,.27)
    let seat=0
    for(const row of [-2.985,-1.887])seat+=.23*glow(Math.abs(x),z,.82,row,.26,.32)
    const edges=.11*Math.exp(-Math.max(0,4.35-Math.abs(x))*4.4)+.13*Math.exp(-Math.max(0,z+5.5)*5.3)
    const inner=Math.max(.07,.47+left+center-table-edges-contact-seat)*(1-exterior)
    const k=inner+(.22-edges*.2)*exterior+windowSpill(x,z)
    const amber=accent(x,z)*.54+.54*glow(x,z,3.57,1.34,.79,.65)
    const cool=exterior*.075+.12*glow(x,z,0,.81,1.32,1.17)
    return [k+amber*.68-cool*.31,k+amber*.23+cool*.40,k+cool-amber*.05]
  }
  const wallShade=(x,y,z,face)=>{
    const cool=.13*glow(x,z,-3.94,-2.28,1.82,2.6)+.082*glow(x,z,0,-2.4,2.4,3.0)
    const fall=.12*breakAt(1.57-y,.1,1.57)+.12*breakAt(y,2.63,3.14)
    const outside=face===0&&x>4.385||face===1&&x<-4.385||face===5&&z<-5.53
    if(outside) return [.48+(1-fall)*.11,.54+(1-fall)*.11,.65+(1-fall)*.11]
    const beam=glow(x,y,-2.27,1.54,.90,1.54)+glow(x,y,1.64,1.60,.98,1.47)
    const pool=.57*beam+.27*glow(x,y,-.28,1.86,1.35,1.1)
    const rear=.15*glow(y,z,.73,-5.44,.22,.23)
    const bank=glow(x,y,-4.3,1.58,.51,1.11)*(.34+.13*Math.cos(z*3.9))
    const k=Math.max(.07,.36+cool+pool+bank-fall-rear)
    const amber=.52*accent(x,z)+.72*glow(x,z,3.62,1,.88,.28)
    return [k+amber*.7,k+.028+amber*.29,k+.052+amber*.053]
  }
  const ceilingShade=(x,y,z)=>warmTint(.435+.142*glow(x,z,-1.98,-2.44,2.01,3.18),.27*accent(x,z))
  const fasciaShade=(x,y,z,face)=>face===4?[
    .70+.17*glow(x,z,-2.19,1.01,1.94,.40),
    .76+.16*glow(x,z,-2.19,1.01,1.94,.40),
    .83+.14*glow(x,z,-2.19,1.01,1.94,.40)
  ]:.68
  const hatchShade=(x,y,z)=>{
    const fall=glow(x,y,3.64,.94,.74,.59)
    return warmTint(.31+.16*fall,.99*fall)
  }
  // One continuous screed at the sliding threshold, no second slab or lighting seam.
  const floor=batch(shell,boards,'Ash floor')
  floor.box(0,.013,-2.31,8.80,.026,6.48,'#e2dacd',floorShade)
  floor.finish()
  con(0,.013,1.46,8.8,.026,1.06,'#c3c7c1',floorShade)
  b(0,.027,.93,8.8,.002,.028,'#858785')
  b(0,.031,.38,1.62,.009,.89,'#353b3d')
  con(0,1.465,-5.49,8.80,2.93,.12,cloud,wallShade)
  con(-4.34,1.465,-2.225,.12,2.93,6.41,'#c8c8be',wallShade)
  solid(0,1.54,-5.49,8.80,3.08,.12);solid(-4.34,1.55,-2.22,.12,3.10,6.40)
  // A glazed east return lets the exterior coffee hatch read as a corner counter.
  con(4.34,.56,-2.205,.12,1.12,6.45,'#c5c1b8',wallShade)
  con(4.34,1.955,-4.08,.12,1.67,2.70,cloud,wallShade)
  // Meet the slab soffit at 2.93 and the window head at 2.79.
  con(4.34,2.86,-2.205,.12,.14,6.45,'#b8b9af',wallShade)
  pane(g,4.34,1.965,-.86,.012,1.67,3.78)
  for(const z of [-2.73,-.92,.95])b(4.34,1.98,z,.070,1.78,.044,frame)
  for(const y of [1.145,2.77])b(4.34,y,-.86,.078,.040,3.80,aluminum)
  solid(4.34,1.55,-2.20,.12,3.1,6.45)
  for(const x of [-3.23,-1.06,1.10,3.26])b(x,1.53,-5.426,.009,3.00,.004,'#c3c2b9')
  for(const y of [.23,1.48,2.70])for(let i=0;i<8;i++) {
    const x=-3.78+i*1.07
    b(x,y,-5.422,.026,.021,.002,'#bec0b5')
  }
  for(const z of [-4.03,-2.47,-.88])for(const side of [-1,1]) {
    b(side*4.273,.56,z,.004,1.08,.01,'#b3b1a8')
  }
  // Ground-floor glazing above low concrete sills; panels split at real joints.
  function frontGlass(l,r) {
    const x=(l+r)/2,w=r-l,h=2.42
    con(x,.172,1.00,w,.344,.10,'#c5c1b5',wallShade)
    pane(g,x,1.555,.995,w-.036,h,.012)
    for(const xe of [l+.018,r-.018])b(xe,1.56,1.002,.036,h+.07,.060,frame)
    for(const y of [.358,2.752])b(x,y,1.004,w,.035,.070,aluminum)
    solid(x,1.39,.995,w,2.78,.095)
  }
  frontGlass(-4.35,-2.49);frontGlass(-2.49,-.958);frontGlass(.958,2.96)
  // Deep porcelain plinths, jointed sill and a slot drain before the mat.
  for(const [cx,count] of [[-2.654,17],[1.959,10]]){
    for(let i=0;i<count;i++){
      const x=cx+(i-(count-1)/2)*.199
      b(x,.185,1.055,.194,.262,.012,i%3?'#6e9992':'#73978e',null,true)
    }
    b(cx,.332,1.083,count*.199,.037,.105,'#c1c5b9')
  }
  for(let i=-6;i<=6;i++)b(i*.66,.027,1.53,.005,.003,.88,'#747d7e')
  b(0,.029,1.899,2.25,.006,.114,'#384549')
  for(let i=-24;i<=24;i++)b(i*.045,.033,1.90,.027,.006,.112,'#828b89')
  // Original hatch, corner counter visible from the street. Collision is the
  // knee wall only: a visitor can look/interact through the genuinely open slot.
  const hx=3.65,hw=1.38
  con(hx,.464,.985,hw,.928,.11,'#c5c3b9',hatchShade)
  oak.box(hx,.954,1.101,hw+.022,.054,.35,'#e6b786',hatchShade)
  for(const x of [3.035,4.265])oak.box(x,.493,1.109,.067,.88,.295,'#c28a55',hatchShade)
  solid(hx,.475,.985,hw,.95,.11)
  b(hx,2.215,1,hw,.035,.08,aluminum);pane(g,hx,2.482,1,hw,.50,.012)
  for(const x of [2.979,4.326])b(x,1.85,1.00,.039,1.81,.082,frame)
  // The hidden lamp is behind its apron, so the window itself is not emissive.
  b(hx,2.206,.920,hw-.07,.061,.086,'#6d7066')
  b(hx,2.172,.918,hw-.18,.006,.043,'#f6d39c')
  b(hx,2.159,.888,hw-.23,.017,.021,'#a09178')

  // The outdoor service aperture gets its own skim of sheet metal rather than
  // a second shop entrance. All new trim is comfortably above head height.
  // The folded drip edge masks the counter lamp when seen from the street.
  b(hx,2.355,1.342,hw+.046,.046,.668,'#65716e')
  b(hx,2.336,1.681,hw+.052,.076,.022,'#596461')
  b(hx,2.305,1.66,hw+.032,.014,.043,'#88918b')
  b(hx,2.328,1.353,hw-.144,.014,.568,'#777c72')
  b(hx,2.317,1.417,hw-.238,.007,.035,'#f4d49f')
  for(const x of [2.971,4.329])b(x,2.373,1.344,.021,.028,.666,'#89938b')
  for(const x of [3.017,4.283])b(x,2.39,1.085,.033,.093,.18,'#697671')
  // Back-lit soffit edge and purposeful rubbed-metal header, not a billboard.
  // Project the slab beyond both wall faces and stop it behind the fascia.
  // The former flush faces overlapped over a 15 cm strip on each return.
  con(0,3.04,-2.305,8.92,.22,6.51,'#c0beb3',ceilingShade)
  for(const z of [-3.77,-.59])con(0,2.885,z,8.55,.13,.23,'#bcb9ad',ceilingShade)
  b(0,2.775,1.015,8.80,.060,.086,'#696f6a')
  con(0,3.19,.986,8.96,.82,.155,'#eeefe7',fasciaShade)
  // Facade sign: ink on an ivory matte ground. Real characters, not raster photos.
  function faceLabel(name,w,h,x,y,z,draw,options={}) {
    let surface=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(options.res||1536,Math.round((options.res||1536)*h/w)):
      (typeof document!=='undefined'?document.createElement('canvas'):null)
    if(!surface)return null
    surface.width=options.res||1536;surface.height=Math.round(surface.width*h/w)
    const pen=surface.getContext('2d');if(!pen)return
    pen.scale(surface.width/w,surface.height/h);draw(pen,w,h)
    const tex=new T.CanvasTexture(surface);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
    const label=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.06,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
    label.name=name;label.position.set(x,y,z);label.rotation.y=options.yaw??0;shell.add(label);return label
  }
  const write=(k,str,x,y,size,weight='500',font='sans-serif')=>{
    k.font=weight+' '+size+'px '+font;k.fillText(str,x,y)
  }
  faceLabel('石白洗衣所 / ISHISHIRO LAUNDRY',3.58,.65,-2.19,3.19,1.066,(k,w,h)=>{
    k.fillStyle=ink;k.strokeStyle=ink;k.lineWidth=.030;k.lineCap='round'
    mark(k,.037,.105,.56,ink)
    write(k,'石白洗衣所',.705,.387,.327,'650','"Noto Sans CJK JP","Yu Gothic",sans-serif')
    write(k,'I S H I S H I R O   L A U N D R Y',.723,.548,.082,'620')
  })
  faceLabel('Front fascia • services',2.12,.54,3.09,3.165,1.066,(k,w,h)=>{
    k.fillStyle='#475951';write(k,'SELF SERVICE',.04,.224,.115,'700')
    write(k,'WASH  /  DRY  /  COFFEE',.04,.393,.090,'500')
    k.fillRect(.04,.439,.48,.011)
  },{res:720})
  // Two striped rain hoods leave the automatic-door motor and coffee sign
  // exposed. Each folded stay bolts into a mullion above walking height.
  b(0,3.609,1.027,9.01,.047,.22,'#53645f')
  b(0,2.812,1.076,8.965,.021,.027,'#86938b')
  for(const [x,width,count] of [[-2.665,3.47,9],[1.929,1.956,5]]){
    const stripe=width/count
    b(x,2.762,1.067,width+.06,.081,.11,'#344f4f')
    for(let i=0;i<count;i++){
      const cx=x+(i-(count-1)/2)*stripe
      const cloth=i%2?'#ece6d2':'#27635e'
      s.profile(new T.BoxGeometry(stripe-.001,.029,.951),cx,2.614,1.521,cloth,.296)
      b(cx,2.407,1.976,stripe-.001,.157,.028,i%2?'#cfcab6':'#285752')
      b(cx,2.348,1.993,stripe-.001,.007,.004,i%2?'#eee6d3':'#638478')
    }
    for(const edge of [x-width*.5+.032,x+width*.5-.032]){
      b(edge,2.404,1.067,.047,.244,.095,frame)
      s.profile(new T.BoxGeometry(.024,.027,.912),edge,2.399,1.524,frame,-.154)
      pipe(edge,2.462,1.94,.028,.053,aluminum,0,Math.PI/2)
    }
  }
  faceLabel('Washroom • enamel window transfer',1.01,.86,-3.425,1.64,1.006,k=>{
    const print='#fff5e1'
    k.strokeStyle=print;k.lineWidth=.015;k.beginPath();k.arc(.505,.43,.404,0,Math.PI*2);k.stroke()
    mark(k,.308,.214,.395,print)
    k.fillStyle=print;k.textAlign='center'
    write(k,'LAUNDRY',.505,.601,.095,'700')
    write(k,'石 白 洗 衣 所',.505,.694,.051,'600')
  },{res:520})
  // A folding pavement board beside the left jamb, clear of the moving leaves.
  const standX=-1.303,standZ=1.51
  const stand=new T.Group();stand.position.set(standX,0,standZ);stand.name='ishishiro-trial-sign';shell.add(stand)
  const enamel=new T.MeshBasicMaterial({color:0x213738})
  const timber=new T.MeshBasicMaterial({color:0xb68a5f})
  for(const side of [-1,1]){
    const frame=new T.Group();stand.add(frame)
    frame.position.set(0,.562,side*.113);frame.rotation.x=-side*.203
    const part=(x,y,w,h,d,material)=>{
      const m=new T.Mesh(new T.BoxGeometry(w,h,d),material)
      m.position.set(x,y,0);frame.add(m)
    }
    for(const dx of [-.286,.286])part(dx,.004,.035,1.08,.04,timber)
    part(0,.028,.547,.872,.035,enamel)
    part(0,-.421,.547,.028,.036,timber)
    if(side>0){
      const print=faceLabel('石白洗衣所 · 体验店',.524,.852,0,.028,.019,(k)=>{
        const paper='#ffefd0'
        mark(k,.19,.054,.144,paper)
        k.fillStyle=paper;k.textAlign='center'
        write(k,'石白洗衣所',.262,.265,.066,'650')
        k.fillRect(.061,.314,.402,.002)
        write(k,'体验店',.262,.485,.128,'700')
        k.fillStyle='#a8cec1'
        write(k,'洗衣   /   咖啡',.262,.633,.048,'500')
        write(k,'OPEN   →',.262,.775,.053,'700')
      },{res:640})
      if(print)frame.add(print)
    }
  }
  solid(standX,.54,standZ,.60,1.08,.46)
  // Quiet recessed upper envelope: clerestory, tiny eaves and asymmetrically
  // spaced timber fins. This is a sealed facade volume, not a playable floor.
  con(-.12,3.795,-2.59,8.50,1.28,5.72,'#959e9d',fasciaShade)
  b(-.08,4.45,-2.59,8.57,.075,5.80,'#939b98')
  b(-.08,4.497,-2.59,8.62,.026,5.84,'#616d70')
  b(-.55,3.96,.288,6.8,.637,.052,'#536066')
  for(let i=0;i<7;i++) {
    const x=-3.79+i*1.037
    b(x,3.955,.32,.99,.535,.022,i%3===0?'#859392':'#6e8185')
    b(x,4.207,.334,.985,.019,.013,'#a9b5af')
    b(x,3.96,.337,.016,.53,.017,'#858f8e')
  }
  b(2.73,4.006,.488,2.91,.015,.265,'#9a8974')
  b(2.73,3.633,.505,2.91,.022,.24,'#927e65')
  for(let i=0;i<22;i++)oak.box(1.35+i*.133,3.998,.66,.052,.756,.138,i%3===0?'#7d6049':i%3===1?'#987354':'#957457')

  // The wash and dryer extractors share a raised duct chase above the bank.
  // A spun rain hood is supported on three posts over each screened throat.
  con(-.08,4.521,-2.59,8.43,.038,5.68,'#8d9693')
  for(let i=-6;i<=6;i++)b(-.08+i*.633,4.542,-2.59,.013,.006,5.65,'#747f80')
  for(const x of [-4.329,4.169])b(x,4.593,-2.59,.108,.174,5.803,frame)
  for(const z of [-5.435,.255])b(-.08,4.593,z,8.50,.174,.114,frame)
  for(const [z,h] of [[-3.94,.87],[-2.36,.96],[-.844,.67]]){
    b(-3.17,4.594,z,1.56,.108,.818,'#505e60')
    b(-3.17,4.748,z,1.44,.207,.733,'#b2bbb6')
    const x=-2.906,y=4.54+h
    pipe(x,4.85,z,.313,.084,'#5a6465')
    pipe(x,(4.85+y)/2,z,.237,y-4.85,'#a8b4b4')
    for(const cy of [4.932,y-.12,y])pipe(x,cy,z,.254,.031,'#ced2ca')
    pipe(x,y+.075,z,.221,.129,'#39494a')
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3
      pipe(x+.237*Math.cos(a),y+.082,z+.237*Math.sin(a),.014,.181,aluminum)
    }
    s.profile(new T.CylinderGeometry(.213,.357,.104,24),x,y+.19,z,'#a4afaf')
    pipe(x,y+.132,z,.355,.027,'#727f7e')
  }
  b(-3.719,4.779,-2.382,.306,.234,3.995,'#879394')
  for(let i=0;i<6;i++)b(-3.719,4.777,-4.208+i*.718,.324,.261,.036,'#bec5c3')
  // Glazed service roof lights with folded flashings and non-slip pavers.
  for(const x of [.09,2.115]){
    b(x,4.585,-2.53,1.56,.093,2.87,'#606e6f')
    b(x,4.696,-2.53,1.434,.181,2.748,'#b9c0b8')
    b(x,4.796,-2.53,1.494,.071,2.8,'#4d5f64')
    for(let i=-1;i<=1;i++){
      const z=-2.53+i*.913
      b(x,4.838,z,1.406,.022,.862,i?'#88a5ab':'#95b2b5')
      b(x+.686,4.85,z,.023,.013,.842,'#c2d5d2')
    }
  }
  for(let i=0;i<9;i++)b(-1.504,4.564,-4.765+i*.539,.692,.045,.515,'#bbbdb2')
  // Return elevations. The high louvers sit clear of the dryer outlet and
  // the low block glazing is backed in privacy glass above the folding bench.
  for(const x of [-4.08,3.917]){
    pipe(x,2.28,-5.682,.055,4.528,frame)
    pipe(x,4.51,-5.54,.055,.375,frame,Math.PI/2)
    for(const y of [.179,1.53,2.82,4.16]){
      pipe(x,y,-5.682,.067,.046,aluminum)
      b(x,y,-5.569,.099,.032,.226,frame)
    }
  }
  for(const x of [-2.86,-.12,2.62]){
    b(x,3.808,-5.475,2.571,.781,.064,'#3d4e51')
    for(let i=0;i<9;i++)s.profile(new T.BoxGeometry(2.52,.026,.109),x,3.49+.078*i,-5.534,aluminum,-.425)
    b(x,4.213,-5.551,2.611,.052,.224,'#768584')
    b(x,3.807,-5.606,.038,.776,.028,frame)
  }
  b(0,.165,-5.588,8.816,.28,.079,'#899794')
  b(.343,1.987,-5.588,4.327,1.069,.089,'#536263')
  for(let i=0;i<17;i++)for(let j=0;j<4;j++){
    const x=.343+(i-8)*.249,y=1.987+(j-1.5)*.249
    b(x,y,-5.641,.234,.234,.035,(i+j*3)%5?'#a2bdba':'#94afae')
    b(x,y+.096,-5.662,.214,.009,.009,'#d8e2d8')
  }
  b(.343,1.421,-5.654,4.422,.069,.221,aluminum)
  b(.343,2.565,-5.735,4.497,.071,.408,'#6e7d7e')
  for(const x of [-4.373,4.136]){
    for(let i=0;i<12;i++)b(x,3.791,-5.201+i*.475,.026,1.258,.024,'#727e7e')
  }
  for(let i=0;i<4;i++){
    const z=-4.541+i*1.217
    b(-4.414,1.613,z,.052,1.246,1.135,'#748480')
    for(let j=0;j<4;j++)b(-4.449,1.613,z+(j-1.5)*.264,.031,1.121,.24,j%3?'#859ea0':'#94a9a7')
    b(-4.492,2.259,z,.216,.049,1.18,'#657575')
  }
  // Washable glazed tile upstand below both signs. The two shallow rails
  // support the task light, keeping its diffuser out of the monitor's view.
  b(.518,.68,-5.412,7.2,1.286,.03,'#84a29c')
  for(let i=0;i<24;i++)for(let j=0;j<9;j++){
    const shade=['#709691','#688d89','#789d95','#769893','#719691'][(i*7+j*3+i*j)%5]
    b(-2.932+i*.30,.119+j*.141,-5.396,.296,.137,.009,shade,null,true)
  }
  b(.518,1.323,-5.396,7.21,.021,.062,'#c8d8cb')
  for(const x of [-2.553,1.363])b(x,1.938,-5.393,.027,1.178,.038,'#87958e')
  oak.box(-.588,2.506,-5.241,4.363,.071,.373,'#dcb584')
  b(-.588,2.457,-5.098,4.04,.029,.048,'#fbefd0')
  for(const x of [-2.553,1.363])s.profile(new T.BoxGeometry(.024,.392,.028),x,2.344,-5.248,frame,.781)
  // Flush service header with bilingual category names above the actual bays.
  const zones=[
    [-4.205,'WASH & DRY','洗濯乾燥機','洗剤・柔軟剤 自動投入','01–02','#ce642e'],
    [-2.625,'D R Y','乾燥機','衣類専用   温風乾燥','03–04','#216a84'],
    [-1.045,'SHOES','靴専用','スニーカー 洗い・乾燥','05–06','#346758']
  ]
  b(-3.776,2.453,-2.625,.985,.754,4.768,'#e6dfd2')
  b(-3.292,2.078,-2.625,.075,.033,4.774,'#6a6c67')
  for(const z of [-4.993,-3.415,-1.835,-.251]){
    b(-3.266,2.456,z,.033,.751,.019,'#6d7571')
    b(-3.288,2.864,z,.053,.113,.027,frame)
  }
  b(-3.28,2.833,-2.625,.103,.044,4.804,'#7d8983')
  b(-3.341,2.061,-2.625,.043,.014,4.693,'#d8eff1')
  for(const [z,title,jp,note,nums,accent] of zones){
    faceLabel('zone-'+title,1.578,.717,-3.276,2.455,z,k=>{
      const paper=k.createLinearGradient(0,0,0,.717)
      paper.addColorStop(0,'#c9c5b9');paper.addColorStop(.35,'#fffaf0');paper.addColorStop(1,'#e4e1d7')
      k.fillStyle=paper;k.fillRect(0,0,1.578,.717)
      k.fillStyle='#151818';k.font='800 .227px Arial,sans-serif';k.fillText(title,.082,.296,1.414)
      k.fillStyle=accent;k.fillRect(.09,.375,.134,.135)
      k.strokeStyle='white';k.lineWidth=.009;k.strokeRect(.113,.394,.087,.096)
      k.beginPath();k.arc(.156,.452,.028,0,Math.PI*2);k.stroke()
      k.fillStyle='#202124';write(k,jp,.257,.501,.122,'800')
      k.fillStyle='#403b36';write(k,note,.092,.638,.068,'600')
      k.fillStyle=accent;write(k,nums,1.134,.491,.088,'700','Arial')
    },{yaw:Math.PI/2,res:1152})
  }
  // The folding instructions sit to the left of the electronic monitor.
  faceLabel('Folding guide',1.04,.68,-1.78,1.8,-5.416,(k)=>{
    k.fillStyle='#f4f0e7';k.fillRect(0,0,1.04,.68)
    k.fillStyle='#24282a';write(k,'たたみ台',.065,.152,.101,'750')
    write(k,'FOLD',.69,.147,.093,'700')
    k.fillRect(.062,.193,.914,.006)
    for(let i=0;i<3;i++){
      const x=.119+i*.318
      k.strokeStyle='#294346';k.lineWidth=.009;k.strokeRect(x,.304,.158,.143)
      if(i===0){k.beginPath();k.arc(x+.079,.379,.05,0,2*Math.PI);k.stroke()}
      if(i===1)k.strokeRect(x+.05,.304,.058,.143)
      if(i===2){k.beginPath();k.arc(x+.079,.304,.043,Math.PI,0);k.stroke();mark(k,x+.037,.337,.091,'#294346')}
      write(k,['取出','折衣','提袋'][i],x+.013,.574,.066,'650')
      if(i<2)write(k,'→',x+.202,.401,.084)
    }
  },{res:800})
  // Paired moving leaves in two planes, without any decorative extra doors.
  b(0,2.689,.979,1.94,.13,.107,'#abb1aa')
  b(0,.029,.96,1.94,.004,.058,'#949c98')
  const doors=[-1,1].map(side=>{
    const leaf=new T.Group();leaf.name=side<0?'Door L':'Door R';shell.add(leaf)
    leaf.userData.moving=true
    const a=batch(leaf,solids,'Slender brushed-metal sash'),v=batch(leaf,gl,'Clear sliding leaf'),stripe=batch(leaf,soft,'Safety marks')
    pane(v,0,1.329,0,.939,2.56,.011)
    for(const x of [-.473,.473])a.box(x,1.323,0,.020,2.581,.045,'#a0a8a2')
    a.box(0,.066,0,.946,.064,.05,'#a5afa9');a.box(0,2.598,0,.948,.039,.05,'#adb6ad')
    for(let i=0;i<4;i++)stripe.box(-.352+i*.224,1.19,.012,.068,.021,.003,'#e0e4d8')
    a.finish();v.finish();stripe.finish()
    leaf.position.set(side*.478,0,.913);return leaf
  })
  // Suspended tracks, split lenses with collars, and two warmer cafe task spots.
  const lampBody=new T.MeshBasicMaterial({color:0x3d4243})
  const coolLens=new T.MeshBasicMaterial({color:0xf1fbff}),warmLens=new T.MeshBasicMaterial({color:0xffdfa5})
  for(const x of [-2.31,1.76]){
    b(x,2.766,-2.21,.043,.043,5.92,'#737872')
    for(const z of [.12,-1.35,-3.01,-4.62]) {
      b(x,2.70,z,.039,.109,.042,'#606764')
      const lamp=new T.Group()
      lamp.position.set(x,2.62,z);lamp.rotation.z=x>0?.27:-.42
      const housing=new T.Mesh(new T.CylinderGeometry(.055,.063,.155,16),lampBody)
      const lens=new T.Mesh(new T.CylinderGeometry(.053,.053,.009,16),x>0?warmLens:coolLens)
      lens.position.y=-.078;lamp.add(housing,lens);shell.add(lamp)
    }
  }
  const trim=new T.MeshBasicMaterial({color:0x989991})
  for(const x of [-1.33,1.08])for(const z of [.28,-1.60,-3.05,-4.78]){
    for(const [rad,h,mat] of [[.091,2.921,trim],[.074,2.913,coolLens]]){
      const m=new T.Mesh(new T.CylinderGeometry(rad,rad,.013,24),mat)
      m.position.set(x,h,z);shell.add(m)
    }
  }
  // Bronze accents are confined to the counter side. The wash area remains neutral.
  for(const z of [-.3,-2.0,-3.4]){
    b(3.47,2.887,z,.022,.13,.022,'#5d615b')
    b(3.47,2.805,z,.152,.053,.142,'#767066')
    b(3.47,2.773,z,.127,.010,.117,'#f7dcad')
  }
  // Ceiling service tray and air grille. Flush to beam, away from user reach.
  b(-3.77,2.85,-2.28,.106,.068,6.19,'#92948a')
  b(.12,2.913,-3.05,1.07,.023,.59,'#777c75')
  b(.12,2.894,-3.05,.97,.024,.51,'#c4c5b9')
  for(let i=0;i<9;i++)b(.12,2.879,-3.25+i*.048,.86,.009,.014,'#92988e')
  // Secondary original cup disc outside the hatch, perpendicular to frontage.
  // Keep it small: the feature should always be the row of portholes indoors.
  const badge=new T.Mesh(new T.CylinderGeometry(.193,.193,.046,36),new T.MeshBasicMaterial({color:'#915033'}))
  badge.name='Coffee hatch blade';badge.rotation.z=Math.PI/2;badge.position.set(4.204,2.586,1.402);shell.add(badge)
  b(4.204,2.588,1.16,.037,.039,.394,'#73786e')
  const makeDiscWord=(side)=>{
    const support=new T.Group();support.position.set(4.204+side*.024,2.586,1.402);support.rotation.y=side*Math.PI/2;shell.add(support)
    const c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(448,448):null
    if(!c)return
    const k=c.getContext('2d');if(!k)return
    k.translate(224,224);k.strokeStyle='#f1e1bb';k.fillStyle='#f1e1bb'
    k.lineWidth=5;k.beginPath();k.arc(0,0,189,0,2*Math.PI);k.stroke()
    k.lineWidth=11;k.lineCap='round';k.beginPath();k.moveTo(-69,-13);k.lineTo(-59,63);k.quadraticCurveTo(-49,83,-26,83);
    k.lineTo(27,83);k.quadraticCurveTo(48,83,54,62);k.lineTo(67,-13);k.closePath();k.stroke()
    k.beginPath();k.moveTo(65,2);k.quadraticCurveTo(116,-6,101,38);k.quadraticCurveTo(93,53,62,54);k.stroke()
    k.beginPath();k.moveTo(-36,-43);k.quadraticCurveTo(-56,-65,-32,-86);k.moveTo(16,-43);k.quadraticCurveTo(-5,-65,21,-86);k.stroke()
    write(k,'COFFEE',-109,150,44,'660')
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
    support.add(new T.Mesh(new T.PlaneGeometry(.385,.385),new T.MeshBasicMaterial({map,transparent:true,alphaTest:.05,depthWrite:false})))
  }
  makeDiscWord(-1);makeDiscWord(1)
  // Small exterior enamel label helps tell the takeout hatch from a second door.
  faceLabel('Coffee hatch • pickup lettering',1.0,.22,3.65,.74,1.042,k=>{
    k.fillStyle='#544435';write(k,'COFFEE  /  TAKE OUT',.064,.145,.09,'700')
  },{res:620})
  faceLabel('Takeout hood • bilingual mark',.71,.075,3.65,2.337,1.694,k=>{
    k.fillStyle='#f5e8cf'
    write(k,'TAKE OUT',.065,.054,.043,'680')
    write(k,'お持ち帰り',.332,.053,.039,'620','"Noto Sans CJK JP","Yu Gothic",sans-serif')
  },{res:740})
  s.finish();c.finish();g.finish();oak.finish()
  let open=0,linger=0
  return {update({player,dt}={}){
    const d=Math.min(.2,Math.max(0,Number(dt)||0))
    const near=player&&Math.abs(player.x)<1.64&&Math.abs(player.z-.98)<2.06&&(player.y??0)<2.7
    linger=near ? .80 :Math.max(0,linger-d)
    const target=linger>0?1:0
    open=target?Math.min(1,open+d*2.85):Math.max(0,open-d*.90)
    const eased=open*open*(3-2*open)
    doors[0].position.x=-.478-.951*eased;doors[1].position.x=.478+.951*eased
  }}
}
