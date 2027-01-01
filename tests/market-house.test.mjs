import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createMarketHouse} from '../src/city/market-house.js'
import {createEnvironment} from '../src/render/environment.js'
import {RADIUS,disposeTree} from '../src/city/shop.js'
import {addFacade} from '../studies/super-s/facade.js'

test('スーパーS 实景开门，货架与四列收银避开入口，后场按原位置内退，远景仍有货台',t=>{
  const ground=new T.Group(), objects=new T.Group(),study=new T.Group()
  const environment=createEnvironment('day',{shadows:true})
  t.after(()=>{for(const root of [objects,ground,study])disposeTree(root);environment.dispose()})
  const {blocks,roofs}=createMarketHouse({ground,objects,home:{environment}})
  const open=(x,z)=>!blocks.some(([l,b,r,f])=>x>l-RADIUS&&x<r+RADIUS&&z>b-RADIUS&&z<f+RADIUS)
  for(let z=3;z>=-10;z-=.1)assert(open(5.615,z))
  for(let x=-9.7;x<=1.4;x+=.1)assert(open(x,-5))
  for(let x=1.4;x<=5.615;x+=.1)assert(open(x,-1.85))
  for(let z=-5;z< -1.85;z+=.1)assert(open(1.4,z))
  for(let x=-9.7;x<=10;x+=.1)assert(open(x,-10.1))
  for(const x of [-8.42,-5.63,-2.82,-.02]){
    assert(!open(x,-2.87))
    assert(!open(x,-8))
  }
  for(const x of [-12.5,12.08]){
    for(let z=1;z>=-21;z-=.1)assert(open(x,z))
  }
  assert(!open(6.63,-15))
  assert(open(6.63,-16.5))
  assert(!open(10.5,-16))
  assert(!open(0,-24.8))
  assert(open(10,-24.8))
  for(const [x,z] of [[5.615,2],[5.615,-4],[6.63,-17]]){
    assert(roofs.some(r=>r.minX<x&&x<r.maxX&&r.minZ<z&&z<r.maxZ&&r.topY>3))
  }

  addFacade(study)
  study.updateMatrixWorld()
  objects.updateMatrixWorld()
  const door=new T.Raycaster(new T.Vector3(5.3,1.5,2),new T.Vector3(0,0,-1),0,10)
  assert(door.intersectObject(study).length>0,'standalone model keeps its closed doors')
  assert.equal(door.intersectObject(objects.getObjectByName('super-s:street')).length,0)
  const dock=new T.Raycaster(new T.Vector3(6.63,2,-14.645),new T.Vector3(1,0,0))
  const [hit]=dock.intersectObject(objects.getObjectByName('super-s:yard'))
  assert(hit && hit.distance>3.35 && hit.distance<3.61,'warehouse door is on the short return')

  const lod=objects.children.find(node=>node.isLOD)
  const camera=new T.PerspectiveCamera()
  function cost(z){
    camera.position.z=z
    camera.updateMatrixWorld()
    lod.update(camera)
    let calls=0,triangles=0
    objects.traverseVisible(node=>{
      if(!node.isMesh)return
      calls++
      triangles+=node.geometry.index.count*(node.isInstancedMesh?node.count:1)/3
      assert(!node.material.isMeshStandardMaterial,'town scene has no standard lights')
    })
    return {calls,triangles}
  }
  const near=cost(2),far=cost(90)
  assert(near.triangles<210000 && far.triangles<65000 && far.calls<32)
  const yard=new T.Raycaster(new T.Vector3(6.63,2,-20),new T.Vector3(0,0,1),0,7)
  assert(yard.intersectObject(lod.levels[1].object).length>0,'distant loading bay has a back wall')
})
