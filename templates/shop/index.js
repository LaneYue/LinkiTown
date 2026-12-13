// 先在 shop.json 写下店名和作者，再改这里的配色、花束与对白。
/** @param {import('../../src/city/shop-api').ShopContext} ctx */
export function createShop(ctx) {
  const {box, sign} = ctx
  const pine = 0x255652, wood = 0x96583e, ivory = 0xffe8b8, rose = 0xed848d
  const wall = {solid: true, outline: true}
  const lettering = {bg: '#214946', fg: '#fff1cd'}

  // 单位为米，+Z 朝街。室内从 (-3, -4) 到 (3, 1)，改尺寸时同步调整 indoor。
  box(0, .02, -1.5, 6, .04, 5, 0xd79260)
  box(0, 1.5, -3.94, 6, 3, .12, ivory, wall)
  box(0, 3.08, -1.5, 6.32, .18, 5.26, pine, {outline: true})
  sign(ctx.meta.name, 0, 2.76, 1.1, 5.96, .58, lettering)
  box(0, 2.42, 1.54, 6.24, .12, 1.18, pine, {outline: true})
  box(0, 2.34, 2.1, 6.24, .08, .06, ivory)

  // 窗台有碰撞，中央两米宽的通道可以直接进店。
  for (const side of [-1, 1]) {
    box(side * 2.94, 1.5, -1.5, .12, 3, 5, ivory, wall)
    box(side * 2, .28, .94, 2, .56, .12, pine, wall)
    box(side * 2, 1.5, .94, 2, 1.88, .02, 0x92ddd7, {opacity: .15})
    for (const x of [1.04, 2, 2.96]) box(side * x, 1.5, .94, .08, 1.9, .12, wood)
    box(side * 2, .58, 1.1, 2, .08, .48, wood)
    for (const x of [1.42, 2.1, 2.58]) {
      box(side * x, .76, 1.1, .24, .28, .24, 0xdc754f)
      box(side * x, .99, 1.1, .36, .2, .28, 0x609956)
      box(side * x, 1.13, 1.1, .2, .18, .18, x === 2.1 ? ivory : rose, {outline: true})
    }
  }

  // 面向花牌按 E 或点击，店主的回应会显示在场景字幕里。
  box(0, .5, -2.18, 3.6, 1, .78, wood, wall)
  box(0, 1, -2.18, 3.72, .1, .88, ivory, {outline: true})
  const card = sign('本日のお花', 0, .76, -1.78, 1.46, .34, lettering)
  ctx.interact(card, () => ctx.say('今天最后一束小雏菊，替你留着呢。'))

  // 动画只改自己创建的物体，time 是从城镇启动起经过的秒数。
  box(0, 2.7, -2.18, .03, .6, .03, pine)
  const lamp = box(0, 2.34, -2.18, .55, .25, .55, 0xffcf78, {outline: true})
  return {
    update({time}) {
      lamp.rotation.y = Math.sin(time * .8) * .12
    }
  }
}
