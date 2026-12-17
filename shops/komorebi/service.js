import offers from './offers.json' with {type:'json'}

// The active product, wall, tablet and inventory share a single price list.
// SKU "coffee" is the persisted drink key; the product now served is a flat white.
const recipes={
  fig:['甜点','可可海绵、双颗鲜果断面，配轻盈香缇。'],
  citrus:['甜点','轻酸奶油托住橘瓣和纸萼灯笼果。'],
  coffee:['咖啡','双份浓缩、丝滑奶沫，收尾一缕桂花香。'],
  latte:['咖啡','浓缩咖啡与热牛奶，细腻奶泡带一点焦糖甜香。'],
  americano:['咖啡','双份浓缩兑热水，黑巧克力尾韵，清爽无奶。'],
  peach:['无酒精','黄桃、白茶冷萃与轻盈的一层泡沫。'],
  'red-window':['无酒精','草莓、洛神与红茶，酸甜清亮。'],
  'white-light':['无酒精','梨汁与气泡，焙茶香慢慢浮上来。'],
  ume:['精酿','360 mL · 青梅果酸，轻薄的小麦泡沫。'],
  porter:['精酿','360 mL · 深棕酒液，咖啡与烘焙麦芽。']
}
export const menu=Object.freeze(offers.map(({id:sku,name:label,price:priceJPY,category})=>{
  const [group,detail]=recipes[sku]
  const id=sku==='coffee'?'flat-white':sku
  const course=category==='food'?'cake':'drink'
  return Object.freeze({id,sku,group,label,priceJPY,detail,course})
}))
export const types=Object.fromEntries(menu.map(item=>[item.id,item]))
export const STEPS=3
export function createService(state) {
  let order=state.sonderOrder
  // The engine can unmount/remount the block after moving down the street.
  // Persist only plain first-party order data, never meshes or audio state.
  const put=value=>{order=value;state.sonderOrder=value;return value}
  // A stale tray containing retired items must not block future orders or
  // reference a product model which no longer exists.
  if(order&&(!Array.isArray(order.lines)||!order.lines.length||
    order.lines.some(line=>!Object.hasOwn(types,line?.id))))put(null)
  if(order?.status==='preparing'){
    if(!Number.isFinite(order.remaining)) order.remaining=2.5
  }
  function validCart(cart){
    if(!Array.isArray(cart)||cart.length<1||cart.length>2)return false
    const seen=new Set()
    for(const line of cart){
      const {id,quantity}=line??{}
      if(!Object.hasOwn(types,id)||quantity!==1)return false
      const {course}=types[id]
      if(seen.has(course))return false
      seen.add(course)
    }
    return true
  }
  return {
    get order(){return order},
    get available(){return !order||order.status==='done'},
    validCart,
    place(cart,receipt){
      if(!this.available||!validCart(cart))return false
      put({status:'preparing',remaining:cart.some(it=>types[it.id].course==='drink')?3.2:1.35,seat:null,
        lines:cart.map(({id})=>({id,course:types[id].course,left:STEPS})),total:receipt?.total??cart.reduce((n,it)=>n+types[it.id].priceJPY,0)})
      return true
    },
    tick(dt){
      if(order?.status!=='preparing'||!Number.isFinite(dt)||dt<=0)return false
      order.remaining=Math.max(0,order.remaining-dt)
      if(order.remaining>0)return false
      order.status='ready'
      return true
    },
    pickup(){
      if(order?.status!=='ready')return false
      order.status='carrying'
      return true
    },
    leaveSeat(){
      if(order?.status!=='served')return false
      order.seat=null;order.status='carrying'
      return true
    },
    serve(seat){
      if(order?.status!=='carrying'||typeof seat!=='string'||!seat)return false
      order.seat=seat;order.status='served'
      return true
    },
    consume(seat,course){
      if(order?.status!=='served'||order.seat!==seat)return false
      const line=order.lines.find(line=>line.course===course)
      if(!line?.left)return false
      line.left--
      if(order.lines.every(it=>it.left===0))order.status='done'
      return true
    }
  }
}
