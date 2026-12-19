import {createServer} from 'node:http'
import {compileTown} from './build.mjs'
import {address} from '../src/city/layout.js'
import {TIERS} from '../src/city/town-plan.js'

const [, ,mode,shop]=process.argv
if(mode && (mode!=='--shop' || !shop))throw Error('用法 npm run dev:shop -- my-shop')
const port=Number(process.env.PORT ?? 4173)
const {entries}=await compileTown({shop})
// Only expose the compiled page. The filesystem, .git and optional local model
// are never served. A refresh picks up changes including newly added shops.
createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname
  if(path!=='/' && path!=='/index.html'){res.writeHead(404);res.end();return}
  try{
    const {html}=await compileTown({shop})
    res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'})
    res.end(html)
  }catch(error){
    res.writeHead(500,{'content-type':'text/plain; charset=utf-8'})
    res.end(error.message)
  }
}).listen(port,'127.0.0.1',()=>{
  console.log('月见坂 · http://127.0.0.1:'+port+'/  修改代码后刷新页面。')
  if(shop){
    const meta=shop==='tsukimi'?{lot:0,id:'tsukimi',name:'月见便利店'}:entries.find(e=>e.id===shop)
    if(meta){
      const info=address(meta)
      const tier=TIERS[info.tier]??TIERS.main
      const elev=info.elevation>0?'+'+info.elevation.toFixed(1)+'m':info.elevation.toFixed(1)+'m'
      const slotText=info.slot??`(${info.col}, ${info.row})`
      const spanText=info.span[0]===2?' · 宽铺 [2, 1]':''
      console.log(`店铺预览 · ${meta.name} (${meta.id}) | ${slotText} · ${tier.code} ${tier.name} (${elev}) · 朝向 ${info.facing} · 限高 ${info.maxHeight}m${spanText}`)
      console.log('检查提示 · 顶栏检查条可一键切换 正面 / 背面 / 屋顶 / 侧面，按 V 进入步行测试门前衔接与周边台地。')
    }
  }
})
