// Pointer lock is asynchronous. Never treat a request or a hidden cursor as
// evidence that the browser is delivering relative motion.
export function createPointerLock(canvas,resetInput,exitView,onFallback){
  const doc=canvas.ownerDocument
  const ownsLock=()=>doc.pointerLockElement===canvas
  let mode='off',generation=0,timer

  function change(next){
    clearTimeout(timer)
    generation++
    resetInput()
    mode=next
    canvas.style.cursor=next==='look'?'none':next==='off'||next==='drag'?'':'default'
    if(next==='drag')onFallback()
  }
  function sync(){
    if(ownsLock()){
      if(mode==='pending')change('look')
      else if(mode!=='look')doc.exitPointerLock()
    }else if(mode==='look'){
      // Escape may unlock without a key event. A focus change should pause
      // the player in place instead of resetting their shopping trip.
      if(doc.hidden || !doc.hasFocus())change('paused')
      else exitView()
    }
  }
  function fail(){
    if(mode==='pending')change(ownsLock()?'look':'drag')
  }
  function set(next){
    if(next!=='look'){
      change(next)
      if(ownsLock())doc.exitPointerLock()
      return
    }
    if(ownsLock()){change('look');return}
    change('pending')
    if(!canvas.requestPointerLock){fail();return}
    const id=generation
    const failed=()=>{if(id===generation)fail()}
    // Some embedded views expose the API but never report an outcome.
    timer=setTimeout(failed,2500)
    try{
      const request=canvas.requestPointerLock()
      request?.then(()=>{if(id===generation)sync()},failed)
    }catch{failed()}
  }
  doc.addEventListener('pointerlockchange',sync)
  doc.addEventListener('pointerlockerror',fail)
  return {
    set,
    get mode(){return mode},
    get looking(){return mode==='look' && ownsLock()},
    get pointing(){return mode==='free' || mode==='drag'}
  }
}
