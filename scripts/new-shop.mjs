import {mkdir, open, readFile, rmdir, unlink} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {assertShopId, discoverShops} from './catalog.mjs'

const template = new URL('../templates/shop/index.js', import.meta.url)
const lots = Array.from({length: 12}, (_, i) => i + 1)

export async function scaffoldShop(shopsRoot, id, requestedLot) {
  assertShopId(id)
  const shops = await discoverShops(shopsRoot)
  if (shops.some(shop => shop.id === id)) throw new Error('店铺 ' + id + ' 已存在，未覆盖任何文件。')
  const taken = new Map(shops.map(shop => [shop.lot, shop.id]))
  let lot = lots.find(number => !taken.has(number))
  if (requestedLot !== undefined) {
    if (!['number', 'string'].includes(typeof requestedLot) || !/^(?:[1-9]|1[0-2])$/.test(requestedLot))
      throw new Error('铺位号应是 1–12 的整数。')
    lot = Number(requestedLot)
    if (taken.has(lot)) throw new Error(lot + ' 号铺位已由 ' + taken.get(lot) + ' 使用。')
  }
  if (!lot) throw new Error('1–12 号铺位都已使用，请联系街区维护者。')

  const meta = {apiVersion: 1, id, name: id, author: '新店主', lot, indoor: [-3, -4, 3, 1]}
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

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [id, lot, ...extra] = process.argv.slice(2)
  try {
    if (!id || extra.length) throw new Error('用法  npm run new:shop -- my-shop [铺位号]')
    const root = fileURLToPath(new URL('../shops', import.meta.url))
    const shop = await scaffoldShop(root, id, lot)
    console.log('已在 ' + shop.lot + ' 号铺位创建 shops/' + shop.id + '/')
    console.log('请修改 shop.json 中的店名与作者，在 index.js 里装修。')
    console.log('预览命令  npm run dev:shop -- ' + id)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
