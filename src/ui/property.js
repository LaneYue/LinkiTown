import {button, el, line, yen} from './panels.js'

function shopPanel(view, services, shop) {
  const change = action => services.send('property', {action, shopId: shop.id})
  const card = el('div', 'deed', el('h3', '', shop.name),
    line('营业额分成', shop.ownerBps / 100 + '%'))
  if (view.params.confirm === shop.id) {
    const action = shop.owned ? 'sell' : 'buy'
    const text = shop.owned ? '回售时另结清待领分成。库存和留存资金随店铺交回，店员授权同时结束。' : '购买后可以开店、定价和领取营业额分成。'
    const price = shop.owned ? shop.resale : shop.price
    const label = shop.owned ? '确认出售' : '确认买入'
    card.append(el('p', '', text),
      button(label + ' · ' + yen(price), () => view.run(() => change(action), '产权已更新', {}), 'primary'),
      button('取消', () => view.open('assets')))
  } else if (shop.owned) {
    card.append(line('身份', '店主'),
      button('管理店铺', () => view.open('assets', {shopId: shop.id}), 'primary'),
      button('出售 · ' + yen(shop.resale), () => view.open('assets', {confirm: shop.id})))
  } else if (!shop.ownerId) {
    card.append(button('买入 · ' + yen(shop.price), () => view.open('assets', {confirm: shop.id}), 'primary'))
  } else card.append(line('状态', '已有店主'))
  return card
}

function productControls(view, product, operate) {
  const card = el('div', 'deed', line(product.name, '库存 ' + product.stock))
  function field(label, value, min, max, submit, action) {
    const input = el('input', 'quantity')
    input.type = 'number'
    input.name = product.sku + ':' + action
    input.defaultValue = value
    input.min = min
    input.max = max
    input.setAttribute('aria-label', product.name + label)
    const save = () => view.run(() => operate(action, product.sku, Number(input.value)),
      result => action === 'price' ? '售价已更新' : '补货成功，钱包支付 ' + yen(result.due))
    return el('div', 'inline', label, input, button(submit, save))
  }
  card.append(
    field('售价', product.price, product.cost, product.maxPrice, '调价', 'price'),
    field('数量', 1, 1, 999, '补货', 'restock'),
    el('small', '', '进价 ' + yen(product.cost) + ' · 最高售价 ' + yen(product.maxPrice)))
  return card
}

async function management(view, {business, send}) {
  const {shopId} = view.params
  const report = await business.report(shopId)
  const operate = (action, sku, value) => send('operate', {action, shopId, sku, value})
  const claim = button('领取 ' + yen(report.pending), () => view.run(
    () => operate('collect'), result => '已入账 ' + yen(result.delta)), 'primary')
  claim.disabled = !report.pending
  const body = el('div', 'sheet',
    button('‹ 我的资产', () => view.open('assets'), 'text-link'),
    el('div', 'deed', el('h3', '', report.name),
      line(report.open ? '营业中' : '休息中', report.sales + ' 笔成交'),
      line('营业额', yen(report.turnover)), line('已售成本', yen(report.cost)),
      line('毛利', yen(report.grossProfit)), line('店铺留存', yen(report.reserve)),
      line('累计补货', yen(report.purchases)), line('已领收入', yen(report.collected)),
      claim),
    el('div', 'pair',
      button(report.open ? '暂停营业' : '开始营业', () => view.run(() => operate(report.open ? 'close' : 'open'))),
      button('接待模拟顾客', () => view.run(() => operate('guest'),
        sale => sale.name + ' 售出一份，分成 ' + yen(sale.share)))),
    button(report.delegated ? '撤销店员授权' : '授权店员管理', () => view.run(
      () => send('property', {shopId, action: report.delegated ? 'revoke' : 'grant'}), '店员权限已更新')),
    el('small', '', '补货优先用店铺留存。授权后，店员只用留存为售罄商品补货。'),
    el('h3', '', '定价与库存'))
  for (const product of report.products) body.append(productControls(view, product, operate))
  if (report.lastDay) {
    const day = report.lastDay
    body.append(el('div', 'deed', el('h3', '', '第 ' + day.day + ' 天结算'),
      line('营业额', yen(day.turnover)), line('已售成本', yen(day.cost)), line('店主分成', yen(day.share))))
  }
  return body
}

export async function assets(view, services) {
  if (view.params.shopId) return management(view, services)
  const {home, businesses, furniture, balance} = await services.assets.list()
  const body = el('div', 'sheet', line('当前余额', yen(balance)))
  for (const shop of businesses) body.append(shopPanel(view, services, shop))
  const room = el('div', 'deed', el('h3', '', home.name))
  room.append(button('休息 1 小时', () => view.run(() => services.send('rest', {}),
    ({instant}) => '休息到 ' + instant.text + '，体力和精神已恢复')))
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
