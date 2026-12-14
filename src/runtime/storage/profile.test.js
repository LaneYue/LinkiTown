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
