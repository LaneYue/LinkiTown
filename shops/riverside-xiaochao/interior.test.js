import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {buildInterior} from './interior.js'

test('河边小炒的混合材质逐顶点覆盖屏风、挂画和烹饪火焰',()=>{
  const root=new Group()
  const finishes={stone:0,wood:2,iron:3,bulb:6,lacquer:8,paint:9,fabric:11}
  let mixed
  const room=buildInterior({root,lighting:{finishes,finish(material,kind){
    if(kind==='mixed')mixed=material
  }}})
  assert.ok(mixed)
  room.update({time:2},true)
  const fire=root.getObjectByName('Blue gas jets • licking flames')
  assert.equal(fire.material,mixed)
  root.traverse(mesh=>{
    if(mesh.material!==mixed)return
    const {attributes,index}=mesh.geometry
    assert.equal(attributes.aFinish.count,attributes.position.count,mesh.name)
    assert.ok(index.array.every(i=>i<attributes.aFinish.count),mesh.name)
  })
  assert.ok(fire.geometry.attributes.aFinish.array.every(tag=>tag===finishes.bulb))
})
