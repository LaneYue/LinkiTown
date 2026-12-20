import test from 'node:test'
import assert from 'node:assert/strict'
import {shots,routes,poseAt,frameTimes} from '../src/render/study/locations.js'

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
