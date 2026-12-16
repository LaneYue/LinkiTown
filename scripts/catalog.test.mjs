import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdir, mkdtemp, realpath, rm, symlink, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename, dirname, join} from 'node:path'
import {assertShopId, discoverShops, readOffers} from './catalog.mjs'

async function fixture(t) {
  const temp = await realpath(tmpdir())
  const dir = await mkdtemp(join(temp, 'rain-mart-catalog-'))
  t.after(async () => {
    assert.equal(dirname(dir), temp)
    assert.ok(basename(dir).startsWith('rain-mart-catalog-'))
    await rm(dir, {recursive: true, force: true})
  })
  const root = join(dir, 'shops')
  await mkdir(root)
  async function add(id = 'cafe', lot = 1) {
    const path = join(root, id)
    await mkdir(path)
    const meta = {apiVersion: 1, id, name: '雨夜喫茶', author: '月见坂', lot, indoor: [-6, -6, 6, 2.5]}
    await writeFile(join(path, 'shop.json'), JSON.stringify(meta))
    await writeFile(join(path, 'index.js'), "throw Error('发现店铺时不应执行模块')")
    return {path, meta}
  }
  return {root, dir, add}
}

test('按铺位排序，只读清单，忽略根目录隐藏项与普通文件', async t => {
  const {root, add} = await fixture(t)
  assert.deepEqual(await discoverShops(root), [])
  await mkdir(join(root, '.private'))
  await writeFile(join(root, 'README.md'), '说明')
  const a = await add('a-cafe', 12)
  const b = await add('b2', 1)
  await mkdir(join(a.path, 'assets'))
  await writeFile(join(a.path, 'assets', 'sign.webp'), 'test')
  assert.deepEqual(await discoverShops(root), [b.meta, a.meta])
})

test('旧店可无价目表，重复编号、非整数价格和负库存无法构建', async t => {
  const {add} = await fixture(t)
  const {path} = await add()
  assert.deepEqual(await readOffers(path), [])
  const good = {id: 'cake', name: '蛋糕', price: 320, stock: 1}
  for (const items of [[good, good], [{...good, price: .5}], [{...good, stock: -1}], [{...good, delivery:'unknown'}]]) {
    await writeFile(join(path, 'offers.json'), JSON.stringify(items))
    await assert.rejects(readOffers(path), /offers.json/)
  }
})

test('拒绝非绝对路径、危险目录名和保留名称', async () => {
  await assert.rejects(discoverShops('shops'), /绝对路径/)
  for (const id of ['../foo', 'a/b', 'foo\\bar', 'A', '2cafe', 'a'.repeat(33), 'tsukimi', 'core', 'town',
    'nul', 'con', 'aux', 'prn', 'com1', 'lpt9', 'conin$', 'clock$']) {
    assert.throws(() => assertShopId(id), /id/, id)
  }
  assert.doesNotThrow(() => assertShopId('a'.repeat(32)))
})

test('冲突信息指出两家店和重复的地块编号', async t => {
  const {root, add} = await fixture(t)
  await add('cafe', 5)
  await add('florist', 5)
  await assert.rejects(discoverShops(root), /florist.*5.*cafe/)
})

test('清单格式、字段、纯文本与室内范围必须符合协议', async t => {
  const {root, add} = await fixture(t)
  const {path, meta} = await add()
  const manifest = join(path, 'shop.json')
  const invalid = [
    [{author: undefined}, /缺少字段 author/], [{extra: true}, /未知字段 extra/],
    [{apiVersion: '1'}, /apiVersion/], [{id: 'other'}, /id/],
    [{name: '<img>'}, /name/], [{name: '  '}, /name/], [{author: 'a\nb'}, /author/],
    [{author: '人'.repeat(33)}, /author/], [{author: null}, /author/],
    [{lot: 0}, /lot/], [{lot: -1}, /lot/], [{lot: 1.5}, /lot/],
    [{lot: Number.MAX_SAFE_INTEGER + 1}, /lot/],
    [{position: [0,1]}, /position/], [{position: null}, /position/],
    [{position: {x:1}}, /position/], [{position:{x:1.1,z:0}}, /position/],
    [{position: {x:-1,z:1,y:0}}, /position/], [{position:{x:1,z:-1025}}, /position/],
    [{facing:'side'}, /facing/], [{facing: null}, /facing/],
    [{indoor: [0, 1, 2]}, /indoor/], [{indoor: [1, 1, 1, 2]}, /indoor/],
    [{indoor: [-6, -6, 5, 2.6]}, /indoor/], [{indoor: [-7, -5, 4, 1]}, /indoor/],
    [{indoor: [0, 1, '2', 2]}, /indoor/],
  ]
  for (const [override, error] of invalid) {
    await writeFile(manifest, JSON.stringify({...meta, ...override}))
    await assert.rejects(discoverShops(root), error)
  }
  await writeFile(manifest, JSON.stringify(meta).replace('2.5', '1e999'))
  await assert.rejects(discoverShops(root), /indoor/)
  await writeFile(manifest, '{')
  await assert.rejects(discoverShops(root), /有效的 JSON/)
})

test('根目录必须同时包含两个必需文件，嵌套入口无效', async t => {
  const {root} = await fixture(t)
  await mkdir(join(root, 'cafe', 'nested'), {recursive: true})
  await writeFile(join(root, 'cafe', 'nested', 'index.js'), '')
  await assert.rejects(discoverShops(root), /index.js.*shop.json/)
})

test('即使未引用也要检查隐藏目录下的文件类型', async t => {
  const {root, add} = await fixture(t)
  const {path} = await add()
  const assets = join(path, '.assets')
  await mkdir(assets)
  await writeFile(join(assets, 'note.txt'), '')
  await assert.rejects(discoverShops(root), /不支持.*note.txt/)
})

test('累计店铺内所有层级的文件大小，包括清单和入口', async t => {
  const {root, add} = await fixture(t)
  const {path} = await add()
  await mkdir(join(path, 'assets'))
  await writeFile(join(path, 'part1.glb'), Buffer.alloc(2 * 1024 * 1024))
  await writeFile(join(path, 'assets', 'part2.glb'), Buffer.alloc(2 * 1024 * 1024))
  await assert.rejects(discoverShops(root), /4 MiB/)
})

test('拒绝嵌套目录联接，不会沿链接遍历店铺外部', async t => {
  const {root, dir, add} = await fixture(t)
  const {path} = await add()
  const outside = join(dir, 'outside')
  await mkdir(outside)
  try {
    await symlink(outside, join(path, 'assets'), process.platform === 'win32' ? 'junction' : 'dir')
  } catch (error) {
    if (process.platform === 'win32' && error.code === 'EPERM') return t.skip('当前 Windows 环境禁止创建测试用目录联接')
    throw error
  }
  await assert.rejects(discoverShops(root), /符号链接/)
})
