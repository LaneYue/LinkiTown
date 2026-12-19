// Canonical Shibuya x Kamakura 3-Tier 27-Slot Masterplan for LinkiTown (月见坂).
// Grid coordinates use 16m lots with Lot 0 (月见便利店) at (0, 0), +X east, +Z south.

export const DEFAULT_MAX_HEIGHT = 7
export const CORE_MIN_X = -1
export const CORE_MAX_X = 3
export const PLAN_MIN_Z = -3
export const PLAN_MAX_Z = 3
export const PLAN_MAX_X = 5

const key = (x, z) => x + ',' + z
const freeze = obj => Object.freeze(obj)

export const TIERS = freeze({
  hill: freeze({
    id: 'hill',
    code: 'T+1',
    elevation: 4.2,
    frontage: 'stone',
    name: '月见丘'
  }),
  main: freeze({
    id: 'main',
    code: 'T0',
    elevation: 0.0,
    frontage: 'asphalt',
    name: '月见本通'
  }),
  river: freeze({
    id: 'river',
    code: 'T-1',
    elevation: -2.4,
    waterY: -3.4,
    frontage: 'waterfront',
    name: '月见川'
  })
})

function makeSlot(id, x, z, facing, tierId, maxHeight, extra = {}) {
  const tier = TIERS[tierId]
  return freeze({
    id,
    position: freeze({x, z}),
    facing,
    tier: tier.id,
    elevation: tier.elevation,
    frontage: tier.frontage,
    maxHeight,
    zone: tier.name,
    sightline: null,
    reserved: null,
    ...extra
  })
}

export const SLOTS = freeze([
  // T+1 月见丘 North Row (z = -3, x = 0..5, facing south, maxHeight 12.0m)
  ...Array.from({length: 6}, (_, x) => makeSlot('hill-n' + x, x, -3, 'south', 'hill', 12.0)),

  // T+1 月见丘 South Row (z = -2, x = 2, 4, 5, facing north, maxHeight 10.5m)
  makeSlot('hill-s2', 2, -2, 'north', 'hill', 10.5),
  makeSlot('hill-s4', 4, -2, 'north', 'hill', 10.5),
  makeSlot('hill-s5', 5, -2, 'north', 'hill', 10.5),

  // T0 月见本通 North Row (z = 0, x = 0..5, facing south)
  makeSlot('main-n0', 0, 0, 'south', 'main', 7.0, {reserved: 'tsukimi', sightline: '月见便利店原点'}),
  makeSlot('main-n1', 1, 0, 'south', 'main', 7.0, {sightline: '月见展望台视廊保护'}),
  makeSlot('main-n2', 2, 0, 'south', 'main', 10.5),
  makeSlot('main-n3', 3, 0, 'south', 'main', 10.5),
  makeSlot('main-n4', 4, 0, 'south', 'main', 10.5),
  makeSlot('main-n5', 5, 0, 'south', 'main', 10.5),

  // T0 月见本通 South Row (z = 1, x = 0..5, facing north)
  makeSlot('main-s0', 0, 1, 'north', 'main', 10.5),
  makeSlot('main-s1', 1, 1, 'north', 'main', 7.0, {sightline: '月见展望台视廊保护'}),
  makeSlot('main-s2', 2, 1, 'north', 'main', 10.5),
  makeSlot('main-s3', 3, 1, 'north', 'main', 10.5),
  makeSlot('main-s4', 4, 1, 'north', 'main', 10.5),
  makeSlot('main-s5', 5, 1, 'north', 'main', 10.5),

  // T-1 月见川 South Waterfront (z = 3, x = 0..5, facing north, maxHeight 10.5m)
  ...Array.from({length: 6}, (_, x) => makeSlot('river-' + x, x, 3, 'north', 'river', 10.5))
])

function makeLandmark(role, x, z, tierId, name, extra = {}) {
  const tier = TIERS[tierId]
  return freeze({
    role,
    position: freeze({x, z}),
    tier: tier.id,
    elevation: tier.elevation,
    zone: tier.name,
    name,
    ...extra
  })
}

export const LANDMARKS = freeze([
  // West railway corridor (x = -1, z = -3..3)
  makeLandmark('rail-cut', -1, -3, 'hill', '铁道入山'),
  makeLandmark('rail-cut', -1, -2, 'hill', '铁道护坡'),
  makeLandmark('rail-cut', -1, -1, 'main', '铁道切谷'),
  makeLandmark('fumikiri', -1, 0, 'main', '江之电复古踏切'),
  makeLandmark('station', -1, 1, 'main', '月见坂站', {signpost: 1}),
  makeLandmark('rail-bridge', -1, 2, 'river', '跨河铁道桥'),
  makeLandmark('far-bank', -1, 3, 'river', '远岸树影'),

  // North transition band (z = -1, x = 0..5, T0 -> T+1)
  makeLandmark('slope-main', 0, -1, 'main', '月见坂主坡道', {targetElevation: TIERS.hill.elevation}),
  makeLandmark('retaining-wall', 1, -1, 'main', '紫阳花挡土石垣', {targetElevation: TIERS.hill.elevation}),
  makeLandmark('retaining-wall', 2, -1, 'main', '紫阳花挡土石垣', {targetElevation: TIERS.hill.elevation}),
  makeLandmark('stair-alley', 3, -1, 'main', '石阶横丁', {targetElevation: TIERS.hill.elevation}),
  makeLandmark('retaining-wall', 4, -1, 'main', '紫阳花挡土石垣', {targetElevation: TIERS.hill.elevation}),
  makeLandmark('retaining-wall', 5, -1, 'main', '紫阳花挡土石垣', {targetElevation: TIERS.hill.elevation}),

  // Upper landmarks (z = -2, x = 0, 1, 3)
  makeLandmark('slope-plaza', 0, -2, 'hill', '坂顶广场'),
  makeLandmark('overlook', 1, -2, 'hill', '月见展望台', {signpost: 2}),
  makeLandmark('torii-exit', 3, -2, 'hill', '小稻荷鸟居出口'),

  // South canal transition band (z = 2, x = 0..5, T0 -> T-1)
  makeLandmark('bridge-stone', 0, 2, 'river', '亲水石阶与1号石拱桥', {signpost: 3}),
  makeLandmark('canal', 1, 2, 'river', '月见川'),
  makeLandmark('canal', 2, 2, 'river', '月见川'),
  makeLandmark('bridge-wood', 3, 2, 'river', '2号暖灯木桥与东下坡'),
  makeLandmark('canal', 4, 2, 'river', '月见川东延'),
  makeLandmark('canal', 5, 2, 'river', '月见川东延')
])

const slotsById = new Map(SLOTS.map(slot => [slot.id, slot]))
const slotsByCoord = new Map(SLOTS.map(slot => [key(slot.position.x, slot.position.z), slot]))
const landmarksByCoord = new Map(LANDMARKS.map(item => [key(item.position.x, item.position.z), item]))

export const CELL_ROLES = new Map([
  ...SLOTS.map(slot => [key(slot.position.x, slot.position.z), freeze({kind: 'slot', role: 'slot', id: slot.id, slot})]),
  ...LANDMARKS.map(item => [key(item.position.x, item.position.z), freeze({kind: 'landmark', role: item.role, landmark: item})])
])

export function slotById(id) {
  return typeof id === 'string' ? (slotsById.get(id) ?? null) : null
}

export function slotAt(x, z) {
  return Number.isInteger(x) && Number.isInteger(z) ? (slotsByCoord.get(key(x, z)) ?? null) : null
}

export function landmarkAt(x, z) {
  return Number.isInteger(x) && Number.isInteger(z) ? (landmarksByCoord.get(key(x, z)) ?? null) : null
}

export function cellRoleAt(x, z) {
  return Number.isInteger(x) && Number.isInteger(z) ? (CELL_ROLES.get(key(x, z)) ?? null) : null
}

export function validatePlanSlot(meta) {
  const id = meta?.id ?? 'shop'
  if (meta?.slot === undefined) return null
  if (typeof meta.slot !== 'string' || !meta.slot.trim()) {
    throw Error(id + ' · slot 须为有效的蓝图槽位名称。')
  }
  const slot = slotById(meta.slot)
  if (!slot) {
    throw Error(id + ' · 未知的蓝图槽位 ' + meta.slot + '。')
  }
  if (slot.reserved && meta.id !== slot.reserved) {
    throw Error(id + ' · 槽位 ' + slot.id + ' 保留给 ' + slot.reserved + '。')
  }
  if (meta.position !== undefined) {
    if (!meta.position || typeof meta.position !== 'object' || Array.isArray(meta.position) ||
        meta.position.x !== slot.position.x || meta.position.z !== slot.position.z) {
      throw Error(id + ' · slot ' + slot.id + ' 的坐标 (' + slot.position.x + ', ' + slot.position.z + ') 与 position 不一致。')
    }
  }
  if (meta.facing !== undefined && meta.facing !== slot.facing) {
    throw Error(id + ' · slot ' + slot.id + ' 的朝向 ' + slot.facing + ' 与 facing ' + meta.facing + ' 冲突。')
  }
  return slot
}

export function resolvePlanAddress(meta) {
  const declaredSlot = validatePlanSlot(meta)
  const position = declaredSlot
    ? {x: declaredSlot.position.x, z: declaredSlot.position.z}
    : (meta.position === undefined ? {x: meta.lot, z: 0} : meta.position)
  const facing = declaredSlot
    ? declaredSlot.facing
    : (meta.facing === undefined ? 'south' : meta.facing)
  const matchedSlot = declaredSlot ?? (
    position && typeof position === 'object' && !Array.isArray(position)
      ? slotAt(position.x, position.z)
      : null
  )
  const landmark = position && typeof position === 'object' && !Array.isArray(position)
    ? landmarkAt(position.x, position.z)
    : null
  return {position, facing, slot: matchedSlot, declaredSlot, landmark}
}

const facingStep = {
  south: {dx: 1, dz: 0},
  east: {dx: 0, dz: -1},
  north: {dx: -1, dz: 0},
  west: {dx: 0, dz: 1}
}

export function resolveMaxHeight(meta) {
  const slot = typeof meta?.slot === 'string' ? slotById(meta.slot) : null
  let limit = slot ? slot.maxHeight : null
  if (slot && Array.isArray(meta?.span) && meta.span[0] === 2) {
    const step = facingStep[slot.facing]
    const second = step ? slotAt(slot.position.x + step.dx, slot.position.z + step.dz) : null
    if (second) limit = Math.min(limit, second.maxHeight)
  }
  const explicit = Number.isFinite(meta?.maxHeight) && meta.maxHeight > 0 ? meta.maxHeight : null
  if (limit !== null && explicit !== null) return Math.min(limit, explicit)
  if (limit !== null) return limit
  if (explicit !== null) return explicit
  return DEFAULT_MAX_HEIGHT
}

export function computeActiveMaxX(plots) {
  let maxX = CORE_MAX_X
  if (!plots) return maxX
  const consider = (col, row) => {
    if (!Number.isInteger(col) || !Number.isInteger(row)) return
    if (row < PLAN_MIN_Z || row > PLAN_MAX_Z || col < CORE_MIN_X || col > PLAN_MAX_X) return
    maxX = Math.max(maxX, col)
  }
  for (const plot of plots) {
    if (!plot) continue
    if (Array.isArray(plot.occupiedCells) && plot.occupiedCells.length) {
      for (const cell of plot.occupiedCells) consider(cell.col, cell.row)
    } else {
      consider(plot.col, plot.row)
    }
  }
  return maxX
}
