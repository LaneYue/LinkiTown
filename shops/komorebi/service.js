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
export const menu=Object.freeze(offers.filter(offer=>!offer.retired).map(({id:sku,name:label,price:priceJPY,category})=>{
  const [group,detail]=recipes[sku]
  const id=sku==='coffee'?'flat-white':sku
  const course=category==='food'?'cake':'drink'
  return Object.freeze({id,sku,group,label,priceJPY,detail,course})
}))
export const types=Object.fromEntries(menu.map(item=>[item.id,item]))
export const STEPS=3
const ticketKey='counter-order'

// Seat IDs and camera state are temporary. A reload puts any unfinished meal
// back on the pickup tray and preserves the actual number of bites remaining.
function resume(saved){
  if(!saved?.requestId||!Array.isArray(saved.lines)||!saved.lines.length||
     saved.lines.some(line=>!Object.hasOwn(types,line?.id)||!Number.isInteger(line.left)||
       line.left<0||line.left>STEPS))return null
  const lines=saved.lines.map(({id,left})=>({id,left,course:types[id].course}))
  const remaining=saved.status==='preparing'&&Number.isFinite(saved.readyAt)
    ?Math.max(0,Math.min(3.2,(saved.readyAt-Date.now())/1000)):0
  const status=lines.every(line=>!line.left)?'done':remaining?'preparing':'ready'
  const waterLeft=Number.isInteger(saved.waterLeft)&&saved.waterLeft>=0&&saved.waterLeft<=STEPS?saved.waterLeft:0
  return {...saved,status,remaining,seat:null,lines,waterLeft}
}

export function createService(state,storage) {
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
  function prepare(cart,receipt,water=false){
    const remaining=cart.some(it=>types[it.id].course==='drink')?3.2:1.35
    return {
      requestId:receipt?.requestId??null,status:'preparing',remaining,readyAt:Date.now()+remaining*1000,
      waterLeft:water?STEPS:0,seat:null,
      lines:cart.map(({id})=>({id,course:types[id].course,left:STEPS})),
      total:receipt?.total??cart.reduce((n,it)=>n+types[it.id].priceJPY,0)
    }
  }
  async function restore(){
    if(!storage)return
    const saved=resume(await storage.read(ticketKey,1))
    if(saved)put(saved)
  }
  async function accept(ticket){
    if(!ticket.requestId)throw Error('堂食收据缺少订单号')
    const saved=await storage.transact(ticketKey,1,previous=>{
      if(previous?.requestId===ticket.requestId)return {data:previous,result:previous}
      const active=resume(previous)
      if(active&&active.status!=='done')throw Error('请先享用上一份餐点')
      return {data:ticket,result:ticket}
    })
    // A retry after the wallet acknowledgement failed must not refill a
    // partly eaten dish, restart the machine or resurrect a finished meal.
    if(order?.requestId!==saved.requestId)put(resume(saved))
    return true
  }
  function persist(change){
    const id=order.requestId
    return storage.transact(ticketKey,1,saved=>{
      if(saved?.requestId!==id)throw Error('订单已变化，请刷新页面')
      change(saved)
      return {data:saved,result:saved}
    })
  }
  function finishBite(line,saved){
    if(saved){
      if(order.requestId!==saved.requestId)return false
      for(const current of order.lines)current.left=saved.lines.find(it=>it.id===current.id).left
    }else line.left--
    if(order.lines.every(it=>it.left===0))order.status='done'
    return true
  }
  return {
    get order(){return order},
    get available(){return !order||order.status==='done'},
    validCart,restore,
    canStart(){
      if(!this.available||!storage)return this.available
      // A second tab may have already placed an order since this page loaded.
      return storage.read(ticketKey,1).then(saved=>{
        const current=resume(saved)
        if(!current||current.status==='done')return true
        throw Error('此档案还有餐点未取用，请刷新页面领取')
      })
    },
    place(cart,receipt,water=false){
      if(!validCart(cart))return false
      if(receipt?.requestId&&receipt.requestId===order?.requestId)return true
      if(!this.available)return false
      const ticket=prepare(cart,receipt,water)
      if(storage)return accept(ticket)
      put(ticket)
      return true
    },
    drinkWater(requestId,left){
      if(!order||requestId!==order.requestId)return
      if(!Number.isInteger(left)||left<0||left>STEPS)return
      if(!storage){order.waterLeft=left;return}
      return persist(saved=>{
        const current=Number.isInteger(saved.waterLeft)&&saved.waterLeft>=0&&saved.waterLeft<=STEPS?saved.waterLeft:0
        saved.waterLeft=Math.min(current,left)
      }).then(saved=>{
        if(order?.requestId===saved.requestId)order.waterLeft=saved.waterLeft
      })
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
      if(!storage)return finishBite(line)
      // Write the portion before removing it from the table. Concurrent
      // views of the same bite may synchronize but cannot eat it twice.
      const expected=line.left
      return persist(saved=>{
        const part=saved.lines.find(it=>it.id===line.id)
        if(part.left===expected)part.left--
        saved.status=saved.lines.every(it=>!it.left)?'done':'ready'
        saved.remaining=0
      }).then(saved=>finishBite(line,saved))
    }
  }
}
