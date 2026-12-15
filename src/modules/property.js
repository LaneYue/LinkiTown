const furniture = [
  {id: 'home:table', name: '桦木矮桌', price: 640},
  {id: 'home:lamp', name: '和纸台灯', price: 380}
]

export const clerkId = 'town:clerk'

export function startBusiness(offers) {
  const stock = {}
  for (const {itemId, openingStock} of offers.values()) stock[itemId] = openingStock
  return {
    open: true, stock, prices: {}, sales: 0, turnover: 0, cost: 0,
    reserve: 0, pending: 0, collected: 0, purchases: 0
  }
}

export function pay(data, actor, delta, title) {
  const balance = data.wallets[actor] + delta
  if (balance < 0) throw Error('余额不足')
  if (!Number.isSafeInteger(balance)) throw Error('金额无效')
  data.wallets[actor] = balance
  return {title, delta, balance}
}

export function createProperty({shops, items, read, order, offers}) {
  const listings = new Map(shops.filter(shop => shop.business).map(shop => [shop.id, shop]))
  for (const product of furniture) items.define(product.id, {
    name: product.name, category: 'furniture', stackSize: 1, properties: {}
  })

  function list(actor) {
    return read(data => {
      const room = data.containers['home:room']
      const home = room?.ownerId === actor ? {
        id: 'home:room', name: '月见公寓', ownerId: actor, capacity: room.capacity, furniture: room.slots.map(items.describe)
      } : null
      const businesses = []
      for (const [id, {name, business}] of listings) {
        const shop = data.shops[id]
        businesses.push({
          id, name, ...business, ownerId: shop.ownerId, owned: shop.ownerId === actor,
          delegated: shop.managers?.includes(clerkId) ?? false
        })
      }
      return {home, businesses, furniture, balance: data.wallets[actor]}
    })
  }

  function furnish(actor, {requestId, itemId}) {
    return order(actor, requestId, ['furnish', itemId], data => {
      const product = furniture.find(item => item.id === itemId)
      const room = data.containers['home:room']
      if (!product || room?.ownerId !== actor) throw Error('无法添置家具')
      items.add(data, room, itemId, 1)
      return {itemId, ...pay(data, actor, -product.price, '添置 ' + product.name)}
    })
  }

  function change(actor, {requestId, shopId, action, managerId = clerkId}) {
    return order(actor, requestId, ['property', action, shopId, managerId], data => {
      const listing = listings.get(shopId)
      if (!listing) throw Error('该店铺未开放经营')
      const {business, name} = listing
      const shop = data.shops[shopId]
      if (action === 'buy') {
        if (shop.ownerId) throw Error('店铺已有主人')
        shop.ownerId = actor
        shop.ownerBps = business.ownerBps
        shop.managers = []
        shop.operation = startBusiness(offers.get(shopId))
        return {shopId, ...pay(data, actor, -business.price, '买入 ' + name)}
      }
      if (shop.ownerId !== actor) throw Error('只有店主可变更产权与授权')
      if (action === 'sell') {
        const income = shop.operation.pending
        delete shop.operation
        shop.ownerId = null
        shop.ownerBps = 0
        shop.managers = []
        const title = '售出 ' + name + (income ? '（含剩余分成）' : '')
        return {shopId, income, ...pay(data, actor, business.resale + income, title)}
      }
      if (managerId === actor || (managerId !== clerkId && !Object.hasOwn(data.wallets, managerId))) {
        throw Error('无效的管理者')
      }
      const managers = new Set(shop.managers)
      if (action === 'grant') managers.add(managerId)
      else if (action === 'revoke') managers.delete(managerId)
      else throw Error('未知的产权操作')
      shop.managers = [...managers]
      return {shopId, action, managerId}
    })
  }
  return {list, change, furnish}
}
