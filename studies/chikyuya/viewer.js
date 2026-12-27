import views from './views.json'
import {openStudio} from './studio.js'
const groups=[
  ['建筑外观','front','face','entry','slope','rear','site','side'],
  ['古董店','clock','shop','salon','tea','deck','veranda'],
  ['制琴工坊','atelier','bench','violin','stairs','landing'],
  ['剖面与平面','section','plan','lower']
]
const $=id=>document.getElementById(id)
const categories=document.querySelector('.group'),walk=document.querySelector('.walk')
const state=(el,on)=>el.setAttribute('aria-pressed',String(on))
const still=$('plate'),canvas=$('model'),hint=$('help'),wait=$('wait')
const art=JSON.parse($('stills').textContent)
const start=location.hash.slice(1)
let id=Object.hasOwn(views,start)?start:'front',mode=art[id]?'still':'live'
let night=false,bare=['side','site'].includes(id),studio,preparing,trace=true
const all=groups.flatMap(g=>g.slice(1))
const descriptions={
  section:'左侧为下坡庭院，右侧为沿街入口。上下两层通过 18 级木梯相连。',
  plan:'古董店  ±0.00 m　·　右侧进店，向左穿过拱门可到后阳台。',
  lower:'制琴工坊  −3.42 m　·　下楼后经过钢琴和制琴台，可到下层阳台。',
  slope:'背坡可以看到两道木阳台，最下方是斜撑和架空支柱。',
  landing:'楼梯上口在起居室靠窗的一侧。选择「走楼梯」可沿室内路线查看。',
  veranda:'从上层阳台眺望山谷。远处的房屋只在预览中显示。'
}
function button(parent,label,fn,value){
  const b=document.createElement('button')
  b.textContent=label;b.onclick=fn;b.dataset.shot=value
  parent.append(b);return b
}
const groupButtons=groups.map(([name,first])=>button(categories,name,()=>choose(first),first))
function select(){
  const k=groups.findIndex(g=>g.includes(id))
  groupButtons.forEach((b,j)=>state(b,j===k&&mode!=='tour'))
  const nav=$('views')
  nav.replaceChildren()
  if(mode==='tour'){
    for(const [text,val] of [['正门',0],['陈列区',191],['楼梯上口',390],['楼梯中段',491],['工坊',785],['下层阳台',1000]]){
      button(nav,text,()=>{$('path').value=val;visit()},String(val))
    }
  }else{
    for(const v of groups[k].slice(1))state(button(nav,views[v][0],()=>choose(v),v),v===id)
  }
}
function choose(next){
  if(mode==='tour')mode='live'
  if(!art[next]&&mode==='still')mode='live'
  bare=['side','site'].includes(next)
  id=next
  refresh()
}
function visit(){
  if(mode!=='tour'||!studio)return
  const value=Number($('path').value),h=studio.visit(value)
  walk.querySelector('output').textContent=h===0?'±0.00 m':('−'+Math.abs(h).toFixed(2)+' m')
  for(const b of $('views').children)state(b,Number(b.dataset.shot)===value)
}
function lights(){
  const canDim=mode==='still'?!!art[id+'-night']:mode==='tour'||!groups[3].includes(id)
  $('night').hidden=!canDim
  $('night').textContent=night?'看白天':'看黄昏'
  $('isolate').textContent=bare?'显示树木':'隐藏树木'
  const route=mode==='still'&&!!art[id+'-path']
  $('trace').hidden=!route
  $('trace').textContent=trace?'隐藏动线':'看动线'
  if(mode==='still'){
    still.src='data:image/jpeg;base64,'+art[route&&trace?id+'-path':canDim&&night?id+'-night':id]
    still.alt='地球屋 · '+views[id][0]
  }else studio?.environment(night&&canDim,bare)
}
async function refresh(){
  resetImage()
  select()
  const picture=mode==='still',tour=mode==='tour'
  for(const name of ['still','live','tour'])state($(name),name===mode)
  still.hidden=!picture;canvas.hidden=picture;walk.hidden=!tour
  $('home').hidden=picture
  $('isolate').hidden=mode!=='live'||!groups[0].includes(id)
  $('still').hidden=!art[id]
  wait.hidden=true
  lights()
  if(picture){
    hint.textContent=descriptions[id]||'点击图片放大　·　← → 切换机位　·　选择「3D 模型」可自由查看'
    return
  }
  if(!studio){
    wait.hidden=false;wait.textContent='正在载入模型…'
    try{
      preparing??=openStudio(canvas)
      studio=await preparing
    }catch(e){
      console.error(e)
      wait.textContent='3D 预览需要 WebGL 2，请换用桌面版 Chrome 或 Edge。'
      return
    }
    if(mode==='still'||tour!==(mode==='tour'))return
    wait.hidden=true
  }
  const outside=['front','face','slope','rear','site','side','section','plan','lower'].includes(id)
  studio.frame(id,tour,night&&$('night').hidden===false,bare)
  if(tour)visit()
  hint.textContent=tour?'拖动滑块前进或后退　·　拖动画面转头　·　W / S 移动':
    outside?'拖动旋转　·　右键平移　·　滚轮缩放':'拖动环顾　·　滚轮调整视角　·　选择「走楼梯」查看两层动线'
}
let scale=1,dx=0,dy=0,pointer=null
function position(){
  const w=still.clientWidth,h=still.clientHeight,fit=Math.min(w/1.6,h)
  const clamp=(v,max)=>Math.min(Math.max(0,max),Math.max(Math.min(0,-max),v))
  dx=clamp(dx,(fit*1.6*scale-w)/2)
  dy=clamp(dy,(fit*scale-h)/2)
  still.style.transform='translate('+dx+'px,'+dy+'px) scale('+scale+')'
}
function resetImage(){
  scale=1;dx=dy=0
  still.style.transform=''
  still.classList.remove('enlarged')
}
still.onpointerdown=e=>{
  pointer={x:e.clientX,y:e.clientY,dx,dy}
  still.setPointerCapture(e.pointerId)
}
still.onpointermove=e=>{
  if(!pointer||scale===1)return
  dx=pointer.dx+e.clientX-pointer.x;dy=pointer.dy+e.clientY-pointer.y
  position()
}
still.onpointerup=e=>{
  if(!pointer)return
  if(Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)<6){
    if(scale>1)resetImage()
    else{
      const b=still.getBoundingClientRect()
      scale=b.width<b.height?2.55:1.91
      dx=(b.x+b.width*.5-e.clientX)*(scale-1);dy=(b.y+b.height*.5-e.clientY)*(scale-1)
      position();still.classList.add('enlarged')
    }
  }
  pointer=null
}
still.onpointercancel=()=>{pointer=null}
addEventListener('resize',resetImage)
$('trace').onclick=()=>{trace=!trace;lights()}
$('night').onclick=()=>{night=!night;lights()}
$('isolate').onclick=()=>{bare=!bare;lights()}
$('home').onclick=()=>{bare=['side','site'].includes(id);refresh()}
$('path').oninput=visit
for(const name of ['live','tour','still'])$(name).onclick=()=>{
  if(name==='tour'&&mode!=='tour')$('path').value=390
  mode=name;refresh()
}
addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return
  if(e.key==='Escape')resetImage()
  if(mode==='tour'){
    if(['KeyW','KeyS','ArrowUp','ArrowDown'].includes(e.code)){
      e.preventDefault()
      $('path').value=Number($('path').value)+(['KeyW','ArrowUp'].includes(e.code)?8:-8)
      visit()
    }
  }else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault()
    choose(all[(all.indexOf(id)+(e.key==='ArrowRight'?1:-1)+all.length)%all.length])
  }
})
refresh()
