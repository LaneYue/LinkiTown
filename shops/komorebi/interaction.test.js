import test from 'node:test'
import {setImmediate} from 'node:timers/promises'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createShop} from './index.js'
import {menu} from './service.js'
import {tastingNotes} from './tablet.js'

function fixture(storage,confirmPickup){
 const root=new T.Group(),state={},targets=new Map(),say=[],sales=new Set()
 let rest=false,menu=null,last
 const ctx={
  root,state,storage,confirmPickup,cuboid:(...args)=>{
   assert(args.slice(0,6).every(Number.isFinite))
   assert(args.slice(3,6).every(x=>x>0))
  },block(){},sign(_text,x,y,z,w,h){
   const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial())
   mesh.position.set(x,y,z);root.add(mesh);return mesh
  },priceTag(...[_offer,x,y,z,w,h]){return this.sign('',x,y,z,w,h)},
  sell(mesh,id,fn){sales.add(id);targets.set(mesh,fn)},
  interact(mesh,fn,range){assert(mesh?.isMesh&&!mesh.isInstancedMesh);assert(!targets.has(mesh));assert(range<=4);targets.set(mesh,fn)},
  openMenu(conf){menu=conf;return true},say:s=>say.push(s),
  rest(){rest=!rest;return rest},get resting(){return rest}
 }
 const shop=createShop(ctx)
 const available=(predicate)=>[...targets].filter(([m])=>predicate(m.name))
 const tick=(dt=.05,inside=true)=>{last=last??new T.Vector3(0,0,-.8);shop.update({dt,time:5,player:last,inside,resting:rest})}
 const use=name=>{const m=available(x=>x===name);assert.equal(m.length,1,name);m[0][1]()}
 const m=name=>available(x=>x===name)[0][0]
 const setLoc=y=>{last=new T.Vector3(0,y,-.8)}
 return {root,state,sales,targets,available,tick,use,m,setLoc,say,stand(){rest=false;tick()},
  get menu(){return menu},get held(){return shop.heldItem},dispose(){shop.dispose()}}
}
test('the counter has one order screen, a flush pickup sticker and no legacy stands',()=>{
 const f=fixture();try{
  assert.equal(f.sales.size,0)
  assert.equal(f.sales.has('pudding'),false)
  assert(!f.available(x=>x.startsWith('sonder-retail-')||x==='sonder-beer'||x==='sonder-cake-menu').length)
  assert(!f.targets.has(f.root.getObjectByName('Sonder · tasting cards')))
  const normal=new T.Vector3(0,0,1).applyQuaternion(f.m('sonder-pickup').quaternion)
  assert(normal.y>.999)
  assert(Math.abs(f.m('sonder-pickup').position.y-1.005)<.003)
  assert.equal(f.available(x=>x.startsWith('sonder-seat-')).length,22)
  assert.equal(f.available(x=>x.startsWith('sonder-seat-camp-')).length,4)
  assert.equal(f.available(x=>x==='sonder-station-dripper').length,0)
  assert(f.available(x=>x.startsWith('sonder-seat-terrace')).length>=3)
  const {min,max}=new T.Box3().setFromObject(f.root,true)
  assert(min.x>=-6.001&&max.x<=6.001&&min.z>=-6.001&&max.z<=2.501&&min.y>=-.02&&max.y<=7.001,
   JSON.stringify({min,max}))
  f.tick();for(const [m] of f.available(x=>x.startsWith('sonder-item-')))assert.equal(m.visible,false)
 }finally{f.dispose()}
})
test('round trip into every seat: prepare, take upstairs or downstairs, serve, taste each and start again',async()=>{
 const f=fixture();try{
  const seats=f.available(x=>x.startsWith('sonder-seat-'))
  for(const [mesh] of seats){
   const id=mesh.name.slice('sonder-seat-'.length)
   f.setLoc(0);f.tick();f.use('sonder-menu')
   assert.equal(f.menu.layout,'tablet')
   assert.equal(f.menu.service,'pickup')
   assert.equal(f.menu.tabletDisplay,f.m('sonder-menu').parent)
   assert.equal(f.menu.items.length,10)
   assert.equal(await f.menu.onConfirm([{id:'fig',quantity:1},{id:'peach',quantity:1}],{total:1470,balance:8530},false),true)
   f.use('sonder-pickup');assert.equal(f.state.sonderOrder.status,'preparing')
   for(let i=0;i<65;i++)f.tick()
   f.use('sonder-pickup');assert.equal(f.state.sonderOrder.status,'carrying')
   f.setLoc(/window|terrace|camp/.test(id)?3.06:0);f.tick();f.use(mesh.name)
   assert.equal(f.state.sonderOrder.seat,id)
   for(const course of ['cake','drink']){
    const target='sonder-item-'+id+'-'+course
    assert(f.m(target).visible)
    for(let i=0;i<3;i++){
     f.use(target);f.use(target) // ignored while the animation is still active
     for(let j=0;j<14;j++)f.tick()
    }
    assert(!f.m(target).visible)
   }
   assert.equal(f.state.sonderOrder.status,'done')
   f.stand()
  }
 }finally{f.dispose()}
})

test('wall print shares every item and price with the only order screen',()=>{
 const f=fixture()
 try{
  const texts=[]
  const printContext=new Proxy({
   createLinearGradient:()=>({addColorStop(){}}),
   fillText:s=>texts.push(s)
  },{get:(g,k)=>g[k]??(()=>{})})
  tastingNotes(printContext,1536,601)
  f.tick();f.use('sonder-menu')
  assert.deepEqual(f.menu.items.map(v=>v.id),menu.map(v=>v.id))
  for(const item of f.menu.items){
   assert(texts.includes(item.label))
   assert(texts.includes('¥'+item.priceJPY))
   assert.match(item.image,/^data:image\/webp;base64,/)
   assert(item.image.length>1000)
   assert.equal(item.pickupSlot,item.group==='甜点'?'cake':'drink')
  }
  assert(!texts.some(s=>/手冲|布丁/.test(s)))
 }finally{f.dispose()}
})
test('host receipt is required. Takeaway bypasses the dining tray and validates the player location',async()=>{
 const f=fixture()
 try{
  f.tick();f.use('sonder-menu')
  for(const item of menu){
   const lines=[{id:item.id,quantity:1}]
   assert.equal(await f.menu.canOrder(lines,true),true)
   assert.equal(await f.menu.onConfirm(lines),false)
   assert.equal(await f.menu.onConfirm(lines,{total:item.priceJPY,balance:9000},true),true)
   assert.match(f.say.at(-1),/已放进背包/)
   assert.equal(f.state.sonderOrder,undefined)
  }
  assert(!await f.menu.canOrder([{id:'fig',quantity:1},{id:'latte',quantity:1}],true))
  f.tick(.05,false)
  assert(!await f.menu.canOrder([{id:'latte',quantity:1}],true))
 }finally{f.dispose()}
})
test('a paid latte and free lemonade are both set down, including when seated during preparation',async()=>{
 const f=fixture()
 try{
  f.tick();f.use('sonder-menu')
  const order=[{id:'latte',quantity:1}]
  assert(await f.menu.canOrder(order,false,true))
  await f.menu.onConfirm(order,{total:580,balance:9420},false,true)
  f.tick()
  assert(f.held)
  f.use('sonder-seat-salon-1')
  for(let i=0;i<68;i++)f.tick()
  const water=f.m('sonder-cup').parent,coffee=f.root.getObjectByName('sonder-latte')
  assert.equal(f.state.sonderOrder.status,'served')
  assert.equal(f.held,null)
  const pos=mesh=>mesh.getWorldPosition(new T.Vector3())
  assert.ok(pos(water).distanceTo(pos(coffee))>.105)
  assert.ok(pos(water).distanceTo(pos(coffee))<.29)
  f.use('sonder-cup')
  for(let i=0;i<21;i++)f.tick()
  assert.equal(f.held,null)
  f.stand();assert.match(f.held.label,/2\/3/)
  f.use('sonder-seat-salon-2');f.tick()
  assert.equal(f.state.sonderOrder.seat,'salon-2')
  assert.equal(f.held,null)
 }finally{f.dispose()}
})

test('同档重开从已付单恢复制作、剩余份量和配水，收据重试不会重新出餐',async()=>{
 const db=new Map()
 const storage={
  async read(key){return structuredClone(db.get(key))},
  async transact(key,version,change){
   const {data,result}=change(structuredClone(db.get(key)))
   db.set(key,structuredClone(data))
   return structuredClone(result)
  }
 }
 const cart=[{id:'latte',quantity:1}],receipt={requestId:'latte-1',total:580,balance:9420}
 let f=fixture(storage)
 try{
  f.tick();f.use('sonder-menu')
  const tablet=f.menu
  assert(await tablet.canOrder(cart,false,true))
  assert(await tablet.onConfirm(cart,receipt,false,true))
  assert.equal(f.state.sonderOrder.status,'preparing')
  f.dispose()
  f=fixture(storage);await setImmediate()
  assert.equal(f.state.sonderOrder.requestId,receipt.requestId)
  for(let i=0;i<68;i++)f.tick()
  assert(f.root.getObjectByName('sonder-ready-tray').visible)
  f.use('sonder-pickup');f.use('sonder-seat-salon-1')
  assert.equal(f.state.sonderOrder.status,'served')
  f.use('sonder-item-salon-1-drink')
  for(let i=0;i<14;i++)f.tick()
  await setImmediate()
  f.use('sonder-cup')
  for(let i=0;i<21;i++)f.tick()
  await setImmediate()
  f.dispose()
  f=fixture(storage);await setImmediate();f.tick()
  assert.equal(f.state.sonderOrder.status,'ready')
  assert.equal(f.state.sonderOrder.lines[0].left,2)
  assert.match(f.held.label,/2\/3/)
  f.use('sonder-seat-salon-2')
  for(let i=0;i<2;i++){
   f.use('sonder-item-salon-2-drink')
   for(let j=0;j<14;j++)f.tick()
   await setImmediate()
  }
  assert.equal(f.state.sonderOrder.status,'done')
  f.dispose()
  f=fixture(storage);await setImmediate();f.tick();f.use('sonder-menu')
  assert(await f.menu.onConfirm(cart,receipt,false,true))
  assert.equal(f.state.sonderOrder.status,'done')
  assert.equal(f.state.sonderOrder.lines[0].left,0)
  assert(!f.root.getObjectByName('sonder-ready-tray').visible)
  assert.match(f.held.label,/2\/3/)
 }finally{f.dispose()}
})

test('恢复已落盘堂食单时主动核销同单号凭单，核销失败也不阻断取餐或点单',async()=>{
 const db=new Map(),confirmed=[]
 const storage={
  async read(key){return structuredClone(db.get(key))},
  async transact(key,version,change){
   const {data,result}=change(structuredClone(db.get(key)))
   db.set(key,structuredClone(data))
   return structuredClone(result)
  }
 }
 const cart=[{id:'latte',quantity:1}],receipt={requestId:'latte-2',total:580,balance:9420}
 let f=fixture(storage)
 try{
  f.tick();f.use('sonder-menu')
  assert(await f.menu.onConfirm(cart,receipt,false,false))
  f.dispose()
  f=fixture(storage,async id=>{confirmed.push(id);throw Error('offline')})
  await setImmediate()
  assert.deepEqual(confirmed,['latte-2'])
  f.tick();f.use('sonder-menu')
  await setImmediate()
  assert.deepEqual(confirmed,['latte-2','latte-2'])
  assert.doesNotMatch(f.say.at(-1)??'',/无法读取本店存档/)
 }finally{f.dispose()}
})
