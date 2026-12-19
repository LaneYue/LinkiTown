import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolveObjectURL} from 'node:buffer'
import {tracks} from './record-music.js'
import {press} from './pressing.js'
import {createTransport} from './transport.js'

test('曲目只带乐谱，逐首生成一分钟双声道 PCM，支持提前取消',async()=>{
  const source=await readFile(new URL('./record-music.js',import.meta.url),'utf8')
  assert.ok(Buffer.byteLength(source)<32768)
  assert.doesNotMatch(source,/data:audio/)
  assert.equal(tracks.length,6)
  assert.equal(await press(tracks[0],()=>true),undefined)
  for(const track of tracks){
    assert.equal(track.src,undefined)
    const audio=await press(track)
    const buffer=await audio.arrayBuffer()
    const header=new DataView(buffer)
    assert.equal(header.getUint16(22,true),2)
    assert.equal(header.getUint32(24,true),24000)
    assert.equal(header.getUint32(40,true),60*24000*4)
    assert.equal(audio.size,44+60*24000*4)
    const samples=new Int16Array(buffer,44)
    let energy=0,stereo=0
    for(let i=0;i<samples.length;i+=64){
      energy+=samples[i]**2
      stereo+=Math.abs(samples[i]-samples[i+1])
    }
    assert.ok(energy>0 && stereo>0,track.title)
  }
})

test('进店和戴耳机才合成，快速切歌、暂停和离店不会让旧曲抢播或保留 URL',async t=>{
  const jobs=[],played=[]
  const player=createTransport(tracks,{
    random:()=>0,makeContext:()=>null,
    makeMedia:()=>({
      paused:true,currentTime:0,
      play(){played.push(this.src);this.paused=false},
      pause(){this.paused=true},
      removeAttribute(){this.src=''},load(){}
    }),
    press(track,cancelled){
      return new Promise(resolve=>jobs.push({track,cancelled,resolve}))
    }
  })
  t.after(player.dispose)
  const finish=async job=>{
    job.resolve(new Blob(['test']))
    await new Promise(resolve=>setImmediate(resolve))
  }
  player.update(false)
  assert.equal(jobs.length,0)
  player.update(true)
  player.loadPrivate(2)
  assert.equal(jobs.length,1)
  player.step(1)
  assert.ok(jobs[0].cancelled())
  await finish(jobs[1])
  await finish(jobs[0])
  assert.equal(played.length,1)
  const url=played[0]
  assert.ok(resolveObjectURL(url))
  player.toggle()
  player.toggle()
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(played[1],url)
  assert.equal(jobs.length,2)
  player.wear()
  assert.equal(jobs[2].track,tracks[2])
  await finish(jobs[2])
  assert.ok(resolveObjectURL(played[2]))
  player.step(1)
  assert.equal(resolveObjectURL(url),undefined)
  player.toggle()
  assert.ok(jobs[3].cancelled())
  await finish(jobs[3])
  player.toggle()
  player.update(false)
  assert.ok(jobs[4].cancelled())
  await finish(jobs[4])
  assert.equal(resolveObjectURL(played[2]),undefined)
  assert.equal(played.length,3)
})
