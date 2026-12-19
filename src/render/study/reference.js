// Local object URLs only. Reference media never reaches WebGL, snapshots or storage.
export function referenceOverlay(get){
  const layer=document.createElement('div')
  layer.id='study-reference'
  layer.hidden=true
  document.body.append(layer)
  const file=get('file'),split=get('split'),videoBar=get('video'),seek=get('scrub')
  let source,clip
  function clear(){
    if(clip)clip.pause()
    if(source)URL.revokeObjectURL(source)
    source=clip=null
    layer.replaceChildren()
    layer.hidden=split.hidden=get('remove').hidden=videoBar.hidden=true
    get('message').textContent=''
  }
  function display(media){
    layer.replaceChildren(media)
    layer.hidden=split.hidden=get('remove').hidden=false
    split.value='50'
    split.oninput()
  }
  function videoControls(video){
    clip=video
    videoBar.hidden=false
    seek.max=video.duration
    video.ontimeupdate=()=>{
      if(!video.seeking)seek.value=video.currentTime
      get('stamp').textContent=video.currentTime.toFixed(2)+' s'
    }
    video.onplay=()=>{get('videoPlay').textContent='暂停录像'}
    video.onpause=()=>{get('videoPlay').textContent='播放录像'}
    video.onpause()
    video.ontimeupdate()
  }
  get('videoPlay').onclick=()=>clip.paused?clip.play():clip.pause()
  seek.oninput=()=>{
    clip.pause()
    clip.currentTime=Number(seek.value)
  }
  get('add').onclick=()=>file.click()
  get('remove').onclick=clear
  split.oninput=()=>{layer.style.clipPath='inset(0 '+(100-Number(split.value))+'% 0 0)'}
  file.onchange=async()=>{
    const media=file.files[0]
    if(!media)return
    file.value=''
    clear()
    const url=source=URL.createObjectURL(media)
    const isVideo=media.type.startsWith('video/')||/\.(mov|mp4|webm)$/i.test(media.name)
    const el=isVideo?document.createElement('video'):new Image()
    try{
      if(isVideo){
        el.muted=true
        el.playsInline=true
        await new Promise((resolve,reject)=>{
          el.onloadeddata=resolve
          el.onerror=reject
          el.src=url
        })
        if(source!==url)return
        videoControls(el)
      }else{
        el.alt='本地参考图'
        el.src=url
        await el.decode()
        if(source!==url)return
      }
      display(el)
    }catch{
      if(source!==url)return
      clear()
      get('message').textContent='浏览器无法解码该文件，请换用 PNG、JPEG、WebP 或 H.264 视频。'
    }
  }
  window.addEventListener('pagehide',e=>{if(!e.persisted)clear()})
}
