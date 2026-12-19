import test from 'node:test'
import assert from 'node:assert/strict'
import {readMenu} from '../src/city/dining.js'
import {pickupBasket,fillPickupTablet} from '../src/city/pickup-tablet.js'

const catalogue=['cake','coffee','tea'].map((id,i)=>({
  id,sku:id,group:id,label:id,priceJPY:120,image:'data:image/png;base64,YWJj',
  pickupSlot:i===0?'dessert':'drink'
}))
const options={layout:'tablet',service:'pickup',items:catalogue,onConfirm(){},canOrder(){}}

test('柜台自取只接受有效选择槽与回调，默认平板不读取自取字段',()=>{
  assert.equal(readMenu({...options,canOrder:true}),null)
  assert.equal(readMenu({...options,items:[{...catalogue[0],pickupSlot:3}]}),null)
  assert.equal(readMenu({...options,items:[{...catalogue[0],pickupSlot:'  '}]}),null)
  assert.equal(readMenu({...options,service:undefined}).items[0].pickupSlot,undefined)
})

test('自取平板跨分类选择、同槽替换、取消选中并遵守本轮容量',()=>{
  const {items}=readMenu(options)
  const [cake,coffee,tea]=items,basket=pickupBasket(items)
  basket.toggle(coffee,1)
  basket.toggle(cake,1)
  assert.deepEqual(basket.lines(),[coffee])
  basket.toggle(cake,2)
  basket.toggle(tea,2)
  assert.deepEqual(basket.lines(),[cake,tea])
  basket.toggle(tea,2)
  assert.deepEqual(basket.lines(),[cake])
  basket.clear()
  assert.deepEqual(basket.lines(),[])
})

test('待出餐摘要在 complimentary 暂不可用时仍提示免费配品',async()=>{
  const node=(tag,text='',klass='')=>{
    const el={tag,textContent:text,className:klass,children:[],hidden:false,disabled:false,
      classList:{add(){},toggle(){}},style:{},attrs:{},dataset:{},
      setAttribute(k,v){this.attrs[k]=v},append(...xs){this.children.push(...xs)},
      replaceChildren(){this.children=[]},querySelectorAll(){return []},
      addEventListener(){},closest(){return null},isConnected:true}
    return el
  }
  const screen=node('div'),content=node('div'),tabs=node('div'),summary=node('p'),cta=node('button')
  const el=(tag,text,klass)=>node(tag,text??'',klass??'')
  const action=(text,_fn,klass)=>node('button',text,klass??'')
  fillPickupTablet({
    config:{
      ...options,
      prices:async()=>({ticket:{requestId:'r-extra',extra:true,receipt:{requestId:'r-extra',total:120,items:[{name:'拿铁',quantity:1,price:120}]}}}),
      retryPickup:async()=>{}
    },
    owner:new AbortController().signal,screen,content,tabs,summary,cta,close(){},action,el
  })
  await new Promise(resolve=>setTimeout(resolve,0))
  const text=JSON.stringify(content.children)
  assert.match(text,/免费配品　¥0/)
})
