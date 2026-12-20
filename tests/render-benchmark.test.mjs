import test from 'node:test'
import assert from 'node:assert/strict'
import {WebGLRenderTarget,HalfFloatType} from 'three'
import {attachmentBytes} from '../src/render/study/benchmark.js'

test('观察版分别估算镜面、深度、浮点、MSAA 与多级纹理的显存',()=>{
  const target=new WebGLRenderTarget(128,64)
  assert.equal(attachmentBytes(target),128*64*8)
  target.texture.type=HalfFloatType
  target.samples=4
  assert.equal(attachmentBytes(target),128*64*12*5)
  target.texture.generateMipmaps=true
  assert.equal(attachmentBytes(target),Math.ceil(128*64*(12*5+8/3)))
  target.dispose()
})
