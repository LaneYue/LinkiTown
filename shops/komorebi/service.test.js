import test from 'node:test'
import assert from 'node:assert/strict'
import {createService,menu,STEPS} from './service.js'
const one=id=>({id,quantity:1})
test('menu is distinct and complete',()=> {
 assert.equal(menu.length,10);assert.equal(new Set(menu.map(m=>m.id)).size,10)
 assert.equal(menu.filter(m=>m.course==='cake').length,2)
})
test('only one fresh dessert and one drink; invalid input keeps order empty',()=>{
 const state={},s=createService(state)
 for(const cart of [[],[one('foo')],[one('toString')],[{id:'fig',quantity:2}],
  [one('fig'),one('citrus')],[one('porter'),one('ume')],[one('citrus'),one('peach'),one('fig')]])assert.equal(s.place(cart),false)
 assert.equal(state.sonderOrder,undefined);assert.equal(s.place([one('fig'),one('flat-white')]),true)
 assert.equal(s.order.total,1400);assert.equal(s.place([one('porter')]),false)
})
test('live sequence cannot pick up before ready, double pickup or consume across seats',()=>{
 const s=createService({});s.place([one('fig'),one('peach')])
 assert.equal(s.pickup(),false);assert.equal(s.serve('a'),false);assert.equal(s.tick(Infinity),false)
 assert.equal(s.tick(1.2),false);assert.equal(s.tick(2.1),true)
 assert.equal(s.pickup(),true);assert.equal(s.pickup(),false)
 assert.equal(s.serve('window-a'),true);assert.equal(s.serve('bar-a'),false)
 assert.equal(s.consume('bar-a','cake'),false)
 for(let i=0;i<STEPS;i++)assert.equal(s.consume('window-a','cake'),true)
 assert.equal(s.available,false);assert.equal(s.consume('window-a','cake'),false)
 for(let i=0;i<STEPS;i++)assert.equal(s.consume('window-a','drink'),true)
 assert.equal(s.order.status,'done');assert.equal(s.available,true)
 assert.equal(s.place([one('citrus')]),true)
})
test('unmount state is JSON-serializable at every stage and resumes exactly once',()=>{
 let s=createService({});s.place([one('citrus')]);s.tick(.25)
 s=createService(JSON.parse(JSON.stringify({sonderOrder:s.order})))
 assert.equal(s.tick(.5),false);assert.equal(s.tick(.7),true);assert.equal(s.pickup(),true)
 s=createService(JSON.parse(JSON.stringify({sonderOrder:s.order})));assert.equal(s.serve('roof'),true);s.consume('roof','cake')
 s=createService(JSON.parse(JSON.stringify({sonderOrder:s.order})));assert.equal(s.order.lines[0].left,2)
})

test('retired items are not served and a stale order does not lock the tablet',()=>{
 const state={sonderOrder:{status:'served',lines:[{id:'pudding',left:3}]}}
 const service=createService(state)
 assert.equal(service.order,null)
 assert.equal(service.available,true)
 for(const id of ['pudding','pour-over'])assert.equal(service.place([one(id)]),false)
 assert.equal(service.place([one('flat-white')]),true)
 assert.equal(service.order.total,620)
})

test('恢复时校验配水份量，跨标签页换单时 drinkWater 不覆盖本地进度',async()=>{
 const saved={requestId:'r1',status:'ready',readyAt:0,waterLeft:9,lines:[{id:'latte',left:2}]}
 const storage={
  async read(){return structuredClone(saved)},
  async transact(_key,_version,change){
   const next=structuredClone(saved)
   next.requestId='other-tab'
   return change(next).result
  }
 }
 const service=createService({},storage)
 await service.restore()
 assert.equal(service.order.waterLeft,0)
 service.order.waterLeft=2
 await assert.rejects(service.drinkWater('r1',1),/订单已变化/)
 assert.equal(service.order.waterLeft,2)
 assert.equal(service.drinkWater('r1',-1),undefined)
})
