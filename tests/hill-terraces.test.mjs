import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createLayout} from '../src/city/layout.js'
import {createStreet} from '../src/city/street.js'
import {createScope} from '../src/core/runtime.js'
import {initPhysics} from '../src/runtime/physics/index.js'
import {createWalk,updateStreet} from '../src/runtime/player/town.js'

await initPhysics()

test('石阶鸟居平段和展望台步行区的地面查询、通行限制与实际脚下高度一致', t=>{
  const home={ground:new T.Group(),town:new T.Group(),city:new T.Group(),obstacles:[],
    clock:{value:0},glowMap:new T.Texture(),reflection:{texture:new T.Texture()},store:{announce(){}}}
  const street=createStreet(new T.Scene(),home,[],null,null,createLayout([],{terraced:true}))
  const ctx=createScope('hill-terraces')
  t.after(()=>{ctx.dispose();street.dispose()})
  const walk=createWalk(ctx,street,home)

  const deck=street.groundHeightAt(42.5,-18.5)
  assert.ok(Math.abs(deck-(4.2*14/22+.005))<1e-6)
  for(const z of [-17.7,-18.15,-18.85,-19.3])assert.equal(street.groundHeightAt(42.5,z),deck)
  for(const [x,z] of [[40.92,-18.5],[44.08,-18.5],[11.05,-18.83],[22.88,-21.72],[22.35,-13.42],
    [13.8,-16.2],[46.57,-28.98],[1.32,-17.57]])assert.equal(street.canWalk(x,z),false,'solid '+[x,z])
  for(let x=41.5;x<=43.51;x+=.1)assert.ok(street.canWalk(x,-18.5),'clear gate at '+x)
  const dt=1/60
  let time=0
  for(const route of [
    [[42.5,-8],[42.5,-17.95],[42.5,-18.5],[42.5,-19.05],[42.5,-24.5],[42.5,-33.4]],
    [[6.95,-8],[6.95,-25.7],[16.8,-25.7],[16.8,-13.5],[21.55,-13.5]],
    [[13.2,-21.2],[16.8,-21.2],[16.8,-16.2],[16.8,-13]]
  ]){
    walk.teleport(...route[0],0)
    for(const [x,z] of [...route,...route.slice(0,-1).reverse()]){
      for(let i=0;i<600;i++){
        const dx=x-walk.pose.x,dz=z-walk.pose.z,d=Math.hypot(dx,dz)
        updateStreet(street,walk,{dt,time:time+=dt,rain:.85})
        walk.update({dt},d<.035?{}:{x:dx/d,z:dz/d})
        if(d<.035 && Math.abs(walk.pose.y-street.groundHeightAt(x,z))<.035)break
        if(i===599)assert.fail('unreachable '+[x,z]+' from '+JSON.stringify(walk.pose))
      }
    }
  }
})
