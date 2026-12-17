import {button, el, line, yen} from './panels.js'
import {symbol} from './art.js'

const clock = hour => String(hour % 24).padStart(2, '0') + ':00'
const date = hour => '第 ' + (Math.floor(hour / 24) + 1) + ' 天 ' + clock(hour)
const status = {available: '可接取', active: '进行中', done: '已完成'}

function action(view, {send}, person, label, name, fields = {}, style = '') {
  return button(label, () => view.run(
    () => send('resident', {id: person.id, action: name, ...fields}),
    receipt => {
      const text = {accept: '已接下委托，可在「委托」查看进度。', invite: '已约好见面。', cancel: '已取消邀约。'}
      return [receipt.message ?? text[name], receipt.delta && '+' + yen(receipt.delta),
        receipt.gain && '好感 +' + receipt.gain].filter(Boolean).join('  ')
    }
  ), style)
}

function directions({navigation}, place) {
  if (navigation.flying()) return button('定位到' + place.name, () => navigation.locate(place.id))
  return el('small', '', '步行至' + place.name + '，或回到空中后用手机定位。')
}

function questCard(view, services, person, quest, showLocation = false) {
  const {title, request, reward, affinity, itemName, count, source} = quest
  const card = el('article', 'deed errand',
    el('div', 'inline', el('h3', '', title), el('small', '', person.name + ' · ' + status[quest.status])),
    el('p', '', quest.status === 'done' ? quest.thanks ?? '已交付。' : request),
    line(quest.status === 'done' ? '已结算' : '报酬', yen(reward) + ' · 好感 +' + affinity))
  if (quest.status === 'done') return card
  const active = quest.status === 'active'
  if (active) card.append(line(itemName + ' × 1', '背包 ' + count))
  if (active && !count) {
    card.append(directions(services, source))
  } else if (person.nearby) {
    card.append(action(view, services, person, active ? '交付 ' + itemName + ' × 1' : '接下委托',
      active ? 'deliver' : 'accept', {questId: quest.id}, 'primary'))
  } else if (showLocation) {
    card.append(el('small', '', '当面找' + person.name + (active ? '交付物品' : '接下委托')),
      directions(services, person.place))
  }
  return card
}

function invitation(view, services, person) {
  const {appointment, affinity, friendAt, meetingPlaces, met} = person
  const body = el('section', 'deed', el('h3', '', '约个时间'))
  if (appointment) {
    const {id, start, end, place, status} = appointment
    body.append(line(place.name, status === 'met' ? '已赴约' : status === 'here' ? '正在等你' : '已约好'),
      el('small', '', date(start) + ' 至 ' + date(end)))
    if (status === 'met') return body
    if (status === 'waiting') {
      body.append(button('去住所休息', () => view.open('assets')))
    } else if (person.nearby) {
      body.append(action(view, services, person, '确认赴约', 'meet', {inviteId: id}, 'primary'))
    }
    if (services.navigation.flying()) body.append(directions(services, place))
    body.append(action(view, services, person, '取消邀约', 'cancel', {inviteId: id}, 'text-link'))
  } else if (met || affinity < friendAt) {
    body.append(el('small', '', met ? '今天已赴约，明天再约吧。' : '再增加 ' + (friendAt - affinity) + ' 点好感就能邀约。'))
  } else {
    const {day, hour} = services.time.now()
    body.append(el('small', '', date((day - 1) * 24 + hour + 1) + ' 见面，在店门前等你两小时。'))
    for (const place of meetingPlaces) {
      body.append(action(view, services, person, '约在' + place.name, 'invite', {shopId: place.id}))
    }
  }
  return body
}

function conversation(view, services, person) {
  const body = el('div', 'pair')
  const greet = action(view, services, person, person.greeted ? '今天已问候' : '打招呼', 'greet')
  greet.disabled = person.greeted
  const give = button(person.gifted ? '今天已赠礼' : '选一件礼物', () =>
    view.open('neighbors', {id: person.id, giving: !view.params.giving}, '', true))
  give.disabled = person.gifted
  give.setAttribute('aria-expanded', String(!!view.params.giving && !person.gifted))
  body.append(greet, give)
  if (view.params.giving && !person.gifted) {
    const choices = el('section', 'gifts')
    if (!person.gifts.length) choices.append(el('small', '', '背包里还没有食品或饮品。'))
    for (const gift of person.gifts) {
      const needed = person.quests.some(q => q.status === 'active' && q.itemId === gift.itemId)
      const label = line(gift.name + (needed ? ' · 委托所需' : gift.favorite ? ' · 喜欢' : ''), '送出 1 件')
      choices.append(action(view, services, person, label, 'gift', {slotId: gift.id}))
    }
    body.append(choices)
  }
  return body
}

export async function neighbors(view, services) {
  const people = await services.residents.list()
  const body = el('div', 'sheet neighborhood')
  if (!people.length) return el('p', 'sheet', '这条街上还没有居民。')
  const person = people.length === 1 ? people[0] : people.find(p => p.id === view.params.id)
  if (!person) {
    for (const p of people) {
      body.append(button(line(p.name, p.place.name + '  ›'), () => view.open('neighbors', {id: p.id})))
    }
    return body
  }
  if (people.length > 1) body.append(button('‹ 全部街坊', () => view.open('neighbors'), 'text-link'))
  const bar = el('meter', '')
  bar.max = 100
  bar.value = person.affinity
  bar.setAttribute('aria-label', '好感')
  body.append(el('div', 'identity', symbol('portrait', person.coat), el('div', 'resident',
    line(person.role, person.name), line('好感', person.affinity + ' / 100'), bar)),
    line(person.nearby ? '就在身旁' : '现在的位置', person.place.name))
  if (person.nearby) {
    body.append(el('p', 'dialogue', person.greeting), conversation(view, services, person))
  } else {
    body.append(el('small', '', '走近后点击' + person.name + '或按 E 交谈。'))
    if (services.navigation.flying() && person.appointment?.status !== 'here') {
      body.append(directions(services, person.place))
    }
  }
  if (person.appointment) body.append(invitation(view, services, person))
  for (const quest of person.quests) {
    if (quest.status !== 'done') body.append(questCard(view, services, person, quest))
  }
  if (person.meetingPlaces.length && !person.appointment) body.append(invitation(view, services, person))
  body.append(el('h3', '', '日常行程'))
  for (const shift of person.schedule) body.append(line(clock(shift.hour) + ' 起', shift.place.name))
  return body
}

export async function quests(view, services) {
  const body = el('div', 'sheet')
  const people = await services.residents.list()
  const all = people.flatMap(p => p.quests.map(q => ({person: p, quest: q})))
  for (const state of ['active', 'available', 'done']) {
    for (const {person, quest} of all) {
      if (quest.status === state) body.append(questCard(view, services, person, quest, true))
    }
  }
  if (!all.length) body.append(el('p', 'empty', '暂时没有委托。'))
  body.append(button('查看街坊  ›', () => view.open('neighbors'), 'text-link'))
  return body
}
