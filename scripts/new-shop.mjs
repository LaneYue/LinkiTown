import {mkdir, open, readFile, rmdir, unlink} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {assertShopId, discoverShops} from './catalog.mjs'
import {createLayout} from '../src/city/layout.js'

const template = new URL('../templates/shop/index.js', import.meta.url)

export async function scaffoldShop(shopsRoot, id, requestedLot, {position, facing} = {}) {
  assertShopId(id)
  const shops = await discoverShops(shopsRoot)
  if (shops.some(shop => shop.id === id)) throw new Error('店铺 ' + id + ' 已存在，未覆盖任何文件。')
  const taken = new Map(shops.map(shop => [shop.lot, shop.id]))
  let lot = 1
  if (requestedLot !== undefined) {
    if (!['number', 'string'].includes(typeof requestedLot) || !/^[1-9]\d*$/.test(requestedLot) ||
      !Number.isSafeInteger(Number(requestedLot))) throw new Error('铺位号应为正的安全整数。')
    lot = Number(requestedLot)
    if (taken.has(lot)) throw new Error(lot + ' 号铺位已由 ' + taken.get(lot) + ' 使用。')
  } else {
    const occupied = new Set(shops.filter(s => s.position?.z === 0).map(s => s.position.x))
    while (taken.has(lot) || (position === undefined && occupied.has(lot))) lot++
  }

  const meta = {apiVersion: 1, id, name: id, author: '新店主', lot, indoor: [-3, -4, 3, 1]}
  if (position !== undefined) meta.position = position
  if (facing !== undefined) meta.facing = facing
  createLayout([...shops, meta].map(meta => ({meta})))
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
  const usage = '用法  npm run new:shop -- my-shop [铺位号] [--at X Z] [--facing north|east|south|west]'
  if (!id) throw new Error(usage)
  const lot = args[0]?.startsWith('--') ? undefined : args.shift()
  const options = {}
  while (args.length) {
    const flag = args.shift()
    if (flag === '--at' && !options.position && args.length >= 2) {
      const [x,z] = args.splice(0,2)
      if (![x,z].every(v => /^-?\d+$/.test(v))) throw new Error(usage)
      options.position = {x:Number(x), z:Number(z)}
    } else if (flag === '--facing' && !options.facing && args.length) {
      options.facing = args.shift()
    } else throw new Error(usage)
  }
  return {id, lot, options}
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const {id, lot, options} = parseShopArgs(process.argv.slice(2))
    const root = fileURLToPath(new URL('../shops', import.meta.url))
    const shop = await scaffoldShop(root, id, lot, options)
    const {x,z} = shop.position ?? {x:shop.lot,z:0}
    console.log(`已在 ${shop.lot} 号铺位 (${x}, ${z}) 创建 shops/${shop.id}/，朝向 ${shop.facing ?? 'south'}`)
    console.log('请修改 shop.json 中的店名与作者，在 index.js 里装修。')
    console.log('预览命令  npm run dev:shop -- ' + id)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
