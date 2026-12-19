import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,Scene,Texture} from 'three'
import {mountShop} from '../src/city/shop.js'
import {createStreet} from '../src/city/street.js'

const meta={id:'gallery',lot:6,position:{x:3,z:1},facing:'north',indoor:[-3.6,-5.76,3.6,2.19]}

test('转向铺位的局部视角不影响室内边界，隔雨值限于有效范围',t=>{
  let frame,amount
  const shop=mountShop(meta,ctx=>{
    ctx.box(2,.5,-2,1,1,1,0xffffff)
    return {update(f){frame=f},get rainIsolation(){return amount}}
  },()=>{})
  t.after(shop.dispose)
  const camera=new PerspectiveCamera()
  shop.root.position.set(48,.159,16)
  shop.root.rotation.y=Math.PI
  const world=(x,y,z)=>shop.root.localToWorld(new Vector3(x,y,z))
  camera.position.copy(world(.8,1.2,-2))
  camera.lookAt(world(.8,1.2,-3))
  amount=1
  for(const [x,z,inside] of [[0,2.22,false],[0,2.18,true],[2.42,1.55,true],[-2.42,1.55,true],[0,.72,true],[0,-4,true],[0,2.22,false]]){
    shop.update(1,.02,world(x,0,z),false,camera)
    assert.equal(frame.inside,inside)
    assert.equal(shop.rainIsolation,Number(inside))
    if(!inside){assert.equal(frame.view,null);continue}
    assert.ok(frame.view.eye.distanceTo(new Vector3(.8,1.2,-2))<1e-8)
    assert.ok(frame.view.direction.distanceTo(new Vector3(0,0,-1))<1e-8)
    assert.ok(frame.player.distanceTo(new Vector3(x,0,z))<1e-8)
  }
  for(const [value,expected] of [[NaN,0],[Infinity,0],[-1,0],[2,1],[.43,.43],[undefined,0]]){
    amount=value
    shop.update(1,.02,world(0,0,0))
    assert.equal(shop.rainIsolation,expected)
    assert.equal(frame.view,null)
  }
})

test('静音不影响隔雨更新，退到街上、切换铺位或返回总览后恢复街声',t=>{
  const levels=[]
  const audio={muted:true,setRainIsolation(v){levels.push(v)}}
  const home={glowMap:new Texture(),reflection:{texture:new Texture()},clock:{value:0},store:{audio}}
  const street=createStreet(new Scene(),home,[{meta,factory:()=>ctx=>{
    ctx.box(2,.5,-2,1,1,1,0xffffff)
    return {rainIsolation:1,update(){}}
  }}],meta.id)
  t.after(street.dispose)
  const {x,z}=street.plot
  for(const position of [new Vector3(x,.16,z),new Vector3(x,.16,z-3),new Vector3(x,.16,z),new Vector3(0,0,0),null]){
    street.frame(1,.016,position?{position}:null,.95)
  }
  assert.deepEqual(levels,[1,0,1,0,0])
  assert.equal(audio.muted,true)
})
