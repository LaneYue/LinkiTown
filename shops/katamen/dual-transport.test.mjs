import test from 'node:test';
import assert from 'node:assert/strict';
import {createTransport} from './transport.js';

const records=Array.from({length:6},(_,i)=>({title:'cut '+i,style:'style '+i,duration:60,src:'local-'+i}));
const flush=()=>new Promise(r=>setImmediate(r));
function rig(rejectFirst=false) {
  const heads={}, text=[];
  function makeMedia(label) {
    let src='', once=rejectFirst&&label==='house';
    const m={currentTime:0,paused:true,muted:false,volume:1,
      get src(){return src;},set src(v){src=v;this.currentTime=0;this.paused=true;},
      play(){if(once){once=false;return Promise.reject(Error('NotAllowed'));}this.paused=false;return Promise.resolve();},
      pause(){this.paused=true;this.onpause?.();},
      removeAttribute(k){if(k==='src')src='';},load(){},
    };heads[label]=m; return m;
  }
  const t=createTransport(records,{makeMedia,makeContext:()=>null,random:()=>0,say:s=>text.push(s)});
  const tick=dt=>{for(const m of Object.values(heads))if(!m.paused)m.currentTime+=dt;return t.update(true);};
  return {heads,t,tick,text};
}
test('separate programme clocks, silent mounted record, exclusive outputs through a mid-audition wall change',async()=>{
  const {heads:h,t,tick}=rig();
  t.update(true);await flush(); tick(11);
  assert.equal(h.house.muted,false);assert.equal(t.state.track,0);
  assert.equal(t.wear(),false);assert.equal(h.house.muted,false);
  assert.equal(t.loadPrivate(4),true);
  assert.notEqual(h.house,h.private);assert.equal(h.private.paused,true);assert.equal(h.private.muted,true);
  assert.equal(h.house.currentTime,11);assert.equal(h.house.src,records[0].src);
  assert.equal(t.wear(),true);await flush();tick(3);
  assert.deepEqual([h.house.muted,h.private.muted,h.house.paused,h.private.paused],[true,false,false,false]);
  assert.deepEqual([t.state.track,t.state.privateTrack,t.state.position,t.state.privatePosition],[0,4,14,3]);
  t.select(5);await flush(); tick(2);
  assert.deepEqual([t.state.track,t.state.privateTrack,t.state.position,t.state.privatePosition],[5,4,2,5]);
  assert.equal(h.private.src,records[4].src);assert.equal(h.house.src,records[5].src);assert.equal(h.house.muted,true);
  assert.equal(t.remove(),true);tick(4);
  assert.deepEqual([h.house.muted,h.private.muted,h.house.paused,h.private.paused],[false,true,false,true]);
  assert.deepEqual([t.state.position,t.state.privatePosition],[6,5]);
  t.dispose();
});
test('master mute, zero-state exit and gesture-gated recovery',async()=>{
  const {heads:h,t,tick}=rig(true);
  t.update(true);await flush();assert.equal(t.state.blocked,true);
  t.loadPrivate(1);t.wear();await flush();assert.equal(t.state.blocked,false);
  tick(2); t.update(true,true);assert.equal(h.private.muted,true);assert.equal(h.house.muted,true);
  t.update(true,false);assert.equal(h.private.muted,false);assert.equal(h.house.muted,true);
  t.update(false);await flush(); assert.equal(t.state.privateTrack,-1);
  assert.deepEqual([h.house.currentTime,h.private.currentTime],[0,0]);
  assert.ok(Object.values(h).every(m=>m.muted&&m.paused));assert.equal(t.wear(0),false);
  t.update(true);await flush();assert.notEqual(t.state.track,0);
  t.dispose();t.dispose();assert.ok(Object.values(h).every(m=>m.muted&&m.paused&&!m.src));
});
test('loading when worn affects only the private head; explicit remount restarts the same disc',async()=>{
  const {t,heads:h,tick}=rig();t.update(true);await flush();t.loadPrivate(1);t.wear();await flush();
  tick(4);const oldHouse=h.house.src;t.loadPrivate(2,true);await flush();
  assert.equal(h.private.currentTime,0);assert.equal(h.private.src,records[2].src);
  assert.equal(h.house.currentTime,4);assert.equal(h.house.src,oldHouse);
  tick(7);t.loadPrivate(2,true);await flush();assert.equal(h.private.currentTime,0);assert.equal(h.house.currentTime,11);
  t.dispose();
});
test('late play completions after exit cannot report playback or reopen either gate',async()=>{
  const heads=[]; const pending=[]; const makeMedia=()=>{
    const m={paused:true,currentTime:0,play(){this.paused=false;return new Promise((r,j)=>pending.push([r,j]));},pause(){this.paused=true;}};
    heads.push(m);return m;
  };
  const t=createTransport(records,{makeMedia,makeContext:()=>null});
  t.update(true);t.loadPrivate(4);t.wear();t.update(false);
  pending.forEach(([r,j],i)=>i%2?r():j(Error('late')));await flush();
  assert.equal(t.state.playing,false);assert.equal(t.state.privatePlaying,false);
  assert.equal(t.state.blocked,false);assert.equal(t.state.privateBlocked,false);
  assert.ok(heads.every(m=>m.paused&&m.muted));t.dispose();
});

test('暂停公放后戴摘耳机不恢复公放，继续时保留原进度',async()=>{
  const {t,heads:h,tick}=rig();
  t.update(true);await flush();tick(8);
  t.toggle();tick(2);
  assert.ok(t.state.paused && !t.state.playing && h.house.paused);
  assert.equal(t.state.position,8);
  t.wear(4);await flush();tick(3);
  assert.ok(t.state.privatePlaying && !h.private.muted && h.house.paused);
  assert.equal(t.state.privatePosition,3);
  t.remove();tick(2);
  assert.ok(h.house.paused && t.state.paused);
  assert.equal(t.state.position,8);
  t.toggle();await flush();tick(1);
  assert.ok(!t.state.paused && t.state.playing && !h.house.muted);
  assert.equal(t.state.position,9);
  t.dispose();
});

test('公放首尾切换、单曲循环、自然换曲与离店后迟到的 ended 事件',async()=>{
  const {t,heads:h,tick}=rig();
  t.update(true);await flush();
  t.step(-1);await flush();tick(3);
  assert.equal(t.state.track,5);
  t.step(1);await flush();
  assert.equal(t.state.track,0);
  t.toggleRepeat();
  assert.ok(h.house.loop);
  t.step(-1);await flush();
  assert.ok(h.house.loop);
  t.toggleRepeat();
  assert.equal(h.house.loop,false);
  h.house.ended=true;h.house.paused=true;h.house.onended();await flush();
  assert.equal(t.state.track,0);
  assert.ok(t.state.playing);
  t.toggleRepeat();t.update(false);
  h.house.onended();await flush();
  assert.ok(!t.state.repeatOne && !h.house.loop && h.house.paused);
  assert.equal(t.state.track,0);
  t.dispose();
});
