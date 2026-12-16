import offers from './offers.json' with {type:'json'}

const prices=new Map(offers.map(({id,price})=>[id,price]))

// No local wallet. Only a click on the town's payment button supplies charge().
export function createPayments(ctx){
  let pending=false
  async function pay(charge,lines,total){
    if(ctx.signal?.aborted||typeof charge!=='function')throw Error('请用支持手机钱包的街区版本结账。')
    if(pending)throw Error('正在结账，请稍候。')
    const quantities=new Map()
    for(const {id,quantity=1} of lines){
      if(!prices.has(id)||!Number.isSafeInteger(quantity)||quantity<1)throw Error('请重新核对账单。')
      quantities.set(id,(quantities.get(id)??0)+quantity)
    }
    const cart=Array.from(quantities,([sku,quantity])=>({sku,quantity,quotedPrice:prices.get(sku)}))
    if(!cart.length||cart.reduce((sum,item)=>sum+item.quotedPrice*item.quantity,0)!==total){
      throw Error('账单有变，请重新打开菜单。')
    }
    pending=true
    try{return await charge(cart)}finally{pending=false}
  }
  return {pay,get pending(){return pending}}
}
