import assert from 'node:assert/strict'
import test from 'node:test'
import {newVisit,tick,takeBag,takeShoes,storeBag,fold,actionFor,applyAction,MACHINES} from './wash.js'

function act(s,id,key,time){
  assert.equal(actionFor(s,id).key,key)
  return applyAction(s,id,key,time)
}
test('同一个屏幕按开门 → 放入 → 关门 → 启动 → 取出显示动作；旧按钮不能跳步',()=>{
  const s=newVisit(), id=1
  assert.equal(actionFor(s,id).key,'need-item')
  assert.match(act(s,id,'need-item',0),/拿衣篮/)
  assert.equal(s.machines[id].phase,'idle')
  takeBag(s)
  assert.match(act(s,id,'open',1),/门打开了/)
  assert.equal(applyAction(s,id,'open',1),'')
  assert.equal(applyAction(s,id,'start',1),'')
  act(s,id,'load',2)
  assert.equal(s.hand,'empty')
  act(s,id,'close',3)
  assert.equal(s.trialJPY,0)
  assert.match(actionFor(s,id).detail,/75 秒 · ¥900/)
  act(s,id,'start',4)
  for(let i=0;i<25;i++){assert.equal(applyAction(s,id,'start',6),'');assert.match(act(s,id,'running',6),/剩余/)}
  assert.equal(s.trialJPY,900);assert.equal(s.cycles,1)
  assert.equal(tick(s,37).length,0);assert.match(actionFor(s,id).detail,/漂洗/)
  assert.equal(tick(s,50).length,0);assert.match(actionFor(s,id).detail,/脱水/)
  assert.equal(tick(s,60).length,0);assert.match(actionFor(s,id).detail,/烘干/)
  assert.equal(tick(s,78.99).length,0);assert.equal(actionFor(s,id).remaining,1)
  const json=JSON.stringify(s),r=JSON.parse(json)
  assert.deepEqual(tick(r,79),[1])
  assert.equal(actionFor(r,id).progress,1)
  act(r,id,'collect',80);assert.equal(r.hand,'dry');assert.equal(r.machines[id].phase,'unloaded')
  fold(r);assert.equal(r.folded,1);act(r,id,'reset',80);assert.equal(r.machines[id].phase,'idle')
})
test('错误衣物不会启动；可以关空门；拿正确衣物后走对应面板',()=>{
  const s=newVisit();takeBag(s);assert.equal(actionFor(s,3).key,'need-item');assert.match(act(s,3,'need-item',1),/湿毛巾/)
  takeBag(s,'wet');takeBag(s,'wet');assert.equal(s.hand,'wet')
  act(s,3,'open',2);storeBag(s);assert.equal(actionFor(s,3).key,'close-empty')
  act(s,3,'close-empty',2);assert.equal(s.machines[3].phase,'idle')
  takeBag(s,'wet')
  for(const [i,k] of ['open','load','close','start'].entries())act(s,3,k,i+4)
  assert.equal(s.trialJPY,200);tick(s,37)
  takeShoes(s);assert.equal(actionFor(s,3).key,'free-hand');assert.match(act(s,3,'free-hand',37),/腾出手/)
  storeBag(s);act(s,3,'collect',37);assert.equal(s.hand,'dry')
})
test('两台鞋机分别识别干鞋和洗后湿鞋，完成后可归位',()=>{
  const s=newVisit();takeShoes(s);assert.equal(actionFor(s,6).key,'need-item')
  for(const k of ['open','load','close','start'])act(s,5,k,1)
  tick(s,36);act(s,5,'collect',36);assert.equal(s.hand,'washedShoes')
  for(const k of ['open','load','close','start'])act(s,6,k,37)
  assert.equal(s.trialJPY,300);tick(s,62);act(s,6,'collect',62)
  assert.equal(s.hand,'dryShoes');takeShoes(s);assert.equal(s.shoesFinished,1)
})
test('更新时间未知时不能启动或销毁状态；指南均在面板可显示的长度内',()=>{
  const s=newVisit();takeBag(s)
  for(const k of ['open','load','close'])act(s,2,k,1)
  const before=JSON.stringify(s)
  assert.equal(applyAction(s,2,'start',NaN),'');assert.equal(JSON.stringify(s),before)
  for(const id of [1,2,3,4,5,6]){
    for(const phase of ['idle','open','loaded','closed','running','done','unloaded']){
      s.machines[id].phase=phase
      const a=actionFor(s,id)
      assert.ok(a.title.length<=10 && a.detail.length<=14,JSON.stringify(a))
      assert.equal(a.fee,MACHINES[id].fee)
    }
  }
})
