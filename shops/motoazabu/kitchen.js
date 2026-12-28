// R6 · 米白橡木厨房: single ceramic cup, physical chilled stock, staged coffee.
// No economy/network/DOM. All gestures use registered host targets; pouring
// and sipping advance only in the host's own tick. A parked mug is the same
// inventory identity across all rooms, including a seated player's actions.
import * as T from 'three'
import {kitchenForms,colors as C} from './kitchen-forms.js'
import {joinery,diningRoom,stockInfo} from './kitchen-joinery.js'
const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>x*x*(3-2*x)
const pos=(x,y,z)=>new T.Vector3(x,y,z)
const RACK=pos(4.030,1.039,-4.967),BAR=pos(3.764,1.055,-4.888),STOVE=pos(3.326,1.0405,-5.055)
const MILK=pos(4.236,1.0435,-4.895)
const title={rack:'净杯',prep:'备杯',empty:'待冲泡',brew:'手冲中',black:'黑咖啡',blend:'加鲜奶',latte:'拿铁',out:'饮品已取走',wash:'洗杯中'}

// Short original non-musical foley from filtered noise. No hidden oscillator
// or renderer loop. Master tracks the host mute flag in the same update.
function behindSound(){
  let ac=null,out=null,enabled=false,disposed=false,buf=null
  return {enable(v){if(v===enabled)return;enabled=v;if(ac&&out)out.gain.setTargetAtTime(v?.13:0,ac.currentTime,.028)},
    play(type){
      if(!enabled||disposed)return
      try{
        const Audio=globalThis.AudioContext||globalThis.webkitAudioContext
        if(!Audio)return
        if(!ac){
          ac=new Audio();out=ac.createGain();out.gain.value=.13;out.connect(ac.destination)
          buf=ac.createBuffer(1,Math.max(1,Math.round(ac.sampleRate*.64)),ac.sampleRate);const a=buf.getChannelData(0)
          let seed=9267,last=0;for(let i=0;i<a.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;last=last*.49+(.5-seed/4294967296)*.7;a[i]=last}
        }
        if(ac.state!=='running')Promise.resolve(ac.resume()).catch(()=>{})
        const source=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain(),now=ac.currentTime
        const pour=type==='pour',sip=type==='sip',len=pour?1.64:sip?.37:.105
        source.buffer=buf;source.loop=pour;filter.type='bandpass';filter.frequency.value=pour?1720:sip?960:2360;filter.Q.value=pour?.8:sip?1.35:3.1
        gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(pour?.33:sip?.34:.6,now+.025)
        gain.gain.exponentialRampToValueAtTime(.0001,now+len)
        source.connect(filter);filter.connect(gain);gain.connect(out);source.start();source.stop(now+len+.025)
        source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect()}
      }catch{/* Audio is optional; pouring/holding/state do not depend on it. */}
    },
    dispose(){disposed=true;try{out?.disconnect();ac?.close()?.catch(()=>{})}catch{}}
  }
}
export function createKitchen(ctx,settings,change,carry){
  const f=kitchenForms(ctx),{group,box,cylinder,lathe,tube,oval,pack,pick}=f
  const lod=new T.LOD();lod.name='r6-kitchen-lod';lod.position.set(4.42,1.21,-4.70);ctx.root.add(lod)
  const world=group(null,-4.42,-1.21,4.70,'r6-kitchen-near');lod.addLevel(world,0);lod.addLevel(group(null),31,.12)
  const sound=behindSound(),room=joinery(ctx,world,f,{sound:t=>sound.play(t)}),detached=[]
  const stock=new Map(), staticBar=group(world,0,0,0,'r6-brew-station')
  const cupWorld=f.cup(world),cupHand=f.cup(null),cupTable=f.cup(ctx.root)
  cupTable.g.visible=false;cupWorld.g.position.copy(RACK);cupHand.g.position.set(.125,-.121,-.365)
  detached.push(cupHand.g);cupHand.g.name='r6-held-mug';cupWorld.g.name='r6-preparation-mug';cupTable.g.name='r6-parked-mug'
  const pot=group(world,STOVE.x,STOVE.y,STOVE.z,'r6-kettle')
  const kettleBody=lathe(pot,0,0,0,[[0,.003],[.090,.003],[.105,.024],[.105,.069],[.100,.124],[.083,.164],[.066,.172],[.070,.18],[.001,.18]],0x454a43,'metal')
  lathe(pot,0,0,0,[[.026,.194],[.012,.182],[.082,.179],[.084,.173]],0x4c5149,'metal')
  cylinder(pot,0,.197,0,.021,.018,.030,C.OAK,'wood')
  tube(pot,[[-.090,.121,0],[-.151,.151,0],[-.160,.104,0],[-.112,.06,0]], .012,C.OAK,'wood',14)
  tube(pot,[[.088,.061,0],[.128,.069,0],[.153,.101,0],[.170,.153,0],[.199,.170,0]],.010,0x85887d,'metal',16)
  lathe(pot,0,0,0,[[.093,.009],[.100,.013],[.101,.016]],0x878982,'metal')
  lathe(pot,0,0,0,[[.071,.173],[.080,.175],[.080,.178]],0x8a8a7f,'metal')
  for(const y of [.065,.120])oval(pot,-.100,y,0,.008,.009,.011,0x9a9c8a,'metal')
  // Only the player's own cup has a hand: cropped cotton cuff, curled
  // thumb and fingers around the handle. No skin floats on a parked mug.
  const grip=group(cupHand.g,0,0,0)
  const palm=oval(grip,.105,.022,.008,.041,.041,.034,0xbd9272);palm.rotation.z=.36
  tube(grip,[[.121,.035,.018],[.105,.061,.030],[.075,.066,.028],[.066,.062,.011]],.009,0xcda784,'paint',10)
  for(let k=0;k<3;k++)tube(grip,[[.106,.037-.014*k,-.014],[.089,.048-.014*k,-.020],[.071,.047-.014*k,-.013],[.071,.040-.014*k,.003]],.0068,0xbd9172,'paint',9)
  const cuff=cylinder(grip,.140,-.001,.023,.039,.044,.074,0x7d867b,'fabric',16);cuff.rotation.z=.88
  const hem=cylinder(grip,.115,.019,.023,.040,.040,.009,0xafb2a2,'fabric',16);hem.rotation.z=.88;pack(grip)
  const spout=group(pot,.199,.17,0,'r6-kettle-lip')
  // Ribbed celadon dripper, pleated paper, visible grounds and a small
  // resting stand. Clear water enters the filter and coffee exits BELOW it;
  // the scales/cups are on stone, not balanced on an induction burner.
  const coneHome=pos(3.796,1.072,-5.275),coneOnCup=pos(BAR.x,BAR.y+.090,BAR.z)
  const cone=group(world,coneHome.x,coneHome.y,coneHome.z,'r6-celadon-dripper')
  lathe(cone,0,0,0,[[.013,0],[.014,.013],[.064,.013],[.065,.02],[.025,.021],[.075,.113],[.074,.12],[.068,.12],[.012,.026],[.008,.003]],0x959f87)
  for(let j=0;j<14;j++){const a=j*Math.PI*2/14
    tube(cone,[[.028*Math.cos(a),.030,.028*Math.sin(a)],[.051*Math.cos(a+.1),.074,.051*Math.sin(a+.1)],[.071*Math.cos(a+.2),.112,.071*Math.sin(a+.2)]],.0021,0xb2b7a1,'ceramic',5)
  }
  lathe(cone,0,0,0,[[.016,.031],[.064,.121],[.065,.128],[.060,.126],[.014,.040]],0xe5d9b7)
  cylinder(cone,0,.099,0,.053,.047,.007,0x53392c,'paint',20)
  for(let j=0;j<15;j++){const a=j*2.4,r=.013+.031*(j%5)/5;oval(cone,r*Math.cos(a),.103,r*Math.sin(a),.003,.0015,.002,j%2?0x78614c:0x463529)}
  const stand=group(staticBar,coneHome.x,1.024,coneHome.z);
  for(const dx of [-.045,.045])for(const dz of [-.045,.045])cylinder(stand,dx,.027,dz,.0025,.0025,.056,0x978c75,'metal',8)
  lathe(stand,0,.055,0,[[.045,0],[.069,0],[.069,.006],[.045,.006]],0xa7a28e,'metal',20);pack(stand);pack(cone)
  // Actual stream joins the moving spout and the cup; never passes through
  // counter height. Two different tones depict water vs cold milk.
  const stream=cylinder(world,0,0,0,.0036,.0048,1,0xffffff,'glass',10)
  stream.position.copy(BAR);stream.scale.y=.01;stream.name='r6-pour-stream';stream.material=stream.material.clone();stream.visible=false
  const filtered=cylinder(world,BAR.x,BAR.y+.06,BAR.z,.0025,.0022,1,0x865137,'glass',8)
  filtered.name='r6-filtered-coffee';filtered.scale.y=.04;filtered.visible=false
  const steam=group(world,BAR.x,BAR.y+.11,BAR.z,'r6-steam')
  for(let i=0;i<3;i++){
    const m=new T.Mesh(new T.SphereGeometry(1,9,6),new T.MeshBasicMaterial({color:0xece7d8,opacity:.1,transparent:true,depthWrite:false}))
    m.scale.setScalar(.008);steam.add(m)
  }
  // Small slate service tile, not a UI button: the porcelain cup sits on
  // brass weighing bars. The empty rack and milk trivet stay identifiable.
  const brewTile=box(staticBar,BAR.x,1.041,BAR.z,.218,.036,.193,0x59635b,'wood',.008)
  const rackTile=box(staticBar,RACK.x,1.031,RACK.z,.208,.024,.164,0xb1946f,'wood',.008)
  const milkTile=box(staticBar,MILK.x,1.034,MILK.z,.173,.021,.153,0xb69771,'wood',.008)
  for(const [x,z] of [[BAR.x,BAR.z],[MILK.x,MILK.z]]){
    for(const sx of [-1,1])box(staticBar,x+sx*.058,1.047,z,.005,.003,.111,0xe3c699,'metal')
  }
  const screen=box(staticBar,BAR.x+.063,1.055,BAR.z+.066,.061,.008,.034,0x3a463a)
  for(let i=0;i<3;i++)box(staticBar,BAR.x+.046+i*.014,1.0595,BAR.z+.065,.008,.001,.014,0xb3c699)
  // Shallow wash saucer beside actual sink. It is for returning the empty
  // cup, not a second faucet. Also allow returning it to the original tray.
  const wash=lathe(staticBar,4.527,1.023,-4.843,[[0,.006],[.062,.005],[.080,.008],[.085,.015],[.082,.017],[.070,.012],[0,.009]],0x738378)
  let phase='rack',t=0,sips=0,milkRatio=0,volume=0,sipTime=0,milkQ=0,clock=0,sipping=false
  let wetHeat=0,placeTime=0
  const cup={id:'r6-coffee',kind:'drink',title:'黑咖啡',label:'喝一口黑咖啡',model:cupHand.g,tableModel:cupTable.g,
    onPlaced(){sipping=false;sipTime=0;normalGrip();sound.play('clink')},
    onTaken(){placeTime=.20;normalGrip();sound.play('clink')},
    use(){
      if(!carry.isHeld(cup)||phase!=='out'||sipping)return
      if(!sips){ctx.say('杯子空了。点水槽旁的釉碟或净杯架洗净归位。');return}
      sipping=true;sipTime=0;sound.play('sip')
    }}
  function normalGrip(){cupHand.g.position.set(.125,-.121,-.365);cupHand.g.rotation.set(.105,-.20,.035)}
  normalGrip()
  function setCup(){
    for(const c of [cupWorld,cupHand,cupTable])c.set(volume,milkRatio)
    const isLatte=milkRatio>=.91
    cup.title=volume<.001?'空杯':isLatte?'拿铁':'黑咖啡'
    cup.label=volume<.001?'查看空杯':'喝一口'+cup.title
  }
  function startWash(){
    if(!carry.isHeld(cup)||sips||sipping){ctx.say('喝完手中这杯，点水槽旁的釉碟洗杯。');return}
    carry.release(cup);phase='wash';t=0;cupWorld.g.visible=true;cupWorld.g.position.set(4.845,.98,-5.031)
    sound.play('pour');ctx.say('冲净杯口，沥水后归回杯架。')
  }
  function prep(){
    if(phase==='out'&&carry.isHeld(cup)&&!sips){startWash();return}
    if(carry.current||phase!=='rack'){ctx.say(phase==='out'?'店里使用同一只杯；喝完后在水槽洗净。':'请先腾出一只手，再取净杯。');return}
    phase='prep';t=0;volume=0;milkRatio=0;sips=0;setCup();sound.play('clink')
    ctx.say('取一只陶杯，放上秤台。黑咖啡可直接点壶；拿铁可先从冷柜取鲜奶。')
  }
  function potAction(){
    if(carry.current){ctx.say('先放回手中的物品，或把鲜奶放在小木托上。');return}
    if(phase!=='empty'){ctx.say(phase==='rack'?'先取右边杯架上的净杯，再点手冲壶。':phase==='out'?'只有这一个杯子，喝完洗净后再冲。':'请先等当前步骤完成，或端起冲好的咖啡。');return}
    phase='brew';t=0;wetHeat=8;sound.play('pour');ctx.say('提壶，沿杯心慢慢注水。')
  }
  function serve(){
    if(phase==='rack'){prep();return}
    if(phase==='empty'){ctx.say('杯子已就位；点左边的手冲壶。');return}
    if(phase!=='black'&&phase!=='latte'){ctx.say('请等冲泡动作完成。');return}
    if(carry.current){ctx.say('先腾出手；若拿着鲜奶，可先放到木托上。');return}
    if(!carry.take(cup))return
    phase='out';cupWorld.g.visible=false;placeTime=.25
    ctx.say('端起'+cup.title+'。F 小口饮用；点餐桌、茶几或庭院的杯垫可放下。')
  }
  pick(cupWorld.body,'mug',serve,[.028,.037,.030])
  pick(kettleBody,'gooseneck-kettle',potAction,[.043,.046,.042])
  pick(rackTile,'cup-rack',prep,[.016,.025,.017],()=>phase==='rack'||phase==='out')
  pick(brewTile,'brew-scale',serve,[.015,.014,.014],()=>phase!=='rack'&&phase!=='out')
  pick(wash,'wash-saucer',startWash,[.020,.014,.029])
  function own(stockItem){return carry.isHeld(stockItem.item)}
  function returnStock(e){
    if(!room.canReachStock()){ctx.say('先打开冷柜，沿原格放回。');return}
    if(own(e)){
      carry.release(e.item);e.loc='shelf';e.inFridge.visible=true;if(e.onBar)e.onBar.visible=false;sound.play('clink');ctx.say('把'+e.label+'放回原格。')
    }else if(e.loc==='shelf'){
      if(!carry.take(e.item)){ctx.say('手里已有物品；请先放下。');return}
      e.loc='hand';e.inFridge.visible=false;sound.play('clink')
      ctx.say(e.key==='milk'?'拿到鲜奶。点壶右边的小木托备奶，或点冷柜原格放回。':'取出'+e.label+'。点冷柜里原来的位置可放回。')
    }else{ctx.say('该格已经空了，请把原件放回。')}
  }
  const homeG=(p,key)=>{const m=f.product(p,key);pack(m.g);return m.g}
  for(const [key,label,x,y,z] of stockInfo){
    const inStock=f.product(world,key);inStock.g.position.set(x,y,z)
    const inHand=homeG(null,key);detached.push(inHand);inHand.position.set(.173,-.189,-.544);inHand.rotation.set(.12,-.22,.035)
    const onBar=key==='milk'?homeG(world,key):null;if(onBar){onBar.position.copy(MILK);onBar.visible=false}
    const item={id:'r6-stock-'+key,kind:'ingredient',title:label,label:'查看'+label,model:inHand,use(){
      if(!carry.isHeld(item))return
      ctx.say(key==='milk'?'手持鲜奶，可放回冷柜原位，或点厨房小木托备奶。':'手持'+label+'；走回厨房，打开冷柜后点原格归位。')
    }}
    const e={key,label,item,inFridge:inStock.g,onBar,loc:'shelf'};stock.set(key,e)
    pick(inStock.body,key,()=>returnStock(e),[.019,.021,.025],()=>room.canReachStock()&&e.loc==='shelf')
    pack(inStock.g)
    const yShelf=key==='food'?.235:.588
    const labelTag=box(staticBar,x,yShelf,-4.775,key==='food'?.159:.115,.038,.014,key==='milk'?0xb5c4a6:key==='juice'?0xd1af73:key==='water'?0xb4ccc4:0xb7a281,'paint',.004)
    pick(labelTag,key+'-slot',()=>returnStock(e),[.016,.028,.017],()=>room.canReachStock())
  }
  const milk=stock.get('milk')
  function milkAction(){
    if(own(milk)){
      carry.release(milk.item);milk.loc='bar';milk.onBar.visible=true;milk.onBar.position.copy(MILK)
      sound.play('clink');ctx.say(phase==='black'?'鲜奶已备好。再点奶盒倒入咖啡。':'鲜奶放在小木托上。冲好黑咖啡后，点奶盒即可加奶。')
      return
    }
    if(milk.loc==='bar'&&!carry.current&&phase==='black'){
      phase='blend';t=0;milkQ=0;sound.play('pour');ctx.say('提起奶盒，鲜奶慢慢融入咖啡。');return
    }
    if(milk.loc==='bar'&&!carry.current&&phase!=='blend'){
      if(carry.take(milk.item)){milk.loc='hand';milk.onBar.visible=false;ctx.say('拿起鲜奶，点冷柜中左侧原格放回。')}
      return
    }
    ctx.say(milk.loc==='shelf'?'想喝拿铁，可到冷柜取鲜奶；不加奶就是黑咖啡。':'请先完成当前动作。')
  }
  pick(milkTile,'milk-trivet',milkAction,[.020,.021,.020])
  // The carton isn't on the counter at mount. Map it to its real trivet,
  // rather than registering an initially invisible (invalid) host target.
  const trivetHit=milkTile.raycast
  milkTile.raycast=function(ray,hits){
    trivetHit.call(this,ray,hits)
    if(!milk.onBar.visible||milk.loc!=='bar'||phase==='blend')return
    const old=hits.length
    for(const o of milk.onBar.children)if(o.isMesh&&o.visible)o.raycast(ray,hits)
    for(let i=old;i<hits.length;i++)hits[i].object=this
  }
  pack(cupWorld.g);pack(cupHand.g);pack(cupTable.g);pack(pot);pack(staticBar)
  diningRoom(ctx,world,f,carry)
  f.finishWorld([world,cupTable.g],settings)
  ctx.lighting?.markShadow?.(pot,{cast:false,receive:true,dynamic:true})
  ctx.lighting?.markShadow?.(cupWorld.g,{cast:false,receive:true,dynamic:true})
  function setStream(start,end,color){
    const delta=end.clone().sub(start),length=delta.length()
    stream.visible=length>.009;if(!stream.visible)return
    stream.material.color.setHex(color)
    stream.position.copy(start).lerp(end,.5);stream.quaternion.setFromUnitVectors(pos(0,1,0),delta.normalize());stream.scale.y=length
  }
  function update(p,dt,resting,view,muted=false){
    dt=Math.min(Math.max(0,dt||0),.10);clock+=dt;room.update(dt)
    // Broadcast only in the nearby kitchen or while actually drinking a held cup.
    sound.enable(!muted&&!!p&&(carry.isHeld(cup)||Math.hypot(p.x-3.6,p.z+4.9)<4.7&&p.y<2.8))
    stream.visible=false;filtered.visible=false;steam.visible=false;wetHeat=Math.max(0,wetHeat-dt)
    if(phase==='prep'){
      t+=dt;const q=ease(clamp(t/.48));cupWorld.g.position.lerpVectors(RACK,BAR,q);cupWorld.g.position.y+=.087*Math.sin(q*Math.PI)
      const u=ease(clamp((q-.18)/.82));cone.position.lerpVectors(coneHome,coneOnCup,u);cone.position.y+=.080*Math.sin(u*Math.PI)
      if(q>=1){phase='empty';cupWorld.g.position.copy(BAR)}
    }else if(phase==='brew'){
      t+=dt;const s=clamp(t/2.65),lift=ease(Math.min(1,s/.19,(1-s)/.22))
      pot.position.copy(STOVE);pot.position.x+=.189*lift;pot.position.y+=.269*lift;pot.position.z+=.185*lift;pot.rotation.z=-.62*lift
      if(s>.19&&s<.81){
        const start=spout.position.clone().applyQuaternion(pot.quaternion).add(pot.position)
        setStream(start,pos(BAR.x+.016,coneOnCup.y+.104,BAR.z+.004),0xc3c6ad)
        const bottom=BAR.y+.021+volume*.069,len=coneOnCup.y-bottom
        filtered.position.set(BAR.x,(bottom+coneOnCup.y)*.5,BAR.z);filtered.scale.y=len;filtered.visible=s>.25
      }
      const back=ease(clamp((s-.83)/.17));cone.position.lerpVectors(coneOnCup,coneHome,back);cone.position.y+=.066*Math.sin(back*Math.PI)
      volume=Math.max(volume,.73*ease(clamp((s-.22)/.59)));setCup()
      if(s>=1){pot.position.copy(STOVE);pot.rotation.z=0;phase='black';sips=3;ctx.say(milk.loc==='bar'?'黑咖啡冲好。点奶盒调成拿铁，或点陶杯直接端起。':'黑咖啡冲好。点陶杯端起，或取鲜奶调成拿铁。')}
    }else if(phase==='blend'){
      t+=dt;const s=clamp(t/1.8),lift=ease(Math.min(1,s/.23,(1-s)/.22))
      milk.onBar.position.copy(MILK);milk.onBar.position.x-=.266*lift;milk.onBar.position.y+=.215*lift;milk.onBar.rotation.z=.79*lift
      milkQ=ease(clamp((s-.22)/.57));milkRatio=milkQ;volume=.73+.24*milkQ;setCup()
      if(s>.22&&s<.79){
        const lip=pos(-.012,.231,.017).applyQuaternion(milk.onBar.quaternion).add(milk.onBar.position)
        setStream(lip,pos(BAR.x-.004,BAR.y+.021+volume*.069,BAR.z+.001),0xeee6cf)
      }
      if(s>=1){phase='latte';sips=3;milk.onBar.position.copy(MILK);milk.onBar.rotation.z=0;ctx.say('拿铁好了。点杯子端走；奶盒留在托上，可拿起放回。')}
    }else if(phase==='wash'){
      t+=dt;const q=clamp((t-.36)/.48)
      cupWorld.g.position.lerpVectors(pos(4.845,.975,-5.031),RACK,ease(q));cupWorld.g.position.y+=.14*Math.sin(q*Math.PI)
      cupWorld.g.rotation.z=.34*(1-clamp(t/.4))
      if(t>.86){phase='rack';volume=milkRatio=sips=0;cupWorld.g.position.copy(RACK);cupWorld.g.rotation.z=0;setCup();ctx.say('杯子洗净归架，可再冲一杯。')}
    }
    if(phase==='out'&&carry.isHeld(cup)){
      if(sipping){
        sipTime+=dt;const q=clamp(sipTime/.67),lift=Math.sin(q*Math.PI)
        cupHand.g.position.set(.125-.093*lift,-.121+.163*lift,-.365+.154*lift);cupHand.g.rotation.set(.105+.79*lift,-.2,.035)
        if(q>=1){sips--;volume=(milkRatio>.9?.97:.73)*sips/3;setCup();sipping=false;normalGrip();ctx.say(sips?'慢慢喝了一口，还剩'+sips+'口。':'喝完了。手里还是这只空杯，拿回水槽洗净即可再冲。')}
      }else if(placeTime>0){placeTime=Math.max(0,placeTime-dt);cupHand.g.position.y=-.121-placeTime*.18}
    }else{sipping=false;normalGrip()}
    if(wetHeat>0&&cupWorld.g.visible&&(phase==='brew'||phase==='black'||phase==='blend'||phase==='latte')){
      steam.visible=volume>.12;steam.position.copy(BAR);steam.position.y+=.093
      steam.children.forEach((cloud,i)=>{const u=(clock*.86+i/3)%1;cloud.position.set(Math.sin(clock*2+i)*.012+.009*u,u*.17,Math.cos(i*3+clock)*.012);cloud.scale.set(.010+u*.017,.017+u*.024,.009+u*.013);cloud.material.opacity=(1-u)*.15})
    }
  }
  ctx.onDispose?.(()=>{
    sound.dispose();for(const e of stock.values())if(carry.isHeld(e.item))carry.release(e.item)
    if(carry.isHeld(cup))carry.release(cup)
    const materials=new Set()
    for(const g of detached)g.traverse(o=>{if(o.isMesh){o.geometry.dispose();materials.add(o.material)}})
    for(const mat of materials)mat.dispose()
  })
  const report=()=>({phase,title:title[phase],sips,volume:+volume.toFixed(4),milkRatio:+milkRatio.toFixed(3),cup:carry.status?.(cup)??(carry.isHeld(cup)?'held':'free'),
    milk:milk.loc,stock:Object.fromEntries([...stock].map(([k,v])=>[k,v.loc])),fridge:room.fridge.progress,
    mugOnCounter:cupWorld.g.visible,mugParked:cupTable.g.visible,stream:stream.visible})
  return {update,report}
}
