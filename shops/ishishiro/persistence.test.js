import test from 'node:test'
import assert from 'node:assert/strict'
import {createVisitStore,createClock,VISIT_KEY} from './persistence.js'
import * as W from './wash.js'

function fakeDisk(value=undefined){
  let data=value,writes=0,broken=false
  return {
    get count(){return writes},get data(){return data},
    writeFails(){broken=true},clear(){data=undefined},
    async read(key,v){assert.equal(key,VISIT_KEY);assert.equal(v,1);return structuredClone(data)},
    async transact(key,v,edit){
      assert.equal(key,VISIT_KEY);assert.equal(v,1)
      const next=edit(structuredClone(data))
      if(broken)throw Error('storage full')
      data=structuredClone(next.data);writes++;return next.result
    }
  }
}
function mgr(disk,time=100){
  let at=time
  const clock=()=>at
  clock.raise=n=>at=Math.max(n,at)
  const state=W.newVisit(),ctx={state:{},storage:disk},messages=[]
  const m=createVisitStore(ctx,state,{clock,say:x=>messages.push(x)})
  return {m,state,messages,time(n){at=n}}
}
const press=(x,id,key)=>x.m.run((s,t)=>W.applyAction(s,id,key,t))
async function begin(x,id){
  await x.m.run(W.takeBag)
  for(const key of ['open','load','close','start'])assert.equal(await press(x,id,key),true)
}
test('从未开洗到刷新回原机、收衣、叠好及局部餐品恢复；正常画面帧不写存档',async()=>{
  const disk=fakeDisk(),first=mgr(disk)
  await first.m.ready
  assert.equal(disk.count,0)
  await begin(first,1)
  assert.equal(first.state.trialJPY,900)
  assert.equal(disk.count,5)
  const undo=await press(first,1,'start');assert.equal(undo,false)
  for(let i=1;i<=30;i++)W.tick(first.state,100+i/2)
  assert.equal(disk.count,5)
  first.m.dispose()
  const second=mgr(disk,122);await second.m.ready
  assert.equal(second.state.machines[1].elapsed,22)
  assert.equal(second.state.machines[1].phase,'running')
  await second.m.run(s=>W.cafe(s,'coffee'))
  await second.m.run(s=>W.pickup(s))
  await second.m.run(W.consume)
  second.m.dispose()
  const third=mgr(disk,179);await third.m.ready
  assert.equal(third.state.food,'coffee');assert.equal(third.state.foodStage,'held');assert.equal(third.state.bites,2)
  assert.equal(third.state.machines[1].phase,'done')
  await press(third,1,'collect')
  third.m.dispose()
  const fourth=mgr(disk,180);await fourth.m.ready
  assert.equal(fourth.state.hand,'dry')
  assert.equal(fourth.state.machines[1].phase,'unloaded')
  await fourth.m.run(W.fold)
  fourth.m.dispose()
  const last=mgr(disk,190);await last.m.ready
  assert.equal(last.state.folded,1)
  assert.equal(last.state.trialJPY,900)
  assert.equal(last.state.cycles,1)
  assert.equal(last.state.hand,'empty')
})
test('第二个旧页面不得二次启动或覆盖新动作，同一档案碰到冲突会同步',async()=>{
  const disk=fakeDisk(),a=mgr(disk,0),b=mgr(disk,0)
  await a.m.ready;await b.m.ready
  await a.m.run(W.takeBag)
  assert.equal(await b.m.run(s=>W.takeBag(s,'wet')),false)
  assert.equal(b.state.hand,'bag')
  assert.match(b.messages.at(-1),/同档案已有更新/)
  for(const key of ['open','load','close'])await press(a,1,key)
  const c=mgr(disk,60);await c.m.ready
  assert.equal(await press(c,1,'start'),true)
  assert.equal(await press(a,1,'start'),false)
  assert.equal(a.state.machines[1].phase,'running')
  assert.equal(disk.data.laundry.trialJPY,900)
  assert.equal(disk.count,5)
})
test('另一页清除记录后，丢弃旧动作和试用费；原页不用刷新即可保存新进度',async()=>{
  const disk=fakeDisk(),tab=mgr(disk)
  await tab.m.ready
  await begin(tab,1)
  assert.equal(tab.m.status.revision,5)
  disk.clear()
  assert.equal(await tab.m.run(s=>W.cafe(s,'coffee')),false)
  assert.equal(disk.data,undefined)
  assert.equal(disk.count,5)
  assert.deepEqual(tab.state,W.newVisit())
  assert.equal(tab.m.status.revision,0)
  assert.match(tab.messages.at(-1),/存档已被清除/)
  assert.equal(await tab.m.run(W.takeShoes),true)
  assert.equal(disk.data.revision,1)
  const reopened=mgr(disk);await reopened.m.ready
  assert.deepEqual(reopened.state,{...W.newVisit(),hand:'shoes'})
})
test('完成时存档已被清除：后台保存和等待它的旧点击都不重建记录',async()=>{
  const disk=fakeDisk(),tab=mgr(disk);await tab.m.ready
  await begin(tab,1)
  disk.clear();tab.time(180)
  W.tick(tab.state,180)
  const saving=tab.m.checkpoint()
  const queued=tab.m.run(W.takeShoes)
  assert.equal(await saving,false)
  assert.equal(await queued,false)
  assert.deepEqual(tab.state,W.newVisit())
  assert.equal(disk.data,undefined)
  assert.match(tab.messages.at(-1),/存档已被清除/)
  await tab.m.checkpoint()
  assert.equal(disk.data,undefined)
  assert.equal(await tab.m.run(W.takeShoes),true)
  assert.equal(disk.data.revision,1)
})
test('完成时正常存档后才执行等待中的取衣操作，且只结算一次',async()=>{
  const disk=fakeDisk(),tab=mgr(disk);await tab.m.ready
  await begin(tab,1);tab.time(180)
  W.tick(tab.state,180)
  const saving=tab.m.checkpoint(),collect=press(tab,1,'collect')
  assert.equal(await saving,true)
  assert.equal(await collect,true)
  assert.equal(disk.data.laundry.hand,'dry')
  assert.equal(disk.data.laundry.trialJPY,900)
  assert.equal(disk.data.revision,7)
})
test('加载期间不执行操作，保存中只接一次有效操作；途中退出不取消已经提交的写入',async()=>{
  const disk=fakeDisk(),baseRead=disk.read,baseSave=disk.transact
  let finishRead,finishSave
  disk.read=(...args)=>new Promise(r=>{finishRead=()=>r(baseRead(...args))})
  disk.transact=(...args)=>new Promise(r=>{finishSave=()=>r(baseSave(...args))})
  const a=mgr(disk)
  await Promise.resolve()
  assert.equal(await a.m.run(W.takeBag),false)
  assert.equal(a.state.hand,'empty')
  finishRead();await a.m.ready
  const pending=a.m.run(W.takeBag)
  assert.equal(a.m.status.pending,true)
  assert.equal(a.state.hand,'empty')
  assert.equal(await a.m.run(W.takeShoes),false)
  a.m.dispose();finishSave();await pending
  assert.equal(disk.data.laundry.hand,'bag')
  disk.read=baseRead
  const b=mgr(disk);await b.m.ready
  assert.equal(b.state.hand,'bag')
})
test('拒绝落盘和非法存档安全使用本次会话，不覆盖原始数据；提示仅一次',async()=>{
  const disk=fakeDisk(),a=mgr(disk);await a.m.ready
  await a.m.run(W.takeBag)
  disk.writeFails()
  await a.m.run(W.takeShoes)
  assert.equal(a.state.hand,'shoes')
  assert.equal(a.m.status.phase,'session')
  assert.equal(disk.data.laundry.hand,'bag')
  await a.m.run(W.takeShoes)
  assert.equal(a.messages.filter(x=>x.includes('存档暂不可用')).length,1)
  const invalid=fakeDisk({laundry:{kind:'bad'}}),b=mgr(invalid)
  await b.m.ready;await b.m.run(W.takeBag)
  assert.equal(b.m.status.phase,'session')
  assert.equal(invalid.count,0)
  assert.deepEqual(invalid.data,{laundry:{kind:'bad'}})
})
test('系统时间回拨后维持单调；存档时间也能抬高新实例的时间锚',()=>{
  let wall=100,step=0
  const normal=createClock(()=>wall,()=>step)
  step=2;wall=90;assert.equal(normal(),102)
  wall=125;step=3;assert.equal(normal(),125)
  normal.raise(150)
  step=6;wall=65;assert.equal(normal(),153)
  assert.deepEqual([.399,.400,.539,.540,.719,.720].map(x=>W.phaseAt(1,x)),['wash','rinse','rinse','spin','spin','dry'])
  assert.equal(W.phaseAt(5,.76),'spin');assert.equal(W.phaseAt(6,.4),'dry')
})
