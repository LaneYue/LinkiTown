import test from 'node:test'
import assert from 'node:assert/strict'
import {createProfile,shopStorage} from './profile.js'
import {createMemoryBackend} from './index.js'

test('旧便利店首次访问、购买记录和店员问候仍按原键读写，切档不串档',()=>{
  const db=createMemoryBackend()
  db.setItem('tsukimi.visits','7')
  db.setItem('tsukimi.chisa','yes')
  const primary=createProfile(' ',db)
  assert.deepEqual(primary.history,{visits:7,star:false,metChisa:true})
  primary.remember({...primary.history,visits:8,star:true})
  assert.equal(db.getItem('tsukimi.candy'),'yes')
  const other=createProfile('night',db)
  assert.deepEqual(other.history,{visits:0,star:false,metChisa:false})
  other.remember({...other.history,visits:1})
  assert.equal(createProfile('night',db).history.visits,1)
  assert.equal(createProfile('default',db).history.visits,8)
})

test('两个店和公共交易可独立使用同一键',async()=>{
  const backend=createMemoryBackend()
  const {storage}=createProfile('a',backend)
  const cafe=shopStorage(storage,'cafe')
  const key='town:economy'
  await cafe.transact(key,1,()=>({data:{stamp:2},result:null}))
  assert.equal(await storage.read(key,1),undefined)
  assert.equal(await shopStorage(storage,'flower').read(key,1),undefined)
  assert.deepEqual(await shopStorage(createProfile('a',backend).storage,'cafe').read(key,1),{stamp:2})
})

test('重开档案后店铺可逐步升级，迁移不串店，读写共用同一条迁移链', async()=>{
  const db=createMemoryBackend()
  const open=id=>shopStorage(createProfile('a',db).storage,id)
  for(const id of ['cafe','flower'])await open(id).transact('stamp',1,()=>({data:{points:3},result:null}))
  const cafe=open('cafe')
  cafe.registerMigration('stamp',1,old=>({count:old.points}))
  assert.deepEqual(await cafe.read('stamp',2),{count:3})
  assert.deepEqual(await open('cafe').read('stamp',2),{count:3})
  await assert.rejects(open('flower').read('stamp',2),/缺少/)
  const flower=open('flower')
  flower.registerMigration('stamp',1,old=>({count:old.points}))
  flower.registerMigration('stamp',2,()=>{throw Error('失败')})
  await assert.rejects(flower.read('stamp',3),/失败/)
  assert.deepEqual(await flower.read('stamp',1),{points:3})
  assert.equal(await flower.transact('stamp',2,v=>({data:v,result:v.count})),3)
})
