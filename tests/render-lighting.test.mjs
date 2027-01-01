import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createEnvironment,updateRain} from '../src/render/environment.js'
import {finishes} from '../src/render/surface.js'
import {createTerrain} from '../src/city/terrain.js'
import {createCanal} from '../src/city/canal.js'
import {createHorizon} from '../src/city/horizon.js'
import {createLayout} from '../src/city/layout.js'
import {STONE_SCALE,WALL_SCALE,makeAshlarFlagstoneTexture,makeConcreteSidewalkTexture,
  makeHillLaneTexture,makeWeatheredStoneWallTexture,tilePlane,shopApron} from '../src/city/ground-textures.js'
import {carveMasonry,finishMasonry} from '../src/city/masonry.js'
import {disposeTree} from '../src/city/shop.js'
import {createWetMaterial} from '../src/city/wet-shader.js'
import {surfaceMaterial} from '../src/render/surface.js'
import {createBuildingMaterial,createBuildingBatchedMaterial} from '../src/render/materials.js'

test('路面、石阶、单体和批量店面复用同一张带 mip 的线性纹理',()=>{
  const environment=createEnvironment('day')
  const road=createWetMaterial({environment,reflection:{texture:new T.Texture()}},null,false)
  const stone=surfaceMaterial(environment)
  const wood=createBuildingMaterial(environment,{surface:'wood'})
  const facade=createBuildingBatchedMaterial(environment)
  const tile=road.uniforms.aggregate.value
  assert.equal(tile.colorSpace,T.NoColorSpace)
  assert.equal(tile.minFilter,T.LinearMipmapLinearFilter)
  for(const m of [stone,wood,facade]){
    assert.equal(m.uniforms.aggregate.value,tile)
    m.dispose()
  }
  road.dispose()
})

test('只有准备了深度比较纹理的高画质路径才启用投影采样器',()=>{
  for(const shadows of [false,true]){
    const environment=createEnvironment('rain',{shadows})
    const wet=createWetMaterial({environment,reflection:{texture:new T.Texture()}},null,true)
    const stone=surfaceMaterial(environment)
    assert.equal(!!wet.defines.TOWN_SHADOWS,shadows)
    assert.equal(!!stone.defines.TOWN_SHADOWS,shadows)
    assert.equal(!!wet.defines.TOWN_LIGHTING,true)
    wet.dispose()
    stone.dispose()
  }
})

test('雨后没有雨丝但路面仍湿，切换环境保持同一份光照输入',()=>{
  assert.equal(createEnvironment('classic'),null)
  assert.equal(createEnvironment('toString'),null)
  const env=createEnvironment('day')
  const {uWet,uDay,uSunColor,uLamps}=env.uniforms
  const original=uSunColor.value
  assert.equal(env.profile.rain,0)
  assert.equal(uWet.value,0)
  assert.equal(uDay.value,1)
  assert.ok(uLamps.value<.1)
  env.select('rain')
  assert.equal(uWet.value,1)
  assert.ok(env.profile.rain>0)
  assert.equal(uLamps.value,1)
  assert.equal(uDay.value,0)
  env.select('after')
  assert.equal(env.profile.rain,0)
  assert.ok(uWet.value>0)
  env.select('night')
  assert.equal(uWet.value,0)
  assert.equal(uSunColor.value,original)
  env.select('unknown')
  assert.equal(env.id,'night')
})

test('正式版从经典雨夜出发切遍五种天气，保持店铺和着色器持有的引用',()=>{
  const env=createEnvironment('classic',{live:true})
  const {weather,uniforms}=env
  const sun=uniforms.uSunColor.value
  assert.equal(env.id,'classic')
  assert.equal(createEnvironment('unknown',{live:true}).id,'classic')
  for(const [id,day,rain,wet] of [
    ['day',1,0,0],['night',0,0,0],['after',0,0,.82],['rain',0,.64,1],['classic',0,.89,1]
  ]){
    env.select(id)
    assert.equal(env.id,id)
    assert.equal(env.uniforms.uSunColor.value,sun)
    assert.deepEqual(sun.toArray(),env.profile.key)
    assert.deepEqual([weather.daylight,weather.rain,weather.wetness],[day,rain,wet])
  }
  assert.notEqual(updateRain(env,0),updateRain(env,70))
  assert.equal(weather.rain,Math.min(1,updateRain(null,70)))
  env.select('day')
  assert.equal(updateRain(env,70),0)
  assert.equal(uniforms.uEV.value,0)
  assert.equal(uniforms.uGrade.value,1)
  assert.equal(uniforms.uBloom.value,1)
})

test('远景窗灯在切换日夜的首帧上传前更新，同一预设不重复上传',t=>{
  const objects=new T.Group(),ground=new T.Group(),environment=createEnvironment('day')
  const layout=createLayout([],{terraced:true})
  const horizon=createHorizon({objects,ground,layout,home:{environment,glowMap:new T.Texture()}})
  t.after(()=>{disposeTree(objects);disposeTree(ground)})
  const uv=objects.getObjectByName('neighborhood-panels').geometry.attributes.uv
  const daylight=uv.array.slice(),initial=uv.version
  environment.select('night')
  horizon.update(0,{reducedMotion:true})
  assert.equal(uv.version,initial+1)
  assert.ok(uv.array.some((u,i)=>u!==daylight[i]))
  horizon.update(1)
  assert.equal(uv.version,initial+1)
  environment.select('day')
  horizon.update(1)
  assert.deepEqual(uv.array,daylight)
})

function mount(environment){
  const objects=new T.Group(),ground=new T.Group()
  const home={environment,clock:{value:0},reflection:{texture:new T.Texture()}}
  const layout=createLayout([],{terraced:true})
  const terrain=createTerrain({objects,ground,home,layout})
  return {objects,ground,terrain}
}

test('跨贴图周期裁切的石板和墙体不漏底，凹缝保留原有 UV 与朝向',()=>{
  for(const map of [makeAshlarFlagstoneTexture(),makeConcreteSidewalkTexture(),makeHillLaneTexture(16,4.8),makeWeatheredStoneWallTexture()]){
    const plane=new T.PlaneGeometry(7.8,4.9)
    tilePlane(plane,-3.1,1.2,5)
    const g=carveMasonry(plane,map)
    const {position:p,uv}=g.attributes
    let area=0,min=0
    for(let i=0;i<p.count;i++){
      assert.ok(Math.abs(uv.getX(i)-(p.getX(i)-3.1)/5)<1e-6)
      assert.ok(Math.abs(uv.getY(i)-(p.getY(i)-1.2)/5)<1e-6)
      min=Math.min(min,p.getZ(i))
    }
    for(let i=0;i<g.index.count;i+=3){
      const [a,b,c]=g.index.array.subarray(i,i+3)
      const cross=(p.getX(b)-p.getX(a))*(p.getY(c)-p.getY(a))-(p.getY(b)-p.getY(a))*(p.getX(c)-p.getX(a))
      assert.ok(cross>=-1e-7)
      area+=cross/2
    }
    assert.ok(Math.abs(area-7.8*4.9)<1e-4)
    assert.ok(Math.abs(min+map.userData.masonry.depth)<1e-6)
    g.dispose();plane.dispose();map.dispose()
  }
  for(const cos of [1,-1]){
    const g=shopApron(14,10,0,-1.36,{cos,x:16,z:cos===1?0:16})
    const {position:p,uv}=g.attributes
    assert.ok(p.count>60)
    for(let i=0;i<p.count;i++){
      assert.ok(Math.abs(uv.getX(i)-p.getX(i)/14-.5)<1e-6)
      assert.ok(Math.abs(uv.getY(i)-p.getY(i)/10-.5)<1e-6)
    }
    g.dispose()
  }
})

test('铺装按世界距离切换，低画质和倒影复用原始面，返回近景恢复倒角',()=>{
  const map=makeConcreteSidewalkTexture()
  const mesh=finishMasonry(new T.Mesh(new T.PlaneGeometry(8,8),new T.MeshBasicMaterial({map})))
  mesh.position.x=80
  mesh.updateMatrixWorld()
  const g=mesh.geometry,camera=new T.PerspectiveCamera()
  const detail=g.drawRange.count
  assert.ok(detail>6)
  for(const [x,low,mirror,near] of [[0,false,false,false],[96,false,false,true],
    [96,true,false,false],[81,false,true,false],[81,true,false,true]]){
    camera.position.set(x,0,1)
    camera.userData={lowQuality:low,isMirror:mirror}
    mesh.onBeforeRender({},null,camera,g)
    assert.deepEqual(g.drawRange,near?{start:0,count:detail}:{start:detail,count:6})
  }
  disposeTree(mesh)
})

test('水流独立于降雨量，切换天气不重建或丢失镜面纹理',t=>{
  const environment=createEnvironment('night')
  const objects=new T.Group(),ground=new T.Group(),water=new T.Group()
  const home={environment,clock:{value:0},reflection:{texture:new T.Texture()},riverReflection:{texture:new T.Texture()}}
  const canal=createCanal({objects,ground,water,home,layout:createLayout([],{terraced:true})})
  t.after(()=>{for(const node of [objects,ground,water])disposeTree(node)})
  const u=water.children[0].material.uniforms
  environment.uniforms.uWaves.value=.65
  canal.update(1,0)
  assert.equal(u.uWaves.value,.65)
  assert.equal(u.uRain.value,0)
  environment.select('rain')
  canal.setReflectionMode({walking:true,mirrorY:-3.4})
  canal.update(5,environment.uniforms.uPrecipitation.value)
  assert.equal(u.uWaves.value,.65)
  assert.ok(u.uRain.value>0)
  assert.equal(u.uMirror.value,home.reflection.texture)
  canal.setReflectionMode({walking:false,mirrorY:0})
  assert.equal(u.uMirror.value,home.riverReflection.texture)
})

test('挡土墙在坡道和石阶两侧连续转角，广场跨地块延续同一排砖',t=>{
  const env=createEnvironment('day')
  const {ground,objects}=mount(env)
  t.after(()=>{disposeTree(ground);disposeTree(objects);env.dispose()})
  const walls=objects.children.filter(o=>o.material?.defines?.STONE_WALL)
  const paving=ground.children.filter(o=>o.material?.uniforms?.paint)
  const ray=new T.Raycaster()
  ground.updateMatrixWorld()
  objects.updateMatrixWorld()
  for(const [x,side] of [[2.96,1],[9.39,-1],[40.26,1],[44.74,-1]]){
    for(const y of [1,3.25]){
      ray.set(new T.Vector3(x-side*.25,y,-6),new T.Vector3(0,0,-1))
      const [front]=ray.intersectObjects(walls)
      ray.set(new T.Vector3(x+side*.5,y,-11),new T.Vector3(-side,0,0))
      const [end]=ray.intersectObjects(walls)
      assert.ok(front && end,`missing face at ${x},${y}`)
      assert.ok(Math.abs(front.uv.y-end.uv.y)<1e-5)
      const run=.25+front.point.z-end.point.z
      assert.ok(Math.abs((end.uv.x-front.uv.x)*WALL_SCALE-side*run)<1e-5)
    }
  }
  for(const [x,z] of [[7.99,-34],[8.01,-34],[4,-35.63],[4,-35.65]]){
    ray.set(new T.Vector3(x,10,z),new T.Vector3(0,-1,0))
    const [hit]=ray.intersectObjects(paving)
    assert.ok(hit && hit.uv.distanceTo(new T.Vector2(x,-z).divideScalar(STONE_SCALE))<1e-5)
  }
})

test('台地保留合批和碰撞，只对实验材质提供法线、逐实例类别及真实灯笼位置',t=>{
  const classic=mount(null),env=createEnvironment('day'),study=mount(env)
  t.after(()=>{for(const {ground,objects} of [classic,study]){disposeTree(ground);disposeTree(objects)}})
  for(const z of [-6,-12,-19,-25]){
    assert.equal(study.terrain.groundHeightAt(42,z),classic.terrain.groundHeightAt(42,z))
  }
  const batches=r=>r.objects.children.filter(o=>o.isInstancedMesh)
  const legacy=batches(classic),lit=batches(study)
  assert.deepEqual(legacy.map(o=>o.count),lit.map(o=>o.count))
  const types=[]
  for(const mesh of lit){
    assert.ok(mesh.geometry.getAttribute('normal'))
    assert.equal(mesh.geometry.getAttribute('color'),undefined)
    assert.equal(mesh.geometry.getAttribute('surface').count,mesh.count)
    types.push(...mesh.geometry.getAttribute('surface').array)
    assert.equal(mesh.material.uniforms.uSun,env.uniforms.uSun)
  }
  assert.equal(types.filter(k=>k===finishes.step).length,44)
  // 坡底横沟的上坡端和下坡端都要露出路面。
  const frame=new T.Matrix4()
  let drains=0
  for(const batch of lit){
    for(let i=0;i<batch.count;i++){
      batch.getMatrixAt(i,frame)
      if(Math.abs(frame.elements[14]+8.21)>.001||frame.elements[0]<4)continue
      drains++
      for(const end of [-.5,.5]){
        const p=new T.Vector3(0,.5,end).applyMatrix4(frame)
        const gap=p.y-study.terrain.groundHeightAt(p.x,p.z)
        assert.ok(gap>0 && gap<.015)
      }
    }
  }
  assert.equal(drains,1)
  const lamps=lit[0].material.uniforms.lanterns.value
  assert.equal(lamps.length,4)
  assert.ok(lamps.every(p=>study.objects.children.some(o=>o.isSprite&&o.position.distanceTo(p)<1e-5)))
  const road=study.ground.children.find(o=>o.material?.uniforms?.mirror)
  assert.equal(road.material.uniforms.uWet,env.uniforms.uWet)
})

test('表面材质同时保留探针补光、参数化 AO、叶片去混叠与无自遮挡背光透射',()=>{
  const layout=createLayout([],{terraced:true})
  const env=createEnvironment('day',{shadows:true,layout})
  const mat=surfaceMaterial(env,{parametric:true})
  assert.equal(mat.defines.TOWN_SHADOWS,1)
  assert.equal(mat.defines.TOWN_PROBES,1)
  assert.equal(mat.defines.PARAMETRIC,1)
  assert.match(mat.fragmentShader,/skyInit/)
  assert.match(mat.fragmentShader,/indirectLight\(mix\(uBounce,uSkyLight,sky\),townProbe\(world\),uDay\)\*vAo/)
  assert.match(mat.fragmentShader,/sunVisibility\(world\+uSun\*\(kind==4\.\?1\.8:\.65\),uSun,1\.\)/)
  mat.dispose()
  env.dispose()
})
