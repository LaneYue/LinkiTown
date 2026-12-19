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

function counter(t, balance=10000, {storage,menuOffers=offers,confirm}={}){
  let checkout,menu
  const orders=[],sales=[]
  const runtime=createRuntime([
    tradingModule({shops:[{id:meta.id,offers:menuOffers,business}],balance,storage}),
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
      onConfirm:confirm??((cart,receipt,pack,water)=>orders.push({cart,receipt,pack,water}))
    }))
  },()=>{},{},checkout,{openMenu(options){
    menu=readMenu(options)
    return !!menu
  }})
  t.after(shop.dispose)
  const camera=new PerspectiveCamera(66,1,.035,50)
  camera.position.y=SIDEWALK+1.55
  camera.updateMatrixWorld()
  return {open(){shop.pick(camera).use();return menu},orders,sales,checkout,dispose(){shop.dispose();runtime.dispose()}}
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

test('已付未出餐可在新运行时按原单重试，售罄仍可取餐，同一笔只扣一次',async t=>{
  const backend=createMemoryBackend()
  const menuOffers=offers.map(offer=>({...offer,stock:1}))
  const boot=(confirm,profile='original')=>counter(t,10000,{
    storage:createStorage({backend,profile}),menuOffers,confirm
  })
  let id
  const first=boot(async (_cart,receipt)=>{
    id=receipt.requestId
    throw Error('出餐中断')
  })
  const menu=first.open()
  await assert.rejects(menu.pay(menu.items,false,true),/已付款/)
  assert.equal(first.sales.length,1)
  const paid=await first.checkout.read()
  assert.deepEqual(paid,{balance:9230,items:{}})
  first.dispose()
  const other=boot(undefined,'other')
  assert.equal((await other.open().prices()).ticket,undefined)
  const refused=boot(()=>false)
  const retry=refused.open()
  const {ticket}=await retry.prices()
  assert.equal(ticket.requestId,id)
  assert.equal(ticket.receipt.total,770)
  await assert.rejects(retry.retryPickup('wrong'),/已处理/)
  await assert.rejects(retry.pay([retry.items[0]],false),/已付款/)
  await assert.rejects(retry.retryPickup(id),/已付款/)
  refused.dispose()

  const next=boot()
  const reopened=next.open()
  const result=await reopened.retryPickup(id)
  await assert.rejects(reopened.retryPickup(id),/已处理/)
  assert.equal(result.requestId,id)
  assert.deepEqual(next.orders,[{cart:[{id:'dish-coffee',quantity:1},{id:'dish-pudding',quantity:1}],
    receipt:ticket.receipt,pack:false,water:true}])
  assert.equal(next.sales.length,0)
  assert.deepEqual(await next.checkout.read(),paid)
  assert.equal(await next.checkout.pendingPickup(meta.id),null)
  assert.deepEqual((await reopened.prices()).list.map(row=>row.stock),[0,0])
})

test('旧存档的停售物品能显示和使用，但不再进入报价和模拟经营',async()=>{
  const backend=createMemoryBackend(),actor='player',shopId=meta.id
  const open=menu=>createEconomy({storage:createStorage({backend}),
    accounts:[{id:actor,balance:10000}],shops:[{id:shopId,business,offers:menu}]})
  const old=open(offers)
  await old.purchase(actor,{shopId,requestId:'treat',lines:[{sku:'pudding',quantity:1}]})
  const next=open([offers[0],{...offers[1],retired:true}])
  const [slot]=(await next.snapshot()).containers[actor].slots
  assert.equal(next.items.describe(slot).name,offers[1].name)
  assert.equal(next.items.describe(slot).usable,true)
  assert.deepEqual((await next.use(actor,{id:slot.id,requestId:'eat'})).receipt.effects,{satiety:20})
  assert.deepEqual((await next.account(actor)).items,{})
  await assert.rejects(next.business.quote(shopId,'pudding'),/找不到商品/)
  await assert.rejects(next.purchase(actor,{shopId,requestId:'more',lines:[{sku:'pudding',quantity:1}]}),/商品不存在/)
  await next.property.change(actor,{shopId,requestId:'shop',action:'buy'})
  assert.deepEqual((await next.business.report(actor,shopId)).products.map(row=>row.sku),['coffee'])
})

test('两家店都提供携带物时，后拿的先显示和使用，释放后恢复前一件',t=>{
  const used=[],holding=new Set()
  const items=[1,2].map(lot=>({model:new Group(),label:'饮品'+lot,use(){used.push(lot);holding.delete(lot)}}))
  const catalog=[1,2].map(lot=>({
    meta:{...meta,id:'shop-'+lot,lot},
    factory:()=>ctx=>{
      ctx.box(1,.9,-1,.3,.3,.3,0xffffff)
      return {get heldItem(){return holding.has(lot)?items[lot-1]:null}}
    }
  }))
  const home={glowMap:new Texture(),reflection:{texture:new Texture()},clock:{value:0},store:{}}
  const street=createStreet(new Scene(),home,catalog,'shop-1')
  t.after(street.dispose)
  const walker={position:new Vector3(16,.171,-.8)}
  const visit=lot=>{
    walker.position.x=16*lot
    street.frame(1,.016,walker,.9)
  }
  for(const [a,b] of [[1,2],[2,1]]){
    holding.add(a);visit(a)
    assert.equal(street.heldItem,items[a-1])
    visit(b)
    street.action({use:()=>holding.add(b)})
    assert.equal(street.heldItem,items[b-1])
    visit(a)
    assert.equal(street.heldItem,items[b-1])
    street.heldItem.use()
    assert.equal(street.heldItem,items[a-1])
    street.heldItem.use()
    assert.equal(street.heldItem,null)
    assert.deepEqual(used.splice(0),[b,a])
  }
})

test('useHeld 隔离故障携带物，action 异常不误伤无关店铺',t=>{
  t.mock.method(console,'error',()=>{})
  const holding=new Set(),safeUsed=[]
  const items=[
    {model:new Group(),label:'安全饮品',use(){safeUsed.push('safe');holding.delete(1)}},
    {model:new Group(),label:'故障饮品',use(){throw Error('drink broke')}}
  ]
  const catalog=[1,2].map(lot=>({
    meta:{...meta,id:'shop-'+lot,lot},
    factory:()=>ctx=>{
      ctx.box(1,.9,-1,.3,.3,.3,0xffffff)
      return {get heldItem(){return holding.has(lot)?items[lot-1]:null}}
    }
  }))
  const home={glowMap:new Texture(),reflection:{texture:new Texture()},clock:{value:0},store:{}}
  const street=createStreet(new Scene(),home,catalog,'shop-1')
  t.after(street.dispose)
  const walker={position:new Vector3(16,.171,-.8)}
  holding.add(1);street.frame(1,.016,walker,.9)
  walker.position.x=32;holding.add(2);street.frame(2,.016,walker,.9)
  assert.equal(street.heldItem,items[1])
  assert.equal(street.useHeld(),true)
  assert.equal(street.heldItem,items[0])
  assert.equal(street.useHeld(),true)
  assert.deepEqual(safeUsed,['safe'])
  assert.equal(street.heldItem,null)
  assert.equal(street.useHeld(),false)
  // An external action (e.g. resident) throwing must not unload the current shop.
  walker.position.x=16;street.frame(3,.016,walker,.9)
  holding.add(1)
  street.action({use(){throw Error('resident error')}})
  street.frame(4,.016,walker,.9)
  assert.equal(street.heldItem,items[0])
})

test('confirmPickup 只核销同单号的待出餐凭单，并支持在恢复后跳过重复重试',async t=>{
  const backend=createMemoryBackend()
  const storage=createStorage({backend,profile:'reconcile'})
  let id,confirm
  const boot=()=>counter(t,10000,{storage,confirm:async(_cart,receipt)=>{
    id=receipt.requestId
    throw Error('模拟确认前中断')
  }})
  const first=boot()
  const menu=first.open()
  await assert.rejects(menu.pay(menu.items,false,true),/已付款/)
  first.dispose()
  let runtime,checkout,shop
  runtime=createRuntime([
    tradingModule({shops:[{id:meta.id,offers,business}],balance:10000,storage}),
    {id:'town:street',requires:['economy'],setup(ctx){
      checkout=createCheckout(ctx)
      shop=mountShop(meta,ctx2=>{
        ctx2.box(1,.9,-1,.3,.3,.3,0xffffff)
        confirm=ctx2.confirmPickup
      },()=>{},{},checkout,{storage})
    }}
  ])
  t.after(()=>{shop.dispose();runtime.dispose()})
  assert.equal(await confirm('other-id'),false)
  assert.equal((await checkout.pendingPickup(meta.id)).requestId,id)
  assert.equal(await confirm(id),true)
  assert.equal(await checkout.pendingPickup(meta.id),null)
})

test('异步 onConfirm 完成后立即按完成顺序登记携带物',async t=>{
  const holding=new Set(),gates=[]
  const items=[1,2].map(lot=>({model:new Group(),label:'异步'+lot,use(){holding.delete(lot)}}))
  let checkout,street
  const runtime=createRuntime([
    tradingModule({shops:[1,2].map(lot=>({id:'async-'+lot,offers,business})),balance:10000}),
    {id:'town:street',requires:['economy'],setup(ctx){
      checkout=createCheckout(ctx)
      const catalog=[1,2].map(lot=>({
        meta:{...meta,id:'async-'+lot,lot},
        factory:()=>ctx2=>{
          const pad=ctx2.box(0,1,-1,.4,.4,.4,0xffffff)
          ctx2.interact(pad,()=>ctx2.openMenu({
            title:'async-'+lot,layout:'tablet',service:'pickup',
            items:offers.slice(0,1).map(({id,name,price,category})=>({
              id:'d-'+id,sku:id,group:category,label:name,priceJPY:price,image:'data:image/png;base64,YWJj'
            })),
            canOrder:()=>true,
            onConfirm:()=>new Promise(resolve=>{gates.push(()=>resolve(holding.add(lot)))})
          }))
          return {get heldItem(){return holding.has(lot)?items[lot-1]:null}}
        }
      }))
      const home={glowMap:new Texture(),reflection:{texture:new Texture()},clock:{value:0},store:{},
        openMenu(options){
          const menu=readMenu(options)
          void menu.pay(menu.items,false,false)
          return true
        }}
      street=createStreet(new Scene(),home,catalog,'async-1',checkout)
    }}
  ])
  t.after(()=>{street.dispose();runtime.dispose()})
  const camera=new PerspectiveCamera(66,1,.035,50)
  for(const lot of [1,2]){
    camera.position.set(16*lot,SIDEWALK+1,1)
    camera.lookAt(16*lot,SIDEWALK+1,-1)
    camera.updateMatrixWorld()
    street.frame(lot,.016,camera,.9)
    street.action(street.pick(camera))
  }
  await new Promise(resolve=>setTimeout(resolve,20))
  // Resolve lot 2 first, then lot 1 — without calling frame() in between.
  gates[1]();await new Promise(resolve=>setTimeout(resolve,10))
  gates[0]();await new Promise(resolve=>setTimeout(resolve,20))
  assert.equal(street.heldItem,items[0])
})
