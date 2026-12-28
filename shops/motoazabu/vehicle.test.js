import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3,PerspectiveCamera,Matrix4} from 'three'
import {buildVehicleVisual,G450D} from './vehicle.js'
import {GARAGE as G,VEHICLE as V,garageRight} from './garage-space.js'
const model=buildVehicleVisual({shadows:false})
const near=model.parts.near.group
model.root.updateMatrixWorld(true)
const boxFor=o=>new Box3().setFromObject(o)
const size=o=>boxFor(o).getSize(new Vector3())
const close=(a,b,t=.008)=>Math.abs(a-b)<=t

function stats(group){
  let calls=0,triangles=0
  group.traverse(o=>{
    if(!o.isMesh)return
    calls+=Array.isArray(o.material)?Math.max(o.geometry.groups.length,1):1
    triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
  })
  return {calls,triangles}
}
test('G450d 真实包络三档不缩放，侧镜/备胎/车高真正适配R2车库',()=>{
  for(const [detail,{group}] of Object.entries(model.parts)){
    const b=boxFor(group),v=size(group)
    assert.ok(close(v.x,G450D.mirrorWidth,.012),detail+' mirror width '+v.x)
    assert.ok(v.y>=1.95&&v.y<=2.001,detail+' height '+v.y)
    assert.ok(v.z>=4.85&&v.z<=4.901,detail+' length '+v.z)
    assert.ok(b.min.y>=-.004&&b.max.y<=2.002)
    assert.ok(b.min.x+V.x>G.left+.72&&b.max.x+V.x<G.frontRight-.7)
    assert.ok(b.min.z+V.z>G.back+.60)
    assert.ok(b.max.z+V.z<G.doorZ-.57)
    assert.equal(group.scale.x,1);assert.equal(group.scale.y,1);assert.equal(group.scale.z,1)
  }
  assert.ok(close(size(near).z,4.90,.01))
})
test('四独立车门、外后视镜、灯与尾门的物理层级及驾驶锚点不与全车合并',()=>{
  for(const side of ['left','right'])for(const axle of ['front','rear']){
    const p=near.getObjectByName('door-'+axle+'-'+side)
    assert.ok(p?.isGroup)
    assert.deepEqual(p.userData.hingeAxis,[0,1,0])
    assert.ok(close(p.position.z,axle==='front'?.99:.04))
    const sign=side==='left'?1:-1
    assert.ok(p.position.x*sign>.75)
    const mirror=near.getObjectByName('mirror-'+side)
    if(axle==='front')assert.equal(mirror.parent,p)
    assert.ok(p.children.some(o=>o.isMesh))
  }
  const tail=model.parts.near.fascia.tailgate
  assert.ok(tail?.isGroup&&tail.position.x<-.55)
  const children=[];tail.traverse(o=>{if(o.isMesh)children.push(o)})
  assert.ok(children.some(o=>o.name.includes('spare')||o.userData.parts?.some(n=>n.includes('spare'))))
  assert.equal(model.parts.near.fascia.headlights.length,2)
  assert.equal(model.parts.near.fascia.tailLights.length,2)
  assert.ok(model.root.userData.r4DriverAnchor[0]>0)
  const whole=near.getObjectByName('door-front-left')
  const skin=whole.getObjectByName('door-front-left-paint')
  const original=boxFor(skin).getCenter(new Vector3())
  whole.rotateY(-.3);whole.updateMatrixWorld(true)
  const moved=boxFor(skin).getCenter(new Vector3())
  assert.ok(moved.distanceTo(original)>.06)
  whole.rotation.y=0;model.root.updateMatrixWorld(true)
})
test('四套轮/独立旋转轴与固定制动卡钳，轴距与落地真实',()=>{
  const wheels=[]
  for(const axle of ['front','rear'])for(const hand of ['left','right']){
    const wheel=near.getObjectByName('wheel-'+axle+'-'+hand)
    assert.ok(wheel?.isGroup)
    assert.ok(close(wheel.position.y,G450D.tireRadius,.004))
    assert.ok(close(wheel.position.z,axle==='front'?G450D.frontAxle:G450D.rearAxle))
    assert.ok(close(Math.abs(wheel.position.x),G450D.wheelTrack/2,.004))
    assert.equal(wheel.position.x>0,hand==='left')
    assert.ok(close(boxFor(wheel).min.y,0,.008),'ground contact')
    const spin=wheel.getObjectByName(wheel.name+'-spin')
    assert.equal(spin.userData.axis,'x')
    assert.ok(wheel.getObjectByName('brake-caliper-stationary'))
    wheels.push(wheel)
  }
  assert.ok(close(wheels[0].position.z-wheels.at(-1).position.z,G450D.wheelbase,.001))
})
test('LOD 随实际视距近/中/远切换并释放近档网格，不存在远处全量绘制',()=>{
  const a=stats(near),b=stats(model.parts.mid.group),c=stats(model.parts.far.group)
  assert.ok(a.triangles<245000&&a.calls<390) // R4 adds real seats, cards, instruments and controls
  assert.ok(b.triangles<a.triangles*.58)
  assert.ok(c.triangles<b.triangles*.25&&c.calls<b.calls*.40)
  const camera=new PerspectiveCamera(52,1,.05,100)
  const active=distance=>{
    camera.position.set(0,1.4,distance);camera.updateMatrixWorld(true)
    model.lod.update(camera)
    return model.lod.levels.filter(x=>x.object.visible).map(x=>x.object.name)
  }
  assert.deepEqual(active(3),['g450d-near'])
  assert.deepEqual(active(12),['g450d-mid'])
  assert.deepEqual(active(25),['g450d-far'])
  assert.deepEqual(active(3),['g450d-near'])
  console.log('vehicle mesh budget',a,b,c)
})
test('车漆/玻璃/金属/轮胎/刹车独立材质与原生成反射图，每个面具备正常法线',()=>{
  const m=model.materials
  assert.notEqual(m.paint,m.rubber)
  assert.notEqual(m.paint,m.glass)
  assert.notEqual(m.metal,m.brakeSteel)
  assert.ok(m.glass.transparent&&!m.glass.depthWrite)
  assert.ok(m.paint.userData.vehicleSurface.roughness < m.rubber.userData.vehicleSurface.roughness)
  const {image}=model.environment
  assert.equal(image.width,256);assert.equal(image.height,128)
  assert.ok(new Set(image.data).size>20)
  for(const {group} of Object.values(model.parts))group.traverse(o=>{
    if(!o.isMesh)return
    assert.ok(o.material?.isMaterial)
    const p=o.geometry.attributes.position,n=o.geometry.attributes.normal
    assert.equal(n?.count,p.count)
    for(let i=0;i<p.array.length;i++)assert.ok(Number.isFinite(p.array[i]))
    for(let i=0;i<n.array.length;i++)assert.ok(Number.isFinite(n.array[i]))
  })
  const shader={uniforms:{},vertexShader:'#define MOCK_HOST 1\n#include <project_vertex>',fragmentShader:'#define MOCK_HOST 1\n#include <opaque_fragment>'}
  m.paint.onBeforeCompile(shader)
  assert.equal(shader.uniforms.vehicleEnvironment.value,model.environment)
  assert.ok(shader.fragmentShader.includes('vehicleReflect(refl,rough)'))
  assert.ok(shader.fragmentShader.includes('}\n#define MOCK_HOST 1'),'GLSL preprocessor starts on a separate line')
  model.update(.45,.2)
  assert.equal(shader.uniforms.vehicleIllumination.value.x,.45)
  assert.equal(shader.uniforms.vehicleIllumination.value.y,.2)
  model.update(1,.7)
})

// Sample actual leaf/spare vertices transformed about their true Y hinges,
// not four idealized rectangles. These are R4 limits only; R3 leaves shut.
function verticesRelative(o,frame=o){
  model.root.updateMatrixWorld(true)
  const inv=new Matrix4().copy(frame.matrixWorld).invert(),vec=new Vector3(),points=[]
  o.traverse(mesh=>{
    if(!mesh.isMesh)return
    const mat=new Matrix4().multiplyMatrices(inv,mesh.matrixWorld),p=mesh.geometry.attributes.position
    for(let i=0;i<p.count;i++){
      vec.fromBufferAttribute(p,i).applyMatrix4(mat)
      points.push([vec.x,vec.y,vec.z])
    }
  })
  return points
}
function sweptClearance(leaf,angle,sign){
  const pts=verticesRelative(leaf),pivot=leaf.getWorldPosition(new Vector3())
  let min=Infinity
  for(let k=0;k<=angle*2;k++){
    const r=Math.PI/180*(k/2)*sign,c=Math.cos(r),s=Math.sin(r)
    for(const [x0,y,z0] of pts){
      const x=V.x+pivot.x+x0*c+z0*s,z=V.z+pivot.z+z0*c-x0*s
      const height=G.floor+pivot.y+y
      // Wall protection bumper occupies a shallow wall band at the low level.
      const pad=height>.50&&height<.75?.025:0
      min=Math.min(min,x-G.left-pad,garageRight(z)-x-pad,z-G.back,G.doorZ-.06-z)
    }
  }
  return min
}
test('按真实侧门、备胎、尾门逐顶点采样扫掠且未穿过R2转折墙；R4不得直接全开尾门',()=>{
  for(const axle of ['front','rear'])for(const side of ['left','right']){
    const p=near.getObjectByName('door-'+axle+'-'+side)
    const gap=sweptClearance(p,60,p.userData.openingSign)
    assert.ok(gap>.12,axle+'-'+side+' margin '+gap)
  }
  const tail=model.parts.near.fascia.tailgate
  assert.ok(sweptClearance(tail,40,1)>.025,'closed garage safe up to 40deg only')
  assert.ok(sweptClearance(tail,60,1)<0,'the full tailgate arc enters the rear wall')
})
test('实际车体全部近景顶点有R2车体或后视镜碰撞包络覆盖',()=>{
  const coords=verticesRelative(near,model.root),tol=.004
  for(const [x,y,z] of coords){
    const insideBody=Math.abs(x)<=V.bodyWidth/2+tol&&y>=-tol&&y<=V.height+tol&&Math.abs(z)<=V.length/2+tol
    const insideMirror=Math.abs(x)<=V.mirrorWidth/2+tol&&Math.abs(y-V.mirrorY)<=.075+tol&&
      Math.abs(z+V.z-V.mirrorZ)<=V.mirrorDepth/2+tol
    assert.ok(insideBody||insideMirror,'uncovered vehicle geometry '+[x,y,z])
  }
})

test('左舵的方向盘、仪表与脚踏板跟随驾驶位，副座扶手位于另一侧',()=>{
  for(const p of Object.values(model.parts)){
    assert.ok(p.dashboard.steering.position.x>.4)
  }
  for(const name of ['driver-instrument-screen','driver-headlight-controls','driver-pedal-controls']){
    assert.ok(near.getObjectByName(name).position.x>.4,name)
  }
  assert.ok(near.getObjectByName('passenger-safety-grab-handle').position.x<-.4)
  assert.ok(model.root.userData.r4PassengerAnchor[0]<0)
})
