import * as T from 'three'
import {kitchenForms} from './kitchen-forms.js'
export const clamp=t=>Math.min(1,Math.max(0,t))
export const smooth=t=>t*t*(3-2*t)
export const W={ivory:0xf3efe5,wood:0xa27c56,brass:0xbc9e70,iron:0x515856,ink:0x384441,glass:0xa8c4c2,sage:0x9ba99c}
export function wetKit(ctx){
  const f=kitchenForms(ctx)
  const bind=(m,name,fn,pad=[.035,.04,.035],allow=()=>true,range=2.25)=>{
    f.pick(m,name,fn,pad,allow,range);m.name='r8-'+name;return m
  }
  const group=(p,x=0,y=0,z=0,id='')=>{let g=f.group(p,x,y,z,id);g.userData.moving=true;return g}
  const band=(p,x,y,z,r,w,c,kind='metal')=>{
    const o=f.mesh(p,new T.TorusGeometry(r,w,6,36),c,x,y,z,kind)
    return o
  }
  const water=(p,g,x,y,z,opacity=.48)=>{
    const m=new T.MeshBasicMaterial({color:0x9bd2d4,transparent:true,opacity,depthWrite:false,side:T.DoubleSide})
    // Indoor water/glass receives an angle-dependent soft reflected highlight,
    // without the outdoor 'glass' finish's simulated rain streaks.
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 vWetN; varying vec3 vWetV;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vWetN=normalize(normalMatrix*normal);vWetV=-mvPosition.xyz;')
      shader.fragmentShader='varying vec3 vWetN; varying vec3 vWetV;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n float edge=pow(1.0-abs(dot(normalize(vWetN),normalize(vWetV))),4.0);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.76,.78),edge*.46);diffuseColor.a*=.78+.22*edge;')
    }
    m.customProgramCacheKey=()=>'motoazabu-r8-indoor-aqua-v1';m.forceSinglePass=true
    const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o
  }
  return {...f,group,bind,band,water}
}
// Every slider has fixed track/real constant-width leaves. Gates are
// floor-blind in the host, therefore arm only the occupied storey; install
// cell coverage before moving the panels, and withdraw on a pinch.
export function privacyDoors(ctx,f,root){
  const {group,box,pack,bind}=f,doors=[]
  const data=[
    ['guest',-.757,.089,-3.09,1,true,-1,-1,3],
    ['west-room',-3.025,3.30,-2.64,1.09,false,-1,1,1],
    ['bay-room',4.54,3.30,-1.03,1.10,true,-1,1,2],
    ['suite',18.06,.094,-3.15,1.14,true,-1,1,1],
    ['upper',-1.11,3.336,-2.64,1.08,false,-1,1,2],
    ['shower',19.675,.094,-2.37,1.09,false,-1,1,1]
  ]
  for(const [id,x,y,z,w,side,dir,insideSign,count] of data){
    const h=2.31,opening=w,leafW=(w+.032+(count-1)*.026)/count,pivot=group(root,x,y,z,'r8-'+id+'-track')
    pivot.rotation.y=side?-Math.PI/2:0
    const fixed=group(pivot)
    const railWidth=w+leafW+.045
    for(const yy of [.015,h+.018]){
      box(fixed,dir*leafW/2,yy,0,railWidth,.022,.095,W.iron,'metal')
      for(let j=0;j<count;j++)box(fixed,dir*leafW/2,yy+.015,(j-(count-1)/2)*.055,railWidth,.009,.011,W.brass,'metal')
    }
    for(const d of [-1,1]){
      box(fixed,d*(w/2+.008),h/2,0,.036,h,.103,W.wood,'wood')
      if(id!=='guest')box(fixed,d*(w/2-.016),h/2,0,.012,h-.04,.043,W.ink)
    }
    pack(fixed)
    // Preserve the engine's established dynamic-shadow semantic anchor.
    const panels=group(pivot,0,0,0,'panels'),leaves=[]
    let v=0,desired=0,locked=false,p=null,armed=new Set()
    const cells=[]
    for(let a=-w/2;a<w/2-1e-7;a+=.085){
      const b=Math.min(w/2,a+.085),u=(a+b)/2
      cells.push({a,b,set:ctx.gate(x+(side?0:u),z+(side?u:0),side?.084:b-a,side?b-a:.084)})
    }
    const closeTarget=()=>{
      const axis=side?p?.x-x:p?.z-z
      if(locked&&((axis??0)*insideSign<-.025)&&desired===1){ctx.say('隐私锁已启用，内侧始终可以解锁打开。');return}
      if(desired===1){locked=false;desired=0;ctx.say('推拉门打开。')}
      else {desired=1;ctx.say('推拉门缓慢合拢。')}
    }
    const lockTarget=()=>{
      const axis=side?p?.x-x:p?.z-z
      if((axis??0)*insideSign<-.025){ctx.say('隐私锁仅在室内操作。');return}
      if(v<.99){desired=1;ctx.say('先合上门，再转动锁扣。');return}
      locked=!locked;ctx.say(locked?'隐私锁已开启；室内把手可随时退出。':'隐私锁已解除。')
    }
    const pos=(i,t)=>{
      // Keep the leading stile and its recessed pull outside the pocket at full travel.
      const lead=i===(dir<0?count-1:0)
      const end=dir*(w/2+leafW/2-(lead?.168:.004))
      const start=-w/2+leafW/2+i*(leafW-.026)
      return end*(1-t)+start*t
    }

    for(let i=0;i<count;i++){
      const g=group(panels,0,0,(i-(count-1)/2)*.057,'r8-'+id+'-leaf-'+i)
      const rigid=group(g)
      box(rigid,0,h/2,0,leafW,h-.032,.045,W.wood,'wood',.008)
      for(let j=0;j<Math.ceil(leafW/.085);j++){
        const len=leafW/Math.ceil(leafW/.085)
        for(const sign of [-1,1])box(rigid,-leafW/2+(j+.5)*len,h/2,sign*.024,len-.008,h-.092,.007,j%3===0?0xa77e58:0xb48c66,'wood')
      }
      for(const u of [-1,1]){
        box(rigid,u*(leafW/2-.0155),h/2,0,.028,h-.03,.052,0x8d714c,'wood')
        if(id!=='guest')box(rigid,u*(leafW/2-.005),h/2,0,.012,h-.055,.058,W.ink)
      }
      pack(rigid)
      const handX=-dir*(leafW/2-.09)
      if(i===(dir<0?count-1:0))for(const d of [-1,1]){
        const hardware=group(g)
        const handle=box(hardware,handX,1.10,d*(id==='guest'?.11:.044),.048,.215,.012,W.brass,'metal',.012)
        bind(handle,id+'-pull-'+i+'-'+d,closeTarget,[.035,.055,.025],()=>true,2.4)
        for(const a of [-1,1])box(hardware,handX,1.1+a*.096,d*(id==='guest'?.065:.035),.053,.023,id==='guest'?.082:.02,W.brass,'metal')
      }
      if(i===(dir<0?count-1:0)){
        const k=box(g,handX,.854,(side?-insideSign:insideSign)*.038,.054,.076,.019,W.brass,'metal',.008)
        bind(k,id+'-lock',lockTarget,[.018,.026,.02])
      }
      leaves.push(g)
    }
    function align(t){
      for(let i=0;i<count;i++)leaves[i].position.x=pos(i,t)
    }
    align(v)
    let syncedT=-1,syncedFloor=null
    function sync(t,active){
      // The host collision rectangles remain registered until explicitly
      // switched. Keep the settled state; a refused gate is never cached.
      if(t===syncedT&&active===syncedFloor)return true
      const wanted=new Set()
      if(active)for(const cell of cells)for(let i=0;i<count;i++){
        const u=pos(i,t)
        if(cell.a<u+leafW/2&&cell.b>u-leafW/2){wanted.add(cell);break}
      }
      const added=[]
      for(const q of wanted)if(!armed.has(q)){
        if(!q.set(true)){for(const k of added)k.set(false);return false}
        added.push(q)
      }
      for(const q of armed)if(!wanted.has(q))q.set(false)
      armed=wanted;syncedT=t;syncedFloor=active
      return true
    }
    function step(player,dt){
      p=player

      const active=Boolean(p&&p.y>=y-.22&&p.y<y+2.32)
      if(!sync(v,active)){desired=0;locked=false}
      for(let rem=Math.min(dt,.35);rem>1e-7;){
        const d=Math.min(rem,.026);rem-=d
        if(Math.abs(v-desired)<1e-6){v=desired;break}
        const n=clamp(v+Math.sign(desired-v)*d*.79)
        if(!sync(n,active)){if(desired===1){ctx.say('门轨检测到人，已回开。');desired=0;locked=false}break}
        v=n;align(v)
      }
    }
    doors.push({id,step,report:()=>({closure:v,target:desired,locked,gates:armed.size,leaf:leaves.map(g=>({x:g.position.x,scale:g.scale.toArray()}))})})
  }
  return {update(p,dt){doors.forEach(d=>d.step(p,dt))},report:()=>Object.fromEntries(doors.map(d=>[d.id,d.report()]))}
}
// Procedural non-musical household foley. Short filtered noise bursts, one
// optional audio context; no external assets/loops or second animation loop.
export function wetSound(ctx){
  let ac=null,bus=null,buf=null,active=false,dead=false
  ctx.onDispose?.(()=>{dead=true;try{bus?.disconnect();ac?.close()?.catch(()=>{})}catch{}})
  return {enable(v){v=Boolean(v);if(v===active)return;active=v;if(bus)bus.gain.setTargetAtTime(v?.10:0,ac.currentTime,.035)},
    play(type){
      if(!active||dead)return
      try{
        const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Audio)return
        if(!ac){
          ac=new Audio();bus=ac.createGain();bus.gain.value=.10;bus.connect(ac.destination)
          buf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const a=buf.getChannelData(0)
          let k=16301,d=0;for(let i=0;i<a.length;i++){k=(Math.imul(k,1664525)+1013904223)>>>0;d=.6*d+(k/4294967296-.5)*.8;a[i]=d}
        }
        if(ac.state!=='running')ac.resume().catch(()=>{})
        const source=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain(),now=ac.currentTime
        const duration=type==='flush'?1.65:type==='water'?1.08:type==='end'?.36:.18
        source.buffer=buf;source.loop=true;filter.type='bandpass'
        filter.frequency.value=type==='flush'?450:type==='water'?1280:type==='end'?2500:850;filter.Q.value=type==='end'?8:.68
        gain.gain.setValueAtTime(.001,now);gain.gain.exponentialRampToValueAtTime(.42,now+.025);gain.gain.exponentialRampToValueAtTime(.001,now+duration)
        source.connect(filter);filter.connect(gain);gain.connect(bus);source.start();source.stop(now+duration+.025)
        source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect()}
      }catch{/* The browser may have no audio output. */}
    }
  }
}
