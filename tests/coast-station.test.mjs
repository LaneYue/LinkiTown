import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createLayout} from '../src/city/layout.js'
import {createStreet} from '../src/city/street.js'
import {disposeTree} from '../src/city/shop.js'
import {createTrain, TRAIN_CYCLE, RAIL_X} from '../src/city/train.js'
import {SEASIDE_PLATFORM} from '../src/city/seaside-station.js'
import {createScope} from '../src/core/runtime.js'
import {initPhysics} from '../src/runtime/physics/index.js'
import {createWalk,updateStreet} from '../src/runtime/player/town.js'

await initPhysics()

function makeHome(){
  return {ground:new T.Group(),town:new T.Group(),city:new T.Group(),obstacles:[],
    clock:{value:0},glowMap:new T.Texture(),reflection:{texture:new T.Texture()}}
}

test('月见坂站桥面净空、旧站刷卡机退界，四处候乘标识分别对准双向停车时的门槛',t=>{
  const objects=new T.Group(),home=makeHome()
  const train=createTrain({objects,ground:home.ground,home})
  t.after(()=>{disposeTree(objects);disposeTree(home.ground)})
  const cars=objects.getObjectByName('enoden-train')
  const fixtures=objects.children.filter(o=>o.isInstancedMesh)
  const cast=(x,y,z,dx,dy,dz,far,parts=fixtures)=>
    new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz),0,far).intersectObjects(parts,false)
  objects.updateMatrixWorld()
  for(const z of [-43.65,-43,-42.35])assert.equal(cast(-21.4,7.56,z,1,0,0,11.05).length,0)
  for(const y of [.62,1.08,1.48])assert.equal(cast(-14.17,y,13,0,0,1,8.9).length,0)
  for(const time of [27,TRAIN_CYCLE+24]){
    train.update(time)
    objects.updateMatrixWorld()
    for(const z of [-23.15,-19.05,-10.95,-6.85]){
      assert(!train.canWalk(RAIL_X,z))
      const sill=cast(RAIL_X-1.354,1.01,z,0,-1,0,.51,cars.children.filter(o=>o.isInstancedMesh))[0]
      assert(sill&&sill.point.y>.69&&sill.point.y<.78,'门槛位于 '+z)
      const mark=cast(-19.47,.39,z,0,-1,0,.34)[0]
      assert(mark?.point.y>SEASIDE_PLATFORM.topY,'标识位于 '+z)
      assert(cast(-19.47,.39,z+1,0,-1,0,.34)[0]?.point.y<=SEASIDE_PLATFORM.topY)
    }
  }
})

test('旧站棚柱、海堤木座挡人，售票窗前、临海座前及背后可双向通行',t=>{
  const home=makeHome(),scope=createScope('coast-walk')
  const street=createStreet(new T.Scene(),home,[],null,null,createLayout([],{terraced:true}))
  const walk=createWalk(scope,street,home)
  t.after(()=>{scope.dispose();street.dispose()})
  for(const [x,z] of [[-11.65,14],[-11.65,17.8],[-11.65,21.6],[-22.67,17.6],[-17.2,8]]){
    assert(!street.canWalk(x,z),'占地 '+[x,z])
  }
  let time=0
  const dt=1/60
  for(const route of [
    [[-13.82,8],[-13.82,15.6],[-13.82,20.6],[-12.49,20.6],[-12.49,15.6],[-10.6,16]],
    [[-20.8,-.5],[-21.4,6.4],[-21.4,19.81],[-23.34,19.81],[-23.34,15.39],[-21.4,15.39]]
  ]){
    walk.teleport(...route[0],0)
    for(const [x,z] of [...route,...route.slice(0,-1).reverse()]){
      for(let i=0;i<460;i++){
        const dx=x-walk.pose.x,dz=z-walk.pose.z,d=Math.hypot(dx,dz)
        updateStreet(street,walk,{dt,time:time+=dt,rain:.8})
        walk.update({dt},d<.04?{}:{x:dx/d,z:dz/d})
        if(d<.04&&Math.abs(walk.pose.y-street.groundHeightAt(x,z))<.06)break
        if(i===459)assert.fail('不可达 '+[x,z]+' '+JSON.stringify(walk.pose))
      }
    }
  }
})
