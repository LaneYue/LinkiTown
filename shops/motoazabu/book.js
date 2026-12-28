// Shared, original reading props for R5 lounge and R7 bedrooms.
// All controls are real scene meshes; the host owns input, carry view and
// rest camera. The open pages are one object, never a duplicate held book.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const PI=Math.PI
const C={paper:0xf1e7d3,edge:0xc4b49a,ink:0x26332f,leather:0x755649,brass:0xb19a68}

function box(parent,name,x,y,z,w,h,d,color){
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color}))
  m.name=name;m.position.set(x,y,z);parent.add(m);return m
}
function text(ctx,parent,name,str,x,y,z,w,h,{bg='#f1e7d3',fg='#293b36',rotate=0}={}){
  const p=ctx.sign(str,x,y,z,w,h,{bg,fg})
  p.name=name;p.rotation.x=rotate;parent.add(p);return p
}
function line(parent,x1,y1,x2,y2,z,col=0x536760,t=.002){
  const q=box(parent,'original-book-line',(x1+x2)/2,(y1+y2)/2,z,Math.hypot(x2-x1,y2-y1),t,.001,col)
  q.rotation.z=Math.atan2(y2-y1,x2-x1)
}
// An illustration is rigid ink on one page, not an independently selectable
// building, stroke, leaf or lit window. Bake its original linear colours into
// one draw without flattening page text, click surfaces or separate spreads.
function batchInk(sheet,material){
  const parts=[]
  for(const o of sheet.children.slice()){
    o.updateMatrix()
    const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrix)
    const p=g.attributes.position, rgb=new Float32Array(3*p.count)
    const c=o.material.color
    for(let j=0;j<rgb.length;j+=3){rgb[j]=c.r;rgb[j+1]=c.g;rgb[j+2]=c.b}
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    sheet.remove(o);o.geometry.dispose();o.material.dispose();parts.push(g)
  }
  if(!parts.length)return
  const geometry=mergeGeometries(parts);for(const g of parts)g.dispose()
  const mesh=new T.Mesh(geometry,material);mesh.name='book-printed-illustration';sheet.add(mesh)
}
function art(parent,type,cx,cy,z,w,h,seed){
  const px=(u)=>cx+w*u,py=(v)=>cy+h*v
  box(parent,'book-illustration-mat',cx,cy,z,w,h,.0015,type==='city'?0xc0cdd1:0xd9cbac)
  if(type==='house'){
    const ink=0x516864
    for(const [a,b,c,d] of [[-.38,-.25,.38,-.25],[-.38,-.25,-.38,.16],[-.38,.16,.08,.16],[.08,.16,.08,.35],[.08,.35,.38,.35],[.38,.35,.38,-.25],[-.11,-.25,-.11,.16],[.16,-.25,.16,.12]])line(parent,px(a),py(b),px(c),py(d),z+.002,ink,.0022)
    for(let i=0;i<6;i++){const y=py(-.20+i*.065);line(parent,px(.18),y,px(.35),y,z+.002,0x957a54,.001)}
    box(parent,'book-drawing-courtyard',px(.24),py(.245),z+.002,w*.18,h*.16,.001,0x849b73)
    for(let i=0;i<3;i++)line(parent,px(-.34),py(-.35+i*.034),px(.34),py(-.35+i*.034),z+.003,0xbaa385,.0012)
  }else if(type==='garden'){
    for(let k=0;k<5;k++){const x=px(-.32+k*.16),y=py(-.29),H=h*(.25+((k+seed)%4)*.05);line(parent,x,y,x+w*.04,y+H,z+.003,0x74644a,.0025)
      for(let j=0;j<3;j++){const leaf=new T.Mesh(new T.CircleGeometry(.012+((k+seed)%3)*.003,9),new T.MeshBasicMaterial({color:[0x76845b,0x8c7658,0x54715d][(k+j)%3]}))
        leaf.scale.set(1.15,.75,1);leaf.position.set(x+(j-1)*.010,y+H+j*.006,z+.003);parent.add(leaf)}
    }
    line(parent,px(-.4),py(-.3),px(.4),py(-.3),z+.003,0x7e755f,.002)
    for(let i=0;i<4;i++)box(parent,'sketch-stone',px(-.3+i*.19),py(-.39),z+.002,w*.10,h*.038,.001,0x9d9686)
  }else if(type==='city'){
    box(parent,'book-rain-street',cx,py(-.33),z+.002,w,h*.25,.001,0x778b91)
    for(let i=0;i<5;i++){
      const x=px(-.37+i*.18),H=h*(.42+.07*((i+seed)%4))
      box(parent,'book-city-building',x,py(-.19)+H/2,z+.003,w*.15,H,.001,0x536b72+i*0x030200)
      for(let j=0;j<3;j++)box(parent,'book-window',x,py(-.10)+j*.012,z+.004,w*.054,h*.025,.001,0xe2b87e)
    }
    for(let i=0;i<10;i++){const x=px(-.44+(i*.097)%1*.88);line(parent,x,py(.42),x-.005,py(.31),z+.004,0xa0b1bc,.0007)}
  }else{
    for(let i=0;i<7;i++){const angle=(i+seed)*.45,sz=w*(.12+i*.045);const q=box(parent,'book-abstract',cx+.012*Math.cos(angle),cy+.012*Math.sin(angle),z+.002+i*.00012,sz,sz*.55,.001,[0x8da49c,0xbda379,0x667b77,0x8b695d][i%4]);q.rotation.z=angle}
  }
}

export function createReadableBook(ctx,carry,{id,title,subtitle='',home,yaw=0,color=0x53615a,size=[.16,.21],pages=[]}){
  if(!id||!title||!home?.length||!pages.length)throw Error('invalid readable residence book')
  const [w,h]=size,root=ctx.root
  const homeBook=new T.Group();homeBook.name='book-home-'+id;homeBook.position.set(...home);homeBook.rotation.y=yaw;root.add(homeBook)
  const paper=box(homeBook,'book-paper-'+id,0,.013,0,w-.009,.020,h-.007,C.paper)
  const cover=box(homeBook,'book-cover-'+id,0,.027,0,w,.009,h,color)
  box(homeBook,'book-bottom-cover-'+id,0,.004,0,w,.006,h,color)
  box(homeBook,'book-spine-'+id,-w/2+.004,.014,0,.010,.024,h,color)
  text(ctx,homeBook,'book-cover-title-'+id,title,0,.032,-h*.14,w*.86,h*.22,{rotate:-PI/2,bg:'#384e49',fg:'#ede2c6'})
  if(subtitle)text(ctx,homeBook,'book-cover-subtitle-'+id,subtitle,0,.032,h*.14,w*.80,h*.12,{rotate:-PI/2,bg:'#384e49',fg:'#e5cfa4'})
  const tray=box(root,'book-return-'+id,home[0],home[1]+.004,home[2],w+.008,.008,h+.008,0x8f765a)
  tray.rotation.y=yaw // visible at mount for registration; first update gates it

  const held=new T.Group();held.name='book-held-'+id;held.position.set(.18,-.165,-.42);held.rotation.x=-.04;held.rotation.z=-.10
  box(held,'book-held-paper',0,0,0,w-.008,h-.008,.019,C.paper)
  box(held,'book-held-cover',0,0,.014,w,h,.007,color)
  box(held,'book-held-back',0,0,-.014,w,h,.007,color)
  text(ctx,held,'book-held-title',title,0,.018,.019,w*.86,h*.23,{bg:'#384e49',fg:'#ede2c6'})

  const open=new T.Group();open.name='book-open-'+id;open.userData.moving=true;root.add(open);open.position.set(home[0],home[1]+.23,home[2])
  const W=.372,H=.272,L=W/2
  box(open,'book-open-cover',0,0,-.018,W+.015,H+.014,.012,color)
  const left=box(open,'book-left-'+id,-L/2,0,-.006,L-.007,H,.017,C.paper)
  const right=box(open,'book-right-'+id,L/2,0,-.006,L-.007,H,.017,C.paper)
  box(open,'book-open-spine',0,0,.006,.009,H,.008,C.edge)
  const sheets=[],ink=new T.MeshBasicMaterial({vertexColors:true})
  for(let i=0;i<pages.length;i++){
    const spec=pages[i],sheet=new T.Group();sheet.name='book-page-spread-'+id+'-'+i;open.add(sheet);sheet.visible=i===0;sheets.push(sheet)
    art(sheet,spec.art??'abstract',-L/2,.023,.009,L*.76,H*.58,i)
    batchInk(sheet,ink)
    text(ctx,sheet,'book-page-figure',spec.figure||subtitle||'月见町日常',-L/2,-.077,.011,L*.84,.025,{})
    text(ctx,sheet,'book-page-heading',spec.heading??String(i+1),L/2,.101,.011,L*.86,.034,{})
    const lines=(spec.lines??[]).slice(0,5)
    for(let j=0;j<lines.length;j++)text(ctx,sheet,'book-page-line',String(lines[j]),L/2,.063-j*.034,.011,L*.88,.027,{})
    text(ctx,sheet,'book-page-number',String(i+1)+' / '+pages.length,L/2,-.101,.011,L*.54,.020,{})
  }
  text(ctx,open,'book-previous-hint','‹ 上一页',-L/2,-.118,.017,L*.65,.023,{bg:'#d9d1be'})
  text(ctx,open,'book-next-hint','下一页 ›',L/2,-.118,.017,L*.65,.023,{bg:'#d9d1be'})
  const close=box(open,'book-close-'+id,0,.157,.007,.102,.037,.012,0x6b5545)
  text(ctx,open,'book-close-label','合上',0,.157,.014,.100,.032,{bg:'#6b5545',fg:'#f4e5ca'})

  const sampledView={eye:new T.Vector3(),direction:new T.Vector3()}
  let page=0,reading=false,lastView=null,openEye=null,ownTaken=false
  function draw(){
    sheets.forEach((g,i)=>g.visible=i===page)
    const spec=pages[page]
    ctx.say('《'+title+'》 '+(page+1)+'/'+pages.length+' · '+(spec.heading??'')+'  '+(spec.lines??[]).join(' ').slice(0,49))
  }
  function shut(announce=true){
    if(!reading)return
    reading=false;openEye=null;open.visible=false;held.visible=true
    item.label='打开'+title;tray.visible=carry.isHeld(item)
    if(announce)ctx.say('合上了《'+title+'》。回原书位点击底托放回。')
  }
  const item={id:'book-'+id,kind:'book',title,label:'打开'+title,model:held,use(){
    if(!carry.isHeld(item))return
    if(reading){shut();return}
    if(!lastView){ctx.say('回到住宅内再打开画册。');return}
    reading=true;open.visible=true;held.visible=false;tray.visible=false;item.label='合上'+title
    openEye=lastView.eye.clone();sync(lastView);draw()
  }}
  function sync(view){
    const eye=view.eye,D=view.direction.clone().normalize()
    const H=new T.Vector3(D.x,0,D.z);if(H.lengthSq()<.04)H.set(0,0,-1);H.normalize()
    const vertical=Math.max(-.77,Math.min(.63,D.y));D.copy(H).multiplyScalar(Math.sqrt(1-vertical*vertical));D.y=vertical
    // Public frame.view is the actual walking/rest eye, in plot coordinates.
    // Hold pages just ahead of it, beneath eye line, no camera parenting.
    open.position.copy(eye).addScaledVector(D,.59);open.position.y-=.055
    open.position.x=Math.max(-5.73,Math.min(21.73,open.position.x));open.position.z=Math.max(-5.72,Math.min(2.2,open.position.z));open.position.y=Math.max(.36,Math.min(8.08,open.position.y))
    open.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(eye,open.position,new T.Vector3(0,1,0)))
  }
  function take(){
    if(!carry.take(item)){ctx.say('你手里已有物品，请先放回。');return}
    ownTaken=true;homeBook.visible=false;tray.visible=true
    ctx.say('拿起了《'+title+'》。按 F 打开；点击左/右页翻阅。')
  }
  function putBack(){
    if(!carry.isHeld(item)||reading){ctx.say('请先合上并拿着这本书，再放回原位。');return}
    if(carry.release(item)){
      ownTaken=false;homeBook.visible=true;tray.visible=false;held.visible=true;page=0
      ctx.say('将《'+title+'》放回原处。')
    }
  }
  function turn(dir){if(!reading||!carry.isHeld(item))return;const n=page+dir
    if(n<0||n>=pages.length){ctx.say(n<0?'已经是第一页。':'已经是最后一页。');return}
    page=n;draw()
  }
  // Host requires registered meshes visible at mount. Raycast predicates
  // suppress inactive page/return targets before the very first update.
  function pickWhen(mesh,allow){const cast=mesh.raycast;mesh.raycast=function(r,h){if(allow())cast.call(this,r,h)}}
  pickWhen(tray,()=>ownTaken&&!reading&&carry.isHeld(item))
  for(const mesh of [left,right,close])pickWhen(mesh,()=>reading&&carry.isHeld(item))
  ctx.interact(cover,take,2.8);ctx.interact(tray,putBack,2.8)
  ctx.interact(left,()=>turn(-1),1.5);ctx.interact(right,()=>turn(1),1.5);ctx.interact(close,()=>shut(),1.5)
  ctx.lighting?.markShadow?.(open,{cast:false,receive:false,dynamic:true})
  // All targets and their parents must remain visible through the host's
  // synchronous end-of-mount validation. A zero-size resting pose prevents
  // an unrendered spread flashing before the first update/browser paint.
  open.scale.setScalar(0);tray.scale.setScalar(0)
  let restingPoseReady=false
  function initRestingPose(){
    if(restingPoseReady||ctx.signal?.aborted)return
    restingPoseReady=true
    open.visible=reading;tray.visible=ownTaken&&!reading&&carry.isHeld(item)
    open.scale.setScalar(1);tray.scale.setScalar(1)
  }
  queueMicrotask(initRestingPose)
  ctx.onDispose(()=>held.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}}))
  return {item,get reading(){return reading},get page(){return page},update(p,dt,resting,view){
    initRestingPose()
    if(view){sampledView.eye.copy(view.eye);sampledView.direction.copy(view.direction);lastView=sampledView}
    else lastView=null
    if(reading&&(!lastView||!carry.isHeld(item)||lastView.eye.distanceTo(openEye)>.27))shut(false)
    // While reading the book stays in the opening pose. Turning the head
    // then permits real left/right crosshair picking; it never chases the
    // crosshair. Standing or walking appreciably closes it back in hand.
    open.visible=reading
    tray.visible=ownTaken&&!reading&&carry.isHeld(item)
  }}
}
