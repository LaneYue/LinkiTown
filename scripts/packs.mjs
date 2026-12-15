import {lstat, readFile, readdir} from 'node:fs/promises'
import {isAbsolute, join} from 'node:path'
import {startupOrder} from '../src/core/runtime.js'
import {assertShopId, inspectContent} from './catalog.mjs'

export function assertPackId(id) {
  assertShopId(id)
  if (id === 'economy') throw Error('economy 是内置模块')
}

function parsePack(text, id) {
  const meta = JSON.parse(text.replace(/^\uFEFF/, ''))
  if (meta?.apiVersion !== 1 || meta.id !== id) throw Error('请确认 apiVersion 为 1 且 id 与目录名相同')
  const requires = meta.requires ?? []
  if (!Array.isArray(requires) || requires.some(key => typeof key !== 'string') ||
      new Set(requires).size !== requires.length) throw Error('requires 应为不重复的模块 ID 数组')
  return {id, requires}
}

export async function discoverPacks(root) {
  if (!isAbsolute(root)) throw Error('请使用 packs 目录的绝对路径')
  let info
  try {
    info = await lstat(root)
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
  if (!info.isDirectory() || info.isSymbolicLink()) throw Error('packs 必须是实际目录')
  const packs = []
  for (const id of (await readdir(root)).sort()) {
    if (id.startsWith('.')) continue
    const folder = join(root, id)
    const entry = await lstat(folder)
    if (entry.isSymbolicLink()) throw Error('扩展目录不能是符号链接 ' + id)
    if (!entry.isDirectory()) continue
    try {
      assertPackId(id)
      await inspectContent(folder, 'pack.json')
      packs.push(parsePack(await readFile(join(folder, 'pack.json'), 'utf8'), id))
    } catch (error) {
      throw Error('packs/' + id + ' — ' + error.message, {cause: error})
    }
  }
  startupOrder([{id: 'economy'}, {id: 'town:ui'}, ...packs])
  return packs
}
