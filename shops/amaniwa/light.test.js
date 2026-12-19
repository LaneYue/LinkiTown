import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {studio} from './atelier.js'

test('雨庭灯位、视线和法线跟随铺位旋转和台地高度，遮挡图保持店内坐标',()=>{
  const lot=new Group(),root=new Group()
  const room=studio({root})
  room.box(room.ground,-2.55,.856,-1.43,1.926,.084,1.012,0xb67c4c)
  const update=room.finish()
  lot.add(root)
  root.position.y=.159
  const u=room.uniforms,depths=u.depths.value
  const lamp=new Vector3(-2.55,1.96,-1.43),normal=new Vector3(1,.5,.3).normalize()
  for(const turn of [0,1,2,3]){
    lot.position.set(16,turn%2?4.2:-2.4,16)
    lot.rotation.y=turn*Math.PI/2
    update({time:turn})
    const inverse=u.toShop.value
    assert.ok(lamp.clone().applyMatrix4(root.matrixWorld).applyMatrix4(inverse).distanceTo(u.lamps.value[0])<1e-6)
    assert.ok(normal.clone().transformDirection(root.matrixWorld).transformDirection(inverse).distanceTo(normal)<1e-6)
    assert.equal(u.depths.value,depths)
  }
})
