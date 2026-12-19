// Optional development tool. No browser runtime is shipped with the town.
import {createRequire} from 'node:module'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {compileTown,root} from './build.mjs'
import {shots} from '../src/render/study/locations.js'
import {presets} from '../src/render/environment.js'

const require=createRequire(import.meta.url)
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const preset=process.argv[2]??'classic'
if(preset!=='classic'&&!Object.hasOwn(presets,preset))throw Error('请选择 classic、day、night、after 或 rain')
const {html}=await compileTown({study:true})
const out=join(root,'output','render-study',preset)
const viewport={width:1280,height:720}
const wallTime='2026-12-19T12:00:00.000Z'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({viewport,deviceScaleFactor:1,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{
    if(m.type()==='error'||/GL_INVALID_|WebGL: too many errors/.test(m.text()))errors.push(m.text())
  })
  await page.clock.setFixedTime(new Date(wallTime))
  const url='http://127.0.0.1:4321/?capture=1&render='+preset
  await page.route('**/*',r=>r.request().url()===url?
    r.fulfill({contentType:'text/html;charset=utf-8',body:html}):r.abort())
  await page.goto(url)
  await page.waitForFunction(()=>window.captureStudy||document.querySelector('body>p'),null,{timeout:60000})
  if(errors.length)throw Error(errors.join('\n'))
  await mkdir(out,{recursive:true})
  const frames={}
  for(const id of Object.keys(shots)){
    const {png,...stats}=await page.evaluate(key=>window.captureStudy(key),id)
    if(errors.length)throw Error(errors.join('\n'))
    await writeFile(join(out,id+'.png'),Buffer.from(png,'base64'))
    frames[id]=stats
    console.log(shots[id][0],stats.calls,'次绘制，其中镜面',stats.mirrored)
  }
  const report={browser:browser.version(),viewport,wallTime,seconds:3,frames}
  await writeFile(join(out,'frames.json'),JSON.stringify(report,null,2)+'\n')
}finally{
  await browser.close()
}
