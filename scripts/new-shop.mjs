import {mkdir, open, readFile, rmdir, unlink} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {assertShopId, discoverShops} from './catalog.mjs'
import {address, createLayout, parseSpan} from '../src/city/layout.js'
import {TIERS, slotById} from '../src/city/town-plan.js'

const template = new URL('../templates/shop/index.js', import.meta.url)
const hexColor = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/

function formatElev(y) {
  return y > 0 ? '+' + y.toFixed(1) + 'm' : y.toFixed(1) + 'm'
}

export async function scaffoldShop(
  shopsRoot,
  id,
  requestedLot,
  {position, facing, slot, span, ambientGlow} = {}
) {
  assertShopId(id)
  if (slot !== undefined && (position !== undefined || facing !== undefined)) {
    throw new Error('--slot 已自动确定坐标与朝向，请勿与 --at 或 --facing 同时使用。')
  }
  const shops = await discoverShops(shopsRoot)
  if (shops.some(shop => shop.id === id)) throw new Error('店铺 ' + id + ' 已存在，未覆盖任何文件。')

  if (slot !== undefined) {
    const planSlot = slotById(slot)
    if (!planSlot) throw new Error('未知的蓝图槽位 ' + slot + '，请先运行 npm run town:map 查看可用槽位。')
    if (planSlot.reserved) throw new Error('槽位 ' + planSlot.id + ' 保留给 ' + planSlot.reserved + '，无法认领。')
  }

  let parsedSpan
  if (span !== undefined) parsedSpan = parseSpan(span, id)

  if (ambientGlow !== undefined && (typeof ambientGlow !== 'string' || !hexColor.test(ambientGlow))) {
    throw new Error('ambientGlow 须为有效的 CSS 十六进制色值（如 #ffb566）。')
  }

  const taken = new Map(shops.map(shop => [shop.lot, shop.id]))
  let lot = 1
  if (requestedLot !== undefined) {
    if (!['number', 'string'].includes(typeof requestedLot) || !/^[1-9]\d*$/.test(requestedLot) ||
      !Number.isSafeInteger(Number(requestedLot))) throw new Error('铺位号应为正的安全整数。')
    lot = Number(requestedLot)
    if (taken.has(lot)) throw new Error(lot + ' 号铺位已由 ' + taken.get(lot) + ' 使用。')
  } else {
    const occupied = new Set(shops.filter(s => s.position?.z === 0).map(s => s.position.x))
    while (taken.has(lot) || (position === undefined && slot === undefined && occupied.has(lot))) lot++
  }

  const indoor = parsedSpan?.[0] === 2 ? [-3, -4, 19, 1] : [-3, -4, 3, 1]
  const meta = {apiVersion: 1, id, name: id, author: '新店主', lot, indoor}
  if (slot !== undefined) {
    meta.slot = slot
  } else {
    if (position !== undefined) meta.position = position
    if (facing !== undefined) meta.facing = facing
  }
  if (parsedSpan !== undefined) meta.span = parsedSpan
  if (ambientGlow !== undefined) meta.ambientGlow = ambientGlow

  createLayout([...shops, meta].map(m => ({meta: m})), {terraced: true})
  const files = [
    ['index.js', await readFile(template)],
    ['shop.json', JSON.stringify(meta, null, 2) + '\n']
  ]
  await createDirectory(join(shopsRoot, id), files)
  return meta
}

export async function createDirectory(directory, files) {
  await mkdir(directory)
  const created = []
  try {
    for (const [name, content] of files) {
      const path = join(directory, name)
      const file = await open(path, 'wx')
      created.push(path)
      try { await file.writeFile(content) } finally { await file.close() }
    }
  } catch (error) {
    // Only remove files opened exclusively by this invocation.
    await Promise.allSettled(created.map(path => unlink(path)))
    await rmdir(directory).catch(() => {})
    throw error
  }
}

export function parseShopArgs([id, ...args]) {
  const usage = '用法  npm run new:shop -- my-shop [铺位号] [--slot <slotId>] [--span 2 1] [--ambient-glow #hex] [--at X Z] [--facing north|east|south|west]'
  if (!id) throw new Error(usage)
  const lot = args[0]?.startsWith('--') ? undefined : args.shift()
  const options = {}
  while (args.length) {
    const flag = args.shift()
    if (flag === '--at' && !options.position && args.length >= 2) {
      const [x, z] = args.splice(0, 2)
      if (![x, z].every(v => /^-?\d+$/.test(v))) throw new Error(usage)
      options.position = {x: Number(x), z: Number(z)}
    } else if (flag === '--facing' && !options.facing && args.length) {
      options.facing = args.shift()
    } else if (flag === '--slot' && !options.slot && args.length) {
      const value = args.shift()
      if (!value || value.startsWith('--')) throw new Error(usage)
      options.slot = value
    } else if (flag === '--span' && !options.span && args.length) {
      const first = args.shift()
      if (/^\d+,\d+$/.test(first)) {
        const [w, d] = first.split(',').map(Number)
        options.span = [w, d]
      } else if (/^\d+$/.test(first) && args.length && /^\d+$/.test(args[0])) {
        options.span = [Number(first), Number(args.shift())]
      } else {
        throw new Error(usage)
      }
    } else if ((flag === '--ambient-glow' || flag === '--glow') && !options.ambientGlow && args.length) {
      const value = args.shift()
      if (!value || value.startsWith('--')) throw new Error(usage)
      options.ambientGlow = value
    } else {
      throw new Error(usage)
    }
  }
  if (options.slot !== undefined && (options.position !== undefined || options.facing !== undefined)) {
    throw new Error('--slot 已自动确定坐标与朝向，请勿与 --at 或 --facing 同时使用。')
  }
  return {id, lot, options}
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const {id, lot, options} = parseShopArgs(process.argv.slice(2))
    const root = fileURLToPath(new URL('../shops', import.meta.url))
    const shop = await scaffoldShop(root, id, lot, options)
    const info = address(shop)
    const tier = TIERS[info.tier] ?? TIERS.main
    const slotText = info.slot ? `槽位 ${info.slot}` : `(${info.col}, ${info.row})`
    const spanText = info.span[0] === 2 ? ' · 宽铺 [2, 1]' : ''
    console.log(
      `已在 #${shop.lot}（${slotText} · ${tier.code} ${tier.name} ${formatElev(info.elevation)}）创建 shops/${shop.id}/，` +
      `朝向 ${info.facing}，限高 ${info.maxHeight}m${spanText}`
    )
    console.log('请修改 shop.json 中的店名与作者，在 index.js 里装修。')
    console.log('预览命令  npm run dev:shop -- ' + id)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
