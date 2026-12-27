// Run from rain-town with the same PLAYWRIGHT_PATH used by scripts/capture-study.mjs.
import {build} from 'esbuild'
import {createRequire} from 'node:module'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {deflateRawSync} from 'node:zlib'
import assert from 'node:assert/strict'
const base=new URL('./',import.meta.url),out=new URL('../../output/super-s/',base)
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright')
const flag=k=>process.argv.includes('--'+k)
const compile=async code=>(await build({stdin:{contents:code,resolveDir:fileURLToPath(base)},bundle:true,write:false,minify:true,target:'chrome110'})).outputFiles[0].text

// Read the idle framebuffer directly. studio.capture() would hide a missing redraw.
async function checkRestoration(page,light){
  await page.locator('[data-light="'+light+'"]').click()
  const {visible,difference}=await page.evaluate(async()=>{
    const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2')
    const ext=gl.getExtension('WEBGL_lose_context')
    if(!ext)throw Error('缺少 WEBGL_lose_context 扩展')
    const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    const once=type=>new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error(type+' 超时')),10000)
      canvas.addEventListener(type,()=>{clearTimeout(timer);resolve()},{once:true})
    })
    function read(){
      const pixels=new Uint8Array(canvas.width*canvas.height*4)
      gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      if(gl.getError()!==gl.NO_ERROR)throw Error('读取预览画面失败')
      return pixels
    }
    await tick();await tick()
    const before=read(),lost=once('webglcontextlost')
    ext.loseContext()
    await lost
    await tick()
    const restored=once('webglcontextrestored')
    ext.restoreContext()
    await restored
    await tick();await tick()
    const after=read(),count=after.length/4
    let lit=0,delta=0
    for(let i=0;i<after.length;i+=4){
      if(after[i]+after[i+1]+after[i+2]>30)lit++
      for(let j=i;j<i+3;j++)delta+=Math.abs(before[j]-after[j])
    }
    return {visible:lit/count,difference:delta/(3*count)}
  })
  assert(visible>.5,light+' 恢复后静止画面为空')
  assert(difference<1,light+' 恢复前后画面或阴影不一致，平均色差 '+difference)
}

await mkdir(out,{recursive:true})
const errors=[]
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1600,height:900}})
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  page.on('console',m=>{if(m.type()!=='debug')console.log(m.text());if(m.type()==='error')errors.push(m.text())})
  const file=new URL('super-s.glb',out)
  if(!flag('reuse')){
    const source=await compile(`import {exportModel} from './model.js'
      ${flag('draft')?'const bakeAO=null':"import {bakeAO} from './ao.js'"}
      window.makeModel=solo=>exportModel(bakeAO,solo)`)
    await page.addScriptTag({content:source})
    for(const solo of [false,true]){
      const target=solo?new URL('checkout-02.glb',out):file
      const glb=Buffer.from(await page.evaluate(s=>window.makeModel(s),solo),'base64')
      assert.equal(glb.readUInt32LE(0),0x46546c67)
      assert.equal(glb.readUInt32LE(8),glb.length)
      const json=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString())
      const root=json.nodes.find(n=>n.name===(solo?'SuperS_Checkout_02':'Super_S'))
      const parts=root.children.map(i=>json.nodes[i].name)
      const expected=solo?[]:['Shop','Apron','Front','Logo','Building','Loading','Canopy','Lot']
      assert.deepEqual(parts.sort(),[...expected,'Checkout02'].sort())
      assert(json.images.every(t=>t.bufferView!=null))
      await writeFile(target,glb)
      console.log(target.pathname,glb.length,'bytes')
    }
  }
  if(!flag('model')){
    const packed=deflateRawSync(await readFile(file)).toString('base64')
    const script=await compile("import {start} from './viewer.js'; start()")
    const template=await readFile(new URL('viewer.html',base),'utf8')
    const license=await readFile(new URL('../../node_modules/three/LICENSE',base),'utf8')
    const html=template.replace('<!-- scene -->',()=>'<!-- Three.js\n'+license+' -->\n<script type="application/octet-stream" id="asset">'+packed+'</script><script>'+script+'</script>')
    const entry=new URL('index.html',out)
    await writeFile(entry,html)
    await page.goto(entry.href)
    await page.waitForFunction(()=>window.studio||document.querySelector('p.error'),null,{timeout:60000})
    assert(await page.evaluate(()=>!!window.studio),await page.locator('body').innerText())
    const position=()=>page.evaluate(()=>window.studio.camera())
    const rearCamera=await position()
    async function size(width,height){
      await page.setViewportSize({width,height})
      await page.waitForFunction(([w,h])=>{
        const c=document.querySelector('canvas')
        return c.width===w&&c.height===h
      },[width,height])
    }
    const shots=flag('quick')?['front']:['front','door','air','rear','match','machine','ash','crates','warehouse','side','cutaway','overview','inside','floor','hero','staff','register','basket','solo','day']
    for(const id of shots){
      if(id==='match')await size(1688,953)
      const result=await page.evaluate(id=>window.studio.capture(id),id)
      const frame=Buffer.from(result.png,'base64')
      assert(frame.length>30000)
      await writeFile(new URL(id+'.png',out),frame)
      console.log(id,result.tris,result.calls,frame.length)
      if(id==='match'){
        assert.deepEqual([frame.readUInt32BE(16),frame.readUInt32BE(20)],[1688,953])
        await size(1600,900)
      }
    }
    if(!flag('quick')){
      // Switching between the cutaway and the offset camera must preserve the rear preset.
      const select=async id=>page.locator('[data-view="'+id+'"]').click()
      for(const id of ['match','cutaway','side','warehouse','machine','ash','crates','hero','solo','rear']){
        await select(id)
        assert.equal(await page.locator('[data-view="'+id+'"]').getAttribute('aria-pressed'),'true')
      }
      const before=await position()
      assert.deepEqual(before,rearCamera)
      await page.mouse.move(640,445)
      await page.mouse.down()
      await page.mouse.move(790,474,{steps:3})
      await page.mouse.up()
      const after=await position()
      assert.notDeepEqual(before,after)
      await page.mouse.wheel(0,-200)
      await page.waitForFunction(pos=>window.studio.camera().some((v,i)=>Math.abs(v-pos[i])>.01),after)
      const pose=()=>page.evaluate(()=>[window.studio.camera(),window.studio.target()])
      const [,target]=await pose()
      await page.mouse.down({button:'right'})
      await page.mouse.move(725,448,{steps:3})
      await page.mouse.up({button:'right'})
      const moved=await pose()
      assert.notDeepEqual(moved[1],target)
      await size(390,844)
      assert.deepEqual(await pose(),moved)
      await size(1600,900)
      assert.deepEqual(await pose(),moved)
      await select('rear')
      assert.deepEqual(await pose(),[rearCamera,target])
      const solo=page.getByRole('button',{name:'仅模型'})
      await solo.click()
      assert.equal(await solo.getAttribute('aria-pressed'),'true')
      await solo.click()
      await page.getByRole('button',{name:'夜晚',exact:true}).click()
      await page.getByRole('button',{name:'后场',exact:true}).click()
      await page.getByRole('button',{name:'白天',exact:true}).click()
      assert.equal(await page.locator('[aria-pressed="true"]').count(),2)
      await size(390,844)
      await page.getByRole('button',{name:'正面',exact:true}).click()
      await page.screenshot({path:fileURLToPath(new URL('mobile.png',out))})
      assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
      await select('solo')
      assert(await page.locator('#isolate').isDisabled())
      await size(568,320)
      const nav=await page.locator('nav').boundingBox()
      const active=await page.locator('[data-view="solo"]').boundingBox()
      assert(nav.y>=320*.75,'横屏导航不应遮住画面中心')
      assert(active.x>=nav.x&&active.x+active.width<=nav.x+nav.width,'横屏应能看到当前机位')
      await select('hero')
      assert(await page.locator('#isolate').isEnabled())
      await size(896,504)
      await select('front')
      for(const light of ['night','day'])await checkRestoration(page,light)

      // Exercise the single-pass path with a fresh context and unvisited shop meshes.
      await page.addInitScript(()=>{
        const proto=WebGL2RenderingContext.prototype,get=proto.getExtension
        proto.getExtension=function(name){
          return name==='EXT_color_buffer_float'?null:get.call(this,name)
        }
      })
      await page.reload()
      await page.waitForFunction(()=>window.studio,null,{timeout:60000})
      await page.locator('[data-light="day"]').click()
      await select('front')
      for(const light of ['night','day','night'])await checkRestoration(page,light)
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
