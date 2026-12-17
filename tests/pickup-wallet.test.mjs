import test from 'node:test'
import assert from 'node:assert/strict'
import {Group, PerspectiveCamera, Scene, Texture, Vector3} from 'three'
import {createStreet} from '../src/city/street.js'
import {createRuntime} from '../src/core/runtime.js'
import {createEconomy} from '../src/modules/economy.js'
import {createCheckout, tradingModule} from '../src/modules/trading.js'
import {createStorage, createMemoryBackend} from '../src/runtime/storage/index.js'
import {mountShop, SIDEWALK} from '../src/city/shop.js'
import {readMenu} from '../src/city/dining.js'
import meta from './fixtures/counter-cafe/shop.json' with {type:'json'}
import offers from './fixtures/counter-cafe/offers.json' with {type:'json'}
import business from './fixtures/counter-cafe/business.json' with {type:'json'}

function counter(t, balance=10000){
  let checkout,menu
  const orders=[],sales=[]
  const runtime=createRuntime([
    tradingModule({shops:[{id:meta.id,offers,business}],balance}),
    {id:'town:street',requires:['economy'],setup(ctx){
      checkout=createCheckout(ctx)
      ctx.events.on('economy:purchased',sale=>sales.push(sale))
    }}
  ])
  t.after(runtime.dispose)
  const shop=mountShop(meta,ctx=>{
    const tablet=ctx.sign('点单',0,1.55,-1,.44,.3)
    ctx.interact(tablet,()=>ctx.openMenu({
      layout:'tablet',service:'pickup',complimentary:'柠檬水',
      items:offers.map(({id,name,price,category})=>({
        id:'dish-'+id,group:category,sku:id,priceJPY:price,label:name,image:'data:image/png;base64,YWJj'
      })),
      canOrder:(cart,pack,water)=>cart.length<=2&&!(pack&&water),
      onConfirm:(cart,receipt,pack,water)=>orders.push({cart,receipt,pack,water})
    }))
  },()=>{},{},checkout,{openMenu(options){
    menu=readMenu(options)
    return !!menu
  }})
  t.after(shop.dispose)
  const camera=new PerspectiveCamera(66,1,.035,50)
  camera.position.y=SIDEWALK+1.55
  camera.updateMatrixWorld()
  return {open(){shop.pick(camera).use();return menu},orders,sales,checkout}
}

test('柜台在确认付款时核价，堂食整单仅扣一笔且不重复入包',async t=>{
  const {open,checkout,orders,sales}=counter(t)
  const menu=open(),[coffee,cake]=menu.items
  assert.equal((await menu.prices()).balance,10000)
  assert.equal(orders.length,0)
  await assert.rejects(menu.pay([{...coffee,priceJPY:1}],false),/售价已更新/)
  await assert.rejects(menu.pay([coffee,coffee],false),/重新选择/)
  assert.equal(orders.length,0)
  const first=menu.pay([coffee,cake],false,true)
  await assert.rejects(menu.pay([coffee,cake],false,true),/重复/)
  assert.equal((await first).total,770)
  await assert.rejects(menu.pay([coffee],false),/重复/)
  assert.equal(orders.length,1)
  assert.equal(orders[0].water,true)
  assert.equal(orders[0].receipt.total,770)
  assert.equal(sales.length,1)
  assert.deepEqual(await checkout.read(),{balance:9230,items:{}})
})

test('余额不足不出餐，允许更改订单。外带仅限一件并进入背包',async t=>{
  const {open,checkout,orders}=counter(t,450)
  const menu=open(),[coffee,cake]=menu.items
  await assert.rejects(menu.pay([coffee,cake],false),/余额不足/)
  await assert.rejects(menu.pay([coffee,cake],true),/重新选择/)
  await assert.rejects(menu.pay([coffee],true,true),/订单已变化/)
  assert.equal(orders.length,0)
  assert.equal((await menu.prices()).balance,450)
  await menu.pay([coffee],true)
  assert.equal(orders[0].pack,true)
  assert.deepEqual(await checkout.read(),{balance:0,items:{'komorebi:coffee':1}})
})

test('经营中的旧店增加商品时保留已售罄的库存，只对新品初始化一次',async()=>{
  const backend=createMemoryBackend(),shopId=meta.id,actor='player'
  const open=menu=>createEconomy({storage:createStorage({backend}),
    accounts:[{id:actor,balance:10000}],shops:[{id:shopId,business,offers:menu}]})
  const old=open(offers.slice(0,1))
  await old.property.change(actor,{shopId,action:'buy',requestId:'buy'})
  await old.purchase(actor,{shopId,requestId:'coffee',lines:[{sku:'coffee',quantity:4}]})
  const fresh=open(offers)
  assert.equal((await fresh.business.quote(shopId,'coffee')).stock,0)
  assert.equal((await fresh.business.quote(shopId,'pudding')).stock,4)
  await fresh.purchase(actor,{shopId,dineIn:true,requestId:'new',lines:[{sku:'pudding',quantity:1}]})
  assert.equal((await open(offers).business.quote(shopId,'pudding')).stock,3)
})


test('携带物可过街，独立音效只在店内生效，保留全局静音',t=>{
  const item={model:new Group(),use(){},label:'喝水'}
  let quiet=false,held=false,muted=false
  const audio={muted:true,setQuiet(v){quiet=v}}
  const home={glowMap:new Texture(),reflection:{texture:new Texture()},clock:{value:0},store:{audio}}
  const street=createStreet(new Scene(),home,[{meta,factory:()=>ctx=>{
    ctx.box(1,.9,-1,.3,.3,.3,0xffffff)
    return {
      update(frame){held ||= frame.inside;muted=frame.muted;this.quiet=frame.inside},
      get heldItem(){return held?item:null}
    }
  }}],meta.id)
  t.after(street.dispose)
  const position=new Vector3(16,.171,-.8)
  street.frame(1,.016,{position},.9)
  assert.equal(quiet,true)
  assert.equal(muted,true)
  assert.equal(street.heldItem,item)
  position.set(0,.005,5)
  street.frame(2,.016,{position},.9)
  assert.equal(street.lot,0)
  assert.equal(quiet,false)
  assert.equal(audio.muted,true)
  assert.equal(street.heldItem,item)
})
