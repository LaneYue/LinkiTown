import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {createShop} from './index.js'
import {createTransport} from './transport.js'
import {createListeningSession} from './session.js'
import {FACADE} from './entrance-audio.js'
import meta from './shop.json' with {type:'json'}
import {tracks} from './record-music.js'

test('入口、室内音响和两侧玻璃共用前厅边界',()=>{
  assert.equal(meta.indoor[3],FACADE)
})

function fixture(t) {
  const state={}, root=new Group(), targets=new Map(), cleanups=[]
  const shop=createShop({
    root,state,cuboid(){},onDispose(fn){cleanups.push(fn)},
    interact(mesh,callback){
      assert.ok(mesh.isMesh && mesh.name && !targets.has(mesh.name))
      targets.set(mesh.name,{mesh,callback})
    }
  })
  t.after(()=>{shop.dispose();cleanups.forEach(fn=>fn())})
  const player=new Vector3(0,0,-1)
  const view={eye:new Vector3(0,1.55,-1),direction:new Vector3(0,0,-1)}
  function tick(extra={},frames=1){
    for(let i=0;i<frames;i++)shop.update({dt:.05,inside:true,player,view,...extra})
  }
  function click(name){
    const target=targets.get('katamen-'+name)
    assert.ok(target,name)
    for(let p=target.mesh;p;p=p.parent)assert.ok(p.visible,name)
    target.callback()
    tick({},22)
  }
  tick()
  return {click,tick,state,shop,root,player}
}

test('展墙取样后可从空位铭牌归还，六张桌面唱片均可装盘，两台唱机分别记住曲目',t=>{
  const {click,state,root}=fixture(t)
  click('wall-vinyl-sample')
  assert.equal(state.listening.heldSource,'archive:0')
  click('wall-vinyl-pickup-cue')
  assert.equal(state.listening.heldTrack,-1)
  assert.ok(root.getObjectByName('katamen-archive-record').visible)
  for(let i=0;i<tracks.length;i++){
    click('island-sleeve-'+i)
    assert.equal(state.listening.heldSource,'table:'+i)
    const disc=root.getObjectByName('katamen-island-carried-vinyl')
    assert.ok(disc.visible && disc.position.z < -1)
    click('island-deck-'+i%2)
    assert.equal(state.listening.deckTracks[i%2],i)
    assert.ok(!disc.visible)
    click('playlist-row-'+i)
    const print=root.getObjectByName('katamen-now-playing')
    assert.equal(print.material,root.getObjectByName('katamen-island-sleeve-'+i).material)
  }
  assert.deepEqual(state.listening.deckTracks,[4,5])
})

test('M、耳机、门缝雨声相互独立，离店清除试听，返回后不残留',t=>{
  const {click,tick,state,shop}=fixture(t)
  assert.equal(shop.rainIsolation,1)
  assert.equal(shop.quiet,false)
  tick({muted:true,player:new Vector3(0,0,1.45)},15)
  assert.ok(shop.rainIsolation<1 && state.playback.muted)
  click('island-sleeve-2')
  click('island-deck-1')
  click('island-headphones-1')
  assert.ok(!state.playback.muted && shop.quiet)
  click('playlist-row-5')
  assert.equal(state.playback.privateTrack,2)
  click('island-sleeve-0')
  tick({inside:false,player:null,view:null})
  assert.equal(shop.rainIsolation,0)
  assert.equal(shop.quiet,false)
  assert.equal(state.listening.heldTrack,-1)
  assert.deepEqual(state.listening.deckTracks,[-1,-1])
  tick()
  assert.equal(state.playback.privateTrack,-1)
  assert.equal(state.listening.headphoneDeck,-1)
})

test('仅有 v1 接口时，关严后使用 quiet，离开后恢复街声',t=>{
  const {shop,player}=fixture(t)
  shop.update({dt:.05,inside:true,player})
  assert.equal(shop.quiet,true)
  player.z=1.5
  shop.update({dt:.05,inside:true,player})
  assert.equal(shop.quiet,false)
  shop.update({dt:.05,inside:false,player:null})
  assert.equal(shop.quiet,false)
})

test('切换耳机时每次只请求播放一次，旧请求的拒绝不会中断新曲目',async t=>{
  const requests=[]
  const transport=createTransport(tracks,{
    makeContext:()=>null,
    makeMedia:lane=>({
      paused:true,currentTime:0,
      play(){
        this.paused=false
        if(lane==='house')return Promise.resolve()
        return new Promise((resolve,reject)=>requests.push({resolve,reject}))
      },
      pause(){this.paused=true}
    })
  })
  t.after(transport.dispose)
  const session=createListeningSession(transport,tracks)
  transport.update(true)
  for(let i=0;i<3;i++){
    session.pickup(i)
    session.mount(i%2)
    session.headphones(i%2)
  }
  assert.equal(requests.length,3)
  requests[2].resolve()
  requests[0].reject(Error('superseded'))
  requests[1].reject(Error('superseded'))
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(transport.state.privateTrack,2)
  assert.ok(transport.state.privatePlaying && !transport.state.privateBlocked)
})

test('后柜只设公放总控，柜面选曲与右墙同步且不改试听机',t=>{
  const {click,root,state}=fixture(t)
  assert.equal(root.getObjectByName('katamen-island-deck-2'),undefined)
  assert.equal(root.getObjectByName('katamen-island-headphones-2'),undefined)
  click('island-sleeve-3')
  click('island-deck-0')
  for(let i=0;i<tracks.length;i++){
    click('master-list')
    click('master-track-'+i)
    assert.equal(state.playback.track,i)
    assert.deepEqual(state.listening.deckTracks,[3,-1])
  }
  click('master-next')
  assert.equal(state.playback.track,0)
  click('playlist-row-3')
  click('master-prev')
  assert.equal(state.playback.track,2)
  click('master-repeat')
  assert.ok(state.playback.repeatOne)
})
