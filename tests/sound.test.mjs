import test from 'node:test'
import assert from 'node:assert/strict'
import {makeSound} from '../src/tsukimi/sound.js'

// Follow each source to the speakers, using target gains and the peak of a note's envelope.
function openSound(t){
  const started=[]
  const set=function(value){this.value=value}
  const param=()=>({value:0,setValueAtTime:set,setTargetAtTime:set,linearRampToValueAtTime:set,
    exponentialRampToValueAtTime(){}})
  const node=()=>({connect(output){this.output=output}})
  const source=()=>({...node(),start(){started.push(this)},stop(){}})
  const ctx={
    state:'running',currentTime:0,sampleRate:8000,destination:{},
    createGain:()=>({...node(),gain:param()}),
    createBiquadFilter:()=>({...node(),frequency:param(),Q:param()}),
    createBufferSource:source,
    createOscillator:()=>({...source(),frequency:param()}),
    createBuffer:()=>({getChannelData:()=>[]}),
    createPeriodicWave(){},close:async()=>{}
  }
  globalThis.AudioContext=class {constructor(){return ctx}}
  t.after(()=>{delete globalThis.AudioContext})
  const sound=makeSound()
  sound.unlock()
  const ambient=started.splice(0)
  function level(input){
    let gain=1
    for(let n=input;n!==ctx.destination;n=n.output)gain*=n.gain?.value??1
    return gain
  }
  function update(time,rain){
    ctx.currentTime=time
    sound.update(time,false,0,rain)
    return started.splice(0)
  }
  return {sound,started,ambient,level,update}
}

test('晴天道口铃仍响，街道隔音和玩家静音仍然有效',t=>{
  const {sound,started,ambient,level,update}=openSound(t)
  update(0,0)
  assert.ok(ambient.every(s=>level(s)===0))
  sound.play('crossing')
  const bell=started.splice(0)
  assert.ok(bell.some(s=>level(s)>0))
  sound.setRainIsolation(1)
  update(.1,0)
  assert.ok(bell.every(s=>level(s)===0))
  sound.setRainIsolation(0)
  update(.2,0)
  assert.ok(bell.some(s=>level(s)>0))
  sound.toggle()
  assert.ok(bell.every(s=>level(s)===0))
})

test('无雨时不调度雨滴，转雨后背景雨声和随机雨滴均可恢复',t=>{
  const {ambient,level,update}=openSound(t)
  const dry=update(0,0)
  const wet=update(.02,.64)
  assert.ok(wet.some(s=>level(s)>0))
  assert.ok(ambient.some(s=>level(s)>0))
  assert.equal(dry.length,0)
  assert.equal(update(.04,0).length,0)
  assert.ok(ambient.every(s=>level(s)===0))
  assert.ok(update(.06,.64).some(s=>level(s)>0))
  assert.ok(update(1,.64).some(s=>level(s)>0))
})
