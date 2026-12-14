import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3, PerspectiveCamera, Vector3} from 'three'
import {mountShop, SIDEWALK} from '../src/city/shop.js'
import {createShop} from '../shops/tsukimidori/index.js'
import meta from '../shops/tsukimidori/shop.json' with {type:'json'}

function visit(t,x,z,state={}){
  const camera=new PerspectiveCamera(66,1,.035,50)
  const lines=[]
  const shop=mountShop(meta,createShop,s=>lines.push(s),state)
  t.after(()=>shop.dispose())
  camera.position.set(x,SIDEWALK+1.575,z)
  assert.ok(shop.accessible(x,z))
  const frame=time=>shop.update(time,.016,camera.position)
  frame(0)
  function click(name){
    shop.root.updateMatrixWorld(true)
    const obj=shop.root.getObjectByName(name)
    const center=new Box3().setFromObject(obj,true).getCenter(new Vector3())
    camera.lookAt(center)
    camera.updateMatrixWorld()
    const hit=shop.pick(camera)
    assert.equal(hit?.obj.children[0].name,name)
    hit.use()
    return lines.at(-1)
  }
  return {click,frame,shop,lines}
}

test('月見鳥楼梯口的指示牌可从街边点击',t=>{
  const {click}=visit(t,-2.44,1.45)
  assert.match(click('二楼指示牌'),/暂未开放/)
})

test('月見鳥点单后可以逐口吃完，离店返回仍可结账',t=>{
  const state={}
  const {click,frame,shop,lines}=visit(t,2,-.28,state)
  click('菜单立牌 bar-0')
  assert.match(click('点单 bar-0'),/已下单/)
  frame(2.49)
  assert.match(lines.at(-1),/已下单/)
  frame(2.51)
  assert.match(lines.at(-1),/料理上桌了/)
  for(let i=3;i>0;i--)assert.match(click('料理 bar-0 0'),new RegExp('还剩 '+i+' 口'))
  assert.match(click('料理 bar-0 0'),/吃完/)
  shop.dispose()
  const back=visit(t,2,-.28,state)
  back.click('菜单立牌 bar-0')
  assert.match(back.click('结账 bar-0'),/¥180/)
  assert.match(back.click('结账 bar-0'),/没有未结账/)
})

test('月見鳥漫画可从封面翻到下一页再合上',t=>{
  const {click,frame}=visit(t,3.45,-3.15)
  assert.match(click('翻阅 · 月夜の海'),/1\/3/)
  frame(.1)
  assert.match(click('漫画 · 下一页'),/2\/3/)
  assert.match(click('漫画 · 上一页'),/1\/3/)
  click('漫画 · 合上')
  assert.match(click('翻阅 · 星の舞台'),/星の舞台/)
})
