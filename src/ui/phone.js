import {badges} from '../modules/player.js'
import {newRequestId} from '../modules/trading.js'
import {el, button, line, yen} from './panels.js'
import {assets} from './property.js'
import {neighbors, quests} from './residents.js'
import {rings, symbol} from './art.js'

const categories = {drink: '饮品', food: '食品', goods: '用品', furniture: '家具', unknown: '暂缺定义'}
const seals = {moon: '☾', star: '✦', leaf: '❧', rain: '☂'}

function quantityInput(max) {
  const count = el('input', 'quantity')
  count.type = 'number'
  count.min = 1
  count.max = max
  count.value = 1
  count.setAttribute('aria-label', '操作数量')
  return count
}

async function home(view, services) {
  const [player, wallet] = await Promise.all([services.player.getProfile(), services.account.read()])
  const balance = button(el('span', 'account-name', el('span', 'seal', seals[player.badge]), player.nickname),
    () => view.open('wallet'), 'widget funds')
  balance.append(el('small', '', '可用余额'), el('strong', '', yen(wallet.balance)))
  const stats = player.attributes.slice(0, 3)
  const activity = button(rings(stats), () => view.open('profile'), 'widget activity')
  const values = el('div', 'vitals')
  for (const {label, value} of stats) {
    values.append(el('span', '', label, el('strong', '', value)))
  }
  activity.append(values)
  const grid = el('div', 'apps')
  const dock = el('div', 'dock')
  const pinned = ['bag', 'places', 'wallet']
  function linkTo(id) {
    const link = button(view.apps.get(id).name, () => view.open(id), 'app-link')
    link.prepend(symbol(id))
    return link
  }
  for (const id of view.apps.keys()) {
    if (id && !pinned.includes(id)) grid.append(linkTo(id))
  }
  for (const id of pinned) dock.append(linkTo(id))
  return el('div', 'phone-home', el('div', 'widgets', balance, activity), grid, dock)
}

function places(view, {navigation}) {
  const flying = navigation.flying()
  const body = el('div', 'sheet', el('small', '', flying ? '选择店铺定位，按 V 或点「开始步行」落地。'
    : '退出步行后可从空中定位到店门前。'))
  for (const shop of navigation.shops) {
    const link = button(line(shop.name, '定位'), () => navigation.locate(shop.id))
    link.disabled = !flying
    body.append(link)
  }
  return body
}

async function profile(view, {player, send}) {
  const data = await player.getProfile()
  const name = el('input', '')
  name.value = data.nickname
  name.autocomplete = 'off'
  name.required = true
  const badge = el('select', '')
  for (const [key, title] of Object.entries(badges)) badge.add(new Option(seals[key] + ' ' + title, key))
  badge.value = data.badge
  const form = el('form', 'sheet', line('当前档案', data.profile),
    el('label', 'field', '昵称', name), el('label', 'field', '个人标识', badge))
  for (const stat of data.attributes) {
    const bar = el('meter', '')
    bar.min = stat.min
    bar.max = stat.max
    bar.value = stat.value
    bar.setAttribute('aria-label', stat.label)
    form.append(el('div', 'stat', line(stat.label, stat.value + ' / ' + stat.max), bar))
  }
  const save = el('button', 'primary', '保存角色')
  save.type = 'submit'
  form.append(save)
  form.onsubmit = event => {
    event.preventDefault()
    view.run(() => send('editProfile', {nickname: name.value, badge: badge.value}), '角色已保存')
  }
  const profileName = el('input', '')
  profileName.placeholder = '档案名称'
  profileName.required = true
  profileName.setAttribute('aria-label', '打开的档案名称')
  const switcher = el('form', 'sheet', profileName, el('button', '', '打开或新建'))
  switcher.onsubmit = event => {
    event.preventDefault()
    const next = profileName.value.trim()
    if (!next || next === data.profile) return
    const url = new URL(location.href)
    url.searchParams.set('profile', next)
    location.assign(url)
  }
  const change = el('details', 'change-profile', el('summary', '', '切换本机档案'), switcher)
  return el('div', '', form, change)
}

function itemActions(view, {send}, bags, bag, slot) {
  const detail = el('div', 'item-actions')
  const stats = {stamina: '体力', satiety: '饱食', energy: '精神'}
  for (const [key, delta] of Object.entries(slot.effects)) {
    detail.append(line(stats[key] ?? key, (delta > 0 ? '+' : '') + delta))
  }
  for (const [name, value] of Object.entries(slot.properties ?? {})) detail.append(line(name, value))
  const count = quantityInput(slot.quantity)
  const container = bag.id, id = slot.id
  const refresh = {container}
  if (slot.usable && container === bags[0].id) {
    detail.append(button('使用一件', () => view.run(() => send('use', {id}), sale => '已使用 ' + sale.name, refresh), 'primary'))
  }
  const destinations = bags.filter(target => target !== bag &&
    (!target.accepts.length || target.accepts.includes(slot.category)))
  if (slot.quantity > 1) detail.append(el('label', 'inline', '操作数量', count))
  for (const target of destinations) {
    detail.append(button('移至' + target.name, () => view.run(() => send('transfer', {
      from: container, to: target.id, id, quantity: Number(count.value)
    }), '已移至' + target.name, refresh)))
  }
  if (slot.quantity > 1) {
    detail.append(button('拆分', () => view.run(() => send('split', {
      container, id, quantity: Number(count.value)
    }), '已拆分', refresh)))
  }
  const target = bag.slots.find(other => other.id !== id && other.itemId === slot.itemId &&
    other.quantity < other.limit && !other.properties)
  if (target) {
    detail.append(button('合并同类', () => view.run(() => send('merge', {
      container, id, target: target.id
    }), '已合并', refresh)))
  }
  return detail
}

async function bag(view, services) {
  const bags = await services.inventory.list()
  const current = bags.find(row => row.id === view.params.container) ?? bags[0]
  const tabs = el('div', 'tabs')
  for (const container of bags) {
    const tab = button(container.name, () => view.open('bag', {container: container.id}))
    tab.setAttribute('aria-pressed', String(container === current))
    tabs.append(tab)
  }
  const body = el('div', 'sheet', tabs, line('已用格数', current.slots.length + ' / ' + current.capacity))
  if (!current.slots.length) {
    const hint = current === bags[0] ? '去便利店或咖啡馆购物，结账后就能在这里找到商品。' : '在背包中选择物品，即可移入' + current.name + '。'
    body.append(el('p', 'empty', hint))
  }
  for (const slot of current.slots) {
    const selected = view.params.id === slot.id
    const label = el('span', '', slot.name, el('small', '', categories[slot.category] ?? slot.category))
    const item = button(label, () => view.open('bag', {container: current.id, id: selected ? null : slot.id}, '', true), 'item')
    item.append(el('strong', '', '× ' + slot.quantity))
    item.setAttribute('aria-expanded', String(selected))
    body.append(item)
    if (selected) body.append(itemActions(view, services, bags, current, slot))
  }
  return body
}

async function wallet(view, {account}) {
  const data = await account.statement()
  const sheet = el('div', 'sheet', el('div', 'money', '可用余额', el('strong', '', yen(data.balance))),
    el('h3', '', '最近交易'))
  if (!data.transactions.length) sheet.append(el('p', 'empty', '完成第一笔交易后，这里会显示收支明细。'))
  for (const {title, delta, balance} of data.transactions) {
    const amount = (delta > 0 ? '+' : delta < 0 ? '−' : '') + yen(Math.abs(delta))
    sheet.append(el('div', delta > 0 ? 'transaction income' : 'transaction',
      line(title, amount), el('small', '', '余额 ' + yen(balance))))
  }
  return sheet
}

export function setupPhone(ctx, panels, navigation) {
  const time = ctx.services.get('economy:time', 1)
  const refreshResidents = () => panels.refresh('neighbors', 'quests')
  let hour
  function show(instant) {
    panels.clock.textContent = instant.text
    const [, month, day] = instant.date.split('-')
    panels.date.textContent = Number(month) + '月' + Number(day) + '日 · 第 ' + instant.day + ' 天'
    const next = (instant.day - 1) * 24 + instant.hour
    if (hour !== undefined && hour !== next) refreshResidents()
    hour = next
  }
  show(time.now())
  ctx.events.on('economy:minute', show)
  ctx.events.on('economy:businessChanged', change => {
    if (change.action === 'hour') panels.refreshShop(change.shopId)
  })
  ctx.events.on('economy:ledgerChanged', () => {
    panels.refreshShop()
    panels.refresh('', 'bag', 'wallet', 'quests', 'neighbors')
  })
  for (const name of ['residentsChanged', 'residentChanged']) {
    ctx.events.on('economy:' + name, refreshResidents)
  }
  const services = {
    time, navigation, residents: ctx.services.get('economy:residents', 1),
    player: ctx.services.get('economy:player', 1),
    account: ctx.services.get('economy:account', 1),
    inventory: ctx.services.get('economy:inventory', 1),
    assets: ctx.services.get('economy:assets', 1),
    business: ctx.services.get('economy:business', 1),
    send: (name, payload) => ctx.commands.execute('economy:' + name, {...payload, requestId: newRequestId()})
  }
  const pages = [
    ['', '月见坂', home], ['bag', '背包', bag], ['profile', '角色', profile],
    ['wallet', '钱包', wallet], ['assets', '资产', assets],
    ['neighbors', '街坊', neighbors], ['quests', '委托', quests], ['places', '地点', places]
  ]
  for (const [id, name, render] of pages) {
    panels.register(ctx, id, {name, render: view => render(view, services)})
  }
}
