// 石白洗衣所 · 开放的洗衣客厅与小咖啡窗。尺寸单位为米。
// 所有部件本地建模，无贴图下载。一张椅子（包括靠背）只注册一个交互。
import * as T from 'three'
import {mark,bagPrint} from './identity.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {oakMaterial,glazing,spots} from './finishes.js'
import {PRERINSE_SECONDS,awaitingPickup} from './wash.js'

const saturate=x=>Math.max(0,Math.min(1,x))
const PI=Math.PI, V=(x,y,z)=>new T.Vector3(x,y,z)
const C={chalk:0xf1eee5,white:0xfcfaf1,oak:0xc89a70,oakHi:0xe0b68b,edge:0xa57c58,
  ash:0xa7a7a0,al:0xbec2c1,silver:0xd5d8d5,ink:0x283c40,seal:0x385759,
  teal:0x548a86,blue:0x5c7888,milk:0xe8e1d0,black:0x282c2c}

function bake(parts,g,x,y,z,color,rx=0,ry=0,rz=0){
  const flat=g.index?g.toNonIndexed():g
  flat.deleteAttribute('uv')
  flat.applyMatrix4(new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),V(1,1,1)))
  const n=flat.attributes.normal,p=flat.attributes.position,a=new Float32Array(p.count*3),col=new T.Color(color)
  const tint=flat.attributes.tint
  flat.deleteAttribute('tint')
  for(let i=0;i<p.count;i++){
    if(tint)col.fromBufferAttribute(tint,i)
    const light=.66+.30*n.getY(i)+.135*n.getZ(i)-.153*n.getX(i)
    const warm=saturate((p.getX(i)-2.7)*1.85)
    const shade=.79+.21*saturate(p.getY(i)*2.1)
    a[i*3]=col.r*light*shade*(1+warm*.21)
    a[i*3+1]=col.g*light*shade*(1-warm*.04)
    a[i*3+2]=col.b*light*shade*(1-warm*.22)
  }
  flat.setAttribute('color',new T.BufferAttribute(a,3))
  parts.push(flat)
  if(flat!==g)g.dispose()
}
const box=(p,x,y,z,w,h,d,c,rx=0,ry=0,rz=0)=>bake(p,new T.BoxGeometry(w,h,d),x,y,z,c,rx,ry,rz)
const cylinder=(p,x,y,z,rt,rb,h,c,s=16,rx=0,rz=0)=>bake(p,new T.CylinderGeometry(rt,rb,h,s),x,y,z,c,rx,0,rz)
function oval(p,x,y,z,rx,ry,rz,c,cut=14){
  const g=new T.SphereGeometry(1,cut,8);g.scale(rx,ry,rz);bake(p,g,x,y,z,c)
}
function rod(p,pt1,pt2,rr,c,n=8){
  const from=V(...pt1),to=V(...pt2),line=to.clone().sub(from)
  const g=new T.CylinderGeometry(rr,rr,line.length(),n)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),line.normalize()))
  const a=from.add(to).multiplyScalar(.5);bake(p,g,a.x,a.y,a.z,c)
}
function tube(p,path,r,c,steps=14){
  bake(p,new T.TubeGeometry(new T.CatmullRomCurve3(path.map(v=>V(...v))),steps,r,7,false),0,0,0,c)
}
function ring(p,x,y,z,rad,thick,c,rx=PI/2,segments=28){
  bake(p,new T.TorusGeometry(rad,thick,8,segments),x,y,z,c,rx)
}
function roundedBoard(p,x,y,z,w,d,h,r,c){
  const sx=w/2,sz=d/2,s=new T.Shape()
  s.moveTo(-sx+r,-sz);s.lineTo(sx-r,-sz);s.quadraticCurveTo(sx,-sz,sx,-sz+r)
  s.lineTo(sx,sz-r);s.quadraticCurveTo(sx,sz,sx-r,sz)
  s.lineTo(-sx+r,sz);s.quadraticCurveTo(-sx,sz,-sx,sz-r)
  s.lineTo(-sx,-sz+r);s.quadraticCurveTo(-sx,-sz,-sx+r,-sz)
  const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:4});g.rotateX(-PI/2)
  bake(p,g,x,y-h/2,z,c)
}
// The shelf, both serving points and the foreground use the same profiles.
function turned(p,x,y,z,profile,color,segments=28){
  bake(p,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),segments),x,y,z,color)
}
function cup(p,x,y,z,level=3){
  // Folded foot, double wall with a rolled lip, and a slipped kraft sleeve.
  turned(p,x,y,z,[[0,0],[.041,0],[.042,.004],[.042,.009],[.056,.142],
    [.055,.145],[.053,.143],[.039,.011],[0,.011]],0x38665f)
  ring(p,x,y+.143,z,.055,.0036,0xfff2d9,PI/2,40)
  turned(p,x,y,z,[[.044,.029],[.047,.029],[.054,.099],[.050,.099]],0xd2a373)
  ring(p,x,y+.032,z,.047,.0014,0x986742)
  ring(p,x,y+.098,z,.053,.0014,0xefce99)
  const h=.046+.029*level,r=.039+(h-.011)*.106
  cylinder(p,x,y+h,z,r,r,.002,0x47231a,40)
  ring(p,x,y+h+.001,z,r-.001,.0016,0xbf753f,PI/2,40)
  for(let i=0;i<3;i++){
    const arc=new T.TorusGeometry(.025+i*.009,.0012,5,24,1.85-i*.37)
    arc.rotateZ(.38+i*.3);bake(p,arc,x,y+h+.001,z,0xe1ad74,PI/2)
  }
}
function bread(p,x,y,z,s=1,cut=false,closeUp=false){
  // A proofed cross-section with a flat sole. The split follows the skin
  // through its colour, height and normal, so it catches the same side light.
  const start=cut?PI*.86:0,arc=cut?PI*1.64:2*PI,phase=x*5+z*7
  const crust=new T.TorusGeometry(1,1,closeUp?46:22,closeUp?150:76,arc),pos=crust.attributes.position
  const colors=new Float32Array(pos.count*3),brown=new T.Color(0x733312),gold=new T.Color(0xf8ad56),crumb=new T.Color(0xffdb91)
  function skin(a,b){
    const u=Math.cos(b),v=Math.sin(b),ridge=Math.sin(a*5+phase)*.0023+.0016*Math.sin(9*a-3*b)
    const slit=b-1.05-.18*Math.sin(3*a+phase)-.09*Math.cos(11*a)-.048*Math.sin(28*a)
    const split=Math.exp(-slit*slit*38)*Math.max(0,Math.sin(4*a+phase)+.18)
    const r=.073+.003*Math.sin(a*3)+(.043+ridge-.003*split)*u
    const h=.031+Math.max(-.031,(.039+ridge)*v-.005*split)
    return {r,h,split}
  }
  for(let i=0;i<pos.count;i++){
    const a=start+arc*crust.attributes.uv.getX(i),b=2*PI*crust.attributes.uv.getY(i)
    const {r,h,split}=skin(a,b)
    pos.setXYZ(i,r*Math.cos(a)*s,h*s,r*Math.sin(a)*s)
    const noise=Math.sin(836.26*Math.cos(a)+462.22*Math.sin(b)+73*i)*417.04
    const fleck=.17*(noise-Math.floor(noise)-.5)+.058*Math.cos(12*a+3*Math.cos(5*b))
    const toasted=.28+.09*Math.sin(5*a+phase)+.09*Math.sin(3*a-2*b)+fleck+.14*Math.cos(2*b)
    brown.clone().lerp(gold,T.MathUtils.clamp(toasted,0,1)).lerp(crumb,Math.min(.64,split*.7)).toArray(colors,i*3)
  }
  // The parameterisation above exchanges the vertical and depth axes.
  const ix=crust.index.array
  for(let i=0;i<ix.length;i+=3){const j=ix[i];ix[i]=ix[i+1];ix[i+1]=j}
  crust.computeVertexNormals()
  crust.setAttribute('tint',new T.BufferAttribute(colors,3));bake(p,crust,x,y,z,0xffffff)
  // The fine tear is a tapered ribbon seated on the crown of the bread.
  for(const shift of [.24,2.34,4.65]){
    const verts=[],indices=[]
    for(let j=0;j<=28;j++){
      const t=j/28,a=start+(shift+t*.8)*arc/(PI*2)
      const v=1.12+.14*Math.cos(a*10)+.073*Math.sin(63*a+phase)
      for(const side of [-1,1]){
        const b=v+side*.067*Math.sin(PI*t),{r,h}=skin(a,b)
        verts.push(r*s*Math.cos(a),(h+.0007)*s,r*s*Math.sin(a))
      }
      const k=j*2
      if(j)indices.push(k-2,k-1,k,k-1,k+1,k)
    }
    const tear=new T.BufferGeometry()
    tear.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    tear.setIndex(indices);tear.computeVertexNormals()
    bake(p,tear,x,y,z,0xffcc78)
  }
  if(cut)for(const [a,first] of [[start,true],[start+arc,false]]){
    // Cap the actual irregular cross-section, including the flat base.
    const count=crust.parameters.radialSegments
    const face=new T.CircleGeometry(1,count),q=face.attributes.position
    const cx=x+.073*s*Math.cos(a),cz=z+.073*s*Math.sin(a)
    q.setXYZ(0,cx,y+.032*s,cz)
    for(let j=0;j<=count;j++){
      const {r,h}=skin(a,(first?count-j:j)*2*PI/count)
      q.setXYZ(j+1,x+r*s*Math.cos(a),y+h*s,z+r*s*Math.sin(a))
    }
    face.computeVertexNormals()
    bake(p,face,0,0,0,0xffdc9d)
    for(let i=0;i<9;i++){
      const off=.034*s*Math.cos(i*2.4)
      oval(p,cx+off*Math.cos(a),y+(.032+.014*Math.sin(i*4))*s,cz+off*Math.sin(a),.002*s,.0027*s,.002*s,0xb37b49,5)
    }
  }
  // Low-poly sesame grains are distributed on the sloping crust, then batched.
  for(let i=0;i<52;i++){
    const a=start+arc*((i*.618034+.018) % 1),b=1.49+.87*Math.sin(i*33.1+phase)
    const {r,h}=skin(a,b),seed=new T.IcosahedronGeometry(1,0)
    seed.scale(.0044*s,.0015*s,.0022*s);seed.rotateY(i*1.73);seed.rotateZ(PI/2-b);seed.rotateY(-a)
    bake(p,seed,x+r*s*Math.cos(a),y+(h+.0009)*s,z+r*s*Math.sin(a),i%5===0?0x433023:i%2?0xffdfa0:0xeccb83)
  }
}
function looseLaundry(p,x,y,z){
  // Crumpled fabric and a long sleeve folded over the left side of the rim.
  function wad(dx,dy,dz,w,h,d,angle,color,seed){
    const g=new T.SphereGeometry(1,34,22),pos=g.attributes.position
    for(let i=0;i<pos.count;i++){
      const a=pos.getX(i),b=pos.getY(i),c=pos.getZ(i)
      const crease=Math.sin(9*a+3*c+seed+1.6*Math.sin(4*c+2*b))
      const k=.94+.10*crease+.085*Math.sin(5*b+7*c+seed)-.16*Math.exp(-20*crease*crease)
      pos.setXYZ(i,a*w*k,(b*k+.12*Math.sin(6*a-5*c))*h,c*d*k)
    }
    g.computeVertexNormals()
    bake(p,g,x+dx,y+dy,z+dz,color,.11,angle,.15*Math.cos(seed))
  }
  wad(-.104,.323,-.031,.128,.069,.114,.24,0x627782,1)
  wad(.098,.314,-.024,.125,.078,.096,-.31,0x9f5941,3)
  wad(.079,.338,.07,.128,.089,.088,.29,0xb6c3b2,8)
  wad(-.038,.379,-.007,.119,.081,.079,-.4,0xe2d3b9,12)
  const curve=new T.CatmullRomCurve3([[-.025,.405,.01],[-.13,.398,.047],[-.229,.353,.02],[-.259,.295,.026],[-.268,.208,.065]].map(v=>V(...v)))
  const sleeve=new T.TubeGeometry(curve,26,.044,18,false)
  const position=sleeve.attributes.position
  for(let i=0;i<position.count;i++){
    const u=sleeve.attributes.uv.getX(i),v=sleeve.attributes.uv.getY(i)
    position.setZ(i,position.getZ(i)+.009*Math.sin(u*27+v*PI*4))
  }
  sleeve.computeVertexNormals()
  bake(p,sleeve,x,y,z,0xddd1bd)
  bake(p,new T.CylinderGeometry(.046,.043,.039,20),x-.269,y+.202,z+.066,0xb4b5a8,-.28)
  ring(p,x-.269,y+.201,z+.066,.044,.003,0x637270)
}
function basket(p,x,y,z,kind='bag'){
  const soft=(dx,dy,dz,w,h,d,r,col,angle=0)=>{
    const geo=new RoundedBoxGeometry(w,h,d,2,r)
    bake(p,geo,x+dx,y+dy,z+dz,col,0,angle)
  }
  soft(0,.145,0,.49,.29,.311,.042,kind==='parcel'?0xe8dbc4:0xcfb795)
  // Binding runs round the mouth, with two strips of webbing continuing up into handles.
  roundedBoard(p,x,y+.28,z,.504,.319,.042,.053,0xead9b8)
  roundedBoard(p,x,y+.303,z,.474,.293,.009,.04,0x766454)
  for(const side of [-1,1]){
    const face=z+side*.157
    for(const dx of [-.129,.129])soft(dx,.158,side*.156,.03,.277,.012,.005,0xa48762)
    tube(p,[[x-.129,y+.29,face],[x-.115,y+.425,face],[x,y+.461,face-side*.021],
      [x+.115,y+.425,face],[x+.129,y+.29,face]],.014,0xb7986d,22)
    box(p,x,y+.18,face+side*.006,.214,.078,.01,C.seal)
  }
  if(kind==='bag'){looseLaundry(p,x,y,z);return}
  for(let j=0;j<3;j++){
    const dx=(j-1)*.019,h=.317+j*.043,w=.403-.034*j,d=.242-j*.013
    const tint=[kind!=='wet'?0xf0ebd7:0x658582,0xb36f51,0xe9d5aa][j]
    soft(dx,h,0,w,.051,d,.021,tint)
    for(const side of [-1,1])soft(dx,h-.004,side*(d/2-.001),w-.033,.006,.004,.002,0x947f6b)
    for(const off of [.073,.10])soft(dx+off,h+.025,0,.012,.003,d-.026,.001,j===2?C.seal:C.chalk)
  }
}
// The only new display is this local scene prop. Active and ready states come
// from the same queue as the control screens and has no timer of its own.
const BOOTHS=['洗烘一体','洗烘一体','衣物烘干','衣物烘干','鞋子清洗','鞋子烘干']
const WAITING={idle:'可用',open:'机门已开',loaded:'待关门',closed:'待启动',unloaded:'已取走'}
function makeMachineBoard(root,staticParts,controls,ctx){
  const x=-.19,y=1.81,z=-5.415,w=1.444,h=.918
  const board=new T.Group();board.name='commons-machine-board';board.position.set(x,y,z);root.add(board)
  const back=new T.Mesh(new T.BoxGeometry(w+.032,h+.030,.042),new T.MeshBasicMaterial({color:0x525f5b}))
  board.add(back)
  for(const u of [-1,1])for(const v of [-1,1])
    cylinder(staticParts,x+u*(w/2+.007),y+v*(h/2+.008),z+.023,.0035,.0035,.004,C.al,10,PI/2)
  let source=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(1056,672):
    (typeof document!=='undefined'?document.createElement('canvas'):null)
  if(source){source.width=1056;source.height=672}
  const pen=source?.getContext('2d')
  const tex=pen?new T.CanvasTexture(source):null
  if(tex){tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4}
  const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial(tex?{map:tex}:{color:0x213c3c}))
  panel.name='commons-machine-board-display';panel.position.z=.022;board.add(panel)
  ctx.interact(panel,controls.queueHint,3.5)
  let prev=''
  function draw(state){
    const queue=controls.getQueue?.()
    const rows=BOOTHS.map((label,index)=>{
      const id=index+1,m=state.machines?.[id],phase=m?.phase||'idle'
      const run=queue?.running.find(v=>v.id===id)
      const rinsing=run?.kind==='rinse'||!!m?.rinse
      const kind=rinsing?'rinse':'laundry'
      const ready=!rinsing&&(queue?.ready.some(v=>v.id===id)??phase==='done')
      const status=ready?'ready':(rinsing||run||(!queue&&phase==='running'))?'running':'available'
      const eta=rinsing?PRERINSE_SECONDS-(m?.rinse?.elapsed??0):(m?.duration??0)-(m?.elapsed??0)
      const remaining=status==='running'?Math.max(0,Math.ceil(run?.remaining??eta)):null
      const txt=remaining===null?'':String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0')
      return {id,label:rinsing?'空筒冲洗':label,phase,status,kind,text:status==='ready'?'可取出':status==='running'?txt:(WAITING[phase]||'可用'),remaining}
    })
    const signature=rows.map(row=>row.id+':'+row.kind+':'+row.status+':'+row.text).join('/')
    if(signature===prev)return
    prev=signature;panel.userData.rows=rows
    if(!pen)return
    const c=pen,white='#edf8ff',blue='#79bde4',aqua='#65f6da',dark='#081422'
    const mono='Consolas,monospace',font='"Microsoft YaHei",sans-serif'
    function write(text,x,y,size,color=white,type=font){
      c.fillStyle=color;c.font='600 '+size+'px '+type;c.fillText(text,x,y)
    }
    const available=rows.filter(row=>row.phase==='idle'&&row.kind!=='rinse').length
    c.fillStyle=dark;c.fillRect(0,0,1056,672)
    c.fillStyle='#10293e';c.fillRect(0,0,1056,104)
    mark(c,29,23,80,aqua)
    write('机台监控',140,72,53)
    write('空闲',771,66,36,blue)
    write(String(available).padStart(2,'0'),866,76,69,aqua,mono)
    write('/06',948,73,44,blue,mono)
    for(const [title,x] of [['机号',38],['设备',228],['状态',526],['剩余时间',811]])write(title,x,148,29,blue)
    for(const row of rows){
      const y=166+(row.id-1)*83,active=row.status==='running',done=row.status==='ready'
      const tone=done?'#131e21':active?'#ffc278':row.phase==='idle'?aqua:blue
      c.fillStyle=done?aqua:active?'#372a21':row.id%2?'#0e2234':dark
      c.fillRect(0,y,1056,81)
      c.fillStyle=done?dark:tone;c.fillRect(9,y+12,6,56)
      write(String(row.id).padStart(2,'0'),42,y+61,59,done?dark:white,mono)
      // Porthole with matching wash wave, dry vanes or sneaker sole.
      c.strokeStyle=done?dark:blue;c.lineWidth=3.5
      c.beginPath();c.arc(180,y+40,24,0,PI*2);c.stroke()
      c.beginPath()
      if(row.id>=5){
        c.moveTo(165,y+46);c.lineTo(165,y+32);c.lineTo(174,y+32)
        c.lineTo(183,y+40);c.lineTo(193,y+42);c.lineTo(195,y+48);c.lineTo(165,y+48)
      }else if(row.id<=2){
        c.moveTo(160,y+40);c.bezierCurveTo(174,y+25,186,y+55,200,y+40)
      }else for(let j=0;j<3;j++){
        const a=j*2*PI/3
        c.moveTo(180,y+40);c.quadraticCurveTo(180+14*Math.cos(a+.75),y+40+14*Math.sin(a+.75),180+17*Math.cos(a),y+40+17*Math.sin(a))
      }
      c.stroke()
      write(row.label,226,y+56,43,done?dark:white)
      write(active?(row.kind==='rinse'?'清筒中':'运行中'):row.text,513,y+56,41,tone)
      const duration=row.kind==='rinse'?PRERINSE_SECONDS:state.machines?.[row.id]?.duration
      for(let k=0;k<9;k++){
        c.fillStyle=done?dark:active&&k<9*(1-row.remaining/duration)?tone:'#254359'
        c.fillRect(693+k*10,y+25,6,30)
      }
      write(active?row.text:'--:--',819,y+60,57,active||done?tone:'#577692',mono)
    }
    tex.needsUpdate=true
  }
  draw({machines:{}})
  return draw
}
function amberWash(root,x,y,z,w,h){
  // Procedural translucent glow confined to the rear of the coffee cabinet.
  // Unlike a scene light, it cannot alter another shop or blow out the white floor.
  const m=48,n=32,bytes=new Uint8Array(m*n*4)
  for(let row=0;row<n;row++)for(let col=0;col<m;col++){
    const horizontal=Math.sin(PI*col/(m-1)),v=row/(n-1),shape=Math.sin(PI*v)*Math.pow(v,.60)
    const i=(row*m+col)*4
    bytes[i]=255;bytes[i+1]=213;bytes[i+2]=154;bytes[i+3]=Math.round(65*horizontal*shape)
  }
  const map=new T.DataTexture(bytes,m,n,T.RGBAFormat)
  map.colorSpace=T.SRGBColorSpace;map.magFilter=T.LinearFilter;map.minFilter=T.LinearFilter;map.needsUpdate=true
  const pool=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
  pool.name='commons-cafe-warm-wash';pool.position.set(x,y,z);pool.rotation.y=-PI/2;root.add(pool)
}
export function buildCommons(ctx,controls){
  const root=new T.Group(); root.name='ishishiro-commons';ctx.root.add(root)
  const staticParts=[],glassParts=[]
  const solid=new T.MeshBasicMaterial({vertexColors:true})
  ctx.lighting?.finish?.(solid,'paint',spots)
  const glass=glazing(),veneer=[],shadows=[]
  function wood(x,y,z,w,h,d,color,vertical=h>Math.max(w,d)){
    box(veneer,x,y,z,w,h,d,color)
    const geometry=veneer.at(-1),p=geometry.attributes.position,uv=[]
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getY(i),c=p.getZ(i)
      if(w>Math.max(h,d))uv.push(a,(b+c)*2.4)
      else uv.push(vertical?b:c,(vertical?a+c:b+a)*2.4)
    }
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  }
  function shade(x,y,z,w,d,strength=.36){
    const geo=new T.PlaneGeometry(w,d,6,6).rotateX(-PI/2).translate(x,y,z)
    const uv=geo.attributes.uv,alpha=[]
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i)*2-1,v=uv.getY(i)*2-1
      alpha.push(.037,.023,.014,strength*Math.max(0,1-u**4-v**4)**2)
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(alpha,4))
    shadows.push(geo)
  }
  function finish(arr,name,mat=solid){
    if(!arr.length)return
    const g=mergeGeometries(arr,false)
    for(const part of arr)part.dispose()
    g.computeBoundingBox()
    const at=g.boundingBox.getCenter(new T.Vector3());g.translate(-at.x,-at.y,-at.z)
    const m=new T.Mesh(g,mat);m.position.copy(at);m.name=name;root.add(m);return m
  }
  function target(p,name,action,range=2.35){
    const m=finish(p,name)
    ctx.interact(m,action,range)
    return m
  }
  function fixed(x,y,z,w,h,d){
    if(ctx.cuboid)ctx.cuboid(x,y,z,w,h,d,{blocksSight:false})
    else ctx.block(x,z,w,d)
  }
  function label(text,x,y,z,w,h,yaw=0,bg='#eee9dc',fg='#314c4c'){
    return ctx.sign(text,x,y,z,w,h,{bg,fg,yaw})
  }
  function pivotChair(index,side,z){
    // Outward splay below the seat; one continuous bent ash rail above it.
    const x=side*.82,p=[]
    roundedBoard(p,x,.459,z,.38,.421,.045,.087,C.oak)
    bake(p,new RoundedBoxGeometry(.377,.075,.406,3,.037),x,.509,z,0x858651)
    bake(p,new RoundedBoxGeometry(.058,.189,.307,3,.026),x+side*.197,.688,z,0x757a49,0,0,-side*.19)
    for(const a of [-1,1])for(const b of [-1,1]){
      shade(x+a*.178,.027,z+b*.195,.158,.196,.32)
      rod(p,[x+a*.178,.025,z+b*.195],[x+a*.135,.444,z+b*.153],.0205,C.oak)
    }
    for(const b of [-1,1])rod(p,[x+side*.124,.447,z+b*.162],[x+side*.216,.76,z+b*.170],.019,C.oak)
    tube(p,[[x+side*.052,.641,z-.211],[x+side*.192,.746,z-.182],[x+side*.233,.79,z-.100],
      [x+side*.24,.795,z],[x+side*.233,.79,z+.10],[x+side*.192,.746,z+.182],[x+side*.052,.641,z+.211]],.0265,C.oakHi,20)
    rod(p,[x+side*.197,.719,z-.171],[x+side*.197,.719,z+.171],.018,C.oak)
    target(p,'commons-seat-'+index,()=>{const prev=ctx.resting
      const sitting=ctx.rest?.([x+side*.036,1.16,z],[-side*.73,1.03,z-.13])
      if(sitting)ctx.say('ひとやすみ · 坐下来，等衣服洗好。')
      else if(!prev)ctx.say('靠近这把椅子，再坐下。')
    },2.05)
    fixed(x,.228,z,.345,.456,.365)
  }
  // Keep the original footprint and four seats around the ash tabletop.
  wood(0,.754,-2.435,1.065,.043,1.89,0xf0cd99)
  box(staticParts,0,.722,-2.435,1.032,.017,1.857,C.ash)
  for(const x of [-.489,.489])for(const z of [-3.333,-1.537]){
    cylinder(staticParts,x,.373,z,.031,.031,.689,C.silver)
    cylinder(staticParts,x,.046,z,.034,.034,.035,C.black)
  }
  for(const x of [-.489,.489])for(const z of [-3.333,-1.537])shade(x,.027,z,.213,.208,.33)
  fixed(0,.362,-2.435,1.065,.724,1.89)
  let ci=1;for(const z of [-2.985,-1.887])for(const side of [-1,1])pivotChair(ci++,side,z)
  // A small reading stack and a glazed bud vase in the shared centre of
  // the table. Keep the seats, the sightline across them and the ends clear.
  shade(.041,.777,-2.33,.63,.61,.41)
  for(let i=0;i<3;i++){
    const x=.089-i*.012,y=.778+i*.023,z=-2.204+i*.012,turn=.14-i*.124
    const cover=[0x87462e,0x335552,0xc4b088][i]
    box(staticParts,x,y,z,.283,.003,.326,cover,0,turn)
    box(staticParts,x,y+.011,z,.276,.019,.321,0xe5d8bd,0,turn)
    box(staticParts,x,y+.021,z,.283,.003,.326,cover,0,turn)
  }
  box(staticParts,.067,.848,-2.181,.226,.003,.171,C.seal,0,-.108)
  for(let i=0;i<3;i++)box(staticParts,.034,.849,-2.054-i*.010,.136,.003,.004,0x614638,0,-.108)
  const vaseX=-.082,vaseZ=-2.654
  shade(vaseX,.777,vaseZ,.281,.244,.49)
  turned(staticParts,vaseX,.776,vaseZ,[[0,0],[.055,0],[.073,.026],[.066,.106],[.035,.138],[.031,.212],[.023,.214],[.021,.155]],0x467778,16)
  ring(staticParts,vaseX,.985,vaseZ,.03,.003,0xae9c76,PI/2,16)
  for(let i=0;i<5;i++){
    const dir=i*2.36,dx=Math.sin(dir),dz=Math.cos(dir),h=.179+.037*i
    const stem=t=>[vaseX+dx*t*t*.148,.966+h*t,vaseZ+dz*t*t*.148]
    tube(staticParts,[stem(0),stem(.5),stem(1)],.0028,0x666e49,4)
    for(let j=0;j<3;j++){
      const [x,y,z]=stem(.4+j*.236),angle=dir+(j%2?1:-1)
      const leaf=new T.OctahedronGeometry(1).scale(.023,.004,.054).rotateX(-.52)
      bake(staticParts,leaf,x+.033*Math.sin(angle),y+.019,z+.033*Math.cos(angle),j%2?0x74834a:0x4b6d53,0,angle,0)
    }
  }
  // The left window bench is also the laundry starter station: canvas tote and paired plimsolls.
  roundedBoard(staticParts,-3.00,.449,.637,2.11,.385,.057,.033,C.oakHi)
  for(const x of [-3.874,-2.125]){
    box(staticParts,x,.218,.637,.054,.415,.301,C.oak)
    box(staticParts,x,.051,.637,.077,.083,.326,C.edge)
  }
  fixed(-3,.222,.637,2.11,.444,.38)
  // Physically fastened instruction card next to the handles; not a second button.
  const guide=new T.Group();guide.name='commons-starter-quick-start';guide.position.set(-2.098,1.191,.643)
  guide.rotation.order='YXZ';guide.rotation.set(-.12,2.18,0);root.add(guide)
  const guideW=.704,guideH=.473
  const guideBack=new T.Mesh(new T.BoxGeometry(guideW,guideH,.027),new T.MeshBasicMaterial({color:0xa69e85}))
  guide.add(guideBack)
  box(staticParts,-2.119,.489,.650,.170,.025,.172,C.edge)
  rod(staticParts,[-2.124,.499,.653],[-2.094,1.031,.653],.018,C.edge)
  if(typeof document!=='undefined'||typeof OffscreenCanvas!=='undefined'){
    const c=typeof OffscreenCanvas==='undefined'?document.createElement('canvas'):new OffscreenCanvas(1008,677)
    c.width=1008;c.height=677
    const pen=c.getContext('2d')
    if(pen){
      const ink='#263e42',paper='#f2eee3',muted='#436165',type='"Noto Sans CJK SC","Microsoft YaHei","PingFang SC",sans-serif'
      pen.fillStyle=paper;pen.fillRect(0,0,c.width,c.height)
      pen.fillStyle='#62827c';pen.fillRect(0,0,22,c.height)
      function write(str,x,y,px,weight=600,color=ink,font=type){
        pen.fillStyle=color;pen.font=weight+' '+px+'px '+font;pen.fillText(str,x,y)
      }
      function step(n,y,text){
        pen.fillStyle='#3b605c';pen.beginPath();pen.arc(120,y-27,48,0,PI*2);pen.fill()
        write(n,98,y,73,650,paper,'sans-serif');write(text,205,y+9,119,720)
      }
      write('ISHISHIRO  /  QUICK START',75,91,45,680,muted,'sans-serif')
      pen.fillStyle='#bcc7bc';pen.fillRect(76,122,858,3)
      step('1',278,'取衣篮')
      step('2',443,'点洗衣机屏幕')
      pen.fillStyle='#c4cbc0';pen.fillRect(76,503,858,3)
      write('01 / 02   按同一块屏幕提示操作',76,583,54,650,muted)
      write('从开门、装入、关门到启动',76,636,42,530,muted)
      const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
      const face=new T.Mesh(new T.PlaneGeometry(guideW-.008,guideH-.008),new T.MeshBasicMaterial({map:tex}))
      face.name='commons-starter-guide-print';face.position.z=.014;guide.add(face)
    }
  }
  const damp=[]
  roundedBoard(damp,-3.061,.498,.62,.345,.293,.052,.031,0x899d9c)
  for(let i=0;i<2;i++){
    const dx=i*.072;roundedBoard(damp,-3.098+dx,.544+i*.032,.615,.233,.207,.043,.026,i?0x91afaf:0xb6ceca)
    box(damp,-3.098+dx,.565+i*.032,.545,.196,.005,.011,C.chalk)
  }
  target(damp,'commons-damp-towels',()=>controls.takeBag('wet'),2.35)
  label('湿タオル',-3.06,.409,.431,.364,.079,PI)
  const tote=[]
  roundedBoard(tote,-2.574,.492,.609,.569,.347,.034,.048,0x708987)
  basket(tote,-2.58,.509,.62)
  const starter=target(tote,'commons-laundry-bag',()=>controls.takeBag())
  starter.userData.moving=true
  function canvasCloth(mesh){
    const geometry=mesh.geometry,p=geometry.attributes.position,n=geometry.attributes.normal,uv=[]
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      uv.push((x+z)*7.5,(Math.abs(n.getY(i))>.65?z:y)*7.5)
    }
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    const data=new Uint8Array(64*64*4)
    for(let i=0;i<4096;i++){
      const row=Math.floor(i/64),over=((i>>2)+(row>>2))%2
      const v=[222,246,255,249][(over?row:i)%4]
      data.set([v,v,v,255],i*4)
    }
    const map=new T.DataTexture(data,64,64)
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
    map.generateMipmaps=true;map.needsUpdate=true
    mesh.material=solid.clone();mesh.material.map=map
  }
  canvasCloth(starter)
  const badgeOrigin=V(-2.58,.689,.62).sub(starter.position)
  bagPrint(starter,badgeOrigin.x,badgeOrigin.y,badgeOrigin.z,-1)
  const starterSeat=label('衣篮 / LAUNDRY',-2.58,.407,.431,.55,.081,PI)
  ctx.interact(starterSeat,()=>controls.takeBag(),2.35)
  const shoes=[]
  for(const [x,o] of [[-3.60,-1],[-3.39,1]]){
    oval(shoes,x,.495,.621,.085,.023,.148,0xe7e6db)
    oval(shoes,x,.535,.626,.079,.043,.145,0x778a92)
    oval(shoes,x,.543,.523,.076,.030,.068,C.white)
    oval(shoes,x,.568,.684,.054,.019,.068,C.ink)
    for(let i=0;i<3;i++)rod(shoes,[x-.036,.576+i*.002,.579+i*.021],[x+.036,.576+i*.002,.587+i*.020],.005,C.white)
    tube(shoes,[[x+o*.077,.526,.568],[x+o*.08,.55,.625],[x+o*.076,.571,.655]],.004,C.chalk,6)
  }
  target(shoes,'commons-sneakers',()=>controls.takeShoes())
  label('靴 / SHOES',-3.52,.408,.431,.41,.081,PI)


  // Folding bench: long worktop, white steel trestles, spare towels and a usable folded-cloth pad.
  wood(-.575,.90,-5.006,4.13,.058,.624,0xf0cd99)
  box(staticParts,-.575,.859,-5.006,4.06,.025,.572,0xc2ae92)
  for(const x of [-2.496,-.55,1.357]){
    for(const z of [-5.231,-4.787])cylinder(staticParts,x,.441,z,.033,.033,.831,C.silver)
    box(staticParts,x,.205,-5.009,.029,.033,.44,C.silver)
  }
  fixed(-.575,.43,-5.006,4.13,.86,.61)
  // Return baskets tuck below the right half. Three stacks of folded linen
  // and pump bottles use the otherwise idle end beside the carts.
  wood(.409,.174,-5.012,1.83,.037,.516,0xc5996c)
  for(let i=0;i<3;i++){
    const x=-.193+i*.598
    box(staticParts,x,.362,-5.002,.524,.327,.425,i===1?0x68857e:0xc2bba3)
    box(staticParts,x,.528,-5.002,.548,.033,.446,i===1?0x8ea49a:0xe7deca)
    box(staticParts,x,.441,-4.783,.133,.035,.019,0x494d46)
    for(let j=0;j<4;j++)box(staticParts,x,.257+j*.037,-4.786,.442,.013,.011,i===1?0x516c69:0x9c9889)
  }
  for(let i=0;i<2;i++){
    const x=-2.344+i*.404
    shade(x,.93,-5.007,.535,.494,.34)
    for(let j=0;j<4-i;j++){
      const y=.963+j*.061,dx=x+.009*Math.sin(j*4+i)
      const tint=[0xe5d4b1,0xa5b5b1,0x789c96,0xf6ecda][(j+i)%4]
      bake(staticParts,new RoundedBoxGeometry(.374,.064,.336,1,.021),dx,y,-5.013,tint)
      box(staticParts,dx,y-.008,-4.844,.331,.006,.003,0x837c70)
      for(const off of [.085,.108])box(staticParts,dx+off,y,-4.843,.012,.047,.005,j===3?C.seal:C.chalk)
    }
  }
  for(let i=0;i<2;i++){
    const x=-1.603+i*.153,z=-5.147+i*.046
    turned(staticParts,x,.929,z,[[0,0],[.048,0],[.058,.016],[.058,.188],[.023,.216],[.023,.246]],i?0x936644:C.chalk,14)
    cylinder(staticParts,x,1.176,z,.025,.025,.039,C.ink)
    box(staticParts,x+.029,1.212,z,.105,.016,.028,C.ink)
    cylinder(staticParts,x,1.121,z,.059,.059,.035,i?C.milk:C.teal)
    cylinder(staticParts,x,1.198,z,.009,.009,.021,C.silver)
  }
  const updateMachineBoard=makeMachineBoard(root,staticParts,controls,ctx)
  const folding=[]
  roundedBoard(folding,-.58,.937,-4.983,.996,.453,.020,.025,0x9baca7)
  for(const x of [-.959,-.200])box(folding,x,.949,-4.983,.009,.005,.40,0xc2d0c8)
  const matTarget=target(folding,'commons-folding-mat',()=>controls.fold(),2.6)
  matTarget.material=solid.clone()
  const foldSign=label('点台垫折衣  /  FOLD',-.58,.823,-4.679,.87,.099)
  if(foldSign?.isMesh)ctx.interact(foldSign,controls.fold,2.6)
  // An enamel pickup pad stays targetable even when the bag has been taken.
  const parcelPad=[],bundle=[]
  roundedBoard(parcelPad,.772,.938,-5.035,.632,.44,.018,.021,C.seal)
  const pad=target(parcelPad,'commons-parcel-pad',()=>controls.takeParcel(),2.65)
  const parcelSign=label('取衣袋 / PICK UP',.772,.823,-4.679,.72,.099)
  ctx.interact(parcelSign,controls.takeParcel,2.65)
  basket(bundle,.772,.947,-5.035,'parcel')
  const parcel=finish(bundle,'commons-finished-linen')
  canvasCloth(parcel)
  const badge=V(.772,1.127,-5.035).sub(parcel.position)
  bagPrint(parcel,badge.x,badge.y,badge.z)
  parcel.visible=false
  includeServing(pad,parcel)
  // Loose towel is a small deforming mesh: lift both outer thirds, then stack. No input overlap.
  const clothGeom=new T.PlaneGeometry(.78,.365,28,16);clothGeom.rotateX(-PI/2)
  const clothP=clothGeom.attributes.position.setUsage(T.DynamicDrawUsage),flat=clothP.array.slice()
  const tones=new Float32Array(flat.length)
  for(let i=0;i<clothP.count;i++){
    const x=Math.abs(flat[i*3]),z=flat[i*3+2]
    const stripe=(x>.286&&x<.302)||(x>.324&&x<.342),hem=z>.166||z<-.166
    const c=new T.Color(stripe?0xc4a377:hem?0xcaba9f:0xeee0c7).multiplyScalar(1-(i%5)*.006)
    tones.set([c.r,c.g,c.b],i*3)
  }
  clothGeom.setAttribute('color',new T.BufferAttribute(tones,3))
  const cloth=new T.Mesh(clothGeom,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  cloth.visible=false;cloth.frustumCulled=false;cloth.name='commons-loose-linen';root.add(cloth)
  const clamp01=n=>Math.max(0,Math.min(1,n)),smooth=n=>{n=clamp01(n);return n*n*(3-2*n)}
  let foldTime=1,clothProgress=null
  function poseCloth(t){
    if(clothProgress===t)return
    clothProgress=t
    const down=smooth((t-.59)/.25),slide=smooth((t-.72)/.28)
    for(let i=0;i<clothP.count;i++){
      const a=flat[i*3],b=flat[i*3+2],sgn=Math.sign(a),x=Math.abs(a),flap=Math.max(0,x-.178)
      const angle=PI*.978*smooth((t-(sgn>0?.31:.10))/.32)
      const nx=Math.min(x,.178)+flap*Math.cos(angle)
      const wav=.012*Math.cos(a*21+b*11)*Math.sin(b*23)*(1-down)
      clothP.setXYZ(i,sgn*nx*(1+slide*.25),flap*Math.sin(angle)+wav+.023+down*.009,b*(1-down*.10))
    }
    clothP.needsUpdate=true
    cloth.position.set(-.59+1.357*slide,.950+.012*slide,-4.976-slide*.058)
  }
  // Park both open wire laundry carts underneath the worktop.
  for(const cx of [-2.016,-1.212]){
    const cz=-5.01
    for(const a of [-1,1])for(const s of [-1,1]){
      const x=cx+a*.255,z=cz+s*.175
      shade(x,.027,z,.184,.14,.48)
      cylinder(staticParts,x,.098,z,.07,.07,.036,C.black,24,PI/2)
      cylinder(staticParts,x,.098,z,.052,.052,.04,0x879194,24,PI/2)
      cylinder(staticParts,x,.098,z,.019,.019,.046,C.silver,16,PI/2)
      rod(staticParts,[x,.1,z+.024],[x-.027,.189,z+.024],.012,C.al)
      rod(staticParts,[x-.027,.175,z+.024],[x,.409,z],.014,C.silver)
      rod(staticParts,[x,.395,z],[cx+a*.32,.704,cz+s*.213],.01,C.al)
    }
    for(const a of [-1,1]){
      rod(staticParts,[cx+a*.255,.216,cz-.175],[cx+a*.255,.216,cz+.175],.014,C.al)
      rod(staticParts,[cx-.255,.232,cz+a*.175],[cx+.255,.232,cz+a*.175],.012,C.silver)
      for(let j=-6;j<=6;j++)rod(staticParts,[cx+j*.04,.402,cz+a*.175],[cx+j*.049,.705,cz+a*.213],.0038,C.silver,6)
      for(let j=-4;j<=4;j++)rod(staticParts,[cx+a*.255,.402,cz+j*.038],[cx+a*.32,.705,cz+j*.048],.0038,C.al,6)
      for(let j=0;j<=5;j++){
        const w=.255+j*.013,d=.175+j*.0076,h=.402+j*.061,r=j===5?.019:.005
        rod(staticParts,[cx-w,h,cz+a*d],[cx+w,h,cz+a*d],r,j===5?C.ink:C.al)
        rod(staticParts,[cx+a*w,h,cz-d],[cx+a*w,h,cz+d],r,j===5?C.ink:C.al)
      }
    }
    roundedBoard(staticParts,cx,.401,cz,.51,.35,.012,.02,C.al)
  }
  // Side coffee bar: elm wood back cabinet, glazed pastry case, espresso bar and takeaway shelf.
  box(staticParts,3.59,.507,-1.748,1.198,.859,4.474,0xe4e0d6)
  box(staticParts,3.59,.066,-1.748,1.02,.115,4.33,0xaea99c)
  roundedBoard(staticParts,3.55,.965,-1.746,1.31,4.52,.073,.038,C.chalk)
  // Flush wood-grain panel on aisle face, with bead gaps rather than slat-wall stripes.
  for(let i=0;i<5;i++){
    const z=-3.491+i*.877
    wood(2.977,.515,z,.027,.752,.849,i%2?0xcd9872:0xd7a578,true)
  }
  fixed(3.54,.476,-1.747,1.31,.952,4.52)
  // Gallery cabinet: open cubbies below upper doors, enamel cups and tumblers in view.
  box(staticParts,4.052,2.058,-2.776,.091,1.267,1.79,0x986f53)
  for(const z of [-3.643,-1.912]){
    wood(3.895,2.061,z,.409,1.259,.045,C.oak)
  }
  for(const y of [1.455,1.832,2.679])wood(3.895,y,-2.776,.411,.045,1.78,C.oakHi)
  box(staticParts,3.755,1.801,-2.776,.012,.016,1.695,0xffdeb0) // warm concealed shelf edge
  for(const z of [-3.210,-2.34])wood(3.685,2.265,z,.045,.793,.843,C.oak,true)
  for(const z of [-2.86,-2.695]){
    rod(staticParts,[3.624,1.974,z],[3.624,2.199,z],.009,0xb69057)
    for(const y of [1.981,2.192])rod(staticParts,[3.623,y,z],[3.674,y,z],.011,0x907044)
  }
  // Two shallow spun shades over the service side of the bar. Drop the
  // second pendant slightly to make the two separate serving levels legible.
  for(const [z,y] of [[-1.49,2.09],[-.466,2.018]]){
    const x=3.195
    cylinder(staticParts,x,2.91,z,.066,.066,.041,C.ink)
    rod(staticParts,[x,2.909,z],[x,y+.145,z],.005,C.black)
    cylinder(staticParts,x,y+.142,z,.03,.03,.119,0xbd894e)
    turned(staticParts,x,y,z,[[.206,0],[.213,.009],[.199,.038],[.105,.102],[.041,.117],[.036,.137],[0,.137]],0x316662)
    cylinder(staticParts,x,y+.003,z,.202,.202,.012,0xffdea3,28)
    ring(staticParts,x,y+.004,z,.21,.005,0xbe894d,PI/2,28)
    oval(staticParts,x,y,z,.044,.043,.044,0xffecc5)
  }
  // Grinder, glass bean hopper, dosing chute and sealed tins behind the
  // pastry case. These are wholly on the counter, clear of both order cards.
  const grinderX=3.802,grinderZ=-1.109
  shade(grinderX,1.003,grinderZ,.547,.464,.49)
  roundedBoard(staticParts,grinderX,1.027,grinderZ,.408,.293,.052,.04,C.ink)
  cylinder(staticParts,grinderX+.057,1.232,grinderZ,.113,.111,.367,0x54726a,24)
  for(const [y,r,h,col] of [[1.419,.119,.025,C.ink],[1.446,.11,.027,C.al],[1.47,.085,.023,C.black],[1.698,.137,.025,C.ink]])
    cylinder(staticParts,grinderX+.057,y,grinderZ,r,r,h,col,24)
  cylinder(glassParts,grinderX+.057,1.583,grinderZ,.133,.068,.214,0xb4c3bc,24)
  cylinder(staticParts,grinderX+.057,1.542,grinderZ,.107,.064,.137,0x4d3323,24)
  for(let i=0;i<22;i++){
    const a=i*2.4,r=.018*Math.sqrt(i)
    const bean=new T.IcosahedronGeometry(1).scale(.014,.008,.01)
    bake(staticParts,bean,grinderX+.057+r*Math.sin(a),1.611+.009*Math.sin(i),grinderZ+r*Math.cos(a),i%2?0x76503b:0x573828,0,a)
  }
  box(staticParts,grinderX-.089,1.351,grinderZ,.112,.06,.074,C.ink)
  cylinder(staticParts,grinderX-.128,1.282,grinderZ,.029,.021,.094,C.silver)
  turned(staticParts,grinderX-.129,1.053,grinderZ,[[0,0],[.047,0],[.057,.123],[.053,.124],[.041,.019],[0,.019]],0x8e9999)
  for(let i=0;i<3;i++){
    const x=4.007,z=-1.732+i*.179
    cylinder(staticParts,x,1.149,z,.082,.082,.29,i===1?C.seal:0x9e6f48,20)
    cylinder(staticParts,x,1.287,z,.085,.085,.031,C.oakHi)
    box(staticParts,x-.081,1.14,z,.006,.082,.076,0xe1d7bd)
  }
  box(staticParts,3.888,1.634,-2.774,.387,.322,.026,C.oakHi)
  amberWash(root,4.004,1.64,-2.774,1.68,.33)
  for(let i=0;i<5;i++){
    const z=-3.46+i*.133,x=3.806+.015*Math.sin(i*2.4),tone=i===2?0x799b86:i%2?0x497874:0x648c81
    cylinder(staticParts,x,1.487,z,.049,.049,.009,0xd4caad,18) // low glazed saucer
    const vase=new T.LatheGeometry([[0,0],[.033,0],[.040,.013],[.043,.064],[.045,.086],[.044,.092],[.039,.091],[.037,.079],[.033,.020],[0,.014]].map(([r,y])=>new T.Vector2(r,y)),17)
    bake(staticParts,vase,x,1.493,z,tone)
    bake(staticParts,new T.TorusGeometry(.022,.006,8,18),x-.045,1.549,z,tone,0,-PI/2)
    ring(staticParts,x,1.583,z,.043,.0025,0xbcd0a9,PI/2,20)
  }
  for(let i=0;i<4;i++)cylinder(glassParts,3.82,1.542,-2.681+i*.125,.037,.027,.127,C.silver,12)
  for(let i=0;i<4;i++)ring(staticParts,3.82,1.604,-2.681+i*.125,.036,.0025,0xd6ccb1,PI/2,16)
  // Compact two-group lever machine. The barista side faces down the aisle.
  const steel=0xabb9bf,polish=0xe4eced,body=0x274945,grip=0x282626
  const casework=(x,y,z,w,h,d,r,color)=>bake(staticParts,new RoundedBoxGeometry(w,h,d,2,r),x,y,z,color)
  const center=-3.55
  shade(3.44,1.003,center,.72,.86,.59)
  casework(3.46,1.052,center,.55,.092,.68,.021,body)
  casework(3.606,1.24,center,.251,.335,.667,.030,body)
  casework(3.445,1.412,center,.489,.139,.714,.034,steel)
  casework(3.199,1.41,center,.022,.106,.673,.010,body)
  casework(3.435,1.489,center,.428,.019,.635,.009,0x596566)
  box(staticParts,3.48,1.225,center,.012,.215,.569,steel)
  casework(3.333,1.104,center,.284,.015,.608,.007,steel)
  for(let j=0;j<23;j++)box(staticParts,3.325,1.112,center-.275+j*.025,.22,.003,.011,0x3f484a)
  for(const side of [-1,1]){
    const z=center+side*.148
    // Group head, insulated wooden handle and twin pouring spouts.
    for(const [h,r,t,color] of [[1.334,.064,.031,grip],[1.313,.058,.018,polish],[1.291,.052,.029,steel],[1.27,.039,.018,grip]])
      cylinder(staticParts,3.334,h,z,r,r,t,color,28)
    for(const s of [-1,1])rod(staticParts,[3.334,1.27,z],[3.334,1.235,z+s*.024],.006,polish)
    rod(staticParts,[3.305,1.29,z],[3.234,1.284,z+side*.021],.013,steel)
    rod(staticParts,[3.235,1.284,z+side*.021],[3.100,1.268,z+side*.059],.018,0x75432b,16)
    for(let j=-1;j<=1;j++){
      cylinder(staticParts,3.182,1.41,z+j*.042,.015,.015,.013,grip,16,0,PI/2)
      cylinder(staticParts,3.174,1.41,z+j*.042,.010,.010,.004,j===0?0xaee6de:polish,16,0,PI/2)
    }
    const end=center+side*.282
    cylinder(staticParts,3.164,1.405,end,.033,.026,.064,grip,20,0,PI/2)
    cylinder(staticParts,3.13,1.405,end,.020,.020,.006,0xbe8a54,16,0,PI/2)
    tube(staticParts,[[3.29,1.35,end],[3.272,1.28,end],[3.175,1.212,end+side*.008],[3.185,1.148,end+side*.008]],.008,polish,15)
    rod(staticParts,[3.185,1.16,end+side*.008],[3.19,1.132,end+side*.008],.011,grip)
    // A small porcelain demitasse, actually seated on the drip grid.
    turned(staticParts,3.335,1.114,z,[[0,0],[.028,0],[.031,.007],[.041,.046],[.042,.068],[.038,.068],[.032,.026],[0,.016]],0xf6eee0)
    bake(staticParts,new T.TorusGeometry(.016,.004,8,18),3.335,1.154,z+side*.043,C.chalk,0,PI/2)
    rod(staticParts,[3.26,1.528,end],[3.60,1.528,end],.006,polish)
    for(const x of [3.26,3.60])rod(staticParts,[x,1.493,end],[x,1.528,end],.006,steel)
  }
  cylinder(staticParts,3.179,1.408,center,.047,.047,.026,steel,36,0,PI/2)
  cylinder(staticParts,3.164,1.408,center,.039,.039,.006,0xfff9df,36,0,PI/2)
  for(let j=-4;j<=4;j++){
    const a=j*.51
    rod(staticParts,[3.159,1.408+.026*Math.cos(a),center+.026*Math.sin(a)],[3.159,1.408+.034*Math.cos(a),center+.034*Math.sin(a)],.0015,C.ink)
  }
  rod(staticParts,[3.156,1.403,center+.005],[3.156,1.43,center-.015],.0025,0xc14426)
  // Cake case. The clickable low tray holds the original sesame bagels (not a remote photograph).
  const caseX=3.328,caseZ=-1.944,cw=.665,cd=1.109
  roundedBoard(staticParts,caseX,1.034,caseZ,cw,cd,.054,.018,C.oakHi)
  for(const x of [caseX-cw/2+.016,caseX+cw/2-.016])for(const z of [caseZ-cd/2+.016,caseZ+cd/2-.016])
    wood(x,1.203,z,.022,.341,.022,C.oakHi)
  wood(caseX,1.385,caseZ,cw,.03,cd,C.oakHi)
  box(glassParts,caseX-cw/2+.009,1.215,caseZ,.01,.319,cd-.06,C.silver)
  box(glassParts,caseX,1.215,caseZ+cd/2-.013,cw-.055,.322,.01,C.silver)
  const pastry=[]
  roundedBoard(pastry,caseX,1.075,caseZ,cw-.079,cd-.08,.018,.018,0x85705b)
  for(const x of [3.187,3.473])for(const z of [-2.235,-1.93,-1.632])bread(pastry,x,1.086,z,.98,x>3.3&&z>-2)
  target(pastry,'commons-bagel-order',()=>controls.cafe('bagel'),2.25)
  // Seat the enamel strips on the aisle face, in front of the 2.895 m lip.
  function counterTag(text,z,w,action){
    box(staticParts,2.887,.933,z,.018,.113,w+.024,C.ink)
    const plate=label(text,2.876,.933,z,w,.097,-PI/2)
    ctx.interact(plate,action,2.25)
  }
  counterTag('芝麻贝果 / BAGEL',caseZ,.69,()=>controls.cafe('bagel'))
  const coffee=[]
  roundedBoard(coffee,3.124,1.017,-2.887,.384,.520,.023,.028,0xaa8664)
  cup(coffee,3.116,1.032,-2.987);cup(coffee,3.116,1.032,-2.792)
  target(coffee,'commons-coffee-order',()=>controls.cafe('coffee'),2.30)
  counterTag('小杯咖啡 / COFFEE',-2.901,.730,()=>controls.cafe('coffee'))
  // Single shared handoff station. Tray is always usable and visually grounded; food iff ordered.
  const pickup=[]
  shade(3.185,1.003,-.496,.62,.80,.49)
  roundedBoard(pickup,3.185,1.019,-.496,.465,.63,.028,.031,0x80908b)
  roundedBoard(pickup,3.185,1.032,-.496,.410,.574,.010,.026,0xa0ada4)
  for(const side of [-1,1]){
    box(pickup,3.185+side*.216,1.039,-.496,.018,.031,.57,0x45665c)
    box(pickup,3.185,1.039,-.496+side*.305,.407,.031,.016,0x45665c)
  }
  const insideTray=target(pickup,'commons-pickup-tray',()=>controls.pickup('inside'),2.35)
  insideTray.material=solid.clone()
  counterTag('取餐 / PICK UP',-.500,.605,()=>controls.pickup('inside'))
  const cp=[],bp=[];cup(cp,3.175,1.039,-.507);bread(bp,3.191,1.039,-.507)
  const servedCoffee=finish(cp,'commons-served-coffee'),servedBagel=finish(bp,'commons-served-bagel')
  servedCoffee.visible=false;servedBagel.visible=false
  // This is the outer face of the same counter, not a second café. Two
  // weighted menu cards and one shallow tray fit the existing timber sill.
  function windowCard(kind,x){
    const y=1.132,z=1.136,w=.353,h=.251,lean=-.226
    const back=kind==='coffee'?0x5e7466:0x8a755d
    box(staticParts,x,.991,1.12,.365,.019,.183,back)
    box(staticParts,x,1.027,1.064,.255,.090,.041,back,-.16)
    box(staticParts,x,y,z-.006,w+.012,h+.010,.011,back,lean)
    const c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(640,454):
      typeof document!=='undefined'?document.createElement('canvas'):null
    if(c){c.width=640;c.height=454}
    const pen=c?.getContext('2d')
    let material
    if(pen){
      const teal='#385951',paper='#f5ecdb',muted='#61716a',coffee=kind==='coffee'
      pen.fillStyle=paper;pen.fillRect(0,0,c.width,c.height)
      pen.fillStyle=coffee?'#486b61':'#ad8057';pen.fillRect(0,0,19,c.height)
      pen.strokeStyle=muted;pen.lineWidth=2;pen.strokeRect(36,21,576,412)
      pen.fillStyle=teal;pen.font='650 37px sans-serif';pen.fillText(coffee?'01 / COFFEE':'02 / BAGEL',70,87)
      pen.translate(0,43)
      pen.fillStyle=coffee?'#d9e2d3':'#ead5b2';pen.beginPath();pen.arc(133,222,61,0,PI*2);pen.fill()
      pen.strokeStyle=teal;pen.lineWidth=8;pen.lineJoin='round';pen.lineCap='round'
      if(coffee){
        pen.beginPath();pen.moveTo(100,208);pen.lineTo(109,251);pen.quadraticCurveTo(129,262,149,251);pen.lineTo(157,208);pen.closePath();pen.stroke()
        pen.beginPath();pen.moveTo(155,213);pen.quadraticCurveTo(183,213,175,231);pen.quadraticCurveTo(169,243,151,242);pen.stroke()
        pen.beginPath();pen.moveTo(95,269);pen.lineTo(164,269);pen.stroke()
      }else{
        pen.beginPath();pen.ellipse(134,226,40,32,-.15,0,PI*2);pen.stroke()
        pen.beginPath();pen.ellipse(134,226,13,9,-.15,0,PI*2);pen.stroke()
        for(const [X,Y] of [[115,207],[148,209],[112,239],[154,245]]){pen.beginPath();pen.moveTo(X,Y);pen.lineTo(X+3,Y+2);pen.stroke()}
      }
      pen.fillStyle=teal;pen.font='720 88px "Noto Sans CJK SC","Microsoft YaHei",sans-serif'
      pen.fillText(coffee?'小杯咖啡':'芝麻贝果',216,255,360)
      const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
      material=new T.MeshBasicMaterial({map})
    }else material=new T.MeshBasicMaterial({color:0xf5ecdb})
    const face=new T.Mesh(new T.PlaneGeometry(w,h),material)
    face.name='commons-window-'+kind;face.position.set(x,y,z+.001);face.rotation.x=lean
    root.add(face);ctx.interact(face,()=>controls.cafe(kind,'street'),2.65)
  }
  windowCard('coffee',3.201)
  windowCard('bagel',3.609)
  const outerTray=[],trayX=4.039,trayZ=1.118
  for(const card of [3.201,3.609])shade(card,.982,1.12,.485,.267,.56)
  shade(trayX,.982,trayZ,.483,.317,.58)
  roundedBoard(outerTray,trayX,.995,trayZ,.409,.277,.023,.031,0x55706a)
  roundedBoard(outerTray,trayX,1.010,trayZ,.365,.226,.011,.027,0x859b90)
  for(const side of [-1,1])box(outerTray,trayX+side*.192,1.019,trayZ,.014,.025,.216,0x45665c)
  box(outerTray,trayX,1.019,trayZ-.127,.356,.025,.014,0x45665c)
  roundedBoard(outerTray,trayX+.009,1.018,trayZ-.004,.298,.207,.006,.009,0xe8cea2)
  box(outerTray,trayX+.132,1.021,trayZ-.005,.011,.002,.19,C.seal)
  box(outerTray,trayX,1.019,1.247,.343,.037,.013,0x485f59)
  const windowTray=target(outerTray,'commons-window-pickup',()=>controls.pickup('street'),2.65)
  windowTray.material=solid.clone()
  label('取餐 / PICK UP',trayX,1.018,1.255,.327,.035,0,'#485f59','#fcf5e3')
  const wc=[],wb=[]
  cup(wc,trayX+.014,1.021,trayZ-.011)
  bread(wb,trayX+.005,1.021,trayZ-.006,.93)
  const windowCoffee=finish(wc,'commons-window-served-coffee'),windowBagel=finish(wb,'commons-window-served-bagel')
  windowCoffee.visible=false;windowBagel.visible=false
  // One target per tray. Only extend its hit surface to a serving that
  // is actually on this tray. The host still checks range and line of sight.
  function includeServing(tray,coffee,bagel=null){
    const cast=tray.raycast
    tray.raycast=function(ray,hits){
      cast.call(this,ray,hits)
      const serving=coffee.visible?coffee:bagel?.visible?bagel:null
      if(!serving)return
      const start=hits.length
      serving.raycast(ray,hits)
      for(let i=start;i<hits.length;i++)hits[i].object=this
    }
  }
  includeServing(insideTray,servedCoffee,servedBagel)
  includeServing(windowTray,windowCoffee,windowBagel)
  // Outside window stack of paper cups hints at the coffee corner without another order point.
  for(const [x,z,qty] of [[3.89,.218,5],[3.69,.243,3]]){
    const replace=z>.23
    cylinder(staticParts,x,1.068,z,.060,.042,.132,replace?0xe4dac5:0x5c897f,18)
    for(let i=0;i<qty;i++){
      const yy=1.132+i*.016
      cylinder(staticParts,x,yy,z,.060,.058,.021,replace?0xe4dac5:0x5c897f,18)
      ring(staticParts,x,yy+.010,z,.059,.0029,0xf0eddb,PI/2,20)
    }
    cylinder(staticParts,x,1.140+(qty-1)*.016,z,.054,.054,.003,replace?0xbba788:0x395853,18)
  }
  // Spun tongs rest on the shallow prep dish. A folded kraft gusset
  // catches the light next to the cup stack on the inner counter.
  shade(4.062,1.003,.271,.294,.274,.52)
  wood(4.06,1.012,.271,.232,.021,.196,0xb0815d)
  box(staticParts,4.06,1.158,.271,.173,.272,.11,0xc59962)
  for(const side of [-1,1]){
    box(staticParts,4.06+side*.079,1.154,.328,.014,.254,.005,0xa4744b)
    box(staticParts,4.06,1.321,.271+side*.026,.173,.081,.006,0xe2b578,side*-.75)
  }
  box(staticParts,4.06,1.358,.283,.181,.031,.014,0xe9c087,-.21)
  box(staticParts,4.06,1.34,.296,.039,.061,.006,C.seal)
  box(staticParts,4.06,1.325,.3,.023,.01,.003,C.chalk)
  roundedBoard(staticParts,3.903,1.018,-.033,.276,.206,.025,.022,0xbe9a72)
  for(let i=0;i<7;i++)box(staticParts,3.907,1.041+i*.004,-.031,.212,.004,.147,i%2?0xebdec1:0xdfd6bb,0,(i%3-1)*.06,0)
  shade(3.23,1.003,-1.085,.425,.46,.42)
  roundedBoard(staticParts,3.23,1.019,-1.085,.30,.357,.031,.035,0x738280)
  roundedBoard(staticParts,3.23,1.035,-1.085,.261,.32,.007,.024,0xd8c4a1)
  shade(3.23,1.040,-1.085,.17,.316,.53)
  tube(staticParts,[[3.177,1.05,-.968],[3.212,1.059,-1.18],[3.23,1.059,-1.218],
    [3.248,1.059,-1.18],[3.283,1.05,-.968]],.008,0xafbabd,22)
  for(const side of [-1,1]){
    const x=3.23+side*.052
    bake(staticParts,new RoundedBoxGeometry(.024,.014,.078,2,.006),x,1.048,-.982,0xe4e8e3,0,side*.16)
  }
  for(const x of [3.187,3.473])for(const z of [-2.235,-1.93,-1.632])shade(x,1.085,z,.276,.272,.67)
  for(const z of [-2.987,-2.792])shade(3.116,1.030,z,.158,.158,.63)
  shade(-2.58,.511,.62,.57,.343,.5)
  shade(-.58,.930,-4.983,1.18,.529,.37)
  const oak=oakMaterial()
  ctx.lighting?.finish?.(oak,'wood',spots)
  finish(veneer,'commons-oak',oak)
  const contacts=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false})
  finish(shadows.splice(0),'commons-contact',contacts)
  function foodShadow(x,y,z){
    shade(x,y,z,.173,.164,.64)
    return finish(shadows.splice(0),'commons-serving-shadow',contacts)
  }
  const outdoorShade=foodShadow(trayX+.01,1.022,trayZ)
  const indoorShade=foodShadow(3.18,1.038,-.5)
  finish(staticParts,'commons-carpentry-and-hardware')
  finish(glassParts,'commons-case-glass',glass)
  let folded=null,servedKey=null
  function getHandModel(key,state){
    if(!['coffee','bagel','bag','wet','dry','parcel'].includes(key))return null
    const p=[],group=new T.Group();group.name='ishishiro-held-'+key
    if(key==='coffee')cup(p,0,-.074,0,state.bites)
    else if(key==='bagel')bread(p,0,-.034,0,1,state.bites===1,true)
    else {
      basket(p,0,-.218,0,key)
      bagPrint(group,0,-.038,0)
      group.scale.setScalar(.295)
    }
    const g=mergeGeometries(p,false);for(const part of p)part.dispose()
    const model=new T.Mesh(g,solid)
    if(key==='coffee'||key==='bagel')model.material=solid.clone()
    else canvasCloth(model)
    group.add(model);return group
  }
  return {getHandModel,update(frame,state){
    updateMachineBoard(state)
    matTarget.material.color.setHex(state.hand==='dry'?0xafffe2:0xffffff)
    if(folded!==null&&state.folded>folded)foldTime=0
    folded=state.folded
    const wasFolding=foldTime<1
    if(wasFolding){
      foldTime=Math.min(1,foldTime+Math.min(.1,Math.max(0,frame.dt||0))/.94)
      poseCloth(foldTime)
    }
    const nearby=frame.player&&Math.abs(frame.player.x+.59)<1.05&&Math.abs(frame.player.z+4.98)<1.56
    cloth.visible=foldTime<1||(state.hand==='dry'&&!!nearby)
    if(cloth.visible&&!wasFolding)poseCloth(0)
    parcel.visible=awaitingPickup(state)>0&&foldTime>=1
    starter.visible=state.hand!=='bag'
    const served=state.foodStage==='served'?state.food:null
    const street=state.foodCounter==='street'
    const key=served?(street?'street/':'inside/')+served:'empty'
    if(servedKey!==key){
      servedKey=key
      windowTray.material.color.setHex(served&&street?0xafffdb:0xffffff)
      insideTray.material.color.setHex(served&&!street?0xafffdb:0xffffff)
      outdoorShade.visible=!!served&&street;indoorShade.visible=!!served&&!street
      servedCoffee.visible=!street&&served==='coffee';servedBagel.visible=!street&&served==='bagel'
      windowCoffee.visible=street&&served==='coffee';windowBagel.visible=street&&served==='bagel'
    }
  }}
}
