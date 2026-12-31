import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createPipeline} from '../src/render/pipeline.js'
import {film,filmTarget} from '../src/render/film.js'
import {createEnvironment} from '../src/render/environment.js'
import {compactMirror} from '../src/render/mirror-lod.js'

function fixture(environment){
  const scene=new T.Scene()
  scene.fog=new T.FogExp2()
  const view=new T.PerspectiveCamera()
  const home={environment,city:new T.Mesh(),mirror:view.clone(),mirrorY:{value:0},
    reflection:new T.WebGLRenderTarget(),riverReflection:new T.WebGLRenderTarget()}
  if(environment)home.city.material.uniforms={windows:{value:new T.Texture()}}
  const events=[],planes=[new T.Plane()]
  let active=null
  const renderer={
    clippingPlanes:planes,getRenderTarget:()=>active,setRenderTarget:t=>{active=t},
    setPixelRatio(){},setSize(){},getDrawingBufferSize:s=>s.set(720,480),
    getClearAlpha:()=>1,getPixelRatio:()=>1,
    render(obj,cam){
      if(cam===home.mirror)events.push(active===home.reflection?'street':'river')
      else events.push(obj===scene?'world':'film')
    }
  }
  const street={
    mirrorPass:enabled=>events.push(enabled?'hide':'restore'),
    setReflectionMode:m=>events.push(m.mirrorY)
  }
  const pipeline=createPipeline({renderer,scene,home,street})
  const frame={view,ms:0,dt:.02,walking:true,groundY:4.225,flash:0,inspecting:false,aim:()=>events.push('aim')}
  return {frame,home,scene,renderer,pipeline,events,planes}
}

test('静止视角仅节流镜面，相机移动、传送和调整窗口立即更新',()=>{
  const {pipeline,frame,home,events}=fixture()
  pipeline.render(frame)
  assert.deepEqual(events.splice(0),['hide','street',4.2,'restore','aim','world','film'])
  pipeline.render({...frame,ms:60})
  assert.deepEqual(events.splice(0),['aim','world','film'])
  frame.view.position.x=1
  pipeline.render({...frame,ms:64,groundY:0})
  assert.ok(home.mirrorY.value>0&&home.mirrorY.value<4.2)
  assert.equal(events.splice(0)[1],'street')
  pipeline.invalidate()
  pipeline.render({...frame,ms:65,groundY:-2.4})
  assert.equal(home.mirrorY.value,-2.4)
  events.length=0
  pipeline.resize(1800,1200,1)
  pipeline.render({...frame,ms:66,walking:false})
  assert.deepEqual(events,['hide','street','river',0,'restore','world','film'])
  assert.deepEqual([home.reflection.width,home.riverReflection.width],[960,576])
  events.length=0
  pipeline.render({...frame,ms:220,inspecting:true})
  assert.deepEqual(events,['aim','world','film'])
  let disposed=0
  for(const t of [home.reflection,home.riverReflection])t.addEventListener('dispose',()=>disposed++)
  pipeline.dispose()
  assert.equal(disposed,2)
})

test('竖屏拉高全景时保持街区能见度，步行恢复天气雾',t=>{
  const env=createEnvironment('day')
  const {pipeline,scene,frame}=fixture(env)
  t.after(pipeline.dispose)
  for(const y of [100,250])for(const walking of [true,false]){
    frame.view.position.y=y
    pipeline.render({...frame,walking})
    assert.ok(Math.abs(scene.fog.density*y-.22)<1e-6)
  }
  frame.view.position.y=1.7
  pipeline.render(frame)
  assert.equal(scene.fog.density,env.profile.density)
})

test('干燥主街跳过湿地镜面，河堤仍能反射，转雨不沿用干燥缓存',()=>{
  const env=createEnvironment('day')
  const {pipeline,frame,events}=fixture(env)
  pipeline.render(frame)
  assert.ok(!events.includes('street'))
  env.select('rain')
  pipeline.render({...frame,ms:1})
  assert.ok(events.splice(0).includes('street'))
  env.select('night')
  pipeline.render({...frame,ms:2,groundY:-2.395})
  assert.ok(events.splice(0).includes('street'))
  pipeline.invalidate()
  pipeline.render({...frame,ms:3,walking:false})
  assert.ok(events.includes('river')&&!events.includes('street'))
})

test('查看商品时切入湿天气只补绘一次街面倒影',t=>{
  const env=createEnvironment('day',{live:true})
  const {pipeline,frame,events}=fixture(env)
  t.after(pipeline.dispose)
  pipeline.render(frame)
  for(const [preset,ms,expected] of [['night',10,0],['rain',20,1],['rain',250,0],['after',260,1]]){
    env.select(preset)
    pipeline.render({...frame,inspecting:true,ms})
    assert.equal(events.splice(0).filter(e=>e==='street').length,expected,preset+' '+ms)
  }
})

test('镜面绘制错误不泄露裁切平面、可见性或离屏目标，下帧可重试',()=>{
  const {renderer,pipeline,frame,planes,events}=fixture()
  const output=new T.WebGLRenderTarget()
  renderer.setRenderTarget(output)
  const original=renderer.render
  renderer.render=()=>{throw Error('镜面错误')}
  assert.throws(()=>pipeline.render(frame),/镜面错误/)
  assert.deepEqual(events,['hide','restore'])
  assert.equal(renderer.getRenderTarget(),output)
  assert.equal(renderer.clippingPlanes,planes)
  renderer.render=original
  pipeline.render(frame)
  assert.ok(events.includes('street'))
  assert.equal(renderer.getRenderTarget(),output)
  pipeline.dispose()
})

test('桥上和岸边按实际水高取一次镜像，离开河岸平滑回到街面',()=>{
  const {frame,pipeline,events,home}=fixture(createEnvironment('rain'))
  frame.view.position.set(-3,1.62,29.1)
  pipeline.render({...frame,groundY:0})
  assert.equal(home.mirrorY.value,-3.4)
  assert.equal(home.mirror.position.y,2*(-3.4)-1.62)
  assert.equal(events.filter(k=>k==='street').length,1)
  assert.ok(!events.includes('river'))
  frame.view.position.set(-3,1.62,19.4)
  pipeline.render({...frame,ms:18,groundY:0})
  assert.ok(-3.4<home.mirrorY.value&&home.mirrorY.value<0)
  pipeline.invalidate()
  frame.view.position.set(8,-.81,36.1)
  pipeline.render({...frame,ms:21,groundY:-2.395})
  assert.equal(home.mirrorY.value,-3.4)
})

test('兼容路径保留 RGBA8，高动态范围使用独立深度，按设备限制抗锯齿采样',()=>{
  function target(supported,requested=true){
    return filmTarget({extensions:{has:()=>supported},getContext:()=>({
      getInternalformatParameter:()=>new Int32Array([8,2])
    })},requested)
  }
  for(const t of [target(false),target(true,false)]){
    assert.equal(t.texture.type,T.UnsignedByteType)
    assert.equal(t.samples,4)
    assert.equal(t.depthTexture,null)
  }
  const t=target(true)
  assert.equal(t.texture.type,T.HalfFloatType)
  assert.equal(t.samples,2)
  assert.ok(t.depthTexture.isDepthTexture)
  assert.equal(t.texture.generateMipmaps,true)
})

test('经典雨夜按需解析接触阴影，保持原有颜色格式和商品检查通道',()=>{
  const {renderer,scene,frame}=fixture()
  let uniforms
  renderer.render=node=>{if(node.isMesh)uniforms=node.material.uniforms}
  for(const classicContact of [true,false]){
    const output=film(renderer,{classicContact})
    output(scene,frame.view,false,0,null)
    assert.equal(uniforms.picture.value.type,T.UnsignedByteType)
    assert.equal(Boolean(uniforms.sceneDepth.value),classicContact)
    output(scene,frame.view,true,0,null)
    assert.equal(uniforms.focus.value,1)
    output.dispose()
  }
})

test('主场景异常时移除交互遮罩并恢复透明度',()=>{
  const {renderer,scene,frame}=fixture()
  let alpha=.25
  renderer.getClearAlpha=()=>alpha
  renderer.setClearAlpha=v=>{alpha=v}
  renderer.render=()=>{throw Error('主画面错误')}
  const output=film(renderer)
  const obj=new T.Group()
  obj.add(new T.Mesh(new T.BoxGeometry()))
  assert.throws(()=>output(scene,frame.view,false,0,obj),/主画面错误/)
  assert.equal(renderer.getRenderTarget(),null)
  assert.equal(alpha,.25)
  assert.equal(scene.children.length,0)
  output.dispose()
})

test('低画质远景雾使用机位矩阵，无需额外的深度纹理',()=>{
  const {renderer,scene,frame}=fixture()
  let uniforms
  renderer.render=node=>{if(node.isMesh)uniforms=node.material.uniforms}
  const output=film(renderer,{environment:createEnvironment('day')})
  output(scene,frame.view,false,0,null)
  assert.equal(uniforms.eyeWorld.value,frame.view.matrixWorld)
  assert.equal(uniforms.invProjection.value,frame.view.projectionMatrixInverse)
  assert.ok(!uniforms.sceneDepth.value)
  output.dispose()
})

test('实验景深默认关闭，合成读取独立场景深度与当前机位矩阵，检查物品仍走原遮罩',()=>{
  const environment=createEnvironment('day')
  const {renderer,scene,frame}=fixture()
  renderer.extensions={has:()=>true}
  renderer.getContext=()=>({getInternalformatParameter:()=>[4]})
  let uniforms
  renderer.render=node=>{if(node.isMesh)uniforms=node.material.uniforms}
  const output=film(renderer,{environment,hdr:true})
  output(scene,frame.view,false,0,null)
  assert.equal(uniforms.uFocusMetres.value,0)
  assert.equal(uniforms.eyeWorld.value,frame.view.matrixWorld)
  assert.equal(uniforms.invProjection.value,frame.view.projectionMatrixInverse)
  assert.ok(uniforms.sceneDepth.value.isDepthTexture)
  assert.notEqual(uniforms.picture.value,uniforms.sceneDepth.value)
  environment.uniforms.uFocusMetres.value=2.6
  output(scene,frame.view,true,0,null)
  assert.equal(uniforms.focus.value,1)
  assert.equal(uniforms.uFocusMetres.value,2.6)
  output.dispose()
})

test('低画质镜面只剔除远处细小零件，异常后恢复可见性与场景回调',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(66,16/9,.035,150)
  const make=(w,z)=>{
    const mesh=new T.Mesh(new T.BoxGeometry(w,w,w))
    mesh.position.z=z
    scene.add(mesh)
    return mesh
  }
  const far=make(.08,-24),near=make(.08,-3),sign=make(2,-24),invisible=make(.05,-20)
  invisible.visible=false
  let before=0
  const callback=scene.onBeforeRender=()=>before++
  const render=compactMirror({render(s,c){
    s.updateMatrixWorld()
    c.updateMatrixWorld()
    s.onBeforeRender(this,s,c)
    assert.equal(far.visible,false)
    assert.equal(near.visible,true)
    assert.equal(sign.visible,true)
    throw Error('镜面失败')
  }},scene,camera)
  assert.throws(()=>render(324),/镜面失败/)
  assert.ok(far.visible&&near.visible&&sign.visible)
  assert.equal(invisible.visible,false)
  assert.equal(scene.onBeforeRender,callback)
  assert.equal(before,1)
  const {pipeline,home}=fixture(createEnvironment('rain'))
  pipeline.resize(1920,1080,2)
  assert.deepEqual([home.reflection.width,home.reflection.height],[576,324])
})

test('webglcontextrestored 触发镜面缓存失效并在 dispose 时解绑监听器',()=>{
  const listeners=new Map()
  const domElement={
    addEventListener(type,fn){listeners.set(type,fn)},
    removeEventListener(type,fn){if(listeners.get(type)===fn)listeners.delete(type)}
  }
  const env=createEnvironment('rain')
  const {renderer,scene,home,frame,events}=fixture(env)
  renderer.domElement=domElement
  const pipeline=createPipeline({renderer,scene,home,street:{
    mirrorPass:enabled=>events.push(enabled?'hide':'restore'),
    setReflectionMode:m=>events.push(m.mirrorY)
  }})
  assert.ok(listeners.has('webglcontextrestored'))
  pipeline.render(frame)
  events.length=0
  // Within 84ms and static camera -> throttled
  pipeline.render({...frame,ms:20})
  assert.ok(!events.includes('street'))
  // After webglcontextrestored -> immediately re-renders mirror even within 84ms
  listeners.get('webglcontextrestored')()
  pipeline.render({...frame,ms:30})
  assert.ok(events.includes('street'))
  pipeline.dispose()
  assert.equal(listeners.has('webglcontextrestored'),false)
})
