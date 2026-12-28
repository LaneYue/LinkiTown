import {createPracticalSpill} from './finish-details.js'
// Three bedrooms, the bow reading nook and the washitsu. All interactions
// belong to the public mounted shop; host owns feet, the camera and input.
import * as T from 'three'
import {BEDS} from './sleep-details.js'
import {shelfLettering} from './shelf-lettering.js'
import {roomCraft} from './room-craft.js'
import {teaRoom} from './tea-room.js'
import {createReadableBook} from './book.js'
export {BEDROOM_DEFAULTS} from './sleep-details.js'

const gold=0xaa855c,cedar=0xa98567,dark=0x5b5042,cream=0xe6d9c2
const approach=(v,w,dt,s=2)=>v<w?Math.min(w,v+s*dt):Math.max(w,v-s*dt)
const smooth=t=>t*t*(3-2*t)
const sha={masterDrapes:'主卧亚麻帘',westDrapes:'西卧纱帘',bayDrapes:'弧窗纱帘'}

// Actual 2.16m east glazing is the sash's opening. The south paper panel
// is a wall-backed artwork, not a fictional doorway through the bedroom.
function shoji(ctx,k,root){
  const {group,box,rnd,bind,batch}=k
  const z0=-4.97,z1=-2.86,w=(z1-z0)/2+.03,center=(z0+z1)/2
  const rig=group(root,7.18,4.002,center,'r7-window-shoji')
  for(const dy of [.018,1.90])box(rig,0,dy,0,.143,.037,z1-z0+.07,cedar,'wood')
  function leaf(x,z,sliding){
    const g=group(rig,x,0,z,sliding?'r7-shoji-slider':'r7-shoji-fixed')
    if(sliding)g.userData.moving=true
    box(g,0,.963,0,.016,1.855,w-.027,0xe5dfcf,'fabric')
    for(const s of [-1,1])box(g,0,.96,s*(w/2-.018),.048,1.88,.038,cedar,'wood')
    for(const y of [.055,.31,.68,1.04,1.42,1.86])box(g,-.018,y,0,.034,y===.055||y===1.86?.052:.014,w,cedar,'wood')
    for(const s of [-1,1])box(g,-.017,.959,s*w*.168,.029,1.80,.014,cedar,'wood')
    if(sliding){
      const pull=rnd(g,-.031,.885,-w*.34,.016,.143,.041,.007,dark,'iron')
      bind(pull,'shoji-pull',()=>{target=1-target;ctx.say(target?'障子滑向一侧，露出玻璃窗。':'合上障子，纸面柔化了窗光。')},2.7,[[-.022,-.115,-.096],[.024,.115,.096]])
    }
    batch(g);return g
  }
  leaf(.024,-(z1-z0)/4,false)
  const slide=leaf(-.033,(z1-z0)/4,true),closed=slide.position.z
  let target=0,run=0
  batch(rig)
  return dt=>{const v=approach(run,target,dt,1.35);if(v!==run){run=v;slide.position.z=closed-smooth(run)*(z1-z0)/2}}
}

export function createBedrooms(ctx,settings,change,carry){
  const k=roomCraft(ctx),{group,mesh,box,rnd,cylinder,lathe,tube,batch,bind}=k
  const layer=group(ctx.root,0,0,0,'r7-private-rooms')
  const detailLOD=new T.LOD(),lodDistance=28
  detailLOD.name='r7-interior-LOD';detailLOD.position.set(5,3,-1.8);layer.position.copy(detailLOD.position).negate()
  ctx.root.add(detailLOD);detailLOD.addLevel(layer,0);const distant=group(null);detailLOD.addLevel(distant,lodDistance,.1);distant.visible=false
  layer.userData.moving=true // interior small dynamic pieces do not bake sun-map updates
  shelfLettering(layer)
  const steppers=[],books=[]
  let restingHere=null
  const seat=(obj,id,name,eye,look,bounds,range=2.7)=>{
    const enabled=()=>!ctx.resting||(!carry.current&&restingHere===id)
    bind(obj,'rest-'+id,()=>{
      if(ctx.resting&&restingHere!==id)return
      if(ctx.resting){ctx.rest(eye,look);restingHere=null;return}
      if(ctx.rest(eye,look)){restingHere=id;ctx.say(name+'。可转头环顾，按 Q 或走动回到刚才的位置。')}
      else ctx.say('走近一些，站在床边或座垫旁再试。')
    },range,bounds,enabled)
  }
  for(const {id,x,y,z,w,eye,look,name} of BEDS){
    seat(ctx.root.getObjectByName('whole-bed-'+id),'bed-'+id,name+' · 靠枕躺卧',eye,look)
  }
  seat(ctx.root.getObjectByName('whole-bow'),'bow','弧窗长凳 · 月见丘街景',[4.53,4.57,1.53],[4.58,4.53,2.43])
  seat(ctx.root.getObjectByName('whole-alcove'),'alcove','和室沙发',[5.45,4.53,-4.94],[6.96,4.34,-3.51])
  for(const [id,x,c] of [['west',5.075,0x8e917e],['east',6.614,0x8d8175]]){
    const cushion=rnd(layer,x,3.361,-3.44,.55,.117,.544,.053,c,'fabric')
    for(const s of [-1,1])box(layer,x,3.359,-3.44+s*.262,.456,.006,.009,0xb5a78b,'fabric')
    for(let j=0;j<2;j++)cylinder(layer,x+(j-.5)*.025,3.42,-3.44,.005,.005,.003,0x777e6b,'fabric',7)
    seat(cushion,'zabuton-'+id,'和室坐垫 · '+(id==='west'?'西座':'东座'),[x,4.136,-3.44],[5.84,3.816,-3.44],[[-.268,-.053,-.268],[.268,.065,.268]])
  }

  function lamp(x,y,z,key,label,h=.4,scale=1){
    const fixture=group(layer,x,y,z,'r7-light-'+key),r=.14*scale
    lathe(fixture,0,0,0,[[0,0],[r*.53,0],[r*.61,.012],[r*.53,.04],[r*.18,.044]],dark,'iron')
    cylinder(fixture,0,h*.48,0,.012,.015,h*.93,gold,'iron')
    let shade=lathe(fixture,0,h*.72,0,[[r,.004],[r,0],[r*.73,r*1.22],[r*.66,r*1.24],[r*.69,r*1.16],[r*.94,.013]],cream,'fabric',24)
    // Unique material: switching the right lamp cannot change the left lamp.
    shade.material=shade.material.clone()
    bind(shade,'light-'+key,()=>{change(key,!settings[key]);ctx.say(label+(settings[key]?'已开。':'已关。'))},2.55,[[-r-.045,-.098,-r-.035],[r+.045,r*1.3+.032,r+.035]])
    for(const f of [[.006,1],[r*1.18,.73]])lathe(fixture,0,h*.72+f[0],0,[[r*f[1],0],[r*f[1],.006],[r*f[1]-.004,.008]],gold,'iron',24)
    const glow=cylinder(fixture,0,h*.72+.01,0,r*.88,r*.88,.007,0xffcf89,'glow',20);glow.userData.animated=true
    batch(fixture);let previous
    const pool=createPracticalSpill(ctx,key+'-table',x,y+.006,z,.80*scale,.72*scale)
    const behind={bedside:-2.574,masterRightLit:-2.574,westBedLit:-2.564,bayBedLit:-2.153}[key]
    const wall=behind!==undefined?createPracticalSpill(ctx,key+'-wall',x,y+h*.62,behind,.85*scale,1.12*scale,true):null
    const sync=()=>{const on=settings[key]!==false;if(on===previous)return;previous=on;shade.material.color.setHex(on?0xffdda1:0x8b8273);glow.visible=on;pool.set(on);wall?.set(on)}
    sync();steppers.push(sync)
  }
  function nightstand(x,y,z,w,key,title){
    const cabinet=group(layer,x,y,z,'r7-stand-'+key),h=.46,d=.46
    // Open-front carcase: pull a real box into the room to see its base and
    // contents, rather than translating the pattern of a painted drawer.
    for(const side of [-1,1])box(cabinet,side*(w/2-.017),h*.53,0,.034,h*.88,d,cedar,'wood')
    for(const yy of [.085,h])rnd(cabinet,0,yy,0,w+.02,.037,d+.013,.006,cedar,'wood')
    box(cabinet,0,h*.53,-d*.46,w-.05,h*.77,.026,0x7b654e,'wood')
    for(const sx of [-1,1])for(const sz of [-1,1])box(cabinet,sx*w*.37,.044,sz*d*.38,.035,.088,.035,dark,'wood')
    ctx.cuboid(x,y+h*.5,z,w,h,d,{blocksSight:false})
    const drawer=group(cabinet,0,.12,0,'r7-drawer-travel-'+key)
    const face=rnd(drawer,0,.159,d*.47,w-.051,.281,.024,.006,0xb29473,'wood')
    rnd(drawer,0,.197,d*.51,.115,.018,.022,.004,0x74614b,'iron')
    box(drawer,0,.035,.008,w-.089,.023,d-.09,0xb8a484,'wood')
    for(const s of [-1,1])box(drawer,s*(w*.5-.05),.082,.012,.019,.115,d-.085,0xbda98a,'wood')
    box(drawer,0,.081,-d*.342,w-.083,.111,.02,0xbda98a,'wood')
    const card=rnd(drawer,-w*.11,.063,d*.03,.138,.021,.095,.004,0x818477,'fabric');card.rotation.y=.15
    let yes=false,q=0
    bind(face,'drawer-'+key,()=>{yes=!yes;ctx.say(title+(yes?'抽开了，里面收着叠好的布和旧便笺。':'已推回。'))})
    batch(cabinet);batch(drawer)
    steppers.push(dt=>{const v=approach(q,+yes,dt,2.5);if(v!==q){q=v;drawer.position.z=.193*smooth(v)}})
    lamp(x,y+h+.022,z-.025,key,title+'灯',.41)
  }
  nightstand(13.55,.091,-2.146,.47,'bedside','主卧左床头')
  nightstand(16.19,.091,-2.146,.47,'masterRightLit','主卧右床头')
  nightstand(-3.48,3.302,-2.15,.37,'westBedLit','西卧床头')
  // Outside the arch sweep and behind its head jamb, never in the 74cm aisle.
  nightstand(5.03,3.302,-1.925,.35,'bayBedLit','弧窗卧床头')
  lamp(-2.74,4.09,.48,'westDeskLit','西卧书桌灯',.405,.86)
  lamp(3.30,3.318,1.21,'bowLit','弧窗阅读灯',.99,1.16)

  function wardrobe(x,y,z,w,h,d,yaw,id){
    const g=group(layer,x,y,z,'r7-armoire-'+id);g.rotation.y=yaw
    const v=new T.Vector3(0,0,1).applyEuler(g.rotation)
    const side=Math.abs(v.x)>.5
    if(id!=='master')ctx.cuboid(x,y+h/2,z,side?d:w,h,side?w:d,{blocksSight:false})
    box(g,0,h*.52,-d*.47,w-.032,h*.938,.028,0x856c51,'wood')
    for(const s of [-1,1])box(g,s*(w/2-.014),h*.5,0,.027,h,d,cedar,'wood')
    // Leave both runners clear along the full height of the wardrobe.
    const frontZ=d/2-.016,rearZ=frontZ-.052
    const innerZ=rearZ-.019,backZ=-d*.47+.014
    for(const yy of [.052,h-.027])box(g,0,yy,0,w,.038,d,cedar,'wood')
    for(const yy of [h*.83,h*.19])box(g,0,yy,(innerZ+backZ)/2,w-.054,.038,innerZ-backZ,cedar,'wood')
    for(const i of [-1,1])rnd(g,i*w*.22,h*.89,-d*.10,w*.23,.11,d*.53,.025,i===1?0xb1ad9d:0x999c89,'fabric')
    const rod=cylinder(g,0,h*.769,-.036,.012,.012,w-.048,gold,'iron');rod.rotation.z=Math.PI/2
    const count=id==='master'?10:4
    for(let j=0;j<count;j++){
      const xx=(j/(count-1)-.5)*w*.72,hanger=group(g,xx,h*.769,-.036)
      hanger.rotation.y=d<.4?.71+j*.025:.96+(j%3)*.11
      tube(hanger,[[.01,.02,0],[.028,.01,0],[.017,-.015,0],[0,-.023,0],[0,-.052,0]],.003,0x8d826e,'iron',7)
      tube(hanger,[[0,-.046,0],[-.105,-.107,0],[0,-.115,0],[.105,-.107,0],[0,-.046,0]],.006,cedar,'wood',8)
      const dye=[0x687b76,0xab977e,0x52596a,0xe0ceaa,0x977464][j%5]
      const length=.46+(j%3)*.055
      for(const side of [0,-1,1]){
        const geo=new T.PlaneGeometry(1,1,22,15),a=geo.attributes.position
        for(let i=0;i<a.count;i++){
          const t=.5-a.getY(i),theta=(a.getX(i)+.5)*Math.PI*2
          const fold=.0038*Math.sin(7*theta+t+j)*t+.002*Math.sin(theta*4+j)
          const radius=side?.031-.009*t:.036+.066*Math.min(1,t*7)-.011*Math.sin(t*Math.PI)
          const x=side*(.088+.044*t)+(radius+fold)*Math.cos(theta)
          const y=side?-.098-t*length*.73:-.049-t*length-.013*Math.cos(theta*2)*t
          a.setXYZ(i,x,y,((side?.021:.034)+fold)*Math.sin(theta)+.005*Math.sin(t*6+j))
        }
        geo.computeVertexNormals()
        const part=mesh(hanger,geo,dye,0,0,0,'fabric')
        part.material.side=T.DoubleSide
      }
      for(const s of [-1,1])tube(hanger,[[s*.034,-.052,0],[s*.042,-.092,.032],[0,-.115,.036]],.005,0xe0d6c3,'fabric',7)
      tube(hanger,[[0,-.113,.035],[0,-.26,.035],[0,-.048-length,.034]],.002,dye,'fabric',8)
      hanger.updateWorldMatrix(true,true)
      for(const piece of [...hanger.children])g.attach(piece)
      g.remove(hanger)
    }
    // Pair of overlapping bypass leaves: no hinge sweeps into the bedside aisle.
    const leafWidth=w*.506
    function door(cx,zz,active){
      const leaf=group(g,cx,.082,zz)
      const panel=rnd(leaf,0,(h-.134)/2,0,leafWidth,h-.134,.029,.005,active?0xaf957c:0xaa9178,'wood')
      for(const s of [-1,1])box(leaf,s*(leafWidth/2-.016),(h-.134)/2,.017,.018,h-.138,.015,0x957a5e,'wood')
      for(let j=1;j<=4;j++)box(leaf,-leafWidth/2+j*leafWidth/5,(h-.134)/2,.018,.003,h-.2,.009,0x9e866c,'wood')
      const finger=rnd(leaf,-leafWidth*.3,h*.448,.022,.036,.16,.016,.008,dark,'iron')
      if(active)bind(finger,'wardrobe-'+id,()=>{open=!open;ctx.say(open?'推开衣柜，衣物挂在木衣架上。':'衣柜已合上。')},2.5,
        [[-Math.min(.16,leafWidth*.13),-.24,-.025],[Math.min(.19,leafWidth*.22),.24,.035]])
      batch(leaf);return leaf
    }
    door(w*.247,rearZ,false);const front=door(-w*.247,frontZ,true)
    let open=false,q=0
    steppers.push(dt=>{const v=approach(q,+open,dt,1.6);if(v!==q){q=v;front.position.x=-w*.247+w*.487*smooth(v)}})
    batch(g)
  }
  wardrobe(14.91,.081,-5.09,2.62,2.61,.64,0,'master')
  wardrobe(-2.39,3.302,-1.94,.84,2.20,.34,-Math.PI/2,'west')
  wardrobe(7.04,3.302,.53,.70,2.08,.34,-Math.PI/2,'bay')

  // Pleat positions are reevaluated only during travel, not redrawn every
  // frame. At full gather the fibres keep real thickness at the two jambs.
  function curtain(key,x,z,y,H,w,curve=null){
    const g=group(layer,0,0,0,'r7-drapery-'+key),parts=[]
    let q=settings[key]===false?0:1
    const at=(u,inset=0)=>{
      if(!curve)return [x+(u-.5)*w,z+inset]
      const a=(u*2-1)*curve.a,r=curve.r+inset
      return [x+r*Math.sin(a),curve.cz+r*Math.cos(a)]
    }
    for(const s of [-1,1]){
      const geom=new T.PlaneGeometry(1,1,44,5)
      const pg=mesh(g,geom,0xdfd5c2,0,0,0,'fabric')
      pg.material=pg.material.clone();pg.material.transparent=true;pg.material.opacity=.81;pg.material.depthWrite=false;pg.userData.animated=true
      parts.push({s,geom})
    }
    function draw(){
      for(const {s,geom} of parts){
        const p=geom.attributes.position,N=45
        for(let j=0;j<6;j++)for(let i=0;i<N;i++){
          const u=i/44,v=j/5,f=s===-1?u:1-u
          const span=.495*(1-q)+(.068+(curve ? .018 : 0))*q
          const u0=s===-1?.012+f*span:.988-f*span
          const t=f*Math.PI*12+.5*Math.cos(v*4)
          const [xx,zz]=at(u0,.033*Math.sin(t)+.009*Math.cos(t*1.5+v))
          p.setXYZ(i+j*N,xx,y+(1-v)*H+.011*v*Math.cos(t),zz)
        }
        p.needsUpdate=true;geom.computeVertexNormals();geom.computeBoundingSphere();geom.computeBoundingBox()
      }
    }draw()
    const [px,pz]=at(.08,-.075)
    cylinder(g,px,y+.42*H,pz,.007,.007,H*.64,0x887350,'fabric',8)
    const weight=rnd(g,px,y+.12*H,pz,.032,.116,.033,.012,gold,'iron')
    bind(weight,'curtain-'+key,()=>{change(key,settings[key]===false);ctx.say(sha[key]+(settings[key]?'已分向两侧。':'缓缓合拢。'))},2.7,[[-.083,-.10,-.07],[.083,.61,.07]])
    steppers.push(dt=>{const v=approach(q,settings[key]===false?0:1,dt,1.06);if(v!==q){q=v;draw()}})
    batch(g)
  }
  curtain('masterDrapes',14.89,.142,.65,2.20,4.63)
  curtain('westDrapes',-3.88,.754,3.826,2.01,1.04)
  const R=(2.8**2+1.15**2)/2.3
  curtain('bayDrapes',4.6,0,4.028,1.855,5.6,{r:R-.17,cz:2.15-R,a:Math.asin(2.8/R)})

  const end=group(layer,6.11,3.306,1.05,'r7-bow-end-table')
  rnd(end,0,.454,0,.445,.037,.35,.018,cedar,'wood')
  for(const s of [-1,1])for(const t of [-1,1])cylinder(end,s*.162,.225,t*.117,.015,.012,.45,dark,'iron',9)
  ctx.cuboid(6.11,3.544,1.05,.41,.47,.31,{blocksSight:false});batch(end)
  books.push(createReadableBook(ctx,carry,{id:'r7-window-journal',title:'借景的窗',subtitle:'月見丘・窓辺帖',home:[6.11,3.782,1.05],yaw:-.11,color:0x596e66,size:[.17,.215],pages:[
    {heading:'01 · 低处的窗',lines:['坐下来，街灯才落在窗台上方。','我用一枚杯垫量这道光的宽。'],art:'house'},
    {heading:'02 · 坡上的蓝',lines:['最后一辆车沿坡慢慢转弯。','湿檐先亮，鸟居退到暗处。'],art:'city'},
    {heading:'03 · 雨停之前',lines:['不急着合帘，枫影会先回来。','在纸上给它留一指空白。'],art:'garden'}]}))
  books.push(createReadableBook(ctx,carry,{id:'r7-west-fieldnotes',title:'山眠手帖',subtitle:'住まいの採寸録',home:[-2.405,4.80,.001],yaw:-Math.PI/2,color:0x946f57,size:[.133,.17],pages:[
    {heading:'01 · 一面书架',lines:['午后的书脊各有一条短影。','空出一册的位置，是为了让手伸进去。'],art:'house'},
    {heading:'02 · 榻缘',lines:['黑边沿草席转过一个直角。','床间的花瓶便有了自己的尺度。'],art:'garden'},
    {heading:'03 · 回廊',lines:['关门后还听得见壶盖轻轻一碰。','这是一座屋子真正的签名。'],art:'abstract'}]}))
  const screen=shoji(ctx,k,layer),tea=teaRoom(ctx,k,carry,layer)
  batch(layer)
  return {update(p,dt,resting,view){
    if(!resting)restingHere=null
    const d=Math.max(0,Math.min(.15,dt||0))
    for(const tick of steppers)tick(d)
    screen(d);tea.update(d)
    for(const book of books)book.update(p,d,resting,view)
  },tea}
}
