import test from 'node:test'
import assert from 'node:assert/strict'
import {getEventListeners} from 'node:events'
import {createInput} from './index.js'

function scope(){
  const cleanup=[]
  return {onDispose:fn=>cleanup.push(fn),dispose(){while(cleanup.length)cleanup.pop()()}}
}

function fixture(t,{lock=true}={}){
  const root=scope(),log=[],capture=new Set()
  const win=Object.assign(new EventTarget(),{innerWidth:960,innerHeight:640})
  const aim={setAttribute(){},classList:{toggle(){}},remove(){aim.removed=true}}
  const doc=Object.assign(new EventTarget(),{
    defaultView:win,body:{append(){}},createElement:()=>aim,hasFocus:()=>true,
    exitPointerLock(){doc.pointerLockElement=null;emit(doc,'pointerlockchange')}
  })
  const canvas=Object.assign(new EventTarget(),{
    ownerDocument:doc,style:{},
    setPointerCapture:id=>capture.add(id),
    hasPointerCapture:id=>capture.has(id),
    releasePointerCapture:id=>capture.delete(id)
  })
  const grant=()=>{doc.pointerLockElement=canvas;emit(doc,'pointerlockchange')}
  if(lock)canvas.requestPointerLock=grant
  function emit(node,event,args={}){
    const e=Object.assign(new Event(event,{cancelable:true}),args)
    node.dispatchEvent(e)
    return e
  }
  const press=(code,key=code)=>{
    emit(win,'keydown',{code,key})
    emit(win,'keyup',{code,key})
  }
  function pointer(event,pointerId,clientX,clientY,pointerType='touch'){
    emit(canvas,event,{pointerId,clientX,clientY,pointerType,button:0})
    if(event==='pointerup'||event==='pointercancel')capture.delete(pointerId)
  }
  const base={
    view:walking=>log.push(['view',walking]),
    cycle:direction=>log.push(['cycle',direction]),
    look:(yaw,pitch)=>log.push(['look',yaw,pitch]),
    rotate:(dx,dy)=>log.push(['rotate',dx,dy]),
    pick:(x,y)=>({x,y,obj:{}}),
    action:target=>log.push(['act',target]),
    putBack:()=>log.push(['back'])
  }
  const input=createInput(root,canvas,base)
  t.after(root.dispose)
  return {input,base,canvas,win,doc,log,aim,root,press,pointer,emit,capture,grant}
}

const idle={x:0,z:0,turn:0}
const hover={x:0,y:0,z:0,boost:false}
test('飞向海岸站途中按 V，先读取落地点再取消航程',t=>{
  const {base,press,log}=fixture(t)
  let selection='district:coast'
  base.stopFlight=()=>{selection=undefined}
  base.view=()=>log.push(selection)
  press('KeyV')
  assert.deepEqual(log,['district:coast'])
  assert.equal(selection,undefined)
})

test('空中打开手机时停止飞行、释放拖拽，关闭后不继承按键或缩放',t=>{
  const {input,base,canvas,win,press,emit,pointer,capture}=fixture(t)
  let resume
  base.phone=()=>{resume=input.pauseForDialog()}
  base.stopFlight=t.mock.fn()
  base.flyZoom=t.mock.fn()
  emit(win,'keydown',{code:'KeyW'})
  pointer('pointerdown',1,120,160)
  assert.equal(input.flightMotion().z,-1)
  press('KeyP')
  assert.equal(base.stopFlight.mock.callCount(),1)
  assert.equal(capture.size,0)
  emit(win,'keydown',{code:'Space'})
  emit(canvas,'wheel',{deltaY:120})
  assert.equal(base.flyZoom.mock.callCount(),0)
  assert.deepEqual(input.flightMotion(),hover)
  resume()
  assert.deepEqual(input.flightMotion(),hover)
  emit(win,'keydown',{code:'KeyD'})
  assert.equal(input.flightMotion().x,1)
})

test('面板暂停步行与快捷键，关闭后恢复原鼠标模式，不延续按键',t=>{
  const {input,win,doc,base,press,emit,log,canvas}=fixture(t)
  let resume
  base.phone=()=>{resume=input.pauseForDialog()}
  press('KeyV')
  emit(win,'keydown',{code:'KeyW'})
  assert.equal(input.motion().z,-1)
  press('KeyP')
  assert.equal(doc.pointerLockElement,null)
  press('KeyV')
  press('KeyE')
  press('Escape')
  assert.deepEqual(log,[['view',true]])
  assert.deepEqual(input.motion(),idle)
  resume()
  assert.equal(doc.pointerLockElement,canvas)
  assert.deepEqual(input.motion(),idle)
  press('AltLeft','Alt')
  press('KeyP')
  resume()
  assert.equal(input.mode,'free')
})

test('图文点单时按 P 保持在菜单，关闭后可打开手机',t=>{
  const {input,base,press}=fixture(t)
  base.phone=t.mock.fn()
  press('KeyV')
  const resume=input.pauseForDialog()
  press('KeyP')
  assert.equal(base.phone.mock.callCount(),0)
  resume()
  press('KeyP')
  assert.equal(base.phone.mock.callCount(),1)
})

test('空中方向键和 WASD 可斜飞，同向不叠加，Ctrl 加速不抢浏览器快捷键',t=>{
  const {input,win,emit}=fixture(t)
  const down=(code,ctrlKey=false)=>emit(win,'keydown',{code,ctrlKey})
  const up=code=>emit(win,'keyup',{code})
  down('KeyW')
  down('ArrowUp')
  down('Space')
  down('ControlLeft',true)
  assert.ok(down('ArrowRight',true).defaultPrevented)
  assert.deepEqual(input.flightMotion(),{x:1,y:1,z:-1,boost:true})
  assert.deepEqual(input.motion(),idle)
  up('ArrowUp')
  up('Space')
  down('ShiftRight',true)
  assert.equal(down('KeyA',true).defaultPrevented,false)
  assert.deepEqual(input.flightMotion(),{x:1,y:-1,z:-1,boost:true})
  up('ControlLeft')
  down('KeyA')
  down('ArrowDown')
  up('ShiftRight')
  assert.deepEqual(input.flightMotion(),hover)
  win.tagName='BUTTON'
  assert.equal(down('Space').defaultPrevented,false)
  assert.deepEqual(input.flightMotion(),hover)
})

test('飞行失焦、隐藏和切换步行时清除惯性、按键和拖动捕获',t=>{
  const {input,base,canvas,doc,win,press,pointer,emit,capture}=fixture(t)
  const stop=t.mock.fn()
  base.stopFlight=stop
  for(const pause of [
    ()=>emit(win,'blur'),
    ()=>{doc.hidden=true;emit(doc,'visibilitychange');doc.hidden=false},
    ()=>press('KeyV')
  ]){
    emit(win,'keydown',{code:'KeyD'})
    pointer('pointerdown',9,220,320)
    assert.ok(capture.has(9))
    pause()
    assert.equal(capture.size,0)
    emit(win,'keydown',{code:'KeyD',repeat:true})
    assert.deepEqual(input.motion(),idle)
    assert.deepEqual(input.flightMotion(),hover)
  }
  assert.equal(stop.mock.callCount(),3)
  emit(win,'keydown',{code:'ArrowLeft'})
  assert.equal(input.motion().turn,1)
  assert.deepEqual(input.flightMotion(),hover)
  press('Escape')
  assert.deepEqual(input.flightMotion(),hover)
  emit(win,'keydown',{code:'ArrowLeft'})
  assert.deepEqual(input.flightMotion(),{...hover,x:-1})
})

test('飞行中左拖转向、右拖平移、滚轮缩放不影响步行',t=>{
  const {base,canvas,pointer,emit,log,press,root}=fixture(t)
  base.flyLook=(x,y)=>log.push(['look',x,y])
  base.flyPan=(x,y)=>log.push(['pan',x,y])
  base.flyZoom=value=>log.push(['zoom',value])
  pointer('pointerdown',1,240,400,'mouse')
  pointer('pointermove',1,304,368,'mouse')
  pointer('pointerup',1,304,368,'mouse')
  emit(canvas,'pointerdown',{pointerId:1,pointerType:'mouse',button:2,clientX:70,clientY:170})
  pointer('pointermove',1,60,184,'mouse')
  pointer('pointercancel',1,60,184,'mouse')
  pointer('pointermove',1,80,170,'mouse')
  assert.ok(emit(canvas,'wheel',{deltaY:120,deltaMode:0}).defaultPrevented)
  emit(canvas,'wheel',{deltaY:-3,deltaMode:1})
  assert.deepEqual(log,[['look',-.3,.15],['pan',-10,14],['zoom',.12],['zoom',-.048]])
  press('KeyV')
  emit(canvas,'wheel',{deltaY:120})
  assert.deepEqual(log.at(-1),['view',true])
  root.dispose()
  assert.equal(getEventListeners(canvas,'wheel').length,0)
})

test('空中双指平移并捏合，抬起一指后从另一指的当前位置继续旋转',t=>{
  const {base,pointer,log}=fixture(t)
  base.flyLook=(x,y)=>log.push(['look',x,y])
  base.flyPan=(x,y)=>log.push(['pan',x,y])
  base.flyZoom=value=>log.push(['zoom',value])
  pointer('pointerdown',1,100,100)
  pointer('pointerdown',2,300,100)
  pointer('pointermove',1,120,100)
  pointer('pointercancel',2,300,100)
  pointer('pointermove',1,56,132)
  assert.deepEqual(log,[['pan',10,0],['zoom',Math.log(200/180)],['look',.3,-.15]])
})

test('Alt frees the real mouse, rejects key chords and clears movement on transitions',t=>{
  const {input,win,canvas,doc,aim,log,emit,press,pointer}=fixture(t)
  press('BracketRight')
  press('KeyV')
  assert.deepEqual(log,[['cycle',1],['view',true]])
  assert.equal(doc.pointerLockElement,canvas)
  input.updateAim()
  assert.equal(aim.hidden,false)
  emit(win,'keydown',{code:'KeyW'})
  assert.equal(input.motion().z,-1)
  emit(canvas,'mousemove',{movementX:10,movementY:5})
  assert.deepEqual(log.at(-1),['look',-.026,-.013])
  emit(win,'keydown',{code:'AltLeft',key:'Alt',altKey:true})
  emit(win,'keydown',{code:'KeyZ',altKey:true})
  emit(win,'keyup',{code:'AltLeft',key:'Alt'})
  assert.equal(input.mode,'look')
  press('AltLeft','Alt')
  assert.equal(doc.pointerLockElement,null)
  assert.equal(input.mode,'free')
  assert.deepEqual(input.motion(),idle)
  pointer('pointerdown',2,720,160,'mouse')
  pointer('pointerup',2,720,160,'mouse')
  assert.deepEqual(log.at(-1),['act',{x:.5,y:.5,obj:{}}])
  emit(canvas,'dblclick')
  assert.equal(input.walking,true)
  press('AltLeft','Alt')
  assert.equal(doc.pointerLockElement,canvas)
  assert.deepEqual(input.motion(),idle)
  press('Escape')
  assert.equal(doc.pointerLockElement,null)
  assert.equal(input.walking,false)
})

test('the top context alone owns keyboard, look and interactions; release restores a neutral player',t=>{
  const {input,win,canvas,log,emit,press}=fixture(t)
  press('KeyV')
  emit(win,'keydown',{code:'KeyW'})
  const a=scope(),b=scope()
  const bike=input.pushContext(a,{look:()=>log.push('bike')})
  assert.deepEqual(bike.motion(),idle)
  emit(win,'keydown',{code:'KeyD'})
  assert.equal(bike.motion().x,1)
  assert.deepEqual(input.motion(),idle)
  emit(canvas,'mousemove',{movementX:20,movementY:5})
  assert.equal(log.at(-1),'bike')
  const menu=input.pushContext(b,{action:()=>log.push('menu')})
  emit(win,'keydown',{code:'ArrowLeft'})
  a.dispose()
  assert.equal(menu.motion().turn,1)
  assert.deepEqual(bike.motion(),idle)
  press('KeyE')
  press('KeyQ')
  assert.equal(log.at(-1),'menu')
  b.dispose()
  menu.release()
  assert.deepEqual(input.motion(),idle)
  press('KeyQ')
  assert.deepEqual(log.at(-1),['back'])
})

test('touch can move and look simultaneously, cancel independently, and rotate an inspected item',t=>{
  const {input,base,doc,canvas,log,emit,pointer}=fixture(t)
  pointer('pointerdown',1,240,400)
  emit(canvas,'dblclick')
  assert.equal(input.walking,true)
  assert.ok(!doc.pointerLockElement)
  pointer('pointerdown',1,240,400)
  pointer('pointerdown',2,720,360)
  pointer('pointermove',1,264,352)
  pointer('pointermove',2,784,328)
  assert.deepEqual(input.motion(),{x:.5,z:-1,turn:0})
  assert.deepEqual(log.at(-1),['look',-.3,.15])
  pointer('pointercancel',1,264,352)
  pointer('pointerup',2,784,328)
  assert.deepEqual(input.motion(),idle)
  assert.equal(log.length,2)
  pointer('pointerdown',3,240,320)
  pointer('pointerup',3,240,320)
  assert.deepEqual(log.at(-1),['act',{x:-.5,y:0,obj:{}}])
  base.inspect=()=>true
  pointer('pointerdown',4,120,300)
  pointer('pointermove',4,156,310)
  pointer('pointerup',4,156,310)
  assert.deepEqual(log.at(-1),['rotate',36,10])
})

test('closing a scene cancels delayed clicks and captures and removes document, window and canvas listeners',async t=>{
  const {input,base,doc,canvas,aim,root,log,win,press,pointer,capture}=fixture(t,{lock:false})
  base.pick=()=>'till'
  press('KeyV')
  assert.equal(input.mode,'drag')
  pointer('pointerdown',1,480,320,'mouse')
  pointer('pointerup',1,480,320,'mouse')
  pointer('pointerdown',2,480,320,'mouse')
  assert.ok(capture.has(2))
  root.dispose()
  assert.equal(capture.size,0)
  assert.equal(aim.removed,true)
  assert.deepEqual(input.motion(),idle)
  for(const [node,type] of [[doc,'pointerlockchange'],[doc,'pointerlockerror'],[win,'keydown'],[win,'blur'],[canvas,'mousemove'],[canvas,'pointerdown']]){
    assert.equal(getEventListeners(node,type).length,0)
  }
  press('KeyV')
  await new Promise(resolve=>setTimeout(resolve,235))
  assert.deepEqual(log,[['view',true]])
})

test('late pointer lock after disposal is released',async t=>{
  const {canvas,doc,grant,press,root}=fixture(t)
  const pending=Promise.withResolvers()
  canvas.requestPointerLock=()=>pending.promise
  press('KeyV')
  root.dispose()
  grant()
  pending.resolve()
  await pending.promise
  assert.equal(doc.pointerLockElement,null)
  assert.notEqual(canvas.style.cursor,'none')
})

test('a stale request cannot release a new scene on the same canvas',async t=>{
  const {canvas,doc,grant,press,base,root}=fixture(t)
  const pending=Promise.withResolvers()
  canvas.requestPointerLock=()=>pending.promise
  press('KeyV')
  root.dispose()
  const next=scope()
  t.after(next.dispose)
  canvas.requestPointerLock=grant
  const current=createInput(next,canvas,base)
  press('KeyV')
  pending.resolve()
  await pending.promise
  assert.equal(doc.pointerLockElement,canvas)
  assert.equal(current.mode,'look')
})

test('旧浏览器 void 请求在卸载后成功，立即交还鼠标并清除监听',t=>{
  const {root,canvas,doc,press,grant}=fixture(t)
  canvas.requestPointerLock=()=>undefined
  press('KeyV')
  root.dispose()
  grant()
  assert.equal(doc.pointerLockElement,null)
  assert.equal(getEventListeners(doc,'pointerlockchange').length,0)
  assert.equal(getEventListeners(doc,'pointerlockerror').length,0)
})

test('旧浏览器迟到事件不能释放同画布新场景持有的锁',t=>{
  const {root,canvas,doc,press,base,grant}=fixture(t)
  canvas.requestPointerLock=()=>undefined
  press('KeyV')
  root.dispose()
  const next=scope()
  t.after(next.dispose)
  canvas.requestPointerLock=grant
  const current=createInput(next,canvas,base)
  press('KeyV')
  grant()
  assert.equal(doc.pointerLockElement,canvas)
  assert.equal(current.mode,'look')
})

test('同画布的第二个控制器未请求锁就卸载，仍释放第一个控制器的迟到授权',t=>{
  const {root,canvas,doc,press,base,grant}=fixture(t)
  canvas.requestPointerLock=()=>undefined
  const exit=t.mock.method(doc,'exitPointerLock')
  press('KeyV')
  root.dispose()
  const next=scope()
  createInput(next,canvas,base)
  next.dispose()
  grant()
  assert.equal(exit.mock.callCount(),1)
  assert.equal(doc.pointerLockElement,null)
  assert.equal(getEventListeners(doc,'pointerlockchange').length,0)
  assert.equal(getEventListeners(doc,'pointerlockerror').length,0)
})

test('外部步行按钮与键盘共享视角状态，触屏启动不请求指针锁',t=>{
  const {input,doc,log,press,root}=fixture(t)
  input.toggleView(false)
  assert.equal(input.walking,true)
  assert.equal(input.mode,'off')
  assert.ok(!doc.pointerLockElement)
  press('Escape')
  assert.equal(input.walking,false)
  assert.deepEqual(log,[['view',true],['view',false]])
  root.dispose()
  input.toggleView()
  assert.equal(input.walking,false)
  assert.equal(log.length,2)
})
