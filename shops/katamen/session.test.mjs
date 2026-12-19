import test from 'node:test';
import assert from 'node:assert/strict';
import {createListeningSession} from './session.js';

const records=Array.from({length:6},(_,i)=>({title:'Track '+i}));
function setup() {
  const state={inside:true,track:1,privateTrack:-1,headphones:false};
  const transport={state,
    select(i){state.track=i;return true},
    loadPrivate(i){state.privateTrack=i;return true},
    wear(i){state.privateTrack=i;state.headphones=true;return true},
    remove(){state.headphones=false;return true}
  };
  return {state,session:createListeningSession(transport,records)};
}

test('record pickup does not change the store or private source until the target player is loaded and worn',()=>{
  const {session,state}=setup();
  assert.equal(session.headphones(0),false);
  assert.equal(session.pickup(5),true);
  assert.equal(session.snapshot().heldTrack,5);
  assert.equal(state.track,1);
  assert.equal(state.privateTrack,-1);
  assert.equal(session.mount(1),true);
  assert.deepEqual(session.snapshot().deckTracks,[-1,5]);
  assert.equal(state.privateTrack,-1);
  assert.equal(session.headphones(1),true);
  assert.equal(state.privateTrack,5);
  assert.equal(state.track,1);
  session.selectHouse(3);
  assert.equal(state.privateTrack,5);
  assert.equal(state.track,3);
  assert.equal(session.headphones(1),false);
  assert.equal(state.headphones,false);
});

test('mounting on a different deck never alters the currently worn headphones',()=>{
  const {session,state}=setup();
  session.pickup(0);session.mount(0);session.headphones(0);
  session.pickup(4);session.mount(1);
  assert.equal(state.privateTrack,0);
  session.headphones(1);
  assert.equal(state.privateTrack,4);
  assert.deepEqual(session.snapshot().deckTracks,[0,4]);
  assert.equal(session.snapshot().headphoneDeck,1);
  session.pickup(2);session.mount(1);
  assert.equal(state.privateTrack,2);
});

test('wall headphones sample house independently; taking off then wearing resamples',()=>{
  const {session,state}=setup();
  assert.equal(session.headphones('wall'),true);
  session.selectHouse(4);
  assert.equal(session.snapshot().headphoneDeck,-1);
  assert.equal(session.snapshot().wallHeadphones,true);
  assert.equal(state.privateTrack,1);
  session.headphones('wall');
  session.headphones('wall');
  assert.equal(state.privateTrack,4);
  session.reset();
  assert.deepEqual(session.snapshot(),{heldTrack:-1,heldSource:null,deckTracks:[-1,-1],headphoneDeck:-1,wallHeadphones:false});
});

test('closed room, invalid deck, and missing discs cannot trigger audio',()=>{
  const {session,state}=setup();
  assert.equal(session.pickup(6),false);
  assert.equal(session.mount(2),false);
  assert.equal(session.headphones('2'),false);
  state.inside=false;
  assert.equal(session.pickup(0),false);
  assert.equal(session.headphones('wall'),false);
  assert.equal(state.privateTrack,-1);
});


test('wall, table and archive pickup retain their physical origin until returned or mounted',()=>{
  const {session,state}=setup();
  assert.equal(session.pickup(0,'rack:0'),true);
  assert.equal(session.snapshot().heldSource,'rack:0');
  assert.equal(session.pickup(0,'rack:0:1-2'),true);
  assert.equal(session.snapshot().heldSource,'rack:0:1-2');
  assert.equal(session.pickup(0,'rack:3:1-2'),false);
  assert.equal(session.pickup(0,'table:0'),true);
  assert.equal(session.snapshot().heldSource,'table:0');
  assert.equal(session.pickup(0,'table:0'),true);
  assert.equal(session.snapshot().heldSource,null);
  assert.equal(session.pickup(5,'archive:0'),false);
  assert.equal(session.pickup(0,'archive:0'),true);
  assert.equal(session.snapshot().heldSource,'archive:0');
  assert.equal(session.mount(1),true);
  assert.equal(session.snapshot().heldSource,null);
  assert.equal(session.snapshot().deckTracks[1],0);
  assert.equal(state.track,1);
  assert.equal(session.headphones(1),true);
  assert.equal(state.privateTrack,0);
});
