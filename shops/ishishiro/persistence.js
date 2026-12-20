import {MACHINES,newVisit,tick,PRERINSE_SECONDS} from './wash.js'

export const VISIT_KEY='laundry-visit'
const schema=1
const phases=new Set(['idle','open','loaded','closed','running','done','unloaded'])
const hands=new Set(['parcel','empty','bag','wet','dry','shoes','washedShoes','dryShoes'])
const count=n=>Number.isSafeInteger(n)&&n>=0
const copy=state=>({...state,machines:Object.fromEntries(Object.entries(state.machines).map(([id,m])=>[id,{...m,...(m.rinse&&{rinse:{...m.rinse}})}]))})
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)

export function createClock(wall=()=>Date.now()/1000,mono=()=>globalThis.performance?.now()/1000){
  let anchor=wall(),anchorMono=mono(),current=anchor
  function value(){
    const at=mono(),now=wall(),elapsed=Math.max(0,at-anchorMono)||0
    current=Math.max(current,now,anchor+elapsed)
    if(now>anchor+elapsed){anchor=current;anchorMono=at}
    return current
  }
  value.raise=floor=>{
    if(Number.isFinite(floor)&&floor>value()){current=anchor=floor;anchorMono=mono()}
    return current
  }
  return value
}

function requireRecord(r){
  if(!r||!count(r.revision)||!Number.isFinite(r.savedAt)||
    r.laundry?.version!==1||!hands.has(r.laundry.hand)||!r.laundry.machines)throw Error('洗衣所进度存档格式不符')
  const s=r.laundry
  for(const k of ['bites','folded','shoesFinished','trialJPY','cycles'])if(!count(s[k]))throw Error('洗衣所存档计数无效')
  if((s.packed!==undefined&&(!count(s.packed)||s.packed>s.folded))||
    (s.hand==='parcel'&&!s.packed))throw Error('衣袋领取记录无效')
  if(s.food===null?(s.foodStage!==null||s.bites!==0):
    (!['coffee','bagel'].includes(s.food)||!['served','held'].includes(s.foodStage)||s.bites<1||s.bites>(s.food==='coffee'?3:2)))throw Error('洗衣所餐点存档无效')
  if((s.foodCounter!=null&&!['inside','street'].includes(s.foodCounter))||
    (s.food===null&&s.foodCounter!=null))throw Error('洗衣所取餐位置存档无效')
  if(Object.keys(s.machines).length!==6)throw Error('洗衣所存档机台数量无效')
  for(const [id,spec] of Object.entries(MACHINES)){
    const m=s.machines[id]
    if(!m||!phases.has(m.phase)||m.duration!==spec.duration||!Number.isFinite(m.elapsed)||
      m.elapsed<0||m.elapsed>m.duration||(m.started!==null&&!Number.isFinite(m.started))||
      (['running','done','unloaded'].includes(m.phase)&&!Number.isFinite(m.started)))throw Error('洗衣所存档机台数据无效')
    if(Object.hasOwn(m,'rinse')){
      const r=m.rinse
      if(!['1','2'].includes(id)||m.phase!=='idle'||!r||!Number.isFinite(r.started)||!Number.isFinite(r.elapsed)||
        r.elapsed<0||r.elapsed>PRERINSE_SECONDS)throw Error('洗衣所空筒程序数据无效')
    }
  }
  return r
}

// A successful visible action means the single profile-scoped record was
// updated. CAS prevents an older shop view in another tab overwriting a newer
// laundry cycle. There is no frame-by-frame storage traffic.
export function createVisitStore(ctx,state,{clock=createClock(),say=ctx.say,restored=()=>{}}={}){
  const storage=ctx.storage
  const status=ctx.state.laundryStorage={phase:storage?'loading':'session',pending:false,revision:0}
  let live=true,dirtyWarning=false,completion=null
  function warn(){
    if(dirtyWarning)return
    dirtyWarning=true
    say('存档暂不可用，这次仍可玩；刷新可能丢失本次进度。')
  }
  function put(record){
    if(!live)return
    clock.raise(record.savedAt)
    const resumed=copy(record.laundry)
    tick(resumed,clock())
    status.revision=record.revision
    Object.assign(state,resumed)
  }
  const ready=storage?Promise.resolve().then(()=>storage.read(VISIT_KEY,schema)).then(saved=>{
    if(!live)return
    if(saved!==undefined)put(requireRecord(saved))
    status.phase='ready'
    restored()
  },()=>{
    if(live){status.phase='session';restored()}
  }).catch(()=>{
    if(live){status.phase='session';restored()}
  }):Promise.resolve()
  async function run(change,{checkpoint=false}={}){
    if(!live)return false
    if(status.phase==='loading'){if(!checkpoint)say('正在读取上次进度，稍等后再点。');return false}
    if(status.pending){
      // If a completion is just being checkpointed, let the visible collect
      // action continue after that write, instead of dropping the click.
      if(!checkpoint&&completion){
        await completion
        // A deleted visit returns to revision zero. Don't replay an old click
        // against it; normal saves and existing-record conflicts still proceed.
        return status.revision>0&&run(change)
      }
      if(!checkpoint)say('正在保存上一步，稍等后再点。')
      return false
    }
    const at=clock()
    const draft=copy(state)
    tick(draft,at)
    const previous=copy(draft)
    const text=change(draft,at)
    if(!checkpoint&&same(previous,draft)){
      if(!same(state,draft))Object.assign(state,draft)
      if(text)say(text)
      return false
    }
    if(status.phase==='session'){
      if(!checkpoint){Object.assign(state,draft);if(text)say(text);warn()}
      return !checkpoint
    }
    const revision=status.revision
    const next={revision:revision+1,savedAt:at,laundry:draft}
    const conflict=Symbol('changed')
    let remote
    status.pending=true
    try{
      await storage.transact(VISIT_KEY,schema,saved=>{
        if(saved!==undefined)requireRecord(saved)
        if((saved?.revision??0)!==revision){remote=saved;throw conflict}
        return {data:next,result:null}
      })
      if(!live)return false
      put(next)
      if(text)say(text)
      return true
    }catch(e){
      if(!live)return false
      if(e===conflict){
        if(remote===undefined){
          // A different tab cleared this visit. Discard the draft, including
          // any in-flight charge or pickup; only a new action may start a save.
          Object.assign(state,newVisit())
          status.revision=0
          restored('cleared')
          say('洗衣所存档已被清除，旧进度没有写回。可以直接重新操作。')
        }else{
          put(remote)
          if(!checkpoint)say('同档案已有更新，已同步；请按屏幕上现在的操作。')
        }
      }else{
        status.phase='session'
        Object.assign(state,draft)
        if(text)say(text)
        warn()
      }
      return false
    }finally{
      status.pending=false
    }
  }
  function checkpoint(){
    if(completion||status.pending||status.phase!=='ready'||status.revision===0)return
    completion=run(()=>'',{checkpoint:true}).finally(()=>{completion=null})
    return completion
  }
  return {status,ready,now:clock,run,checkpoint,dispose(){live=false}}
}
