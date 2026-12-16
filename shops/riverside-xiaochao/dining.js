export const menu=Object.freeze([
  {id:'pepper',name:'辣椒炒肉',ja:'青唐辛子と豚肉炒め',yen:1080,finish:'青椒的焦香里，还有一点豆豉。',seconds:4.8},
  {id:'noodles',name:'肉末茄子',ja:'茄子と豚そぼろ',yen:900,finish:'软糯茄丁裹着咸香的肉末。',seconds:5.3},
  {id:'yuxiang',name:'鱼香肉丝',ja:'豚肉の甘辛香味炒め',yen:980,finish:'先是酸甜，再是泡椒和蒜香。',seconds:4.3},
  {id:'pork',name:'把子肉',ja:'山東風 豚バラ煮込み',yen:1180,finish:'老卤透进了肥瘦相间的厚肉片。',seconds:4.1},
  {id:'nongjia',name:'农家一碗香',ja:'豚肉・卵・青唐辛子炒め',yen:1080,finish:'鸡蛋吸了锅里的肉香，青椒还脆。',seconds:4.9},
  {id:'mapo',name:'麻婆豆腐',ja:'麻婆豆腐',yen:950,finish:'嫩豆腐挂了红油，末尾一点花椒麻。',seconds:4.8},
  {id:'huangmen',name:'黄焖鸡',ja:'鶏肉と椎茸の醤油煮込み',yen:1180,finish:'鸡肉和香菇吸足了咸鲜的焖汁。',seconds:5.2},
  {id:'mala',name:'麻辣香锅',ja:'具だくさん麻辣炒め',yen:1280,finish:'藕片脆，干辣椒的香气先出来。',seconds:5.5},
].map(Object.freeze))
export const bases=Object.freeze([
  Object.freeze({id:'noodles',label:'拌面',ja:'和え麺'}),
  Object.freeze({id:'rice',label:'饭',ja:'ご飯'}),
])
export const drinks=Object.freeze([
  Object.freeze({id:'cola',name:'可乐',yen:250}),
  Object.freeze({id:'sprite',name:'雪碧',yen:250}),
  Object.freeze({id:'mung-bean',name:'绿豆汤',yen:320}),
  Object.freeze({id:'shochu',name:'日式烧酒',yen:650,served:true}),
])
export const options=Object.freeze(menu.flatMap(dish=>bases.map(base=>Object.freeze({
  id:dish.id+'-'+base.id,dish,base:base.id,baseLabel:base.label,
  label:dish.name+base.label,detail:dish.ja+' / '+base.ja,yen:dish.yen,
}))))
const fresh=()=>({phase:'empty',dish:null,meal:null,bites:0,bill:0,lines:new Map(),drinks:[],sips:[],checkout:null})
const stock=new Map(drinks.map(drink=>[drink.id,drink]))
export const trayLimit=4
export const drinkSips=3
export function createService(size,tables=[]){
  const places=Array.from({length:size},fresh)
  const tableOf=places.map((_,seat)=>[seat])
  const assigned=new Set()
  for(const group of tables){
    if(!group.length||new Set(group).size!==group.length||group.some(i=>!Number.isInteger(i)||!places[i]||assigned.has(i)))throw new RangeError('无效的桌位分组')
    for(const i of group){tableOf[i]=[...group];assigned.add(i)}
  }
  const queue=[],billIds=new Map(),settling=new Set()
  let active=null
  function add(seat,id,yen){
    const place=places[seat],table=tableSeats(seat)[0]
    // A ticket belongs to the whole table, not to a particular screen or seat.
    // An unsuccessful settlement retains the identity for receipt recovery.
    if(!billIds.has(table))billIds.set(table,crypto.getRandomValues(new Uint32Array(4)).join('-'))
    place.lines.set(id,(place.lines.get(id)??0)+1)
    place.bill+=yen
  }
  function order(seat,id){
    if(settling.has(tableSeats(seat)[0]))return false
    const item=options.find(item=>item.id===id)||options.find(item=>item.dish.id===id)
    const place=places[seat]
    if(!item||!place||place.checkout||!['empty','finished'].includes(place.phase))return false
    Object.assign(place,{phase:'queued',dish:item.dish,meal:item,bites:0})
    add(seat,item.id,item.yen)
    queue.push(seat)
    return true
  }
  function tableSeats(seat){return tableOf[seat]??[]}
  function available(seat){
    const list=tableSeats(seat)
    if(settling.has(list[0]))return []
    return [seat,...list.filter(other=>other!==seat)].filter(i=>{
      const place=places[i]
      return place&&!place.checkout&&['empty','finished'].includes(place.phase)
    })
  }
  function orderParty(seat,cart){
    if(!Array.isArray(cart)||cart.length===0||cart.length>4)return null
    const opens=available(seat), orders=[]
    for(const {id,quantity} of cart){
      if(!Number.isInteger(quantity)||quantity<1||quantity+orders.length>opens.length||!options.some(item=>item.id===id))return null
      for(let n=0;n<quantity;n++)orders.push(id)
    }
    const placed=orders.map((id,j)=>({seat:opens[j],id}))
    for(const item of placed)order(item.seat,item.id)
    return placed
  }
  function tab(seat){
    let total=0, canPay=true
    const lines=new Map()
    for(const i of tableSeats(seat)){
      const place=places[i]
      total+=place.bill
      if(place.checkout||['queued','cooking'].includes(place.phase))canPay=false
      for(const [id,n] of place.lines)lines.set(id,(lines.get(id)??0)+n)
    }
    return {billId:billIds.get(tableSeats(seat)[0]),total,canPay:!!total&&canPay,lines:[...lines].map(([id,quantity])=>({id,quantity}))}
  }
  function drinkSpace(seat){
    const place=places[seat]
    return !place||place.checkout||settling.has(tableSeats(seat)[0])?0:trayLimit-place.drinks.length+place.sips.filter(n=>n===drinkSips).length
  }
  function addDrinks(seat,ids){
    const place=places[seat]
    if(!place||place.checkout||ids.length>drinkSpace(seat)||ids.some(id=>!stock.has(id)))return false
    for(const id of ids){
      const empty=place.sips.indexOf(drinkSips)
      const slot=empty<0?place.drinks.length:empty
      place.drinks[slot]=id
      place.sips[slot]=0
      add(seat,id,stock.get(id).yen)
    }
    return true
  }
  function sip(seat,slot){
    const place=places[seat]
    if(!place||place.checkout||!Number.isInteger(slot)||slot<0||slot>=place.drinks.length||place.sips[slot]>=drinkSips)return null
    return ++place.sips[slot]
  }
  function tick(dt){
    if(!active&&queue.length){
      const seat=queue.shift(),place=places[seat]
      place.phase='cooking'
      active={seat,left:place.dish.seconds}
    }
    if(!active)return null
    active.left-=Math.max(0,dt)
    if(active.left>0)return null
    const {seat}=active
    active=null
    places[seat].phase='served'
    return seat
  }
  function bite(seat,total=4){
    const place=places[seat]
    if(!place||place.checkout||place.phase!=='served')return null
    const count=++place.bites
    if(count>=total)place.phase='finished'
    return count
  }
  function beginCheckout(seat){
    const {billId,total,canPay,lines}=tab(seat)
    if(!canPay)return null
    const ticket=Object.freeze({billId,total,lines:Object.freeze(lines.map(Object.freeze))})
    for(const i of tableSeats(seat))places[i].checkout=ticket
    return ticket
  }
  function markCharged(seat,ticket){
    const group=tableSeats(seat)
    if(!ticket||!group.length||group.some(i=>places[i].checkout!==ticket))return false
    settling.add(group[0])
    return true
  }
  function finishCheckout(seat,ticket,paid){
    const group=tableSeats(seat)
    if(!ticket||!group.length||group.some(i=>places[i].checkout!==ticket))return false
    if(paid){billIds.delete(group[0]);settling.delete(group[0])}
    for(const i of group){
      const place=places[i]
      if(paid){place.bill=0;place.lines.clear()}
      place.checkout=null
    }
    return true
  }
  function clearPaid(seat){
    const place=places[seat]
    if(!place||place.checkout||place.bill)return false
    Object.assign(place,fresh())
    return true
  }
  return {places,order,orderParty,tableSeats,capacity:seat=>available(seat).length,tab,addDrinks,drinkSpace,sip,tick,bite,beginCheckout,markCharged,finishCheckout,clearPaid,get cooking(){return !!active}}
}
