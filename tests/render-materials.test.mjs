import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createEnvironment} from '../src/render/environment.js'
import {sunLayer} from '../src/render/sun.js'
import {MATERIAL_CATEGORIES,MATERIAL_PRESETS,resolveFinishId,resolveMaterialOptions} from '../src/render/materials.js'
import {setNprSpecularEnabled} from '../src/render/shop-lighting.js'
import {mountShop,SIDEWALK} from '../src/city/shop.js'

const demo={id:'mat-demo',lot:1,indoor:[-4,-4,4,1],name:'材质试验店',author:'测试',apiVersion:1}

test('P0-2: ctx.box 保留旧签名与默认顶点预着色，显式受光模式分离固有色/法线并保持碰撞拾取',()=>{
  const env=createEnvironment('day',{shadows:true})
  let legacyBox,stoneWall,woodBeam,metalRail,lightBox,pickedCount=0
  const shop=mountShop(demo,ctx=>{
    // 旧签名：完全保留旧版顶点色预着色与 MeshBasicMaterial
    legacyBox=ctx.box(-3.2,1,-3,1,2,.4,0x8899aa,{solid:true})
    // 同一组方块分别构造石墙、木梁、金属栏杆和灯箱
    stoneWall=ctx.box(-1.5,1,-3,1.2,2,.3,0x9fa3a8,{surface:'stone',solid:true})
    woodBeam=ctx.box(0,2.3,-3,4.2,.24,.24,0x8a5b38,{surface:'wood'})
    metalRail=ctx.box(1.6,.55,-3,1.1,1.1,.08,0x6e7680,{surface:'metal',roughness:.22,metalness:.92})
    const tex=new T.DataTexture(new Uint8Array([255,240,204,255]),1,1,T.RGBAFormat)
    lightBox=ctx.box(3.2,1.2,-3,1.1,.6,.16,0xffffff,{surface:'emissive',map:tex,colorSpace:'srgb',emissiveIntensity:.95})
    ctx.interact(lightBox,()=>pickedCount++)
  },()=>{},{},undefined,{environment:env})

  // 旧方块保持 MeshBasicMaterial + 顶点预着色
  assert.ok(legacyBox.material.isMeshBasicMaterial)
  assert.ok(legacyBox.geometry.getAttribute('color'))

  // 受光方块不含旧版顶点预着色，具有法线，使用 ShaderMaterial
  for(const mesh of [stoneWall,woodBeam,metalRail,lightBox]){
    assert.equal(mesh.geometry.getAttribute('color'),undefined)
    assert.ok(mesh.geometry.getAttribute('normal'))
    assert.ok(mesh.material.isShaderMaterial)
    assert.equal(mesh.material.defines.TOWN_LIGHTING,1)
  }

  // 阴影与光学参数按材质区分
  assert.equal(stoneWall.castShadow,true)
  assert.equal(stoneWall.receiveShadow,true)
  assert.equal(stoneWall.layers.isEnabled(sunLayer),true)
  assert.equal(stoneWall.material.defines.TOWN_SHADOWS,1)

  assert.equal(metalRail.material.uniforms.uMetalness.value,.92)
  assert.equal(metalRail.material.uniforms.uRoughness.value,.22)
  assert.equal(woodBeam.material.uniforms.uRoughness.value,MATERIAL_PRESETS.wood.roughness)

  // 灯箱：自发光、贴图按 sRGB 解析、不投射不接收静态阴影
  assert.equal(lightBox.material.defines.TOWN_EMISSIVE,1)
  assert.equal(lightBox.material.defines.TOWN_SHADOWS,undefined)
  assert.equal(lightBox.material.map.colorSpace,T.SRGBColorSpace)
  assert.equal(lightBox.castShadow,false)
  assert.equal(lightBox.layers.isEnabled(sunLayer),false)

  // 旋转主光后 uniform 实时同步且不重建几何
  const beforeSun=stoneWall.material.uniforms.uSun.value.clone()
  env.turnSun(110)
  const afterSun=stoneWall.material.uniforms.uSun.value.clone()
  assert.ok(beforeSun.distanceTo(afterSun)>.5)

  // 碰撞和拾取行为保持不变
  assert.equal(shop.accessible(-3.2,-3),false)
  assert.equal(shop.accessible(-1.5,-3),false)
  const cam=new T.PerspectiveCamera(66,1,.035,50)
  cam.position.set(3.2,SIDEWALK+1.2,-1.2)
  cam.lookAt(3.2,SIDEWALK+1.2,-3)
  cam.updateMatrixWorld()
  const hit=shop.pick(cam)
  assert.ok(hit)
  hit.use()
  assert.equal(pickedCount,1)

  // 经典模式回退：不传 environment 时仍能正常构建并渲染
  const classicShop=mountShop(demo,ctx=>{
    const m=ctx.box(-1.5,1,-3,1.2,2,.3,0x9fa3a8,{surface:'stone',solid:true})
    assert.ok(m.material.isMeshBasicMaterial)
    assert.equal(m.geometry.getAttribute('color'),undefined)
  },()=>{})
  classicShop.dispose()
  shop.dispose()
})

test('P0-2: ctx.box({surface:"glass"}) 未显式传 opacity 时保留玻璃默认透明度 0.32（实验与经典一致）',()=>{
  const env=createEnvironment('day',{shadows:true})
  let litGlass,litOverride,legacyDefault
  const litShop=mountShop(demo,ctx=>{
    litGlass=ctx.box(-1.2,1.2,-2,1.4,2,.06,0xb8d4e0,{surface:'glass'})
    litOverride=ctx.box(1.2,1.2,-2,1.4,2,.06,0xb8d4e0,{surface:'glass',opacity:.6})
    legacyDefault=ctx.box(-3,1,-3,.8,2,.2,0x8899aa)
  },()=>{},{},undefined,{environment:env})

  assert.equal(litGlass.material.defines.TOWN_GLASS,1)
  assert.equal(litGlass.material.transparent,true)
  assert.equal(litGlass.material.depthWrite,false)
  assert.equal(litGlass.material.uniforms.uOpacity.value,MATERIAL_PRESETS.glass.opacity)
  assert.equal(litGlass.castShadow,false)
  assert.equal(litGlass.layers.isEnabled(sunLayer),false)
  assert.equal(litOverride.material.uniforms.uOpacity.value,.6)
  assert.equal(legacyDefault.material.opacity,1)
  assert.equal(legacyDefault.material.transparent,false)
  assert.equal(legacyDefault.material.depthWrite,true)
  litShop.dispose()

  let classicGlass,classicOverride
  const classicShop=mountShop(demo,ctx=>{
    classicGlass=ctx.box(-1.2,1.2,-2,1.4,2,.06,0xb8d4e0,{surface:'glass'})
    classicOverride=ctx.box(1.2,1.2,-2,1.4,2,.06,0xb8d4e0,{surface:'glass',opacity:.6})
  },()=>{})
  assert.ok(classicGlass.material.isMeshBasicMaterial)
  assert.equal(classicGlass.material.transparent,true)
  assert.equal(classicGlass.material.depthWrite,false)
  assert.equal(classicGlass.material.opacity,MATERIAL_PRESETS.glass.opacity)
  assert.equal(classicOverride.material.opacity,.6)
  classicShop.dispose()
})

test('P0-2: 颜色空间、纹理与自定义 Mesh 材质覆盖校验',()=>{
  const srgbTex=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1)
  const linearTex=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1)
  const env=createEnvironment('day',{shadows:false})
  const shop=mountShop(demo,ctx=>{
    const srgbMat=ctx.material({surface:'wood',map:srgbTex,colorSpace:'srgb'})
    const linearMat=ctx.material({surface:'metal',map:linearTex,colorSpace:'linear',roughness:.35,metalness:.75})
    assert.equal(srgbTex.colorSpace,T.SRGBColorSpace)
    assert.equal(linearTex.colorSpace,T.NoColorSpace)
    assert.equal(srgbMat.defines.TOWN_SHADOWS,undefined)
    assert.equal(linearMat.uniforms.uSunDepth,undefined)
    assert.equal(linearMat.uniforms.uRoughness.value,.35)
    assert.equal(linearMat.uniforms.uMetalness.value,.75)
    const mesh=new T.Mesh(new T.CylinderGeometry(.2,.2,1.2,12),linearMat)
    mesh.position.set(-2,.6,-2)
    ctx.root.add(mesh)
    // 动态物件排除静态阴影缓存
    const door=ctx.box(-2,1,-1,.8,2,.08,0x664433,{surface:'wood',dynamic:true})
    assert.equal(door.castShadow,false)
    assert.equal(door.userData.townShadow.dynamic,true)
    assert.equal(door.layers.isEnabled(sunLayer),false)
  },()=>{},{},undefined,{environment:env})
  shop.dispose()

  assert.throws(()=>resolveMaterialOptions({surface:'unknown-surface'}),/不支持的材质类型/)
  assert.throws(()=>resolveMaterialOptions({colorSpace:'hsv'}),/colorSpace/)
  assert.throws(()=>resolveMaterialOptions({roughness:1.5}),/roughness/)
})

test('P1-3: 八大公共 PBR/NPR 材质预设齐全，实例合批将多材质方块合并为单次绘制',()=>{
  assert.deepEqual([...MATERIAL_CATEGORIES],[
    'stone','wood','lacquer','metal','glass','fabric','foliage','emissive'
  ])
  const env=createEnvironment('day',{shadows:true})
  let meshes=[]
  const shop=mountShop(demo,ctx=>{
    for(const category of MATERIAL_CATEGORIES){
      assert.ok(ctx.materials[category],'缺少预设 '+category)
      const mat=ctx.material({surface:category,color:0x99aabb})
      assert.equal(mat.userData.townMaterial.surface,category)
      mat.dispose()
    }
    // 玻璃默认透明不写深度不投射静态阴影
    const glass=ctx.material({surface:'glass',color:0xb8d4e0})
    assert.equal(glass.transparent,true)
    assert.equal(glass.depthWrite,false)
    assert.equal(glass.userData.townMaterial.castShadow,false)
    glass.dispose()

    // 实例合批复用：8 类不透明/材质样本合批到 1 个 InstancedMesh
    const batch=ctx.batches({casts:true,receives:true})
    const unitBox=new T.BoxGeometry(1,1,1)
    const addBox=batch.add(unitBox)
    const opaqueCats=['stone','wood','lacquer','metal','fabric','foliage','emissive']
    opaqueCats.forEach((cat,i)=>{
      addBox(-3+i*.9,.5,-3,.7,1,.7,0x8899aa,0,0,0,cat)
    })
    meshes=batch.finish()
    assert.equal(meshes.length,1)
    assert.equal(meshes[0].count,opaqueCats.length)
    assert.equal(meshes[0].geometry.getAttribute('surface').count,opaqueCats.length)
    assert.equal(meshes[0].layers.isEnabled(sunLayer),true)
    assert.equal(unitBox.getAttribute('surface'),undefined)
    unitBox.dispose()
  },()=>{},{},undefined,{environment:env})
  shop.dispose()
})

test('P1-3: ctx.batches 多次 finish() 共享同一个 BoxGeometry 时各自保留材质数组与实例数',()=>{
  const env=createEnvironment('day',{shadows:true})
  const sharedBox=new T.BoxGeometry(1,1,1)
  let firstBatch,secondBatch
  const shop=mountShop(demo,ctx=>{
    const batch=ctx.batches({casts:true,receives:true})
    const addBox=batch.add(sharedBox)
    addBox(-2,.5,-3,1,1,1,0x99aabb,0,0,0,'stone')
    addBox(0,.5,-3,1,1,1,0x8a5b38,0,0,0,'wood')
    ;[firstBatch]=batch.finish()

    addBox(2,.5,-3,1,1,1,0x6e7680,0,0,0,'metal')
    ;[secondBatch]=batch.finish()
  },()=>{},{},undefined,{environment:env})

  assert.equal(sharedBox.getAttribute('surface'),undefined)
  assert.notEqual(firstBatch.geometry,sharedBox)
  assert.notEqual(secondBatch.geometry,sharedBox)
  assert.notEqual(firstBatch.geometry,secondBatch.geometry)
  assert.equal(firstBatch.count,2)
  assert.deepEqual(
    [...firstBatch.geometry.getAttribute('surface').array],
    [resolveFinishId('stone'),resolveFinishId('wood')]
  )
  assert.equal(secondBatch.count,1)
  assert.deepEqual(
    [...secondBatch.geometry.getAttribute('surface').array],
    [resolveFinishId('metal')]
  )
  shop.dispose()
  sharedBox.dispose()
})

test('P3-1: NPR 高光分段按材料选择启用，并支持全局同机位连续/分段切换',()=>{
  const env=createEnvironment('day',{shadows:true})
  const shop=mountShop(demo,ctx=>{
    const cup=ctx.material({surface:'lacquer',color:0xd8cfc2})
    const metalEdge=ctx.material({surface:'metal',color:0xb99a62})
    const matteStone=ctx.material({surface:'stone',color:0x8e9296})
    const forcedContinuous=ctx.material({surface:'lacquer',color:0xd8cfc2,nprSpecular:false})
    const customBand=ctx.material({surface:'wood',color:0x8a5a3a,nprSpecular:{enabled:true,threshold:.24,softness:.12}})

    assert.equal(cup.uniforms.uNprParams.value.x,1)
    assert.equal(metalEdge.uniforms.uNprParams.value.x,1)
    assert.equal(matteStone.uniforms.uNprParams.value.x,0)
    assert.equal(forcedContinuous.uniforms.uNprParams.value.x,0)
    assert.equal(customBand.uniforms.uNprParams.value.x,1)
    assert.equal(customBand.uniforms.uNprParams.value.y,.24)
    assert.equal(customBand.uniforms.uNprParams.value.z,.12)

    assert.equal(cup.uniforms.uNprSpecular.value,1)
    setNprSpecularEnabled(env,false)
    assert.equal(cup.uniforms.uNprSpecular.value,0)
    assert.equal(ctx.lighting.nprSpecular,false)
    setNprSpecularEnabled(env,true)
    assert.equal(cup.uniforms.uNprSpecular.value,1)
    assert.equal(ctx.lighting.nprSpecular,true)

    for(const m of [cup,metalEdge,matteStone,forcedContinuous,customBand])m.dispose()
    ctx.box(-2,1,-3,1,1,1,0x8899aa,{surface:'stone'})
  },()=>{},{},undefined,{environment:env})
  shop.dispose()
})
