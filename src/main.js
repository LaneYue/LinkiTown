import * as T from 'three'
import {createHandView} from './city/hand-view.js'
import {createPipeline} from './render/pipeline.js'
import {createEnvironment,updateRain} from './render/environment.js'
import {createDiningMenu} from './city/dining.js'
import {createInput} from './runtime/input/index.js'
import {createMemoryBackend} from './runtime/storage/index.js'
import {createWalk,canPass,updateStreet} from './runtime/player/town.js'
import {createEye} from './runtime/player/camera.js'
import {createHomeBlock} from './tsukimi/block.js'
import {createStreet} from './city/street.js'
import {createStreetResidents} from './city/residents.js'
import {createFlight,DISTRICTS} from './city/overview.js'
import {createLayout,SIDE} from './city/layout.js'
import {SIGNPOST_HUBS} from './city/signposts.js'
import {TIERS} from './city/town-plan.js'
import {createRuntime,createScope} from './core/runtime.js'
import {tradingModule,createCheckout} from './modules/trading.js'
import {createPanels} from './ui/panels.js'
import {setupPhone} from './ui/phone.js'
import {createSignpostDialog} from './ui/signpost-dialog.js'
import {setupWeather} from './ui/weather.js'
import * as townShops from 'town:shops'

const {catalog,startAt,packs}=townShops
const devShop=townShops.devShop??null
const renderQuery=new URLSearchParams(location.search)
const quality=renderQuery.get('quality')

const {sin}=Math
const FOG_COLOR=0x111a36
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
const shadows=quality!=='low'&&renderer.extensions.has('EXT_color_buffer_float')
const layout=createLayout(catalog,{terraced:true})
const liveWeather=!__RENDER_STUDY__||renderQuery.get('play')==='1'
const environment=createEnvironment(renderQuery.get('render')??(__RENDER_STUDY__?'day':'classic'),{shadows,layout,live:liveWeather})
renderer.setClearColor(FOG_COLOR,1)
const canvas=renderer.domElement
canvas.setAttribute('aria-label','月见坂雨夜商店街。方向键或 WASD 飞行，空格升高，Shift 降低，Ctrl 加速。左键拖动转向，右键平移，滚轮缩放。方括号定位店铺，V 或双击切换步行，P 打开手机。步行时按 E 互动，Alt 切换光标，Q 放回，F 吃喝，B 看购物篮，H 加热便当，C 字幕，M 静音。Esc 关闭手机或回到空中。')
document.body.append(canvas)
const scene=new T.Scene()
scene.fog=new T.FogExp2(FOG_COLOR,.0046)
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
const flight=createFlight(catalog,startAt,reduceMotion,layout)
const {camera}=flight
const home=createHomeBlock(scene,{environment,sharedStreet:layout.mainStreet,storageBackend:__RENDER_STUDY__?createMemoryBackend():undefined})
home.setLegacyRain?.(false)
const {store,clock,mirror,moveRain,doors,signs,rand}=home
const {audio}=store
const walker=new T.PerspectiveCamera(66,1,.035,260)
let street,input,panels,session,walk,eye,hand,inside=false,slide=0
let studyEye
const residents=createStreetResidents(scene,layout,()=>walk?.pose,
  id=>panels.open('neighbors',{id}),reduceMotion,environment)
const shops=[{id:'tsukimi',name:'月见便利店',offers:store.offers},...catalog.map(({meta,offers,business})=>({
  id:meta.id,name:meta.name,offers,business
}))]
const hubsById=new Map(SIGNPOST_HUBS.map(h=>[h.id,h]))
for(const site of layout.visits)hubsById.set(site.id,site)
function formatElevation(y){return y>0?'+'+y.toFixed(1)+'m':y.toFixed(1)+'m'}
function fastTravelToHub(hubId){
  const hub=hubsById.get(hubId)
  if(!hub)return false
  if(!input?.walking || !walk){
    flight.goTo(hub.district??hub.id)
    return false
  }
  walk.teleport(hub.spawn.x,hub.spawn.z,hub.spawn.yaw,hub.spawn.pitch)
  eye?.(walk.viewPose)
  pipeline.invalidate()
  const tier=TIERS[hub.tier]??TIERS.main
  store.announce(`已抵达 ${hub.name}（${tier.code} · ${formatElevation(hub.elevation??hub.y)}）`)
  return true
}
const weather=liveWeather?setupWeather(environment,()=>{
  closeFinder()
  return input.pauseForDialog()
},id=>{
  audio.unlock()
  if(id===environment.id)return
  environment.select(id)
  home.setVendingGlow()
}):null
const runtime=createRuntime([tradingModule({shops,storage:home.storage,running:true,isNearby:residents.isNearby}),{
  id:'town:street',
  requires:['economy'],
  setup(ctx){
    ctx.onDispose(store.dispose)
    const dining=createDiningMenu(()=>input.pauseForDialog())
    ctx.onDispose(dining.dispose)
    home.openMenu=(config,signal)=>dining.open(config,signal,street.seatedShop?.stand)
    const signpostDialog=createSignpostDialog(()=>input.pauseForDialog(),fastTravelToHub)
    ctx.onDispose(signpostDialog.dispose)
    home.openSignpost=hub=>signpostDialog.open(hub)
    const checkout=createCheckout(ctx)
    store.connectCheckout(checkout)
    residents.setup(ctx)
    street=createStreet(scene,home,catalog,startAt,checkout,layout,residents,walker,reduceMotion)
    return {dispose:street.dispose}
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
      phone:()=>{closeFinder();panels.open()},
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
          if(flight.selection==='district:coast'){
            const {x,z,yaw}=hubsById.get('seaside').spawn
            walk.teleport(x,z,yaw)
          }
          if(flight.selection==='district:river')walk.teleport(16,40.6,Math.PI)
          eye=createEye(walker,audio,reduceMotion)
          eye(walk.pose)
        }
        pipeline.invalidate()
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
      const movement=updateStreet(street,walk,frame,input,__RENDER_STUDY__&&studyEye?studyEye:eye)
      if(!movement)return
      slide=movement.opening
      inside=movement.inside
    }}
  }
},{
  id:'town:ui',
  requires:['town:controls'],
  setup(ctx){
    panels=createPanels(ctx,input,weather)
    ctx.services.provideScoped('apps',1,panels.bind)
  }
},{
  id:'town:phone',
  requires:['town:ui','economy'],
  setup(ctx){
    setupPhone(ctx,panels,{
      shops:flight.shops,
      layout,
      hubs:SIGNPOST_HUBS,
      flying:()=>!input.walking,
      playerPos:()=>input.walking && walk ? walk.pose : camera.position,
      locate(id){
        const target=flight.shops.find(shop=>shop.id===id)
        if(target && !input.walking){
          panels.dismiss()
          flight.goTo(target)
        }
      },
      locateDistrict(districtId){
        if(!input.walking){
          panels.dismiss()
          flight.goTo(districtId)
        }
      },
      fastTravel(hubId){
        if(input.walking && walk){
          panels.dismiss()
          fastTravelToHub(hubId)
        }
      },
      announce:text=>store.announce(text)
    })
  }
},...packs])
const pipeline=createPipeline({renderer,scene,home,street,hdr:quality==='hdr'||environment?.shadows,
  classicContact:!environment&&shadows})
function pick(view,x=0,y=0){
  // The original store keeps its own inventory, checkout and inspection modes.
  return store.pick(view,x,y)??street.pick(view,x,y)
}
const navigation=document.querySelector('.town-navigation')
const walkButton=navigation.querySelector('.walk')
const districtItems=[
  {id:'overview',target:null,label:'全镇总览'},
  ...DISTRICTS.map(d=>({id:d.id,target:d.id,label:d.name}))
]
for(const site of layout.visits)districtItems.push({id:site.id,target:site,label:site.name})
const navigationButtons=districtItems.map(item=>{
  const button=document.createElement('button')
  button.type='button'
  button.textContent=item.label
  button.dataset.townView=item.id
  button.addEventListener('click',e=>{
    if(e.detail)button.blur()
    closeFinder()
    flight.goTo(item.target)
  })
  navigation.insertBefore(button,walkButton)
  return button
})
const finderButton=document.createElement('button')
finderButton.type='button'
finderButton.className='finder-toggle'
finderButton.textContent='找店 ▾'
finderButton.setAttribute('aria-haspopup','true')
finderButton.setAttribute('aria-expanded','false')
navigation.insertBefore(finderButton,walkButton)
const navSep=document.createElement('span')
navSep.className='nav-sep'
navSep.setAttribute('aria-hidden','true')
navigation.insertBefore(navSep,walkButton)

const finderPopover=document.createElement('div')
finderPopover.className='shop-finder'
finderPopover.hidden=true
finderPopover.setAttribute('role','region')
finderPopover.setAttribute('aria-label','店铺目录搜索')
const finderSearch=document.createElement('input')
finderSearch.type='search'
finderSearch.className='shop-finder-search'
finderSearch.placeholder='搜索店铺、槽位或店主...'
finderSearch.autocomplete='off'
finderSearch.setAttribute('aria-label','搜索店铺、槽位或店主')
const finderList=document.createElement('div')
finderList.className='shop-finder-list'
finderPopover.append(finderSearch,finderList)
document.body.append(finderPopover)

const shopMetaById=new Map([['tsukimi',{author:'月见坂'}],...catalog.map(({meta})=>[meta.id,meta])])
const TIER_ORDER=['hill','main','river']
const shopIdSet=new Set(flight.shops.map(s=>s.id))
let finderOpen=false

function renderFinderList(){
  const query=finderSearch.value.trim().toLowerCase()
  const activeId=flight.selection
  finderList.replaceChildren()
  const grouped={hill:[],main:[],river:[]}
  let totalShown=0
  for(const shop of flight.destinations){
    const plot=layout.lookup(shop.lot)
    const meta=shopMetaById.get(shop.id)
    const tierId=plot?.tier??'main'
    const slotLabel=shop===layout.market?'东翼超市 super-s':shop===layout.hillside?'丘上古董店':plot?.slot??('#'+shop.lot)
    if(query){
      const hay=`${shop.name} ${shop.id} ${slotLabel} #${shop.lot} ${meta?.author??''}`.toLowerCase()
      if(!hay.includes(query))continue
    }
    ;(grouped[tierId]??grouped.main).push({shop,plot,slotLabel})
    totalShown++
  }
  for(const tierId of TIER_ORDER){
    const items=grouped[tierId]
    if(query && !items.length)continue
    const tier=TIERS[tierId]
    const group=document.createElement('div')
    group.className='shop-finder-group'
    const head=document.createElement('div')
    head.className='shop-finder-group-title'
    const title=document.createElement('span')
    title.textContent=`${tier.code} ${tier.name} (${formatElevation(tier.elevation)})`
    const count=document.createElement('span')
    count.className='count'
    count.textContent=`${items.length} 家`
    head.append(title,count)
    group.append(head)
    if(!items.length){
      const hint=document.createElement('div')
      hint.className='shop-finder-empty'
      hint.textContent='虚位以待 · 运行 npm run town:map 查看空槽'
      group.append(hint)
    }else{
      for(const {shop,slotLabel} of items){
        const btn=document.createElement('button')
        btn.type='button'
        btn.className='shop-finder-item'
        if(shop.id===activeId)btn.setAttribute('aria-current','true')
        const nameSpan=document.createElement('span')
        nameSpan.textContent=shop.name
        const badge=document.createElement('span')
        badge.className='badge'
        badge.textContent=layout.visits.includes(shop)?'东翼 · 参观':`${slotLabel} · #${shop.lot}`
        btn.append(nameSpan,badge)
        btn.addEventListener('click',()=>{
          flight.goTo(shop)
          closeFinder()
        })
        group.append(btn)
      }
    }
    finderList.append(group)
  }
  if(query && !totalShown){
    const empty=document.createElement('div')
    empty.className='shop-finder-empty'
    empty.textContent=`未找到匹配「${finderSearch.value.trim()}」的店铺`
    finderList.append(empty)
  }
}

function openFinder(){
  if(input.walking)return
  finderOpen=true
  finderPopover.hidden=false
  finderButton.setAttribute('aria-expanded','true')
  renderFinderList()
  finderSearch.focus()
}
function closeFinder(){
  if(!finderOpen)return
  finderOpen=false
  finderPopover.hidden=true
  finderButton.setAttribute('aria-expanded','false')
}
finderButton.addEventListener('click',e=>{
  if(e.detail)finderButton.blur()
  if(finderOpen)closeFinder()
  else openFinder()
})
finderSearch.addEventListener('input',renderFinderList)
finderSearch.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    e.preventDefault()
    e.stopPropagation()
    closeFinder()
    finderButton.focus()
    return
  }
  e.stopPropagation()
})
addEventListener('pointerdown',e=>{
  if(finderOpen && !finderPopover.contains(e.target) && !finderButton.contains(e.target))closeFinder()
})
addEventListener('keydown',e=>{
  if(finderOpen && e.key==='Escape'){
    e.preventDefault()
    closeFinder()
  }
})

// dev:shop (or ?inspect=1) Multi-View Inspect Strip
const inspectEnabled=Boolean(devShop) || new URLSearchParams(location.search).get('inspect')==='1'
let inspectBar=null,inspectLabel=null,inspectButtons=[]
const fixedInspectShop=devShop?flight.shops.find(s=>s.id===devShop)??null:null
function activeInspectShop(){
  if(fixedInspectShop)return fixedInspectShop
  const sel=flight.selection
  return flight.destinations.find(s=>s.id===sel)??flight.destinations.find(s=>s.lot===flight.lot)??flight.shops[0]??null
}
if(inspectEnabled){
  inspectBar=document.createElement('div')
  inspectBar.className='inspect-bar'
  inspectBar.setAttribute('role','toolbar')
  inspectBar.setAttribute('aria-label','店铺多视角检查')
  inspectLabel=document.createElement('span')
  inspectLabel.className='inspect-label'
  inspectBar.append(inspectLabel)
  const angles=[['front','正面'],['back','背面'],['roof','屋顶'],['side','侧面']]
  inspectButtons=angles.map(([angle,label])=>{
    const btn=document.createElement('button')
    btn.type='button'
    btn.textContent=label
    btn.dataset.inspectAngle=angle
    btn.addEventListener('click',e=>{
      if(e.detail)btn.blur()
      closeFinder()
      const target=activeInspectShop()
      if(target)flight.inspect(angle,target)
    })
    inspectBar.append(btn)
    return btn
  })
  document.body.append(inspectBar)
}

walkButton.addEventListener('click',e=>{
  if(e.detail)walkButton.blur()
  closeFinder()
  audio.unlock()
  input.toggleView(e.detail===0 || e.pointerType==='mouse')
})
panels.trigger.addEventListener('click',()=>closeFinder())
if(weather){
  navigation.insertBefore(weather.trigger,walkButton)
  navigation.append(weather.menu)
}
navigation.append(panels.trigger)
const navSize=new ResizeObserver(()=>{
  document.body.style.setProperty('--nav-height',navigation.offsetHeight+'px')
})
navSize.observe(navigation)
let lastSelection,lastInspectAngle
function syncView(){
  const walking=input.walking
  document.body.classList.toggle('walking',walking)
  if(walking)closeFinder()
  walkButton.textContent=walking?'退出步行':'开始步行'
  for(const button of navigationButtons)button.hidden=walking
  finderButton.hidden=walking
  if(weather)weather.trigger.hidden=walking
  navSep.hidden=walking
  if(inspectBar)inspectBar.hidden=walking
  updateSelection(true)
}
function updateSelection(force=false){
  const id=flight.selection
  const angle=flight.inspectAngle
  if(!force && id===lastSelection && angle===lastInspectAngle)return
  lastSelection=id
  lastInspectAngle=angle
  for(const button of navigationButtons)button.setAttribute('aria-pressed',String(button.dataset.townView===id))
  const isShopSelected=shopIdSet.has(id)
  finderButton.setAttribute('aria-pressed',String(isShopSelected))
  if(finderOpen)renderFinderList()
  if(inspectBar && inspectLabel){
    const target=activeInspectShop()
    if(target){
      const plot=layout.byLot.get(target.lot)
      const slotText=plot?.slot??('#'+target.lot)
      inspectLabel.textContent=layout.visits.includes(target)?target.name+' · 东翼参观区':`预览检查 · ${target.name} (${slotText} · 限高 ${plot?.maxHeight??7}m)`
      const focusedOnTarget=id===target.id
      for(const btn of inspectButtons){
        btn.setAttribute('aria-pressed',String(focusedOnTarget && btn.dataset.inspectAngle===angle))
      }
    }
  }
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
  pipeline.resize(w,h,devicePixelRatio)
  // A resize while walking must preserve the exact aerial pose for Esc.
  flight.resize(w,h,{reframe:!input.walking})
  walker.aspect=w/h
  walker.updateProjectionMatrix()
}
resize()
syncView()
let previous=0,nextStorm=52,litUntil=-1,thunderAt=Infinity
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
  const rain=updateRain(environment,t,dt)
  const windLevel=reduceMotion.matches?0:.35+.65*T.MathUtils.clamp(rain,0,1)
  if(environment){
    environment.uniforms.uTime.value=t
    environment.uniforms.uWind.value=windLevel
  }
  if(home.wind)home.wind.value=windLevel
  runtime.update(Object.freeze({time:t,dt,rain}))
  if(!walking){
    const phase=t%15
    slide=.92*T.MathUtils.smoothstep(phase,4,5)*(1-T.MathUtils.smoothstep(phase,7,8.5))
  }
  doors.forEach((d,i)=>d.position.set(-.725+(i?1:-1)*(.546+slide),0,.62))
  const brightness=.97+.029*sin(t*3.1)-(t%8.7<.13?.145:0)
  for(const s of signs)s.material.color.setScalar(brightness)
  if(!rain){
    // Cancel flashes and delayed thunder when a player leaves a storm.
    litUntil=-1;thunderAt=Infinity;nextStorm=t+52
  }else if(t>nextStorm){
    nextStorm=t+67+rand()*45
    litUntil=t+.7;thunderAt=t+1.43
  }
  if(t>thunderAt){audio.play('thunder');thunderAt=Infinity}
  const flash=reduceMotion.matches||rain===0?0:Math.max(0,litUntil-t)**3
  moveRain(t,rain)
  street.updateWorldRain?.(view.position,t,rain)
  store.update(t,dt,walking?walker:null,inside,slide>.125,rain)
  pipeline.render({view,ms,dt,walking,groundY:walk?.pose.y??0,
    inspecting:store.inspecting,flash,aim:input.updateAim})
  if(walking)store.draw(renderer,view.aspect)
  hand.draw(renderer,view.aspect,walking&&!store.inspecting)
}
if(__RENDER_STUDY__){
  // Only the study build supplies camera poses. Apply before shop updates
  // so frame.view, world rain, reflections and the main view stay in sync.
  import('./render/study/index.js').then(({startStudy,walkStart})=>{
    input.toggleView(false)
    if(renderQuery.get('play')==='1'){
      const {x,z,yaw,pitch}=walkStart(renderQuery,layout)
      walk.teleport(x,z,yaw)
      walk.look(0,pitch-walk.pose.pitch)
      eye=createEye(walker,audio,reduceMotion)
      eye(walk.pose)
      renderer.setAnimationLoop(animate)
      return
    }
    startStudy({renderer,scene,mirror,environment,layout,hdr:pipeline.hdr,setVendingGlow:home.setVendingGlow,render(ms,[from,to],cut){
      walk.teleport(from[0],from[2],Math.atan2(from[0]-to[0],from[2]-to[2]))
      studyEye=()=>{
        walker.position.set(...from)
        walker.lookAt(...to)
        walker.updateMatrixWorld()
      }
      if(cut){
        pipeline.invalidate()
        // Warm up once. Scrubbing or revisiting a still must not advance physics.
        if(previous)previous=ms*.001
      }
      animate(ms)
    }})
  })
}else renderer.setAnimationLoop(animate)
addEventListener('pagehide',event=>{
  if(event.persisted)return
  renderer.setAnimationLoop(null)
  navSize.disconnect()
  navigation.remove()
  finderPopover.remove()
  inspectBar?.remove()
  pipeline.dispose()
  runtime.dispose()
})
