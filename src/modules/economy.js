import {createPlayers} from './player.js'
import {counts, createItems} from './items.js'
import {createInventory} from './inventory.js'
import {createProperty, startBusiness} from './property.js'
import {createBusiness, recordSale, takeStock} from './business.js'
import {createTownTime} from './time.js'
import {createResidents} from './residents.js'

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

// Early v2 saves pooled stock under the delivered item. Preserve that quantity
// once, on the first eligible SKU, rather than crediting every alias.
function restoreStock(stock, oldKey, variants) {
  if (!Object.hasOwn(stock, oldKey) || !variants.length) return
  const remaining = stock[oldKey]
  delete stock[oldKey]
  variants.forEach(({skuKey}, index) => { stock[skuKey] ??= index === 0 ? remaining : 0 })
}

function restoreListings(shop, {itemId, variants, limited}) {
  restoreStock(shop.stock, itemId, limited)
  const op = shop.operation
  if (!op) return
  restoreStock(op.stock, itemId, variants)
  if (!Object.hasOwn(op.prices, itemId)) return
  const price = op.prices[itemId], [offer] = variants
  if (variants.length === 1 && price >= offer.cost && price <= offer.price * 2) {
    op.prices[offer.skuKey] ??= price
  }
  delete op.prices[itemId]
}

export function createEconomy({accounts, containers = [], shops, storage, now = Date.now, emit = () => {}, isNearby = () => false}) {
  const initial = {wallets: {}, containers: {}, shops: {}, orders: {}, nextStack: 1}
  const items = createItems()
  const migrations = new Map([[1, items.migrate]])
  const inventory = createInventory({items, read, order, containers: initial.containers})
  const offers = new Map(), legacyListings = []
  for (const {id, balance} of accounts) {
    insert(initial.wallets, id, amount(balance))
    inventory.register({id, ownerId: id, name: '背包'})
  }
  for (const container of containers) {
    entry(initial.wallets, container.ownerId)
    inventory.register(container)
  }
  for (const {id, ownerId = null, ownerBps = 0, offers: menu} of shops) {
    if (ownerId !== null) entry(initial.wallets, ownerId)
    if (amount(ownerBps) > 10000 || (ownerBps && !ownerId)) throw Error('店主抽成配置无效')
    insert(initial.shops, id, {ownerId, ownerBps, turnover: 0, balance: 0, stock: {}})
    const catalog = new Map(), aliases = new Map()
    for (const offer of menu) {
      const {id: sku, name, price, stock} = offer
      if (typeof sku !== 'string' || !sku || catalog.has(sku)) throw Error('商品编号无效或重复')
      // Catalogue state belongs to the offer. Only delivery uses the shared item ID.
      const skuKey = id + ':' + sku
      const itemId = offer.itemId ?? skuKey
      if (!offer.itemId) items.define(itemId, offer)
      // Keep the definition for old inventory, but never list, restock or sell it.
      if (offer.retired === true) continue
      const cost = amount(offer.cost ?? Math.max(1, Math.floor(price * .4)), 1)
      const openingStock = amount(offer.openingStock ?? stock ?? 4)
      catalog.set(sku, {skuKey, itemId, name: name ?? sku, price: amount(price, 1),
        cost, openingStock, onSite: offer.delivery === 'on-site'})
      if (stock !== undefined) initial.shops[id].stock[skuKey] = amount(stock)
      if (offer.itemId) {
        if (!aliases.has(itemId)) aliases.set(itemId, [])
        aliases.get(itemId).push(catalog.get(sku))
      }
    }
    for (const [itemId, variants] of aliases) {
      if (itemId.startsWith(id + ':') && catalog.has(itemId.slice(id.length + 1))) continue
      const limited = variants.filter(offer => Object.hasOwn(initial.shops[id].stock, offer.skuKey))
      legacyListings.push({id, itemId, variants, limited})
    }
    offers.set(id, catalog)
  }

  // The stage 3 adapter supplies an isolated draft and resolves after commit.
  // With no adapter the same synchronous reducer commits to this session only.
  let session
  function hydrate(saved) {
    const data = saved ?? structuredClone(initial)
    // A save can predate an added shop, container or limited-stock offer.
    if (saved) {
      for (const group of ['wallets', 'containers', 'shops']) {
        for (const [id, value] of Object.entries(initial[group])) {
          if (!Object.hasOwn(data[group], id)) data[group][id] = structuredClone(value)
        }
      }
      for (const [id, config] of Object.entries(initial.containers)) {
        const container = data.containers[id]
        container.capacity = config.capacity
        container.name = config.name
        container.accepts = config.accepts
      }
      for (const group of legacyListings) restoreListings(data.shops[group.id], group)
      for (const [id, shop] of Object.entries(initial.shops)) {
        data.shops[id].stock = {...shop.stock, ...data.shops[id].stock}
      }
    }
    for (const {id, business} of shops) {
      const shop = data.shops[id]
      if (business && shop.ownerId) {
        const menu = offers.get(id)
        shop.operation ??= startBusiness(menu)
        // The menu may have grown since the player bought the shop. Leave
        // existing inventory (including sold-out items) and repricing intact.
        for (const {skuKey, openingStock} of menu.values()) shop.operation.stock[skuKey] ??= openingStock
      }
    }
    return data
  }
  async function read(query) {
    if (storage && !storage.read) return transact(data => query(structuredClone(data)))
    const saved = storage ? await storage.read('town:economy', 2, migrations) : structuredClone(session)
    return structuredClone(query(hydrate(saved)))
  }
  async function transact(change) {
    let progress
    function apply(saved) {
      const data = hydrate(saved)
      progress = time.prepare(data)
      return {data, result: structuredClone(change(data, progress.advance))}
    }
    let result
    if (storage) result = await storage.transact('town:economy', 2, apply, migrations)
    else {
      const next = apply(structuredClone(session))
      session = next.data
      result = next.result
    }
    progress.commit()
    return result
  }

  function order(actor, requestId, request, execute) {
    const fingerprint = JSON.stringify([actor, ...request])
    return transact((data, advance) => {
      entry(data.wallets, actor)
      if (Object.hasOwn(data.orders, requestId)) {
        const previous = data.orders[requestId]
        if (previous.fingerprint !== fingerprint) throw Error('订单号已用于其他操作')
        return {receipt: previous.receipt, repeated: true}
      }
      const receipt = {requestId, actor, ...execute(data, advance)}
      insert(data.orders, requestId, {fingerprint, receipt})
      return {receipt, repeated: false}
    })
  }

  // The wallet and the pending ticket commit together. Only the shop's
  // successful hand-off acknowledges it. Reopening a tablet never buys it again.
  const ticketKey = (actor, shopId) => JSON.stringify([actor, shopId])
  function pendingPickup(actor, shopId) {
    return read(data => {
      const ticket = data.pickups?.[ticketKey(actor, shopId)]
      if (!ticket) return null
      return {...ticket, receipt: entry(data.orders, ticket.requestId).receipt}
    })
  }
  function acceptPickup(actor, shopId, requestId) {
    return transact(data => {
      const key = ticketKey(actor, shopId)
      if (data.pickups?.[key]?.requestId !== requestId) return false
      delete data.pickups[key]
      return true
    })
  }

  async function purchase(actor, {requestId, shopId, lines, dineIn = false, pickup}) {
    if (!Array.isArray(lines) || !lines.length) throw Error('订单不能为空')
    const cart = lines.map(({sku, quantity, quotedPrice}) => ({sku, quantity: amount(quantity, 1), quotedPrice}))
    // Keep old bag-order fingerprints stable. A tablet meal shares the same stock and price.
    const fingerprint = [dineIn === true ? 'dine-in' : 'purchase', shopId, cart]
    let ticket
    if (pickup) {
      if (dineIn !== true || !Array.isArray(pickup.ids) || pickup.ids.length !== cart.length ||
          !pickup.ids.every(id => typeof id === 'string' && id.trim())) throw Error('堂食凭单无效')
      ticket = {requestId, extra: pickup.extra === true,
        cart: cart.map(({quantity}, i) => ({id: pickup.ids[i], quantity}))}
      fingerprint.push(ticket)
    }
    return order(actor, requestId, fingerprint, data => {
      if (ticket) {
        const key = ticketKey(actor, shopId)
        data.pickups ??= {}
        if (data.pickups[key]) throw Error('有已付款的餐点尚未出餐，请重试出餐')
        data.pickups[key] = ticket
      }
      const shop = entry(data.shops, shopId)
      const backpack = data.containers[actor]
      let total = 0, cost = 0
      const purchased = cart.map(({sku, quantity, quotedPrice}) => {
        const offer = offers.get(shopId)?.get(sku)
        if (!offer) throw Error('商品不存在 ' + sku)
        const {itemId, name} = offer
        const price = takeStock(shop, offer, quantity)
        if (quotedPrice !== undefined && price !== quotedPrice) throw Error('售价已更新，请确认价牌后再购买')
        cost = amount(cost + offer.cost * quantity)
        if (!items.has(itemId)) throw Error('物品定义尚未加载 ' + itemId)
        total = amount(total + price * quantity)
        if (total > data.wallets[actor]) throw Error('余额不足')
        // Already served on site. A meal must neither fill a bag nor be handed out twice.
        if (!offer.onSite && dineIn !== true) items.add(data, backpack, itemId, quantity)
        return {itemId, name, price, quantity}
      })
      data.wallets[actor] -= total
      const share = recordSale(data, shop, actor, total, cost)
      const {ownerId} = shop
      return {shopId, items: purchased, total, ownerId, share, balance: data.wallets[actor]}
    })
  }

  function account(actor) {
    return read(data => ({
      balance: entry(data.wallets, actor),
      items: counts(data.containers[actor])
    }))
  }
  function statement(actor) {
    return read(data => {
      const transactions = []
      for (const {receipt} of Object.values(data.orders)) {
        if (receipt.actor !== actor) continue
        if (receipt.items) {
          const title = receipt.items.map(item => item.name + ' ×' + item.quantity).join('、')
          transactions.push({title, delta: -receipt.total, balance: receipt.balance})
        } else if (receipt.delta !== undefined) {
          transactions.push({title: receipt.title, delta: receipt.delta, balance: receipt.balance})
        }
      }
      return {balance: entry(data.wallets, actor), transactions: transactions.reverse()}
    })
  }
  const players = createPlayers({read, transact, profile: storage?.profile ?? 'default'})
  const property = createProperty({shops, items, read, order, offers})
  const business = createBusiness({read, order, offers, shops, items})
  const residents = createResidents({read, order, players, items, shops, emit, isNearby})
  const time = createTownTime({now, emit, onHour: business.onHour})
  function syncTime() {
    return transact(data => data.clock)
  }
  async function reloadTime() {
    time.observe(await read(data => data.clock))
  }
  function rest(actor, {requestId}) {
    return order(actor, requestId, ['rest'], (data, advance) => {
      const instant = advance(60)
      players.apply(data, actor, {stamina: 10, energy: 5})
      return {instant}
    })
  }
  function use(actor, {requestId, id}) {
    return order(actor, requestId, ['use', id], data => items.use(data, actor, id, players))
  }
  function snapshot() {
    return read(data => {
      for (const container of Object.values(data.containers)) container.items = counts(container)
      return data
    })
  }
  return {
    purchase, pendingPickup, acceptPickup, transfer: inventory.transfer, inventory, account, statement, players, items,
    use, property, business, residents, snapshot, time, syncTime, reloadTime, rest
  }
}
