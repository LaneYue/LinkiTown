import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {join} from 'node:path'
import {discoverShops} from '../scripts/catalog.mjs'
import {compileShop,root} from '../scripts/build.mjs'
import {createLayout,buildingFrame,toWorld} from '../src/city/layout.js'
import {createStreet} from '../src/city/street.js'
import {RADIUS} from '../src/city/shop.js'
import {createScope} from '../src/core/runtime.js'
import {initPhysics} from '../src/runtime/physics/index.js'
import {createWalk,updateStreet} from '../src/runtime/player/town.js'

await initPhysics()

function town(t,entries){
  const scene=new T.Scene(),scope=createScope('streetscape')
  const home={ground:new T.Group(),town:new T.Group(),obstacles:[],glowMap:new T.Texture(),
    reflection:{texture:new T.Texture()},clock:{value:0},store:{announce(){}}}
  const layout=createLayout(entries,{terraced:true})
  const street=createStreet(scene,home,entries,null,null,layout)
  const walker=createWalk(scope,street,home)
  t.after(()=>{scope.dispose();street.dispose();assert.equal(scene.children.length,0)})
  let time=0
  function visit(points){
    const dt=1/60
    walker.teleport(...points[0],0)
    for(const [x,z,inside] of [...points,...points.slice(0,-1).reverse()]){
      for(let i=0;i<850;i++){
        const dx=x-walker.pose.x,dz=z-walker.pose.z,d=Math.hypot(dx,dz)
        updateStreet(street,walker,{time:time+=dt,dt,rain:.8})
        walker.update({dt},d<.035?{}:{x:dx/d,z:dz/d})
        if(d<.035&&(inside?street.lot===inside:Math.abs(walker.pose.y-street.groundHeightAt(x,z))<.07))break
        if(i===849)assert.fail('cannot reach '+[x,z]+' from '+JSON.stringify(walker.pose))
      }
    }
  }
  return {scene,street,layout,visit}
}

test('本通与月见丘按整栋偏移，店铺碰撞、雨遮、入口和道路仍然对齐',async t=>{
  const entries=await Promise.all((await discoverShops(join(root,'shops'))).map(async meta=>{
    const code=await compileShop(meta)
    const {createShop}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
    return {meta,factory:()=>createShop}
  }))
  const {layout,street,visit}=town(t,entries)
  const planned={komorebi:.35,tsukimidori:.45,amaniwa:.15,inariyu:.25,
    'riverside-xiaochao':.3,ishishiro:.85,motoazabu:.55,katamen:.4}
  for(const {meta} of entries){
    const plot=layout.byLot.get(meta.lot),at=buildingFrame(plot)
    if(!Object.hasOwn(planned,meta.id))continue
    assert.equal(plot.advance,planned[meta.id],meta.id)
    assert.equal(plot.z,plot.row*16)
    assert.equal(at.z,plot.z+plot.cos*plot.advance)
    let tenant
    street.preloadNeighborhood(plot.x,plot.z,(lot,_walls,shop)=>{if(lot===meta.lot)tenant=shop})
    assert.ok(tenant?.root,meta.id)
    const pos=tenant.root.getWorldPosition(new T.Vector3())
    assert.ok(Math.hypot(pos.x-at.x,pos.z-at.z)<1e-6,meta.id)
    const front=toWorld(at,0,meta.indoor[3]+.45),back=toWorld(at,0,meta.indoor[1]-.45)
    street.updateWorldRain(pos,1,.8)
    assert(street.worldRain.getActiveRoofs().some(r=>Math.abs(r.minZ-Math.min(front.z,back.z))<1e-5&&
      Math.abs(r.maxZ-Math.max(front.z,back.z))<1e-5&&r.minX<at.x&&at.x<r.maxX),meta.id+' rain')
    visit([[plot.x,plot.z+plot.cos*7.4],[at.x,at.z+plot.cos*.15,meta.lot]])
  }
  visit([[-6,8],[5.9,8],[15,8],[31,8],[47,8],[55,8]])
  visit([[10.15,4.05],[23,4.05],[36,4.05],[42.45,4.05],[53.4,4.05]])
  visit([[1.82,12.07],[9.85,12.07],[23,12.07],[36,12.07],[44,12.07],[55.2,12.07]])
  visit([[.8,-40],[21,-40],[36,-40],[53,-40],[58,-40]])
  visit([[10.55,-44],[22,-44],[36,-44],[53,-44]])
  for(const [x,start,end] of [[24,4,-7.39],[8,11.8,23.18],[24,-44,-55.05]]){
    visit([[x,start],[x,end]])
  }
  assert(!street.canWalk(22.54,-4.35)&&!street.canWalk(22.54,-6.35))
  // Check both edges of a 1.8 m corridor with the character's radius included.
  for(const [from,to,inner,sign] of [[9.2,55.6,2.9,1],[-4.82,5.5,13.2,-1],[5.5,55.6,13.1,-1],
    [-7.5,55.6,-44.6,1],[24,40,-35.4,-1]]){
    for(let x=from;x<=to;x+=.05)for(const d of [RADIUS,.55,.9,1.25,1.8-RADIUS]){
      const z=inner+sign*d
      assert.ok(street.canWalk(x,z),'blocked pavement '+[x,z])
    }
  }
})

test('街区改造保持实测断面、坡口和前后巷，替换与迁址不继承偏移',t=>{
  const {street,scene}=town(t,[])
  const near=(got,want)=>assert.ok(Math.abs(got-want)<.001,got+' ≈ '+want)
  for(const [x,mid,width,y] of [[-2,8,6,0],[19,8,5.8,0],[29,8,5.8,0],[47,8,5.8,0],[33,-40,4.8,4.2]]){
    for(const sign of [-1,1]){
      near(street.groundHeightAt(x,mid+sign*(width/2-.1)),y+.005)
      near(street.groundHeightAt(x,mid+sign*(width/2+.5)),y+.159)
    }
  }
  for(const [x,z,row,col] of [[2,4.93,0,0],[11,11.35,1,1],[15,-42.94,-3,1],[55.4,-43.09,-3,3]]){
    const floor=scene.getObjectByName('street-walk-'+row+'-'+col)
    const ray=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0))
    near(ray.intersectObject(floor)[0].point.y,street.groundHeightAt(x,z))
  }
  for(const [x,z] of [[46,-5.4],[51,-6.15],[45,21.65],[42.5,0],[40.3,17]])
    assert(street.canWalk(x,z),'passage '+[x,z])
  for(const [x,z] of [[50.9,.96],[18.55,-42.61],[10.05,-36.38],[47.08,-36.69]])
    assert(!street.canWalk(x,z),'fixture '+[x,z])
  const entries=[{meta:{lot:1,id:'new-tenant',slot:'main-n1'}},{meta:{lot:2,id:'komorebi',slot:'hill-n1'}}]
  const layout=createLayout(entries,{terraced:true})
  for(const plot of layout.byLot.values())assert.equal(buildingFrame(plot),plot)
  assert.equal(createLayout([{meta:{lot:3,id:'legacy',position:{x:3,z:0},facing:'west'}}],{terraced:true}).mainStreet,false)
})

test('店主更新外缘时让出步道，门禁、商铺状态和碰撞仍跟随新位置',t=>{
  let close,inside
  const meta={id:'tsukimidori',lot:2,slot:'main-n2',indoor:[-2,-3,2,1.4]}
  const {street,layout}=town(t,[{meta,factory:()=>({box,gate,block})=>{
    box(-1,1,2.4,1,2,.2,0x656565)
    block(-1,2.4,1,.2)
    close=gate(1,1.5,1,.1)
    return {update:state=>{inside=state.inside}}
  }}])
  const plot=layout.lookup(2)
  assert.ok(Math.abs(plot.advance-.4)<1e-5)
  assert.ok(!street.canWalk(plot.x-1,2.9)&&street.canWalk(plot.x-1,1.98))
  assert.ok(close(true))
  assert.ok(!street.canWalk(plot.x+1,1.9)&&street.canWalk(plot.x+1,1.5))
  assert.ok(close(false))
  street.updateShops(1,1/60,{position:new T.Vector3(plot.x+1,0,1.7)},1)
  assert.ok(inside&&street.canWalk(plot.x+1,1.9))
  assert.equal(close(true),false)
})
