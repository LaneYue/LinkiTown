import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {mountShop,SIDEWALK} from '../src/city/shop.js'
import {readMenu} from '../src/city/dining.js'
import {createInput} from '../src/runtime/input/index.js'

const meta={id:'dining',lot:1,indoor:[-2,-3,2,1]}
const item={id:'tea',label:'茶',image:'data:image/webp;base64,YWJj',group:'饮品',priceJPY:100}
const config={items:[item],onConfirm:()=>true}

test('图文菜单只接收内嵌图片、唯一编号和非负整数价格',()=>{
  const data=readMenu(config)
  assert.equal(data.items[0].label,'茶')
  assert.notEqual(data.items[0],item)
  assert.equal(readMenu({...config,capacity:4}),null)
  assert.equal(readMenu({...config,onPay:true}),null)
  for(const items of [[],[item,item],[{...item,image:'https://invalid.example/x.png'}],
    [{...item,image:'data:image/svg+xml;base64,YWJj'}],[{...item,priceJPY:-1}]]){
    assert.equal(readMenu({...config,items}),null)
  }
})

test('只能在本店交互中打开菜单，关闭的门阻挡通行与交互，卸载解除菜单',t=>{
  let ask,door,signal,calls=0
  const shop=mountShop(meta,ctx=>{
    const board=ctx.box(1,1,-1,.2,.2,.05,0)
    door=ctx.gate(1,0,1,.05)
    ask=()=>ctx.openMenu(config)
    ctx.interact(board,ask)
    assert.throws(()=>ctx.gate(0,1,.4,.1),/中央入口/)
    assert.throws(()=>ctx.gate(6,1,.4,.1),/超出铺位/)
  },()=>{},{},null,{openMenu:(data,owner)=>{
    calls++
    assert.equal(data,config)
    signal=owner
    return true
  }})
  t.after(shop.dispose)
  const camera=new PerspectiveCamera()
  camera.position.set(1,SIDEWALK+1,1)
  camera.updateMatrixWorld()
  assert.equal(ask(),false)
  assert.ok(shop.accessible(1,0))
  assert.ok(shop.pick(camera))
  door(true)
  assert.equal(shop.accessible(1,0),false)
  assert.equal(shop.pick(camera),null)
  door(false)
  const target=shop.pick(camera)
  target.use()
  assert.equal(ask(),false)
  assert.equal(signal.aborted,false)
  shop.dispose()
  assert.equal(signal.aborted,true)
  target.use()
  assert.equal(calls,1)
  assert.equal(door(true),false)
})

test('室内门按最新脚底位置检测重叠，没有更新钩子的店铺也不会夹住玩家',t=>{
  let close
  const shop=mountShop(meta,ctx=>{
    ctx.box(1,1,-1,.2,.2,.05,0)
    close=ctx.gate(1,0,1,.05)
  },()=>{})
  t.after(shop.dispose)
  shop.root.position.x=16
  const feet=new Vector3(17,SIDEWALK,.27)
  shop.update(0,1/60,feet)
  feet.z=.22
  assert.equal(close(true),false)
  assert.ok(shop.accessible(1,0))
  feet.z=-.27
  assert.equal(close(true),true)
  assert.equal(shop.accessible(1,0),false)
})

test('菜单清空按住的移动键，阻止视角、快捷键和行走穿透，退出后可继续操作',()=>{
  const win=new EventTarget(),doc=new EventTarget(),canvas=new EventTarget()
  doc.defaultView=win
  doc.createElement=()=>({setAttribute(){},remove(){}})
  doc.body={append(){}}
  canvas.ownerDocument=doc
  canvas.style={}
  const cleanups=[]
  let count=0
  const input=createInput({onDispose:f=>cleanups.push(f)},canvas,{view(){},putBack(){count++}})
  const press=code=>win.dispatchEvent(Object.assign(new Event('keydown'),{code}))
  input.toggleView(false)
  press('KeyW')
  assert.equal(input.motion().z,-1)
  const resume=input.pauseForDialog()
  for(const key of ['Escape','KeyW','KeyQ','KeyV','KeyE'])press(key)
  canvas.dispatchEvent(Object.assign(new Event('pointerdown'),{pointerType:'mouse',button:2}))
  canvas.dispatchEvent(new Event('dblclick'))
  assert.ok(input.walking)
  input.toggleView(false)
  assert.ok(input.walking)
  assert.equal(input.motion().z,0)
  assert.equal(input.updateAim(),null)
  assert.equal(count,0)
  resume()
  assert.equal(input.mode,'off')
  assert.equal(input.motion().z,0)
  press('KeyQ')
  press('KeyW')
  assert.equal(count,1)
  assert.equal(input.motion().z,-1)
  for(const cleanup of cleanups.reverse())cleanup()
})
