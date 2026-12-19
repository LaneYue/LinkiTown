/** @param {import('../../src/sdk/module-api').ModuleContext} ctx */
export function setup(ctx) {
  const residents = ctx.services.get('economy:residents', 1)
  residents.register('mio', {
    name: '小澪',
    role: '夜班邮差',
    coat: '#ffb53e',
    schedule: [
      {hour: 6, shopId: 'komorebi'},
      {hour: 18, shopId: 'tsukimi'}
    ],
    dialogue: {
      hello: '你好，我是小澪。你听，雨点落在邮包上，沙沙的，像有人在写信。',
      friend: '今天也碰见你了！我给你留了一张盖着月亮邮戳的明信片。',
      gift: '是我最喜欢的甜点！正好留到收班的时候吃。',
      meet: '我把邮包里的信都送完了。这会儿有空，一起听听雨吧。'
    },
    favorites: ['komorebi:pudding', 'komorebi:fig'],
    meetingPlaces: ['komorebi', 'amaniwa', 'tsukimi'],
    quests: [{
      id: 'coffee-run',
      title: '雨夜的热咖啡',
      request: '我还得守着这袋信。能去咖啡馆帮我带一杯热咖啡吗？委托单上写了品名。',
      thanks: '杯子还是热的！这下能暖着手送完最后一趟信了。',
      shopId: 'komorebi',
      itemId: 'komorebi:coffee',
      reward: 600,
      affinity: 20
    }]
  })
}
