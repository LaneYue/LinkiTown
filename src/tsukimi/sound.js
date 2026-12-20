// Bass, electric piano voicing and sparse upper notes, one bar per row.
const score=[
  [38,57,61,64,66,  73,76,0,69],
  [37,56,59,64,68,  0,71,68,0],
  [35,54,57,62,66,  69,73,76,78],
  [33,55,59,62,64,  76,0,0,74],
  [31,54,57,59,62,  71,74,0,78],
  [30,52,57,61,64,  76,0,73,69],
  [40,55,59,62,66,  67,71,74,0],
  [33,55,59,61,64,  73,0,71,0]
]

export function makeSound(){
  let ctx,master,street,glass,rainBus,fridge,music,piano,noise
  let muted=false,quiet=false,indoors=false,nextDrop=0,nextCar=9,nextBar=0,bar=0,lastMix=-1
  let isolation=0,lastIsolation=0,wasRaining=false
  const random=Math.random
  function bus(output,volume=0){
    const g=ctx.createGain()
    g.gain.value=volume
    g.connect(output)
    return g
  }
  function filter(hz,output){
    const f=ctx.createBiquadFilter()
    f.frequency.value=hz
    f.Q.value=-3
    f.connect(output)
    return f
  }
  function hiss(output){
    const source=ctx.createBufferSource()
    source.buffer=noise
    source.loop=true
    source.connect(output)
    return source
  }
  function unlock(){
    const Audio=globalThis.AudioContext || globalThis.webkitAudioContext
    if(!Audio)return
    if(!ctx){
      try{
        ctx=new Audio()
        master=bus(ctx.destination)
        street=bus(master)
        glass=filter(6500,street)
        rainBus=bus(glass)
        fridge=bus(master)
        music=bus(master)
        piano=ctx.createPeriodicWave(new Float32Array(5),new Float32Array([0,1,.26,.09,.035]))
        noise=ctx.createBuffer(2,ctx.sampleRate*9,ctx.sampleRate)
        // A brief spray of brighter noise at each impact breaks up the steady hiss.
        const decay=Math.exp(-280/ctx.sampleRate)
        for(let channel=0;channel<2;channel++){
          const data=noise.getChannelData(channel)
          let spray=0
          for(let i=0;i<data.length;i++){
            if(random()<75/ctx.sampleRate)spray=.11+random()**2*.92
            data[i]=(random()*2-1)*(.62+spray)
            spray*=decay
          }
        }
        hiss(bus(rainBus,.10)).start()
        hiss(filter(510,bus(rainBus,.144))).start(0,4)
        hiss(filter(470,fridge)).start(0,2)
        for(const f of [99.7,100.4,200]){
          const motor=ctx.createOscillator()
          motor.frequency.value=f
          motor.connect(bus(fridge,f===200?.08:.15))
          motor.start()
        }
        master.gain.setTargetAtTime(muted||quiet?0:1,ctx.currentTime,.16)
      }catch{
        ctx?.close().catch(()=>{})
        ctx=null
        return
      }
    }
    if(ctx.state!=='running')ctx.resume().catch(()=>{})
  }
  // Isolation affects street sounds only. Quiet venues fade the master instead.
  function setRainIsolation(value){
    isolation=Number.isFinite(value)?Math.min(1,Math.max(0,value)):0
  }
  function setQuiet(value){
    if(quiet===value)return
    quiet=value
    if(ctx)master.gain.setTargetAtTime(muted||quiet?0:1,ctx.currentTime,quiet?.025:.12)
  }
  function toggle(){
    muted=!muted
    if(ctx)master.gain.setTargetAtTime(muted||quiet?0:1,ctx.currentTime,.03)
    return muted
  }
  function envelope(output,at,length,volume,attack){
    const g=bus(output)
    g.gain.setValueAtTime(0,at)
    g.gain.linearRampToValueAtTime(volume,at+attack)
    g.gain.exponentialRampToValueAtTime(.00001,at+length)
    return g
  }
  function tone(hz,at,length,volume,output=master,end=hz){
    const o=ctx.createOscillator()
    if(output===music)o.setPeriodicWave(piano)
    o.frequency.setValueAtTime(hz,at)
    o.frequency.exponentialRampToValueAtTime(end,at+length)
    o.connect(envelope(output,at,length,volume,output===music?.023:.005))
    o.start(at)
    o.stop(at+length)
  }
  function wash(hz,at,length,volume,attack,output=master,pan=0){
    const env=envelope(output,at,length,volume,attack)
    const stereo=pan && ctx.createStereoPanner?.()
    if(stereo){
      stereo.pan.setValueAtTime(-pan,at)
      stereo.pan.linearRampToValueAtTime(pan,at+length*.5)
      stereo.connect(env)
    }
    const s=hiss(filter(hz,stereo || env))
    s.start(at,random()*8)
    s.stop(at+length)
  }
  function play(cue,gain=1){
    if(!ctx || muted || quiet)return
    const t=ctx.currentTime
    switch(cue){
      case 'door':
        wash(1700,t,1.1,.17,.29)
        for(const [i,hz] of [659,988,831].entries()){
          tone(hz,t+i*.184,1.54,.076)
          tone(hz*2.01,t+i*.184,.56,.012)
        }
        break
      case 'pick': wash(5800,t,.18,.115,.022);wash(3900,t+.064,.22,.06,.012);break
      case 'basket': tone(270,t,.125,.065,master,132);wash(980,t,.23,.23,.011);break
      case 'scan': tone(1397,t,.145,.074);break
      case 'print':
        for(let i=0;i<12;i++)wash(3100,t+i*.037,.077,.13,.007)
        wash(5800,t+.47,.25,.108,.03)
        break
      case 'step':
        tone(121+random()*21,t,.155,.061,master,56)
        wash(indoors?1150:4300,t+.035,.235,.137,.024)
        break
      case 'coffee': wash(490,t,2.9,.24,.23);wash(4300,t+.5,2,.103,.53);break
      case 'oden':
        tone(1430,t,.14,.033);wash(980,t+.13,.88,.118,.24)
        for(const [i,hz] of [590,725,462,815].entries())tone(hz,t+.28+i*.151,.093,.022,master,hz*1.48)
        tone(837,t+1.05,.22,.032)
        break
      case 'heat': tone(110,t,1.9,.047);tone(880,t+1.55,.37,.057);break
      case 'thunder': wash(173,t,4.3,.79,.24,rainBus);wash(105,t+.51,5.2,1.02,.64,rainBus);break
      case 'crossing': {
        const vol=Math.max(0,Math.min(1,gain))*.045
        if(vol<=.0005)break
        tone(680,t,.26,vol,street)
        tone(740,t,.24,vol*.85,street)
        break
      }
    }
  }
  function update(t,inside,proximity,rain){
    if(!ctx || ctx.state!=='running')return
    const now=ctx.currentTime,raining=rain>0
    if(t-lastMix>.06 || inside!==indoors || isolation!==lastIsolation || raining!==wasRaining){
      indoors=inside
      wasRaining=raining
      if(!raining)nextDrop=0
      lastMix=t
      glass.frequency.setTargetAtTime(inside?1210:6500,now,.23)
      // Rain fades independently of passing cars and the crossing bell.
      rainBus.gain.setTargetAtTime(rain,now,.25)
      if(isolation===1){
        if(lastIsolation!==1)street.gain.setValueAtTime(0,now)
      }else{
        street.gain.setTargetAtTime((inside?.48:1)*(1-isolation),now,
          isolation || lastIsolation ? .035 : .25)
      }
      lastIsolation=isolation
      fridge.gain.setTargetAtTime(inside?.009+.048*proximity:0,now,.25)
      music.gain.setTargetAtTime(inside?1:0,now,.4)
    }
    if(muted || quiet)return
    if(raining && now>=nextDrop){
      const f=1010+random()*2260
      wash(f,now,.088,.067,.003,rainBus)
      tone(f*.57,now,.138,.006+random()*.013,rainBus,f*.8)
      nextDrop=now+(.04+random()**2*.38)/rain
    }
    if(now>=nextCar){
      wash(830,now,5.4,.38,1.95,glass,random()<.5?.84:-.84)
      nextCar=now+20+random()*36
    }
    if(inside && now+.15>=nextBar){
      const start=Math.max(now,nextBar)
      score[bar++%score.length].forEach((note,i)=>{
        if(!note)return
        const hz=440*2**((note-69)/12)
        const offset=i<5?i*.044:[.39,1.2,1.62,2.4][i-5]
        tone(hz,start+offset,i<5?4.1:2.3,i===0?.042:i<5?.021:.035,music,hz*.997)
      })
      nextBar=start+3.2
    }
  }
  let voice,version=0,started=0
  // Read the actual clip around the playback cursor, so pauses close the mouth.
  function speech(){
    if(!voice?.buffer)return null
    const rate=voice.buffer.sampleRate,raw=voice.buffer.getChannelData(0)
    const now=ctx.currentTime-started
    const a=Math.max(0,Math.floor((now-.018)*rate)),b=Math.min(raw.length,Math.floor((now+.04)*rate))
    let power=0
    for(let i=a;i<b;i+=6)power+=raw[i]*raw[i]
    return Math.min(1,Math.sqrt(6*power/Math.max(1,b-a))*6.5)
  }
  function stop(){
    version++
    voice?.stop()
    voice=null
  }
  async function speak(clip){
    stop()
    if(!ctx || muted || quiet || !clip)return 0
    const id=version
    const bytes=Uint8Array.from(atob(clip.split(',')[1]),c=>c.charCodeAt(0))
    const buffer=await ctx.decodeAudioData(bytes.buffer)
    if(id!==version)return 0
    voice=ctx.createBufferSource()
    voice.buffer=buffer
    voice.connect(bus(master,.7))
    started=ctx.currentTime
    voice.start(started)
    return buffer.duration
  }
  return {unlock,update,play,toggle,speak,stop,speech,setQuiet,setRainIsolation,get muted(){return muted}}
}
