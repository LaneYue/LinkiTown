import test from 'node:test'
import assert from 'node:assert/strict'
import {createEnvironment} from '../src/render/environment.js'
import {createLayout,toWorld} from '../src/city/layout.js'
import {windowGlass,probeGLSL} from '../src/render/probes.js'

test('探针按铺位朝向与高度遮蔽室内，门外逐步恢复天空，换天气不重新上传',()=>{
  const layout=createLayout([{meta:{id:'probe',lot:9,slot:'hill-n2',indoor:[-4,-5,4,2]}}],{terraced:true})
  const env=createEnvironment('day',{shadows:true,layout})
  const {grid,area}=env.probes,plot=layout.lookup(9)
  const {width,height,data}=grid.image
  function read(z){
    const p=toWorld(plot,0,z)
    const i=Math.floor((p.x-area.x)*area.z*width)
    const j=Math.floor((p.z-area.y)*area.w*height)
    return data.slice(4*(j*width+i),4*(j*width+i+1))
  }
  assert.ok(read(-2)[0]>read(2)[0]&&read(2)[0]>read(6)[0])
  assert.ok(read(2)[1]>read(-2)[1])
  assert.ok(Math.abs(read(-2)[2]/8-8-plot.y)<.1)
  const glass=windowGlass(env)
  const version=grid.version
  env.select('rain')
  assert.equal(glass.uniforms.uProbeGrid.value,grid)
  assert.equal(grid.version,version)
  assert.equal(glass.uniforms.uWet.value,1)
  env.probes.remove(9)
  assert.equal(read(-2)[0],0)
  assert.ok(grid.version>version)
  glass.dispose()
  env.probes.dispose()
})

test('低画质不创建探针纹理，经典模式保留玻璃材质',()=>{
  const low=createEnvironment('rain',{layout:createLayout([])})
  assert.equal(low.probes,null)
  assert.equal(windowGlass(low).uniforms.uProbeGrid,undefined)
  assert.equal(windowGlass(null).isMeshBasicMaterial,true)
  low.dispose()
})

test('探针在室外溢光区不被后续更小溢光覆盖，越界采样归零且 environment.dispose 释放纹理',()=>{
  const layout=createLayout([
    {meta:{id:'shop-a',lot:1,slot:'main-n1',indoor:[-3,-4,3,1]}},
    {meta:{id:'shop-b',lot:2,slot:'main-n2',indoor:[-3,-4,3,1]}}
  ],{terraced:true})
  const envBoth=createEnvironment('night',{shadows:true,layout})
  const layoutA=createLayout([{meta:{id:'shop-a',lot:1,slot:'main-n1',indoor:[-3,-4,3,1]}}],{terraced:true})
  const envA=createEnvironment('night',{shadows:true,layout:layoutA})
  // Sample outside shop-a's sky-occluded region (z=4.2, edge=3.2 > 2.4 -> sky===0) where doorway spill is strong
  const plotA=layout.lookup(1)
  const p=toWorld(plotA,0,4.2)
  const read=(env)=>{
    const {grid,area}=env.probes,{width,height,data}=grid.image
    const i=Math.floor((p.x-area.x)*area.z*width)
    const j=Math.floor((p.z-area.y)*area.w*height)
    return data.slice(4*(j*width+i),4*(j*width+i+1))
  }
  const single=read(envA)
  const combined=read(envBoth)
  assert.equal(single[0],0)
  assert.ok(single[1]>0)
  assert.ok(combined[1]>=single[1],'shop-b should not overwrite shop-a doorway spill')
  assert.match(probeGLSL,/uv\.x<=0\.\|\|uv\.x>=1\.\|\|uv\.y<=0\.\|\|uv\.y>=1\./)
  let disposed=0
  envBoth.probes.grid.addEventListener('dispose',()=>disposed++)
  envBoth.dispose()
  assert.equal(disposed,1)
  envA.dispose()
})
