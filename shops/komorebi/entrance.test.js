import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildShell} from './shell.js'

function vestibule(t) {
  const root=new T.Group(), dispose=[], locked=new Set()
  let feet, reject=false, time=0
  const shell=buildShell({
    root, onDispose:f=>dispose.push(f),
    gate(x,z,w,d) {
      const area={x,z,w:w/2,d:d/2}
      assert.ok(Math.abs(x)-area.w >= .21,'the public centreline is reserved')
      return shut=>{
        if (!shut) {locked.delete(area);return true}
        if (reject) {reject=false;return false}
        if (feet && Math.abs(feet.x-x)<area.w+.21 && Math.abs(feet.z-z)<area.d+.21) return false
        locked.add(area)
        return true
      }
    }
  })
  t.after(()=>{
    for (const fn of dispose) fn()
    root.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
  })
  const leaves=['left','right'].map(id=>root.getObjectByName('Sonder / outer slider · '+id))
  function tick(z,n=1,x=0,y=0,dt=.05) {
    for (let i=0;i<n;i++) {
      feet=z===null?null:{x,y,z}
      shell.update({player:feet,dt,time:time+=dt})
    }
    return leaves[1].position.x-.508
  }
  return {root,leaves,tick,locked,refuse(){reject=true}}
}

test('paired exterior doors open from both sides, delay closing, ignore upstairs and yield on contact',t=>{
  const {tick,locked,refuse}=vestibule(t)
  assert.equal(tick(null),0)
  assert.equal(tick(.36,30,.41,3.07),0)
  assert.equal(tick(4,15),0)
  assert.equal(tick(1.22,30,3.9),0)
  const full=tick(2.9,12)
  assert.equal(full,1.046)
  assert.equal(tick(1.1,120),full)
  assert.equal(tick(-2.1,15),full)
  const partial=tick(-2.1,20)
  assert.ok(partial>0 && partial<full)
  assert.ok(tick(-.4)>partial)
  assert.equal(tick(.08,12),full)
  assert.equal(tick(null,68),0)
  assert.equal(tick(1.15,1,.38,0,0),full)
  assert.equal(locked.size,2)
  tick(-1.8,26)
  refuse()
  assert.equal(tick(-1.8,1),full)
  assert.equal(tick(null,68),0)
})

test('one pair on a single outer track, no inner door, clear passage and a skylight spanning the rear aisle', t=>{
  const {tick,root,leaves,locked}=vestibule(t)
  const moving=root.getObjectByName('Sonder / facade, stair & sill').children.filter(node=>node.isGroup)
  assert.equal(moving.length,2)
  assert.ok(leaves.every(leaf=>moving.includes(leaf)))
  const bounds=new T.Box3()
  for(let i=0;i<57;i++){
    tick(3.02,1,0,0,.01)
    assert.equal(leaves[0].position.x,-leaves[1].position.x)
    assert.equal(leaves[0].position.z,leaves[1].position.z)
    bounds.setFromObject(leaves[1],true)
    assert.ok(bounds.min.z>1.09&&bounds.max.z<1.28&&bounds.min.y>=0)
  }
  assert.ok(bounds.min.x>.99)
  for(const rect of locked)assert.ok(Math.abs(rect.x)-rect.w>.99)
  bounds.setFromObject(root,true)
  assert.ok(bounds.min.x>-6&&bounds.min.z>-6&&bounds.max.x<6&&bounds.max.y<7&&bounds.max.z<2.5)
  root.updateMatrixWorld()
  for(const x of [.62,1.45,2.37,4.7]){
    const ray=new T.Raycaster(new T.Vector3(x,1.84,-5),new T.Vector3(0,1,0))
    assert.match(ray.intersectObject(root,true)[0].object.name,/glazing/)
  }
  // Sight lines through gaps in the timber fins must meet glazing, not a solid tile wall.
  for(const x of [-4.018,-2.668]){
    const ray=new T.Raycaster(new T.Vector3(x,5.49,-5.8),new T.Vector3(0,0,1))
    assert.match(ray.intersectObject(root,true)[0].object.name,/glazing/)
  }
})
