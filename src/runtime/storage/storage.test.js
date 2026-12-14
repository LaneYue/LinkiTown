import test from 'node:test'
import assert from 'node:assert/strict'
import {createMemoryBackend,createStorage} from './index.js'

const key='town:economy'
const save=(storage,data)=>storage.transact(key,1,()=>({data,result:true}))

test('按档案和模块读取新副本，重新打开时保留暂缺模块的数据',async()=>{
  const backend=createMemoryBackend()
  const a=createStorage({profile:'a:b',backend})
  const b=createStorage({profile:'a',backend})
  assert.equal(await a.read('c',1),undefined)
  const order={items:['咖啡']}
  const result=await a.transact('c',1,previous=>{
    assert.equal(previous,undefined)
    return {data:order,result:order.items}
  })
  result.push('布丁')
  const snapshot=await a.read('c',1)
  assert.deepEqual(snapshot,{items:['咖啡']})
  snapshot.items.length=0
  assert.equal(await b.read('b:c',1),undefined)
  await b.transact('b:c',1,()=>({data:null,result:null}))
  await save(a,{balance:300})
  await save(b,{balance:500})
  const reopened=createStorage({profile:'a:b',backend})
  assert.deepEqual(await reopened.read('c',1),{items:['咖啡']})
  assert.equal(await b.read('b:c',1),null)
  assert.deepEqual(await reopened.read(key,1),{balance:300})
  assert.deepEqual(await b.read(key,1),{balance:500})
})

test('同一键的两笔订单争最后一件库存，只有持久化完成后才返回',async()=>{
  const source=createMemoryBackend()
  const writing=Promise.withResolvers(),commit=Promise.withResolvers()
  const backend={...source,async setItem(name,raw){
    if(name.includes(key) && JSON.parse(raw).data.stock===0){
      writing.resolve()
      await commit.promise
    }
    source.setItem(name,raw)
  }}
  const a=createStorage({backend}),b=createStorage({backend})
  await save(a,{stock:1})
  const log=[]
  const buy=id=>data=>{
    log.push(id)
    if(!data.stock)throw Error('已售完')
    data.stock--
    data.owner=id
    return {data,result:id}
  }
  const first=a.transact(key,1,buy('甲')).then(id=>{log.push('已提交');return id})
  await writing.promise
  const second=assert.rejects(b.transact(key,1,buy('乙')),/已售完/)
  assert.equal(await b.transact('garden:state',1,()=>({data:1,result:'ok'})),'ok')
  assert.deepEqual(log,['甲'])
  commit.resolve()
  assert.equal(await first,'甲')
  await second
  assert.deepEqual(await b.read(key,1),{stock:0,owner:'甲'})
})

test('读取旧存档时按顺序升级一次，更新版本不被旧模块覆盖',async()=>{
  const backend=createMemoryBackend()
  const first=createStorage({backend})
  await save(first,{stock:3})
  const calls=[]
  const upgraded=createStorage({backend,migrations:{[key]:{
    1:data=>{calls.push(1);return {left:data.stock}},
    2:data=>{calls.push(2);return {...data,orders:[]}}
  }}})
  assert.deepEqual(await upgraded.read(key,3),{left:3,orders:[]})
  await upgraded.read(key,3)
  assert.deepEqual(calls,[1,2])
  await assert.rejects(first.read(key,1),/拒绝降级/)
  let ran=false
  await assert.rejects(first.transact(key,1,()=>{ran=true}),/拒绝降级/)
  assert.equal(ran,false)
  assert.deepEqual(await createStorage({backend}).read(key,3),{left:3,orders:[]})
})

test('缺失、失败、异步的迁移与交易，写入失败都不留下中间版本',async()=>{
  const backend=createMemoryBackend()
  const source=createStorage({backend})
  await save(source,{stock:1})
  const migrating=next=>createStorage({backend,migrations:{[key]:{
    1:data=>{data.stock+=1;return data},
    2:next
  }}})
  await assert.rejects(migrating().read(key,3),/缺少/)
  await assert.rejects(migrating(()=>{throw Error('失败')}).read(key,3),/失败/)
  await assert.rejects(migrating(async d=>d).read(key,3),/同步/)
  const client=migrating(data=>data)
  await assert.rejects(client.transact(key,3,data=>{data.stock=0;throw Error('取消')}),/取消/)
  await assert.rejects(client.transact(key,3,async()=>{throw Error('异步')}),/同步/)
  const original=backend.setItem
  backend.setItem=async()=>{throw Error('空间不足')}
  await assert.rejects(client.read(key,3),/空间不足/)
  await assert.rejects(client.transact(key,3,data=>({data,result:'未提交'})),/空间不足/)
  backend.setItem=original
  assert.deepEqual(await source.read(key,1),{stock:1})
  assert.equal(await client.transact(key,3,data=>({data,result:data.stock})),2)
  assert.deepEqual(await client.read(key,3),{stock:2})
})

test('非法回调、不可序列化的值、损坏的存档均不会覆盖历史数据',async()=>{
  const backend=createMemoryBackend()
  const client=createStorage({backend})
  await save(client,0)
  await assert.rejects(client.transact(key,1,()=>({result:true})),/data/)
  await assert.rejects(client.transact(key,1,()=>({data:1,result:Promise.resolve(1)})),/同步/)
  const loop={}
  loop.self=loop
  for(const bad of [loop,NaN,Infinity,{price:undefined},new Set([1]),new Array(2),1n]){
    await assert.rejects(save(client,bad),TypeError)
  }
  assert.equal(await client.read(key,1),0)
  let writes=0
  for(const raw of ['{','{}','null','{"version":0,"data":1}','{"version":1,"data":1e400}']){
    const broken=createStorage({backend:{getItem:()=>raw,setItem:()=>writes++}})
    await assert.rejects(save(broken,1))
  }
  assert.equal(writes,0)
})

test('浏览器默认后端保留既有键，读写使用同名 Web Lock，取不到后端时会话内可用',async t=>{
  function replace(name,descriptor){
    const previous=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{...descriptor,configurable:true})
    t.after(()=>{
      if(previous)Object.defineProperty(globalThis,name,previous)
      else delete globalThis[name]
    })
  }
  const backend=createMemoryBackend()
  backend.setItem('tsukimi.visits','7')
  const names=[]
  replace('navigator',{value:{locks:{request(name,task){names.push(name);return task()}}}})
  let blocked=false
  replace('localStorage',{get(){if(blocked)throw Error('不可用');return backend}})
  await save(createStorage(),{visits:1})
  assert.deepEqual(await createStorage().read(key,1),{visits:1})
  assert.equal(backend.getItem('tsukimi.visits'),'7')
  assert.equal(names.length,2)
  assert.equal(names[0],names[1])
  blocked=true
  await save(createStorage(),{visits:2})
  assert.deepEqual(await createStorage().read(key,1),{visits:2})
  assert.equal(names.length,2)
  blocked=false
  assert.deepEqual(await createStorage().read(key,1),{visits:1})
})
