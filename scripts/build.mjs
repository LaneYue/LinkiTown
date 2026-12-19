import {build} from 'esbuild'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {dirname,resolve,join,relative,sep,isAbsolute} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {discoverShops,readOffers,readBusiness} from './catalog.mjs'
import {discoverPacks} from './packs.mjs'
import {readClerkModel} from './clerk-model.mjs'
import {address} from '../src/city/layout.js'

export const root=fileURLToPath(new URL('../',import.meta.url))
const shops=join(root,'shops')
const packs=join(root,'packs')
const loaders={'.png':'dataurl','.jpg':'dataurl','.jpeg':'dataurl','.webp':'dataurl','.glb':'dataurl'}

// An import boundary for maintainability, not a sandbox. Review submitted JS.
export function importAllowed(folder,from,specifier){
  if(specifier==='three' || /^three\/addons\/[\w/-]+\.js$/.test(specifier))return true
  if(!specifier.startsWith('./')&&!specifier.startsWith('../'))return false
  const path=relative(folder,resolve(from,specifier))
  return !!path && !isAbsolute(path) && path!=='..' && !path.startsWith('..'+sep)
}
const boundary={
  name:'shop-boundary',
  setup(b){
    b.onResolve({filter:/.*/},args=>{
      const parent=[shops,packs].find(folder=>args.importer.startsWith(folder+sep))
      if(!parent)return
      const id=relative(parent,args.importer).split(sep)[0]
      if(!importAllowed(join(parent,id),args.resolveDir,args.path))
        return {errors:[{text:id+' 只能引用本目录文件、three 和 three/addons 模块。'}]}
    })
  }
}

const base={absWorkingDir:root,bundle:true,write:false,logLevel:'silent',loader:loaders,plugins:[boundary],define:{__RENDER_STUDY__:'false'}}

// Tests use the same asset loaders as the browser. Keep one Three.js instance
// so custom meshes and engine raycasters come from the same module.
async function compileEntry(path,requiredExport){
  const three={name:'shared-three',setup(b){
    b.onResolve({filter:/^three(?:$|\/addons\/)/},args=>({path:import.meta.resolve(args.path),external:true}))
  }}
  const result=await build({...base,entryPoints:[path],format:'esm',plugins:[boundary,three],metafile:true})
  if(!Object.values(result.metafile.outputs)[0].exports.includes(requiredExport))throw Error(path+' 缺少命名导出 '+requiredExport)
  return result.outputFiles[0].text
}

export const compileShop=meta=>compileEntry('shops/'+meta.id+'/index.js','createShop')
export const compilePack=meta=>compileEntry('packs/'+meta.id+'/index.js','setup')

export async function compileTown({shop=null,localModel=null,split=false,study=false}={}){
  if(study&&(split||localModel))throw Error('渲染观察使用独立的单文件构建')
  const [entries,extensions]=await Promise.all([discoverShops(shops),discoverPacks(packs)])
  if(shop!==null && shop!=='tsukimi' && !entries.some(e=>e.id===shop))throw Error('找不到店铺 '+shop)
  // Check each export without executing a shop on the build machine.
  await Promise.all([...entries.map(compileShop),...extensions.map(compilePack)])
  const stores=await Promise.all(entries.map(async meta=>{
    const folder=join(shops,meta.id)
    const [offers,business]=await Promise.all([readOffers(folder),readBusiness(folder)])
    return {meta,offers,business}
  }))
  const shell=await readFile(join(root,'src/shell.html'),'utf8')
  const panelStyles=await readFile(join(root,'src/ui/panels.css'),'utf8')
  const license=await readFile(join(root,'node_modules/three/LICENSE'),'utf8')
  const rapier=await readFile(join(root,'node_modules/@dimforge/rapier3d-compat/LICENSE'),'utf8')
  let asset=''
  if(localModel){
    const glb=await readClerkModel(localModel)
    asset='<!-- 鸣潮 / 1010浣 · 千咲 1.03 · 仅供本地非商业使用，禁止再配布 --><script type="application/octet-stream" id="night-clerk">'+glb.toString('base64')+'</script>'
  }

  if(split){
    const shopImports=stores.map((store,i)=>`import {createShop as shop_${i}} from "./shops/${store.meta.id}/index.js"`).join('\n')
    const packImports=extensions.map((meta,i)=>`import {setup as pack_${i}} from "./packs/${meta.id}/index.js"`).join('\n')
    const registry=stores.map((store,i)=>'{...'+JSON.stringify(store)+',factory:()=>shop_'+i+'}').join(',\n')
    const modules=extensions.map((meta,i)=>'{...'+JSON.stringify(meta)+',optional:true,setup:ctx=>pack_'+i+'(ctx)}').join(',\n')
    const virtual={
      name:'town-registry-esm',
      setup(b){
        b.onResolve({filter:/^town:shops$/},()=>({path:'shops',namespace:'registry'}))
        b.onLoad({filter:/.*/,namespace:'registry'},()=>({
          resolveDir:root,
          contents:shopImports+'\n'+packImports+'\n'+
            'export const catalog=['+registry+'];\nexport const packs=['+modules+'];\n'+
            'export const startAt=new URLSearchParams(location.search).get("shop")||'+JSON.stringify(shop)+';\n'+
            'export const devShop='+JSON.stringify(shop)+';\n'
        }))
      }
    }
    const {outputFiles}=await build({
      ...base,
      entryPoints:['src/start.js'],
      plugins:[boundary,virtual],
      minify:true,
      format:'esm',
      splitting:true,
      outdir:join(root,'assets'),
      entryNames:'app',
      chunkNames:'chunks/[name]-[hash]'
    })
    const files=outputFiles.map(file=>({
      path:relative(root,file.path).split(sep).join('/'),
      contents:file.text
    }))
    files.push({path:'assets/panels.css',contents:panelStyles})
    const html=shell.replace('<!--PANEL_STYLES-->',()=>'<link rel="stylesheet" href="./assets/panels.css">')
      .replace('<!--THREE_LICENSE-->',()=>'<!-- Three.js\n'+license+'\nRapier 3D\n'+rapier+' -->')
      .replace('<!--LOCAL_ASSET-->',()=>asset)
      .replace('<script>/*TOWN_SCRIPT*/</script>',()=>'<script type="module" src="./assets/app.js"></script>')
    if(!localModel && html.includes('id="night-clerk"'))throw Error('共享版不得嵌入私有模型')
    return {html,files,entries,extensions}
  }

  const registry=stores.map(store=>
    '{...'+JSON.stringify(store)+',factory:()=>require("./shops/'+store.meta.id+'/index.js").createShop}'
  ).join(',\n')
  const modules=extensions.map(meta=>
    '{...'+JSON.stringify(meta)+',optional:true,setup:ctx=>require("./packs/'+meta.id+'/index.js").setup(ctx)}'
  ).join(',\n')
  const virtual={
    name:'town-registry',
    setup(b){
      b.onResolve({filter:/^town:shops$/},()=>({path:'shops',namespace:'registry'}))
      b.onLoad({filter:/.*/,namespace:'registry'},()=>({
        resolveDir:root,
        contents:'export const catalog=['+registry+'];export const packs=['+modules+'];'+
          'export const startAt=new URLSearchParams(location.search).get("shop")||'+JSON.stringify(shop)+';'+
          'export const devShop='+JSON.stringify(shop)
      }))
    }
  }
  const {outputFiles:[js]}=await build({...base,entryPoints:['src/start.js'],plugins:[boundary,virtual],
    loader:study?{...loaders,'.css':'text'}:loaders,
    define:{__RENDER_STUDY__:String(study)},minify:true,format:'iife'})
  const html=shell.replace('<!--PANEL_STYLES-->',()=>'<style>'+panelStyles+'</style>')
    .replace('<!--THREE_LICENSE-->',()=>'<!-- Three.js\n'+license+'\nRapier 3D\n'+rapier+' -->')
    .replace('<!--LOCAL_ASSET-->',()=>asset)
    .replace('/*TOWN_SCRIPT*/',()=>js.text.replace(/<\/script/gi,'<\\/script'))
  if(!localModel && html.includes('id="night-clerk"'))throw Error('共享版不得嵌入私有模型')
  return {html,entries,extensions}
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const args=process.argv.slice(2)
  const local=args.includes('--local')
  const split=args.includes('--split')
  const study=args.includes('--study')
  const modelArg=args.find(a=>!a.startsWith('--'))
  const localModel=local?resolve(root,modelArg??'local/chisa.glb'):null
  const {html,files,entries}=await compileTown({localModel,split,study})
  const out=join(root,study?'output/render-study':local?'local':'dist')
  await mkdir(out,{recursive:true})
  await writeFile(join(out,'index.html'),html)
  if(split && files){
    for(const file of files){
      const target=join(out,file.path)
      await mkdir(dirname(target),{recursive:true})
      await writeFile(target,file.contents)
    }
  }
  const modeLabel=split?'（静态分包）':''
  console.log(study?'渲染观察 · output/render-study/index.html':(local?'仅本地使用 · local/index.html':'共享版 · dist/index.html')+modeLabel)
  if(split && files)console.log(`已输出 ${files.length} 个外部资源文件至 ${local?'local':'dist'}/assets/`)
  console.table(entries.map(meta=>{
    const {lot,id,name,author}=meta
    const {col:x,row:z,facing,slot}=address(meta)
    return {lot,id,name,author,slot:slot??'-',x,z,facing}
  }))
}
