import test from 'node:test'
import {join} from 'node:path'
import {discoverShops} from '../scripts/catalog.mjs'
import {compileShop,root} from '../scripts/build.mjs'
import assert from 'node:assert/strict'
import {Group,Scene,Texture,Vector3,PerspectiveCamera} from 'three'
import {createLayout,SIDE,toLocal,toWorld} from '../src/city/layout.js'
import {createStreet} from '../src/city/street.js'
import {createFlight} from '../src/city/overview.js'
import {SIDEWALK} from '../src/city/shop.js'
import {createScope} from '../src/core/runtime.js'
import {initPhysics} from '../src/runtime/physics/index.js'
import {createWalk,updateStreet} from '../src/runtime/player/town.js'
import {createEye} from '../src/runtime/player/camera.js'

await initPhysics()
const dt=1/60
function entry(lot,x,z,facing='south',build=c=>c.box(2,1,0,1,1,1,0)){
  return {meta:{apiVersion:1,lot,position:{x,z},facing,id:'shop-'+lot,
    indoor:[-3,-4,3,1],name:'铺位'+lot,author:'测试'},factory:()=>build}
}
const catalog=[entry(21,0,1,'north'),entry(4,-1,0,'east'),
  entry(5,1,0,'west'),entry(7,0,-1),entry(30,-2,-3,'east')]
function town(t,entries,startAt){
  const home={ground:new Group(),town:new Group(),glowMap:new Texture(),obstacles:[],
    reflection:{texture:new Texture()},clock:{value:0},store:{announce(){}}}
  const scene=new Scene(),layout=createLayout(entries)
  const street=createStreet(scene,home,entries,startAt,null,layout)
  const owner=createScope('grid')
  const walk=createWalk(owner,street,home)
  let time=0
  function move(frames,x=0,z=0){
    for(let i=0;i<frames;i++){
      updateStreet(street,walk,{dt,time:time+=dt,rain:0})
      walk.update({dt},{x,z})
    }
  }
  t.after(()=>{owner.dispose();street.dispose();assert.equal(scene.children.length,0)})
  return {scene,layout,street,walk,move}
}

test('网格留出原点，跨象限空地无遗漏或重叠，稀疏地址不逐格创建场景',()=>{
  const grid=createLayout(catalog)
  assert.deepEqual([grid.minX,grid.minZ,grid.maxX,grid.maxZ],[-32,-48,16,16])
  for(let z=-3;z<=1;z++)for(let x=-2;x<=1;x++){
    const plot=grid.at(x,z)
    const matches=grid.gaps.filter(r=>Math.abs(x*SIDE-r.x)<r.w*8 && Math.abs(z*SIDE-r.z)<r.d*8)
    assert.equal(matches.length,plot.empty?1:0)
    const world=toWorld(plot,2,-3)
    assert.deepEqual(toLocal(plot,world.x,world.z),{x:2,z:-3})
    assert.equal(grid.atWorld(world.x,world.z).lot,plot.lot)
  }
  const distant=createLayout([entry(20000,-1024,1024),entry(77,1024,-1024)])
  assert.ok(distant.gaps.length<=6)
  assert.equal(distant.gaps.reduce((sum,r)=>sum+r.w*r.d,0),2049**2-3)
  assert.equal(distant.at(0,0).lot,0)
  assert.equal(distant.at(20000,0),null)
})

test('横竖屏鸟瞰覆盖所有象限，店铺直达与自由视角按 X 和 Z 选择落点',()=>{
  const grid=createLayout(catalog)
  for(const [w,h] of [[1280,720],[390,844]]){
    const f=createFlight(catalog,null,{matches:true},grid)
    f.resize(w,h)
    f.camera.updateMatrixWorld()
    for(const x of [-40,24])for(const z of [-56,24])for(const y of [-.8,7.2]){
      const p=new Vector3(x,y,z).project(f.camera)
      assert.ok(Math.abs(p.x)<.94 && Math.abs(p.y)<.8 && Math.abs(p.z)<1)
    }
    for(const shop of f.shops){
      f.goTo(shop)
      const plot=grid.byLot.get(shop.lot)
      assert.equal(f.lot,shop.lot)
      assert.ok(toLocal(plot,f.camera.position.x,f.camera.position.z).z>0)
      f.look(.01,-.01)
      assert.equal(f.lot,shop.lot)
    }
    f.camera.position.set(0,18,16)
    f.camera.rotation.set(-Math.PI/2,0,0)
    assert.equal(f.lot,21)
    f.camera.position.set(0,18,-16)
    assert.equal(f.lot,7)
    f.camera.position.set(-9,1.6,0)
    f.camera.rotation.set(0,Math.PI/2,0)
    assert.equal(f.lot,4)
  }
})

test('低空斜穿地块角部时，导航和步行落点均选中射线进入的店铺',t=>{
  const entries=[entry(21,0,1,'north'),entry(22,-1,-1,'east')]
  const f=createFlight(entries)
  f.resize(1280,720)
  f.camera.position.set(-20.5,1.6,7)
  f.camera.lookAt(-19.5,1.6,8)
  f.look(0,0)
  // The ray enters at (-8,19.5) and misses the inscribed circle by 13 cm.
  assert.equal(f.selection,'shop-21')
  assert.equal(f.lot,21)
  const {street,walk}=town(t,entries,f.selection)
  assert.equal(street.lot,21)
  assert.equal(walk.pose.x,0)
  assert.equal(walk.pose.z,SIDE-7.55)
})

test('低空瞄准取最近的前向交点，处理平行射线、共边和空地',()=>{
  const f=createFlight([entry(1,1,3),entry(2,-1,0),entry(21,0,1)])
  f.resize(1280,720)
  function aim(x,z,dx,dz){
    f.camera.position.set(x,1.6,z)
    f.camera.lookAt(x+dx,1.6,z+dz)
    return f.lot
  }
  assert.equal(aim(-19,8.5,1,1),21) // Later crosses lot 1.
  assert.equal(aim(-30,8.1,1,0),21) // Skims past lots 2 and 0.
  assert.equal(aim(-30,8,1,0),21) // Along the boundary, z=8 belongs to row 1.
  assert.equal(aim(-8,0,-1,0),2) // On a shared edge, looking away from lot 0.
  assert.equal(aim(-8,0,1,0),0)
  assert.equal(aim(0,20,0,1),21) // Camera is inside the plot.
  assert.equal(aim(-20.5,10,0,1),2) // No hit, use the nearest shop to the camera.
})

for(const [facing,dx,dz] of [['north',0,-1],['east',1,0],['south',0,1],['west',-1,0]]){
  test(facing+' 店铺门前落地，按 W 进店，坐下瞄准，起身后由柜台拦住',t=>{
    let local,inside,ordered=false
    const shop=entry(52,-1,1,facing,c=>{
      c.cuboid(0,.45,-2,4,.9,.4)
      c.block(2,0,.4,2)
      c.interact(c.box(0,.56,-.85,.32,.32,.32,0),()=>c.rest([0,1.18,-.85],[.66,1.22,-2]))
      c.interact(c.box(.66,1.22,-2,.2,.2,.2,0),()=>{ordered=true})
      return {update(frame){inside=frame.inside;local=frame.player?.clone()}}
    })
    const {street,walk,move,scene}=town(t,[shop],shop.meta.id)
    const p=walk.pose,plot=street.plot
    assert.equal(p.x,-16+dx*7.55)
    assert.equal(p.z,16+dz*7.55)
    const wall=toWorld(plot,2,0)
    assert.equal(street.canWalk(wall.x,wall.z),false)
    move(178,0,-1)
    move(5)
    assert.ok(inside && Math.abs(local.x)<.03 && local.z>0 && local.z<.7)
    const camera=new PerspectiveCamera(66,1,.035,60)
    const eye=createEye(camera,{play(){}},{matches:true})
    eye(p)
    const chair=scene.getObjectByName(shop.meta.id).localToWorld(new Vector3(0,.56,-.85))
    camera.lookAt(chair)
    camera.updateMatrixWorld()
    street.action(street.pick(camera))
    move(2)
    assert.ok(street.seatedShop)
    eye(p)
    camera.updateMatrixWorld()
    street.action(street.pick(camera))
    assert.ok(ordered)
    move(100,0,-1)
    assert.equal(street.seatedShop,null)
    assert.ok(local.z> -1.65 && local.z< -1.5)
  })
}

test('从便利店过马路进对面店，沿横街、后巷和空地连续走到西北角',t=>{
  const {walk,street,move}=town(t,catalog)
  const p=walk.pose
  function reach(axis,target){
    const sign=Math.sign(target-p[axis])
    for(let i=0;i<1400 && sign*(target-p[axis])>.025;i++){
      move(1,axis==='x'?sign:0,axis==='z'?sign:0)
      assert.ok(p.y>-.05)
    }
    assert.ok(Math.abs(p[axis]-target)<.05,`到 ${axis}=${target} 时停在 ${p.x},${p.z}`)
    move(2)
  }
  reach('x',0)
  reach('z',16)
  assert.equal(street.lot,21)
  reach('z',7.45)
  reach('x',-8.55)
  assert.equal(street.lot,4)
  reach('z',-8.55)
  assert.ok(street.plot.empty)
  reach('x',-24.5)
  reach('z',-48)
  reach('x',-32)
  assert.equal(street.lot,30)
  assert.ok(!street.canWalk(-40,-48) && !street.canWalk(-32,-56))
})

test('同列的相邻铺位按实际距离加载碰撞，编号相邻的远处铺位不加载',t=>{
  const {street}=town(t,[entry(2,0,1),entry(1,4,4),entry(600,0,-1),entry(99,1,1)])
  const visits=[]
  street.frame(0,dt,{position:new Vector3(0,0,0)},0,(n,walls,shop)=>{if(shop)visits.push(n)})
  assert.deepEqual(visits,[600,2,99])
})

test('铺位号与横坐标解耦，旋转后的室内门按本地脚底位置防夹',t=>{
  let close
  const shop=entry(1,1,1,'west',ctx=>{
    ctx.box(0,1,-2,.5,1,.1,0)
    close=ctx.gate(0,-1,1,.05)
  })
  const {street,layout}=town(t,[shop,entry(9,2,0)],shop.meta.id)
  assert.equal(layout.atWorld(16,0).empty,true)
  assert.notEqual(layout.atWorld(16,0).lot,1)
  assert.equal(layout.atWorld(16,16).lot,1)
  const body={position:new Vector3(17.1,SIDEWALK,16)}
  street.frame(1,dt,body,0)
  assert.equal(close(true),false)
  body.position.x=18
  assert.equal(close(true),true)
  assert.equal(street.canWalk(17,16),false)
  assert.equal(street.canWalk(16,15),true)
  assert.equal(street.canWalk(17,0),true)
  close(false)
  assert.equal(street.canWalk(17,16),true)
})

test('正式街区六家实店形成相对的两排，并可从便利店跨街步行至第二排',async t=>{
  const entries=await Promise.all((await discoverShops(join(root,'shops'))).map(async meta=>{
    const source=await compileShop(meta)
    const {createShop}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
    return {meta,factory:()=>createShop}
  }))
  const {layout,scene,street,walk,move}=town(t,entries)
  assert.equal(layout.byLot.size,6)
  for(let col=0;col<3;col++){
    assert.equal(layout.at(col,0).lot,col)
    assert.equal(layout.at(col,0).facing,'south')
    assert.equal(layout.at(col,1).lot,col+3)
    assert.equal(layout.at(col,1).facing,'north')
  }
  for(const {meta} of entries)assert.ok(scene.getObjectByName(meta.id),meta.id)
  const f=createFlight(entries,null,{matches:true},layout)
  for(const [w,h] of [[1440,900],[390,844]]){
    f.resize(w,h)
    f.camera.updateMatrixWorld()
    for(const plot of layout.byLot.values()){
      const roof=new Vector3(plot.x,7.2,plot.z).project(f.camera)
      assert.ok(Math.abs(roof.x)<1 && Math.abs(roof.y)<1 && Math.abs(roof.z)<1,plot.id)
    }
  }
  move(50,0,1)
  assert.equal(street.lot,3)
  assert.ok(walk.pose.z>8 && walk.pose.y>-.05)
  for(const shop of f.shops.filter(shop=>shop.lot>=3)){
    f.goTo(shop)
    assert.equal(f.lot,shop.lot)
    const plot=layout.byLot.get(shop.lot)
    assert.ok(toLocal(plot,f.camera.position.x,f.camera.position.z).z>0,shop.id)
  }
})
