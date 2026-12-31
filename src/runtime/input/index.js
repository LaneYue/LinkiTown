import {createPointerLock} from './pointer-lock.mjs'

const movementKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'])
const flightKeys=new Set([...movementKeys,'Space','ShiftLeft','ShiftRight','ControlLeft','ControlRight'])
const buttons={KeyQ:'putBack',KeyB:'basket',KeyH:'heat',KeyF:'taste',KeyE:'action'}

// Actions are synchronous. The character controller consumes motion on its
// fixed ticks; input events never start another animation loop.
export function createInput(ctx,canvas,base){
  const doc=canvas.ownerDocument,win=doc.defaultView
  const keys=new Set(),layers=[],flightPointers=new Map()
  let walking=false,disposed=false,drag,stick,target,altTap,tapTimer,productClick
  let modal=false
  let lastPointer='mouse',cursor=null
  const aim=doc.createElement('div')
  aim.id='aim'
  aim.hidden=true
  aim.setAttribute('aria-hidden','true')
  doc.body.append(aim)
  const mouse=createPointerLock(canvas,reset,()=>view(false),()=>base.explainDrag?.())

  const active=()=>layers.at(-1)?.actions??base
  const inspecting=()=>active().inspect?.()
  function reset(){
    keys.clear()
    for(const p of [drag,stick,...flightPointers.values()]){
      if(p && canvas.hasPointerCapture?.(p.id))canvas.releasePointerCapture(p.id)
    }
    flightPointers.clear()
    drag=stick=target=null
    aim.hidden=true
    altTap=productClick=false
    clearTimeout(tapTimer)
  }
  function view(next,useMouse=true){
    if(modal)return
    walking=next
    if(!next)clearContexts()
    // Let the landing read the requested destination before stop clears an unfinished flight.
    base.view(next)
    if(next)base.stopFlight?.()
    mouse.set(next && useMouse?'look':'off')
  }
  function pause(){
    cursor=null
    if(!walking)base.stopFlight?.()
    if(mouse.mode==='look' || mouse.mode==='pending')mouse.set('paused')
    else reset()
  }
  function canWalk(){
    return !modal && walking && (mouse.looking || mouse.mode==='off' || mouse.mode==='drag')
  }
  function flightMotion(){
    if(modal || walking || disposed)return {x:0,y:0,z:0,boost:false}
    return {
      x:(keys.has('KeyD')||keys.has('ArrowRight'))-(keys.has('KeyA')||keys.has('ArrowLeft')),
      z:(keys.has('KeyS')||keys.has('ArrowDown'))-(keys.has('KeyW')||keys.has('ArrowUp')),
      y:keys.has('Space')-(keys.has('ShiftLeft')||keys.has('ShiftRight')),
      boost:keys.has('ControlLeft')||keys.has('ControlRight')
    }
  }
  function motion(layer){
    if(layer!==layers.at(-1) || !canWalk() || inspecting())return {x:0,z:0,turn:0}
    return {
      x:keys.has('KeyD')-keys.has('KeyA')+(stick?.dx??0),
      z:(keys.has('KeyS')||keys.has('ArrowDown'))-(keys.has('KeyW')||keys.has('ArrowUp'))+(stick?.dy??0),
      turn:keys.has('ArrowLeft')-keys.has('ArrowRight')
    }
  }
  // Only the top layer receives play actions. Held keys and unfinished clicks
  // must never transfer to the next owner, even on out-of-order scene removal.
  function clearContexts(){
    for(const layer of layers)layer.actions=null
    layers.length=0
  }
  function pushContext(owner,actions){
    if(disposed)throw Error('输入已卸载')
    const layer={actions}
    function release(){
      const i=layers.indexOf(layer)
      if(i<0)return
      if(i===layers.length-1)reset()
      layer.actions=null
      layers.splice(i,1)
    }
    owner.onDispose(release)
    reset()
    layers.push(layer)
    return {release,motion:()=>motion(layer)}
  }
  function pointerTarget(p){
    return p?active().pick?.(2*p.x/win.innerWidth-1,1-2*p.y/win.innerHeight):null
  }
  function updateAim(){
    if(modal)return null
    target=mouse.looking?active().pick?.(0,0):mouse.pointing?pointerTarget(cursor):null
    aim.hidden=!mouse.looking || inspecting() || !target
    if(!aim.hidden)aim.classList.toggle('active',target!=='shelf')
    return target
  }
  function track(e){
    if(e.pointerType!=='mouse' || doc.pointerLockElement===canvas)return
    const x=e.clientX,y=e.clientY
    cursor=x>=0 && x<win.innerWidth && y>=0 && y<win.innerHeight?{x,y}:null
  }
  function flyDrag(e){
    const p=flightPointers.get(e.pointerId)
    if(!p)return
    const dx=e.clientX-p.x,dy=e.clientY-p.y
    if(!dx && !dy)return
    if(flightPointers.size===2){
      const [a,b]=flightPointers.values(),other=p===a?b:a
      const before=Math.hypot(p.x-other.x,p.y-other.y)
      const after=Math.hypot(e.clientX-other.x,e.clientY-other.y)
      // Each finger contributes half of the change in the midpoint.
      base.flyPan?.(dx/2,dy/2)
      if(before>1 && after>1 && before!==after)base.flyZoom?.(Math.log(before/after))
    }else if(p.pan)base.flyPan?.(dx,dy)
    else{
      const scale=3/Math.min(win.innerWidth,win.innerHeight)
      base.flyLook?.(-dx*scale,-dy*scale)
    }
    p.x=e.clientX
    p.y=e.clientY
  }
  function bind(node,name,handler,options){
    node.addEventListener(name,handler,options)
    ctx.onDispose(()=>node.removeEventListener(name,handler,options))
  }
  ctx.onDispose(()=>{
    disposed=true
    walking=false
    clearContexts()
    mouse.dispose()
    aim.remove()
  })
  bind(win,'blur',pause)
  bind(doc,'visibilitychange',()=>{if(doc.hidden)pause()})
  bind(win,'keydown',e=>{
    if(modal || e.defaultPrevented)return
    if(e.code==='KeyP' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat){
      base.phone?.()
      return
    }
    // A lone Alt switches the real cursor on release. Alt+Tab does not.
    if(mouse.mode!=='off' && e.key==='Alt' && !e.ctrlKey && !e.metaKey && !e.shiftKey){
      e.preventDefault()
      if(!e.repeat)altTap=true
      return
    }
    altTap=false
    if(!walking && !e.metaKey && !e.altKey && flightKeys.has(e.code)){
      // Preserve browser shortcuts and keyboard activation of focused buttons.
      if(e.ctrlKey && e.code.startsWith('Key') && !keys.has(e.code))return
      if(e.code==='Space' && e.target?.tagName==='BUTTON')return
      if(movementKeys.has(e.code) || e.code==='Space')e.preventDefault()
      if(!e.repeat)keys.add(e.code)
      return
    }
    if(e.ctrlKey || e.metaKey || e.altKey)return
    if(canWalk() && movementKeys.has(e.code)){
      e.preventDefault()
      if(!e.repeat)keys.add(e.code)
    }
    if(e.repeat)return
    base.unlock?.()
    if(e.code==='KeyV' || (walking && e.code==='Escape'))return view(!walking)
    if(e.code==='KeyM')base.mute?.()
    if(e.code==='KeyC')base.subtitles?.()
    if(!walking){
      if(e.code==='BracketLeft' || e.code==='BracketRight')base.cycle?.(e.code==='BracketRight'?1:-1)
      return
    }
    const button=buttons[e.code]
    if(!button || mouse.mode==='paused' || mouse.mode==='pending')return
    clearTimeout(tapTimer)
    if(button==='action')active().action?.(mouse.mode==='off'?active().pick?.(0,0):target)
    else active()[button]?.()
  })
  bind(win,'keyup',e=>{
    keys.delete(e.code)
    if(altTap && e.key==='Alt'){
      e.preventDefault()
      mouse.set(mouse.mode==='free' || mouse.mode==='paused'?'look':'free')
    }
  })
  bind(canvas,'dblclick',e=>{
    if(!walking || !productClick)view(!walking,lastPointer==='mouse' && !e.sourceCapabilities?.firesTouchEvents)
  })
  bind(canvas,'contextmenu',e=>e.preventDefault())
  bind(canvas,'wheel',e=>{
    if(modal || walking || !base.flyZoom || !e.deltaY)return
    e.preventDefault()
    const unit=e.deltaMode===1?16:e.deltaMode===2?win.innerHeight:1
    base.flyZoom(e.deltaY*unit*.001)
  },{passive:false})
  bind(canvas,'pointerenter',track)
  bind(canvas,'pointerleave',e=>{if(e.pointerType==='mouse' && !doc.pointerLockElement)cursor=null})
  bind(canvas,'pointerdown',e=>{
    if(modal)return
    track(e)
    altTap=productClick=false
    lastPointer=e.pointerType
    base.unlock?.()
    if(!walking){
      if(e.button!==0 && e.button!==2)return
      if(flightPointers.size>=2)return
      canvas.setPointerCapture(e.pointerId)
      flightPointers.set(e.pointerId,{id:e.pointerId,x:e.clientX,y:e.clientY,pan:e.button===2})
      return
    }
    if(mouse.mode==='pending')return
    if(e.button===2){clearTimeout(tapTimer);active().putBack?.();return}
    if(e.button!==0)return
    if(mouse.mode==='paused' && e.pointerType==='mouse'){mouse.set('look');return}
    const leftStick=!inspecting() && e.pointerType==='touch' && e.clientX<win.innerWidth/2
    if(leftStick?stick:drag)return
    if(doc.pointerLockElement!==canvas)canvas.setPointerCapture(e.pointerId)
    const start={id:e.pointerId,x:e.clientX,y:e.clientY,travel:0}
    if(leftStick)stick={...start,dx:0,dy:0}
    else drag={...start,target:mouse.pointing?pointerTarget(cursor):target}
  })
  function release(e){
    flightPointers.delete(e.pointerId)
    if(e.pointerId===drag?.id)drag=null
    if(e.pointerId===stick?.id)stick=null
  }
  bind(canvas,'lostpointercapture',release)
  bind(canvas,'pointercancel',release)
  bind(canvas,'pointerup',e=>{
    const start=e.pointerId===drag?.id?drag:e.pointerId===stick?.id?stick:null
    release(e)
    if(!walking || !start || e.button!==0 || start.moved)return
    const desktop=mouse.mode!=='off' && e.pointerType==='mouse'
    const picked=desktop?start.target:pointerTarget({x:e.clientX,y:e.clientY})
    clearTimeout(tapTimer)
    if(picked?.obj){
      productClick=true
      const distance=Math.hypot(e.clientX-win.innerWidth/2,e.clientY-win.innerHeight/2)
      if(!desktop && inspecting() && distance>win.innerHeight*.35)active().putBack?.()
      else active().action?.(picked)
    }else if(desktop && mouse.mode==='drag' && (!picked || picked==='shelf')){
      mouse.set('look')
    }else if(picked)tapTimer=setTimeout(()=>active().action?.(picked),220)
  })
  function turn(dx,dy,scale,held){
    if(held){
      drag.travel+=Math.hypot(dx,dy)
      if(drag.travel>5)drag.moved=true
    }
    if(inspecting()){
      if(held)active().rotate?.(dx,dy)
    }else if(mouse.looking || (held && mouse.mode!=='free')){
      active().look?.(-dx*scale,-dy*scale)
    }
  }
  bind(canvas,'mousemove',e=>{
    if((!mouse.looking && !mouse.pointing) || e.sourceCapabilities?.firesTouchEvents)return
    turn(e.movementX,e.movementY,.0026,drag && (e.buttons&1))
  })
  bind(canvas,'pointermove',e=>{
    track(e)
    if(!walking)return flyDrag(e)
    if(mouse.mode!=='off' && e.pointerType==='mouse')return
    if(e.pointerId===stick?.id){
      stick.dx=(e.clientX-stick.x)/48
      stick.dy=(e.clientY-stick.y)/48
      if(Math.hypot(stick.dx,stick.dy)>.13)stick.moved=true
    }
    if(e.pointerId===drag?.id){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      drag.x=e.clientX;drag.y=e.clientY
      turn(dx,dy,3/Math.min(win.innerWidth,win.innerHeight),true)
    }
  })
  return {motion:()=>motion(),flightMotion,updateAim,pushContext,
    toggleView(useMouse=true){if(!disposed)view(!walking,useMouse)},
    pauseForDialog(){
      const previous=mouse.mode
      if(!walking)base.stopFlight?.()
      modal=true
      cursor=null
      mouse.set('free')
      return ()=>{
        if(!modal)return
        modal=false
        if(!disposed)mouse.set(!walking?'off':previous==='pending'?'look':previous)
      }
    },
    get walking(){return walking},get mode(){return mouse.mode}}
}
