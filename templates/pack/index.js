// 每笔订单按整百日元累计积分。其他模块可声明依赖并读取积分服务。
/** @param {import('../../src/sdk/module-api').ModuleContext} ctx */
export function setup(ctx) {
  let points = 0
  ctx.services.provide('points', 1, {read: () => points})
  ctx.events.on('economy:purchased', sale => {
    points += Math.floor(sale.total / 100)
    ctx.events.emit('changed', {points})
    console.info(ctx.id, '当前积分', points)
  })
}
