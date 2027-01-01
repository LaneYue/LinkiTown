import test from 'node:test'
import assert from 'node:assert/strict'
import {shots,shopShots,routes,poseAt,frameTimes} from '../src/render/study/locations.js'
import {createLayout} from '../src/city/layout.js'

test('机位和三条移动路径适合重复采集，步行结束时停在终点',()=>{
  for(const id of Object.keys(shots)){
    const [from,to]=poseAt(id)
    assert.ok([...from,...to].every(Number.isFinite))
    assert.notDeepEqual(from,to)
  }
  for(const [id,[,keys]] of Object.entries(routes)){
    assert.equal(keys[0][0],0)
    for(let i=1;i<keys.length;i++)assert.ok(keys[i][0]>keys[i-1][0])
    assert.deepEqual(poseAt(id,-1),poseAt(id,0))
    assert.deepEqual(poseAt(id,100),poseAt(id,keys.at(-1)[0]))
    for(let t=0;t<keys.at(-1)[0];t+=.05){
      const [p,q]=poseAt(id,t)
      assert.ok(Math.abs(Math.hypot(...p.map((v,i)=>v-q[i]))-1)<1e-6)
    }
  }
  assert.ok(poseAt('climb',0)[1][2]<poseAt('climb',0)[0][2])
  assert.ok(poseAt('climb',13)[1][2]>poseAt('climb',13)[0][2])
})

test('回放只统计实际帧间隔，不将无样本记为零毫秒',()=>{
  assert.deepEqual(frameTimes([]),{samples:0,p50:null,p95:null})
  const intervals=[...Array(18).fill(16),64,32]
  assert.deepEqual(frameTimes(intervals),{samples:20,p50:16,p95:32})
  assert.equal(intervals[18],64)
})

test('店铺门面机位按实际 layout 地块坐标、高程与朝向动态推导（兼容片面堂迁址至 hill-s2）',()=>{
  assert.ok(Object.hasOwn(shopShots,'katamenFacade'))
  assert.ok(Object.hasOwn(shopShots,'sonderFacade'))

  // T0 旧址 main-s3 (3, 1, north, y=0) 与 T0 main-n1 (1, 0, south, y=0)
  const mainLayout=createLayout([
    {meta:{id:'komorebi',lot:1,slot:'main-n1',indoor:[-4,-4,4,1]}},
    {meta:{id:'katamen',lot:6,position:{x:3,z:1},facing:'north',indoor:[-3.6,-5.76,3.6,2.19]}}
  ],{terraced:true})
  // The camera and its target follow the building. The old Katamen address
  // has no new street placement, even when the tenant ID matches.
  assert.deepEqual(poseAt('sonderFacade',0,mainLayout),[[16,2.05,8.55],[16,2.35,1.15]])
  assert.deepEqual(poseAt('katamenFacade',0,mainLayout),[[48,1.85,7.6],[48,1.85,14.2]])

  // PR #78 迁址后：片面堂位于 T+1 月见丘 hill-s2 (2, -2, north, y=+4.2m)
  const hillLayout=createLayout([
    {meta:{id:'komorebi',lot:1,slot:'main-n1',indoor:[-4,-4,4,1]}},
    {meta:{id:'katamen',lot:6,slot:'hill-s2',indoor:[-3.6,-5.76,3.6,2.19]}}
  ],{terraced:true})
  assert.deepEqual(poseAt('katamenFacade',0,hillLayout),[[32,6.05,-40.8],[32,6.05,-34.2]])
  // 校验由此机位进入步行模式的朝向指向 +Z（南向门面）
  const [[ex,,ez],[tx,,tz]]=poseAt('katamenFacade',0,hillLayout)
  assert.ok(Math.abs(Math.abs(Math.atan2(ex-tx,ez-tz))-Math.PI)<1e-6)

  // 跨台地（T-1 河畔 y=-2.4m）与东西朝向旋转推导
  const rotatedLayout=createLayout([
    {meta:{id:'komorebi',lot:1,slot:'river-2',indoor:[-4,-4,4,1]}},
    {meta:{id:'katamen',lot:6,position:{x:6,z:0},facing:'east',indoor:[-3.6,-5.76,3.6,2.19]}}
  ],{terraced:true})
  assert.deepEqual(poseAt('sonderFacade',0,rotatedLayout),[[32,-.35,39.8],[32,-.05,47.2]])
  assert.deepEqual(poseAt('katamenFacade',0,rotatedLayout),[[104.4,1.85,0],[97.8,1.85,0]])

  // 未传 layout 或店铺不在 layout 中时回退到默认静态机位
  const emptyLayout=createLayout([],{terraced:true})
  assert.deepEqual(poseAt('katamenFacade'),shots.katamenFacade.slice(1))
  assert.deepEqual(poseAt('katamenFacade',0,emptyLayout),shots.katamenFacade.slice(1))
})
