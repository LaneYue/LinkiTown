import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, readFile, readdir, realpath, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename, dirname, join} from 'node:path'
import {PerspectiveCamera} from 'three'
import {discoverShops} from '../scripts/catalog.mjs'
import {scaffoldShop, parseShopArgs} from '../scripts/new-shop.mjs'
import {scaffoldPack} from '../scripts/new-pack.mjs'
import {discoverPacks} from '../scripts/packs.mjs'
import {mountShop, SIDEWALK} from '../src/city/shop.js'
import {createShop} from '../templates/shop/index.js'

async function temporaryShops(t) {
  const temp = await realpath(tmpdir())
  const root = await mkdtemp(join(temp, 'town-scaffold-'))
  t.after(async () => {
    assert.equal(dirname(root), temp)
    assert.ok(basename(root).startsWith('town-scaffold-'))
    await rm(root, {recursive: true, force: true})
  })
  return root
}

test('可指定铺位，未指定时自动补齐第一个空位', async t => {
  const root = await temporaryShops(t)
  const first = await scaffoldShop(root, 'north', '3')
  const second = await scaffoldShop(root, 'south')
  const third = await scaffoldShop(root, 'east')
  assert.deepEqual([first.lot, second.lot, third.lot], [3, 1, 2])
  assert.deepEqual(await discoverShops(root), [second, third, first])
  const expected = await readFile(new URL('../templates/shop/index.js', import.meta.url))
  assert.deepEqual(await readFile(join(root, 'north', 'index.js')), expected)
})

test('拒绝重复铺位、覆盖已有店铺、非法路径和不合法的编号', async t => {
  const root = await temporaryShops(t)
  const original = await scaffoldShop(root, 'iris', 4)
  await assert.rejects(scaffoldShop(root, 'iris', 5), /已存在/)
  await assert.rejects(scaffoldShop(root, 'peony', '4'), /4.*iris/)
  for (const id of ['../oops', 'con', 'town', 'a/b', '']) {
    await assert.rejects(scaffoldShop(root, id), /id/)
  }
  for (const value of [0, '-1', '3.5', '2x', '0x2', '', null]) {
    await assert.rejects(scaffoldShop(root, 'invalid', value), /铺位号/)
  }
  assert.deepEqual(await readdir(root), ['iris'])
  assert.deepEqual(await discoverShops(root), [original])
})

test('第 13 家店可继续扩展，旧式编号仍按原顺序分配', async t => {
  const root = await temporaryShops(t)
  for (let n = 1; n <= 12; n++) await scaffoldShop(root, 'shop-' + n)
  assert.equal((await scaffoldShop(root, 'extra')).lot, 13)
  assert.equal((await readdir(root)).length, 13)
})

test('新店可指定带符号坐标和方向，旧地址、重复占地和便利店原点均受到保护', async t => {
  const root = await temporaryShops(t)
  const {id,lot,options} = parseShopArgs(['tea','25','--at','-2','1','--facing','east'])
  const tea = await scaffoldShop(root,id,lot,options)
  assert.deepEqual(tea.position,{x:-2,z:1})
  assert.equal(tea.facing,'east')
  assert.deepEqual(await discoverShops(root),[tea])
  await assert.rejects(scaffoldShop(root,'other',20,options), /坐标重复/)
  await assert.rejects(scaffoldShop(root,'home',5,{position:{x:0,z:0}}), /tsukimi/)
  await assert.rejects(scaffoldShop(root,'bad',19,{facing:'up'}), /facing/)
  assert.deepEqual(await readdir(root),['tea'])
  await scaffoldShop(root,'moved',18,{position:{x:1,z:0}})
  assert.equal((await scaffoldShop(root,'auto')).lot,2)
  await assert.rejects(scaffoldShop(root,'col',1), /坐标重复/)
  await assert.rejects(scaffoldShop(root,'taken',30,{position:{x:2,z:0}}), /坐标重复/)
  assert.deepEqual(parseShopArgs(['tea','--at','0','-1']).options.position,{x:0,z:-1})
  for (const args of [['--at','1'],['--facing'],['--at','1.5','0'],['--at','1','0','--at','2','3']]) {
    assert.throws(()=>parseShopArgs(['tea',...args]),/用法/)
  }
})

test('生成的模板可载入城镇，入口畅通，可从店内点选花牌', async t => {
  const info = await scaffoldShop(await temporaryShops(t), 'flower-shop')
  let line
  const shop = mountShop(info, createShop, message => { line = message })
  t.after(() => shop.dispose())
  for (let z = 2.5; z >= 0; z -= .1) assert.ok(shop.accessible(0, z))
  assert.equal(shop.accessible(0, -2.18), false)
  const camera = new PerspectiveCamera(66, 1, .035, 50)
  camera.position.set(0, SIDEWALK + 1.58, 0)
  camera.lookAt(0, SIDEWALK + .76, -1.78)
  camera.updateMatrixWorld()
  shop.update(1, .016, camera.position)
  const target = shop.pick(camera)
  assert.ok(target)
  target.use()
  assert.match(line, /小雏菊/)
})

test('扩展按目录发现，支持空安装、移除、依赖校验和防覆盖', async t => {
  const root = join(await temporaryShops(t), 'packs')
  assert.deepEqual(await discoverPacks(root), [])
  for (const id of ['../outside', 'economy', 'town']) await assert.rejects(scaffoldPack(root, id))
  await scaffoldPack(root, 'points')
  await assert.rejects(scaffoldPack(root, 'points'), /已存在/)
  assert.deepEqual(await discoverPacks(root), [{id: 'points', requires: ['economy']}])
  assert.equal(await readFile(join(root, 'points', 'index.js'), 'utf8'),
    await readFile(new URL('../templates/pack/index.js', import.meta.url), 'utf8'))
  const manifest = join(root, 'points', 'pack.json')
  for (const [override, message] of [
    [{id: 'bad'}, /目录名/], [{apiVersion: 2}, /apiVersion/],
    [{requires: ['unknown']}, /缺少依赖/], [{requires: ['points']}, /循环依赖/]
  ]) {
    await writeFile(manifest, JSON.stringify({apiVersion: 1, id: 'points', ...override}))
    await assert.rejects(discoverPacks(root), message)
  }
  await rm(join(root, 'points'), {recursive: true})
  assert.deepEqual(await discoverPacks(root), [])
})
