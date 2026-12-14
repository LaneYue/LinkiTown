import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createStreet,lotAt} from '../src/city/street.js'
import {mountShop,SIDEWALK,SIDE} from '../src/city/shop.js'
import {discoverShops} from '../scripts/catalog.mjs'
import {importAllowed,root,compileTown,compileShop} from '../scripts/build.mjs'
import {join} from 'node:path'
import {Script} from 'node:vm'

const shops=await discoverShops(join(root,'shops'))
for(const meta of shops){
  test('实店开门检查 '+meta.id,async()=>{
    const source=await compileShop(meta)
    const {createShop}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
    const shop=mountShop(meta,createShop,()=>{})
    assert.equal(shop.root.name,meta.id)
    assert.ok(shop.accessible(0,0))
    shop.update(0,.016,null)
    shop.update(1,.016,new T.Vector3(0,1.75,0))
    shop.dispose()
    assert.equal(shop.root.children.length,0)
  })
}

function fixture(catalog){
  const scene=new T.Scene(),lines=[]
  const home={ground:new T.Group(),town:new T.Group(),city:new T.Group(),glowMap:new T.Texture(),
    reflection:{texture:new T.Texture()},clock:{value:0},store:{announce:s=>lines.push(s)}}
  scene.add(home.ground,home.town)
  return {scene,lines,home,street:createStreet(scene,home,catalog,'tsukimi'),camera:new T.PerspectiveCamera(66,1,.035,50)}
}

test('跨街区走入店内点击商品，走出门后可原路返回',()=>{
  const {street,lines,home,camera}=fixture([{meta:demo,factory:()=>ctx=>{
    ctx.box(0,.5,-3,4,1,.88,0xb38059,{solid:true})
    const card=ctx.sign('咖啡',-.58,1.022,-2.548,.78,.22)
    ctx.interact(card,()=>ctx.say('咖啡已做好'))
  }}])
  camera.position.y=1.58+SIDEWALK
  function walk(x,z){
    assert.ok(street.canWalk(x,z),'被阻挡 '+x+','+z)
    camera.position.set(x,camera.position.y,z)
    street.frame(1,.016,camera,.9)
  }
  walk(0,5)
  for(let i=1;i<=160;i++)walk(i/10,5)
  for(let i=50;i>=0;i--)walk(16,i/10)
  assert.equal(street.lot,1)
  assert.ok(!street.canWalk(16,-3))
  camera.lookAt(16-.58,1.022+SIDEWALK,-2.548)
  camera.updateMatrixWorld()
  const picked=street.pick(camera)
  assert.ok(picked?.use)
  street.action(picked)
  assert.match(lines.at(-1),/咖啡/)
  street.mirrorPass(true)
  assert.equal(home.ground.visible,false)
  street.mirrorPass(false)
  assert.equal(home.ground.visible,true)
  for(let i=0;i<=50;i++)walk(16,i/10)
  for(let i=160;i>=0;i--)walk(i/10,5)
  assert.equal(street.lot,0)
  assert.equal(lotAt(SIDE/2),1)
  assert.ok(!street.canWalk(-8,5))
})

const demo={id:'demo',lot:1,indoor:[-2,-3,2,1],name:'测试店',author:'测试',apiVersion:1}
test('拦截阻塞入口、越界模型、不可用交互以及异步初始化',()=>{
  for(const create of [
    c=>{c.block(0,1,2,.3);c.box(0,1,1,2,1,.3,0xff0000)},
    c=>{c.box(6,1,0,2,2,2,0xff0000)},
    c=>{c.interact(new T.Mesh(),()=>{})},
    ()=>Promise.resolve({})
  ])assert.throws(()=>mountShop(demo,create,()=>{}),/demo/)
})

test('故障店被释放，隔壁店仍能更新，公共道路仍能走',t=>{
  const errors=t.mock.method(console,'error',()=>{})
  const log=[]
  const {street,camera}=fixture([1,2].map(n=>({meta:{...demo,id:'shop-'+n,lot:n},factory:()=>ctx=>{
    ctx.box(2,1,0,1,1,1,0,{solid:true})
    return {
      update(){if(n===1)throw Error('simulated shop failure');log.push(n)},
      dispose(){log.push(-n)}
    }
  }})))
  camera.position.set(16,1.6,4)
  street.frame(1,.015,camera,.8)
  street.frame(2,.015,camera,.8)
  assert.deepEqual(log,[-1,2,2])
  assert.equal(errors.mock.calls.length,1)
  assert.equal(street.canWalk(18,0),true)
  assert.equal(street.canWalk(34,0),false)
  assert.equal(street.canWalk(24,5),true)
})

test('墙后目标不可穿透点击，已卸载店铺的旧回调不会执行',()=>{
  let clicks=0
  const shop=mountShop(demo,ctx=>{
    ctx.block(-1,1,1,.1)
    const object=ctx.box(-1,1,0,.5,.5,.5,0xff0000)
    ctx.interact(object,()=>clicks++)
  },()=>{})
  const camera=new T.PerspectiveCamera(66,1,.035,50)
  camera.position.set(-1,SIDEWALK+1,2)
  camera.updateMatrixWorld()
  assert.equal(shop.pick(camera),null)
  camera.position.z=.8
  camera.updateMatrixWorld()
  const target=shop.pick(camera)
  target.use()
  shop.dispose()
  target.use()
  assert.equal(clicks,1)
})

test('地块切换只保留邻近场景，重新挂载可读到本店会话状态',()=>{
  const log=[]
  const entries=[1,2,3,4].map(n=>({meta:{...demo,id:'shop-'+n,lot:n},factory:()=>ctx=>{
    ctx.box(1,1,0,1,1,1,0)
    const visits=ctx.state.mounts=(ctx.state.mounts??0)+1
    log.push([n,visits])
    return {dispose(){log.push([n,'off'])}}
  }}))
  const {street,camera}=fixture(entries)
  for(const n of [1,2,3,4,3,2,1]){
    camera.position.x=n*SIDE
    street.frame(1,.016,camera,.7)
  }
  assert.deepEqual(log.filter(([n])=>n===1),[[1,1],[1,'off'],[1,2]])
  street.dispose()
  street.dispose()
  assert.equal(log.filter(([,visit])=>visit==='off').length,log.length/2)
})

test('模块引用仅限店内相对路径和 three',()=>{
  const folder=join(root,'shops','sample')
  for(const spec of ['three','three/addons/loaders/GLTFLoader.js','./logo.png','../helper.js'])
    assert.ok(importAllowed(folder,join(folder,'parts'),spec))
  for(const spec of ['../another/index.js','../../src/main.js','https://example.com/a.js','node:fs','/secret','three/addons/../src/a.js'])
    assert.ok(!importAllowed(folder,folder,spec))
})

test('独立网页包含店铺目录、无私有店员、可编译',async()=>{
  const {html,entries}=await compileTown()
  assert.ok(!html.includes('id="night-clerk"'))
  assert.ok(entries.every(({id})=>html.includes(id)))
  assert.equal(entries.length,shops.length)
  new Script(html.split('<script>')[1].split('</script>')[0])
})
