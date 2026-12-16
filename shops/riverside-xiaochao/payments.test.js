import test from 'node:test'
import assert from 'node:assert/strict'
import {createService,drinks,options} from './dining.js'
import {createPayments} from './payments.js'
import offers from './offers.json' with {type:'json'}

test('平板的十六份主食和四款饮品都与街区价格、名称及交付方式一致',()=>{
  assert.equal(offers.length,20)
  assert.deepEqual(offers.map(x=>[x.id,x.name,x.price,x.delivery]),
    [...options,...drinks].map(x=>[x.id,x.label??x.name,x.yen,'on-site']))
})

test('同桌饮品和热菜合并结账：等待期间锁定本桌；失败解锁且保留原账单',async()=>{
  const service=createService(2),payments=createPayments({})
  assert.ok(service.addDrinks(0,['cola','cola','mung-bean']))
  assert.ok(service.order(0,'mapo-rice'))
  assert.equal(service.beginCheckout(0),null)
  service.tick(6)
  const ticket=service.beginCheckout(0)
  assert.equal(ticket.total,1770)
  const hold=Promise.withResolvers()
  const attempt=payments.pay(lines=>{
    assert.deepEqual(lines,[
      {sku:'cola',quantity:2,quotedPrice:250},
      {sku:'mung-bean',quantity:1,quotedPrice:320},
      {sku:'mapo-rice',quantity:1,quotedPrice:950}
    ])
    return hold.promise
  },ticket.lines,ticket.total)
  assert.ok(payments.pending)
  assert.equal(service.beginCheckout(0),null)
  assert.equal(service.addDrinks(0,['cola']),false)
  assert.equal(service.order(1,'pork-noodles'),true)
  await assert.rejects(payments.pay(()=>assert.fail(),ticket.lines,ticket.total),/正在结账/)
  hold.reject(Error('余额不足'))
  await assert.rejects(attempt,/余额不足/)
  service.finishCheckout(0,ticket,false)
  assert.equal(service.places[0].bill,1770)
  const again=service.beginCheckout(0)
  const closed=await payments.pay(async()=>({total:1770}),again.lines,again.total)
  assert.equal(service.finishCheckout(0,again,closed.total===again.total),true)
  assert.equal(service.places[0].bill,0)
  assert.equal(service.places[1].bill,1180)
  assert.equal(payments.pending,false)
})

test('拒绝错价、错误 SKU、非法数量、未接入钱包及卸载后的支付请求',async()=>{
  const controller=new AbortController(),payments=createPayments(controller)
  const noCharge=()=>assert.fail('不应提交交易')
  const lines=[{id:'mala-noodles',quantity:1}]
  await assert.rejects(payments.pay(noCharge,lines,1000),/账单有变/)
  await assert.rejects(payments.pay(noCharge,[{id:'salt'}],180),/核对账单/)
  await assert.rejects(payments.pay(noCharge,[{id:'cola',quantity:0}],250),/核对账单/)
  await assert.rejects(payments.pay(null,lines,1280),/钱包/)
  controller.abort()
  await assert.rejects(payments.pay(noCharge,lines,1280),/钱包/)
})
