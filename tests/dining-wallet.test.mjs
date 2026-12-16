import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {createRuntime} from '../src/core/runtime.js'
import {tradingModule,createCheckout} from '../src/modules/trading.js'
import {createMemoryBackend,createStorage} from '../src/runtime/storage/index.js'
import {mountShop,SIDEWALK} from '../src/city/shop.js'

const meta={id:'diner',lot:1,indoor:[-2,-3,2,1]}
const shops=[{id:meta.id,offers:[
  {id:'rice',name:'炒饭',price:640,delivery:'on-site'},
  {id:'tea',name:'凉茶',price:180,delivery:'on-site'},
  {id:'box',name:'外带点心',price:100}
]}]
const cart=[{sku:'rice',quantity:1,quotedPrice:640},{sku:'tea',quantity:2,quotedPrice:180}]

function wallet(t,{balance=1500,backend=createMemoryBackend()}={}){
  const receipts=[]
  let checkout,account
  const runtime=createRuntime([
    tradingModule({shops,balance,storage:createStorage({backend})}),
    {id:'town:street',requires:['economy'],setup(ctx){
      checkout=createCheckout(ctx)
      account=ctx.services.get('economy:account',1)
      ctx.events.on('economy:purchased',receipt=>receipts.push(receipt))
    }}
  ])
  t.after(runtime.dispose)
  return {checkout,account,receipts}
}

function tablet(t,checkout,onPay,billJPY=1000,bill){
  let menu
  const shop=mountShop(meta,ctx=>{
    const board=ctx.box(0,1,-1,.5,.3,.01,0)
    ctx.interact(board,()=>ctx.openMenu({layout:'tablet',billJPY,onPay,bill}))
  },()=>{},{},checkout,{openMenu:config=>{menu=config;return true}})
  t.after(shop.dispose)
  const camera=new PerspectiveCamera()
  camera.position.y=SIDEWALK+1
  camera.updateMatrixWorld()
  shop.pick(camera).use()
  return {menu,shop}
}

test('平板打开不扣款；整单只扣一次，堂食不发背包，同档案手机保留流水',async t=>{
  const backend=createMemoryBackend()
  const {checkout,receipts}=wallet(t,{backend})
  let calls=0
  const {menu}=tablet(t,checkout,charge=>{calls++;return charge(cart)})
  assert.equal(await menu.readBalance(),1500)
  assert.equal(calls,0)
  const [sale,again]=await Promise.all([menu.onPay(),menu.onPay()])
  assert.equal(sale.requestId,again.requestId)
  assert.equal((await menu.onPay()).requestId,sale.requestId)
  assert.equal(calls,1)
  assert.equal(receipts.length,1)
  assert.deepEqual(await checkout.read(),{balance:500,items:{}})
  assert.deepEqual(await wallet(t,{backend}).account.statement(),{
    balance:500,transactions:[{title:'炒饭 ×1、凉茶 ×2',delta:-1000,balance:500}]
  })
  await checkout.buy(meta.id,[{sku:'box',quantity:1,delivery:'on-site'}])
  assert.deepEqual(await checkout.read(),{balance:400,items:{'diner:box':1}})
})

test('余额不足、总额变化或单价变化均不提交；写入失败后原平板可以重试',async t=>{
  const {checkout,receipts}=wallet(t,{balance:999})
  const pay=(lines=cart,total=1000)=>tablet(t,checkout,charge=>charge(lines),total).menu.onPay()
  await assert.rejects(pay(),/余额不足/)
  await assert.rejects(pay(cart,999),/金额已变化/)
  await assert.rejects(pay([{sku:'rice',quantity:1,quotedPrice:630}],630),/售价已更新/)
  assert.deepEqual(await checkout.read(),{balance:999,items:{}})
  const bill={total:900,canPay:true}
  const stale=tablet(t,checkout,()=>assert.fail('不应授权扣款'),1000,()=>bill).menu
  await assert.rejects(stale.onPay(),/金额已变化/)
  Object.assign(bill,{total:1000,canPay:false})
  await assert.rejects(stale.onPay(),/暂时不能结账/)
  assert.equal(receipts.length,0)

  const backend=createMemoryBackend()
  const w=wallet(t,{backend})
  const {menu}=tablet(t,w.checkout,charge=>charge(cart))
  const fail=t.mock.method(backend,'setItem',()=>{throw Error('写入失败')})
  await assert.rejects(menu.onPay(),/写入失败/)
  fail.mock.restore()
  assert.equal(await menu.readBalance(),1500)
  assert.equal((await menu.onPay()).balance,500)
  assert.equal(w.receipts.length,1)
})

test('平板扣款授权只在回调当次有效，未接钱包与已卸载店铺不能成交',async t=>{
  const {checkout,receipts}=wallet(t)
  let stolen
  const {menu,shop}=tablet(t,checkout,charge=>{stolen=charge;return false})
  await assert.rejects(menu.onPay(),/暂时不能结账/)
  assert.throws(()=>stolen(cart),/重新确认/)
  shop.dispose()
  await assert.rejects(menu.onPay(),/钱包暂不可用/)
  const unsupported=tablet(t,undefined,charge=>charge(cart)).menu
  assert.equal(await unsupported.readBalance(),null)
  await assert.rejects(unsupported.onPay(),/钱包暂不可用/)
  assert.equal(receipts.length,0)
})

test('成交后的店内反馈抛错不允许再次扣款，单次授权不能发起第二笔',async t=>{
  const {checkout,receipts}=wallet(t)
  const errors=t.mock.method(console,'error',()=>{})
  let secondDenied=false
  const {menu}=tablet(t,checkout,async charge=>{
    const sale=charge(cart)
    try{charge(cart)}catch{secondDenied=true}
    await sale
    throw Error('动画已卸载')
  })
  assert.equal((await menu.onPay()).balance,500)
  assert.ok(secondDenied)
  assert.equal((await menu.onPay()).balance,500)
  assert.equal(receipts.length,1)
  assert.match(errors.mock.calls[0].arguments[2].message,/动画已卸载/)
})
