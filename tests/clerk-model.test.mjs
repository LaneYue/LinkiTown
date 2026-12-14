import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {compileTown} from '../scripts/build.mjs'
import {readClerkModel} from '../scripts/clerk-model.mjs'

// Minimal container for build tests. The importer tests generate real geometry.
function container(image={bufferView:0}){
  const json=Buffer.from(JSON.stringify({
    asset:{version:'2.0'},buffers:[{byteLength:4}],images:[image],
    skins:[{joints:[0]}],nodes:[{name:'頭'}]
  }))
  const length=Math.ceil(json.length/4)*4
  const glb=Buffer.alloc(length+32,32)
  glb.write('glTF')
  glb.writeUInt32LE(2,4)
  glb.writeUInt32LE(glb.length,8)
  glb.writeUInt32LE(length,12)
  glb.write('JSON',16)
  json.copy(glb,20)
  glb.writeUInt32LE(4,20+length)
  glb.write('BIN\0',24+length)
  return glb
}

async function fixture(t){
  const folder=await mkdtemp(join(tmpdir(),'town-clerk-'))
  t.after(()=>rm(folder,{recursive:true,force:true}))
  return join(folder,'千咲 1.03.glb')
}

test('只在显式指定本地模型时嵌入 GLB，后续公开构建不复用它',async t=>{
  const localModel=await fixture(t),glb=container()
  await writeFile(localModel,glb)
  const local=await compileTown({localModel})
  const shared=await compileTown()
  assert.ok(local.html.includes('id="night-clerk">'+glb.toString('base64')+'</script>'))
  assert.ok(!shared.html.includes('id="night-clerk"'))
  assert.ok(!shared.html.includes(glb.toString('base64')))
})

test('本地模型缺失、截断或引用外部贴图时拒绝打包',async t=>{
  const path=await fixture(t)
  await assert.rejects(readClerkModel(path),/import:chisa/)
  await writeFile(path,container().subarray(0,-1))
  await assert.rejects(readClerkModel(path),/GLB/)
  await writeFile(path,container({uri:'external.png'}))
  await assert.rejects(readClerkModel(path),/外部文件/)
})
