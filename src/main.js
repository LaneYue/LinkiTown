import * as T from 'three'
import {film} from './city/night.js'
import {createPointerLock} from './city/pointer-lock.mjs'
import {createHomeBlock} from './tsukimi/block.js'
import {createStreet} from './city/street.js'
import {createTownOverview,entryShop,overviewDirection,overviewFrame} from './city/overview.js'
import {createRuntime} from './core/runtime.js'
import {tradingModule,createCheckout} from './modules/trading.js'
import {RADIUS,SIDE} from './city/shop.js'
import {catalog,startAt,packs} from 'town:shops'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'

const {sin,cos,PI:pi}=Math,V=T.Vector3,up=new V(0,1,0)
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
const renderFilm=film(renderer)
const canvas=renderer.domElement
canvas.setAttribute('aria-label','月见坂雨夜商店街。默认展示全镇，可用街区导航选择店铺。左右方括号切换店铺。左键旋转，右键平移，滚轮缩放。按 V 或双击切换第一人称，WASD 移动，移动鼠标环顾，轻按 Alt 释放鼠标选货，再按 Alt 恢复环顾。单击或按 E 互动。便利店内 Q 放回，B 看购物篮，H 加热便当结账。C 字幕，M 静音，Esc 返回上一个观赏视角。')
document.body.append(canvas)
const scene=new T.Scene(), camera=new T.PerspectiveCamera(23,1,.05,150)
const controls=new OrbitControls(camera,canvas)
controls.target.set(0,1.68,0)
controls.maxPolarAngle=Math.PI*.498
controls.minDistance=3
controls.enableDamping=true
controls.dampingFactor=.12
controls.zoomToCursor=true
controls.rotateSpeed=.65
controls.screenSpacePanning=true
const initialShop=entryShop(catalog,startAt)
let overview=initialShop===null
const preview=createTownOverview(catalog)
const overviewCamera=new T.PerspectiveCamera(32,1,.05,150)
const overviewControls=new OrbitControls(overviewCamera,canvas)
overviewControls.enableDamping=true
overviewControls.enablePan=false
overviewControls.rotateSpeed=.55
overviewControls.maxPolarAngle=Math.PI*.46
const home=createHomeBlock(scene)
const {obstacles,radius,store,clock,reflection,mirror,city,moveRain,doors,signs,rand}=home
let street
const shops=[{id:'tsukimi',offers:store.offers},...catalog.map(({meta,offers})=>({id:meta.id,offers}))]
const runtime=createRuntime([tradingModule({shops}),{
  id:'town:street',
  requires:['economy'],
  setup(ctx){
    const checkout=createCheckout(ctx)
    store.connectCheckout(checkout)
    street=createStreet(scene,home,catalog,initialShop,checkout)
    return {
      update({time,dt,rain}){street.frame(time,dt,walking?walker:null,rain)},
      dispose:street.dispose
    }
  }
},...packs])
controls.target.x=street.x
let orbitLot=street.x
function alignOrbit(){
  const dx=street.x-orbitLot
  controls.target.x+=dx
  camera.position.x+=dx
  orbitLot=street.x
  lastReflection=-100
}
function pick(view,x=0,y=0){
  // The original store keeps its own inventory, checkout and inspection modes.
  return store.pick(view,x,y)??street.pick(view,x,y)
}
// A separate camera leaves the orbit view exactly where the viewer put it.
const walker=new T.PerspectiveCamera(66,1,.035,50)
walker.rotation.order='YXZ'
const keys=new Set(),step=new V()
let walking=false,slide=0,drag,stick,inside=false,foot=0,tapTimer
let lastPointer='mouse',productClick=false
let altTap=false,overCanvas=false
const mouseSensitivity=.0026
const aim=document.createElement('div'),pointer=new T.Vector2()
aim.id='aim'
aim.hidden=true
aim.setAttribute('aria-hidden','true')
document.body.append(aim)
let target=null
const mouse=createPointerLock(canvas,stopMoving,()=>toggleView(),()=>store.explainDrag())
function trackPointer(e){
  if(e.pointerType!=='mouse' || document.pointerLockElement===canvas)return
  pointer.set(e.clientX,e.clientY)
  overCanvas=e.clientX>=0 && e.clientX<innerWidth && e.clientY>=0 && e.clientY<innerHeight
}
canvas.addEventListener('pointerenter',trackPointer)
canvas.addEventListener('pointerleave',e=>{
  if(e.pointerType==='mouse' && !document.pointerLockElement)overCanvas=false
})
function underCursor(){
  return overCanvas?pick(walker,2*pointer.x/innerWidth-1,1-2*pointer.y/innerHeight):null
}
function updateAim(){
  target=mouse.looking?pick(walker):mouse.pointing?underCursor():null
  aim.hidden=!mouse.looking || store.inspecting || !target
  if(!aim.hidden)aim.classList.toggle('active',target!=='shelf')
}
const {audio}=store
const navigation=document.createElement('nav')
navigation.className='town-navigation'
navigation.setAttribute('aria-label','街区导航')
const navigationButtons=[]
function navButton(label,show){
  const button=document.createElement('button')
  button.type='button'
  button.textContent=label
  button.dataset.townView=show===null?'overview':show.id
  button.addEventListener('click',()=>{
    if(walking)return
    if(show===null){
      overview=true
      street.suspend()
    }else {
      overview=false
      street.select(show.lot)
      alignOrbit()
    }
    syncView()
  })
  navigation.append(button)
  navigationButtons.push(button)
}
navButton('全镇总览',null)
for(const shop of preview.shops)navButton(shop.name,shop)
const walkButton=document.createElement('button')
walkButton.type='button'
walkButton.textContent='开始步行'
walkButton.addEventListener('click',e=>{
  audio.unlock()
  toggleView(e.detail===0 || e.pointerType==='mouse')
})
navigation.append(walkButton)
document.body.append(navigation)
function syncView(){
  controls.enabled=!walking && !overview
  overviewControls.enabled=!walking && overview
  walkButton.textContent=walking?'退出步行':'开始步行'
  const id=overview?'overview':preview.shops.find(shop=>shop.lot===street.lot)?.id
  for(const button of navigationButtons){
    button.hidden=walking
    button.setAttribute('aria-pressed',String(button.dataset.townView===id))
  }
}
syncView()
function stopMoving(){
  keys.clear()
  drag=stick=null
  target=null
  aim.hidden=true
  altTap=false
  clearTimeout(tapTimer)
}
function toggleView(useMouse=true){
  walking=!walking
  inside=false
  store.reset()
  if(walking){
    if(overview)street.select(0)
    walker.position.set(street.lot?street.x:-.725,1.58,7.55)
    walker.rotation.set(.025,0,0)
    // Refresh the walk camera before the first click or physics frame.
    walker.updateMatrixWorld()
  }else if(overview)street.suspend()
  else {
    street.restoreView()
    alignOrbit()
  }
  lastReflection=-100
  syncView()
  mouse.set(walking && useMouse?'look':'off')
}
function pauseLook(){
  overCanvas=false
  if(mouse.mode==='look' || mouse.mode==='pending')mouse.set('paused')
  else stopMoving()
}
addEventListener('blur',pauseLook)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseLook()})
addEventListener('keydown',e=>{
  // Wait for a solo Alt release so chords (especially Alt+Tab) don't switch modes.
  if(mouse.mode!=='off' && e.key==='Alt' && !e.ctrlKey && !e.metaKey && !e.shiftKey){
    e.preventDefault()
    if(!e.repeat)altTap=true
    return
  }
  altTap=false
  if(e.ctrlKey || e.metaKey || e.altKey)return
  audio.unlock()
  if(!e.repeat){
    if(!walking && (e.code==='BracketLeft'||e.code==='BracketRight')){
      overview=false
      street.cycle(e.code==='BracketRight'?1:-1)
      alignOrbit()
      syncView()
      return
    }
    if(e.code==='KeyM')store.mute()
    if(e.code==='KeyC')store.subtitles()
    if(walking){
      if(e.code==='Escape'){
        toggleView()
        return
      }
      if(['KeyQ','KeyB','KeyE','KeyH'].includes(e.code))clearTimeout(tapTimer)
      if(e.code==='KeyQ')store.putBack()
      if(e.code==='KeyB')store.basket()
      if(e.code==='KeyE')street.action(mouse.mode==='off'?pick(walker):target)
      if(e.code==='KeyH')store.heat(walker)
    }
  }
  if(e.code==='KeyV'){
    if(!e.repeat)toggleView()
  }else if(walking && (mouse.looking || mouse.mode==='off' || mouse.mode==='drag') &&
      ['KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){
    e.preventDefault()
    keys.add(e.code)
  }
})
addEventListener('keyup',e=>{
  keys.delete(e.code)
  if(altTap && e.key==='Alt'){
    e.preventDefault()
    mouse.set(mouse.mode==='free' || mouse.mode==='paused'?'look':'free')
  }
})
canvas.addEventListener('dblclick',e=>{
  // Two quick clicks on merchandise mean pick up and put in the basket.
  if(walking && productClick)return
  toggleView(lastPointer==='mouse' && !e.sourceCapabilities?.firesTouchEvents)
})
canvas.addEventListener('contextmenu',e=>{
  if(walking)e.preventDefault()
})
function releasePointer(e){
  if(e.pointerId===drag?.id)drag=null
  if(e.pointerId===stick?.id)stick=null
}
canvas.addEventListener('pointerup',e=>{
  const start=drag?.id===e.pointerId?drag:stick?.id===e.pointerId?stick:null
  releasePointer(e)
  if(!walking || !start || e.button!==0 || start.moved)return
  const desktop=mouse.mode!=='off' && e.pointerType==='mouse'
  const x=2*e.clientX/innerWidth-1,y=1-2*e.clientY/innerHeight
  const picked=desktop?start.target:pick(walker,x,y)
  clearTimeout(tapTimer)
  if(picked?.obj){
    productClick=true
    if(!desktop && store.inspecting && Math.hypot(x*walker.aspect,y)>.7)store.putBack()
    else street.action(picked)
  }else if(desktop && mouse.mode==='drag' && (!picked || picked==='shelf')){
    // A fresh click can succeed when a keyboard-initiated request was denied.
    mouse.set('look')
  }else if(picked)tapTimer=setTimeout(()=>street.action(picked),220)
})
canvas.addEventListener('pointerdown',e=>{
  trackPointer(e)
  altTap=false
  lastPointer=e.pointerType
  productClick=false
  audio.unlock()
  if(!walking)return
  if(e.button===2){clearTimeout(tapTimer);store.putBack();return}
  if(e.button!==0)return
  if(mouse.mode==='pending')return
  if(mouse.mode==='paused' && e.pointerType==='mouse'){mouse.set('look');return}
  if(document.pointerLockElement!==canvas)canvas.setPointerCapture(e.pointerId)
  // The system pointer may have moved since the last animation frame.
  const start={id:e.pointerId,x:e.clientX,y:e.clientY,target:mouse.pointing?underCursor():target}
  if(!store.inspecting && e.pointerType==='touch' && e.clientX<innerWidth/2)stick={...start,dx:0,dy:0}
  else drag=start
})
function turnCamera(dx,dy,scale){
  const r=walker.rotation
  r.y-=dx*scale
  r.x=T.MathUtils.clamp(r.x-dy*scale,-1.48,1.48)
}
function dragTravel(dx,dy){
  drag.travel=(drag.travel||0)+Math.hypot(dx,dy)
  if(drag.travel>5)drag.moved=true
}
canvas.addEventListener('mousemove',e=>{
  if((!mouse.looking && !mouse.pointing) || e.sourceCapabilities?.firesTouchEvents)return
  const dx=e.movementX,dy=e.movementY
  if(drag && (e.buttons&1))dragTravel(dx,dy)
  if(store.inspecting){
    if(drag && (e.buttons&1))store.rotate(dx,dy)
  }else if(mouse.looking || (mouse.mode==='drag' && drag && (e.buttons&1))){
    turnCamera(dx,dy,mouseSensitivity)
  }
})
canvas.addEventListener('pointermove',e=>{
  trackPointer(e)
  if(mouse.mode!=='off' && e.pointerType==='mouse')return
  if(e.pointerId===stick?.id){
    stick.dx=(e.clientX-stick.x)/48
    stick.dy=(e.clientY-stick.y)/48
    if(Math.hypot(stick.dx,stick.dy)>.13)stick.moved=true
  }
  if(e.pointerId===drag?.id){
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    dragTravel(dx,dy)
    if(store.inspecting)store.rotate(dx,dy)
    else turnCamera(dx,dy,3/Math.min(innerWidth,innerHeight))
    drag.x=e.clientX;drag.y=e.clientY
  }
})
canvas.addEventListener('lostpointercapture',releasePointer)
canvas.addEventListener('pointercancel',releasePointer)
function clearPath(x,z,opening){
  if(!street.canWalk(x,z))return false
  if(x>=SIDE/2+RADIUS)return true
  const offset=Math.abs(x+.725)
  if(Math.abs(z-.62)<.04+radius && offset<1.1+radius && offset+radius>opening)return false
  return !obstacles.some(({min,max})=>x>min.x && x<max.x && z>min.z && z<max.z)
}
console.assert(!clearPath(-.725,.62,0) && !clearPath(.42,-1.55,.92) && !clearPath(-8,0,.92),
  'Closed doors, shelves and the edge of the model must block walking')
for(let z=7.55;z> -4.5;z-=.1)console.assert(clearPath(-.725,z,.92),'Blocked entrance aisle at',z)
// Keep the aisle loop and the links to both rear cases and the checkout walkable.
const aisleRoute=[[-.725,-.74],[-5.17,-.74],[-5.17,-2.74],[-.725,-2.74],
  [-5.17,-2.74],[-5.17,-4.74],[-.725,-4.74],[1.94,-4.58],[-.725,-4.58],[-.725,-.58],[1.96,-.58]]
for(let i=1;i<aisleRoute.length;i++){
  const [x,z]=aisleRoute[i-1],[X,Z]=aisleRoute[i]
  for(let j=0;j<=40;j++)console.assert(clearPath(x+(X-x)*j/40,z+(Z-z)*j/40,.92),'Blocked aisle',i,j)
}
function walk(dt){
  const p=walker.position,r=walker.rotation
  const near=Math.abs(p.x+.725)<1.55 && Math.abs(p.z-.62)<1.7
  slide=T.MathUtils.clamp(slide+(near?2.3:-1.35)*dt,0,.92)
  r.y+=(keys.has('ArrowLeft')-keys.has('ArrowRight'))*dt*2.1
  step.set(keys.has('KeyD')-keys.has('KeyA')+(stick?.dx||0),0,
    (keys.has('KeyS')||keys.has('ArrowDown'))-(keys.has('KeyW')||keys.has('ArrowUp'))+(stick?.dy||0))
  const x=p.x,z=p.z
  step.clampLength(0,1).applyAxisAngle(up,r.y).multiplyScalar(store.inspecting?0:dt*(inside?1.83:2.4))
  if(step.x && clearPath(p.x+step.x,p.z,slide))p.x+=step.x
  if(step.z && clearPath(p.x,p.z+step.z,slide))p.z+=step.z
  inside=p.x>-6.55 && p.x<2.85 && p.z> -6.2 && p.z<.62
  const floor=inside ? .274 : (p.x<4.7 || p.x>=SIDE/2) && p.z<3.64 ? .159 : .005
  const distance=Math.hypot(x-p.x,z-p.z)
  if(distance>0){
    const last=Math.floor(foot)
    foot+=distance/.794
    if(Math.floor(foot)>last)audio.play('step')
  }
  const sway=distance && !reduceMotion.matches ? .016*sin(foot*pi*2) : 0
  p.y=T.MathUtils.damp(p.y,1.575+floor+sway,16,dt)
}

const initial=new V(.49,.432,1).normalize()
let fit=0
function resize(){
  const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
  renderer.setPixelRatio(Math.min(2,devicePixelRatio,2070/Math.max(w,h)))
  renderer.setSize(w,h)
  const s=Math.min(1,1344/w,1000/h)
  reflection.setSize(Math.round(w*s),Math.round(h*s))
  camera.aspect=w/h
  walker.aspect=w/h
  walker.updateProjectionMatrix()
  camera.far=Math.max(150,140/camera.aspect)
  camera.updateProjectionMatrix()
  const distance=Math.max(44.5,58.5/camera.aspect)
  if(!fit)camera.position.copy(controls.target).addScaledVector(initial,distance)
  else camera.position.sub(controls.target).multiplyScalar(distance/fit).add(controls.target)
  fit=distance
  controls.maxDistance=distance*1.8
  controls.update()
  overviewCamera.aspect=w/h
  const frame=overviewFrame(preview.bounds,overviewCamera.fov,overviewCamera.aspect)
  overviewControls.target.copy(frame.target)
  overviewCamera.position.copy(frame.target).addScaledVector(overviewDirection,frame.distance)
  overviewCamera.far=Math.max(150,frame.distance*2.5)
  overviewCamera.updateProjectionMatrix()
  overviewControls.minDistance=frame.distance*.45
  overviewControls.maxDistance=frame.distance*1.8
  overviewControls.update()
}
addEventListener('resize',resize)
resize()
let lastReflection=-100,previous=0,nextStorm=52,litUntil=-1,thunderAt=Infinity
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
const lastView=new T.Matrix4(),look=new V()
function animate(ms){
  const t=clock.value=ms*.001
  const dt=Math.min(.05,t-previous)
  previous=t
  if(overview && !walking){
    overviewControls.update()
    renderer.render(preview.scene,overviewCamera)
    return
  }
  const view=walking?walker:camera
  if(walking)walk(dt)
  else{
    controls.update()
    const phase=t%15
    slide=.92*T.MathUtils.smoothstep(phase,4,5)*(1-T.MathUtils.smoothstep(phase,7,8.5))
  }
  if(camera.position.y<.42){
    controls.target.y+=.42-camera.position.y
    camera.position.y=.42
  }
  doors.forEach((d,i)=>d.position.set(-.725+(i?1:-1)*(.546+slide),0,.62))
  const brightness=.97+.029*sin(t*3.1)-(t%8.7<.13?.145:0)
  for(const s of signs)s.material.color.setScalar(brightness)
  if(t>nextStorm){
    nextStorm=t+67+rand()*45
    litUntil=t+.7;thunderAt=t+1.43
  }
  if(t>thunderAt){audio.play('thunder');thunderAt=Infinity}
  const flash=reduceMotion.matches?0:Math.max(0,litUntil-t)**3
  const rain=.89+.245*sin(t*.071)+.102*cos(t*.21)
  moveRain(t,rain)
  store.update(t,dt,walking?walker:null,inside,slide>.125,rain)
  runtime.update(Object.freeze({time:t,dt,rain}))
  city.visible=walking
  view.updateMatrixWorld()
  if(ms-lastReflection>84 || !lastView.equals(view.matrixWorld)){
    lastView.copy(view.matrixWorld)
    lastReflection=ms
    mirror.copy(view)
    mirror.position.y*=-1
    view.getWorldDirection(look).add(view.position);look.y*=-1
    mirror.lookAt(look)
    street.mirrorPass(true)
    renderer.setRenderTarget(reflection)
    renderer.render(scene,mirror)
    street.mirrorPass(false)
    renderer.setRenderTarget(null)
  }
  if(walking)updateAim()
  renderFilm(scene,view,store.inspecting,flash,store.inspecting?null:target?.obj)
  if(walking)store.draw(renderer,view.aspect)
}
renderer.setAnimationLoop(animate)
addEventListener('pagehide',event=>{
  if(event.persisted)return
  renderer.setAnimationLoop(null)
  overviewControls.dispose()
  preview.dispose()
  navigation.remove()
  runtime.dispose()
})
