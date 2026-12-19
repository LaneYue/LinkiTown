import * as T from 'three'
import {createHandView} from './city/hand-view.js'
import {film} from './city/night.js'
import {createDiningMenu} from './city/dining.js'
import {createInput} from './runtime/input/index.js'
import {createWalk,canPass,updateStreet} from './runtime/player/town.js'
import {createEye} from './runtime/player/camera.js'
import {createHomeBlock} from './tsukimi/block.js'
import {createStreet} from './city/street.js'
import {createStreetResidents} from './city/residents.js'
import {createFlight} from './city/overview.js'
import {createLayout,SIDE} from './city/layout.js'
import {createRuntime,createScope} from './core/runtime.js'
import {tradingModule,createCheckout} from './modules/trading.js'
import {createPanels} from './ui/panels.js'
import {setupPhone} from './ui/phone.js'
import {catalog,startAt,packs} from 'town:shops'

const {sin,cos}=Math
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
const renderFilm=film(renderer)
const canvas=renderer.domElement
canvas.setAttribute('aria-label','月见坂雨夜商店街。方向键或 WASD 飞行，空格升高，Shift 降低，Ctrl 加速。左键拖动转向，右键平移，滚轮缩放。方括号定位店铺，V 或双击切换步行，P 打开手机。步行时按 E 互动，Alt 切换光标，Q 放回，F 吃喝，B 看购物篮，H 加热便当，C 字幕，M 静音。Esc 关闭手机或回到空中。')
document.body.append(canvas)
const scene=new T.Scene()
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
const layout=createLayout(catalog)
const flight=createFlight(catalog,startAt,reduceMotion,layout)
const {camera}=flight
const home=createHomeBlock(scene)
const {store,clock,reflection,mirror,city,moveRain,doors,signs,rand}=home
const {audio}=store
const walker=new T.PerspectiveCamera(66,1,.035,150)
let street,input,panels,session,walk,eye,hand,inside=false,slide=0
const residents=createStreetResidents(scene,layout,()=>walk?.pose,
  id=>panels.open('neighbors',{id}),reduceMotion)
const shops=[{id:'tsukimi',name:'月见便利店',offers:store.offers},...catalog.map(({meta,offers,business})=>({
  id:meta.id,name:meta.name,offers,business
}))]
const runtime=createRuntime([tradingModule({shops,storage:home.storage,running:true,isNearby:residents.isNearby}),{
  id:'town:street',
  requires:['economy'],
  setup(ctx){
    ctx.onDispose(store.dispose)
    const dining=createDiningMenu(()=>input.pauseForDialog())
    ctx.onDispose(dining.dispose)
    home.openMenu=(config,signal)=>dining.open(config,signal,street.seatedShop?.stand)
    const checkout=createCheckout(ctx)
    store.connectCheckout(checkout)
    residents.setup(ctx)
    street=createStreet(scene,home,catalog,startAt,checkout,layout,residents)
    return {
      update(frame){updateStreet(street,walk,frame)},
      dispose:street.dispose
    }
  }
},{
  id:'town:controls',
  requires:['town:street'],
  setup(ctx){
    addEventListener('resize',resize)
    ctx.onDispose(()=>removeEventListener('resize',resize))
    ctx.onDispose(()=>session?.dispose())
    hand=createHandView(()=>street.heldItem,street.useHeld)
    ctx.onDispose(hand.dispose)
    input=createInput(ctx,canvas,{
      taste:hand.taste,
      phone:()=>panels.open(),
      unlock:()=>audio.unlock(),
      view(next){
        store.reset()
        inside=false
        session?.dispose()
        walk=session=eye=null
        if(next){
          street.setLot(flight.lot)
          session=createScope('town:walk')
          walk=createWalk(session,street,home)
          eye=createEye(walker,audio,reduceMotion)
          eye(walk.pose)
        }
        lastReflection=-100
        syncView()
      },
      cycle:flight.cycle,
      flyLook:flight.look,flyPan:flight.pan,flyZoom:flight.zoom,
      stopFlight:flight.stop,
      look:(yaw,pitch)=>walk.look(yaw,pitch),
      pick:(x,y)=>pick(walker,x,y),
      action:item=>street.action(item),
      inspect:()=>store.inspecting,
      heat:()=>store.heat(walker),
      rotate:store.rotate,basket:store.basket,
      putBack(){
        const seated=street.seatedShop
        if(seated)seated.stand()
        else store.putBack()
      },
      explainDrag:store.explainDrag,mute:store.mute,subtitles:store.subtitles
    })
    return {update(frame){
      if(!walk)return
      const {opening,inside:indoors,distance}=walk.update(frame,input.motion())
      slide=opening
      inside=indoors
      eye(walk.viewPose,frame.dt,distance)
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
  setup(ctx){
    setupPhone(ctx,panels,{
      shops:flight.shops,
      flying:()=>!input.walking,
      locate(id){
        const target=flight.shops.find(shop=>shop.id===id)
        if(target && !input.walking){
          panels.dismiss()
          flight.goTo(target)
        }
      }
    })
  }
},...packs])
function pick(view,x=0,y=0){
  // The original store keeps its own inventory, checkout and inspection modes.
  return store.pick(view,x,y)??street.pick(view,x,y)
}
const navigation=document.querySelector('.town-navigation')
const walkButton=navigation.querySelector('.walk')
const navigationButtons=[null,...flight.shops].map(shop=>{
  const button=document.createElement('button')
  button.type='button'
  button.textContent=shop?.name??'全镇总览'
  button.dataset.townView=shop?.id??'overview'
  button.addEventListener('click',e=>{
    if(e.detail)button.blur()
    flight.goTo(shop)
  })
  navigation.insertBefore(button,walkButton)
  return button
})
walkButton.addEventListener('click',e=>{
  if(e.detail)walkButton.blur()
  audio.unlock()
  input.toggleView(e.detail===0 || e.pointerType==='mouse')
})
navigation.append(panels.trigger)
let lastSelection
function syncView(){
  const walking=input.walking
  document.body.classList.toggle('walking',walking)
  walkButton.textContent=walking?'退出步行':'开始步行'
  for(const button of navigationButtons)button.hidden=walking
  updateSelection()
}
function updateSelection(){
  const id=flight.selection
  if(id===lastSelection)return
  lastSelection=id
  for(const button of navigationButtons)button.setAttribute('aria-pressed',String(button.dataset.townView===id))
}
const clearPath=(x,z,opening)=>canPass(street,home.obstacles,x,z,opening)
console.assert(!clearPath(-.725,.62,0) && !clearPath(.42,-1.55,.92) && !clearPath(layout.minX-SIDE/2,0,.92),
  'Closed doors, shelves and the edge of the model must block walking')
for(let z=7.55;z> -4.5;z-=.1)console.assert(clearPath(-.725,z,.92),'Blocked entrance aisle at',z)
// Keep the aisle loop and the links to both rear cases and the checkout walkable.
const aisleRoute=[[-.725,-.74],[-5.17,-.74],[-5.17,-2.74],[-.725,-2.74],
  [-5.17,-2.74],[-5.17,-4.74],[-.725,-4.74],[1.94,-4.58],[-.725,-4.58],[-.725,-.58],[1.96,-.58]]
for(let i=1;i<aisleRoute.length;i++){
  const [x,z]=aisleRoute[i-1],[X,Z]=aisleRoute[i]
  for(let j=0;j<=40;j++)console.assert(clearPath(x+(X-x)*j/40,z+(Z-z)*j/40,.92),'Blocked aisle',i,j)
}
function resize(){
  const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
  renderer.setPixelRatio(Math.min(2,devicePixelRatio,2070/Math.max(w,h)))
  renderer.setSize(w,h)
  const s=Math.min(1,960/w,720/h)
  reflection.setSize(Math.round(w*s),Math.round(h*s))
  // A resize while walking must preserve the exact aerial pose for Esc.
  flight.resize(w,h,{reframe:!input.walking})
  walker.aspect=w/h
  walker.updateProjectionMatrix()
}
resize()
syncView()
let lastReflection=-100,previous=0,nextStorm=52,litUntil=-1,thunderAt=Infinity
const lastView=new T.Matrix4(),look=new T.Vector3()
function animate(ms){
  const t=clock.value=ms*.001
  const dt=Math.min(.05,t-previous)
  previous=t
  const walking=input.walking
  if(!walking){
    flight.update(dt,input.flightMotion())
    street.setLot(flight.lot)
    updateSelection()
  }
  const view=walking?walker:camera
  const rain=.89+.245*sin(t*.071)+.102*cos(t*.21)
  runtime.update(Object.freeze({time:t,dt,rain}))
  if(!walking){
    const phase=t%15
    slide=.92*T.MathUtils.smoothstep(phase,4,5)*(1-T.MathUtils.smoothstep(phase,7,8.5))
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
  // The skyline recedes gradually as the camera rises above the roofs.
  city.material.opacity=1-T.MathUtils.smoothstep(view.position.y,3,12)
  city.visible=city.material.opacity>0
  city.position.set(view.position.x,0,view.position.z)
  view.updateMatrixWorld()
  const reflectionAge=ms-lastReflection
  if(!store.inspecting && (reflectionAge>=84 || (reflectionAge>=33 && !lastView.equals(view.matrixWorld)))){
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
  hand.draw(renderer,view.aspect,walking&&!store.inspecting)
}
renderer.setAnimationLoop(animate)
addEventListener('pagehide',event=>{
  if(event.persisted)return
  renderer.setAnimationLoop(null)
  navigation.remove()
  runtime.dispose()
})
