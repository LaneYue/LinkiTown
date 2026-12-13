import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, readFile, readdir, realpath, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename, dirname, join} from 'node:path'
import {PerspectiveCamera} from 'three'
import {discoverShops} from '../scripts/catalog.mjs'
import {scaffoldShop} from '../scripts/new-shop.mjs'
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
  for (const value of [0, '13', '3.5', '2x', '0x2', '', null]) {
    await assert.rejects(scaffoldShop(root, 'invalid', value), /铺位号/)
  }
  assert.deepEqual(await readdir(root), ['iris'])
  assert.deepEqual(await discoverShops(root), [original])
})

test('满街时不创建多余目录', async t => {
  const root = await temporaryShops(t)
  for (let n = 1; n <= 12; n++) await scaffoldShop(root, 'shop-' + n)
  await assert.rejects(scaffoldShop(root, 'extra'), /都已使用/)
  assert.equal((await readdir(root)).length, 12)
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
