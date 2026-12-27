import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createEnvironment} from '../src/render/environment.js'
import {createSunMap,sunLayer} from '../src/render/sun.js'
import {mountShop,SIDEWALK} from '../src/city/shop.js'
import {createShopLighting} from '../src/render/shop-lighting.js'

const demo={id:'shader-demo',lot:2,indoor:[-4,-4,4,1],name:'着色器验证店',author:'测试',apiVersion:1}

test('家具投影使用铺位坐标，排除移门、隐藏陈设和玻璃，卸载释放贴图',()=>{
  const group=new T.Group()
  group.rotation.y=Math.PI/2
  group.position.set(16,4.2,-32)
  let lighting
  const shop=mountShop(demo,ctx=>{
    lighting=ctx.lighting
    const leg=(x,z)=>ctx.box(x,.38,z,.3,.76,.3,0x775544)
    leg(-1,-2)
    leg(1,-2).userData.moving=true
    leg(1,-1).visible=false
    leg(-1,-1).material.transparent=true
    const material=ctx.material({surface:'wood',dynamic:true})
    ctx.box(0,.38,-1,.3,.76,.3,0x775544,{material})
  },()=>{})
  group.add(shop.root)
  const shadow=lighting.floorShadow(0,[-2,-3,2,0])
  const mat=shadow.material,map=mat.alphaMap
  const {width,height,data}=map.image
  const read=(x,z)=>data[2*(Math.floor(-z*height/3)*width+Math.floor((x+2)*width/4))+1]
  assert.ok(read(-1,-2)>0)
  assert.ok(read(-.84,-2)>read(-.68,-2)&&read(-.68,-2)>0)
  assert.deepEqual([read(1,-2),read(1,-1),read(-1,-1),read(0,-1)],[0,0,0,0])
  assert.equal(mat.depthWrite,false)
  assert.equal(mat.transparent,true)
  let released=0
  map.addEventListener('dispose',()=>released++)
  shop.dispose()
  assert.equal(released,1)
})

test('表面纹理共享可平铺数据，材质重编译和依次卸载只在最后释放一次',()=>{
  const env=createEnvironment('day',{shadows:true})
  const root=new T.Group(),lighting=createShopLighting(env,root)
  const low=createShopLighting(createEnvironment('rain'))
  const make=(host,kind)=>host.finish(new T.MeshBasicMaterial(),kind,[[0,2.45,-2,-1]])
  const iron=make(lighting,'iron'),wood=make(low,'wood')
  function compile(m){
    const shader={...T.ShaderLib.basic,uniforms:{}}
    m.onBeforeCompile(shader)
    return shader
  }
  const a=compile(iron),b=compile(wood)
  assert.match(a.fragmentShader,/outgoingLight=lightFinish/)
  assert.match(a.fragmentShader,/#define TOWN_SHADOWS/)
  assert.equal(b.uniforms.uSunDepth,undefined)
  assert.notEqual(iron.customProgramCacheKey(),wood.customProgramCacheKey())
  const map=a.uniforms.finishMap.value
  assert.equal(b.uniforms.finishMap.value,map)
  assert.equal(compile(wood).uniforms.finishMap.value,map)
  assert.equal(map.wrapS,T.RepeatWrapping)
  assert.equal(map.generateMipmaps,true)
  root.position.set(16,4.2,-32)
  root.rotation.y=Math.PI/2
  root.updateMatrixWorld()
  assert.ok(a.uniforms.shopFrame.value.equals(root.matrixWorld))
  env.select('rain')
  assert.equal(a.uniforms.uDay.value,0)
  let disposed=0
  map.addEventListener('dispose',()=>disposed++)
  wood.dispose()
  assert.equal(disposed,0)
  iron.dispose()
  assert.equal(disposed,1)
  assert.throws(()=>lighting.finish(iron,'iron',[[1,2,NaN,3]]),/坐标/)
})

function makeCustomWall(ctx,{receiveShadow=true}={}){
  const mat=ctx.lighting.createShaderMaterial({
    receiveShadow,
    uniforms:{uTint:{value:new T.Color(0x9fa3a8)}},
    vertexShader:`
      ${ctx.lighting.chunks.vertexPars}
      void main(){
        ${ctx.lighting.chunks.vertexWorld}
        ${ctx.lighting.chunks.vertexTail}
      }`,
    fragmentShader:`
      ${ctx.lighting.chunks.fragmentPars}
      uniform vec3 uTint;
      void main(){
        #include <clipping_planes_fragment>
        vec3 n=normalize(vTownWorldNormal)*(gl_FrontFacing?1.:-1.);
        vec3 v=normalize(cameraPosition-vTownWorldPos);
        vec3 col=townEvaluateSurface(uTint,vTownWorldPos,n,v,.82,0.,${receiveShadow?'1.':'0.'},0.);
        gl_FragColor=vec4(col,1.);
        ${ctx.lighting.chunks.fragmentTail}
      }`
  })
  const mesh=new T.Mesh(new T.BoxGeometry(1.4,2.2,.25),mat)
  mesh.position.set(1.5,1.1,-3)
  ctx.root.add(mesh)
  ctx.lighting.markShadow(mesh,{cast:true,receive:receiveShadow})
  return mesh
}

test('P0-3: 自定义 Shader 只读共享宿主光照与阴影，防篡改且卸载店铺不释放宿主阴影资源',()=>{
  const env=createEnvironment('day',{shadows:true})
  const depthTex=new T.DepthTexture(64,64,T.UnsignedIntType)
  let depthDisposed=0
  depthTex.addEventListener('dispose',()=>depthDisposed++)
  env.uniforms.uSunDepth.value=depthTex
  env.uniforms.uShadowTexel.value=1/64

  let pubWall,customWall,capturedLighting
  const shop=mountShop(demo,ctx=>{
    capturedLighting=ctx.lighting
    pubWall=ctx.box(-1.5,1.1,-3,1.4,2.2,.25,0x9fa3a8,{surface:'stone',grain:false})
    customWall=makeCustomWall(ctx)
  },()=>{},{},undefined,{environment:env})

  // 只读快照：不可写入宿主状态
  assert.equal(capturedLighting.active,true)
  assert.equal(capturedLighting.shadows,true)
  assert.equal(capturedLighting.preset,'day')
  assert.throws(()=>{capturedLighting.sunDirection[0]=99},TypeError)

  // 即使店铺篡改材质拿到的 Vector3，也不影响宿主 environment.uniforms
  const hostSunBefore=env.uniforms.uSun.value.clone()
  customWall.material.uniforms.uSun.value.set(999,-999,0)
  assert.ok(env.uniforms.uSun.value.equals(hostSunBefore))
  // 下次读取自动恢复为宿主权威值
  assert.ok(customWall.material.uniforms.uSun.value.equals(hostSunBefore))

  // 公共材质墙与自定义 Shader 墙读取完全一致的主光方向、颜色、天/地补光和阴影矩阵
  env.turnSun(75)
  env.select('rain')
  for(const key of ['uSun','uSunColor','uSkyLight','uBounce','uSunMatrix']){
    assert.ok(pubWall.material.uniforms[key].value.equals(customWall.material.uniforms[key].value),'uniform 偏差 '+key)
  }
  assert.equal(pubWall.material.uniforms.uSunDepth.value,depthTex)
  assert.equal(customWall.material.uniforms.uSunDepth.value,depthTex)
  assert.equal(customWall.material.defines.TOWN_SHADOWS,1)
  assert.equal(customWall.layers.isEnabled(sunLayer),true)

  // 卸载店铺后不释放宿主的 uSunDepth
  shop.dispose()
  assert.equal(depthDisposed,0)
  assert.equal(env.uniforms.uSunDepth.value,depthTex)
  depthTex.dispose()
})

test('P0-3: 低画质或无浮点支持时不绑定无效采样器，旧版/经典宿主可独立预览',()=>{
  const lowEnv=createEnvironment('day',{shadows:false})
  let lowWall,noRecvWall
  const lowShop=mountShop(demo,ctx=>{
    assert.equal(ctx.lighting.active,true)
    assert.equal(ctx.lighting.shadows,false)
    assert.equal(ctx.lighting.shadowEnabled,false)
    lowWall=makeCustomWall(ctx,{receiveShadow:true})
    noRecvWall=makeCustomWall(ctx,{receiveShadow:false})
  },()=>{},{},undefined,{environment:lowEnv})

  for(const mesh of [lowWall,noRecvWall]){
    assert.equal(mesh.material.defines.TOWN_SHADOWS,undefined)
    assert.equal(mesh.material.uniforms.uSunDepth,undefined)
    assert.equal(mesh.material.uniforms.uSunMatrix,undefined)
    assert.equal(mesh.layers.isEnabled(sunLayer),false)
  }
  lowShop.dispose()

  // 独立预览 / classic 模式（不传 environment）
  let classicWall
  const classicShop=mountShop(demo,ctx=>{
    assert.equal(ctx.lighting.active,false)
    assert.equal(ctx.lighting.preset,'classic')
    assert.equal(ctx.lighting.shadows,false)
    classicWall=makeCustomWall(ctx)
    assert.equal(classicWall.material.uniforms.uTownLighting.value,0)
    assert.equal(classicWall.material.defines.TOWN_SHADOWS,undefined)
    assert.equal(classicWall.material.uniforms.uSunDepth,undefined)
  },()=>{})
  classicShop.dispose()
})

test('P0-3: 四种铺位朝向、三层台地高程与镜像相机下，公共墙与自定义墙的世界坐标和法线变换一致',()=>{
  const env=createEnvironment('day',{shadows:true})
  const scene=new T.Scene()
  const sun=createSunMap({
    getRenderTarget:()=>null,setRenderTarget(){},render(){}
  },scene,env.uniforms)
  sun.bake()

  const orientations=[0,Math.PI/2,Math.PI,-Math.PI/2]
  const elevations=[-2.4,0,4.2]
  const localNormal=new T.Vector3(0,0,1)
  const localPoint=new T.Vector3(0,1.1,-3)

  for(const yaw of orientations)for(const elev of elevations){
    const lot=new T.Group()
    lot.position.set(16,elev,0)
    lot.rotation.y=yaw
    let pubWall,customWall
    const shop=mountShop(demo,ctx=>{
      pubWall=ctx.box(-1.5,1.1,-3,1.4,2.2,.25,0x9fa3a8,{surface:'stone',grain:false})
      customWall=makeCustomWall(ctx)
    },()=>{},{},undefined,{environment:env})
    lot.add(shop.root)
    lot.updateMatrixWorld(true)

    // 分别在主视角相机和镜像相机下验证 normalMatrix -> inverseTransformDirection 恢复同一世界法线
    const mainCam=new T.PerspectiveCamera(66,16/9,.035,160)
    mainCam.position.set(16,elev+1.6,6)
    mainCam.lookAt(16,elev+1.2,-2)
    mainCam.updateMatrixWorld()

    const mirrorCam=mainCam.clone()
    mirrorCam.position.y=2*elev-mainCam.position.y
    mirrorCam.lookAt(16,2*elev-(elev+1.2),-2)
    mirrorCam.updateMatrixWorld()

    const expectedNormal=localNormal.clone().applyQuaternion(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw)).normalize()
    for(const cam of [mainCam,mirrorCam]){
      for(const mesh of [pubWall,customWall]){
        const mv=new T.Matrix4().multiplyMatrices(cam.matrixWorldInverse,mesh.matrixWorld)
        const nm=new T.Matrix3().getNormalMatrix(mv)
        const viewNormal=localNormal.clone().applyMatrix3(nm).normalize()
        // Three.js inverseTransformDirection(dir, viewMatrix) == dir * mat3(viewMatrix) -> mat3(viewMatrix)^T * dir == camera.matrixWorld rotation * dir
        const worldNormal=viewNormal.clone().transformDirection(cam.matrixWorld).normalize()
        assert.ok(worldNormal.distanceTo(expectedNormal)<1e-5,
          `法线不一致 yaw=${yaw} elev=${elev}`)
      }
    }

    // 验证两面墙具有一致的台地世界高程（elev + SIDEWALK + 1.1）与阴影投影范围
    const pubPos=localPoint.clone().setX(-1.5).applyMatrix4(pubWall.parent.matrixWorld)
    const custPos=localPoint.clone().setX(1.5).applyMatrix4(customWall.parent.matrixWorld)
    assert.ok(Math.abs(pubPos.y-(elev+SIDEWALK+1.1))<1e-5)
    assert.ok(Math.abs(custPos.y-(elev+SIDEWALK+1.1))<1e-5)
    assert.ok(Math.abs(pubPos.y-custPos.y)<1e-6)

    shop.dispose()
  }
  sun.dispose()
})
