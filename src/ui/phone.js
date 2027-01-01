import {badges} from '../modules/player.js'
import {newRequestId} from '../modules/trading.js'
import {CORE_MIN_X, PLAN_MAX_Z, PLAN_MIN_Z, SLOTS, TIERS, landmarkAt, slotAt} from '../city/town-plan.js'
import {buildingFrame,SIDE} from '../city/layout.js'
import {SIGNPOST_HUBS} from '../city/signposts.js'
import {DISTRICTS} from '../city/overview.js'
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

const TIER_ORDER = ['hill', 'main', 'river']
const HUB_COORDS = new Map([
  ['-1,1', 'station'],
  ['-1,-1', 'seaside'],
  ['1,-2', 'overlook'],
  ['0,2', 'canal']
])
const LANDMARK_GLYPHS = {
  fumikiri: '╬',
  'rail-cut': '‖',
  'rail-bridge': '‖',
  'slope-main': '▲',
  'stair-alley': '▲',
  'torii-exit': '⛩',
  'bridge-wood': '═',
  canal: '≈'
}

function formatElev(y) {
  return y > 0 ? '+' + y.toFixed(1) + 'm' : y.toFixed(1) + 'm'
}

function bandClass(col, row) {
  if (col === -1) return 'band-rail'
  if (row <= -2) return 'band-hill'
  if (row === -1) return 'band-slope'
  if (row <= 1) return 'band-main'
  if (row === 2) return 'band-canal'
  return 'band-river'
}

function places(view, {navigation}) {
  const nav = navigation ?? {}
  const shops = nav.shops ?? []
  const flying = Boolean(nav.flying?.())
  const layout = nav.layout ?? null
  const hubs = nav.hubs ?? SIGNPOST_HUBS
  const hubsById = new Map(hubs.map(h => [h.id, h]))
  const pos = nav.playerPos?.() ?? null

  const body = el('div', 'sheet places-sheet')

  // 1) Interactive 3-Tier Mini-Map Card
  const minCol = CORE_MIN_X
  const active = Math.max(3, layout?.activeMaxX ?? 3)
  const maxCol = layout?.hillside ? layout.hillside.maxX / SIDE - .5 : active
  const colCount = maxCol - minCol + 1
  const rowCount = PLAN_MAX_Z - PLAN_MIN_Z + 1

  const shopByCoord = new Map()
  const plotById = new Map()
  for (const shop of shops) {
    const plot = buildingFrame(layout?.byLot?.get(shop.lot)) ?? null
    if (plot) {
      plotById.set(shop.id, plot)
      for (const cell of plot.occupiedCells ?? [{col: plot.col, row: plot.row}]) {
        shopByCoord.set(cell.col + ',' + cell.row, {shop, plot})
      }
    } else if (shop.slot) {
      const slot = SLOTS.find(s => s.id === shop.slot)
      if (slot) shopByCoord.set(slot.position.x + ',' + slot.position.z, {shop, plot: null})
    } else if (shop.lot === 0) {
      shopByCoord.set('0,0', {shop, plot: null})
    }
  }

  const grid = el('div', 'minimap-grid')
  grid.style.gridTemplateColumns = `repeat(${colCount}, minmax(0, 1fr))`

  for (let row = PLAN_MIN_Z; row <= PLAN_MAX_Z; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      const coordKey = col + ',' + row
      const cell = el('div', 'mm-cell ' + bandClass(col, row))
      const occupied = shopByCoord.get(coordKey)
      const hubId = HUB_COORDS.get(coordKey)
      // The east visit sites temporarily cover future shop addresses.
      const site = col>active ? layout.visits.find(s=>s.col+1===col && s.row===row) : null
      const hub = hubId ? hubsById.get(hubId) : site
      const slot = col<=active && slotAt(col, row)
      const landmark = col<=active && landmarkAt(col, row)

      if (occupied) {
        const {shop, plot} = occupied
        const label = `${shop.name}（${plot?.slot ?? '#' + shop.lot}）`
        const pin = button('', () => {
          if (flying) {
            nav.locate?.(shop.id)
          } else {
            const tierName = TIERS[plot?.tier ?? 'main']?.name ?? '月见本通'
            const dist = pos && plot ? `，约 ${Math.round(Math.hypot(plot.x - pos.x, plot.z - pos.z))}m` : ''
            nav.announce?.(`${shop.name} 位于 ${tierName}${dist}（退出步行可空中直达）`)
          }
        }, 'mm-pin mm-shop')
        pin.title = label
        pin.setAttribute('aria-label', label)
        pin.textContent = shop.lot === 0 ? '0' : String(shop.lot)
        cell.append(pin)
      } else if (hub) {
        const label = flying ? `${hub.name}（空中查看）` : `${hub.name}（点击快传）`
        const pin = button(site ? (site===layout.hillside?'丘':'S') : '★', () => {
          if (flying) nav.locateDistrict?.(hub.district??hub.id)
          else nav.fastTravel?.(hub.id)
        }, 'mm-pin mm-hub')
        pin.title = label
        pin.setAttribute('aria-label', label)
        cell.append(pin)
      } else if (slot) {
        const open = el('span', 'mm-slot-open')
        open.title = `${slot.id} · 空槽位（限高 ${slot.maxHeight}m）`
        cell.append(open)
      } else if (landmark) {
        const glyph = LANDMARK_GLYPHS[landmark.role] ?? ''
        const mark = el('span', 'mm-landmark', glyph)
        mark.title = landmark.name
        cell.append(mark)
      }
      grid.append(cell)
    }
  }

  if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.z)) {
    const u = (pos.x / SIDE - (minCol - 0.5)) / colCount
    const v = (pos.z / SIDE - (PLAN_MIN_Z - 0.5)) / rowCount
    const leftPct = Math.max(3, Math.min(97, u * 100))
    const topPct = Math.max(4, Math.min(96, v * 100))
    const beacon = el('span', 'mm-beacon')
    beacon.style.left = leftPct.toFixed(1) + '%'
    beacon.style.top = topPct.toFixed(1) + '%'
    beacon.title = flying ? '当前视角位置' : '当前步行位置'
    grid.append(beacon)
  }

  const legend = el('div', 'minimap-legend',
    el('span', '', el('i', 'dot dot-shop'), '店铺'),
    el('span', '', el('i', 'dot dot-hub'), '★快传'),
    el('span', '', el('i', 'dot dot-pos'), '当前位置')
  )
  const minimapCard = el('section', 'town-minimap',
    el('div', 'minimap-head', el('strong', '', '月见坂三层导览图'), legend),
    grid,
    el('small', 'minimap-hint', flying
      ? '点金色铺位直达店门，点 ★ 飞往片区，按 V 或「开始步行」落地。'
      : '点 ★ 或下方枢纽按钮可跨片区快传，点金色铺位查看方位。')
  )
  body.append(minimapCard)

  // 2) Quick District / Hub Strip
  const quick = el('div', 'places-quick')
  if (flying) {
    for (const district of DISTRICTS) {
      const btn = button(district.name, () => nav.locateDistrict?.(district.id), 'quick-pill')
      btn.append(el('small', '', district.code))
      quick.append(btn)
    }
  } else {
    const hubLabels = {
      station: ['站前广场', 'T0'],
      overlook: ['展望台', 'T+1'],
      canal: ['1号石桥', 'T-1']
    }
    for (const hub of hubs) {
      const [label, code] = hubLabels[hub.id] ?? [hub.shortName, TIERS[hub.tier]?.code ?? '']
      const btn = button(label, () => nav.fastTravel?.(hub.id), 'quick-pill hub-pill')
      btn.append(el('small', '', code))
      quick.append(btn)
    }
  }
  for(const site of layout?.visits??[]){
    const {id,name}=site
    const btn=button(name,()=>flying?nav.locateDistrict?.(id):nav.fastTravel?.(id),'quick-pill market-pill')
    const here=!flying && pos && layout.atWorld(pos.x,pos.z)===site
    btn.append(el('small','',here?'东翼 · 当前位置':flying?'飞往东翼':'快传至东翼'))
    quick.append(btn)
  }
  body.append(quick)

  // 3) District-Grouped Shop Directory
  const tierSlotTotals = {hill: 0, main: 0, river: 0}
  for (const slot of SLOTS) tierSlotTotals[slot.tier]++

  const grouped = {hill: [], main: [], river: []}
  for (const shop of shops) {
    const plot = plotById.get(shop.id)
    const tierId = plot?.tier ?? (shop.slot ? SLOTS.find(s => s.id === shop.slot)?.tier : null) ?? 'main'
    ;(grouped[tierId] ?? grouped.main).push({shop, plot})
  }

  for (const tierId of TIER_ORDER) {
    const tier = TIERS[tierId]
    const list = grouped[tierId]
    const section = el('div', 'places-tier',
      el('div', 'places-tier-head',
        el('strong', '', `${tier.code} ${tier.name}（${formatElev(tier.elevation)}）`),
        el('span', 'tier-count', `${list.length} / ${tierSlotTotals[tierId]}`)
      )
    )
    if (!list.length) {
      section.append(el('p', 'places-empty', '虚位以待 · 运行 npm run town:map 查看空槽'))
    } else {
      for (const {shop, plot} of list) {
        const slotTag = plot?.slot ?? shop.slot ?? ('#' + shop.lot)
        const rightText = flying
          ? '定位'
          : (pos && plot ? Math.round(Math.hypot(plot.x - pos.x, plot.z - pos.z)) + 'm' : '步行中')
        const left = el('span', 'place-label', shop.name, el('small', '', slotTag))
        const link = button(el('div', 'line', left, el('strong', '', rightText)), () => nav.locate?.(shop.id), 'place-row')
        link.disabled = !flying
        section.append(link)
      }
    }
    body.append(section)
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
    if (panels.weatherClock) panels.weatherClock.textContent = instant.text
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
