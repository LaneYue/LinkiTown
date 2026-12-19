import {fileURLToPath, pathToFileURL} from 'node:url'
import {discoverShops} from './catalog.mjs'
import {createLayout} from '../src/city/layout.js'
import {
  CORE_MIN_X, LANDMARKS, PLAN_MAX_X, PLAN_MAX_Z, PLAN_MIN_Z, SLOTS, TIERS,
  landmarkAt, slotAt
} from '../src/city/town-plan.js'

const FACING_STEP = {
  south: {dx: 1, dz: 0},
  east: {dx: 0, dz: -1},
  north: {dx: -1, dz: 0},
  west: {dx: 0, dz: 1}
}

const TIER_ORDER = ['hill', 'main', 'river']

function formatElev(y) {
  return y > 0 ? '+' + y.toFixed(1) + 'm' : y.toFixed(1) + 'm'
}

function displayWidth(str) {
  let width = 0
  for (const ch of str) {
    const code = ch.codePointAt(0)
    // Approximate East Asian wide character width for crisp terminal alignment.
    width += (code >= 0x1100 && (
      code <= 0x115f || code === 0x2329 || code === 0x232a ||
      (code >= 0x2e80 && code <= 0xa4cf && code !== 0x303f) ||
      (code >= 0xac00 && code <= 0xd7a3) ||
      (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0xfe10 && code <= 0xfe19) ||
      (code >= 0xfe30 && code <= 0xfe6f) ||
      (code >= 0xff00 && code <= 0xff60) ||
      (code >= 0xffe0 && code <= 0xffe6)
    )) ? 2 : 1
  }
  return width
}

function padRight(str, target) {
  const gap = target - displayWidth(str)
  return gap > 0 ? str + ' '.repeat(gap) : str
}

function truncateDisplay(str, maxWidth) {
  let out = '', width = 0
  for (const ch of str) {
    const w = displayWidth(ch)
    if (width + w > maxWidth) return out + '…'
    out += ch
    width += w
  }
  return out
}

function centerCell(str, width) {
  const s = displayWidth(str) > width ? truncateDisplay(str, width - 1) : str
  const gap = width - displayWidth(s)
  const left = Math.floor(gap / 2)
  return ' '.repeat(left) + s + ' '.repeat(gap - left)
}

export function buildTownMapData(shops) {
  const layout = createLayout(shops.map(meta => ({meta})), {terraced: true})
  const occupiedByCoord = new Map()
  for (const plot of layout.byLot.values()) {
    for (const cell of plot.occupiedCells) {
      occupiedByCoord.set(cell.col + ',' + cell.row, plot)
    }
  }

  const occupiedSlots = []
  const freeSlots = []
  const tiers = {
    hill: {tier: TIERS.hill, total: 0, occupied: 0, free: 0},
    main: {tier: TIERS.main, total: 0, occupied: 0, free: 0},
    river: {tier: TIERS.river, total: 0, occupied: 0, free: 0}
  }

  for (const slot of SLOTS) {
    const key = slot.position.x + ',' + slot.position.z
    const plot = occupiedByCoord.get(key) ?? null
    tiers[slot.tier].total++
    if (plot) {
      tiers[slot.tier].occupied++
      const shopMeta = layout.shops.find(s => s.lot === plot.lot) ?? {id: plot.id, name: plot.id}
      occupiedSlots.push({
        slot,
        plot,
        shop: shopMeta,
        isExtension: plot.col !== slot.position.x || plot.row !== slot.position.z
      })
    } else if (!slot.reserved) {
      tiers[slot.tier].free++
      const step = FACING_STEP[slot.facing]
      const adj = step ? slotAt(slot.position.x + step.dx, slot.position.z + step.dz) : null
      const adjFree = Boolean(
        adj &&
        !adj.reserved &&
        adj.tier === slot.tier &&
        adj.facing === slot.facing &&
        !occupiedByCoord.has(adj.position.x + ',' + adj.position.z)
      )
      freeSlots.push({
        ...slot,
        canSpan2: adjFree,
        spanSecondSlot: adjFree ? adj.id : null
      })
    }
  }

  const maxCol = Math.max(PLAN_MAX_X, layout.activeMaxX)
  const grid = []
  for (let row = PLAN_MIN_Z; row <= PLAN_MAX_Z; row++) {
    const rowCells = []
    for (let col = CORE_MIN_X; col <= maxCol; col++) {
      const plot = occupiedByCoord.get(col + ',' + row) ?? null
      const slot = slotAt(col, row)
      const landmark = landmarkAt(col, row)
      rowCells.push({col, row, plot, slot, landmark})
    }
    grid.push({row, cells: rowCells})
  }

  return {
    layout,
    activeMaxX: layout.activeMaxX,
    occupiedSlots,
    freeSlots,
    tiers,
    grid,
    landmarks: LANDMARKS
  }
}

const LANDMARK_LABELS = {
  'rail-cut': '铁道切谷',
  fumikiri: '★踏切',
  station: '★月见站',
  'rail-bridge': '★铁道桥',
  'far-bank': '远岸树影',
  'slope-main': '▲月见坂',
  'retaining-wall': '紫阳花垣',
  'stair-alley': '▲石阶横丁',
  'slope-plaza': '★坂顶广场',
  overlook: '★展望台',
  'torii-exit': '⛩鸟居口',
  'bridge-stone': '★1号石桥',
  canal: '~~月见川',
  'bridge-wood': '★2号木桥'
}

const ROW_TAG = {
  [-3]: 'T+1 (+4.2m) 限高 12.0m',
  [-2]: 'T+1 (+4.2m) 限高 10.5m',
  [-1]: '过渡带 0m → +4.2m',
  0: 'T0  (0.0m)  主街北排',
  1: 'T0  (0.0m)  主街南排',
  2: '河道带 0m → -2.4m',
  3: 'T-1 (-2.4m) 限高 10.5m'
}

export function formatTownMap(shops) {
  const data = buildTownMapData(shops)
  const {layout, activeMaxX, freeSlots, occupiedSlots, tiers, grid} = data
  const maxCol = Math.max(PLAN_MAX_X, activeMaxX)
  const cols = []
  for (let c = CORE_MIN_X; c <= maxCol; c++) cols.push(c)
  const cellW = 11
  const shopNameByLot = new Map(layout.shops.map(s => [s.lot, s.name]))

  const lines = []
  lines.push('月见坂 · 三层台地实时占位图（27 蓝图槽位）')
  lines.push(
    `当前入驻：${occupiedSlots.length} / ${SLOTS.length} 格  ·  可认领空槽：${freeSlots.length} 处  ·  活跃东界：activeMaxX = ${activeMaxX}`
  )
  const tierSummary = TIER_ORDER.map(id => {
    const t = tiers[id]
    return `${t.tier.code} ${t.tier.name}(${formatElev(t.tier.elevation)}): ${t.occupied}/${t.total}`
  }).join('   ')
  lines.push(tierSummary)
  lines.push('')

  // Column header
  let colHeader = '      '
  for (const c of cols) {
    colHeader += ' ' + centerCell('x=' + c, cellW)
  }
  lines.push(colHeader)

  const hRule = (left, mid, right, splitChar = '╫', splitAt = activeMaxX) => {
    let out = '     ' + left
    for (let i = 0; i < cols.length; i++) {
      out += '─'.repeat(cellW)
      if (i < cols.length - 1) out += cols[i] === splitAt ? splitChar : mid
    }
    return out + right
  }

  lines.push(hRule('┌', '┬', '┐', '╥'))
  for (let rIdx = 0; rIdx < grid.length; rIdx++) {
    const {row, cells} = grid[rIdx]
    let line = padRight(`z=${row}`, 5) + '│'
    for (let i = 0; i < cells.length; i++) {
      const {col, plot, slot, landmark} = cells[i]
      let label = ''
      if (plot) {
        const isExt = plot.col !== col || plot.row !== row
        const shortName = shopNameByLot.get(plot.lot) ?? plot.id
        label = isExt ? `←#${plot.lot} 宽铺` : `#${plot.lot} ${shortName}`
      } else if (slot) {
        label = `[${slot.id}]`
      } else if (landmark) {
        label = LANDMARK_LABELS[landmark.role] ?? landmark.name
      }
      const sep = i < cells.length - 1 ? (col === activeMaxX ? '║' : '│') : '│'
      line += centerCell(label, cellW) + sep
    }
    line += ' ' + (ROW_TAG[row] ?? '')
    lines.push(line)
    if (rIdx < grid.length - 1) lines.push(hRule('├', '┼', '┤', '╫'))
  }
  lines.push(hRule('└', '┴', '┘', '╨'))
  lines.push('     图例：#N 已入驻店铺  |  [slot-id] 可认领空槽  |  ★/▲/⛩ 固定地标  |  ║ 当前活跃东界')
  lines.push('')

  if (!freeSlots.length) {
    lines.push('当前全部 27 个蓝图槽位均已入驻！')
  } else {
    lines.push('可认领空槽一览：')
    const header = [
      padRight('slot ID', 11),
      padRight('片区', 14),
      padRight('高程', 7),
      padRight('朝向', 6),
      padRight('限高', 7),
      padRight('宽铺 [2,1]', 14),
      '开店命令'
    ].join(' │ ')
    lines.push(header)
    lines.push('─'.repeat(displayWidth(header)))
    for (const s of freeSlots) {
      const tier = TIERS[s.tier]
      const spanInfo = s.canSpan2 ? `可 (+${s.spanSecondSlot})` : '仅单格'
      const cmd = `npm run new:shop -- my-shop --slot ${s.id}`
      const rowStr = [
        padRight(s.id, 11),
        padRight(`${tier.code} ${tier.name}`, 14),
        padRight(formatElev(s.elevation), 7),
        padRight(s.facing, 6),
        padRight(s.maxHeight.toFixed(1) + 'm', 7),
        padRight(spanInfo, 14),
        cmd
      ].join(' │ ')
      lines.push(rowStr)
    }
  }

  return lines.join('\n')
}

export async function loadTownMap(shopsRoot = fileURLToPath(new URL('../shops', import.meta.url))) {
  const shops = await discoverShops(shopsRoot)
  const data = buildTownMapData(shops)
  const text = formatTownMap(shops)
  return {shops, data, text}
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const {text} = await loadTownMap()
    console.log(text)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
