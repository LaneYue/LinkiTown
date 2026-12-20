import test from 'node:test'
import assert from 'node:assert/strict'
import {newVisit,tick,MACHINES,takeBag,takeShoes,machine,fold,cafe,pickup,consume,storeBag} from './wash.js'
function load(s,id,t=10){
  const act=(a)=>machine(s,id,a,t)
  act('door');act('door');act('door')
  assert.equal(s.machines[id].phase,'closed')
  act('panel');assert.equal(s.machines[id].phase,'running')
}
test('洗烘：按面板前不扣费，重复开始和拉锁门不会重复计费',()=>{
  const s=newVisit();machine(s,1,'panel',10);assert.equal(s.trialJPY,0)
  takeBag(s);load(s,1);assert.equal(s.hand,'empty')
  for(let i=0;i<30;i++){machine(s,1,'panel',11);machine(s,1,'door',11)}
  assert.equal(s.trialJPY,900);assert.equal(s.cycles,1)
  assert.deepEqual(tick(s,84.98),[]);assert.equal(s.machines[1].phase,'running')
  assert.deepEqual(tick(s,85),[1]);assert.deepEqual(tick(s,86),[])
  machine(s,1,'door',86);assert.equal(s.hand,'dry')
  fold(s);fold(s);assert.equal(s.folded,1);assert.equal(s.hand,'empty')
  machine(s,1,'door',86);assert.equal(s.machines[1].phase,'idle')
})
test('不同机器并行且同会话卸载重建不暂停，时钟回拨不会倒走',()=>{
  let s=newVisit();takeBag(s);load(s,1,100)
  takeBag(s,'wet');load(s,4,104);tick(s,112);tick(s,106);assert.equal(s.machines[4].elapsed,8)
  s=JSON.parse(JSON.stringify(s))
  assert.deepEqual(tick(s,134),[4]);assert.equal(s.machines[1].phase,'running')
  assert.deepEqual(tick(s,180),[1]);assert.equal(s.trialJPY,1100)
})
test('两台单烘都要求湿衣，干净衣物不被覆盖，折衣不重复计数',()=>{
  for(const id of [3,4]){
    const s=newVisit();takeBag(s);machine(s,id,'door',0);machine(s,id,'door',0)
    assert.equal(s.hand,'bag');assert.equal(s.machines[id].phase,'open')
    takeBag(s,'wet');assert.equal(s.hand,'wet');for(const a of ['door','door','panel'])machine(s,id,a,1)
    assert.equal(s.trialJPY,200);tick(s,31);takeShoes(s)
    machine(s,id,'door',31);assert.equal(s.machines[id].phase,'done')
    storeBag(s);machine(s,id,'door',31);storeBag(s);assert.equal(s.hand,'dry');fold(s)
    assert.equal(s.folded,1)
  }
})
test('两台洗烘支持独立运行与取出后重用，每轮只产生一份成品',()=>{
  const s=newVisit()
  for(const id of [1,2,1]){
    takeBag(s);load(s,id,5);machine(s,id,'door',80);fold(s);machine(s,id,'door',81)
  }
  assert.equal(s.folded,3);assert.equal(s.trialJPY,2700)
})
test('运动鞋必须经过清洗再烘干；收鞋后手中可再取衣篮',()=>{
  const s=newVisit();takeShoes(s);machine(s,6,'door',0);machine(s,6,'door',0)
  assert.equal(s.hand,'shoes');assert.equal(s.machines[6].phase,'open')
  load(s,5,0);machine(s,5,'door',35);assert.equal(s.hand,'washedShoes')
  for(const a of ['door','door','panel'])machine(s,6,a,35)
  machine(s,6,'door',60);assert.equal(s.hand,'dryShoes')
  takeShoes(s);assert.equal(s.shoesFinished,1);assert.equal(s.trialJPY,300)
  takeBag(s);assert.equal(s.hand,'bag')
})
test('咖啡或贝果先到取餐托盘，手持分次享用；咖啡不挤掉衣篮',()=>{
  for(const [food,bites] of [['coffee',3],['bagel',2]]){
    const s=newVisit();takeBag(s);cafe(s,food);assert.equal(s.foodStage,'served')
    cafe(s,food);assert.equal(s.bites,bites);cafe(s,food==='coffee'?'bagel':'coffee');assert.equal(s.food,food)
    pickup(s);assert.equal(s.foodStage,'held');assert.equal(s.bites,bites)
    for(let n=0;n<bites;n++)consume(s)
    assert.equal(s.hand,'bag');assert.equal(s.food,null);assert.equal(s.foodStage,null);assert.equal(s.bites,0)
  }
})
test('空机门能关闭，关门没启动可再开，不接受未知机号、动作及食物',()=>{
  const s=newVisit();const original=JSON.stringify(s)
  for(const id of ['constructor','__proto__',0,NaN])machine(s,id,'door',0)
  machine(s,1,'invalid',0);cafe(s,'bad');assert.equal(JSON.stringify(s),original)
  for(const id of Object.keys(MACHINES)){machine(s,id,'door',1);machine(s,id,'door',1);assert.equal(s.machines[id].phase,'idle')}
  takeBag(s);for(let n=0;n<4;n++)machine(s,1,'door',2);assert.equal(s.machines[1].phase,'loaded');assert.equal(s.trialJPY,0)
})
