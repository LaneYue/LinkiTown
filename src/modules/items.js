// Giving an item removes one unit without applying its personal use effect.
export function removeOne(slots, slot) {
  if (--slot.quantity === 0) slots.splice(slots.indexOf(slot), 1)
}

// A stack has one stable ID. Items with private properties always occupy their own slot.
export function createItems() {
  const definitions = new Map()

  function define(id, {name, category = 'goods', properties, effects, stackSize, onUse}) {
    const limit = stackSize ?? (properties ? 1 : 20)
    if (definitions.has(id) || !Number.isSafeInteger(limit) || limit < 1 || (properties && limit !== 1)) {
      throw Error('物品编号重复或堆叠上限无效 ' + id)
    }
    const definition = structuredClone({name: name ?? id, category, properties, effects, limit})
    definitions.set(id, {...definition, onUse})
  }

  function bind(owner) {
    return {
      define(name, definition) {
        owner.checkLive()
        if (!/^[a-z][a-z0-9-]*$/.test(name)) throw Error('无效物品编号')
        const id = owner.id + ':' + name
        define(id, definition)
        owner.onDispose(() => definitions.delete(id))
        return id
      }
    }
  }

  function describe(slot) {
    const spec = definitions.get(slot.itemId)
    return {
      ...slot, name: spec?.name ?? slot.itemId, category: spec?.category ?? 'unknown',
      limit: spec?.limit ?? slot.quantity, effects: spec?.effects ?? {},
      usable: Boolean(spec?.onUse || spec?.effects)
    }
  }

  function add(data, container, itemId, quantity, source) {
    const spec = definitions.get(itemId)
    const limit = source?.properties ? 1 : spec?.limit ?? quantity
    if (container.accepts?.length && !container.accepts.includes(spec?.category)) {
      throw Error(container.name + ' 无法存放这类物品')
    }
    if (limit > 1) {
      for (const slot of container.slots) {
        if (slot.itemId !== itemId || slot.quantity >= limit || slot.properties) continue
        const merged = Math.min(quantity, limit - slot.quantity)
        slot.quantity += merged
        quantity -= merged
        if (!quantity) return
      }
    }
    if (container.slots.length + Math.ceil(quantity / limit) > container.capacity) {
      throw Error(container.name + ' 空间不足')
    }
    while (quantity > 0) {
      const count = Math.min(limit, quantity)
      const slot = {id: source?.id ?? 'item-' + data.nextStack++, itemId, quantity: count}
      const properties = source?.properties ?? spec?.properties
      if (properties) slot.properties = structuredClone(properties)
      container.slots.push(slot)
      quantity -= count
      source = undefined
    }
  }

  function migrate(data) {
    data.nextStack = 1
    for (const container of Object.values(data.containers)) {
      container.slots = []
      for (const [id, quantity] of Object.entries(container.items)) add(data, container, id, quantity)
      delete container.items
    }
    return data
  }

  function use(data, actor, id, players) {
    const slots = data.containers[actor].slots
    const slot = slots.find(row => row.id === id)
    if (!slot) throw Error('背包中没有这件物品')
    const spec = definitions.get(slot.itemId)
    if (!spec?.onUse && !spec?.effects) throw Error('这件物品无法使用')
    const result = spec.onUse
      ? spec.onUse(structuredClone(slot), players.describe(data, actor))
      : {effects: spec.effects}
    if (typeof result?.then === 'function') {
      Promise.resolve(result).catch(() => {})
      throw Error('物品使用回调必须同步返回')
    }
    if (!result) throw Error('当前不能使用这件物品')
    players.apply(data, actor, result.effects ?? {})
    if (result.consume === false) {
      if (result.properties) {
        if (spec.limit !== 1) throw Error('独立属性需要单件物品')
        slot.properties = structuredClone(result.properties)
      }
    } else removeOne(slots, slot)
    return {itemId: slot.itemId, name: spec.name, effects: result.effects ?? {}}
  }
  return {define, bind, describe, add, use, migrate, has: id => definitions.has(id)}
}

export function counts(container) {
  const items = {}
  for (const {itemId, quantity} of container.slots) items[itemId] = (items[itemId] ?? 0) + quantity
  return items
}
