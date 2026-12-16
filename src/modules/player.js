const attributes = [
  {id: 'stamina', label: '体力', min: 0, max: 100, initial: 60},
  {id: 'satiety', label: '饱食', min: 0, max: 100, initial: 55},
  {id: 'energy', label: '精神', min: 0, max: 100, initial: 75}
]

export const badges = {moon: '新月', star: '星夜', leaf: '新叶', rain: '雨滴'}

export function createPlayers({read, transact, profile}) {
  const specs = new Map(attributes.map(spec => [spec.id, spec]))
  function record(data, actor) {
    if (!Object.hasOwn(data.wallets, actor)) throw Error('未知玩家')
    data.players ??= {}
    if (!Object.hasOwn(data.players, actor)) {
      const nickname = profile === 'default' ? '旅人' : Array.from(profile).slice(0, 16).join('')
      data.players[actor] = {nickname, badge: 'moon', values: {}}
    }
    return data.players[actor]
  }
  function describe(data, actor) {
    const {nickname, badge, values} = record(data, actor)
    const stats = Array.from(specs.values(), ({id, label, min, max, initial}) => ({
      id, label, min, max, value: Math.min(max, Math.max(min, values[id] ?? initial))
    }))
    return {id: actor, profile, nickname, badge, attributes: stats}
  }
  function edit(actor, {nickname, badge}) {
    return transact(data => {
      const player = record(data, actor)
      if (nickname !== undefined) {
        if (typeof nickname !== 'string' || !nickname.trim() || [...nickname.trim()].length > 16 ||
            /[\p{Cc}\p{Cf}]/u.test(nickname)) throw Error('昵称须为 1–16 个可见字符')
        player.nickname = nickname.trim()
      }
      if (badge !== undefined) {
        if (!Object.hasOwn(badges, badge)) throw Error('无效的角色标识')
        player.badge = badge
      }
      return describe(data, actor)
    })
  }
  // Item effects and the inventory change must run on the same draft.
  function apply(data, actor, effects) {
    const {values} = record(data, actor)
    for (const [key, delta] of Object.entries(effects)) {
      const spec = specs.get(key)
      if (!spec || !Number.isFinite(delta)) throw Error('无法应用属性 ' + key)
      const next = (values[key] ?? spec.initial) + delta
      values[key] = Math.max(spec.min, Math.min(spec.max, next))
    }
  }
  function bind(actor, owner) {
    const getProfile = () => read(data => describe(data, actor))
    return {
      getProfile,
      async getAttribute(key) {
        return (await getProfile()).attributes.find(stat => stat.id === key)?.value
      },
      registerAttribute(name, {label, min = 0, max = 100, initial = min}) {
        owner.checkLive()
        const id = owner.id + ':' + name
        if (!/^[a-zA-Z][\w-]*$/.test(name) || specs.has(id) || !label?.trim() ||
            ![min, max, initial].every(Number.isFinite) || min >= max || initial < min || initial > max) {
          throw Error('属性名称、范围或默认值无效 ' + id)
        }
        specs.set(id, {id, label, min, max, initial})
        owner.onDispose(() => specs.delete(id))
        return {id, adjust: delta => transact(data => {
          owner.checkLive()
          apply(data, actor, {[id]: delta})
          return data.players[actor].values[id]
        })}
      }
    }
  }
  return {bind, record, describe, edit, apply}
}
