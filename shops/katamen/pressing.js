// Render one original score locally. No media downloads or audio work at mount.
// Voices are mono, dry mix and delay are stereo. Reuse a voice only while
// pressing its track, so walking out never keeps a six-record PCM cache.
const rate=24000, tau=2*Math.PI
const {sin,cos,exp,min,max,round}=Math

// Attack, decay, release and harmonics. Zero decay sustains to note-off.
const voices={
  felt:[.005,1.25,.085,[.73,.28,.18,.064,.04,.026,.01]],
  drone:[.35,0,.15,[.65,.26,.18]],
  pulse:[.004,1,.03,[.95,.23,.11,.14,.06,.05]],
  wave:[.012,1.3,.09,[.69,.21,.22,.09,.14,.05,.085]],
  pad:[.8,0,.65,[.48,.16,.065]],
  wind:[.063,0,.11,[.87,.22,.06]],
  koto:[.001,.56,.10,[.63,.60,.43,.15,-.09,-.26,-.29,-.17,-.04,.11,.19,.20,.12]],
  electricbass:[.002,.81,.05,[.94,.42,.27,.15]],
  riff:[.002,.55,.04,[.61,.29,.2,.15,.12,.10]],
  fuzz:[.002,.6,.04,[.9,.45,.3,.22,.18,.15]],
  twang:[.002,.66,.048,[.85,.41,.29,.21,.15,.1]],
  chip:[.001,0,.006,[.87,.11,.29,0,.174,0,.125,0,.096,0,.078]],
  tri:[.001,0,.01,[1,0,-.111,0,.04,0,-.02,0,.012]],
  organ:[.002,0,.045,[.68,.45,.24,.18]],
  guitar:[.002,.46,.05,[.65,.38,.29,.2,.13,.08,.05]],
  reed:[.032,0,.064,[.69,.13,.31,0,.14,0,.1]]
}

function tone(name,note,seconds){
  const [attack,decay,release,partials]=voices[name]
  const hz=440*2**((note-69)/12)
  const data=new Float32Array(round((seconds+min(1.8,release*5))*rate))
  const keys=name==='felt'||name==='koto'||name==='guitar'
  const vibrato=name==='wind'||name==='reed'||name==='wave'||name==='twang'
  const wide=name==='wave'||name==='pad'||name==='felt'
  // Rotate the oscillator instead of evaluating a sine per partial per sample.
  for(let h=1;h<=partials.length && h*hz<rate*.46;h++){
    if(!partials[h-1])continue
    const stretch=keys ? 1+.000085*h*h : 1
    const step=tau*hz*h*stretch/rate
    const c=cos(step),s=sin(step)
    const fade=decay?exp(-(keys?1+.24*(h-1):1)/(decay*rate)):1
    let x=partials[h-1],y=0
    for(let i=0;i<data.length;i++){
      data[i]+=y
      const next=(x*c-y*s)*fade
      y=(x*s+y*c)*fade
      x=next
    }
  }
  let rise=1,tail=1
  const a=exp(-1/(attack*rate)),r=exp(-1/(release*rate))
  for(let i=0;i<data.length;i++){
    const t=i/rate,p=tau*hz*t
    let v=data[i]
    if(wide)v=.76*v+.24*sin(p*1.002)*exp(-t/(decay||10))
    if(vibrato)v+=.19*(sin(p+.46*sin(31*t))-sin(p))
    if(name==='wind')v*=.88+.12*sin(t*31)
    if(name==='twang')v*=.65+.35*cos(t*38)
    if(name==='riff')v+=.63*sin(p*1.498)*exp(-t*2)
    if(name==='riff'||name==='fuzz')v=.69*Math.tanh(v*3.1)
    if(t>seconds)tail*=r
    data[i]=v*(1-rise)*tail*min(1,(data.length-i)/180)
    rise*=a
  }
  return data
}

const drums={
  // Base frequency, pitch drop in cycles, noise, decay, tone level.
  kick:[52,2.45,.09,.14,1],taiko:[62,1.47,.15,.23,1],tom:[106,1.47,.15,.23,1],
  stick:[185,.43,.78,.092,.53],rim:[510,.14,.33,.042,.77],
  clap:[0,0,.82,.068,0],noise:[0,0,.9,.046,0],shaker:[0,0,.69,.046,0],
  closed:[0,0,.62,.035,0],open:[0,0,.64,.17,0],ride:[760,.1,.55,.23,.22],
  crash:[0,0,.72,.38,0]
}
function drum(name){
  const [hz,drop,noise,decay,level]=drums[name]
  const data=new Float32Array(round(decay*5*rate))
  let seed=17,prev=0
  for(let i=0;i<data.length;i++){
    const t=i/rate
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const white=seed/2147483648-1
    const p=tau*(hz*t+drop*(1-exp(-t*44)))
    const strike=name==='clap' && t<.034 ? 1.4 : 1
    const hiss=(white-prev)*noise*strike*(drop>1?exp(-t*45):1)
    prev=white
    data[i]=(level*(sin(p)+.19*sin(1.49*p))+hiss)*min(1,t*950)*exp(-t/decay)
  }
  return data
}

function waveFile(samples){
  const header=new DataView(new ArrayBuffer(44))
  for(const [at,id] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']]){
    for(let j=0;j<id.length;j++)header.setUint8(at+j,id.charCodeAt(j))
  }
  header.setUint32(4,36+samples.byteLength,true)
  header.setUint32(16,16,true)
  header.setUint16(20,1,true)
  header.setUint16(22,2,true)
  header.setUint32(24,rate,true)
  header.setUint32(28,rate*4,true)
  header.setUint16(32,4,true)
  header.setUint16(34,16,true)
  header.setUint32(40,samples.byteLength,true)
  return new Blob([header,samples],{type:'audio/wav'})
}

// Give input and rendering a turn between small batches. A new selection,
// pause or exit invalidates the old request before it can publish a URL.
const yieldTask=()=>globalThis.scheduler?.yield?.()??new Promise(done=>setTimeout(done,0))
export async function press(track,cancelled=()=>false){
  await yieldTask()
  if(cancelled())return
  const beat=60/track.bpm,frames=rate*track.duration
  const mix=new Float32Array(frames*2),send=new Float32Array(frames*2)
  const parts=[],cache=new Map()
  track.score((...phrase)=>parts.push(phrase))
  let deadline=performance.now()+5
  for(const [starts,name,volume,pan,room,notes] of parts){
    const angle=(1+pan)*tau/8,left=volume*cos(angle),right=volume*sin(angle)
    for(const event of notes){
      const [offset,pitch,length]=Array.isArray(event)?event:[event,0,0]
      const key=name+'/'+pitch+'/'+length
      if(!cache.has(key))cache.set(key,pitch?tone(name,pitch,length*beat):drum(name))
      const sample=cache.get(key)
      for(const start of starts){
        const at=round((start+offset)*beat*rate)
        const end=min(sample.length,frames-at)
        for(let j=max(0,-at);j<end;j++){
          const i=2*(at+j),l=sample[j]*left,r=sample[j]*right
          mix[i]+=l
          mix[i+1]+=r
          send[i]+=l*room
          send[i+1]+=r*room
        }
      }
      if(performance.now()>deadline){
        await yieldTask()
        if(cancelled())return
        deadline=performance.now()+5
      }
    }
  }
  cache.clear()
  // Cross-channel reflections plus a tempo-synced feedback delay.
  const [beats,feedback]=track.echo
  const delay=2*round((beats?beats*beat:.129)*rate)
  const gain=feedback||.26
  let power=0
  const pcm=new Int16Array(mix.length)
  for(let pass=0;pass<2;pass++){
    const level=pass ? .193/Math.sqrt(power/mix.length) : 1
    for(let start=0;start<mix.length;start+=32768){
      const end=min(mix.length,start+32768)
      if(!pass){
        for(let i=start;i<end;i++){
          if(i>=delay)send[i]+=gain*send[(i-delay)^1]
          if(i>=delay)mix[i]+=gain*send[(i-delay)^1]
          if(i>=2544)mix[i]+=.21*send[(i-2544)^1]
          power+=mix[i]*mix[i]
        }
      }else{
        for(let i=start;i<end;i++){
          const v=mix[i]*level
          const fade=min(1,i/(rate*.02),(mix.length-i)/(rate*1.4))
          pcm[i]=round(29818*fade*v/Math.sqrt(1+v*v))
        }
      }
      if(performance.now()>deadline){
        await yieldTask()
        if(cancelled())return
        deadline=performance.now()+5
      }
    }
  }
  return waveFile(pcm)
}
