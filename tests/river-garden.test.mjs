import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createLayout} from '../src/city/layout.js'
import {createStreet} from '../src/city/street.js'
import {createScope} from '../src/core/runtime.js'
import {initPhysics} from '../src/runtime/physics/index.js'
import {createWalk,updateStreet} from '../src/runtime/player/town.js'

await initPhysics()

function town(t,catalog=[]) {
  const scene=new T.Scene(), messages=[]
  const home={ground:new T.Group(),town:new T.Group(),city:new T.Group(),obstacles:[],
    clock:{value:0},glowMap:new T.Texture(),reflection:{texture:new T.Texture()},
    store:{announce:msg=>messages.push(msg)}}
  const street=createStreet(scene,home,catalog,null,null,createLayout(catalog,{terraced:true}))
  t.after(()=>street.dispose())
  return {street,scene,home,messages}
}

function visit(t,street,home,route) {
  const ctx=createScope('garden')
  const walk=createWalk(ctx,street,home)
  t.after(()=>ctx.dispose())
  let time=0
  const dt=1/60
  walk.teleport(...route[0],0)
  for(const [x,z] of [...route,...route.slice().reverse()]){
    for(let i=0;i<600;i++){
      const a=x-walk.pose.x,b=z-walk.pose.z,d=Math.hypot(a,b)
      updateStreet(street,walk,{dt,time:time+=dt,rain:.9})
      walk.update({dt},d<.035?{}:{x:a/d,z:b/d})
      if(d<.035&&Math.abs(walk.pose.y-street.groundHeightAt(x,z))<.09)break
      if(i===599)assert.fail('unreachable '+[x,z]+' from '+JSON.stringify(walk.pose))
    }
  }
}

test('C2 南岸曲径通双桥，木架可实地看铺，雨亭遮雨，池岸阻挡通行',t=>{
  const {street,scene,home,messages}=town(t)
  const sign=scene.getObjectByName('hoarding-sign:river-1')
  const cam=new T.PerspectiveCamera()
  cam.position.set(12.8,-.8,43.6)
  cam.lookAt(sign.position)
  cam.updateMatrixWorld()
  const pick=street.pick(cam)
  assert.equal(pick.slotId,'river-1')
  street.action(pick)
  assert.match(messages[0],/面宽 9 m × 进深 6.6 m.*北面.*10.5 m.*-2.4 m/)
  for(const [x,z] of [[3,38.4],[12.8,45.74],[14.36,46.81],[29.45,50.8],[34.67,48.47],[36.5,51.9]])
    assert.equal(street.canWalk(x,z),false,'blocked '+[x,z])

  visit(t,street,home,[[-3.1,32],[-3.1,36.5],[1,41.2],[7,42.3],[13,41.8],[16,40.6],[16,50],[16,40.6],
    [21.5,38.6],[27,39.35],[33.6,42.7],[36.5,42.8],[36.5,50.3],[36.5,42.8],
    [42.6,42.8],[48,40.5],[52.7,36.5],[52.7,32]])
  street.updateWorldRain(new T.Vector3(36.5,-.7,50.3),1,.9)
  const roofs=street.worldRain.getActiveRoofs()
  const under=(x,z)=>roofs.some(r=>x>r.minX&&x<r.maxX&&z>r.minZ&&z<r.maxZ)
  assert.ok(under(36.5,50.3)&&under(2.6,51.3))
  assert.ok(!under(29.45,50.8)&&!under(16,50))
})

test('川边茶屋整体移向月见川，门廊、后墙、茶席及雨遮边缘和实体一致',t=>{
  const {street,home}=town(t)
  const roof=street.infill.roofs.find(r=>r.minX<1&&r.maxX>5&&r.minZ>50)
  assert.ok(roof)
  assert.ok(Math.abs(roof.minZ-50.79)<.001&&Math.abs(roof.maxZ-54.99)<.001)
  for(const [x,z] of [[3.2,51.4],[3.2,54.42],[.6,48.94],[4.6,48.94],[4.69,49.85],[1.64,50.92],[5.27,48.5]])
    assert.ok(!street.canWalk(x,z),'occupied '+[x,z])
  for(const [x,z] of [[3.2,55],[3.2,47.6],[1.64,50.4],[2.6,48.65]])
    assert.ok(street.canWalk(x,z),'open '+[x,z])
  visit(t,street,home,[[-3.1,30.3],[-3.1,36.5],[1,41.2],[1.64,44.18],[1.64,45.33],
    [1.64,50.37],[3.83,49.81],[3.3,47.51],[1.64,45.33]])
  street.updateWorldRain(new T.Vector3(2.6,-.7,49.8),1,.9)
  const under=(x,z)=>street.worldRain.getActiveRoofs().some(r=>x>r.minX&&x<r.maxX&&z>r.minZ&&z<r.maxZ)
  assert.ok(under(2.6,48.85)&&under(3.2,54.9))
  assert.ok(!under(2.6,48.75)&&!under(3.2,55.08)&&!under(5.32,50.62))
})

test('两座桥桥头均能接入沿水直道与曲径，灯柱、树池和栏杆阻挡通行',t=>{
  const {street,home}=town(t)
  for(const [x,z] of [[4.8,34.18],[26.8,34.2],[44.5,34.05],[11.5,34.05],[14,33.94]])
    assert.ok(!street.canWalk(x,z),'bank fixture '+[x,z])
  for(let x=-3.1;x<=52.7;x+=.15)for(const z of [35.25,36.5,37.03])
    assert.ok(street.canWalk(x,z),'open promenade '+[x,z])
  visit(t,street,home,[[-3.1,25.5],[-3.1,30.3],[-3.1,35.4],[15.5,35.4],[34.1,35.4],
    [52.7,35.4],[52.7,30.3],[52.7,25.5]])
})

test('河畔茶屋有人认领后，门廊和茶席全部随原店清空',t=>{
  const tenant={meta:{apiVersion:1,id:'river-tenant',lot:14,name:'川边店',author:'test',
    slot:'river-0',indoor:[-1,-2,1,0]},factory:()=>ctx=>ctx.box(0,1,-1,1,2,1,0x313931)}
  const {street}=town(t,[tenant])
  for(const [x,z] of [[3.2,51.4],[4.6,48.94],[4.69,49.8],[5.27,48.5]])
    assert.ok(street.canWalk(x,z),'cleared '+[x,z])
  street.updateWorldRain(new T.Vector3(4,-.7,49),1,.8)
  assert.ok(!street.worldRain.getActiveRoofs().some(r=>r.minX<4&&r.maxX>4&&r.minZ<49&&r.maxZ>49))
})

test('南岸连铺入驻时原木架、池塘、灯亭与遮雨范围一起让位',t=>{
  const tenant={meta:{apiVersion:1,id:'garden',lot:9,name:'川庭',author:'test',
    slot:'river-2',span:[2,1],indoor:[-2,-3,2,1]},factory:()=>ctx=>ctx.box(1,1,-1,1,2,1,0xdedede)}
  const {street,scene}=town(t,[tenant])
  assert.equal(scene.getObjectByName('hoarding-sign:river-1'),undefined)
  for(const [x,z] of [[20.8,42.3],[12.8,45.74],[14.36,46.81],[29.45,50.8],[36.5,50.3]])
    assert.ok(street.canWalk(x,z),'cleared '+[x,z])
  street.updateWorldRain(new T.Vector3(36.5,-.7,50.3),1,.9)
  assert.ok(!street.worldRain.getActiveRoofs().some(r=>r.maxX>36.5&&r.minX<36.5&&r.maxZ>50.3))
})

test('山侧店铺入驻后木廊样板移至对街空地，标牌使用实际朝向与限高',t=>{
  const hill={meta:{apiVersion:1,id:'slope',lot:8,name:'山居',author:'test',
    slot:'hill-s2',indoor:[-2,-3,2,1]},factory:()=>ctx=>ctx.box(1,1,-1,1,2,1,0xdedede)}
  for(const [catalog,id,x,z,direction,limit] of [
    [[],'hill-s2',32,-32,-1,/北面木廊入口.*10\.5 m/],
    [[hill],'hill-n0',0,-48,1,/南面木廊入口.*12 m/]
  ]){
    const {street,scene,home,messages}=town(t,catalog)
    const cam=new T.PerspectiveCamera()
    const sign=scene.getObjectByName('hoarding-sign:'+id)
    cam.position.set(sign.position.x,5.94,sign.position.z+direction*2.12)
    cam.lookAt(sign.position)
    cam.updateMatrixWorld()
    const pick=street.pick(cam)
    assert.equal(pick.slotId,id)
    street.action(pick)
    assert.match(messages[0],/面宽 7\.2 m × 进深 7\.6 m.*PR/)
    assert.match(messages[0],limit)
    assert.equal(street.canWalk(x+3.44,z+direction*1.48),false)
    visit(t,street,home,[[x,-40],[x,z-direction*4]])
  }
})
