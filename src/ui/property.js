import {button, el, line, yen} from './panels.js'

function shopPanel(view, services, shop) {
  const change = action => services.send('property', {action, shopId: shop.id})
  const card = el('div', 'deed', el('h3', '', shop.name),
    line('营业额分成', shop.ownerBps / 100 + '%'))
  if (view.params.confirm === shop.id) {
    const action = shop.owned ? 'sell' : 'buy'
    const text = shop.owned ? '出售后会清除店员授权。' : '购买后可以管理本店。'
    const price = shop.owned ? shop.resale : shop.price
    const label = shop.owned ? '确认出售' : '确认买入'
    card.append(el('p', '', text),
      button(label + ' · ' + yen(price), () => view.run(() => change(action), '产权已更新', {}), 'primary'),
      button('取消', () => view.open('assets')))
  } else if (shop.owned) {
    card.append(line('身份', '店主'),
      button(shop.delegated ? '撤销店员授权' : '授权店员管理', () => view.run(
        () => change(shop.delegated ? 'revoke' : 'grant'), '店员权限已更新')),
      button('出售 · ' + yen(shop.resale), () => view.open('assets', {confirm: shop.id})))
  } else if (!shop.ownerId) {
    card.append(button('买入 · ' + yen(shop.price), () => view.open('assets', {confirm: shop.id}), 'primary'))
  } else card.append(line('状态', '已有店主'))
  return card
}

export async function assets(view, services) {
  const {home, businesses, furniture, balance} = await services.assets.list()
  const body = el('div', 'sheet', line('当前余额', yen(balance)))
  for (const shop of businesses) body.append(shopPanel(view, services, shop))
  const room = el('div', 'deed', el('h3', '', home.name))
  room.append(button(line('已摆放家具', home.furniture.length + ' / ' + home.capacity + '  ›'),
    () => view.open('bag', {container: home.id})))
  for (const container of (await services.inventory.list()).slice(1)) {
    if (container.id === home.id) continue
    room.append(button(line(container.name, container.slots.length + ' / ' + container.capacity + '  ›'),
      () => view.open('bag', {container: container.id})))
  }
  body.append(room, el('h3', '', '添置家具'))
  for (const item of furniture) {
    body.append(button(line(item.name, '购买 ' + yen(item.price)), () => view.run(
      () => services.send('furnish', {itemId: item.id}), item.name + ' 已放入住所')))
  }
  return body
}
