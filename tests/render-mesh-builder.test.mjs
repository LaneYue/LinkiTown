import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createMeshBuilder,createBeveledStepGeometry,createBeveledCurbGeometry} from '../src/render/mesh-builder.js'
import {createEnvironment} from '../src/render/environment.js'
import {finishes,surfaceMaterial} from '../src/render/surface.js'
import {sunLayer} from '../src/render/sun.js'
import {compactMirror} from '../src/render/mirror-lod.js'
import {disposeTree} from '../src/city/shop.js'
import {makeScenery} from '../src/city/scenery.js'
import {grove} from '../src/city/keyaki.js'
import {
  buildOrganicTree,
  buildWeepingWillow,
  buildHydrangeaBush,
  buildBambooCulm,
  buildStoneLantern,
  buildToriiGate,
  buildTsukubaiBasin,
  buildTsukimiMountains
} from '../src/city/craft.js'

function assertGeometryHealthy(geo,label){
  const pos=geo.getAttribute('position')
  const norm=geo.getAttribute('normal')
  const idx=geo.getIndex()
  assert.ok(pos&&pos.count>0,`${label} has vertices`)
  assert.ok(norm&&norm.count===pos.count,`${label} has matching normals`)
  assert.ok(idx&&idx.count>0&&idx.count%3===0,`${label} has valid triangle indices`)
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    assert.ok(Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z),`${label} finite position`)
    const nx=norm.getX(i),ny=norm.getY(i),nz=norm.getZ(i)
    const len=Math.hypot(nx,ny,nz)
    assert.ok(Math.abs(len-1)<.02,`${label} unit normal (len=${len})`)
  }
  for(let i=0;i<idx.count;i++){
    const vi=idx.getX(i)
    assert.ok(vi>=0&&vi<pos.count,`${label} index in bounds`)
  }
}

test('参数化原语生成单位外法线、合理属性编码与有效倒角几何',()=>{
  const env=createEnvironment('day',{shadows:true})
  const parent=new T.Group()
  const b=createMeshBuilder(parent,env,{cellSize:32,farDist:26,casts:true})

  b.bevelBox(0,1,0,2,1,1.5,{color:0x445566,surface:finishes.stone,aoBottom:.6,aoTop:1})
  b.lathe([[.4,0,.6],[.3,.5,.9],[.1,1,1],[0,1.1,1]],10,{color:0x778899,surface:finishes.stone})
  b.tube([[3,0,0],[3.2,1,.1],[3.4,2,.2]],[.2,.15,.08],8,{color:0x553322,surface:finishes.wood,motionProfile:[0,.1,.3]})
  b.displacedDome(1,.7,1,8,4,{color:0x226644,surface:finishes.leaf,motion:.5,fine:true})
  b.arch({axis:'z',span:6,width:2.5,thickness:.24,lift:.8,color:0x556677,surface:finishes.stone})

  const {meshes,stats}=b.finish()
  assert.equal(meshes.length,1)
  assert.ok(stats.farTriangles>0&&stats.fineTriangles>0)
  assert.equal(stats.triangles,stats.farTriangles+stats.fineTriangles)

  const mesh=meshes[0]
  assertGeometryHealthy(mesh.geometry,'parametric-cell')
  assert.equal(mesh.layers.isEnabled(sunLayer),true)
  assert.ok(mesh.geometry.boundingBox&&!mesh.geometry.boundingBox.isEmpty())
  assert.ok(mesh.geometry.boundingSphere&&mesh.geometry.boundingSphere.radius>0)

  const meta=mesh.geometry.getAttribute('aMeta')
  let sawMotion=false,sawAoBelowOne=false
  for(let i=0;i<meta.count;i++){
    const ao=meta.getX(i),grain=meta.getY(i),motion=meta.getZ(i)
    assert.ok(ao>=.25&&ao<=1,`ao in range: ${ao}`)
    assert.ok(grain>=0&&grain<=1,`grain in range: ${grain}`)
    assert.ok(motion>=0&&motion<=1,`motion in range: ${motion}`)
    if(motion>0)sawMotion=true
    if(ao<.95)sawAoBelowOne=true
  }
  assert.ok(sawMotion,'records wind sway motion weights')
  assert.ok(sawAoBelowOne,'records structural vertex AO')

  // CPU typed arrays stay intact after GPU upload so WebGL context restore can re-upload safely
  for(const attr of Object.values(mesh.geometry.attributes)){
    const len=attr.array.byteLength
    attr.onUploadCallback()
    assert.ok(attr.array&&attr.array.byteLength===len,'keeps CPU vertex buffer for context restore')
  }
  const idxLen=mesh.geometry.getIndex().array.byteLength
  mesh.geometry.getIndex().onUploadCallback()
  assert.ok(mesh.geometry.getIndex().array&&mesh.geometry.getIndex().array.byteLength===idxLen,'keeps CPU index buffer for context restore')
  assert.ok(!mesh.geometry.boundingBox.isEmpty())

  // Reusable beveled step & curb unit geometries
  const stepGeo=createBeveledStepGeometry()
  const curbGeo=createBeveledCurbGeometry()
  assertGeometryHealthy(stepGeo,'beveled-step')
  assertGeometryHealthy(curbGeo,'beveled-curb')
  assert.ok(stepGeo.getAttribute('uv'),'step geometry retains uv')
  assert.ok(curbGeo.getAttribute('uv'),'curb geometry retains uv')
  assert.equal(mesh.geometry.getAttribute('uv'),undefined,'merged parametric cell omits unused uv buffer by default')
  assert.ok(Math.abs(stepGeo.boundingBox.max.y-.5)<.01)
  assert.ok(Math.abs(stepGeo.boundingBox.min.y-(-.5))<.01)
  stepGeo.dispose()
  curbGeo.dispose()
  disposeTree(parent)

  // Verify arch() generates watertight end caps with positive signed volume on both X and Z axes
  for(const axis of ['x','z']){
    const p=new T.Group()
    const ab=createMeshBuilder(p,env,{cellSize:32})
    ab.arch({axis,span:4,width:.4,thickness:.2,lift:.3,segs:8,color:0xd44638,surface:finishes.lacquer})
    const {meshes:[m]}=ab.finish()
    assertGeometryHealthy(m.geometry,'arch-'+axis)
    const pos=m.geometry.getAttribute('position'),idx=m.geometry.getIndex()
    let vol6=0
    for(let t=0;t<idx.count;t+=3){
      const a=idx.getX(t),b=idx.getX(t+1),c=idx.getX(t+2)
      const ax=pos.getX(a),ay=pos.getY(a),az=pos.getZ(a)
      const bx=pos.getX(b),by=pos.getY(b),bz=pos.getZ(b)
      const cx=pos.getX(c),cy=pos.getY(c),cz=pos.getZ(c)
      vol6+=ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx)
    }
    assert.ok(vol6/6>.28,`arch-${axis} closed positive volume: ${(vol6/6).toFixed(4)}`)
    disposeTree(p)
  }
})

test('空间分块合批与树冠分级在主视图、远距、低画质、镜面与投影相机下正确切换',()=>{
  const env=createEnvironment('rain')
  const parent=new T.Group()
  const b=createMeshBuilder(parent,env,{cellSize:16,farDist:25,casts:false})
  buildOrganicTree(b,0,0,0,{height:4,seed:7})
  buildOrganicTree(b,40,0,0,{height:4,seed:9})
  const {meshes}=b.finish()

  assert.equal(meshes.length,2,'splits distant trees into separate spatial cells')
  const mesh=meshes.find(m=>m.userData.townLod.box.min.x<10)
  const {proxyCount,farCount,canopyCount,fullCount}=mesh.userData.townLod
  assert.ok(proxyCount>0&&proxyCount<farCount)
  assert.ok(farCount>0&&canopyCount>farCount&&fullCount>canopyCount)

  const cam=new T.PerspectiveCamera(66,16/9,.1,200)
  // Close main camera -> full geometry
  cam.position.set(0,1.6,5)
  mesh.onBeforeRender({},null,cam,mesh.geometry)
  assert.deepEqual(mesh.geometry.drawRange,{start:proxyCount,count:fullCount-proxyCount})

  // Mid distance (21m): desktop full, low quality drops the smallest twigs.
  cam.position.set(0,1.6,22)
  mesh.onBeforeRender({},null,cam,mesh.geometry)
  assert.deepEqual(mesh.geometry.drawRange,{start:proxyCount,count:fullCount-proxyCount})
  cam.userData.lowQuality=true
  mesh.onBeforeRender({},null,cam,mesh.geometry)
  assert.deepEqual(mesh.geometry.drawRange,{start:proxyCount,count:canopyCount-proxyCount})

  // Desktop keeps only the broad leaf clusters until the tree is a distant silhouette.
  cam.userData.lowQuality=false
  cam.position.set(0,1.6,34)
  mesh.onBeforeRender({},null,cam,mesh.geometry)
  assert.deepEqual(mesh.geometry.drawRange,{start:proxyCount,count:canopyCount-proxyCount})
  cam.position.set(0,1.6,80)
  mesh.onBeforeRender({},null,cam,mesh.geometry)
  assert.equal(mesh.geometry.drawRange.count,farCount)

  // Mirror camera or clippingPlanes -> far even when close
  cam.position.set(0,1.6,4)
  cam.userData.isMirror=true
  mesh.onBeforeRender({},null,cam,mesh.geometry)
  assert.equal(mesh.geometry.drawRange.count,farCount)
  cam.userData.isMirror=false
  mesh.onBeforeRender({clippingPlanes:[new T.Plane()]},null,cam,mesh.geometry)
  assert.equal(mesh.geometry.drawRange.count,farCount)

  // Orthographic sun shadow camera -> far
  const sunCam=new T.OrthographicCamera(-50,50,50,-50,.1,150)
  mesh.onBeforeRender({},null,sunCam,mesh.geometry)
  assert.equal(mesh.geometry.drawRange.count,farCount)

  // compactMirror drops fine triangles and restores full drawRange even after an error
  const scene=new T.Scene()
  mesh.geometry.setDrawRange(0,fullCount)
  scene.add(mesh)
  const mirrorRender=compactMirror({
    render(s,c){
      s.updateMatrixWorld()
      c.updateMatrixWorld()
      s.onBeforeRender(this,s,c)
      assert.equal(mesh.geometry.drawRange.count,farCount)
      throw Error('mock-mirror-error')
    }
  },scene,cam)
  assert.throws(()=>mirrorRender(360),/mock-mirror-error/)
  assert.equal(mesh.geometry.drawRange.count,fullCount,'restored full drawRange after error')

  disposeTree(scene)
  disposeTree(parent)
})

test('后街和侧巷树冠避开店铺的 6 米建筑边界，兼顾风动余量',()=>{
  for(const lot of [4,6,8,24]){
    const ground=new T.Group(),objects=new T.Group()
    const home={glowMap:new T.Texture(),reflection:{texture:new T.Texture()}}
    try{
      makeScenery({ground,objects,home,meta:{lot,indoor:[-6,-6,6,2]},block(){},alleys:true,worldRain:true})
      let nearest=Infinity
      for(const mesh of objects.children){
        if(!mesh.userData.townLod)continue
        const pos=mesh.geometry.attributes.position
        for(let i=0;i<pos.count;i++){
          if(pos.getY(i)>.9)nearest=Math.min(nearest,Math.max(Math.abs(pos.getX(i)),-pos.getZ(i)))
        }
      }
      assert.ok(Number.isFinite(nearest)&&nearest>6.05,`lot ${lot} canopy at ${nearest}`)
    }finally{
      disposeTree(objects);disposeTree(ground);home.glowMap.dispose();home.reflection.texture.dispose()
    }
  }
})

test('树木保持单块合批，倒影保留垂枝，近景柳叶随风摆动且不穿地',()=>{
  for(const [build,options,farLimit,fullLimit] of [
    [buildOrganicTree,{},650,2200],
    [buildOrganicTree,{compact:true},288,550],
    [buildOrganicTree,{planted:true},800,2850],
    [buildWeepingWillow,{leanZ:-1,seed:122},650,2400]
  ]){
    const parent=new T.Group()
    const b=createMeshBuilder(parent,null,{cellSize:8})
    build(b,4,0,4,options)
    const {meshes,stats}=b.finish()
    assert.equal(meshes.length,1)
    assert.ok(stats.farTriangles<=farLimit&&stats.triangles<=fullLimit)
    const geo=meshes[0].geometry
    const {position,aSurface,aMeta,uv}=geo.attributes
    const far=geo.index.array.subarray(0,stats.farTriangles*3)
    const fine=geo.index.array.subarray(stats.farTriangles*3)
    assert.equal(uv.count,position.count)
    assert.ok(far.every(i=>aMeta.getW(i)===0))
    assert.ok(far.some(i=>aSurface.getX(i)===finishes.leaf&&position.getY(i)>2))
    assert.ok(fine.some(i=>aMeta.getW(i)===4))
    if(options.planted)assert.ok(fine.some(i=>aMeta.getW(i)===3&&position.getY(i)>0))
    if(build===buildWeepingWillow){
      assert.ok(far.some(i=>aSurface.getX(i)===finishes.leaf&&position.getY(i)<1.5))
      assert.ok(fine.some(i=>aMeta.getW(i)===5&&aMeta.getZ(i)>.9))
      assert.ok(geo.boundingBox.min.y>=0)
    }
    disposeTree(parent)
  }
})

test('紫阳花在分块边界仍是单批次，远处保留花团，近处增加独立的花瓣和叶片',()=>{
  const parent=new T.Group()
  const b=createMeshBuilder(parent,null,{cellSize:8})
  buildHydrangeaBush(b,4,0,4,{seed:17,planted:true})
  const {meshes,stats}=b.finish()
  assert.equal(meshes.length,1)
  const {index,attributes:{aSurface,aMeta,uv,position}}=meshes[0].geometry
  const split=stats.farTriangles*3
  assert.equal(uv.count,position.count)
  assert.ok(index.array.subarray(0,split).every(i=>aMeta.getW(i)===0))
  for(const kind of [finishes.leaf,finishes.flower]){
    assert.ok(index.array.subarray(0,split).some(i=>aSurface.getX(i)===kind))
    const tile=kind===finishes.leaf?1:2
    assert.ok(index.array.subarray(split).some(i=>aSurface.getX(i)===kind&&aMeta.getW(i)===tile))
  }
  assert.ok(stats.farTriangles<=320&&stats.triangles<=1400)
  disposeTree(parent)
})

test('surfaceMaterial 接入 PARAMETRIC、屏幕空间微凹凸与风摆，经典模式也支持雾与裁剪',()=>{
  const env=createEnvironment('rain',{shadows:true})
  const mat=surfaceMaterial(env,{parametric:true})
  assert.equal(mat.defines.PARAMETRIC,1)
  assert.equal(mat.defines.TOWN_SHADOWS,1)
  assert.match(mat.vertexShader,/attribute vec4 aMeta;/)
  assert.match(mat.vertexShader,/uniform float uTime,uWind;/)
  assert.match(mat.fragmentShader,/vec3 bumpNormal\(/)
  assert.match(mat.fragmentShader,/dFdx\(pos\)/)
  assert.match(mat.fragmentShader,/dFdy\(h\)/)
  assert.equal(mat.uniforms.uTime,env.uniforms.uTime)
  assert.equal(mat.uniforms.uWind,env.uniforms.uWind)
  mat.dispose()

  // Classic mode (environment === null) builds clean shader material with fog + clipping
  const parent=new T.Group()
  const clock={value:1.5},wind={value:0}
  const b=createMeshBuilder(parent,null,{clock,wind})
  buildToriiGate(b,0,0,0)
  const {meshes}=b.finish()
  assert.equal(meshes.length,1)
  assert.equal(meshes[0].material.fog,true)
  assert.equal(meshes[0].material.clipping,true)
  assert.equal(meshes[0].material.uniforms.uTime,clock)
  assert.equal(meshes[0].material.uniforms.uWind,wind)
  disposeTree(parent)
})

test('公共自然与建筑构件库生成有效几何并覆盖全套地物类型',()=>{
  const env=createEnvironment('day')
  const parent=new T.Group()
  const b=createMeshBuilder(parent,env,{cellSize:48})
  buildOrganicTree(b,0,0,0,{seed:1})
  buildWeepingWillow(b,6,0,0,{leanZ:-1,seed:2})
  buildHydrangeaBush(b,12,0,0,{seed:3})
  buildBambooCulm(b,15,0,0,{seed:4})
  buildStoneLantern(b,18,0,0)
  buildToriiGate(b,24,0,0)
  buildTsukubaiBasin(b,30,0,0)
  const {heightAt}=buildTsukimiMountains(b,{hillY:4.2})
  assert.ok(heightAt(0,-120)>4.2,'mountain ridge rises above T+1 elevation')
  const {meshes,stats}=b.finish()
  assert.ok(meshes.length>=2)
  assert.ok(stats.farTriangles>500&&stats.fineTriangles>200)
  for(const mesh of meshes)assertGeometryHealthy(mesh.geometry,mesh.name)
  disposeTree(parent)
})

test('东坂榉树分三档保留叶片轮廓，镜面和日影只绘制树冠代理',t=>{
  const root=new T.Group()
  t.after(()=>disposeTree(root))
  const trees=grove(root,null)
  trees.tree(0,0,0,5.8,409)
  const {meshes}=trees.finish()
  assert.equal(meshes.length,1)
  const [mesh]=meshes,g=mesh.geometry,lod=mesh.userData.townLod
  assertGeometryHealthy(g,mesh.name)
  const camera=new T.PerspectiveCamera()
  const counts=[]
  for(const z of [1,45,100]){
    camera.position.set(0,3,z)
    mesh.onBeforeRender({},null,camera,g)
    const {start,count}=g.drawRange
    assert.equal(start,lod.proxyCount)
    assert.ok(start+count<=g.index.count)
    const indices=g.index.array.subarray(start,start+count)
    assert.ok(indices.some(i=>g.attributes.aMeta.getW(i)===4))
    assert.ok(indices.every(i=>g.attributes.aSurface.getX(i)!==finishes.leaf||g.attributes.aMeta.getW(i)>0))
    counts.push(count/3)
  }
  const [near,mid,far]=counts
  assert.ok(near<=2000&&near>mid&&mid>far&&far<=650)
  camera.userData.isMirror=true
  for(const view of [camera,new T.OrthographicCamera()]){
    mesh.onBeforeRender({},null,view,g)
    assert.deepEqual(g.drawRange,{start:0,count:lod.farCount})
    assert.ok(g.index.array.subarray(0,lod.farCount).every(i=>g.attributes.aMeta.getW(i)===0))
  }
})
