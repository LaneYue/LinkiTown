import {HalfFloatType} from 'three'
import {frameTimes,routes} from './locations.js'
import {presets} from '../environment.js'

// Approximate the attachments allocated for the observed passes, not total
// device memory. Include MSAA storage in addition to resolved textures.
export function attachmentBytes(target){
  const color=target.texture.type===HalfFloatType?8:4
  const depth=target.depthBuffer?4:0
  const mip=target.texture.generateMipmaps?4/3:1
  return Math.ceil(target.width*target.height*(color*mip+depth+target.samples*(color+depth)))
}

const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())))
const median=values=>frameTimes(values).p50

export async function benchmark({renderer,scene,environment,draw,hdr,params}){
  const samples=Math.max(24,Math.min(300,Number(params.get('samples'))||90))
  const panel=document.createElement('pre')
  panel.style.cssText='position:fixed;inset:8px auto auto 8px;max-width:90vw;max-height:88vh;overflow:auto;padding:12px;color:white;background:#071424e6;z-index:100;font:13px/1.6 monospace;user-select:text;white-space:pre-wrap'
  document.body.append(panel)
  const targets=new Set()
  const before=scene.onAfterRender
  scene.onAfterRender=function(...args){
    before.apply(this,args)
    const target=renderer.getRenderTarget()
    if(target)targets.add(target)
  }
  let moving=0,contacts=0
  const callbacks=new Map()
  // The resident module attaches its actors asynchronously after setup.
  await nextFrame()
  scene.traverse(node=>{
    const name=node.material?.name
    if(name!=='town-moving'&&name!=='ground-contact')return
    const previous=node.onAfterRender
    callbacks.set(node,previous)
    node.onAfterRender=function(...args){
      previous.apply(this,args)
      if(name==='ground-contact')contacts++
      else moving++
    }
  })
  const canvas=renderer.domElement
  const report={size:[canvas.width,canvas.height],hdr,rows:[],staticCalls:0,examples:{}}
  const profile=environment?Object.keys(presets):['classic']
  try{
    for(const [id,time] of [['postal',0],['entrance',0],['crossing',22.22]]){
      moving=contacts=0
      const frame=draw(id,time,true)
      report.staticCalls+=frame.shadowCalls
      report.examples[id]={calls:frame.calls,static:frame.shadowCalls,moving,contacts}
      await nextFrame()
    }
    for(const preset of profile){
      environment?.select(preset)
      for(const [id,[label,keys]] of Object.entries(routes)){
        panel.textContent='帧时间测试 · '+(presets[preset]?.label??'原版')+' · '+label+'\n请保持页面在前台'
        const end=keys.at(-1)[0]
        // Warm shaders and textures on the actual route before measuring.
        for(const fraction of [0,.5,1,0]){
          report.staticCalls+=draw(id,end*fraction,true).shadowCalls
          await nextFrame()
        }
        const intervals=[],calls=[],mirror=[],lit=[],shadows=[]
        let last=await nextFrame(),rebakes=0
        for(let i=1;i<=samples;i++){
          if(document.hidden)throw Error('页面进入后台，请回到前台后刷新重测')
          moving=contacts=0
          const frame=draw(id,end*i/samples,false)
          const now=await nextFrame()
          if(canvas.width!==report.size[0]||canvas.height!==report.size[1])throw Error('窗口尺寸已改变，请刷新重测')
          intervals.push(now-last)
          last=now
          calls.push(frame.calls)
          mirror.push(frame.mirrored)
          lit.push(moving)
          shadows.push(contacts)
          rebakes+=frame.shadowCalls
        }
        const gl=renderer.getContext()
        if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL 绘制失败 '+preset+' '+id)
        report.rows.push({preset,route:id,...frameTimes(intervals),calls:median(calls),
          mirror:median(mirror),moving:median(lit),contacts:median(shadows),rebakes})
      }
    }
    report.targetMiB=Number(([...targets].reduce((sum,t)=>sum+attachmentBytes(t),0)/1048576).toFixed(2))
    report.probeKiB=(environment?.probes?.grid.image.data.byteLength??0)/1024
    panel.textContent='测试完成 · '+(hdr?'HDR':'SDR')+' · '+report.size.join('×')+
      '\n渲染目标约 '+report.targetMiB+' MiB · 探针 '+report.probeKiB+' KiB\n'+
      '天气 / 路线   P50 / P95 毫秒   绘制 / 镜面\n'+report.rows.map(r=>
        (presets[r.preset]?.label??'原版')+' '+routes[r.route][0]+'   '+r.p50+' / '+r.p95+'   '+r.calls+' / '+r.mirror).join('\n')
    const save=document.createElement('button')
    save.textContent='下载完整 JSON'
    save.onclick=()=>{
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
      link.download='town-'+(hdr?'hdr':'sdr')+'.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),1000)
    }
    panel.append('\n',save)
    return report
  }catch(error){
    panel.textContent=error.message
    throw error
  }finally{
    scene.onAfterRender=before
    for(const [node,previous] of callbacks)node.onAfterRender=previous
  }
}
