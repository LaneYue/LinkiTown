import {lstat, readFile, readdir, realpath} from 'node:fs/promises'
import {extname, isAbsolute, join, relative, sep} from 'node:path'
import {createLayout, parseSpan, SIDE} from '../src/city/layout.js'
import {validatePlanSlot} from '../src/city/town-plan.js'

const fields = ['apiVersion', 'id', 'name', 'author', 'lot', 'indoor']
const optionalFields = new Set(['position', 'facing', 'slot', 'span', 'ambientGlow'])
const hexColor = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/
const extensions = new Set(['.js', '.mjs', '.json', '.png', '.webp', '.jpg', '.jpeg', '.glb'])
const limit = 4 * 1024 * 1024

export function assertShopId(id) {
  if (typeof id !== 'string' || !/^[a-z][a-z0-9-]{0,31}$/.test(id))
    throw new Error('店铺 id 须以小写英文字母开头，只能用小写英文字母、数字和短横线，最多 32 个字符。')
  if (/^(?:tsukimi|town|core|con|prn|aux|nul|com[0-9]|lpt[0-9])$/.test(id))
    throw new Error('「' + id + '」是保留名称，请更换店铺 id。')
}

function parseManifest(text, id) {
  let item
  try {
    item = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('shop.json 不是有效的 JSON，请检查引号、逗号和括号。')
  }
  if (!item || typeof item !== 'object' || Array.isArray(item))
    throw new Error('shop.json 顶层应为一个对象。')
  const extra = Object.keys(item).filter(key => !fields.includes(key) && !optionalFields.has(key))
  const missing = fields.filter(key => !Object.hasOwn(item, key))
  if (extra.length) throw new Error('shop.json 存在未知字段 ' + extra.join('、'))
  if (missing.length) throw new Error('shop.json 缺少字段 ' + missing.join('、'))
  if (item.apiVersion !== 1) throw new Error('apiVersion 应为数字 1。')
  if (item.id !== id) throw new Error('shop.json 的 id 必须与店铺目录名一致。')
  for (const key of ['name', 'author']) {
    const value = item[key]
    if (typeof value !== 'string' || !value.trim() || [...value].length > 32 ||
        /[<>\p{Cc}\p{Cf}\p{Cs}\u2028\u2029]/u.test(value))
      throw new Error(key + ' 须为 1–32 个字符的单行纯文本，不能含尖括号或控制字符。')
  }
  if (!Number.isSafeInteger(item.lot) || item.lot < 1)
    throw new Error('lot 应为正的安全整数，0 号地块留给月见便利店。')
  if (item.slot !== undefined) validatePlanSlot(item)
  const [spanX] = parseSpan(item.span, id)
  if (item.ambientGlow !== undefined && (typeof item.ambientGlow !== 'string' || !hexColor.test(item.ambientGlow)))
    throw new Error('ambientGlow 须为有效的 CSS 十六进制色值（如 #ffb566）。')
  const area = item.indoor
  if (!Array.isArray(area) || area.length !== 4 || !area.every(Number.isFinite))
    throw new Error('indoor 应按 [minX, minZ, maxX, maxZ] 填写四个有限数字。')
  const [x1, z1, x2, z2] = area
  const maxIndoorX = 6 + (spanX - 1) * SIDE
  if (x1 < -6 || x2 > maxIndoorX || z1 < -6 || z2 > 2.5 || x1 >= x2 || z1 >= z2)
    throw new Error('indoor 须满足 -6 ≤ minX < maxX ≤ ' + maxIndoorX + ' 且 -6 ≤ minZ < maxZ ≤ 2.5。')
  return item
}

// Validate the whole submission, including unused and hidden assets. Never run contributor code here.
export async function inspectContent(root, manifest) {
  const required = new Set(['index.js', manifest])
  let bytes = 0
  async function visit(directory) {
    for (const name of await readdir(directory)) {
      const path = join(directory, name)
      const entry = await lstat(path)
      const label = relative(root, path)
      if (entry.isSymbolicLink()) throw new Error('不允许符号链接或目录联接 ' + label)
      const resolved = relative(root, await realpath(path))
      if (isAbsolute(resolved) || resolved === '..' || resolved.startsWith('..' + sep))
        throw new Error('文件超出内容目录 ' + label)
      if (entry.isDirectory()) {
        await visit(path)
        continue
      }
      if (!entry.isFile() || !extensions.has(extname(name).toLowerCase()))
        throw new Error('不支持的文件类型 ' + label)
      bytes += entry.size
      if (bytes > limit) throw new Error('单个内容目录全部文件合计不能超过 4 MiB。')
      if (directory === root) required.delete(name)
    }
  }
  await visit(root)
  if (required.size) throw new Error('根目录缺少 ' + [...required].join('、'))
}

async function optionalJson(folder, file, fallback) {
  try {
    const text = await readFile(join(folder, file), 'utf8')
    return JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch (error) {
    if (error.code === 'ENOENT') return fallback
    throw error
  }
}

export async function readBusiness(folder) {
  const spec = await optionalJson(folder, 'business.json', null)
  if (!spec) return null
  const {price, resale, ownerBps} = spec
  if (![price, resale, ownerBps].every(Number.isSafeInteger) ||
      price < 1 || resale < 0 || resale > price || ownerBps < 0 || ownerBps > 10000) {
    throw Error(folder + '/business.json 请检查购买价、回售价和万分比抽成')
  }
  return {price, resale, ownerBps}
}

export async function readOffers(folder) {
  const offers = await optionalJson(folder, 'offers.json', [])
  if (!Array.isArray(offers)) throw Error(folder + '/offers.json 须为商品数组')
  const ids = new Set()
  for (const offer of offers) {
    if (!offer || typeof offer.id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(offer.id) ||
        ids.has(offer.id) || typeof offer.name !== 'string' || !offer.name.trim() ||
        !Number.isSafeInteger(offer.price) || offer.price < 1 ||
        (offer.stock !== undefined && (!Number.isSafeInteger(offer.stock) || offer.stock < 0))) {
      throw Error(folder + '/offers.json 请检查商品编号、名称、整数价格和库存')
    }
    if (offer.retired !== undefined && typeof offer.retired !== 'boolean') {
      throw Error(folder + '/offers.json 停售标记须为布尔值')
    }
    if (offer.delivery !== undefined && !['bag', 'on-site'].includes(offer.delivery)) {
      throw Error(folder + '/offers.json 交付方式须为 bag 或 on-site')
    }
    if (offer.itemId !== undefined && !/^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/.test(offer.itemId)) {
      throw Error(folder + '/offers.json 扩展物品需要完整的 itemId')
    }
    if ((offer.cost !== undefined && (!Number.isSafeInteger(offer.cost) || offer.cost < 1 || offer.cost > offer.price)) ||
        (offer.openingStock !== undefined && (!Number.isSafeInteger(offer.openingStock) || offer.openingStock < 0))) {
      throw Error(folder + '/offers.json 请检查进价和接手时的库存')
    }
    const {stackSize, properties, effects} = offer
    if (stackSize !== undefined && (!Number.isSafeInteger(stackSize) || stackSize < 1 || (properties && stackSize !== 1))) {
      throw Error(folder + '/offers.json 堆叠上限无效')
    }
    for (const value of [properties, effects]) {
      if (value !== undefined && (!value || typeof value !== 'object' || Array.isArray(value))) {
        throw Error(folder + '/offers.json 物品属性与效果须为对象')
      }
    }
    if (effects && !Object.values(effects).every(Number.isFinite)) throw Error(folder + '/offers.json 效果须为数值')
    ids.add(offer.id)
  }
  return offers
}

export async function discoverShops(shopsRoot) {
  if (typeof shopsRoot !== 'string' || !isAbsolute(shopsRoot))
    throw new Error('请使用 shops 目录的绝对路径。')
  const info = await lstat(shopsRoot)
  if (info.isSymbolicLink() || !info.isDirectory())
    throw new Error('shops 必须是实际目录，不能是符号链接。')
  const root = await realpath(shopsRoot)
  const byLot = new Map()
  for (const id of (await readdir(root)).sort()) {
    if (id.startsWith('.')) continue
    const path = join(root, id)
    try {
      const entry = await lstat(path)
      if (entry.isSymbolicLink()) throw new Error('店铺目录不能是符号链接。')
      if (!entry.isDirectory()) continue
      assertShopId(id)
      await inspectContent(path, 'shop.json')
      const shop = parseManifest(await readFile(join(path, 'shop.json'), 'utf8'), id)
      const previous = byLot.get(shop.lot)
      if (previous) throw new Error(shop.lot + ' 号地块已被 ' + previous.id + ' 使用，请更换 lot。')
      byLot.set(shop.lot, shop)
    } catch (error) {
      throw new Error('shops/' + id + ' — ' + error.message, {cause: error})
    }
  }
  const shops = [...byLot.values()].sort((a, b) => a.lot - b.lot)
  createLayout(shops.map(meta => ({meta})), {terraced: true})
  return shops
}
