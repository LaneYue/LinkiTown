import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {registerBuilding} from '../src/render/buildings.js'
import {createEnvironment} from '../src/render/environment.js'
import {createSunMap,sunLayer} from '../src/render/sun.js'
import {createStreet} from '../src/city/street.js'
import {mountShop} from '../src/city/shop.js'
import {createShop as inariyu} from '../shops/inariyu/index.js'
import inariyuMeta from '../shops/inariyu/shop.json' with {type:'json'}
import {createShop as tsukimidori} from '../shops/tsukimidori/index.js'
import tsukimidoriMeta from '../shops/tsukimidori/shop.json' with {type:'json'}
import {createShop as komorebi} from '../shops/komorebi/index.js'
import komorebiMeta from '../shops/komorebi/shop.json' with {type:'json'}
import {createShop as motoazabu} from '../shops/motoazabu/index.js'
import motoazabuMeta from '../shops/motoazabu/shop.json' with {type:'json'}
import {createShop as xiaochao} from '../shops/riverside-xiaochao/index.js'
import xiaochaoMeta from '../shops/riverside-xiaochao/shop.json' with {type:'json'}

const wall=()=>new T.Mesh(new T.BoxGeometry(4,3,.2),new T.MeshBasicMaterial())
const casts=m=>m.layers.isEnabled(sunLayer)

test('旧建筑只收录静态壳体，尊重独立投射、接收和移动声明',()=>{
  const root=new T.Group(),slider=new T.Group()
  const [shell,glass,cutout,lamp,label,rail,receiver,door,moving]=Array.from({length:9},wall)
  glass.material.transparent=true
  cutout.material.alphaTest=.4
  lamp.material=new T.MeshStandardMaterial({emissive:0xffeecc})
  label.geometry=new T.PlaneGeometry(2,1)
  label.material.map=new T.Texture()
  shell.material=new T.ShaderMaterial()
  shell.material.map=new T.Texture()
  rail.userData.townShadow={cast:true,receive:false}
  rail.scale.setScalar(.05)
  receiver.userData.townShadow={cast:false,receive:true}
  slider.userData.moving=true
  slider.add(door)
  moving.userData.townShadow={cast:true,receive:true,dynamic:true}
  root.add(shell,glass,cutout,lamp,label,rail,receiver,slider,moving)
  assert.equal(registerBuilding(root,createEnvironment('day')),undefined)
  assert.ok(!casts(shell))
  const binding=registerBuilding(root,createEnvironment('day',{shadows:true}))
  assert.deepEqual([shell,glass,cutout,lamp,label,rail,receiver,door,moving].map(casts),
    [true,false,false,false,false,true,false,false,false])
  assert.equal(rail.receiveShadow,false)
  assert.equal(receiver.receiveShadow,true)
  assert.equal(moving.receiveShadow,true)
  binding.dispose()
  assert.ok(!casts(shell)&&!casts(rail))
  assert.equal(receiver.receiveShadow,false)
})

test('台地和四朝向投影在图内，转动视角复用，改建、增删与卸载只重烘一次',t=>{
  const environment=createEnvironment('day',{shadows:true})
  const scene=new T.Scene()
  const home={environment,glowMap:new T.Texture(),reflection:{texture:new T.Texture()},clock:{value:0}}
  let root,shell,count=0
  const meta={id:'test',lot:1,indoor:[-2,-3,2,1]}
  const street=createStreet(scene,home,[{meta,factory:()=>ctx=>{
    root=ctx.root
    shell=ctx.box(0,1.5,-2,4,3,.2,0xffffff)
  }}])
  t.after(street.dispose)
  const u=environment.uniforms
  const sun=createSunMap({getRenderTarget(){},setRenderTarget(){},render(){count++}},scene,u)
  t.after(sun.dispose)
  assert.ok(casts(shell))
  const view=new T.PerspectiveCamera()
  scene.add(view)
  for(let i=0;i<4;i++){
    root.parent.position.set(i%2?80:-16,[4.2,0,-2.4,4.2][i],i<2?-48:48)
    root.parent.rotation.y=i*Math.PI/2
    street.refreshBuilding(1)
    sun.bake()
    const point=shell.getWorldPosition(new T.Vector3()).applyMatrix4(u.uSunMatrix.value)
    assert.ok(point.toArray().every(v=>Math.abs(v)<.92))
    view.rotation.y+=1
    sun.bake()
    assert.equal(count,i+1)
  }
  const extra=wall()
  root.add(extra)
  sun.bake()
  assert.ok(casts(extra))
  root.remove(extra)
  sun.bake()
  assert.ok(!casts(extra))
  street.dispose()
  sun.bake()
  sun.bake()
  assert.equal(count,7)
  assert.ok(!casts(shell))
})

test('稲荷湯从街上或店内首次烘焙，进出休息区、浴室和借还伞都复用相同投影',t=>{
  const env=createEnvironment('day',{shadows:true})
  const scene=new T.Scene()
  let borrow
  const shop=mountShop(inariyuMeta,ctx=>inariyu({...ctx,interact(mesh,use,range){
    if(mesh.name==='貸し傘')borrow=use
    ctx.interact(mesh,use,range)
  }}),()=>{},{},undefined,{environment:env})
  scene.add(shop.root)
  const building=registerBuilding(shop.root,env)
  function visibleCasters(){
    const ids=[]
    scene.traverseVisible(node=>{if(node.isMesh&&casts(node))ids.push(node.id)})
    return ids
  }
  const bakes=[]
  const sun=createSunMap({getRenderTarget(){},setRenderTarget(){},render(){bakes.push(visibleCasters())}},scene,env.uniforms)
  t.after(()=>{sun.dispose();building.dispose();shop.dispose()})
  let time=0
  function visit(z){
    shop.update(time+=.016,.016,new T.Vector3(1.2,.159,z))
    const names=new Set()
    scene.traverseVisible(node=>{if(node.name)names.add(node.name)})
    assert.equal(names.has('冷蔵庫'),z<1.96&&z> -2.98)
    assert.equal(names.has('カラン · 坐洗淋浴'),z<.1&&z> -5.91)
    sun.bake()
    assert.deepEqual(visibleCasters(),bakes[0])
  }
  visit(3)
  assert.ok(bakes[0].length>0)
  visit(1)
  visit(-4)
  visit(3)
  assert.equal(bakes.length,1)
  sun.invalidate()
  visit(-1)
  visit(3)
  borrow()
  visit(3)
  borrow()
  visit(-1)
  assert.equal(bakes.length,2)
  assert.deepEqual(bakes[1],bakes[0])
})

test('祖先缩放参与尺寸判断，增删非投影道具不触发重烘，重挂不覆盖原始快照',()=>{
  const env=createEnvironment('day',{shadows:true})
  const scene=new T.Scene()
  const root=new T.Group()
  const enlarged=new T.Group();enlarged.scale.setScalar(2)
  const shrunk=new T.Group();shrunk.scale.setScalar(.5)
  const smallExpanded=new T.Mesh(new T.BoxGeometry(.4,.4,.4),new T.MeshBasicMaterial())
  const bigShrunk=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial())
  enlarged.add(smallExpanded)
  shrunk.add(bigShrunk)
  root.add(enlarged,shrunk)
  scene.add(root)
  const binding=registerBuilding(root,env)
  let count=0
  const sun=createSunMap({getRenderTarget(){},setRenderTarget(){},render(){count++}},scene,env.uniforms)
  sun.bake()
  assert.equal(count,1)
  assert.equal(casts(smallExpanded),true)
  assert.equal(casts(bigShrunk),false)
  // Adding and removing a tiny prop does not invalidate the sun map
  const cup=new T.Mesh(new T.BoxGeometry(.1,.1,.1),new T.MeshBasicMaterial())
  root.add(cup)
  sun.bake()
  assert.equal(count,1)
  root.remove(cup)
  sun.bake()
  assert.equal(count,1)
  // Reparenting an already-managed caster directly onto root preserves its original snapshot
  root.add(smallExpanded)
  binding.dispose()
  assert.equal(smallExpanded.castShadow,false)
  assert.equal(casts(smallExpanded),false)
  sun.dispose()
})

test('月見文庫、Sonder、元麻布与湘味小炒的动态部件不进入静态投影层',()=>{
  const env=createEnvironment('day',{shadows:true})
  const checks=[
    [tsukimidoriMeta,tsukimidori,['月見文庫 · 摊开的漫画']],
    [komorebiMeta,komorebi,['dispenser lift','soft-serve thread','sonder-fill','sonder-fill-2']],
    [motoazabuMeta,motoazabu,['panels','shutter','spray']],
    [xiaochaoMeta,xiaochao,['Chef','Tossing wok','Long-handled wok spatula','Rolled sleeve','Forearm']]
  ]
  for(const [meta,factory,dynamicNames] of checks){
    const shop=mountShop(meta,factory,()=>{},{},undefined,{environment:env})
    const binding=registerBuilding(shop.root,env)
    let matched=0
    for(const name of dynamicNames){
      shop.root.traverse(node=>{
        if(node.name!==name)return
        matched++
        node.traverse(part=>{
          if(part.isMesh)assert.equal(casts(part),false,`${meta.id}:${name} should not cast static shadow`)
        })
      })
    }
    assert.ok(matched>=dynamicNames.length,`${meta.id} missing dynamic targets`)
    binding.dispose()
    shop.dispose()
  }
})
