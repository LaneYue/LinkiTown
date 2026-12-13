import {createServer} from 'node:http'
import {compileTown} from './build.mjs'

const [, ,mode,shop]=process.argv
if(mode && (mode!=='--shop' || !shop))throw Error('用法 npm run dev:shop -- my-shop')
const port=Number(process.env.PORT ?? 4173)
await compileTown({shop})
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
}).listen(port,'127.0.0.1',()=>console.log('月见坂 · http://127.0.0.1:'+port+'/  修改代码后刷新页面。'))
