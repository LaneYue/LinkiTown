function slotOf(container, id) {
  const slot = container.slots.find(row => row.id === id)
  if (!slot) throw Error('物品已移动或用完')
  return slot
}

export function createInventory({items, read, order, containers}) {
  function register({id, ownerId, name = id, capacity = 24, accepts = []}) {
    if (!id || id === '__proto__' || Object.hasOwn(containers, id)) throw Error('容器编号重复或无效')
    if (!Number.isSafeInteger(capacity) || capacity < 1) throw Error('容器容量必须为正整数')
    containers[id] = {ownerId, name, capacity, accepts: [...accepts], slots: []}
  }
  function owned(data, actor, id) {
    if (!Object.hasOwn(containers, id) || data.containers[id].ownerId !== actor) {
      throw Error('无法操作该容器')
    }
    return data.containers[id]
  }
  function list(actor) {
    return read(data => Object.keys(containers)
      .filter(id => data.containers[id].ownerId === actor)
      .map(id => {
        const container = data.containers[id]
        return {id, ...container, slots: container.slots.map(items.describe)}
      }))
  }
  function transfer(actor, {requestId, from, to, itemId, id, quantity}) {
    const request = id ? ['move', from, to, id, quantity] : ['transfer', from, to, itemId, quantity]
    return order(actor, requestId, request, data => {
      if (from === to) throw Error('无法移动到同一容器')
      if (!Number.isSafeInteger(quantity) || quantity < 1) throw Error('数量无效')
      const source = owned(data, actor, from), destination = owned(data, actor, to)
      const moving = id ? [slotOf(source, id)] : source.slots.filter(slot => slot.itemId === itemId)
      let remaining = quantity
      for (const slot of moving) {
        const count = Math.min(remaining, slot.quantity)
        slot.quantity -= count
        items.add(data, destination, slot.itemId, count, slot.quantity ? null : slot)
        remaining -= count
        if (!remaining) break
      }
      if (remaining) throw Error('物品数量不足')
      source.slots = source.slots.filter(slot => slot.quantity)
      return {from, to, itemId: moving[0].itemId, quantity}
    })
  }
  function split(actor, {requestId, container, id, quantity}) {
    return order(actor, requestId, ['split', container, id, quantity], data => {
      const bag = owned(data, actor, container)
      const slot = slotOf(bag, id)
      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity >= slot.quantity) throw Error('拆分数量无效')
      if (bag.slots.length >= bag.capacity) throw Error(bag.name + ' 空间不足')
      const newId = 'item-' + data.nextStack++
      slot.quantity -= quantity
      bag.slots.push({...slot, id: newId, quantity})
      return {container, id, newId, quantity}
    })
  }
  function merge(actor, {requestId, container, id, target}) {
    return order(actor, requestId, ['merge', container, id, target], data => {
      const bag = owned(data, actor, container)
      const source = slotOf(bag, id), dest = slotOf(bag, target)
      if (source === dest || dest.itemId !== source.itemId || source.properties || dest.properties) {
        throw Error('只能合并同类堆叠')
      }
      const quantity = Math.min(source.quantity, items.describe(dest).limit - dest.quantity)
      if (quantity <= 0) throw Error('目标已堆满')
      dest.quantity += quantity
      source.quantity -= quantity
      if (!source.quantity) bag.slots.splice(bag.slots.indexOf(source), 1)
      return {container, id, target, quantity}
    })
  }
  function bind(actor, owner) {
    return {
      list: () => list(actor),
      registerContainer(name, options) {
        owner.checkLive()
        if (!/^[a-z][a-z0-9-]*$/.test(name)) throw Error('无效的容器名称')
        const id = owner.id + ':' + name
        register({...options, id, ownerId: actor})
        owner.onDispose(() => { delete containers[id] })
        return id
      }
    }
  }
  return {register, list, bind, transfer, split, merge}
}
