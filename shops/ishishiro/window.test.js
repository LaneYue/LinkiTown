import test from 'node:test'
import assert from 'node:assert/strict'
import * as W from './wash.js'
import {createVisitStore,VISIT_KEY} from './persistence.js'

test('重进店后待取餐指向下单点，缺柜台字段的旧档指向室内',()=>{
  const s=W.newVisit()
  W.cafe(s,'bagel','street')
  assert.match(W.visitHint(s),/门外咖啡窗/)
  delete s.foodCounter
  assert.match(W.visitHint(s),/店里柜台/)
})
test('街窗与室内柜台分别取餐，一份餐只在原来的托盘出现',()=>{
  for(const side of ['street','inside']){
    const s=W.newVisit(),other=side==='street'?'inside':'street'
    W.takeBag(s);W.cafe(s,'coffee',side)
    assert.equal(s.foodCounter,side);assert.equal(s.foodStage,'served')
    assert.match(W.pickup(s,other),/不在这个托盘/)
    W.cafe(s,'bagel',other);W.consume(s)
    assert.equal(s.food,'coffee');assert.equal(s.foodCounter,side);assert.equal(s.bites,3)
    W.pickup(s,side);assert.equal(s.foodStage,'held')
    W.pickup(s,other);W.pickup(s,side);assert.equal(s.bites,3)
    for(let i=0;i<3;i++)W.consume(s)
    assert.equal(s.food,null);assert.equal(s.foodStage,null);assert.equal(s.foodCounter,null);assert.equal(s.hand,'bag')
  }
})
test('兼容未区分托盘的旧记录，同档案刷新保存外带位；不能从另一边冒取或重复点单',async()=>{
  const old=W.newVisit();W.cafe(old,'bagel');delete old.foodCounter
  let value={revision:4,savedAt:90,laundry:old},writes=0
  const storage={
    async read(k,v){assert.equal(k,VISIT_KEY);assert.equal(v,1);return structuredClone(value)},
    async transact(k,v,op){assert.equal(k,VISIT_KEY);assert.equal(v,1);const out=op(structuredClone(value));value=structuredClone(out.data);writes++;return out.result}
  }
  const clock=()=>100;clock.raise=()=>100
  function reopen(){const s=W.newVisit(),m=createVisitStore({state:{},storage},s,{clock,say:()=>{}});return {s,m}}
  const a=reopen();await a.m.ready
  assert.equal(W.foodCounter(a.s),'inside')
  assert.equal(await a.m.run(s=>W.pickup(s,'street')),false);assert.equal(writes,0)
  await a.m.run(s=>W.pickup(s,'inside'))
  await a.m.run(W.consume);await a.m.run(W.consume)
  await a.m.run(s=>W.cafe(s,'coffee','street'));a.m.dispose()
  const b=reopen();await b.m.ready;assert.equal(b.s.foodCounter,'street')
  const before=writes
  assert.equal(await b.m.run(s=>W.pickup(s,'inside')),false)
  assert.equal(await b.m.run(s=>W.cafe(s,'bagel','inside')),false);assert.equal(writes,before)
  await b.m.run(s=>W.pickup(s,'street'));assert.equal(writes,before+1)
  assert.equal(await b.m.run(s=>W.pickup(s,'street')),false);assert.equal(writes,before+1)
  b.m.dispose()
  const c=reopen();await c.m.ready;assert.equal(c.s.foodStage,'held');assert.equal(c.s.bites,3);assert.equal(c.s.trialJPY,0)
})
