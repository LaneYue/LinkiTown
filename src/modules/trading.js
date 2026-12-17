import {createEconomy} from './economy.js'

// The host binds the player identity. A shop can only sell its own listed SKUs.
export function tradingModule({shops, storage, playerId = 'player', balance = 10000, running = false, now, isNearby}) {
  return {
    id: 'economy',
    setup(ctx) {
      const containers = [
        {id: 'home:locker', ownerId: playerId, name: '储物柜', capacity: 36},
        {id: 'home:fridge', ownerId: playerId, name: '冰箱', capacity: 12, accepts: ['food', 'drink']},
        {id: 'home:room', ownerId: playerId, name: '住所', capacity: 8, accepts: ['furniture']}
      ]
      let live = true
      const emit = (name, data) => { if (live) ctx.events.emit(name, data) }
      const ledger = createEconomy({shops, storage, accounts: [{id: playerId, balance}], containers, now, emit, isNearby})
      ctx.onDispose(() => { live = false })
      ctx.services.provideScoped('time', 1, ledger.time.bind)
      if (storage?.onChange) {
        // Another tab has already settled the ledger. Invalidate views without ticking it again.
        ctx.onDispose(storage.onChange('town:economy', () => {
          ledger.reloadTime().then(() => emit('ledgerChanged'))
            .catch(error => console.error('读取其他页面的账本失败', error))
        }))
      }
      if (running) {
        let syncing = false
        const report = error => console.error('同步城镇时间失败', error)
        const tick = () => {
          if (syncing) return
          const pending = ledger.time.tick(ledger.syncTime)
          if (pending) {
            syncing = true
            pending.catch(report).finally(() => { syncing = false })
          }
        }
        const timer = setInterval(tick, 1000)
        ctx.onDispose(() => clearInterval(timer))
        tick()
      }
      ctx.services.provide('account', 1, {
        read: () => ledger.account(playerId),
        statement: () => ledger.statement(playerId)
      })
      ctx.services.provideScoped('player', 1, owner => ledger.players.bind(playerId, owner))
      ctx.services.provideScoped('items', 1, owner => ledger.items.bind(owner))
      ctx.services.provideScoped('inventory', 1, owner => ledger.inventory.bind(playerId, owner))
      ctx.services.provideScoped('residents', 1, owner => ledger.residents.bind(playerId, owner))
      ctx.services.provide('assets', 1, {list: () => ledger.property.list(playerId)})
      ctx.services.provide('business', 1, {
        quote: ledger.business.quote,
        report: shopId => ledger.business.report(playerId, shopId)
      })
      function playerAction(name, handler, event) {
        ctx.commands.handle(name, async (request, {source}) => {
          if (source !== 'town:phone') throw Error('请通过个人面板操作')
          const {receipt, repeated} = await handler(playerId, request)
          if (!repeated) emit(event, receipt)
          return receipt
        })
      }
      playerAction('use', ledger.use, 'used')
      playerAction('rest', ledger.rest, 'rested')
      playerAction('property', ledger.property.change, 'propertyChanged')
      playerAction('furnish', ledger.property.furnish, 'inventoryChanged')
      playerAction('operate', ledger.business.operate, 'businessChanged')
      playerAction('resident', ledger.residents.act, 'residentChanged')
      for (const name of ['transfer', 'split', 'merge']) playerAction(name, ledger.inventory[name], 'inventoryChanged')
      ctx.commands.handle('editProfile', async (profile, {source}) => {
        if (source !== 'town:phone') throw Error('请通过角色面板修改档案')
        const player = await ledger.players.edit(playerId, profile)
        emit('profileChanged', player)
        return player
      })
      ctx.commands.handle('pickup', ({shopId, requestId}, {source}) => {
        if (source !== 'town:street') throw Error('请通过柜台处理已付订单')
        return requestId === undefined
          ? ledger.pendingPickup(playerId, shopId)
          : ledger.acceptPickup(playerId, shopId, requestId)
      })
      ctx.commands.handle('purchase', async (order, {source}) => {
        if (source !== 'town:street') throw Error('交易需要由城镇交互触发')
        const {receipt, repeated} = await ledger.purchase(playerId, order)
        if (!repeated) emit('purchased', receipt)
        return receipt
      })
    }
  }
}

export function createCheckout(ctx) {
  const {read} = ctx.services.get('economy:account', 1)
  const {quote} = ctx.services.get('economy:business', 1)
  function watch(shopId, sku, render) {
    let generation = 0
    async function refresh() {
      const version = ++generation
      try {
        const current = await quote(shopId, sku)
        if (version === generation) render(current)
      } catch (error) { console.error('读取价牌失败', shopId, sku, error) }
    }
    const unbind = ['purchased', 'businessChanged', 'propertyChanged'].map(event =>
      ctx.events.on('economy:' + event, sale => { if (sale.shopId === shopId) refresh() }))
    unbind.push(ctx.events.on('economy:ledgerChanged', refresh))
    refresh()
    return () => {
      generation++
      for (const off of unbind) off()
    }
  }
  function buy(shopId, lines, requestId = newRequestId(), dineIn = false, pickup) {
    return ctx.commands.execute('economy:purchase', {shopId, requestId, lines, dineIn, pickup})
  }
  const pendingPickup = shopId => ctx.commands.execute('economy:pickup', {shopId})
  const acceptPickup = (shopId, requestId) => ctx.commands.execute('economy:pickup', {shopId, requestId})
  return {read, buy, watch, quote, pendingPickup, acceptPickup, time: ctx.services.get('economy:time', 1)}
}

export const newRequestId = () => crypto.getRandomValues(new Uint32Array(4)).join('-')
