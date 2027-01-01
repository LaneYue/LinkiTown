import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createLayout} from '../src/city/layout.js'
import {createMarket} from '../src/city/market.js'
import {createHillside} from '../src/city/hillside.js'
import {disposeTree} from '../src/city/shop.js'
import {createEnvironment} from '../src/render/environment.js'

for(const extended of [false,true])test('东翼弯道按步行距离露出门面，两侧巷、花阶和东坡净道连续'+(extended?'（向东扩建）':''),t=>{
  const entries=extended?[{meta:{lot:8,id:'hill-test',slot:'hill-n5'}}]:[]
  const layout=createLayout(entries,{terraced:true})
  const base=layout.market.minX
  assert.equal(base,extended?88:56)
  const ground=new T.Group(),hill=new T.Group()
  const home={environment:createEnvironment('day'),clock:{value:0},glowMap:new T.Texture(),reflection:{texture:new T.Texture()}}
  t.after(()=>{
    for(const g of [ground,hill])disposeTree(g)
    home.environment.dispose()
    home.reflection.texture.dispose()
    home.glowMap.dispose()
  })
  const market=createMarket(ground,layout.market,home)
  const garden=createHillside(hill,layout.hillside,home)
  const path=garden.ground.getObjectByName('east-paving')
  const {course,position}=path.geometry.attributes
  assert.equal(course.count,position.count)
  assert.ok(path.geometry.index.count/3<10000,'batched lane triangle budget')
  const lights=path.material.uniforms.edgeLights.value
  assert.equal(lights.length,5)
  for(const light of lights){
    const t=(-10.88-light.z)/17.77
    assert.ok(Math.abs(light.x-base-36.86-1.01*Math.sin(2*Math.PI*t-.43)-2.335)<.001)
    assert.ok(Math.abs(light.y-garden.groundHeightAt(light.x,light.z)-.472)<.001)
  }
  let top=0,joint=0
  for(let i=0;i<position.count;i++){
    const offset=position.getY(i)-garden.groundHeightAt(base+position.getX(i),position.getZ(i))
    assert.ok(Math.abs(offset)<.012,'the visible paving follows the physics ramp')
    if(course.getW(i)===1)top++
    if(course.getW(i)<.3&&offset<-.007)joint++
  }
  assert.ok(top>100&&joint>100,'separate slabs and recessed joints')
  let trees=0,beds=0
  hill.traverse(mesh=>{
    if(mesh.material?.defines?.KEYAKI)trees++
    if(!mesh.material?.defines?.GARDEN)return
    beds++
    assert.equal(mesh.material.uniforms.edgeLights.value,lights)
    const p=mesh.geometry.attributes.position
    for(let i=0;i<p.count;i++){
      const z=p.getZ(i),t=(-10.88-z)/17.77
      if(t<=0||t>=1)continue
      const mid=36.86+1.01*Math.sin(2*Math.PI*t-.43)
      assert.ok(Math.abs(p.getX(i)-mid)>1.94,'garden keeps the path clear')
    }
  })
  assert.ok(trees&&beds)
  ground.updateMatrixWorld()
  function visible(x,z,tx,ty,tz){
    const eye=new T.Vector3(base+x,1.58,z)
    const delta=new T.Vector3(base+tx,ty,tz).sub(eye)
    const ray=new T.Raycaster(eye,delta.clone().normalize(),.01,delta.length()-.3)
    return !ray.intersectObject(ground).length
  }
  assert.ok(visible(-18.5,8.15,21.9,6.45,8.1),'hours sign visible from the street')
  for(const target of [[21.9,6.45,15],[24,1.6,13.615]]){
    assert.ok(!visible(-18.5,8.15,...target),'partial view from east crossing')
    assert.ok(visible(-2,8.3,...target),'clear from the bend')
  }
  for(const [x,z] of [[2.6,11.42],[2.51,19],[17,11.625],[17,15.605]])
    assert.equal(market.canWalk(base+x,z),false,'blocked '+[x,z])
  for(let i=0;i<=140;i++){
    const t=i/140,x=base+7.1*t,z=8-2.3*T.MathUtils.smoothstep(t,0,1)
    for(const dz of [-2.5,0,2.5])assert.ok(market.canWalk(x,z+dz),'road bend '+[x,z+dz])
  }
  for(let i=0;i<=240;i++){
    const x=base+i*.1
    for(const z of [12.715,13.615,14.515])assert.ok(market.canWalk(x,z),'market walk '+[x,z])
    if(i>=113)for(const z of [-4.5,20.15])assert.ok(market.canWalk(x,z),'delivery passage '+[x,z])
  }
  for(let i=0;i<=130;i++)assert.ok(market.canWalk(base+4.3,5-.1*i))
  for(let i=0;i<=145;i++){
    const z=-10.4-i*.1
    for(const x of [3.41,4.31,5.21])assert.ok(garden.canWalk(base+x,z),'stairs '+[x,z])
  }
  for(let i=0;i<=400;i++){
    const x=i*.1,z=-40+5.5*Math.sin(Math.PI*x/48)*T.MathUtils.smoothstep(x,0,7)
    for(const dz of [-1.8,0,1.8])assert.ok(garden.canWalk(base+x,z+dz),'upper lane '+[x,z+dz])
  }
  for(let i=0;i<=100;i++){
    const t=i/100,z=-10.88-17.77*t,x=base+36.86+1.01*Math.sin(2*Math.PI*t-.43)
    for(const dx of [-.9,0,.9])assert.ok(garden.canWalk(x+dx,z),'east ramp '+[x,z])
    assert.ok(garden.canWalk(base+22+14.5*t,-11.7+1.7*t),'garden footpath to the ramp')
    assert.ok(Math.abs(garden.groundHeightAt(x,z)-(.005+4.2*t))<.001)
  }
  assert.ok(!garden.canWalk(base+21.56,-13.95))
  assert.ok(!garden.canWalk(base+16.31,-30.12))
  const rooms=hill.getObjectByName('chikyuya-interior')
  for(const name of ['AntiqueShop','Parlour','Luthier','MusicRoom'])
    assert.ok(rooms.getObjectByName(name)?.children.length,name)
  assert.ok(garden.canWalk(base+22,-28.65))
  assert.ok(!garden.canWalk(base+22,-26,4.385),'upstairs chair')
  assert.ok(garden.canWalk(base+22,-26,.965),'open workshop aisle below the chair')
  const light=hill.getObjectByName('chikyuya-curtains').material.uniforms.uEmissiveIntensity
  const daytime=light.value
  home.environment.select('rain')
  assert.ok(light.value>daytime)
})
