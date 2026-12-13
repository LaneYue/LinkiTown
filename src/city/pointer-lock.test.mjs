import test from 'node:test'
import assert from 'node:assert/strict'
import {createPointerLock} from './pointer-lock.mjs'

function setup(request){
  const doc=new EventTarget()
  const canvas={ownerDocument:doc,style:{},requestPointerLock:request}
  const change=element=>{
    doc.pointerLockElement=element
    doc.dispatchEvent(new Event('pointerlockchange'))
  }
  doc.exitPointerLock=()=>change(null)
  doc.hasFocus=()=>true
  let exits=0,hints=0
  const mouse=createPointerLock(canvas,()=>{},()=>{exits++;mouse.set('off')},()=>hints++)
  mouse.set('look')
  return {mouse,canvas,doc,grant:()=>change(canvas),get exits(){return exits},get hints(){return hints}}
}

test('only a confirmed canvas lock enables mouse look, Alt releases and reacquires',()=>{
  const t=setup(()=>{})
  assert.equal(t.mouse.looking,false)
  assert.notEqual(t.canvas.style.cursor,'none')
  t.grant()
  assert.equal(t.mouse.looking,true)
  assert.equal(t.canvas.style.cursor,'none')
  t.mouse.set('free')
  assert.equal(t.doc.pointerLockElement,null)
  assert.equal(t.mouse.mode,'free')
  assert.equal(t.exits,0)
  t.mouse.set('look')
  t.grant()
  assert.equal(t.mouse.looking,true)
  t.doc.exitPointerLock()
  assert.equal(t.exits,1)
  assert.equal(t.mouse.mode,'off')
})

test('missing, throwing and denied APIs leave a visible pointer for dragging',async()=>{
  for(const request of [undefined,()=>{throw Error('denied')},()=>Promise.reject(Error('denied'))]){
    const t=setup(request)
    await Promise.resolve()
    assert.equal(t.mouse.mode,'drag')
    assert.equal(t.mouse.looking,false)
    assert.equal(t.mouse.pointing,true)
    assert.notEqual(t.canvas.style.cursor,'none')
    assert.equal(t.hints,1)
  }
})

test('legacy error events allow a fresh click to retry',()=>{
  const t=setup(()=>{})
  t.doc.dispatchEvent(new Event('pointerlockerror'))
  assert.equal(t.mouse.mode,'drag')
  t.mouse.set('look')
  t.grant()
  assert.equal(t.mouse.looking,true)
})

test('a silent request times out without hiding the cursor',async()=>{
  const t=setup(()=>{})
  await new Promise(resolve=>setTimeout(resolve,2550))
  assert.equal(t.mouse.mode,'drag')
  assert.notEqual(t.canvas.style.cursor,'none')
})

test('focus loss pauses without leaving the store or capturing the mouse on return',()=>{
  const t=setup(()=>{})
  t.grant()
  t.doc.hasFocus=()=>false
  t.doc.exitPointerLock()
  assert.equal(t.mouse.mode,'paused')
  assert.equal(t.exits,0)
  t.grant()
  assert.equal(t.doc.pointerLockElement,null)
  assert.equal(t.mouse.mode,'paused')
})

test('a late result cannot cancel a newer request or undo Alt',async()=>{
  const first=Promise.withResolvers()
  const t=setup(()=>first.promise)
  t.mouse.set('free')
  t.canvas.requestPointerLock=()=>{}
  t.mouse.set('look')
  first.reject(Error('old request'))
  await Promise.resolve()
  assert.equal(t.mouse.mode,'pending')
  t.mouse.set('free')
  t.grant()
  assert.equal(t.doc.pointerLockElement,null)
  assert.equal(t.mouse.mode,'free')
  assert.equal(t.exits,0)
})
