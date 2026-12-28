// A single kyusu and a single unomi. Dormant, brewing, pouring and carrying
// are distinct stages; the same item identity and remaining liquid survive
// a move even to another room's coaster.
import * as T from 'three'
const clamp=t=>Math.max(0,Math.min(1,t))
const ease=t=>t*t*(3-2*t)
export function teaRoom(ctx,craft,carry,layer){
  const {group,box,rnd,cylinder,lathe,tube,batch,bind}=craft
  const x=5.84,y=3.706,z=-3.44,room=group(layer,x,y,z,'r7-temae')
  const brown=0x74523c,celadon=0x8b9e88,ash=0x504439,brass=0xbba06e,leafGreen=0x6a7247
  for(const a of [-1,1])for(const b of [-1,1])cylinder(room,a*.164,.008,b*.118,.016,.014,.016,ash,'wood',8)
  rnd(room,0,.020,0,.54,.026,.482,.011,0x7c503c,'wood')
  for(const s of [-1,1]){
    rnd(room,0,.043,s*.228,.551,.033,.019,.006,brown,'wood')
    rnd(room,s*.262,.043,0,.018,.035,.457,.006,brown,'wood')
  }
  // Tokoname-inspired side handle: sideways hollow grip and separate tapered
  // spout, with a real dark mouth, lid vent and foot ring.
  const pot=group(room,-.108,.038,-.011,'r7-kyusu');pot.userData.moving=true
  const potTarget=lathe(pot,0,0,0,[[0,0],[.045,0],[.051,.008],[.071,.021],[.091,.058],[.093,.087],[.083,.111],[.065,.129],[.061,.134],[.055,.127]],0x86583f,'lacquer',26)
  lathe(pot,0,.129,0,[[.065,0],[.059,.012],[.029,.022],[0,.023]],0x87583b,'lacquer',24)
  cylinder(pot,0,.161,0,.015,.013,.022,0x6c4935,'lacquer',12)
  cylinder(pot,-.034,.148,0,.004,.004,.002,0x392f27,'iron',7)
  const spout=lathe(pot,.077,.079,0,[[.028,0],[.025,.033],[.014,.080],[.018,.09],[.013,.09],[.013,.078]],0x83563c,'lacquer',18)
  spout.rotation.z=-.97
  const grip=lathe(pot,-.02,.068,-.066,[[.019,0],[.021,.026],[.020,.08],[.016,.102],[.011,.103],[.012,.061]],brown,'lacquer',16)
  grip.rotation.x=-1.40
  const tin=group(room,.092,.037,-.191,'r7-natsume')
  const tinBody=lathe(tin,0,0,0,[[0,0],[.028,.001],[.038,.012],[.042,.069],[.036,.084],[.029,.085],[.030,.072]],0x545f53,'lacquer',20)
  const tinLid=lathe(tin,0,0,0,[[.041,.069],[.044,.079],[.043,.091],[.032,.100],[.004,.103]],0x686f5d,'lacquer',20)
  tinLid.userData.animated=true
  cylinder(tin,0,.055,0,.043,.043,.003,brass,'iron',24)
  const dish=lathe(room,.116,.036,.184,[[0,.002],[.039,.002],[.063,.006],[.073,.014],[.07,.018],[.054,.012],[0,.01]],0x69543e,'wood',22)
  function yunomi(p){
    const g=group(p),body=lathe(g,0,0,0,[[0,0],[.026,0],[.029,.006],[.029,.011],[.043,.018],[.049,.060],[.048,.081],[.045,.087],[.042,.085],[.041,.074],[.034,.018],[0,.018]],celadon,'lacquer',24)
    for(let k=0;k<3;k++)lathe(g,0,.032+k*.009,0,[[.043+k*.001,0],[.045+k*.001,.002],[.044+k*.001,.0035]],0x687e71,'lacquer',24)
    const liquid=cylinder(g,0,.022,0,.041,.041,.002,leafGreen,'lacquer',24);liquid.userData.animated=true
    return {g,body,liquid}
  }
  const world=yunomi(room);world.g.position.set(.116,.055,.184)
  const held=yunomi(null);held.g.position.set(.141,-.146,-.322);held.g.rotation.x=.13
  const placed=yunomi(null)
  const strainer=lathe(room,-.20,.038,.11,[[0,.001],[.026,.001],[.029,.005],[.026,.009],[0,.005]],0x9a8870,'iron',14)
  strainer.rotation.y=-.32
  const flow=cylinder(room,0,0,0,.003,.002,.1,0xb3ab79,'lacquer',8)
  flow.userData.animated=true;flow.visible=false
  let stage='empty',elapsed=0,amount=0,sip=0,pourStart=0
  const label=()=>'煎茶 · '+(amount>0?'抿一口':'空碗，放回茶托')
  function show(){
    for(const c of [world,held,placed]){
      c.liquid.visible=amount>.002;c.liquid.position.y=.020+.059*amount
      const r=.77+amount*.23;c.liquid.scale.set(r,1,r)
    }
  }
  const item={id:'washitsu-sencha',title:'煎茶',kind:'drink',get label(){return label()},model:held.g,tableModel:placed.g,use(){
    if(!carry.isHeld(item)||sip>0)return
    if(amount<=.002){ctx.say('茶喝完了。对准和室茶托归碗，也可以先放在家中的任一杯垫。');return}
    sip=.56
    amount=Math.max(0,amount-.5);show()
    ctx.say(amount>0?'慢慢抿了一口，碗里还有半杯。':'最后一口煎茶喝完了；请把空碗放回茶托。')
  }}
  const status=msg=>ctx.say(msg)
  bind(tinBody,'tea-tin',()=>{
    if(stage==='empty'&&amount===0){stage='leaves';elapsed=0;status('掀开茶枣，量好一煎。点横手急须冲泡。')}
    else status(stage==='brewed'?'茶已泡好，点急须倒茶。':'先完成桌上这一煎，再取新茶。')
  },2.25,[[-.052,0,-.052],[.052,.13,.052]])
  bind(potTarget,'tea-pot',()=>{
    if(stage==='leaves'){stage='brewing';elapsed=0;status('热水入壶，等茶叶慢慢舒展。');return}
    if(stage==='brewed'){stage='pouring';elapsed=0;pourStart=amount;status('执柄把这一煎注入茶碗。');return}
    status(({empty:'打开茶枣，取一煎茶叶。',brewing:'茶正在浸泡。',pouring:'正在倒茶。',ready:'茶碗已满，端起就可以喝。',away:'请把刚才的茶碗放回来。'})[stage]||'再等片刻。')
  },2.3,[[-.105,.00,-.090],[.127,.163,.063]])
  function returnOrTake(){
    if(stage==='away'&&carry.isHeld(item)){
      if(!carry.release(item))return
      world.g.visible=true;stage=amount>.002?'ready':'empty';sip=0;show()
      status(stage==='ready'?'温茶放回茶托，可再拿起。':'空碗已归位，可以再泡一煎。');return
    }
    if(stage!=='ready'){status(stage==='away'?'茶碗正在手上或另一处杯垫。':'先取茶、冲泡，再倒进这只碗。');return}
    if(!carry.take(item)){status('双手已占用，请先放下手里的物品。');return}
    world.g.visible=false;stage='away';status('端起煎茶。按 F 喝，瞄准茶托或杯垫放下。')
  }
  // One semantic target per cup position, even when it becomes an empty
  // ceramic saucer. Adjacent teapot and tea tin remain distinct in reach.
  bind(dish,'tea-cup',returnOrTake,2.3,[[-.076,0,-.06],[.074,.111,.061]])
  carry.createDrinkSpot({id:'washitsu',x,y:y+.001,z:z+.349,radius:.075})
  batch(pot);batch(tin);batch(world.g);batch(held.g);batch(placed.g);batch(room)
  // Only fully detached hand/placement models need explicit lifetime handling.
  ctx.onDispose?.(()=>{for(const model of [held.g,placed.g])model.traverse(o=>{if(o.isMesh)o.geometry.dispose()})})
  show()
  return {update(dt){
    dt=Math.max(0,Math.min(.12,dt||0))
    if(stage==='brewing'&&(elapsed+=dt)>2.15){stage='brewed';elapsed=0;status('煎茶泡好，点急须倒茶。')}
    if(stage==='pouring'){
      elapsed+=dt;const t=clamp(elapsed/1.48),rise=ease(clamp(t/.24)),fall=ease(clamp((1-t)/.25)),k=rise*fall
      pot.position.set(-.108+.065*k,.038+.134*k,-.011+.183*k);pot.rotation.z=-.68*k
      const stream=ease(clamp((t-.22)/.54));amount=pourStart+(1-pourStart)*stream;show()
      flow.visible=t>.22&&t<.77
      if(flow.visible){
        const tip=new T.Vector3(.077+.09*Math.sin(.97),.079+.09*Math.cos(.97),0).applyEuler(pot.rotation).add(pot.position)
        const end=new T.Vector3(.116,.075+.059*amount,.184),dir=tip.clone().sub(end)
        flow.position.copy(tip).add(end).multiplyScalar(.5);flow.scale.y=dir.length()/.1;flow.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
      }
      if(t>=1){stage='ready';elapsed=0;amount=1;flow.visible=false;show();status('茶已倒好，端起茶碗按 F 抿饮。')}
    }
    const target=stage==='leaves'?.049:0;tinLid.position.y+=(target-tinLid.position.y)*Math.min(1,dt*10)
    if(sip>0){sip=Math.max(0,sip-dt);const a=Math.sin(Math.PI*(1-sip/.56));held.g.position.set(.141-.045*a,-.146+.110*a,-.322+.101*a);held.g.rotation.x=.13+.50*a}
  },get state(){return stage}}
}
