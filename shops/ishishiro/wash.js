// All prices are private demo-trial prices; no actual money or street wallet is used.
export const PRERINSE_SECONDS=8
export const MACHINES = Object.freeze({
  1:{label:'01 洗烘一体',duration:75,fee:900,accept:['bag','wet'],out:'dry'},
  2:{label:'02 洗烘一体',duration:75,fee:900,accept:['bag','wet'],out:'dry'},
  3:{label:'03 衣物烘干',duration:30,fee:200,accept:['wet'],out:'dry'},
  4:{label:'04 衣物烘干',duration:30,fee:200,accept:['wet'],out:'dry'},
  5:{label:'05 运动鞋洗涤',duration:35,fee:200,accept:['shoes'],out:'washedShoes'},
  6:{label:'06 运动鞋烘干',duration:25,fee:100,accept:['washedShoes'],out:'dryShoes'}
})
const emptyMachine=spec=>({phase:'idle',elapsed:0,duration:spec.duration,started:null})
export function newVisit(){
  return {version:1,hand:'empty',machines:Object.fromEntries(Object.entries(MACHINES).map(([i,s])=>[i,emptyMachine(s)])),food:null,foodStage:null,foodCounter:null,bites:0,folded:0,packed:0,shoesFinished:0,trialJPY:0,cycles:0}
}
// Absolute timestamps (seconds) keep machines turning even after tile unload.
// No background timer, event listener or second frame loop.
export function tick(s,now){
  const completed=[]
  if(!Number.isFinite(now))return completed
  for(const [id,m] of Object.entries(s.machines)) {
    if(m.rinse){
      const elapsed=Math.min(PRERINSE_SECONDS,Math.max(m.rinse.elapsed,now-m.rinse.started))
      if(elapsed>=PRERINSE_SECONDS)delete m.rinse
      else m.rinse={...m.rinse,elapsed}
    }
    if(m.phase!=='running')continue
    m.elapsed=Math.min(m.duration,Math.max(m.elapsed,now-m.started))
    if(m.elapsed>=m.duration){m.phase='done';completed.push(Number(id))}
  }
  return completed
}
export const ACTION_HINT='进门左转，拿临窗布衣篮。到左墙里侧点 01 或 02 号屏幕。'
const label={parcel:'石白衣袋',empty:'空手',bag:'待洗衣篮',wet:'已漂洗的湿毛巾',dry:'干衣篮',shoes:'运动鞋',washedShoes:'洗好的湿鞋',dryShoes:'烘干的鞋'}
const handResult=s=>s.hand==='empty'?'双手空着':('手上拿着'+label[s.hand])
export function takeBag(s,kind='bag'){
  if(kind!=='wet')kind='bag'
  if(s.hand==='empty'){s.hand=kind;return kind==='bag'?'点 01/02 屏幕':'点 03/04 屏幕'}
  if(['bag','wet'].includes(s.hand)){
    if(s.hand===kind)return kind==='wet'?'手里已经有湿毛巾，直接用 03 / 04 号机。':'手里已经有一篮待洗衣物，直接用 01 / 02 号机。'
    s.hand=kind;return kind==='wet'?'换成在家漂洗好的湿毛巾，可放进 03 / 04 号烘干机。':'换回待洗衣篮。用 01 / 02 号洗烘一体机。'
  }
  if(s.hand==='dry')return '这些干衣物可以带到后墙白色折衣台叠好。'
  if(['shoes','dryShoes','washedShoes'].includes(s.hand))return '先处理手里的运动鞋；洗好的鞋可送入 06 号机。'
  return handResult(s)
}
export function takeShoes(s){
  if(s.hand==='dryShoes'){s.shoesFinished++;s.hand='empty';return '把干爽的运动鞋系好鞋带，收回袋里。'}
  if(s.hand==='shoes'){s.hand='empty';return '把这双尚未清洗的鞋放回架子。'}
  if(s.hand==='washedShoes')return '鞋子洗好了，把它移到 06 号烘鞋机。'
  if(['bag','wet'].includes(s.hand)){s.hand='shoes';return '把未使用的衣篮寄回架上，拿起运动鞋。请用 05 号洗鞋机。'}
  if(s.hand!=='empty')return '先到后墙白色折衣台把干衣叠好，再拿运动鞋。'
  s.hand='shoes';return '拿起帆布运动鞋，放到 05 号洗鞋机。'
}
// Older visits recorded the total folded count only. A bag is debited
// from the counter once, independently of the lifetime fold statistic.
export const awaitingPickup=s=>s.folded-(s.packed??0)
export function takeParcel(s){
  if(s.hand==='parcel')return '衣袋已在手中。'
  if(!awaitingPickup(s))return '折好后，在这里取衣袋。'
  if(s.hand!=='empty'||s.foodStage==='held')return '请先腾出手，再取衣袋。'
  s.packed=(s.packed??0)+1
  s.hand='parcel'
  return '已拿好衣袋。'
}
export function putAway(s){
  if(s.hand!=='parcel')return ''
  s.hand='empty'
  return awaitingPickup(s)?'已收好，台上还有衣袋。':'洗好的衣物已收好。'
}
export function fold(s){
  if(s.hand==='dry'){s.hand='empty';s.folded++;return '已折好，点右侧的石白衣袋拿走。'}
  if(s.hand==='dryShoes')return takeShoes(s)
  if(s.hand==='washedShoes')return '这是湿鞋。先用 06 号机烘干。'
  return '后墙白台用来叠干衣。烘干结束后，点屏幕上的「取出衣物」，再来这里。'
}
export function machine(s,id,action,now) {
  if(!Object.hasOwn(MACHINES,id)||!['panel','door'].includes(action)||!Number.isFinite(now))return ''
  tick(s,now)
  const spec=MACHINES[id],m=s.machines[id],n=spec.label
  if(m.rinse)return n+' · 正在进行免费空筒冲洗，不能开门。'
  if(m.phase==='running')return n+' · 运行中，门已锁。剩余 '+Math.ceil(m.duration-m.elapsed)+' 秒。'
  if(action==='panel'){
    if(m.phase==='closed'){m.phase='running';m.elapsed=0;m.started=now;s.trialJPY+=spec.fee;s.cycles++;return n+' · 已投体验币 ¥'+spec.fee+'。'+spec.duration+' 秒后回本机取，可去门外右侧点咖啡。'}
    if(m.phase==='done')return n+' · 好了，请点击屏幕上的「取出」，打开机门。'
    if(m.phase==='loaded')return n+' · 先点屏幕上的「关紧机门」，再按「投币启动」。'
    const instruction=m.phase==='open'?'请把对应衣物装入。':'先点屏幕上的「打开机门」。'
    return n+' · '+instruction+' 本轮 '+spec.duration+' 秒，体验代币 ¥'+spec.fee+'。'
  }
  switch(m.phase) {
    case 'idle': m.phase='open';return String(id).padStart(2,'0')+'号门打开了。'
    case 'open':
      if(!spec.accept.includes(s.hand)){
        if(s.hand==='empty'){m.phase='idle';return n+' · 空机门已合上，可以先去入口篮架拿衣物或鞋。'}
        return n+' 不接收'+label[s.hand]+'。'+(id<=2?'请用待洗衣篮。':id<=4?'入口有单独一叠湿毛巾。':id==5?'请到鞋架拿鞋。':'请先用 05 号洗鞋机。')
      }
      m.phase='loaded';s.hand='empty';return n+' · 已放入，请按「关紧机门」。'
    case 'loaded': m.phase='closed';return n+' · 门已关紧，可以按「投币启动」。'
    case 'closed': m.phase='loaded';return n+' · 已重新打开。关门后再按面板。'
    case 'done':
      if(s.hand!=='empty')return '手上还有'+label[s.hand]+'。先处理或放回篮架，再来取。'
      s.hand=spec.out;m.phase='unloaded';return s.hand==='dry'?'去后墙折衣台。':s.hand==='washedShoes'?'送去 06 号机。':'回鞋架收鞋。'
    case 'unloaded': Object.assign(m,emptyMachine(spec));return n+' · 已合上空门，下一位可以使用。'
    default: return ''
  }
}
export const phaseLabel={wash:'洗涤',rinse:'漂洗',spin:'脱水',dry:'暖风烘干'}
export function phaseAt(id,progress){
  if(id<=2)return progress<.40?'wash':progress<.54?'rinse':progress<.72?'spin':'dry'
  if(id===5)return progress<.76?'wash':'spin'
  return 'dry'
}

// Optional empty-drum cleaning on combo machines. A nested timer keeps the
// normal idle/closed-empty phase and the R4 record shape compatible.
export function rinseFor(s,id){
  if(id!==1&&id!==2)return null
  const m=s.machines[id]
  const duration=PRERINSE_SECONDS,remaining=m.rinse?Math.ceil(Math.max(0,duration-m.rinse.elapsed)):0
  const view=(key,title,detail,enabled=false)=>({key,title,detail,enabled,remaining,duration})
  if(m.rinse)return view('rinse-active','空筒冲洗中','剩余 '+remaining+' 秒')
  if(m.phase!=='idle')return view('rinse-busy','空筒冲洗','仅空筒关门时',false)
  return view('rinse-start','空筒冲洗','免费 · '+duration+' 秒',true)
}
export function applyRinse(s,id,shownKey,now){
  if(!Number.isFinite(now))return ''
  tick(s,now)
  const shown=rinseFor(s,id)
  if(!shown||shown.key!==shownKey)return ''
  const machine=String(id).padStart(2,'0')+'号'
  if(shown.key==='rinse-active')return machine+'正在冲洗空筒，还有 '+shown.remaining+' 秒。'
  if(shown.key==='rinse-busy')return '需要滚筒是空的，机门关好后才能启动空筒冲洗。'
  s.machines[id].rinse={started:now,elapsed:0}
  return machine+'正在免费冲洗空筒，约 '+shown.duration+' 秒。不用投币，也不会装入衣物。'
}

// Single-player wait board, derived from this shop's session rather than
// from the player's position or a second timer. Rows are keyed by machine ID.
export function queueFor(s){
  const line={running:[],ready:[]}
  for(const [key,m] of Object.entries(s.machines)){
    const id=Number(key)
    if(m.rinse){
      const remaining=Math.ceil(Math.max(0,PRERINSE_SECONDS-m.rinse.elapsed))
      line.running.push({id,number:key.padStart(2,'0'),remaining,progress:m.rinse.elapsed/PRERINSE_SECONDS,kind:'rinse'});continue
    }
    if(m.phase!=='running'&&m.phase!=='done')continue
    const remaining=Math.ceil(Math.max(0,m.duration-m.elapsed))
    const row={id,number:key.padStart(2,'0'),remaining,progress:Math.min(1,Math.max(0,m.elapsed/m.duration)),kind:'laundry'}
    line[m.phase==='done'?'ready':'running'].push(row)
  }
  return line
}
export function queueNote({running,ready}){
  const completed=ready.map(r=>r.number)
  const progress=running.map(r=>r.number+'号 '+(r.kind==='rinse'?'空筒冲洗 ':'')+r.remaining+'秒')
  const readyText=completed.length?completed.join('、')+'号可取，到原机屏幕操作。':''
  const progressText=progress.length?'运行中：'+progress.join('，')+'。':''
  return readyText+progressText
}
// On re-entry, a partially prepared machine or a collected load takes
// precedence over the first-visit instructions.
export function visitHint(s,queue=queueFor(s)){
  if(s.hand==='parcel')return '衣袋已在手中。'
  if(s.hand==='dry')return '干衣已取出，点后墙白色折衣台上的绿色台垫。'
  if(s.hand==='dryShoes')return '鞋子已烘干，回到入口鞋架收好。'
  if(s.hand==='washedShoes')return '把洗好的运动鞋送到 06 号烘鞋机。'
  const food=s.foodStage==='served'?counterInfo(foodCounter(s)):''
  if(queue.ready.length||queue.running.length||food)return queueNote(queue)+food
  for(const [id,m] of Object.entries(s.machines)){
    if(['open','loaded','closed'].includes(m.phase)){
      return id.padStart(2,'0')+'号机 · 点原屏幕「'+actionFor(s,Number(id)).title+'」。'
    }
  }
  if(s.hand==='bag')return '已拿衣篮，点左墙里侧 01 或 02 号屏幕开门。'
  if(s.hand==='wet')return '已拿湿毛巾，点 03 或 04 号屏幕烘干。'
  if(s.hand==='shoes')return '已拿运动鞋，点 05 号屏幕洗鞋。'
  if(awaitingPickup(s))return '请到后墙折衣台右侧拿衣袋。'
  return ACTION_HINT
}
// Describe and perform the single action currently visible on the machine.
// Carry the drawn key from the screen, never make a stale click advance a new step.
export function actionFor(s,id){
  if(!Object.hasOwn(MACHINES,id))return null
  const spec=MACHINES[id],m=s.machines[id],ready=spec.accept.includes(s.hand)
  const isShoe=id>=5,loadWord=isShoe?'运动鞋':'衣物'
  const need=id<=2?'到门边拿衣篮':id<=4?'到门边拿湿毛巾':id===5?'到门边拿运动鞋':'先用05号洗鞋'
  const remaining=Math.ceil(Math.max(0,m.duration-m.elapsed)),progress=m.elapsed/m.duration
  const info={remaining,progress,duration:m.duration,fee:spec.fee}
  const at=(key,title,detail,enabled=true)=>({...info,key,title,detail,enabled})
  if(m.rinse)return {...info,key:'prerinse',title:'空筒冲洗中',detail:'结束后再放衣物',enabled:false,remaining:Math.ceil(PRERINSE_SECONDS-m.rinse.elapsed),progress:m.rinse.elapsed/PRERINSE_SECONDS}
  if(m.phase==='idle')return ready?at('open','打开机门','准备投入'+loadWord):at('need-item',id===6?'先洗运动鞋':'请先拿'+(id<=2?'衣篮':id<=4?'湿毛巾':loadWord),need,false)
  if(m.phase==='open')return ready?at('load','放入'+loadWord,'机门已打开'):at('close-empty','关闭空门','未放入物品')
  if(m.phase==='loaded')return at('close','关紧机门','完成后才可投币')
  if(m.phase==='closed')return at('start','投币启动',m.duration+' 秒 · ¥'+spec.fee)
  if(m.phase==='running'){
    const stage=phaseLabel[phaseAt(id,progress)]
    return at('running','剩余 '+remaining+' 秒',stage+'中 · 门已锁',false)
  }
  if(m.phase==='done')return s.hand==='empty'?at('collect','取出'+loadWord,id<=4?'已完成 · 取后去后墙折衣台':'本轮已经完成'):at('free-hand','请先腾出手','放下手中的物品',false)
  if(m.phase==='unloaded')return at('reset','关上空门','关闭后可再次用')
  return null
}
export function applyAction(s,id,shownKey,now){
  if(!Number.isFinite(now))return ''
  tick(s,now)
  const current=actionFor(s,id)
  if(!current||current.key!==shownKey)return ''
  const number=String(id).padStart(2,'0')+'号'
  if(current.key==='need-item')return number+' · '+current.detail+'，再点这块屏幕。'
  if(current.key==='free-hand')return number+'已完成。'+(s.hand==='dry'?'先把干衣带到后墙折衣台。':'先放好'+label[s.hand]+'，腾出手再取。')
  if(current.key==='close-empty'){s.machines[id].phase='idle';return '已合上空门。'+actionFor(s,id).detail+'。'}
  return machine(s,id,['start','running'].includes(current.key)?'panel':'door',now)
}
// The old R5 served record has no counter field and always means indoors.
export const foodCounter=s=>s.foodCounter==='street'?'street':'inside'
const counterInfo=side=>side==='street'?'请到门外咖啡窗右端的绿色托盘取餐。':'请到店里柜台的托盘取餐。'
export function cafe(s,which,counter='inside'){
  if(!['coffee','bagel'].includes(which)||!['inside','street'].includes(counter))return ''
  if(s.foodStage==='served')return '餐已经放好了，'+counterInfo(foodCounter(s))
  if(s.foodStage==='held')return '手里已经有一份，按 F 或手持按钮享用。'
  s.food=which;s.foodStage='served';s.foodCounter=counter;s.bites=which==='coffee'?3:2
  return (which==='coffee'?'小杯咖啡':'烘热的贝果')+(counter==='street'?'已放在窗台右端的绿色托盘上。':'放在店里柜台的取餐托盘上了。')+'点击托盘拿走。'
}
export function pickup(s,counter='inside'){
  if(!['inside','street'].includes(counter))return ''
  if(!s.food)return counter==='street'?'先在窗台点咖啡或贝果，再来取餐。':'柜台有小杯咖啡和现烘贝果。'
  if(s.foodStage==='held')return '已领取。'
  if(foodCounter(s)!==counter)return '这份餐不在这个托盘。'+counterInfo(foodCounter(s))
  s.foodStage='held'
  return (s.food==='coffee'?'咖啡':'贝果')+'已领取。'
}
export function consume(s){
  if(!s.food)return '柜台有小杯咖啡和现烘贝果可体验。'
  if(s.foodStage!=='held')return counterInfo(foodCounter(s))
  const what=s.food==='coffee'?'咖啡':'贝果'
  if(--s.bites===0){s.food=null;s.foodStage=null;s.foodCounter=null;return what+(what==='咖啡'?'喝完了。':'吃完了。')}
  return what+'还剩 '+s.bites+' 口。'
}
export function storeBag(s){
  if(['bag','wet','shoes'].includes(s.hand)){s.hand='empty';return '把未使用的衣篮或鞋放回寄存位。'}
  return handResult(s)+'。'
}
