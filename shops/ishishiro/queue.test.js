import test from 'node:test'
import assert from 'node:assert/strict'
import {newVisit,takeBag,tick,queueFor,queueNote,visitHint,actionFor,applyAction} from './wash.js'
const doAction=(s,id,t)=>applyAction(s,id,actionFor(s,id).key,t)
const start=(s,id,t)=>{
  takeBag(s)
  for(const _ of [1,2,3,4])doAction(s,id,t)
  assert.equal(s.machines[id].phase,'running')
}
test('同时洗两篮，等待板独立倒计时并标明先完成的原机；返店后才能按相应面板收衣',()=>{
  const s=newVisit()
  start(s,1,30);start(s,2,58);tick(s,65)
  let q=queueFor(s)
  assert.deepEqual(q.running.map(x=>[x.number,x.remaining]),[['01',40],['02',68]])
  assert.deepEqual(q.ready,[])
  const saved=JSON.stringify(s),returned=JSON.parse(saved)
  tick(returned,106);q=queueFor(returned)
  assert.equal(q.ready[0].number,'01');assert.equal(q.ready[0].progress,1)
  assert.equal(q.running[0].number,'02');assert.equal(q.running[0].remaining,27)
  assert.equal(queueNote(q),'01号可取，到原机屏幕操作。运行中：02号 27秒。')
  doAction(returned,2,106);assert.equal(returned.hand,'empty')
  doAction(returned,1,107);assert.equal(returned.hand,'dry')
  assert.deepEqual(queueFor(returned).ready,[])
  tick(returned,133);assert.equal(queueFor(returned).ready[0].number,'02')
  assert.equal(returned.cycles,2);assert.equal(returned.trialJPY,1800)
})
test('重新进店提示原机待办，取衣之后指引折衣，不会再提示去拿新篮子',()=>{
  const s=newVisit()
  takeBag(s)
  for(const expected of ['放入衣物','关紧机门','投币启动']){
    doAction(s,2,10)
    const text=visitHint(structuredClone(s))
    assert.match(text,/02号机/)
    assert.ok(text.includes(expected))
  }
  doAction(s,2,10)
  tick(s,84.5)
  assert.match(visitHint(s),/02号 1秒/)
  tick(s,85)
  assert.match(visitHint(s),/02号可取/)
  doAction(s,2,85)
  assert.match(visitHint(s),/折衣台/)
})
test('准备、空机或已取走不会成为排队项目；读取提示不改变存档',()=>{
  const s=newVisit()
  assert.equal(queueNote(queueFor(s)),'')
  takeBag(s);doAction(s,1,30)
  const data=JSON.stringify(s)
  for(let i=0;i<30;i++)assert.deepEqual(queueFor(s),{running:[],ready:[]})
  assert.equal(JSON.stringify(s),data)
})
