import test from 'node:test'
import assert from 'node:assert/strict'
import {readMenu} from '../src/city/dining.js'
import {pickupBasket} from '../src/city/pickup-tablet.js'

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
