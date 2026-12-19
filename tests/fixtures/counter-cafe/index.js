// A stable, stand-alone fixture for direct-sale settlement, not a town storefront.
// Keep the original counter collision and signs so both the walking and raycast
// tests still exercise presentation, live prices and the real checkout path.
import offers from './offers.json' with {type:'json'}
export function createShop(ctx){
  const board=ctx.sign('営業中',-1.94,.858,1.955,.811,.423)
  ctx.interact(board,()=>ctx.say('欢迎来躲雨。'))
  ctx.box(0,.538,-3.02,5.92,.986,.78,0x804538)
  ctx.block(0,-3.02,6,.92)
  ctx.box(0,1.075,-3.02,6,.112,.92,0x2c2331)
  for(const [i,offer] of offers.entries()){
    const x=i===0?-.58:.58
    const tag=ctx.priceTag?ctx.priceTag(offer,x,1.022,-2.548,.78,.22):
      ctx.sign(offer.name+'  ¥'+offer.price,x,1.022,-2.548,.78,.22)
    const serve=()=>ctx.say(i===0?'给你一杯刚冲好的咖啡。':'布丁已打包。')
    if(ctx.sell)ctx.sell(tag,offer.id,serve)
    else ctx.interact(tag,serve)
  }
}
