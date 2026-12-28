import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3,PerspectiveCamera} from 'three'
import {courtyardCenters,courtyardDimensions as D} from './courtyard-door.js'
import {createShop} from './index.js'
import meta from './shop.json' with {type:'json'}
import {mountShop,SIDEWALK} from '../../src/city/shop.js'
import {createStorage,createMemoryBackend} from '../../src/runtime/storage/index.js'
import {shopStorage} from '../../src/runtime/storage/profile.js'

const near=(a,b,eps=1e-5)=>Math.abs(a-b)<=eps
const settleIO=()=>new Promise(resolve=>setTimeout(resolve,0))
const stateKey='home',version=1
function fixture(t,{storage=createStorage({backend:createMemoryBackend()}),deferRead=false}={}){
  const messages=[],pulls=[],feet=new Vector3()
  let time=0,releaseRead
  const shop=mountShop(meta,ctx=>createShop({
    ...ctx,
    storage:deferRead?{...ctx.storage,read:(...args)=>new Promise(resolve=>{
      releaseRead=()=>ctx.storage.read(...args).then(resolve)
    })}:ctx.storage,
    interact(mesh,use,range){
      ctx.interact(mesh,use,range)
      if(mesh.name.startsWith('pull-'))pulls.push({mesh,use})
    }
  }),message=>messages.push(message),{},undefined,{storage})
  t.after(()=>shop.dispose())
  const scoped=shopStorage(storage,meta.id)
  const camera=new PerspectiveCamera(66,1,.035,100)
  function frame(x=6.55,z=-1.3,dt=1/60,y=.074){
    feet.set(x,y+SIDEWALK,z)
    shop.update(time+=dt,dt,feet)
    shop.root.updateMatrixWorld(true)
  }
  function fly(dt=1/60){shop.update(time+=dt,dt,null);shop.root.updateMatrixWorld(true)}
  function frames(n,x=6.55,z=-1.3,y=.074,dt=1/60){
    for(let i=0;i<n;i++)frame(x,z,dt,y)
  }
  function centers(){return [0,1,2,3].map(i=>shop.root.getObjectByName('courtyard-sash-'+i).position.z)}
  function progress(){return (centers()[3]-courtyardCenters(0)[3])/(courtyardCenters(1)[3]-courtyardCenters(0)[3])}
  function pick(i,side,{trigger=true,x}={}){
    const target=pulls.find(p=>p.mesh.parent.name==='courtyard-sash-'+i&&p.mesh.name==='pull-'+side)
    assert(target,'missing moving pull')
    shop.root.updateMatrixWorld(true)
    const center=new Box3().setFromObject(target.mesh).getCenter(new Vector3())
    const pos=x??(side==='living'?6.55:8.05)
    frame(pos,center.z,0)
    camera.position.set(pos,1.51+SIDEWALK,center.z)
    camera.lookAt(center);camera.updateMatrixWorld(true)
    const action=shop.pick(camera)
    assert.ok(action?.obj?.children?.[0]===target.mesh,'host raycast target '+i+' '+side+' got '+action?.obj?.children?.[0]?.parent?.name+'/'+action?.obj?.children?.[0]?.name)
    if(trigger)action.use()
    return target.mesh
  }
  return {shop,frame,fly,frames,progress,centers,pick,pulls,messages,scoped,releaseRead:()=>releaseRead()}
}
function end(f,closed){
  assert.ok(near(f.progress(),Number(closed)), 'expected settled '+closed+' got '+f.progress())
}

test('中庭四扇厚度、轨道、后叠前合和搭接：每个半开状态连续无穿隙',()=>{
  assert.equal(D.tracks.length,4);assert.ok(near(D.tracks[1]-D.tracks[0],.063))
  const open=courtyardCenters(0),closed=courtyardCenters(1)
  assert.ok(near(closed[0]-D.width/2,D.sealMin))
  assert.ok(near(closed[3]+D.width/2,D.sealMax))
  assert.ok(D.openClear>2.85&&D.openClear<3)
  assert.ok(open[0]-D.width/2>D.railMin)
  for(let n=0;n<=400;n++){
    const p=n/400,centers=courtyardCenters(p)
    for(let i=0;i<4;i++){
      assert.ok(centers[i]-D.width/2>=D.sealMin-1e-9)
      assert.ok(centers[i]+D.width/2<=D.sealMax+1e-9)
      if(i)assert.ok(centers[i]-centers[i-1]<=D.width-D.overlap+1e-9)
    }
  }
  assert.ok(courtyardCenters(.15)[3]>open[3]&&near(courtyardCenters(.15)[2],open[2]))
})
test('真实双侧把手可拾取，逐扇开合时间、半开通行、关全洞、后回廊与二楼',async t=>{
  const f=fixture(t);await settleIO()
  assert.equal(f.pulls.length,8)
  for(let i=0;i<4;i++){
    const sash=f.shop.root.getObjectByName('courtyard-sash-'+i)
    const pane=sash.getObjectByName('laminated-single-pane')
    assert.equal(pane.geometry.index.count,6)
    assert.equal(pane.geometry.attributes.position.count,4)
    assert.equal(pane.material.transparent,true)
    assert.equal(pane.material.depthWrite,false)
    assert.equal(pane.material.forceSinglePass,true)
    assert.equal(pane.userData.townShadow.cast,false)
    assert.equal(pane.userData.townShadow.dynamic,true)
  }
  f.frame();end(f,false)
  assert.equal(f.shop.accessible(7.33,-1.1),true)
  // The parked first leaf is a real static height-aware collider.
  const stack=f.shop.cuboids.find(c=>near(c.center.x,D.tracks[0])&&near(c.half.z,D.width/2))
  assert.ok(stack&&stack.bounds.max.y<3.3&&stack.bounds.min.z>=D.railMin)
  assert.equal(f.shop.accessible(D.tracks[3],-3.25),false)
  const before=f.pick(0,'living')
  end(f,false) // click cannot teleport
  const t0=f.centers()
  f.frames(25)
  assert.ok(f.progress()>.08&&f.progress()<.5)
  assert.ok(f.centers()[3]>t0[3])
  assert.ok(near(f.centers()[0],t0[0])) // parked anchor
  assert.equal(f.shop.accessible(7.30,-.50),true)
  f.frames(35)
  assert.ok(f.progress()>.3&&f.progress()<.9)
  f.pick(3,'garden',{trigger:false})
  f.pick(3,'living',{trigger:false})
  const halfway=f.centers()[3]
  assert.ok(halfway>t0[3]+.9)
  let elapsed=60/60
  while(f.progress()<1&&elapsed<3){f.frames(1);elapsed+=1/60}
  assert.ok(elapsed>=1.5&&elapsed<=2.5,'full close '+elapsed)
  t.diagnostic('full close '+elapsed.toFixed(3)+'s')
  end(f,true)
  for(let z=-3.65;z<.24;z+=.04)assert.ok((z>=stack.bounds.min.z-.21&&z<=stack.bounds.max.z+.21)||D.tracks.slice(1).some(x=>!f.shop.accessible(x,z)),'closed passage at '+z)
  assert.equal(f.shop.accessible(7.3,-4.45),true,'north return corridor')
  assert.ok(near(f.shop.rainIsolation,.56))
  // Release the XZ-only gate when physical feet are upstairs. Static
  // cuboids are low enough to preserve the second floor.
  f.frame(7.33,-1.7,1/60,3.30)
  assert.equal(f.shop.accessible(7.33,-1.7),true)
  f.frame(6.55,-1.7)
  assert.equal(f.shop.accessible(7.33,-1.7),false)
  f.pick(3,'garden')
  end(f,true)
  let openTime=0
  while(f.progress()>0&&openTime<3){f.frames(1,8.05,-.8);openTime+=1/60}
  assert.ok(openTime>=1.5&&openTime<=2.5)
  t.diagnostic('full open '+openTime.toFixed(3)+'s')
  end(f,false)
  assert.equal(f.shop.accessible(7.33,-1.1),true)
  assert.equal(f.shop.accessible(D.tracks[3],-3.18),false)
  assert.ok(before.parent.position.z===courtyardCenters(0)[0])
  await settleIO();assert.equal((await f.scoped.read(stateKey,version)).closed,false)
})

test('中途反向、连续点击与高dt保护：门位连续，实际门禁存档只落稳态',async t=>{
  const f=fixture(t);await settleIO()
  f.pick(0,'living');f.frames(45)
  const q=f.progress()
  assert.ok(q>.25&&q<.7)
  assert.equal((await f.scoped.read(stateKey,version))?.closed,undefined)
  f.pick(3,'garden')
  assert.ok(near(f.progress(),q))
  f.frames(20,8.05,-.8)
  assert.ok(f.progress()<q)
  const mid=f.progress()
  // Rapid clicks do not reset travel or create a second animation.
  f.pick(3,'garden')
  f.pick(3,'garden')
  f.pick(3,'garden')
  assert.ok(near(f.progress(),mid))
  f.frames(180)
  end(f,true)
  await settleIO()
  assert.equal((await f.scoped.read(stateKey,version)).closed,true)
  f.pick(3,'living')
  f.frame(6.55,-1.3,.5)
  assert.ok(f.progress()>0&&f.progress()<1)
  f.frames(180)
  end(f,false)
})
test('真实 host 防夹：物理脚位于新门段则拒绝并撤销已启用的新gate，保持旧安全姿势',async t=>{
  const f=fixture(t);await settleIO()
  f.pick(0,'living')
  f.frames(28,6.55,-1.3)
  const start=f.progress()
  assert.ok(start>0&&start<.5)
  // Player occupies a future portion; no moving mesh is commanded through
  // their expanded capsule. Existing occupied region remains blocked.
  const obstructionZ=-.70
  assert.equal(f.shop.accessible(7.33,obstructionZ),true)
  let previous=f.progress(),stopped=false
  for(let n=0;n<150;n++){
    f.frame(7.33,obstructionZ,1/60)
    const now=f.progress()
    if(f.messages.some(m=>m.includes('门轨上的人'))){
      assert.ok(now>=0&&now<=previous+1e-7,'no further closure on refusal')
      assert.equal(f.shop.accessible(7.33,obstructionZ),true)
      stopped=true;break
    }
    previous=now
  }
  assert.ok(stopped)
  f.frames(180,7.33,obstructionZ)
  end(f,false)
  assert.equal(f.shop.accessible(7.33,obstructionZ),true)
  assert.equal(f.shop.accessible(D.tracks[3],-3.15),false)
  f.frame(6.55,-1.3);f.pick(0,'living');f.frames(160)
  end(f,true)
})
test('室内雨隔离随实际门缝变化，庭院、二层、屋顶不受请求即时跳变',async t=>{
  const f=fixture(t);await settleIO()
  f.frame(6.55,-1.7)
  assert.ok(near(f.shop.rainIsolation,.29))
  f.pick(0,'living')
  f.frame(6.55,-1.7,0)
  assert.ok(near(f.shop.rainIsolation,.29))
  f.frames(60,6.55,-1.7)
  assert.ok(f.shop.rainIsolation>.29&&f.shop.rainIsolation<.56)
  f.frame(9.1,-1.7,0)
  assert.equal(f.shop.rainIsolation,0)
  f.frame(6.55,-1.7,0,3.30)
  assert.ok(near(f.shop.rainIsolation,.56))
  f.frame(4.66,-1.7,0,6.54)
  assert.equal(f.shop.rainIsolation,0)
  f.frames(120,6.55,-1.7)
  assert.ok(near(f.shop.rainIsolation,.56))
})
test('刷新恢复已保存关闭/开启，迟到的旧读不覆盖实际用户命令',async t=>{
  const storage=createStorage({backend:createMemoryBackend()})
  const save=shopStorage(storage,meta.id)
  await save.transact(stateKey,version,()=>({data:{closed:true,living:false},result:true}))
  const f=fixture(t,{storage});await settleIO();end(f,true)
  f.frame();assert.equal(f.shop.accessible(7.33,-1.7),false)
  f.pick(3,'garden');f.frames(180);end(f,false)
  await settleIO();assert.deepEqual(await save.read(stateKey,version),{closed:false,living:false})
  f.shop.dispose()
  const refreshed=fixture(t,{storage});await settleIO();end(refreshed,false)
  refreshed.shop.dispose()
  await save.transact(stateKey,version,old=>({data:{...old,closed:true},result:true}))
  const late=fixture(t,{storage,deferRead:true})
  late.frame();late.pick(0,'living');late.frames(34)
  let q=late.progress()
  late.pick(3,'garden');late.releaseRead();await settleIO()
  assert.ok(near(late.progress(),q))
  late.frames(180)
  end(late,false)
  await settleIO()
  assert.equal((await save.read(stateKey,version)).closed,false,'last user command must win the saved endpoint too')
})

test('北回廊滑门双面操作、阻挡、跨层释放、防夹及恢复',async t=>{
  const f=fixture(t)
  await settleIO()
  const door=f.shop.root.getObjectByName('gallery-glass-slider')
  function toggle(z){
    f.frame(8.89,z)
    const cam=new PerspectiveCamera(66,1,.035,100)
    cam.position.set(8.89,1.6+SIDEWALK,z)
    cam.lookAt(8.89,1.31,-3.975);cam.updateMatrixWorld()
    const h=f.shop.pick(cam)
    assert.ok(h?.obj?.children?.[0]?.name.startsWith('gallery-'))
    h.use()
  }
  function handle(inside){
    const pull=door.getObjectByName(inside?'gallery-hall-pull':'gallery-garden-pull')
    const target=new Box3().setFromObject(pull).getCenter(new Vector3())
    const z=inside?-4.85:-2.88
    f.frame(target.x,z)
    const cam=new PerspectiveCamera(66,1,.035,100)
    cam.position.set(target.x,1.59+SIDEWALK,z)
    cam.lookAt(target);cam.updateMatrixWorld()
    const h=f.shop.pick(cam)
    assert.equal(h?.obj?.children?.[0]?.name,pull.name)
    h.use()
  }
  f.frames(2)
  assert.ok(f.shop.accessible(8.84,-3.975))
  handle(true);f.frames(90)
  assert.ok(near(door.position.x,8.84))
  for(let x=8.11;x<9.58;x+=.04)assert.ok(!f.shop.accessible(x,-3.975))
  await settleIO()
  assert.equal((await f.scoped.read(stateKey,version)).galleryClosed,true)
  f.frame(8.84,-3.975,.02,3.30)
  assert.ok(f.shop.accessible(8.84,-3.975))
  handle(false);f.frames(90)
  assert.ok(f.shop.accessible(8.84,-3.975))
  handle(false);f.frames(120,8.84,-3.975)
  assert.ok(f.messages.some(s=>s.includes('回开')))
  assert.ok(f.shop.accessible(8.84,-3.975))
  handle(true);f.frames(90);toggle(-2.8);f.frames(90)
  assert.ok(f.shop.accessible(8.84,-3.975))
})

test('客厅四联门的玻璃可从两侧直接操作',async t=>{
  const f=fixture(t)
  await settleIO()
  for(const x of [6.48,8.24]){
    const z=f.centers()[3]
    f.frame(x,z)
    const cam=new PerspectiveCamera(66,1,.035,100)
    cam.position.set(x,1.57+SIDEWALK,z);cam.lookAt(7.30,1.52,z);cam.updateMatrixWorld()
    const h=f.shop.pick(cam)
    assert.equal(h?.obj.children[0].name,'laminated-single-pane')
    h.use();f.frames(135,x,z)
    end(f,x<7)
  }
})
