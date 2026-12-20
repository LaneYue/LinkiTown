import {frameTimes,poseAt,routes,shots} from './locations.js'
import {presets} from '../environment.js'
import {setNprSpecularEnabled} from '../shop-lighting.js'
import {createMaterialLab} from './material-lab.js'
import css from './study.css'
import {referenceOverlay} from './reference.js'
import {benchmark} from './benchmark.js'

export function walkStart(params,layout=null){
  const id=params.get('view')
  const key=Object.hasOwn(shots,id)||Object.hasOwn(routes,id)?id:'alley'
  const [[x,y,z],[tx,ty,tz]]=poseAt(key,Number(params.get('time'))||0,layout)
  return {x,z,yaw:Math.atan2(x-tx,z-tz),pitch:Math.atan2(ty-y,Math.hypot(tx-x,tz-z))}
}

export function startStudy({renderer,scene,mirror,environment,layout=null,hdr,setVendingGlow,render}){
  const canvas=renderer.domElement
  renderer.info.autoReset=false
  const before=scene.onAfterRender
  let mirrored,shadowCalls
  scene.onAfterRender=function(...args){
    before.apply(this,args)
    if(args[2].isOrthographicCamera)shadowCalls=renderer.info.render.calls
    if(args[2]===mirror)mirrored=renderer.info.render.calls-shadowCalls
  }
  const lab=createMaterialLab(scene,environment)
  const labViews=new Set(['materialLab','nprSpec'])
  function draw(id,time=0,cut=true){
    lab.setActive(labViews.has(id)||params.get('lab')==='1')
    mirrored=0
    shadowCalls=0
    renderer.info.reset()
    const pose=poseAt(id,time,layout)
    render(3000+time*1000,pose,cut)
    const {calls,triangles}=renderer.info.render
    return {pose,calls,mirrored,shadowCalls,triangles,preset:environment?.id??'classic',hdr,labMetrics:lab.metrics}
  }

  const params=new URLSearchParams(location.search)
  if(params.get('bench')==='1'){
    window.townBenchmark=benchmark({renderer,scene,environment,draw,hdr,params})
    return
  }
  if(params.get('capture')==='1'){
    window.hostFrame=(id,seconds,degrees)=>{
      if(degrees!=null)environment?.turnSun(degrees)
      const stats=draw(id,seconds)
      return {...stats,png:canvas.toDataURL().split(',')[1]}
    }
    window.captureStudy=id=>{
      const stats=draw(id)
      const gl=renderer.getContext()
      const error=gl.getError()
      if(error!==gl.NO_ERROR)throw Error('WebGL '+id+' 绘制错误 '+error)
      return {...stats,png:canvas.toDataURL().split(',')[1]}
    }
    window.studyControl={
      turnSun(degrees){environment?.turnSun(degrees)},
      select(name){environment?.select(name)},
      setNpr(enabled){setNprSpecularEnabled(environment,enabled)},
      setParityPose(opts){lab.setParityPose(opts)},
      setCast(enabled){if(environment)environment.uniforms.uCast.value=enabled?1:0},
      info:()=>({
        preset:environment?.id??'classic',
        hdr,
        shadows:Boolean(environment?.shadows),
        geometries:renderer.info.memory.geometries,
        textures:renderer.info.memory.textures,
        labMetrics:lab.metrics
      })
    }
    return
  }
  document.title='月见坂 · 渲染观察'
  const style=document.createElement('style')
  style.textContent=css
  document.head.append(style)
  const panel=document.createElement('section')
  panel.id='study'
  panel.innerHTML=`
    <div class="study-head">
      <span class="study-pin"></span><b>月见坂</b><span>渲染观察</span>
      <button data-id="collapse" aria-expanded="true" aria-controls="study-tools">收起</button>
    </div>
    <div id="study-tools">
      <div class="study-row" data-id="presets"></div>
      <details data-id="adjust">
        <summary>光照与天气</summary>
        <label>主光转角 <input type="range" data-id="sun" min="-160" max="160" value="0"><output></output></label>
        <label>地面湿度 <input type="range" data-id="wet" min="0" max="100"><output></output></label>
        <label>降雨量 <input type="range" data-id="rain" min="0" max="100"><output></output></label>
        <label>水波强度 <input type="range" data-id="waves" min="0" max="175"><output></output></label>
        <label>售货机 <input type="range" data-id="halo" min="30" max="100" step="5" value="60"><output></output></label>
        <label>曝光 <input type="range" data-id="ev" min="-2" max="2" step=".1" value="0"><output></output></label>
        <label>全局泛光 <input type="range" data-id="bloom" min="0" max="175" value="100"><output></output></label>
        <label>对焦距离 <input type="range" data-id="focus" min="0" max="15" step=".1" value="0"><output></output></label>
        <div class="study-row">
          <label><input type="checkbox" data-id="shadow" checked> 主光投影</label>
          <label><input type="checkbox" data-id="contact" checked> 接触阴影</label>
          <label><input type="checkbox" data-id="grade" checked> 调色</label>
          <label><input type="checkbox" data-id="npr" checked> NPR 高光分段</label>
          <button data-id="reset">复位</button>
        </div>
      </details>
      <div class="study-row">
        <select data-id="view" aria-label="机位或路径"></select>
        <a data-id="walk" target="_blank" rel="noopener">在此步行 ↗</a>
        <button data-id="save">保存 PNG</button>
      </div>
      <div class="study-row" data-id="playback" hidden>
        <button data-id="play">播放</button>
        <input type="range" data-id="time" aria-label="路径时间" min="0" step="0.01">
        <output data-id="elapsed"></output>
      </div>
      <div class="study-row">
        <button data-id="add">载入参考图或录像</button>
        <button data-id="remove" hidden>移除</button>
        <input type="file" data-id="file" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm,video/quicktime,.mov" hidden>
        <input data-id="split" aria-label="参考画面分界" type="range" value="50" hidden>
      </div>
      <div class="study-row" data-id="video" hidden>
        <button data-id="videoPlay">播放录像</button>
        <input type="range" data-id="scrub" aria-label="录像时间" min="0" step="0.01">
        <output data-id="stamp"></output>
      </div>
      <output data-id="message" role="status"></output>
      <div class="study-row study-metrics">
        <output data-id="stats"></output>
        <button data-id="quality"></button>
      </div>
    </div>`
  document.body.classList.add('studying')
  document.body.append(panel)
  const get=id=>panel.querySelector('[data-id="'+id+'"]')
  const view=get('view'),seek=get('time'),play=get('play')
  const quality=get('quality')
  quality.hidden=!environment
  const low=params.get('quality')==='low'
  quality.textContent=low?'切回自动':hdr?'低画质':'已回退'
  quality.disabled=!low&&!hdr
  quality.onclick=()=>{
    if(low)params.delete('quality')
    else params.set('quality','low')
    params.set('view',view.value)
    params.set('render',environment.id)
    location.search=params
  }
  get('adjust').hidden=!environment
  function syncSliders(){
    const u=environment.uniforms
    get('wet').value=String(Math.round(u.uWet.value*100))
    get('rain').value=String(Math.round(u.uPrecipitation.value*100))
    get('waves').value=String(Math.round(u.uWaves.value*100))
    for(const id of ['wet','rain','sun','waves','halo','bloom'])get(id).nextElementSibling.textContent=get(id).value+(id==='sun'?'°':'%')
    get('ev').nextElementSibling.textContent=get('ev').value+' EV'
    get('focus').nextElementSibling.textContent=Number(get('focus').value)?get('focus').value+' m':'关闭'
  }
  if(environment){
    const u=environment.uniforms
    get('focus').disabled=!hdr
    for(const id of ['shadow','contact']){
      get(id).disabled=!hdr
      get(id).checked=hdr
    }
    syncSliders()
    get('adjust').oninput=()=>{
      environment.turnSun(Number(get('sun').value))
      u.uWet.value=get('wet').value/100
      u.uPrecipitation.value=get('rain').value/100
      u.uWaves.value=get('waves').value/100
      setVendingGlow(get('halo').value/100)
      u.uContact.value=Number(get('contact').checked)
      u.uCast.value=Number(get('shadow').checked)
      u.uGrade.value=Number(get('grade').checked)
      setNprSpecularEnabled(environment,get('npr').checked)
      u.uEV.value=Number(get('ev').value)
      u.uBloom.value=get('bloom').value/100
      u.uFocusMetres.value=Number(get('focus').value)
      syncSliders()
      refresh()
    }
    get('reset').onclick=()=>{
      environment.select(environment.id)
      get('sun').value='0'
      get('halo').value='60'
      get('bloom').value='100'
      get('ev').value=get('focus').value='0'
      get('grade').checked=true
      get('npr').checked=true
      setNprSpecularEnabled(environment,true)
      u.uWaves.value=1
      get('shadow').checked=get('contact').checked=hdr
      syncSliders()
      get('adjust').oninput()
    }
  }
  const profileNames={classic:'原版',...Object.fromEntries(Object.entries(presets).map(([k,p])=>[k,p.label]))}
  function markPreset(){
    for(const el of get('presets').children)el.setAttribute('aria-pressed',String(el.dataset.render===(environment?.id??'classic')))
  }
  for(const [id,label] of Object.entries(profileNames)){
    const button=document.createElement('button')
    button.textContent=label
    button.dataset.render=id
    button.onclick=()=>{
      if(id===(environment?.id??'classic'))return
      if(!environment||id==='classic'){
        params.set('view',view.value)
        params.set('render',id)
        location.search=params
        return
      }
      environment.select(id)
      syncSliders()
      markPreset()
      intervals=[]
      refresh()
    }
    get('presets').append(button)
  }
  markPreset()
  for(const [label,items] of [['固定机位',shots],['移动路径',routes]]){
    const group=document.createElement('optgroup')
    group.label=label
    for(const [key,[name]] of Object.entries(items))group.append(new Option(name,key))
    view.append(group)
  }
  const initial=params.get('view')
  if(Object.hasOwn(shots,initial)||Object.hasOwn(routes,initial))view.value=initial
  referenceOverlay(get)

  let animation=0,elapsed=0,last=0,intervals=[]
  function refresh(cut=true){
    const {calls,mirrored,shadowCalls}=draw(view.value,elapsed,cut)
    const {samples,p50,p95}=frameTimes(intervals)
    get('stats').textContent=(hdr?'HDR':'SDR')+'　绘制 '+calls+'　镜面 '+mirrored+(shadowCalls?'　投影 '+shadowCalls:'')+
      (samples?'　帧间隔 P50 / P95　'+p50+' / '+p95+' ms':'')
    get('elapsed').textContent=elapsed.toFixed(1)+' s'
    seek.value=String(elapsed)
    const link=new URL(location.href)
    link.searchParams.set('play','1')
    link.searchParams.set('view',view.value)
    link.searchParams.set('time',elapsed.toFixed(2))
    link.searchParams.set('render',environment?.id??'classic')
    get('walk').href=link.href
  }
  function stop(){
    cancelAnimationFrame(animation)
    animation=last=0
    play.textContent='播放'
  }
  function step(now){
    if(last){
      intervals.push(now-last)
      elapsed=Math.min(Number(seek.max),elapsed+(now-last)/1000)
    }
    refresh(!last)
    if(elapsed>=Number(seek.max))return stop()
    last=now
    animation=requestAnimationFrame(step)
  }
  function change(){
    stop()
    const route=routes[view.value]
    get('playback').hidden=!route
    if(route)seek.max=String(route[1].at(-1)[0])
    intervals=[]
    elapsed=0
    refresh()
  }
  play.onclick=()=>{
    if(animation)return stop()
    if(elapsed>=Number(seek.max))elapsed=0
    intervals=[]
    play.textContent='暂停'
    animation=requestAnimationFrame(step)
  }
  seek.oninput=()=>{stop();elapsed=Number(seek.value);intervals=[];refresh()}
  view.onchange=change
  get('save').onclick=()=>{
    refresh()
    const link=document.createElement('a')
    link.href=canvas.toDataURL()
    link.download='town-'+(environment?.id??'classic')+'-'+view.value+'-'+Math.round(elapsed*1000)+'.png'
    link.click()
  }
  const collapse=get('collapse')
  collapse.onclick=()=>{
    const tools=panel.querySelector('#study-tools')
    tools.hidden=!tools.hidden
    collapse.textContent=tools.hidden?'展开':'收起'
    collapse.setAttribute('aria-expanded',String(!tools.hidden))
  }
  // The lab camera owns the view. Keep shortcuts out of the gameplay layer.
  document.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.key==='Escape')collapse.click()
  })
  window.addEventListener('resize',()=>refresh())
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  window.addEventListener('pagehide',stop)
  change()
}
