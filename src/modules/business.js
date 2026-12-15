import {clerkId, pay} from './property.js'

export function listing(shop, offer) {
  const op = shop.operation
  const price = op?.prices[offer.itemId] ?? offer.price
  const stock = op ? op.stock[offer.itemId] ?? 0 : shop.stock[offer.itemId] ?? null
  return {name: offer.name, price, stock, open: op?.open ?? true}
}

export function takeStock(shop, offer, quantity) {
  const {stock, open, price} = listing(shop, offer)
  if (!open) throw Error('店铺正在休息')
  if (stock !== null) {
    if (stock < quantity) throw Error('库存不足')
    const inventory = shop.operation?.stock ?? shop.stock
    inventory[offer.itemId] = stock - quantity
  }
  return price
}

function add(a, b) {
  const sum = a + b
  if (!Number.isSafeInteger(sum)) throw Error('金额或数量无效')
  return sum
}

// Existing fixed-owner shops pay directly. Purchased shops accrue a claimable share.
export function recordSale(data, shop, buyer, total, cost) {
  const op = shop.operation
  const share = op && buyer === shop.ownerId ? 0 : Number(BigInt(total) * BigInt(shop.ownerBps) / 10000n)
  shop.turnover = add(shop.turnover, total)
  shop.balance = add(shop.balance, total - share)
  if (op) {
    op.sales++
    op.turnover = add(op.turnover, total)
    op.cost = add(op.cost, cost)
    op.reserve = add(op.reserve, total - share)
    op.pending = add(op.pending, share)
  } else if (share) {
    data.wallets[shop.ownerId] = add(data.wallets[shop.ownerId], share)
  }
  return share
}

function restock(shop, offer, quantity) {
  const op = shop.operation
  const bill = quantity * offer.cost
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 999 || !Number.isSafeInteger(bill)) {
    throw Error('补货数量须为 1–999 的整数')
  }
  const reinvested = Math.min(op.reserve, bill)
  op.reserve -= reinvested
  shop.balance -= reinvested
  op.purchases = add(op.purchases, bill)
  op.stock[offer.itemId] = add(op.stock[offer.itemId] ?? 0, quantity)
  return bill - reinvested
}

export function createBusiness({read, order, offers, shops, items}) {
  const names = new Map(shops.map(shop => [shop.id, shop.name ?? shop.id]))
  function products(data, shopId) {
    const shop = data.shops[shopId]
    return Array.from(offers.get(shopId), ([sku, offer]) => ({
      sku, ...listing(shop, offer), cost: offer.cost, maxPrice: offer.price * 2
    }))
  }
  function quote(shopId, sku) {
    return read(data => {
      const offer = offers.get(shopId)?.get(sku)
      if (!offer) throw Error('找不到商品')
      return listing(data.shops[shopId], offer)
    })
  }
  function managed(data, actor, shopId) {
    const shop = data.shops[shopId]
    if (!shop?.operation || (shop.ownerId !== actor && !shop.managers.includes(actor))) {
      throw Error('需要店主或管理者权限')
    }
    return shop
  }
  function report(actor, shopId) {
    return read(data => {
      const shop = managed(data, actor, shopId)
      const {stock, prices, ...summary} = shop.operation
      return {
        ...summary, name: names.get(shopId), grossProfit: summary.turnover - summary.cost,
        delegated: shop.managers.includes(clerkId), products: products(data, shopId)
      }
    })
  }
  function visit(data, shopId) {
    const shop = data.shops[shopId], op = shop.operation
    if (!op?.open) return null
    const menu = [...offers.get(shopId).values()].filter(offer => items.has(offer.itemId))
    for (let i = 0; i < menu.length; i++) {
      const offer = menu[(op.sales + i) % menu.length]
      if (!op.stock[offer.itemId] && shop.managers.includes(clerkId) && op.reserve >= offer.cost) {
        restock(shop, offer, 1)
      }
      if (!op.stock[offer.itemId]) continue
      const total = takeStock(shop, offer, 1)
      const share = recordSale(data, shop, null, total, offer.cost)
      return {shopId, name: offer.name, total, share}
    }
    return null
  }
  function onHour(data, time, changed) {
    for (const {id} of shops) {
      const op = data.shops[id].operation
      if (!op) continue
      if (time.hour === 0) {
        const end = {turnover: op.turnover, cost: op.cost, share: op.pending + op.collected}
        const start = op.dayStart ?? {turnover: 0, cost: 0, share: 0}
        op.lastDay = {
          day: time.day - 1, turnover: end.turnover - start.turnover,
          cost: end.cost - start.cost, share: end.share - start.share
        }
        op.dayStart = end
        changed.add(id)
      }
      if (visit(data, id)) changed.add(id)
    }
  }
  function operate(actor, {requestId, shopId, action, sku = null, value = null}) {
    return order(actor, requestId, ['business', shopId, action, sku, value], data => {
      const shop = managed(data, actor, shopId), op = shop.operation
      const receipt = {shopId, action}
      if (action === 'collect') {
        if (actor !== shop.ownerId) throw Error('只有店主可领取收入')
        if (!op.pending) throw Error('暂无可领取收入')
        const amount = op.pending
        op.collected = add(op.collected, amount)
        op.pending = 0
        return {...receipt, ...pay(data, actor, amount, names.get(shopId) + ' 分成')}
      }
      if (action === 'open' || action === 'close') {
        op.open = action === 'open'
        return receipt
      }
      if (action === 'guest') {
        if (!op.open) throw Error('请先开店')
        const sale = visit(data, shopId)
        if (!sale) throw Error('商品已售完，请补货')
        return {...receipt, ...sale}
      }
      const offer = offers.get(shopId)?.get(sku)
      if (!offer) throw Error('找不到商品')
      if (action === 'restock') {
        const due = restock(shop, offer, value)
        const payment = due ? pay(data, actor, -due, offer.name + ' 补货') : {}
        return {...receipt, ...payment, sku, quantity: value, due}
      }
      if (action !== 'price' || !Number.isSafeInteger(value) || value < offer.cost || value > offer.price * 2) {
        throw Error('售价须在进价与原价两倍之间，按整日元填写')
      }
      op.prices[offer.itemId] = value
      return {...receipt, sku, price: value}
    })
  }
  return {quote, report, onHour, operate}
}
