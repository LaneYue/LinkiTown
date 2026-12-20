import assert from 'node:assert/strict'
import test from 'node:test'
import * as W from './wash.js'
import {createVisitStore,VISIT_KEY} from './persistence.js'

const click=(s,id,t)=>W.applyRinse(s,id,W.rinseFor(s,id)?.key,t)
const panel=(s,id,t)=>W.applyAction(s,id,W.actionFor(s,id).key,t)
test('01/02 可免费冲洗空筒，水洗期间锁门；8秒后恢复普通75秒流程',()=>{
  const s=W.newVisit()
  for(const id of [3,4,5,6]){assert.equal(W.rinseFor(s,id),null);assert.equal(click(s,id,0),'')}
  W.takeBag(s)
  assert.equal(W.rinseFor(s,1).enabled,true)
  assert.match(click(s,1,0),/免费.*8 秒/)
  assert.equal(s.hand,'bag')
  assert.equal(s.machines[1].phase,'idle');assert.equal(W.actionFor(s,1).key,'prerinse')
  panel(s,1,3);assert.equal(s.hand,'bag');assert.equal(s.machines[1].phase,'idle')
  assert.match(click(s,1,4),/4 秒/);assert.equal(s.machines[1].rinse.started,0)
  assert.equal(W.applyRinse(s,1,'rinse-start',7),'');assert.equal(W.queueFor(s).running[0].kind,'rinse')
  assert.deepEqual(W.tick(s,8),[]);assert.equal(s.machines[1].rinse,undefined);assert.equal(W.queueFor(s).ready.length,0)
  assert.equal(s.trialJPY,0);assert.equal(s.cycles,0);assert.equal(s.hand,'bag')
  for(const phase of ['open','loaded','closed','running']){panel(s,1,9);assert.equal(s.machines[1].phase,phase)}
  assert.equal(s.machines[1].duration,75);assert.equal(s.trialJPY,900)
})
test('开门、已装衣物、常规程序和已完成时不能启动空筒冲洗；另台机器不受影响',()=>{
  const s=W.newVisit();W.takeBag(s)
  for(const phase of ['open','loaded','closed','running']){
    panel(s,2,30);assert.equal(s.machines[2].phase,phase)
    assert.equal(W.rinseFor(s,2).enabled,false);assert.match(click(s,2,30),/空的/)
  }
  click(s,1,33);W.tick(s,35)
  assert.deepEqual(W.queueFor(s).running.map(x=>[x.id,x.kind,x.remaining]),[[1,'rinse',6],[2,'laundry',70]])
  assert.match(W.queueNote(W.queueFor(s)),/空筒冲洗 6秒/)
  assert.deepEqual(W.tick(s,42),[]);assert.equal(s.machines[1].rinse,undefined)
  assert.deepEqual(W.tick(s,105),[2]);assert.equal(s.machines[2].phase,'done')
  click(s,2,105);assert.equal(s.machines[2].rinse,undefined)
})
test('R4 v1 记录能原样恢复，空筒剩余时间和手持衣篮也能落盘后继续',async()=>{
  let clock=150
  const now=()=>clock;now.raise=n=>clock=Math.max(n,clock)
  let value={revision:7,savedAt:150,laundry:W.newVisit()}
  W.takeBag(value.laundry)
  const storage={
    read(k,v){assert.equal(k,VISIT_KEY);assert.equal(v,1);return Promise.resolve(structuredClone(value))},
    async transact(k,v,fn){const r=fn(structuredClone(value));value=structuredClone(r.data);return r.result}
  }
  function mount(){
    const state=W.newVisit(),vm=createVisitStore({state:{},storage},state,{clock:now,say:()=>{}})
    return {vm,state}
  }
  const a=mount();await a.vm.ready
  assert.equal(a.vm.status.revision,7);assert.equal(a.state.hand,'bag');assert.equal(a.state.machines[1].rinse,undefined)
  await a.vm.run((s,t)=>click(s,1,t));a.vm.dispose()
  clock=153
  const b=mount();await b.vm.ready
  assert.equal(b.state.machines[1].rinse.started,150)
  assert.equal(W.rinseFor(b.state,1).remaining,5);assert.equal(b.state.hand,'bag')
  b.vm.dispose();clock=159
  const c=mount();await c.vm.ready
  assert.equal(c.state.machines[1].rinse,undefined);assert.equal(c.state.hand,'bag')
  assert.equal(c.state.cycles,0);assert.equal(c.state.trialJPY,0)
  assert.equal(W.queueFor(c.state).ready.length,0)
})
