import {createEconomy} from './economy.js'

// The host binds the player identity. A shop can only sell its own listed SKUs.
export function tradingModule({shops, storage, playerId = 'player', balance = 10000}) {
  return {
    id: 'economy',
    setup(ctx) {
      const ledger = createEconomy({shops, storage, accounts: [{id: playerId, balance}]})
      ctx.services.provide('account', 1, {read: () => ledger.account(playerId)})
      ctx.services.provideScoped('player', 1, owner => ledger.players.bind(playerId, owner))
      ctx.services.provideScoped('items', 1, owner => ledger.items.bind(owner))
      ctx.commands.handle('use', async (request, {source}) => {
        if (source !== 'town:phone') throw Error('请通过背包使用物品')
        const {receipt, repeated} = await ledger.use(playerId, request)
        if (!repeated) ctx.events.emit('used', receipt)
        return receipt
      })
      ctx.commands.handle('editProfile', async (profile, {source}) => {
        if (source !== 'town:phone') throw Error('请通过角色面板修改档案')
        const player = await ledger.players.edit(playerId, profile)
        ctx.events.emit('profileChanged', player)
        return player
      })
      ctx.commands.handle('purchase', async (order, {source}) => {
        if (source !== 'town:street') throw Error('交易需要由城镇交互触发')
        const {receipt, repeated} = await ledger.purchase(playerId, order)
        if (!repeated) ctx.events.emit('purchased', receipt)
        return receipt
      })
    }
  }
}

export function createCheckout(ctx) {
  const {read} = ctx.services.get('economy:account', 1)
  function buy(shopId, lines) {
    const requestId = crypto.getRandomValues(new Uint32Array(4)).join('-')
    return ctx.commands.execute('economy:purchase', {shopId, requestId, lines})
  }
  return {read, buy}
}
