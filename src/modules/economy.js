import {createPlayers} from './player.js'

// Monetary values are integer yen. Stock, accounts and orders commit together.
function amount(value, minimum = 0) {
  if (!Number.isSafeInteger(value) || value < minimum) throw Error('金额或数量无效')
  return value
}

function entry(table, id) {
  if (typeof id !== 'string' || !Object.hasOwn(table, id)) throw Error('找不到记录 ' + id)
  return table[id]
}

function insert(table, id, value) {
  if (typeof id !== 'string' || !id || id === '__proto__' || Object.hasOwn(table, id)) {
    throw Error('标识无效或重复 ' + id)
  }
  table[id] = value
}

function addItems(items, itemId, count) {
  items[itemId] = amount((items[itemId] ?? 0) + count)
}

export function createEconomy({accounts, containers = [], shops, storage}) {
  const initial = {wallets: {}, containers: {}, shops: {}, orders: {}}
  const offers = new Map()
  for (const {id, balance} of accounts) {
    insert(initial.wallets, id, amount(balance))
    insert(initial.containers, id, {ownerId: id, items: {}})
  }
  for (const {id, ownerId} of containers) {
    entry(initial.wallets, ownerId)
    insert(initial.containers, id, {ownerId, items: {}})
  }
  for (const {id, ownerId = null, ownerBps = 0, offers: menu} of shops) {
    if (ownerId !== null) entry(initial.wallets, ownerId)
    if (amount(ownerBps) > 10000 || (ownerBps && !ownerId)) throw Error('店主抽成配置无效')
    insert(initial.shops, id, {ownerId, ownerBps, turnover: 0, balance: 0, stock: {}})
    const catalog = new Map()
    for (const {id: sku, name, price, stock} of menu) {
      if (typeof sku !== 'string' || !sku || catalog.has(sku)) throw Error('商品编号无效或重复')
      const itemId = id + ':' + sku
      catalog.set(sku, {itemId, name, price: amount(price, 1)})
      if (stock !== undefined) initial.shops[id].stock[itemId] = amount(stock)
    }
    offers.set(id, catalog)
  }

  // The stage 3 adapter supplies an isolated draft and resolves after commit.
  // With no adapter the same synchronous reducer commits to this session only.
  let session
  function hydrate(saved) {
    const data = saved ?? structuredClone(initial)
    // A save can predate an added shop, container or limited-stock offer.
    if (storage && saved) {
      for (const group of ['wallets', 'containers', 'shops']) {
        for (const [id, value] of Object.entries(initial[group])) {
          if (!Object.hasOwn(data[group], id)) data[group][id] = structuredClone(value)
        }
      }
      for (const [id, shop] of Object.entries(initial.shops)) {
        data.shops[id].stock = {...shop.stock, ...data.shops[id].stock}
      }
    }
    return data
  }
  async function read(query) {
    if (storage && !storage.read) return transact(query)
    const saved = storage ? await storage.read('town:economy', 1) : structuredClone(session)
    return structuredClone(query(hydrate(saved)))
  }
  async function transact(change) {
    function apply(saved) {
      const data = hydrate(saved)
      return {data, result: structuredClone(change(data))}
    }
    if (storage) return storage.transact('town:economy', 1, apply)
    const {data, result} = apply(structuredClone(session))
    session = data
    return result
  }

  function order(actor, requestId, request, execute) {
    const fingerprint = JSON.stringify([actor, ...request])
    return transact(data => {
      entry(data.wallets, actor)
      if (Object.hasOwn(data.orders, requestId)) {
        const previous = data.orders[requestId]
        if (previous.fingerprint !== fingerprint) throw Error('订单号已用于其他操作')
        return {receipt: previous.receipt, repeated: true}
      }
      const receipt = {requestId, actor, ...execute(data)}
      insert(data.orders, requestId, {fingerprint, receipt})
      return {receipt, repeated: false}
    })
  }

  async function purchase(actor, {requestId, shopId, lines}) {
    if (!Array.isArray(lines) || !lines.length) throw Error('订单不能为空')
    const cart = lines.map(({sku, quantity}) => ({sku, quantity: amount(quantity, 1)}))
    return order(actor, requestId, ['purchase', shopId, cart], data => {
      const shop = entry(data.shops, shopId)
      const backpack = data.containers[actor]
      let total = 0
      const items = cart.map(({sku, quantity}) => {
        const offer = offers.get(shopId)?.get(sku)
        if (!offer) throw Error('商品不存在 ' + sku)
        const {itemId, price} = offer
        if (Object.hasOwn(shop.stock, itemId)) {
          if (shop.stock[itemId] < quantity) throw Error('库存不足')
          shop.stock[itemId] -= quantity
        }
        addItems(backpack.items, itemId, quantity)
        total = amount(total + price * quantity)
        return {...offer, quantity}
      })
      if (data.wallets[actor] < total) throw Error('余额不足')
      data.wallets[actor] -= total
      const share = Number(BigInt(total) * BigInt(shop.ownerBps) / 10000n)
      const {ownerId} = shop
      if (share) data.wallets[ownerId] = amount(data.wallets[ownerId] + share)
      shop.turnover = amount(shop.turnover + total)
      shop.balance = amount(shop.balance + (total - share))
      return {shopId, items, total, ownerId, share, balance: data.wallets[actor]}
    })
  }

  function transfer(actor, {requestId, from, to, itemId, quantity}) {
    return order(actor, requestId, ['transfer', from, to, itemId, quantity], data => {
      amount(quantity, 1)
      const source = entry(data.containers, from), destination = entry(data.containers, to)
      if (from === to || source.ownerId !== actor || destination.ownerId !== actor) {
        throw Error('无法在指定容器间转移')
      }
      if (entry(source.items, itemId) < quantity) throw Error('物品数量不足')
      source.items[itemId] -= quantity
      if (!source.items[itemId]) delete source.items[itemId]
      addItems(destination.items, itemId, quantity)
      return {from, to, itemId, quantity}
    })
  }

  function account(actor) {
    return read(data => ({
      balance: entry(data.wallets, actor),
      items: data.containers[actor].items
    }))
  }
  const players = createPlayers({read, transact, profile: storage?.profile ?? 'default'})
  return {purchase, transfer, account, players, snapshot: () => read(data => data)}
}
