import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {house} from './house.js'

test('住宅外立面和室内金属使用独立材质并保留逐顶点法线',()=>{
  const root=new Group(),metal=new Set()
  house({root,cuboid(){},lighting:{finish(material,kind){
    if(kind==='iron')metal.add(material)
  }}},{})
  const groups=new Set()
  root.traverse(mesh=>{
    if(!metal.has(mesh.material))return
    const {normal,position}=mesh.geometry.attributes
    assert.equal(normal?.count,position.count)
    groups.add(mesh.parent.name)
  })
  assert.ok(groups.has('motoazabu')&&groups.has('interior'))
})
