// Original sound synthesis. The city's clock supplies an already-running
// program; Web Audio is unlocked by a direct shop interaction, never by arrival.
import {phaseAt} from './wash.js'

const stations=[-4.60,-3.81,-3.02,-2.23,-1.44,-.65]
const clamp=n=>Math.max(0,Math.min(1,n))
const PI2=2*Math.PI
function table(ac){
  // Deterministic noise, not a sampled washing machine or external asset.
  const samples=Math.max(8192,Math.floor(ac.sampleRate*2.73))
  const buf=ac.createBuffer(1,samples,ac.sampleRate),data=buf.getChannelData(0)
  let r=0x4c9c82a1
  for(let n=0;n<samples;n++){
    r^=r<<13;r^=r>>>17;r^=r<<5
    const edge=Math.min(1,n/128,(samples-1-n)/128)
    data[n]=(((r>>>0)/4294967295)*2-1)*edge
  }
  return buf
}
const weight=(x,z,id)=>{
  const d=Math.hypot(x+3.46,z-stations[id-1])
  return 1/(1+.31*d+.34*d*d)
}

export function buildMotor(){
  let ac=null,bus=null,voices=null,live=true,unavailable=false,lastBellAt=-Infinity
  const present=new Set(),oscillating=new Set(),last=new WeakMap(),phases=new Uint8Array(7)
  function remember(node){
    present.add(node);return node
  }
  function play(node,at){
    node.start(at);oscillating.add(node)
  }
  function stopAll(){
    for(const node of oscillating){try{node.stop()}catch{/* already finished */}}
    for(const node of present){try{node.disconnect()}catch{/* already disconnected */}}
    if(ac&&ac.state!=='closed'){try{void ac.close().catch(()=>{})}catch{/* closing already */}}
    oscillating.clear();present.clear();ac=null;bus=null;voices=null
  }
  function part(out,frequency,type,level){
    const v=remember(ac.createGain()),o=remember(ac.createOscillator())
    o.type=type;o.frequency.value=frequency;v.gain.value=level
    o.connect(v);v.connect(out);play(o)
    return o
  }
  function shape(input,type,frequency,Q){
    const f=remember(ac.createBiquadFilter());f.type=type;f.frequency.value=frequency;f.Q.value=Q
    input.connect(f);return f
  }
  function voice(source,which){
    const end=remember(ac.createGain());end.gain.value=0;end.connect(bus)
    let sound,node,osc,upper
    if(which==='wash'){
      osc=part(end,44,'sine',.48);upper=part(end,109,'triangle',.34)
      sound=shape(source,'bandpass',533,.89)
      node=shape(sound,'lowpass',1160,.37)
    }else if(which==='spin'){
      osc=part(end,99,'triangle',.49);upper=part(end,232,'sine',.23)
      sound=shape(source,'highpass',235,.30)
      node=shape(sound,'lowpass',775,.42)
    }else{
      osc=part(end,85,'sine',.092);upper=part(end,171,'sine',.074)
      sound=shape(source,'highpass',408,.39)
      node=shape(sound,'lowpass',1445,.48)
    }
    const water=remember(ac.createGain());water.gain.value=0
    node.connect(water);water.connect(end)
    return {end,osc,upper,water,filter:sound}
  }
  function enable(){
    if(!live||unavailable)return
    if(ac){if(ac.state==='suspended')void ac.resume().catch(()=>{});return}
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext
    if(!Audio){unavailable=true;return}
    try{
      ac=new Audio();bus=remember(ac.createGain());bus.gain.value=0;bus.connect(ac.destination)
      const noise=remember(ac.createBufferSource())
      noise.buffer=table(ac);noise.loop=true
      voices=[voice(noise,'wash'),voice(noise,'spin'),voice(noise,'dry')]
      play(noise)
      void ac.resume().catch(()=>{})
    }catch{
      stopAll();unavailable=true
      // Audio failures never stop the laundry program or disable interaction.
    }
  }
  function slide(param,value,step,time=0.18){
    const n=Math.round(value/step)*step
    if(last.get(param)===n)return
    last.set(param,n);param.setTargetAtTime(n,ac.currentTime,time)
  }
  function bell(w){
    if(!ac||ac.state!=='running'||ac.currentTime-lastBellAt<.48)return
    lastBellAt=ac.currentTime
    for(const [offset,hz,peak] of [[0,622.25,.021],[.139,830.61,.015]]){
      const o=remember(ac.createOscillator()),v=remember(ac.createGain()),t=ac.currentTime+offset
      o.type='sine';o.frequency.value=hz;v.gain.setValueAtTime(.00001,t)
      v.gain.exponentialRampToValueAtTime(peak*(.52+.48*w),t+.020)
      v.gain.exponentialRampToValueAtTime(.00001,t+.35)
      o.connect(v);v.connect(bus);play(o,t);o.stop(t+.37)
      o.onended=()=>{
        o.disconnect();v.disconnect();present.delete(o);present.delete(v);oscillating.delete(o)
      }
    }
  }
  // Three small buses instead of six copies of the same signal: nearby
  // machines receive more weight, and louder parallel programs are capped.
  const bins=Array.from({length:3},()=>({volume:0,fund:0,harmonic:0,texture:0,band:0}))
  function mix(bin,vol,hz,over,tex,band){
    bin.volume+=vol;bin.fund+=vol*hz;bin.harmonic+=vol*over;bin.texture+=vol*tex;bin.band+=vol*band
  }
  return {enable,update(state,frame,ready){
    if(!live)return
    const feet=frame.player,hear=!!(ac&&voices&&frame.inside&&!frame.muted&&feet)
    let completion=0
    for(const v of bins)v.volume=v.fund=v.harmonic=v.texture=v.band=0
    for(let id=1;id<=6;id++){
      const m=state.machines?.[id],prior=phases[id],rinsing=id<=2&&!!m?.rinse
      const running=!rinsing&&m?.phase==='running',done=!rinsing&&m?.phase==='done'
      // Empty water circulation does not transition into a finished load.
      phases[id]=rinsing?3:running?1:done?2:0
      if(!hear||(!rinsing&&!running&&!done))continue
      const w=weight(feet.x,feet.z,id)
      if(done){if(ready&&prior===1)completion=Math.max(w,completion);continue}
      if(rinsing){
        const t=Math.max(0,Number(m.rinse.elapsed)||0),r=(1+Math.sin(t*1.86+id*.61))*.5
        const splash=r*r*r
        // An empty cylinder has almost no fabric rumble. Use only the low
        // wet bus, with a soft, short spool-in and small repeating water swells.
        mix(bins[0],w*(.013+.009*Math.min(1,t*2))*(.79+.21*r),
          40+4*r,94+11*r,.29+.55*splash,504+197*splash)
        continue
      }
      const seconds=Number(m.elapsed)||0,p=clamp(seconds/(m.duration||1))
      const phase=phaseAt(id,p),shoe=id>=5
      if(phase==='wash'||phase==='rinse'){
        // The drum reverses slowly; short round crests give water a
        // different rhythm from the low motor instead of constant hiss.
        const rhythm=seconds*(shoe?.90:.57)+id*.76
        const pulse=.5+.5*Math.sin(rhythm),roll=.5+.5*Math.sin(rhythm*2.1-1.8)
        const splash=roll*roll*roll,rinse=phase==='rinse'
        mix(bins[0],w*(shoe?.026:.035)*(.78+.22*pulse),
          (shoe?48:44)+8*pulse,(shoe?119:104)+19*pulse,
          (rinse?.21:.14)+splash*(rinse?.78:.58),444+292*splash+(rinse?86:0))
      }else if(phase==='spin'){
        // Ramp is tied to actual program progress, including after remount.
        const rise=shoe?p:clamp((p-.42)*2.75)
        const hz=(shoe?62:76)+rise*(shoe?27:60),flutter=Math.sin(seconds*PI2*2.4)
        mix(bins[1],w*(shoe?.028:.043)*(.71+.29*rise)*(1+.045*flutter),hz,hz*2.18,.27+.22*rise,252)
      }else{
        // Dryer air is steady and soft, with only a low fan blade tone.
        const warm=1+.014*Math.sin(seconds*.62+id*.65),hz=shoe?96:86
        mix(bins[2],w*(shoe?.028:.034)*warm,hz,hz*2,.92,408)
      }
    }
    if(!ac||!voices)return
    slide(bus.gain,hear?.85:0,.01,hear?.12:.035)
    for(let i=0;i<voices.length;i++){
      const {volume,fund,harmonic,texture,band}=bins[i],v=voices[i]
      slide(v.end.gain,Math.min([.044,.050,.044][i],volume),.00015,hear?.24:.07)
      if(volume<=0)continue
      slide(v.osc.frequency,fund/volume,.5,.26)
      slide(v.upper.frequency,harmonic/volume,1,.25)
      slide(v.water.gain,texture/volume,.018,i===0?.07:.23)
      slide(v.filter.frequency,band/volume,4,.07)
    }
    if(completion>0)bell(completion)
  },dispose(){
    if(!live)return
    live=false;stopAll()
  }}
}
