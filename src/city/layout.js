// Grid coordinates are in lots. Model, camera and physics coordinates are in metres.
import {
  CORE_MIN_X, DEFAULT_MAX_HEIGHT, TIERS, computeActiveMaxX, landmarkAt, resolvePlanAddress, slotAt
} from './town-plan.js'

export const SIDE = 16
// In a multi-row town reserve a lane on each side and behind every shop.
export const ALLEY_EDGE = 6.8
export const CURB = 3.64
// Public road sections use metres measured from each row's fixed lot centre.
export const EAST_COL = 3
export const EAST_ROAD = 5.8
export const EAST_CURB = (SIDE - EAST_ROAD) / 2
export const EAST_WALK = EAST_CURB - .4 - 1.8
export const HILL_ROAD = 4.8
export const HILL_CURB = (SIDE - HILL_ROAD) / 2

// Street design belongs to this particular tenant at this particular address.
// Never inherit the previous building's placement when a lot changes hands.
const storefronts = new Map([
  ['main-n1', ['komorebi', .35]], ['main-n2', ['tsukimidori', .45]],
  ['main-s0', ['amaniwa', .15]], ['main-s1', ['inariyu', .25]],
  ['main-s2', ['riverside-xiaochao', .30]], ['hill-n1', ['ishishiro', .85]],
  ['hill-n2', ['motoazabu', .55]], ['hill-s2', ['katamen', .40]]
])

// A shared seam can be paved to the lot line. Keep the service lane open
// at either outer end, including when the shop spans two cells.
export function sidewalkBounds(plot, alleys) {
  const edge = alleys ? ALLEY_EDGE : SIDE / 2
  const left = plot?.edges?.left === 'same-side' ? -SIDE / 2 : -edge
  const right = ((plot?.span?.[0] ?? 1) - 1) * SIDE + (plot?.edges?.right === 'same-side' ? SIDE / 2 : edge)
  return {left, right, edge}
}

const home = Object.freeze({lot: 0, id: 'tsukimi', name: '月见便利店'})
const directions = ['south', 'east', 'north', 'west']
const worldSteps = {
  north: {dx: 0, dz: -1},
  east: {dx: 1, dz: 0},
  south: {dx: 0, dz: 1},
  west: {dx: -1, dz: 0}
}
const cornerSteps = {
  ne: {dx: 1, dz: -1},
  nw: {dx: -1, dz: -1},
  se: {dx: 1, dz: 1},
  sw: {dx: -1, dz: 1}
}
const key = (x, z) => x + ',' + z
export const cellAt = n => Math.floor(n / SIDE + .5)

export function parseSpan(span, id = 'shop') {
  if (span === undefined) return [1, 1]
  if (!Array.isArray(span) || span.length !== 2 || (span[0] !== 1 && span[0] !== 2) || span[1] !== 1) {
    throw Error(id + ' · span 仅支持 [1, 1] 或 [2, 1]。')
  }
  return [span[0], span[1]]
}

export function address(meta, {protectLandmarks = false} = {}) {
  const {lot, id} = meta
  const {position, facing, slot: matchedSlot, declaredSlot, landmark} = resolvePlanAddress(meta)
  // Keep sub-centimetre Rapier contacts representable in float32.
  if (!position || typeof position !== 'object' || Array.isArray(position) ||
    Object.keys(position).some(k => k !== 'x' && k !== 'z') ||
    ![position.x, position.z].every(v => Number.isInteger(v) && Math.abs(v) <= 1024))
    throw Error(id + ' · position 须含整数 x、z，范围为 −1024 到 1024 格。')
  const turn = directions.indexOf(facing)
  if (turn < 0) throw Error(id + ' · facing 应为 north、east、south 或 west。')
  const span = parseSpan(meta.span, id)
  const {x: col, z: row} = position
  if (protectLandmarks && landmark) {
    throw Error(id + ' · 坐标 (' + col + ', ' + row + ') 已被固定地标 ' + landmark.name + ' 占用，请改用空槽位（运行 npm run town:map 查看）。')
  }
  const cos = [1, 0, -1, 0][turn], sin = [0, 1, 0, -1][turn]
  const occupiedCells = [{col, row}]
  let secondSlot = null
  if (span[0] === 2) {
    const col2 = col + cos, row2 = row - sin
    if (Math.abs(col2) > 1024 || Math.abs(row2) > 1024)
      throw Error(id + ' · span 扩展地块超出坐标范围 (' + col2 + ', ' + row2 + ')。')
    const secondLandmark = landmarkAt(col2, row2)
    if (secondLandmark && (protectLandmarks || declaredSlot || matchedSlot)) {
      throw Error(id + ' · span 扩展地块 (' + col2 + ', ' + row2 + ') 与固定地标 ' + secondLandmark.name + ' 冲突。')
    }
    if (declaredSlot || matchedSlot) {
      const baseSlot = declaredSlot ?? matchedSlot
      secondSlot = slotAt(col2, row2)
      if (!secondSlot)
        throw Error(id + ' · span 扩展地块 (' + col2 + ', ' + row2 + ') 不在城镇蓝图槽位内。')
      if (secondSlot.reserved && id !== secondSlot.reserved)
        throw Error(id + ' · span 扩展槽位 ' + secondSlot.id + ' 保留给 ' + secondSlot.reserved + '。')
      if (secondSlot.tier !== baseSlot.tier || secondSlot.facing !== baseSlot.facing)
        throw Error(id + ' · span 扩展槽位 ' + secondSlot.id + ' 须与主槽位同层同向。')
    }
    occupiedCells.push({col: col2, row: row2})
  }
  const maxHeight = matchedSlot
    ? (secondSlot ? Math.min(matchedSlot.maxHeight, secondSlot.maxHeight) : matchedSlot.maxHeight)
    : DEFAULT_MAX_HEIGHT
  // Exact quarter turns keep collision boxes axis-aligned at every orientation.
  const elevation = matchedSlot?.elevation ?? 0
  return {
    id, lot, col, row, x: col * SIDE, z: row * SIDE, y: elevation,
    facing, yaw: turn * Math.PI / 2, cos, sin,
    slot: matchedSlot?.id ?? null,
    tier: matchedSlot?.tier ?? 'main',
    elevation,
    frontage: matchedSlot?.frontage ?? 'asphalt',
    maxHeight,
    span,
    ambientGlow: meta.ambientGlow ?? null,
    occupiedCells
  }
}

export function toWorld(plot, x, z) {
  return {x: plot.x + plot.cos * x + plot.sin * z, z: plot.z - plot.sin * x + plot.cos * z}
}
export function toLocal(plot, x, z) {
  x -= plot.x
  z -= plot.z
  return {x: plot.cos * x - plot.sin * z, z: plot.sin * x + plot.cos * z}
}

// Plot coordinates stay fixed for roads and streaming. Shop-local positions
// include the advance exactly once, along the front normal in either row.
export function buildingFrame(plot) {
  if (!plot?.advance) return plot
  return {...plot, ...toWorld(plot, 0, plot.advance)}
}

function localSideOf(plot, dx, dz) {
  if (dx === plot.sin && dz === plot.cos) return 'front'
  if (dx === -plot.sin && dz === -plot.cos) return 'back'
  if (dx === plot.cos && dz === -plot.sin) return 'right'
  if (dx === -plot.cos && dz === plot.sin) return 'left'
  return null
}

export function createLayout(catalog, {terraced = false} = {}) {
  const shops = [home, ...catalog.map(({meta}) => meta).sort((a, b) => a.lot - b.lot)]
  const byLot = new Map(), cells = new Map(), rows = new Map()
  let left = 0, right = 0, top = 0, bottom = 0, alleys = false
  for (const meta of shops) {
    const plot = address(meta, {protectLandmarks: terraced})
    const {lot} = plot
    if (byLot.has(lot)) throw Error(meta.id + ' 与 ' + byLot.get(lot).id + ' 的 lot 重复 ' + lot)
    for (const {col, row} of plot.occupiedCells) {
      const previous = cells.get(key(col, row))
      if (previous) throw Error(meta.id + ' 与 ' + previous.id + ' 的地块坐标重复 (' + col + ', ' + row + ')')
      cells.set(key(col, row), plot)
      if (!rows.has(row)) rows.set(row, [])
      rows.get(row).push(col)
      left = Math.min(left, col)
      right = Math.max(right, col)
      top = Math.min(top, row)
      bottom = Math.max(bottom, row)
      if (row !== 0 || plot.yaw !== 0) alleys = true
    }
    byLot.set(lot, plot)
  }

  const activeMaxX = computeActiveMaxX(byLot.values())
  const spineMinX = CORE_MIN_X, spineMaxX = activeMaxX, spineMinZ = -3, spineMaxZ = 3
  const inSpine = (col, row) => terraced && col >= spineMinX && col <= spineMaxX && row >= spineMinZ && row <= spineMaxZ
  const boundLeft = terraced ? Math.min(left, spineMinX) : left
  const boundRight = terraced ? Math.max(right, spineMaxX) : right
  const boundTop = terraced ? Math.min(top, spineMinZ) : top
  const boundBottom = terraced ? Math.max(bottom, spineMaxZ) : bottom

  // The market faces west. Its 52 m site follows the active street, independent of claimable lots.
  // A legacy address beyond the blueprint keeps its existing access and takes precedence.
  const streetEnd=(activeMaxX+.5)*SIDE
  // A legacy shop can turn across an avenue. Leave that avenue on legacy
  // paving instead of drawing a public road through an occupied building.
  function sharedStreet(north) {
    if (!terraced) return false
    const fronts = new Set()
    for (let col=0; col<=activeMaxX; col++) for (const row of [north,north+1]) {
      const plot=cells.get(key(col,row))
      if (!plot) continue
      if (plot.cos !== (row===north?1:-1) || plot.occupiedCells.some(c=>c.col<0||c.col>activeMaxX)) return false
      fronts.add(plot)
    }
    for (const plot of fronts) {
      plot.sharedStreet=true
      const placement=storefronts.get(plot.slot)
      if (placement && placement[0]===plot.id) plot.advance=placement[1]
    }
    return true
  }
  const mainStreet=sharedStreet(0),hillStreet=sharedStreet(-3)
  const market=terraced && right<=activeMaxX ? {
    id:'district:market',lot:'district:market',name:'スーパーS',tier:'main',empty:true,terrainCell:true,
    col:activeMaxX+1,row:0,x:streetEnd+24,y:0,z:8,cos:0,sin:-1,yaw:-Math.PI/2,
    minX:streetEnd,maxX:streetEnd+52,minZ:-8,maxZ:24,
    approachWidth:mainStreet ? EAST_ROAD : SIDE-2*CURB,
    spawn:{x:streetEnd+11.3,z:13.615,yaw:-Math.PI/2}
  } : null
  const hillside=market ? {
    id:'district:chikyuya',lot:'district:chikyuya',name:'地球屋',tier:'hill',empty:true,terrainCell:true,
    col:market.col,row:-2,x:streetEnd+22,y:TIERS.hill.elevation,z:-24,cos:-1,sin:0,yaw:Math.PI,
    minX:streetEnd,maxX:streetEnd+3*SIDE,minZ:-56,maxZ:market.minZ,
    spawn:{x:streetEnd+22,z:-38.1,yaw:Math.PI,pitch:.241}
  } : null
  const visits=market?[market,hillside]:[]

  function classifyEdge(col, row, dx, dz) {
    const plotA = cells.get(key(col, row)) ?? null
    const nCol = col + dx, nRow = row + dz
    if (nCol < boundLeft || nCol > boundRight || nRow < boundTop || nRow > boundBottom) {
      return {type: 'outer-edge', neighbor: null}
    }
    const plotB = cells.get(key(nCol, nRow)) ?? null
    if (!plotB) return {type: 'vacant', neighbor: null}
    if (!plotA) return {type: 'vacant', neighbor: plotB}
    if (plotB === plotA) return {type: 'internal', neighbor: plotB}
    const sideA = localSideOf(plotA, dx, dz)
    const sideB = localSideOf(plotB, -dx, -dz)
    // Lot 0 (月见便利店) has a dedicated north-south side road along its east edge.
    if ((plotA.lot === 0 && sideA === 'right') || (plotB.lot === 0 && sideB === 'right')) {
      return {type: 'cross-street', neighbor: plotB}
    }
    if (sideA === 'front' && sideB === 'front') return {type: 'facing-street', neighbor: plotB}
    if ((sideA === 'left' || sideA === 'right') && (sideB === 'left' || sideB === 'right') && plotA.facing === plotB.facing) {
      return {type: 'same-side', neighbor: plotB}
    }
    if (sideA === 'back' && sideB === 'back') return {type: 'back-alley', neighbor: plotB}
    if (sideA === 'front' || sideB === 'front') return {type: 'cross-street', neighbor: plotB}
    return {type: 'side-alley', neighbor: plotB}
  }

  function edgeAt(col, row, dir) {
    const step = worldSteps[dir]
    if (!step) return null
    return classifyEdge(col, row, step.dx, step.dz)
  }

  for (const plot of byLot.values()) {
    const {col, row, cos, sin} = plot
    const rightCell = plot.occupiedCells[plot.occupiedCells.length - 1]
    const edges = {}
    const neighbors = {}
    for (const [dir, {dx, dz}] of Object.entries(worldSteps)) {
      const info = classifyEdge(col, row, dx, dz)
      edges[dir] = info.type
      neighbors[dir] = info.neighbor
    }
    const localMap = {
      front: classifyEdge(col, row, sin, cos),
      back: classifyEdge(col, row, -sin, -cos),
      left: classifyEdge(col, row, -cos, sin),
      right: classifyEdge(rightCell.col, rightCell.row, cos, -sin)
    }
    for (const [side, info] of Object.entries(localMap)) {
      edges[side] = info.type
      neighbors[side] = info.neighbor
    }
    const corners = {}
    for (const [name, {dx, dz}] of Object.entries(cornerSteps)) {
      const cCol = col + dx, cRow = row + dz
      const outside = cCol < boundLeft || cCol > boundRight || cRow < boundTop || cRow > boundBottom
      const neighbor = outside ? null : (cells.get(key(cCol, cRow)) ?? null)
      corners[name] = {col: cCol, row: cRow, plot: neighbor, empty: !outside && !neighbor, outside}
    }
    plot.edges = edges
    plot.neighbors = neighbors
    plot.corners = corners
  }

  // Batch empty land into strips. Even a distant address needs only O(shops)
  // surfaces, and only the 3×3 walking neighbourhood gets physics bodies.
  const gaps = []
  function gap(x, z, w, d) {
    if (!w || !d) return
    if (terraced) {
      // Omit strips fully covered by the terraced 3-tier spine (handled by terrain.js & canal.js).
      if (x >= spineMinX && x + w - 1 <= spineMaxX && z >= spineMinZ && z + d - 1 <= spineMaxZ) return
    }
    gaps.push({x: (x + (w - 1) / 2) * SIDE, z: (z + (d - 1) / 2) * SIDE, w, d})
  }
  let next = top
  for (const row of [...rows.keys()].sort((a, b) => a - b)) {
    gap(left, next, right - left + 1, row - next)
    let start = left
    for (const col of rows.get(row).sort((a, b) => a - b)) {
      gap(start, row, col - start, 1)
      start = col + 1
    }
    gap(start, row, right - start + 1, 1)
    next = row + 1
  }
  function at(col, row) {
    if (market && Number.isInteger(col) && Number.isInteger(row) && col>=market.col) {
      const zone=row<0?hillside:market
      if(col*SIDE-SIDE/2<zone.maxX && row*SIDE>=zone.minZ && row*SIDE<zone.maxZ)return zone
    }
    if (!Number.isInteger(col) || !Number.isInteger(row) ||
      col < boundLeft || col > boundRight || row < boundTop || row > boundBottom) return null
    const plot = cells.get(key(col, row))
    if (plot) return plot
    // Preserve the original unclaimed street numbers without shadowing a moved shop.
    const lot = row === 0 && col > 0 && !byLot.has(col) ? col : 'empty:' + key(col, row)
    if (inSpine(col, row)) {
      const slot = slotAt(col, row)
      const landmark = landmarkAt(col, row)
      const tier = slot?.tier ?? landmark?.tier ?? (row <= -2 ? 'hill' : row >= 2 ? 'river' : 'main')
      const elevation = slot?.elevation ?? landmark?.elevation ?? (tier === 'hill' ? TIERS.hill.elevation : tier === 'river' ? TIERS.river.elevation : TIERS.main.elevation)
      const frontage = slot?.frontage ?? (tier === 'hill' ? 'stone' : tier === 'river' ? 'waterfront' : 'asphalt')
      const facing = slot?.facing ?? (row === -3 || row === 0 ? 'south' : 'north')
      const turn = directions.indexOf(facing)
      const cos = [1, 0, -1, 0][turn], sin = [0, 1, 0, -1][turn]
      return {
        id: 'terrain:' + col + ',' + row,
        lot, col, row, x: col * SIDE, z: row * SIDE, y: elevation,
        facing, yaw: turn * Math.PI / 2, cos, sin,
        slot: slot?.id ?? null,
        tier, elevation, frontage,
        landmark: landmark ?? null,
        maxHeight: slot?.maxHeight ?? DEFAULT_MAX_HEIGHT,
        span: [1, 1],
        ambientGlow: null,
        occupiedCells: [{col, row}],
        empty: true,
        terrainCell: true
      }
    }
    return {...address({lot, position: {x: col, z: row}}), empty: true}
  }
  function lookup(lot) {
    for(const site of visits)if(lot===site.lot)return site
    return byLot.get(lot) ?? (Number.isInteger(lot) && lot > 0 && !cells.has(key(lot, 0)) ? at(lot, 0) : null)
  }
  function atWorld(x, z) {
    const plot=at(cellAt(x), cellAt(z))
    return market && plot===market && x>=market.maxX ? null : plot
  }
  return {
    shops, byLot, gaps, market, hillside, visits, mainStreet, hillStreet, alleys: alleys || terraced, at, atWorld, lookup, edgeAt, inSpine,
    terraced: Boolean(terraced),
    minY: terraced ? TIERS.river.waterY : -.8,
    maxY: terraced ? 16.2 : 7.2,
    activeMaxX, coreBounds: {minX: CORE_MIN_X, maxX: activeMaxX},
    minX: boundLeft * SIDE, maxX: boundRight * SIDE, minZ: boundTop * SIDE, maxZ: boundBottom * SIDE
  }
}
