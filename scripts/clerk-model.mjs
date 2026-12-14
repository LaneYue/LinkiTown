import {readFile} from 'node:fs/promises'

// Only the explicit local build reads this file. A self-contained GLB keeps the
// preview offline and avoids resolving model paths relative to the HTML page.
export async function readClerkModel(path){
  let bytes
  try{
    bytes=await readFile(path)
  }catch(error){
    if(error.code!=='ENOENT')throw error
    throw Error('找不到 '+path+'，请先运行 npm run import:chisa -- "模型包.zip" 或指定已转换的 GLB。')
  }
  function invalid(){
    throw Error('需要完整的千咲 1.03 GLB，请用 npm run import:chisa 重新转换原始 ZIP。')
  }
  if(bytes.length<28 || bytes.toString('latin1',0,4)!=='glTF' ||
     bytes.readUInt32LE(4)!==2 || bytes.readUInt32LE(8)!==bytes.length ||
     bytes.toString('latin1',16,20)!=='JSON')invalid()
  const end=20+bytes.readUInt32LE(12)
  if(end%4 || end+8>=bytes.length || bytes.toString('latin1',end+4,end+8)!=='BIN\0' ||
     bytes.readUInt32LE(end)!==bytes.length-end-8)invalid()
  let doc
  try{doc=JSON.parse(bytes.toString('utf8',20,end))}catch{invalid()}
  if(doc?.asset?.version!=='2.0' || !doc.skins?.[0]?.joints?.length ||
     !Array.isArray(doc.nodes) || !doc.nodes.some(node=>node?.name==='頭'))invalid()
  if(!Array.isArray(doc.buffers) || doc.buffers.length!==1 || doc.buffers[0]?.uri!=null ||
     Math.ceil(doc.buffers[0]?.byteLength/4)*4!==bytes.length-end-8 ||
     !Array.isArray(doc.images) || !doc.images.length ||
     doc.images.some(image=>image?.uri!=null || !Number.isInteger(image?.bufferView))){
    throw Error('店员 GLB 必须内嵌模型数据和所有贴图，不能引用外部文件。')
  }
  return bytes
}
