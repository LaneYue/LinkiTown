import {plates} from './plates.mjs'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
import {deflateRawSync} from 'node:zlib'
import {build} from 'esbuild'

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright')
const base=new URL('./',import.meta.url),out=new URL('../../output/chikyuya/',base)
const dest=new URL('chikyuya.glb',out)
const flag=key=>process.argv.includes('--'+key)
const bundle=async contents=>(await build({stdin:{contents,resolveDir:fileURLToPath(base)},bundle:true,write:false,minify:true,target:'chrome116'})).outputFiles[0].text
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1600,height:1000}})
  const errors=[]
  page.on('console',m=>{
    if(m.type()!=='debug')console.log(m.text().slice(0,450))
    if(m.type()==='error')errors.push(m.text().slice(0,500))
  })
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  if(!flag('reuse')){
    const code=await bundle("import {exportHouse,exportOutlook} from './model.js'; window.make=exportHouse; window.scenery=exportOutlook")
    await page.addScriptTag({content:code})
    const bytes=Buffer.from(await page.evaluate(()=>window.make()),'base64')
    assert.equal(bytes.readUInt32LE(0),0x46546c67)
    assert.equal(bytes.readUInt32LE(8),bytes.length)
    const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)))
    for(const name of ['ShopFloor','Staircase','Roof','WorkshopFloor','UpperBalcony','LowerBalcony'])assert(json.nodes.some(n=>n.name===name))
    assert(json.images.every(i=>i.bufferView!=null))
    assert(json.buffers.every(i=>!i.uri))
    await writeFile(dest,bytes)
    console.log('GLB',bytes.length,'bytes;',json.images.length,'embedded maps')
    const sky=Buffer.from(await page.evaluate(()=>window.scenery()),'base64')
    await writeFile(new URL('outlook.glb',out),sky)
  }
  if(!flag('model')){
    // Start the viewer with a fresh window, independent of the exporter bundle.
    if(!flag('reuse'))await page.goto('about:blank')
    const views=JSON.parse(await readFile(new URL('views.json',base),'utf8'))
    const stills=flag('plain')?{}:await plates(page,out,views)
    const script=await bundle("import './viewer.js'")
    const template=await readFile(new URL('viewer.html',base),'utf8')
    const license=await readFile(new URL('../../node_modules/three/LICENSE',base),'utf8')
    const asset=async url=>deflateRawSync(await readFile(url)).toString('base64')
    const house=await asset(dest),town=await asset(new URL('outlook.glb',out))
    const data='<!-- Three.js\n'+license+' -->'
    const html=template.replace('<!-- data -->',()=>data+
      '<script id="house" type="application/octet-stream">'+house+'</script>'+
      '<script id="distant" type="application/octet-stream">'+town+'</script>'+
      '<script type="application/json" id="stills">'+JSON.stringify(stills)+'</script>'+
      '<script>'+script.replace(/<\/script/gi,'<\\/script')+'</script>')
    await writeFile(new URL('index.html',out),html)
    console.log('Preview:',html.length,'characters,',Object.keys(stills).filter(n=>!n.endsWith('-path')).length,'offline renders')
    if(!flag('skip-test')){
      await page.setContent(html,{waitUntil:'load',timeout:70000})
      await exercise(page,out,views,Object.keys(stills).length>0)
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}

async function exercise(page,out,views,stills){
  await mkdir(new URL('verify/',out),{recursive:true})
  const click=async id=>page.locator('#'+id).click()
  const shot=async id=>page.locator('[data-shot="'+id+'"]').last().click()
  const checkFrame=async id=>{
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    const png=await page.screenshot({path:fileURLToPath(new URL('verify/'+id+'.png',out))})
    assert(png.length>32000,'Empty preview: '+id)
  }
  if(stills){
    await page.locator('#plate').evaluate(i=>i.decode())
    await checkFrame('front')
    await click('plate')
    assert(await page.locator('#plate.enlarged').count())
    await page.keyboard.press('Escape')
    assert(!await page.locator('#plate.enlarged').count())
    await click('night')
    await page.locator('#plate').evaluate(i=>i.decode())
    await click('night')
    await click('live')
  }
  await page.waitForFunction(()=>document.querySelector('#wait').hidden,null,{timeout:65000})
  await page.setViewportSize({width:1024,height:720})
  await checkFrame('orbit')
  await page.mouse.move(510,341)
  await page.mouse.down();await page.mouse.move(611,369,{steps:2});await page.mouse.up()
  await click('home')
  for(const id of ['slope','site','side','clock','atelier','section','plan','lower']){
    await shot(id);await checkFrame(id)
    assert.equal(await page.locator('#views button[aria-pressed=true]').innerText(),views[id][0])
  }
  await click('tour')
  await checkFrame('tour')
  await page.getByRole('button',{name:'楼梯中段',exact:true}).click()
  assert.match(await page.locator('output').textContent(),/1\.71/)
  await checkFrame('steps')
  await page.getByRole('button',{name:'正门',exact:true}).click()
  assert.equal(await page.locator('output').textContent(),'±0.00 m')
  await page.keyboard.press('w')
  assert.equal(await page.locator('#path').inputValue(),'8')
  await page.getByRole('button',{name:'下层阳台',exact:true}).click()
  assert.match(await page.locator('output').textContent(),/3\.42/)
  if(stills){
    await click('still')
    await shot('section')
    await page.locator('#plate').evaluate(i=>i.decode())
    await checkFrame('labelled-section')
    await shot('plan')
    await page.locator('#plate').evaluate(i=>i.decode())
    await checkFrame('labels')
    await click('trace')
    assert.equal(await page.locator('#trace').textContent(),'看动线')
    await click('trace')
    await shot('lower')
    await page.locator('#plate').evaluate(i=>i.decode())
    await checkFrame('lower-labels')
  }
  await shot('front')
  await page.setViewportSize({width:390,height:844})
  await checkFrame('mobile')
  assert(await page.evaluate(()=>[...document.querySelectorAll('button:not([hidden])')].every(b=>{
    const r=b.getBoundingClientRect()
    return r.x>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1
  })))
  await page.setViewportSize({width:812,height:375})
  assert(await page.evaluate(()=>document.querySelector('main').clientHeight>170))
  console.log('3D, both floors, section, stair route and mobile layout verified')
}
