import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3, Group, Raycaster, Vector3} from 'three'
import {createHeadland} from '../src/city/headland.js'
import {RAIL_X} from '../src/city/train.js'

test('月见山隧道保留车体与双接触线净空，封住远端，山麓不侵入北排店铺', () => {
  const objects = new Group()
  createHeadland({objects})
  const area = new Box3().setFromObject(objects)
  assert.ok(area.min.x >= -24 && area.max.z <= -42)
  assert.ok(area.max.x <= 88 && area.min.z >= -108, '山麓不进东侧住宅及北侧远村')
  for (const mesh of objects.children) {
    const p = mesh.geometry.attributes.position
    assert.ok(p.array.every(Number.isFinite))
    for (let i = 0; i < p.count; i++) {
      assert.ok(p.getZ(i) <= -56 || p.getX(i) <= -8)
    }
  }
  const hit = (x, y) => new Raycaster(new Vector3(RAIL_X + x, y, -42), new Vector3(0,0,-1))
    .intersectObject(objects)[0]?.point.z
  for (const x of [-1.3, 0, 1.3]) {
    for (const y of [.2, 3.3, 4.96, 5.44]) {
      const z = hit(x, y)
      assert.ok(z < -72 && z > -100, '列车穿洞时不应穿模或看到山后天光')
    }
  }
  assert.ok(Math.abs(hit(0, 7.1) + 48) < .5)
})

test('山麓三边平滑收进远景底面，海侧岩壁与坡面顶点逐点重合', () => {
  const objects = new Group()
  createHeadland({objects})
  const {position:p} = objects.getObjectByName('parametric:c2:foothills').geometry.attributes
  const coast = new Map()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    if (z === -108 || (z < -60 && (x === -24 || x === 88))) {
      assert.ok(y < 4.15, '山坡外沿低于远景地面')
    }
    if (x === -24 && y >= 0 && z < -56) {
      const vertex = [y,z].join(',')
      coast.set(vertex, (coast.get(vertex) ?? 0) + 1)
    }
  }
  assert.ok(coast.size > 0)
  for (const n of coast.values()) assert.equal(n % 2, 0)
})
