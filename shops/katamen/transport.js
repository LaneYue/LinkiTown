// The console and side playlist share one house programme. Loading a deck never changes
// this programme: it has its own media element, needle position and output gate.
const ROOM = {level:.43, cutoff:3550}, PHONES = {level:.83, cutoff:18500};
export function createTransport(records, {
  makeMedia = () => typeof Audio === 'function' ? new Audio() : null,
  makeContext = () => { const C=globalThis.AudioContext||globalThis.webkitAudioContext; return C ? new C() : null; },
  random = Math.random, say = () => {}, press
} = {}) {
  if (!records.length) throw new TypeError('A listening room needs a score');
  const state={inside:false, muted:false, headphones:false, available:false,
    track:-1,title:'',style:'',duration:0,position:0,playing:false,blocked:false,
    paused:false,repeatOne:false,
    privateTrack:-1,privateTitle:'',privateStyle:'',privateDuration:0,
    privatePosition:0,privatePlaying:false,privateBlocked:false};
  function lane(desk, voice) {
    const key = k => desk ? 'private'+k[0].toUpperCase()+k.slice(1) : k;
    return {desk,voice,key,media:null,graph:null,failed:false,active:false,revision:0,pending:false,url:null,loaded:-1,notified:false};
  }
  const room=lane(false,ROOM), deck=lane(true,PHONES), lanes=[room,deck];
  let ctx=null, disposed=false, lastEntry=-1;
  const valid = i => Number.isInteger(i) && i>=0 && i<records.length;
  const wanted = l => !disposed && state.inside && l.active && (!l.desk || state.headphones);
  const audible = l => !disposed && state.inside && !state.muted && (l.desk===state.headphones) && valid(state[l.key('track')]);
  function admit() {
    if (disposed) return false;
    if (!state.inside) {say('请先穿过隔音门，再试听唱片。'); return false;}
    return true;
  }
  function msgBlocked(l) {
    if (l.notified || !wanted(l) || l.desk!==state.headphones) return;
    l.notified=true;
    say(l.media?.error?'唱片未能解码，请换一张再试。':l.desk?'请再点一下试听机，开始播放耳机里的唱片。':'点柜面总控的播放键，或在右墙选歌开启公放。');
  }
  // Mute the outgoing lane *first*, including any DSP tail, before admitting
  // its counterpart. Never mix even for a crossfade: these can be different songs.
  function route(l) {
    const m=l.media; if (!m) return;
    const open=audible(l);
    m.muted=!open; m.volume=l.graph ? 1 : l.voice.level;
    if (!l.graph) return;
    const gain=l.graph.gain.gain, t=ctx.currentTime;
    gain.cancelScheduledValues(t);
    if (!open) gain.setValueAtTime(0,t);
    else {
      // Existing gain value is generally 0 immediately after a closed gate.
      gain.setValueAtTime(Math.min(gain.value,l.voice.level),t);
      gain.linearRampToValueAtTime(l.voice.level,t+.018);
    }
  }
  function routes() {
    const out=state.headphones ? room : deck, incoming=state.headphones ? deck : room;
    route(out); route(incoming);
  }
  function connect(l) {
    if (disposed||!l.media||!ctx||ctx.state!=='running'||l.graph||l.failed) return;
    let src, f, g;
    try {
      f=ctx.createBiquadFilter(); f.type='lowpass'; f.Q.value=.55; f.frequency.value=l.voice.cutoff;
      g=ctx.createGain(); g.gain.value=0; f.connect(g); g.connect(ctx.destination);
      src=ctx.createMediaElementSource(l.media); src.connect(f);
      l.graph={source:src,filter:f,gain:g}; route(l);
    } catch {
      l.failed=true;
      for (const n of [src,f,g]) n?.disconnect?.();
    }
  }
  function unlock() {
    if(disposed) return;
    try {
      if(!ctx) ctx=makeContext();
      if(!ctx) return;
      if(ctx.state==='running') lanes.forEach(connect);
      else if(ctx.state!=='closed') Promise.resolve(ctx.resume()).then(()=>lanes.forEach(connect),()=>{});
    } catch { /* HTML media remains usable without a Web Audio graph. */ }
  }
  function ensure(l) {
    if(l.media) return l.media;
    if(disposed) return null;
    let m; try{ m=makeMedia(l.desk?'private':'house'); }catch{}
    if(!m) return null;
    l.media=m; m.muted=true; m.volume=l.voice.level;
    m.loop=l.desk || state.repeatOne;
    if (!l.desk) m.onended=()=>{
      // Ignore stale events from a source replaced by manual selection or exit.
      if (!wanted(room) || !m.ended || state.paused || room.pending) return;
      select(state.repeatOne?state.track:adjacent(1),false,true);
    };
    m.preload='auto'; m.playsInline=true; m.setAttribute?.('playsinline','');
    m.onpause=()=>{if (m.paused) state[l.key('playing')]=false;};
    m.onwaiting=()=>{state[l.key('playing')]=false;};
    m.onplaying=()=>{if(wanted(l)&&!m.paused){state[l.key('playing')]=true;state[l.key('blocked')]=false;}};
    m.onerror=()=>{if(wanted(l)&&m.error){l.pending=false;state[l.key('playing')]=false;state[l.key('blocked')]=true;msgBlocked(l);}};
    state.available=true;
    return m;
  }
  function stop(l, rewind=false) {
    ++l.revision; l.pending=false; l.active=false; l.notified=false;
    state[l.key('blocked')]=false;state[l.key('playing')]=false;
    l.media?.pause();
    if(rewind){if(l.media)try{l.media.currentTime=0;}catch{} state[l.key('position')]=0;}
  }
  function assign(l,i) {
    for(const k of ['title','style','duration']) state[l.key(k)]=valid(i)?records[i][k]:(k==='duration'?0:'');
    state[l.key('track')]=i;state[l.key('position')]=0;state[l.key('blocked')]=false;
  }
  function release(l) {
    if(!l.url)return;
    l.media.removeAttribute('src');
    l.media.load();
    URL.revokeObjectURL(l.url);
    l.url=null;
    l.loaded=-1;
  }
  // A lane owns at most one recording. Keep it while paused, drop it on exit.
  async function play(l,m,i,reset,cancelled) {
    if(l.loaded!==i || m.error) {
      release(l);
      if(press) {
        const audio=await press(records[i],cancelled);
        if(cancelled())return;
        l.url=URL.createObjectURL(audio);
      }
      m.src=l.url??records[i].src;
      l.loaded=i;
    }else if(reset)m.currentTime=0;
    await m.play();
  }
  function start(l,reset=false) {
    const i=state[l.key('track')];
    if(!state.inside||disposed||!valid(i)||(l.desk&&!state.headphones)) return false;
    l.active=true;state[l.key('blocked')]=false;
    const rev=++l.revision; l.pending=true;
    const fail=()=>{
      if(rev!==l.revision||!wanted(l)) return;
      l.pending=false;state[l.key('playing')]=false;state[l.key('blocked')]=true;msgBlocked(l);
    };
    try{
      const m=ensure(l); if(!m){fail();return false;}
      unlock(); route(l);
      play(l,m,i,reset,()=>rev!==l.revision||!wanted(l)).then(()=>{
        if(rev!==l.revision||!wanted(l)) return;
        l.pending=false;state[l.key('playing')]=!m.paused;state[l.key('blocked')]=false;l.notified=false;
      },fail);
    }catch{fail();return false;}
    return true;
  }
  function select(i,manual=true,force=false) {
    if(!valid(i)||!admit()) return false;
    state.paused=false;
    const reset=i!==state.track||force;
    if(reset) {stop(room,true); assign(room,i);}
    if(!room.pending && (reset||state.blocked||!state.playing||room.media?.paused)) start(room,reset);
    if(manual)say('室内音响 · 《'+records[i].title+'》');
    return true;
  }
  const adjacent = delta => (state.track + records.length + delta) % records.length;
  function step(delta) {
    if (delta !== 1 && delta !== -1) return false;
    return select(adjacent(delta), true, true);
  }
  function toggle() {
    if (!admit()) return false;
    if (!room.active || state.blocked || (!room.pending && room.media?.paused)) {
      state.paused=false;
      const started=start(room);
      if (started) say('公放继续 · 《'+state.title+'》');
      return started;
    }
    stop(room);
    state.paused=true;
    say('公放已暂停 · 《'+state.title+'》');
    return false;
  }
  function toggleRepeat() {
    if (!admit()) return false;
    state.repeatOne=!state.repeatOne;
    if (room.media) room.media.loop=state.repeatOne;
    say(state.repeatOne?'公放 · 单曲循环':'公放 · 列表循环');
    return state.repeatOne;
  }
  // Explicit hand-to-platter placement. A table click alone is not a load.
  function loadPrivate(i,force=false) {
    if(!valid(i)||!admit()) return false;
    if(i!==state.privateTrack||force) {
      stop(deck,true);assign(deck,i);
      if(state.headphones) start(deck,true);
      else {
        // Mounting a record is silent. Synthesis begins only on wear.
        if(deck.loaded!==i)release(deck);
        if(ensure(deck) && !press){deck.media.src=records[i].src;deck.loaded=i;}
        route(deck);
      }
    }
    return true;
  }
  function wear(i) {
    if(!admit()) return false;
    if(i!==undefined && !loadPrivate(i)) return false;
    if(!valid(state.privateTrack)){say('先从桌上拿一张黑胶，放到试听机上。');return false;}
    state.headphones=true;routes();
    // A denied autoplay on entry may be unlocked by this first gesture.
    if(room.active && !room.pending && (state.blocked||room.media?.paused))start(room);
    if(!deck.pending && (!state.privatePlaying||deck.media?.paused||state.privateBlocked))start(deck);
    say('戴上耳机 · 《'+state.privateTitle+'》');return true;
  }
  function remove() {
    if(!admit()||!state.headphones)return false;
    state.headphones=false;routes();stop(deck);
    if(room.active && !room.pending && (state.blocked||room.media?.paused))start(room);
    say('摘下耳机 · '+(state.paused?'公放已暂停':'室内音响《'+state.title+'》'));return true;
  }
  function enter() {
    state.inside=true;state.headphones=false;
    const pool=records.map((_,i)=>i).filter(i=>i!==lastEntry&&i!==state.track);
    const fallback=records.map((_,i)=>i).filter(i=>i!==lastEntry);
    const choices=pool.length?pool:fallback.length?fallback:[0];
    lastEntry=choices[Math.min(choices.length-1, Math.max(0,Math.floor(random()*choices.length)))];
    select(lastEntry,false,true);
  }
  function leave() {
    state.inside=false;state.headphones=false;routes();
    for(const l of lanes){stop(l,true);release(l);}
    state.repeatOne=state.paused=false;
    if (room.media) room.media.loop=false;
    assign(deck,-1);
  }
  function update(inside,muted=false) {
    if(disposed)return state;
    const changed=!!muted!==state.muted; state.muted=!!muted;
    if(inside&&!state.inside)enter();else if(!inside&&state.inside)leave();
    if(changed)routes();
    if(state.inside) for(const l of lanes) {
      const m=l.media, i=state[l.key('track')];if(!m||!valid(i)||l.loaded!==i)continue;
      if(Number.isFinite(m.currentTime))state[l.key('position')]=Math.max(0,Math.min(state[l.key('duration')],m.currentTime));
      if(m.paused&&!l.pending)state[l.key('playing')]=false;
      if(wanted(l)&&state[l.key('playing')]&&l.graph&&ctx.state!=='running'){
        state[l.key('playing')]=false;state[l.key('blocked')]=true;msgBlocked(l);
      }
    }return state;
  }
  function dispose() {
    if(disposed)return; leave();disposed=true;
    for(const l of lanes){
      const m=l.media;if(m){m.muted=true;m.onended=m.onerror=m.onpause=m.onwaiting=m.onplaying=null;m.removeAttribute?.('src');m.load?.();}
      if(l.graph)for(const n of Object.values(l.graph))n.disconnect?.();
      l.media=l.graph=null;
    }
    if(ctx&&ctx.state!=='closed')try{Promise.resolve(ctx.close()).catch(()=>{});}catch{}
    ctx=null;
  }
  return {state,select,toggle,step,toggleRepeat,loadPrivate,wear,remove,update,dispose};
}
