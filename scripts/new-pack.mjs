import {mkdir, readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {createDirectory} from './new-shop.mjs'
import {assertPackId, discoverPacks} from './packs.mjs'

export async function scaffoldPack(root, id) {
  assertPackId(id)
  const packs = await discoverPacks(root)
  if (packs.some(pack => pack.id === id)) throw Error('扩展已存在 ' + id)
  const meta = {apiVersion: 1, id, requires: ['economy']}
  const code = await readFile(new URL('../templates/pack/index.js', import.meta.url))
  await mkdir(root, {recursive: true})
  await createDirectory(join(root, id), [
    ['pack.json', JSON.stringify(meta, null, 2) + '\n'],
    ['index.js', code]
  ])
  return meta
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    if (process.argv.length !== 3) throw Error('用法  npm run new:pack -- my-points')
    const root = fileURLToPath(new URL('../packs/', import.meta.url))
    const meta = await scaffoldPack(root, process.argv[2])
    console.log('已创建 packs/' + meta.id + '/，运行 npm run dev 预览。')
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
