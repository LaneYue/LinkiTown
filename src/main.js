import * as T from 'three'
import {film} from './city/night.js'
import {createInput} from './runtime/input/index.js'
import {createWalk,canPass} from './runtime/player/town.js'
import {createEye} from './runtime/player/camera.js'
import {createHomeBlock} from './tsukimi/block.js'
import {createStreet} from './city/street.js'
import {createTownOverview,entryShop,overviewDirection,overviewFrame} from './city/overview.js'
import {createRuntime,createScope} from './core/runtime.js'
import {tradingModule,createCheckout} from './modules/trading.js'
import {createPanels} from './ui/panels.js'
import {setupPhone} from './ui/phone.js'
import {catalog,startAt,packs} from 'town:shops'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'

const {sin,cos}=Math,V=T.Vector3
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
const {store,clock,reflection,mirror,city,moveRain,doors,signs,rand}=home
const {audio}=store
const walker=new T.PerspectiveCamera(66,1,.035,50)
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
let street,input,panels,session,walk,eye,inside=false,slide=0
const shops=[{id:'tsukimi',offers:store.offers},...catalog.map(({meta,offers,business})=>({
  id:meta.id,name:meta.name,offers,business
}))]
const runtime=createRuntime([tradingModule({shops,storage:home.storage,running:true}),{
  id:'town:street',
  requires:['economy'],
  setup(ctx){
    ctx.onDispose(store.dispose)
    const checkout=createCheckout(ctx)
    store.connectCheckout(checkout)
    street=createStreet(scene,home,catalog,initialShop,checkout)
    return {
      update({time,dt,rain}){street.frame(time,dt,input.walking?walker:null,rain,walk?.visit)},
      dispose:street.dispose
    }
  }
},{
  id:'town:controls',
  requires:['town:street'],
  setup(ctx){
    ctx.onDispose(()=>controls.dispose())
    addEventListener('resize',resize)
    ctx.onDispose(()=>removeEventListener('resize',resize))
    ctx.onDispose(()=>session?.dispose())
    input=createInput(ctx,canvas,{
      phone:()=>panels.open(),
      unlock:()=>audio.unlock(),
      view(next){
        store.reset()
        inside=false
        session?.dispose()
        walk=session=eye=null
        if(next){
          if(overview)street.select(0)
          session=createScope('town:walk')
          walk=createWalk(session,street,home)
          eye=createEye(walker,audio,reduceMotion)
          eye(walk.pose)
        }else if(overview)street.suspend()
        else {
          street.restoreView()
          alignOrbit()
        }
        lastReflection=-100
        syncView()
      },
      cycle(delta){
        overview=false
        street.cycle(delta)
        alignOrbit()
        syncView()
      },
      look:(yaw,pitch)=>walk.look(yaw,pitch),
      pick:(x,y)=>pick(walker,x,y),
      action:item=>street.action(item),
      inspect:()=>store.inspecting,
      heat:()=>store.heat(walker),
      rotate:store.rotate,putBack:store.putBack,basket:store.basket,
      explainDrag:store.explainDrag,mute:store.mute,subtitles:store.subtitles
    })
    return {update(frame){
      if(!walk)return
      const {opening,inside:indoors,distance}=walk.update(frame,input.motion())
      slide=opening
      inside=indoors
      eye(walk.pose,frame.dt,distance)
    }}
  }
},{
  id:'town:ui',
  requires:['town:controls'],
  setup(ctx){
    panels=createPanels(ctx,input)
    ctx.services.provideScoped('apps',1,panels.bind)
  }
},{
  id:'town:phone',
  requires:['town:ui','economy'],
  setup(ctx){setupPhone(ctx,panels)}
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
    if(input.walking)return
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
  input.toggleView(e.detail===0 || e.pointerType==='mouse')
})
navigation.append(walkButton,panels.trigger)
document.body.append(navigation)
function syncView(){
  const walking=input.walking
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
const clearPath=(x,z,opening)=>canPass(street,home.obstacles,x,z,opening)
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
resize()
let lastReflection=-100,previous=0,nextStorm=52,litUntil=-1,thunderAt=Infinity
const lastView=new T.Matrix4(),look=new V()
function animate(ms){
  const t=clock.value=ms*.001
  const dt=Math.min(.05,t-previous)
  previous=t
  const walking=input.walking
  if(overview && !walking){
    overviewControls.update()
    renderer.render(preview.scene,overviewCamera)
    return
  }
  const view=walking?walker:camera
  const rain=.89+.245*sin(t*.071)+.102*cos(t*.21)
  runtime.update(Object.freeze({time:t,dt,rain}))
  if(!walking){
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
  moveRain(t,rain)
  store.update(t,dt,walking?walker:null,inside,slide>.125,rain)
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
  const target=walking?input.updateAim():null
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
