// A deliberately quiet, original non-musical motor and roller noise. Lazy
// Web Audio creation occurs only on a real control interaction. Like the
// existing record shop it uses a private context, no fetched audio or timers.
const defaultContext=()=>{
  const Audio=globalThis.AudioContext||globalThis.webkitAudioContext
  return Audio?new Audio():null
}
export function createGarageMotorSound({makeContext=defaultContext}={}){
  let context=null,graph=null,disposed=false
  function unlock(){
    if(disposed)return
    try{
      if(!context)context=makeContext()
      if(!context)return
      if(!graph){
        const noise=context.createBufferSource(),filter=context.createBiquadFilter(),noiseGain=context.createGain()
        const hum=context.createOscillator(),humGain=context.createGain(),master=context.createGain()
        const frames=Math.max(1,Math.floor(context.sampleRate*.7))
        const data=context.createBuffer(1,frames,context.sampleRate)
        let seed=32789,previous=0
        const samples=data.getChannelData(0)
        for(let i=0;i<samples.length;i++){
          seed=(Math.imul(1664525,seed)+1013904223)>>>0
          const raw=seed/4294967296*2-1
          previous=.83*previous+.17*raw
          samples[i]=previous*.77+raw*.16
        }
        noise.buffer=data;noise.loop=true
        filter.type='bandpass';filter.frequency.value=155;filter.Q.value=.78
        noiseGain.gain.value=.6
        hum.type='triangle';hum.frequency.value=61;humGain.gain.value=.16
        master.gain.value=0
        noise.connect(filter);filter.connect(noiseGain);noiseGain.connect(master)
        hum.connect(humGain);humGain.connect(master);master.connect(context.destination)
        noise.start();hum.start()
        graph={noise,filter,noiseGain,hum,humGain,master}
      }
      if(context.state!=='running'&&context.state!=='closed')Promise.resolve(context.resume()).catch(()=>{})
    }catch{ /* Unsupported or locked audio must never break the door. */ }
  }
  let lastGain=-1,lastSpeed=-1
  function update(speed,audibility,muted){
    if(!graph||disposed)return
    const strength=Math.max(0,Math.min(1,Math.abs(speed)))
    const gain=muted?0:.048*strength*Math.max(0,Math.min(1,audibility))
    const t=context.currentTime
    if(gain!==lastGain){graph.master.gain.setTargetAtTime(gain,t,.034);lastGain=gain}
    if(strength!==lastSpeed){
      graph.hum.frequency.setTargetAtTime(48+29*strength,t,.075)
      graph.filter.frequency.setTargetAtTime(120+105*strength,t,.075);lastSpeed=strength
    }
  }
  function dispose(){
    if(disposed)return
    disposed=true
    if(graph){
      try{graph.noise.stop()}catch{}
      try{graph.hum.stop()}catch{}
      for(const node of Object.values(graph))try{node.disconnect()}catch{}
    }
    if(context)try{Promise.resolve(context.close()).catch(()=>{})}catch{}
    graph=null;context=null
  }
  return {unlock,update,dispose}
}
