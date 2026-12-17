import {counts, removeOne} from './items.js'
import {pay} from './property.js'
import {initialMinute} from './time.js'

const validId = id => typeof id === 'string' && /^[a-z][a-z0-9-]*$/.test(id)
const isGift = item => item.category === 'food' || item.category === 'drink'
const friendAt = 20

function definition(id, spec, places, others) {
  const {name, role, schedule, dialogue, coat = '#ffb53e',
    favorites = [], meetingPlaces = [], quests = []} = structuredClone(spec)
  const known = key => places.has(key)
  if (!name?.trim() || !role?.trim() || !dialogue?.hello?.trim() || !/^#[\da-f]{6}$/i.test(coat) ||
      !Array.isArray(favorites) || !Array.isArray(quests)) {
    throw Error('居民资料无效 ' + id)
  }
  if (!schedule?.length || schedule.some(s => !known(s.shopId) || !Number.isInteger(s.hour) ||
      s.hour < 0 || s.hour > 23) || new Set(schedule.map(s => s.hour)).size !== schedule.length ||
      !meetingPlaces.every(known)) throw Error('居民日程或地点无效 ' + id)
  // Reserve a clear spot even if two residents are invited to the same shop.
  const destinations = new Set([...meetingPlaces, ...schedule.map(s => s.shopId)])
  const neighbors = [...others].filter(p => p.schedule.some(s => destinations.has(s.shopId)) ||
    p.meetingPlaces.some(key => destinations.has(key)))
  const clear = x => neighbors.every(p => Math.abs(p.offset - x) >= 1)
  const offset = spec.offset ?? [-1.75, 1.75, -2.85, 2.85, -3.95, 3.95].find(clear)
  if (!Number.isFinite(offset) || Math.abs(offset) < 1.2 || Math.abs(offset) > 4 || !clear(offset)) {
    throw Error('居民站位超出范围或重叠 ' + id)
  }
  const ids = new Set()
  for (const quest of quests) {
    if (!validId(quest.id) || ids.has(quest.id) || !known(quest.shopId) ||
        !quest.title?.trim() || !quest.request?.trim() || !quest.itemId?.trim() ||
        !Number.isSafeInteger(quest.reward) || quest.reward < 0 ||
        !Number.isInteger(quest.affinity) || quest.affinity < 0 || quest.affinity > 100) {
      throw Error('委托配置无效 ' + id)
    }
    ids.add(quest.id)
  }
  schedule.sort((a, b) => a.hour - b.hour)
  return {id, name, role, coat, offset, schedule, dialogue, favorites, meetingPlaces, quests}
}

// Use the same absolute game hour for the model, the phone and the transaction.
function situation(resident, state, clock) {
  const hour = Math.floor((clock?.minute ?? initialMinute) / 60)
  const day = Math.floor(hour / 24) + 1
  const shift = resident.schedule.findLast(s => s.hour <= hour % 24) ?? resident.schedule.at(-1)
  const invite = state.invite
  const waiting = invite && hour < invite.start
  const present = invite && hour >= invite.start && hour < invite.end
  const shopId = present ? invite.shopId : shift.shopId
  const appointment = waiting || present ? {...invite, status: invite.met ? 'met' : waiting ? 'waiting' : 'here'} : null
  return {hour, day, shopId, appointment}
}

function addAffinity(state, points) {
  const previous = state.affinity
  state.affinity = Math.min(100, previous + points)
  return state.affinity - previous
}

export function createResidents({read, order, players, items, shops, emit, isNearby}) {
  const definitions = new Map()
  const places = new Map(shops.map(shop => [shop.id, shop.name ?? shop.id]))
  const place = id => ({id, name: places.get(id)})

  function register(owner, name, spec) {
    owner.checkLive()
    const id = owner.id + ':' + name
    if (!validId(name) || definitions.has(id)) throw Error('居民编号无效或重复 ' + id)
    definitions.set(id, definition(id, spec, places, definitions.values()))
    owner.onDispose(() => {
      definitions.delete(id)
      emit('residentsChanged', {id})
    })
    emit('residentsChanged', {id})
    return id
  }

  function list(actor) {
    return read(data => {
      const player = players.record(data, actor)
      const bag = data.containers[actor]
      const held = counts(bag)
      const gifts = bag.slots.map(items.describe).filter(isGift)
      return Array.from(definitions.values(), resident => {
        const {id, name, role, coat, offset, dialogue} = resident
        const state = player.residents?.[id] ?? {affinity: 0}
        const {day, shopId, appointment} = situation(resident, state, data.clock)
        const friend = state.affinity >= friendAt
        return {
          id, name, role, coat, offset, affinity: state.affinity, friendAt,
          place: place(shopId), nearby: isNearby(shopId, offset),
          greeting: friend && dialogue.friend ? dialogue.friend : dialogue.hello,
          greeted: state.greeted === day, gifted: state.gifted === day, met: state.met === day,
          schedule: resident.schedule.map(s => ({hour: s.hour, place: place(s.shopId)})),
          gifts: gifts.map(({id, itemId, name, quantity}) =>
            ({id, itemId, name, quantity, favorite: resident.favorites.includes(itemId)})),
          meetingPlaces: resident.meetingPlaces.map(place),
          appointment: appointment && {...appointment, place: place(appointment.shopId)},
          quests: resident.quests.map(quest => ({
            ...quest, source: place(quest.shopId), itemName: items.describe({itemId: quest.itemId}).name,
            count: held[quest.itemId] ?? 0,
            status: 'available', ...state.quests?.[quest.id]
          }))
        }
      })
    })
  }

  function act(actor, {requestId, id, action, questId, slotId, shopId, inviteId}) {
    return order(actor, requestId, ['resident', id, action, questId, slotId, shopId, inviteId], data => {
      const resident = definitions.get(id)
      if (!resident) throw Error('这位居民已经离开')
      const player = players.record(data, actor)
      player.residents ??= {}
      const state = player.residents[id] ??= {affinity: 0, quests: {}}
      const where = situation(resident, state, data.clock)
      const {day, hour, appointment} = where
      const result = {id, action, day}
      if (action === 'invite') {
        if (state.affinity < friendAt) throw Error('还需要更多好感')
        if (appointment || state.met === day) throw Error('已有约定或今天已经赴约')
        if (!resident.meetingPlaces.includes(shopId)) throw Error('该地点暂时无法邀约')
        state.invite = {id: requestId, shopId, start: hour + 1, end: hour + 3, met: false}
        return {...result, shopId, inviteId: requestId}
      }
      if (action === 'cancel') {
        if (!appointment || appointment.id !== inviteId || appointment.met) throw Error('该约定已结束')
        delete state.invite
        return {...result, inviteId}
      }
      if (!isNearby(where.shopId, resident.offset)) throw Error('请走到' + places.get(where.shopId) + '门前见' + resident.name)
      if (action === 'meet') {
        if (appointment?.status !== 'here' || appointment.id !== inviteId || state.met === day) {
          throw Error('当前没有可赴的约定')
        }
        state.invite.met = true
        state.met = day
        return {...result, inviteId, gain: addAffinity(state, 5), message: resident.dialogue.meet ?? '很高兴见到你。'}
      }
      if (action === 'greet') {
        if (state.greeted === day) throw Error('今天已经打过招呼了')
        state.greeted = day
        return {...result, gain: addAffinity(state, 2), message: '今天已打过招呼。'}
      }
      const {slots} = data.containers[actor]
      if (action === 'gift') {
        if (state.gifted === day) throw Error('今天已经送过礼物了')
        const slot = slots.find(item => item.id === slotId)
        if (!slot || !isGift(items.describe(slot))) throw Error('请从背包选择食品或饮品')
        const favorite = resident.favorites.includes(slot.itemId)
        removeOne(slots, slot)
        state.gifted = day
        return {...result, itemId: slot.itemId, gain: addAffinity(state, favorite ? 8 : 2),
          message: favorite && resident.dialogue.gift ? resident.dialogue.gift : '谢谢你，我会好好享用的。'}
      }
      const quest = resident.quests.find(q => q.id === questId)
      if (!quest) throw Error('找不到这份委托')
      if (action === 'accept') {
        if (Object.hasOwn(state.quests, questId)) throw Error('这份委托已接取')
        state.quests[questId] = {status: 'active'}
        return {...result, questId}
      }
      if (action !== 'deliver' || state.quests[questId]?.status !== 'active') throw Error('当前没有这份待交付的委托')
      const slot = slots.find(item => item.itemId === quest.itemId)
      if (!slot || !items.has(quest.itemId)) throw Error('请先把委托物品放进背包')
      removeOne(slots, slot)
      const gain = addAffinity(state, quest.affinity)
      // Archive the actual payout, including any clipping at the affinity cap.
      state.quests[questId] = {status: 'done', reward: quest.reward, affinity: gain}
      return {...result, questId, itemId: slot.itemId, gain,
        message: quest.thanks ?? '谢谢你帮我跑这一趟。',
        ...pay(data, actor, quest.reward, '委托 · ' + quest.title)}
    })
  }

  function bind(actor, owner) {
    return {
      register: (name, spec) => register(owner, name, spec),
      list: () => list(actor)
    }
  }
  return {bind, act}
}
