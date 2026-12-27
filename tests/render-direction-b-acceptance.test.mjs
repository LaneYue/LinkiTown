import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {join} from 'node:path'
import {createEnvironment,updateRain} from '../src/render/environment.js'
import {createSunMap,sunLayer} from '../src/render/sun.js'
import {mountShop} from '../src/city/shop.js'
import {createStreet} from '../src/city/street.js'
import {createLayout} from '../src/city/layout.js'
import {SLOTS} from '../src/city/town-plan.js'
import {discoverShops} from '../scripts/catalog.mjs'
import {compileShop,compileTown,root} from '../scripts/build.mjs'

const shopEntries=await discoverShops(join(root,'shops'))
async function loadShopFactory(id){
  const meta=shopEntries.find(e=>e.id===id)
  assert.ok(meta,'找不到店铺 '+id)
  const source=await compileShop(meta)
  const {createShop}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
  return {meta,createShop}
}

test('经典雨夜的窗珠随雨量向前流动，切至雨后停在原位，恢复降雨不跳帧',async t=>{
  const env=createEnvironment('classic',{live:true})
  const panes=[]
  for(const id of ['komorebi','amaniwa','riverside-xiaochao']){
    const {meta,createShop}=await loadShopFactory(id)
    const shop=mountShop(meta,createShop,()=>{},{},undefined,{environment:env})
    t.after(shop.dispose)
    let clock
    shop.root.traverse(node=>{
      const material=node.material
      if(material?.transparent&&material.fragmentShader?.includes('rainTime'))clock=material.uniforms.rainTime
    })
    assert.ok(clock,id+' 的玻璃应使用累计雨量')
    panes.push({shop,clock})
  }
  const dt=1/60
  let elapsed=0
  for(const [id,time] of [['classic',38],['classic',44],['classic',1200],['classic',1200+dt],
    ['after',1201],['night',1202],['rain',1203]]){
    env.select(id)
    elapsed+=updateRain(env,time,dt)*dt
    for(const {shop,clock} of panes){
      shop.update(time,dt,null)
      assert.equal(clock.value,elapsed)
    }
  }
})

test('P1-1: Sonder 完整迁移后响应主光与阴影，玻璃与电动移门不固化进静态投影，经典与低画质可兼容',async()=>{
  const {meta,createShop}=await loadShopFactory('komorebi')
  const env=createEnvironment('day',{shadows:true})
  const depthTex=new T.DepthTexture(32,32,T.UnsignedIntType)
  let depthDisposed=0
  depthTex.addEventListener('dispose',()=>depthDisposed++)
  env.uniforms.uSunDepth.value=depthTex
  env.uniforms.uShadowTexel.value=1/32

  const shop=mountShop(meta,createShop,()=>{},{},undefined,{environment:env})
  const shellOpaque=shop.root.getObjectByName('Sonder / stone, oak, awning & planted steps')
  const shellGlass=shop.root.getObjectByName('Sonder / glazing & droplets')
  const doorLeft=shop.root.getObjectByName('Sonder / outer slider · left')
  const cakeMenu=shop.root.getObjectByName('sonder-cake-menu')
  assert.ok(shellOpaque&&shellGlass&&doorLeft&&cakeMenu)

  // 外墙/雨篷/招牌主体接入共享光照与静态投影
  assert.equal(shellOpaque.material.defines.TOWN_LIGHTING,1)
  assert.equal(shellOpaque.material.defines.TOWN_SHADOWS,1)
  assert.equal(shellOpaque.layers.isEnabled(sunLayer),true)
  assert.equal(shellOpaque.castShadow,true)
  assert.equal(shellOpaque.receiveShadow,true)

  // 玻璃与移动门扇排除静态投影
  assert.equal(shellGlass.layers.isEnabled(sunLayer),false)
  assert.equal(shellGlass.castShadow,false)
  doorLeft.traverse(node=>{
    if(!node.isMesh)return
    assert.equal(node.layers.isEnabled(sunLayer),false,'移门不得加入静态投影层')
    assert.equal(node.userData.townShadow?.dynamic,true)
  })

  // 灯箱/价牌采用公共自发光材质
  assert.equal(cakeMenu.material.defines.TOWN_EMISSIVE,1)
  assert.equal(cakeMenu.layers.isEnabled(sunLayer),false)

  // 主光转角实时同步
  const sun0=shellOpaque.material.uniforms.uSun.value.clone()
  env.turnSun(160)
  assert.ok(sun0.distanceTo(shellOpaque.material.uniforms.uSun.value)>.8)

  // 卸载店铺不破坏宿主阴影深度纹理
  shop.dispose()
  assert.equal(depthDisposed,0)
  assert.equal(shop.root.children.length,0)

  // 验证 Sonder 外壳与室内着色器天窗补光不存在反序 smoothstep(edge0 >= edge1)
  const checkShaderSmoothstep=(source,label)=>{
    for(const match of source.matchAll(/smoothstep\(\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,/g)){
      const a=Number(match[1]),b=Number(match[2])
      assert.ok(a<b,`${label} 存在反序 smoothstep(${a}, ${b}, ...)`)
    }
  }
  const lowEnv=createEnvironment('rain',{shadows:false})
  const lowShop=mountShop(meta,createShop,()=>{},{},undefined,{environment:lowEnv})
  const lowOpaque=lowShop.root.getObjectByName('Sonder / stone, oak, awning & planted steps')
  checkShaderSmoothstep(lowOpaque.material.fragmentShader,'Sonder shell')
  const interiorMesh=lowShop.root.children.find(n=>n.isMesh&&n.material?.fragmentShader?.includes('winOpen'))
  assert.ok(interiorMesh,'未找到 Sonder 室内材质网格')
  checkShaderSmoothstep(interiorMesh.material.fragmentShader,'Sonder interior')
  assert.equal(lowOpaque.material.defines.TOWN_SHADOWS,undefined)
  assert.equal(lowOpaque.material.uniforms.uSunDepth,undefined)
  assert.equal(lowOpaque.layers.isEnabled(sunLayer),false)
  lowShop.dispose()
  depthTex.dispose()
})

test('P0-1/P3-2: 固定光向下先烘焙再因异常移除店铺，下一帧重新烘焙且不再包含已移除店铺',t=>{
  t.mock.method(console,'error',()=>{})
  const env=createEnvironment('day',{shadows:true})
  const scene=new T.Scene()
  const home={
    environment:env,ground:new T.Group(),town:new T.Group(),city:new T.Group(),
    glowMap:new T.Texture(),reflection:{texture:new T.Texture()},riverReflection:{texture:new T.Texture()},
    clock:{value:0},store:{announce(){}}
  }
  scene.add(home.ground,home.town)

  let failFirst=false
  const catalog=[1,2].map(lot=>({
    meta:{apiVersion:1,id:'shadow-shop-'+lot,lot,name:'阴影店 '+lot,author:'测试',indoor:[-3,-3,3,1]},
    factory:()=>ctx=>{
      const wall=ctx.box(0,1.2,-3,2.4,2.4,.3,0x9fa3a8,{surface:'stone',solid:true})
      wall.name='caster-wall-'+lot
      return {
        update(){
          if(lot===1&&failFirst)throw Error('simulated runtime failure')
        }
      }
    }
  }))

  const street=createStreet(scene,home,catalog,'shadow-shop-1')
  const bakedSnapshots=[]
  let target=null
  const sun=createSunMap({
    getRenderTarget:()=>target,
    setRenderTarget:t=>{target=t},
    render(s,cam){
      const casters=[]
      s.traverse(node=>{
        if((node.isMesh||node.isInstancedMesh)&&node.visible&&node.layers.test(cam.layers)&&node.name.startsWith('caster-wall-')){
          casters.push(node.name)
        }
      })
      bakedSnapshots.push(casters.sort())
    }
  },scene,env.uniforms)

  const cam=new T.PerspectiveCamera(66,16/9,.035,100)
  cam.position.set(16,1.6,5)
  cam.updateMatrixWorld()

  // 第 1 帧：初始烘焙包含两家店
  street.frame(1,.016,cam,0)
  sun.bake()
  assert.equal(bakedSnapshots.length,1)
  assert.deepEqual(bakedSnapshots[0],['caster-wall-1','caster-wall-2'])

  // 第 2 帧：固定光向、相机转动，不重复烘焙
  cam.position.set(20,1.6,6)
  cam.updateMatrixWorld()
  street.frame(1.5,.016,cam,0)
  sun.bake()
  assert.equal(bakedSnapshots.length,1)

  // 第 3 帧：固定光向下，shop-1 更新异常触发 failed -> removeTenant，下一帧立即重烘焙且不包含 shop-1
  failFirst=true
  street.frame(2,.016,cam,0)
  sun.bake()
  assert.equal(bakedSnapshots.length,2)
  assert.deepEqual(bakedSnapshots[1],['caster-wall-2'])

  // 第 4 帧：固定光向继续保持缓存不重复烘焙
  street.frame(2.5,.016,cam,0)
  sun.bake()
  assert.equal(bakedSnapshots.length,2)

  sun.dispose()
  street.dispose()
})

test('P1-1: 片面堂（北向异构实现）复用公共材质接口，外墙/金属檐受光投影、发光字与双移门规则正确',async()=>{
  const {meta,createShop}=await loadShopFactory('katamen')
  const env=createEnvironment('day',{shadows:true})
  const shop=mountShop(meta,createShop,()=>{},{},undefined,{environment:env})

  const extConcrete=shop.root.getObjectByName('Exterior fair-faced concrete')
  const extMetal=shop.root.getObjectByName('Exterior steel brow and frames')
  const signage=shop.root.getObjectByName('Soft-grid luminaires and fixed letters')
  const glazing=shop.root.getObjectByName('Thin neutral storefront glazing')
  const outerSlider=shop.root.getObjectByName('Outer rain door / left slider')
  const innerSlider=shop.root.getObjectByName('Inner acoustic door / left slider')
  assert.ok(extConcrete&&extMetal&&signage&&glazing&&outerSlider&&innerSlider)

  assert.equal(extConcrete.material.defines.TOWN_LIGHTING,1)
  assert.equal(extConcrete.material.defines.TOWN_SHADOWS,1)
  assert.ok(extConcrete.geometry.getAttribute('normal'))
  assert.equal(extConcrete.layers.isEnabled(sunLayer),true)

  assert.equal(extMetal.material.defines.TOWN_LIGHTING,1)
  assert.equal(extMetal.material.uniforms.uMetalness.value,.72)
  assert.equal(extMetal.layers.isEnabled(sunLayer),true)

  assert.equal(signage.material.defines.TOWN_EMISSIVE,1)
  assert.equal(signage.layers.isEnabled(sunLayer),false)
  assert.equal(glazing.material.defines.TOWN_GLASS,1)
  assert.equal(glazing.layers.isEnabled(sunLayer),false)

  for(const slider of [outerSlider,innerSlider]){
    slider.traverse(node=>{
      if(!node.isMesh)return
      assert.equal(node.layers.isEnabled(sunLayer),false,'片面堂滑门不得加入静态投影层')
      assert.equal(node.userData.townShadow?.dynamic,true)
    })
  }
  shop.dispose()
})

test('P3-2: 27 满铺四天气切换、店铺卸载无残影及低画质回退验证',()=>{
  const slots=SLOTS.filter(s=>!s.reserved&&s.id!=='main-n0')
  const catalog=slots.map((slot,idx)=>({
    meta:{
      apiVersion:1,id:'full-shop-'+idx,lot:idx+1,slot:slot.id,
      name:'满铺验证 '+idx,author:'测试',indoor:[-4,-4,4,1]
    },
    factory:()=>ctx=>{
      // 混合使用公共受光方块、实例合批与自定义 Shader 墙
      ctx.box(-2.4,1.2,-3,1.6,2.4,.28,0x9fa3a8,{surface:'stone',solid:true})
      ctx.box(2.4,1.2,-3,1.6,2.4,.28,0x855a3c,{surface:'wood',solid:true})
      ctx.box(0,2.55,-3,6.4,.22,.6,0x66707a,{surface:'metal'})
      ctx.sign('满铺 '+idx,0,2.9,-2.65,1.8,.42,{surface:'emissive'})
      const batch=ctx.batches({casts:true,receives:true})
      const add=batch.add(new T.BoxGeometry(1,1,1))
      add(-3.5,.5,-.5,.4,1,.4,0x86231c,0,0,0,'lacquer')
      add(3.5,.5,-.5,.4,1,.4,0x3f6e49,0,0,0,'foliage')
      batch.finish()
    }
  }))
  assert.ok(catalog.length>=20,'应覆盖全部可认领满铺槽位')

  for(const shadows of [true,false]){
    const env=createEnvironment('day',{shadows})
    const depthTex=new T.DepthTexture(32,32,T.UnsignedIntType)
    let depthDisposed=0
    depthTex.addEventListener('dispose',()=>depthDisposed++)
    if(shadows){env.uniforms.uSunDepth.value=depthTex;env.uniforms.uShadowTexel.value=1/32}

    const scene=new T.Scene()
    const home={
      environment:env,ground:new T.Group(),town:new T.Group(),city:new T.Group(),
      glowMap:new T.Texture(),reflection:{texture:new T.Texture()},riverReflection:{texture:new T.Texture()},
      clock:{value:0},store:{announce(){}}
    }
    scene.add(home.ground,home.town)
    const layout=createLayout(catalog,{terraced:true})
    const street=createStreet(scene,home,catalog,catalog[0].meta.id,undefined,layout)
    const cam=new T.PerspectiveCamera(66,16/9,.035,200)
    cam.position.set(16,1.6,4)
    cam.updateMatrixWorld()

    // 四种天气预设切换并驱动帧更新，无报错
    for(const preset of ['day','night','after','rain']){
      env.select(preset)
      env.turnSun(preset==='day'?45:0)
      street.frame(1,.016,cam,env.uniforms.uPrecipitation.value)
    }
    street.dispose()
    // 卸载后所有店铺与街区节点全部清理，且未释放宿主阴影纹理
    assert.equal(depthDisposed,0)
    assert.equal(scene.children.filter(c=>c!==home.ground&&c!==home.town).length,0)
    depthTex.dispose()
  }
})

test('P3-2: 单文件与分包构建均成功且不包含渲染观察试验台代码',async()=>{
  const single=await compileTown({split:false,study:false})
  assert.ok(single.html.length>100000)
  assert.ok(!single.html.includes('Study / Direction B Material & NPR Lab'))
  assert.ok(!single.html.includes('月见坂 · 渲染观察'))

  const split=await compileTown({split:true,study:false})
  assert.ok(split.html.includes('./assets/app.js'))
  assert.ok(split.files.some(f=>f.path==='assets/app.js'))
  const allSplitText=split.html+split.files.map(f=>f.contents).join('\n')
  assert.ok(!allSplitText.includes('Study / Direction B Material & NPR Lab'))
  assert.ok(!allSplitText.includes('月见坂 · 渲染观察'))
})
