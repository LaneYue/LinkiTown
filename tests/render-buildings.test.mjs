import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {registerBuilding} from '../src/render/buildings.js'
import {createEnvironment} from '../src/render/environment.js'
import {createSunMap,sunLayer} from '../src/render/sun.js'
import {createStreet} from '../src/city/street.js'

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
