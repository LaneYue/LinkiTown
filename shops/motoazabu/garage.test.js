import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3,PerspectiveCamera,Matrix4} from 'three'
import {GARAGE as G,VEHICLE as V,garageRight,garageContains,vehicleDoorPoint} from './garage-space.js'
import {garageDoorDimensions as D,garageDoorBottom,garageSlatPose} from './garage.js'
import {createGarageMotorSound} from './garage-motor.js'
import {createShop} from './index.js'
import meta from './shop.json' with {type:'json'}
import {mountShop,SIDEWALK} from '../../src/city/shop.js'
import {createStorage,createMemoryBackend} from '../../src/runtime/storage/index.js'
import {shopStorage} from '../../src/runtime/storage/profile.js'
const near=(a,b,eps=1e-4)=>Math.abs(a-b)<=eps
const io=()=>new Promise(resolve=>setTimeout(resolve,0))
const scopedKey='home'
function fixture(t,{storage=createStorage({backend:createMemoryBackend()}),late=false}={}){
  const lines=[],buttons=new Map(),feet=new Vector3();let time=0,resolveRead
  const shop=mountShop(meta,ctx=>createShop({...ctx,
    storage:late?{...ctx.storage,read:(...args)=>new Promise(res=>{resolveRead=()=>ctx.storage.read(...args).then(res)})}:ctx.storage,
    interact(mesh,use,range){ctx.interact(mesh,use,range);if(mesh.name.startsWith('garage-open-')||mesh.name.startsWith('garage-close-')||mesh.name.startsWith('garage-stop-'))buttons.set(mesh.name,mesh)}
  }),text=>lines.push(text),{},undefined,{storage})
  t.after(()=>shop.dispose())
  const scoped=shopStorage(storage,meta.id),camera=new PerspectiveCamera(66,1,.035,100)
  function frame(x=-1.875,z=2.87,dt=1/60,y=G.floor,muted=false){
    feet.set(x,y+SIDEWALK,z)
    shop.update(time+=dt,dt,feet,muted);shop.root.updateMatrixWorld(true)
  }
  function frames(n,x=-1.875,z=2.87,y=G.floor,dt=1/60){for(let i=0;i<n;i++)frame(x,z,dt,y)}
  function q(){return (shop.root.getObjectByName('rubber-leading-edge').position.y-D.bottom)/D.travel}
  function pick(tag,side,trigger=true){
    const name='garage-'+tag+'-'+side,target=buttons.get(name)
    assert.ok(target)
    shop.root.updateMatrixWorld(true)
    const pos=new Box3().setFromObject(target).getCenter(new Vector3())
    if(side==='inside'){
      frame(-2.63,1.76,0)
      camera.position.set(-2.63,1.56+SIDEWALK,1.76)
    }else{
      frame(-1.875,2.87,0)
      camera.position.set(-1.875,1.56+SIDEWALK,2.87)
    }
    camera.lookAt(pos);camera.updateMatrixWorld(true)
    const h=shop.pick(camera)
    assert.ok(h?.obj?.children?.[0]===target,'actual host pick '+name+' got '+h?.obj?.children?.[0]?.name)
    if(trigger)h.use()
  }
  const finish=(target,x=-1.875,z=2.87)=>{
    let elapsed=0
    while(!near(q(),target)&&elapsed<7){frame(x,z);elapsed+=1/60}
    assert.ok(near(q(),target),'expected endpoint '+target+', got '+q())
    return elapsed
  }
  const blocked=()=>!shop.accessible(-3.9,G.doorZ)
  return {shop,frame,frames,q,pick,finish,blocked,buttons,lines,scoped,resolveRead:()=>resolveRead()}
}

test('全尺寸G-Class预留：深宽高、镜及四门60°设计扫掠、步行与地皮安全',()=>{
  assert.ok(G.front-G.back>=6.10)
  assert.ok(G.rearRight-G.left>=3.29)
  assert.ok(G.frontRight-G.left>=3.80)
  assert.ok(G.clearHeight-G.floor>V.height+.40)
  assert.ok(D.opening>3.60)
  assert.ok(G.outerLeft>=-6&&G.apron<=2.5&&G.outerRight<-.21)
  assert.ok(V.z-V.length/2-G.back>.60)
  assert.ok(G.doorZ-.06-(V.z+V.length/2)>.52)
  assert.ok(V.x-V.mirrorWidth/2-G.left>.70)
  assert.ok(G.frontRight-(V.x+V.mirrorWidth/2)>.70)
  assert.ok(G.rearRight-(V.x+V.bodyWidth/2)>=.42)
  for(const side of [-1,1])for(const hinge of V.doorHinges)for(let s=0;s<=120;s++){
    const [x,z]=vehicleDoorPoint(side,hinge,V.doorMaxAngle*s/120)
    assert.ok(x>G.left+.025&&x<garageRight(z)-.025,'door swing '+[x,z])
  }
  assert.ok(garageContains({x:-5.61,y:.082,z:-1}))
  assert.ok(!garageContains({x:-3.2,y:3.3,z:1}))
  assert.ok(!garageContains({x:-3.2,y:.082,z:2.20}))
})

test('31片真实等长帘片随垂直导轨和顶部卷筒移动，不缩放也不消失',()=>{
  assert.equal(D.slatCount,31)
  for(let i=0;i<D.slatCount;i++){
    const a=garageSlatPose(i,0),b=garageSlatPose(i,1)
    assert.ok(near(a.z,G.doorZ)&&near(a.angle,0))
    assert.ok(b.y>G.clearHeight&&b.y<3.10&&b.z<=G.doorZ+.001&&b.z>1.5)
  }
  for(let q=0;q<=1;q+=.01)for(let i=1;i<D.slatCount;i++){
    const a=garageSlatPose(i-1,q),b=garageSlatPose(i,q),l=Math.hypot(a.y-b.y,a.z-b.z)
    assert.ok(l>D.pitch*.92&&l<D.pitch*1.04,'continuous slat articulation not stretching')
  }
})

test('实际宿主的车库几何、边界、6控制器、真净空与卷帘实例尺寸',async t=>{
  const f=fixture(t);await io()
  assert.equal(f.buttons.size,6)
  assert.equal(f.shop.root.getObjectByName('garage-r3-size-calibration'),undefined)
  const group=f.shop.root.getObjectByName('g450d-near')
  const b=new Box3().setFromObject(group)
  assert.ok(near(b.max.x-b.min.x,V.mirrorWidth,.004))
  assert.ok(b.max.y-b.min.y>=1.95&&b.max.y-b.min.y<=V.height+.002)
  assert.ok(b.max.z-b.min.z>=4.85&&b.max.z-b.min.z<=V.length+.002)
  const clear=f.shop.cuboids.filter(c=>near(c.center.x,V.x)&&near(c.half.z,V.length/2))
  assert.equal(clear.length,1)
  const slats=f.shop.root.getObjectByName('rigid-curtain-slats'),m=new Matrix4(),scale=new Vector3()
  assert.equal(slats.count,31)
  assert.equal(slats.userData.townShadow.dynamic,true)
  for(let i=0;i<slats.count;i++){slats.getMatrixAt(i,m);scale.setFromMatrixScale(m);assert.ok(near(scale.x,1)&&near(scale.y,1)&&near(scale.z,1))}
  f.frame();assert.equal(f.blocked(),true)
  for(let z=2.8;z>=0;z-=.05)assert.equal(f.shop.accessible(0,z),true)
  const actual=new Box3().setFromObject(f.shop.root)
  assert.ok(actual.min.x>=-6.001&&actual.max.z<=2.501)
  f.pick('open','outside',false);f.pick('stop','inside',false);f.pick('close','outside',false)
})
test('全开全闭实测时长3–5秒、实际双面控制器、合理净高门禁、二层释放',async t=>{
  const f=fixture(t);await io();f.frame()
  f.pick('open','outside');assert.ok(near(f.q(),0))
  f.frames(95)
  assert.ok(f.q()>.25&&f.q()<.65)
  assert.equal(f.blocked(),true,'half-height does not fit capsule')
  const duration=95/60+f.finish(1)
  assert.ok(duration>=3&&duration<=5);t.diagnostic('full open '+duration.toFixed(3)+'s')
  assert.equal(f.blocked(),false)
  assert.ok(near(garageDoorBottom(f.q()),G.clearHeight))
  f.pick('close','inside')
  const closeTime=f.finish(0,-2.63,1.70)
  assert.ok(closeTime>=3&&closeTime<=5);t.diagnostic('full close '+closeTime.toFixed(3)+'s')
  assert.equal(f.blocked(),true)
  f.frame(-3.9,G.doorZ,1/60,3.30);assert.equal(f.blocked(),false)
  f.frame(-1.875,2.87);assert.equal(f.blocked(),true)
  f.pick('open','inside');f.finish(1,-2.63,1.70)
  assert.equal(f.blocked(),false,'occupant has an actual inner escape control')
})
test('实际暂停缓减速、连续反向与大dt不跳帘片',async t=>{
  const f=fixture(t);await io();f.frame()
  f.pick('open','outside');f.frames(75)
  const q=f.q();f.pick('stop','outside')
  assert.ok(near(q,f.q()))
  f.frames(35);const paused=f.q()
  assert.ok(paused>=q&&paused<.8)
  f.frames(35);assert.ok(near(f.q(),paused))
  f.pick('close','outside');f.frames(20)
  const mid=f.q();assert.ok(mid<paused)
  f.pick('open','inside');assert.ok(near(mid,f.q()))
  f.frame(-2.63,1.7,.5);assert.ok(f.q()>mid&&f.q()<1)
  f.pick('close','inside');f.pick('open','inside');f.pick('close','inside')
  f.finish(0,-2.63,1.70);assert.equal(f.blocked(),true)
})
test('光束防夹与底沿门禁拒绝：门轨真实脚、回弹、停止、从闭合重叠安全开启',async t=>{
  const f=fixture(t);await io();f.frame()
  f.frames(40,-5.30,G.doorZ+.26)
  assert.ok(near(f.q(),0),'approaching a settled closed shutter must never auto-open')
  assert.equal(f.blocked(),true)
  f.pick('open','outside');f.finish(1)
  f.pick('close','outside');f.frames(75)
  const before=f.q()
  f.frame(-3.9,G.doorZ,1/60)
  assert.ok(f.q()>=before-1e-8)
  assert.ok(f.lines.some(x=>x.includes('门下有人')))
  f.finish(1,-3.9,G.doorZ);assert.equal(f.blocked(),false)
  // If a restored closed door rearms with feet already beneath it, raising
  // while the host rejects a barrier is safer than leaving a visual lock.
  f.pick('close','outside');f.finish(0)
  f.frame(-3.9,G.doorZ,1/60,3.30)
  assert.equal(f.blocked(),false)
  f.frame(-3.9,G.doorZ)
  f.finish(1,-3.9,G.doorZ);assert.equal(f.blocked(),false)
})
test('车库光照与雨声实际联动，房内/室外/二楼与R1区域不串扰',async t=>{
  const f=fixture(t);await io()
  f.frames(50,-4.95,.3)
  const closed=f.shop.rainIsolation
  assert.ok(closed>.75)
  const led=f.shop.root.getObjectByName('sensor-led-diffusers')
  assert.ok(led.material.color.r>.8,'occupied closed garage keeps light for exiting')
  f.pick('open','outside');f.frames(95,-4.95,.3)
  assert.ok(f.shop.rainIsolation<closed&&f.shop.rainIsolation>.13)
  f.finish(1,-4.95,.3);assert.ok(f.shop.rainIsolation<.15)
  f.frame(-3.9,2.4);assert.equal(f.shop.rainIsolation,0)
  f.frame(-3.9,.3,0,3.3);assert.ok(near(f.shop.rainIsolation,.56))
  f.frame(6.55,-1.7);assert.ok(near(f.shop.rainIsolation,.29))
  f.pick('close','outside');f.finish(0)
  f.frames(120,-1.875,2.87)
  assert.ok(led.material.color.r<.2,'empty closed garage indicator dims')
})
test('阶段存档：关闭/打开落稳态，暂停不覆盖端点，异步旧读不能覆盖新动作',async t=>{
  const storage=createStorage({backend:createMemoryBackend()}),scoped=shopStorage(storage,meta.id)
  const f=fixture(t,{storage});await io()
  f.frame();f.pick('open','outside');f.finish(1);await io()
  assert.equal((await scoped.read(scopedKey,1)).garageClosed,false)
  f.pick('close','inside');f.frames(80);f.pick('stop','inside');f.frames(30)
  await io();assert.equal((await scoped.read(scopedKey,1)).garageClosed,false)
  f.shop.dispose()
  const fresh=fixture(t,{storage});await io();assert.ok(near(fresh.q(),1));fresh.shop.dispose()
  const late=fixture(t,{storage,late:true});late.frame();late.pick('open','outside');late.frames(65)
  late.pick('close','outside');late.resolveRead();await io()
  late.finish(0);await io();assert.equal((await scoped.read(scopedKey,1)).garageClosed,true)
})
test('机械原创声音：仅点击后创建，移动有音量，暂停/静音归零并释放音频',()=>{
  const changes=[],nodes=[]
  const param=()=>({value:0,setTargetAtTime(v){this.value=v;changes.push(v)}})
  const node=()=>{const n={gain:param(),frequency:param(),Q:param(),connect(){},disconnect(){n.disposed=true},start(){n.started=true},stop(){n.stopped=true}};nodes.push(n);return n}
  const context={sampleRate:1000,currentTime:1,state:'running',destination:{},createBufferSource:node,createOscillator:node,createBiquadFilter:node,createGain:node,
    createBuffer:(n,frames)=>{const a=new Float32Array(frames);return {getChannelData:()=>a,a}},close(){this.state='closed';return Promise.resolve()}}
  let n=0
  const motor=createGarageMotorSound({makeContext:()=>{n++;return context}})
  motor.update(1,1,false);assert.equal(n,0)
  motor.unlock();assert.equal(n,1)
  motor.update(.8,.9,false);assert.ok(changes.includes(.048*.8*.9))
  motor.update(.8,.9,true);assert.ok(changes.slice(-3).includes(0))
  motor.update(0,1,false);assert.ok(changes.slice(-3).includes(0))
  const stopped=changes.length
  for(let i=0;i<900;i++)motor.update(0,i/900,i%2===0)
  assert.equal(changes.length,stopped,'idle motor must not enqueue three automation points each frame')
  motor.update(.2,1,false);assert.ok(changes.length>stopped,'real motion still updates')
  motor.dispose();assert.equal(context.state,'closed');assert.ok(nodes.every(x=>x.disposed))
})
