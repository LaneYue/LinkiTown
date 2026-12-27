import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import * as T from 'three'
import {compileTown} from '../scripts/build.mjs'
import {createEnvironment} from '../src/render/environment.js'
import {createLayout} from '../src/city/layout.js'
import {createTerrain} from '../src/city/terrain.js'
import {createCanal} from '../src/city/canal.js'
import {createHorizon} from '../src/city/horizon.js'
import {createInfill} from '../src/city/infill.js'
import {disposeTree} from '../src/city/shop.js'

function simulateUpload(geometry){
  for(const attr of Object.values(geometry.attributes)){
    assert.ok(attr.array&&Number.isFinite(attr.array.byteLength)&&attr.array.byteLength>0,
      'vertex attribute retains non-empty CPU array for re-upload')
    attr.onUploadCallback()
  }
  const index=geometry.getIndex()
  if(index){
    assert.ok(index.array&&Number.isFinite(index.array.byteLength)&&index.array.byteLength>0,
      'index buffer retains non-empty CPU array for re-upload')
    index.onUploadCallback()
  }
}

test('经典与雨夜模式下全部参数化基础场景网格均保留 CPU 缓冲，可承受多次 GPU 重传',t=>{
  for(const environment of [null,createEnvironment('rain',{shadows:true})]){
    const ground=new T.Group(),water=new T.Group(),objects=new T.Group()
    t.after(()=>{for(const g of [ground,water,objects])disposeTree(g)})
    const home={
      environment,
      clock:{value:0},
      wind:{value:1},
      glowMap:new T.Texture(),
      reflection:{texture:new T.Texture()},
      riverReflection:{texture:new T.Texture()},
      mirrorY:{value:0}
    }
    const layout=createLayout([],{terraced:true})
    createTerrain({ground,objects,home,layout})
    createCanal({ground,water,objects,home,layout})
    createHorizon({ground,objects,home,layout})
    createInfill({ground,objects,home,layout})

    let checked=0
    objects.traverse(node=>{
      if(!node.userData?.townLod)return
      checked++
      // First upload before context loss, then second upload after context restore
      simulateUpload(node.geometry)
      simulateUpload(node.geometry)
    })
    assert.ok(checked>=20,`verified ${checked} parametric meshes survive re-upload (${environment?'rain':'classic'})`)
  }
})

function findChromeBinary(){
  const candidates=[
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].filter(Boolean)
  return candidates.find(p=>existsSync(p))??null
}

async function connectCdp(wsUrl){
  const ws=new WebSocket(wsUrl)
  await new Promise((resolve,reject)=>{
    ws.addEventListener('open',resolve,{once:true})
    ws.addEventListener('error',reject,{once:true})
  })
  let nextId=1
  const pending=new Map()
  const listeners=new Map()
  const failPending=err=>{
    for(const {reject} of pending.values())reject(err)
    pending.clear()
  }
  ws.addEventListener('close',()=>failPending(new Error('CDP WebSocket 已关闭')))
  ws.addEventListener('error',()=>failPending(new Error('CDP WebSocket 发生错误')))
  ws.addEventListener('message',event=>{
    const msg=JSON.parse(String(event.data))
    if(msg.id&&pending.has(msg.id)){
      const {resolve,reject}=pending.get(msg.id)
      pending.delete(msg.id)
      if(msg.error)reject(new Error(msg.error.message))
      else resolve(msg.result)
    }else if(msg.method&&listeners.has(msg.method)){
      for(const fn of listeners.get(msg.method))fn(msg.params,msg.sessionId)
    }
  })
  function send(method,params={},sessionId){
    const id=nextId++
    const payload=sessionId?{id,method,params,sessionId}:{id,method,params}
    return new Promise((resolve,reject)=>{
      pending.set(id,{resolve,reject})
      ws.send(JSON.stringify(payload))
    })
  }
  function on(method,fn){
    if(!listeners.has(method))listeners.set(method,[])
    listeners.get(method).push(fn)
  }
  return {ws,send,on,close:()=>ws.close()}
}

async function launchHeadlessChrome(binary,userDataDir){
  const args=[
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    ...(process.platform==='linux'?['--no-sandbox','--disable-dev-shm-usage']:[]),
    'about:blank'
  ]
  const proc=spawn(binary,args,{stdio:['ignore','ignore','pipe']})
  const wsUrl=await new Promise((resolve,reject)=>{
    let buf=''
    const timer=setTimeout(()=>{
      try{proc.kill('SIGKILL')}catch{}
      reject(new Error('Chrome DevTools 启动超时: '+buf))
    },20000)
    proc.stderr.on('data',chunk=>{
      buf+=chunk.toString('utf8')
      const m=buf.match(/DevTools listening on (ws:\/\/[^\r\n]+)/)
      if(m){
        clearTimeout(timer)
        resolve(m[1].trim())
      }
    })
    proc.once('exit',code=>{
      clearTimeout(timer)
      reject(new Error(`Chrome 提前退出 (code ${code}): ${buf}`))
    })
  })
  return {proc,wsUrl}
}

test('浏览器实机 WebGL 回归：正式版即时切换天气，观察版经典与雨夜丢失上下文后恢复绘制',{timeout:180_000},async t=>{
  const chromeBinary=findChromeBinary()
  if(!chromeBinary){
    t.skip('当前环境未检测到 Chrome/Chromium 可执行文件')
    return
  }

  const [study,game]=await Promise.all([compileTown({study:true}),compileTown()])
  const server=createServer((req,res)=>{
    res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'})
    res.end(req.url.startsWith('/game')?game.html:study.html)
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const {port}=server.address()
  const profileDir=await mkdtemp(join(tmpdir(),'linkitown-ctx-'))
  let chrome=null,cdp=null

  try{
    chrome=await launchHeadlessChrome(chromeBinary,profileDir)
    cdp=await connectCdp(chrome.wsUrl)

    for(const preset of ['game','classic','rain']){
      const {targetId}=await cdp.send('Target.createTarget',{url:'about:blank'})
      const {sessionId}=await cdp.send('Target.attachToTarget',{targetId,flatten:true})
      const errors=[]
      cdp.on('Runtime.exceptionThrown',(params,sid)=>{
        if(sid!==sessionId)return
        const ex=params.exceptionDetails
        errors.push(ex.exception?.description||ex.text||'Runtime exception')
      })
      cdp.on('Runtime.consoleAPICalled',(params,sid)=>{
        if(sid!==sessionId)return
        if(params.type==='error'){
          errors.push(params.args.map(a=>a.value??a.description??'').join(' '))
        }
      })

      await cdp.send('Page.enable',{},sessionId)
      await cdp.send('Runtime.enable',{},sessionId)
      await cdp.send('Emulation.setDeviceMetricsOverride',{
        width:320,height:180,deviceScaleFactor:1,mobile:false
      },sessionId)

      const path=preset==='game'?'game?quality=low&inspect=1':'?capture=1&render='+preset
      const url=`http://127.0.0.1:${port}/${path}`
      await cdp.send('Page.navigate',{url},sessionId)

      const evalAsync=async expression=>{
        const res=await cdp.send('Runtime.evaluate',{
          expression:`(async()=>{ ${expression} })()`,
          awaitPromise:true,
          returnByValue:true
        },sessionId)
        if(res.exceptionDetails){
          throw new Error(res.exceptionDetails.exception?.description||res.exceptionDetails.text)
        }
        return res.result.value
      }

      if(preset==='game'){
        const sequence=await evalAsync(`
          const frame=()=>new Promise(requestAnimationFrame)
          async function waitFor(ready,message){
            const deadline=Date.now()+45000
            while(!ready()){
              if(Date.now()>deadline)throw Error(message)
              await frame()
            }
          }
          await waitFor(()=>document.querySelector('.weather-toggle'),'正式版天气按钮未就绪')
          const canvas=document.querySelector('canvas'),nav=document.querySelector('.town-navigation')
          const menu=nav.querySelector('.weather-menu'),trigger=nav.querySelector('.weather-toggle')
          const active=()=>menu.querySelector('[aria-pressed="true"]').dataset.weather
          const ids=[active()]
          nav.style.maxWidth='260px'
          await frame()
          await frame()
          if(document.querySelector('.inspect-bar').getBoundingClientRect().top<nav.getBoundingClientRect().bottom)
            throw Error('多行导航被检查栏遮挡')
          nav.style.maxWidth=''
          let audioStarts=0
          window.AudioContext=class extends AudioContext{
            constructor(){super();audioStarts++}
          }
          trigger.click()
          menu.querySelector('[data-weather=classic]').click()
          trigger.click()
          await frame()
          if(!menu.open||trigger.getAttribute('aria-expanded')!=='true')throw Error('旧菜单的关闭事件影响了新菜单')
          if(audioStarts!==1)throw Error('首次选择天气没有启动声音')
          menu.querySelector('[data-weather=classic]').click()
          for(const id of ['day','after','rain','classic','night']){
            trigger.click()
            if(!menu.open)throw Error('天气菜单没有打开')
            menu.querySelector('[data-weather="'+id+'"]').click()
            await frame()
            if(menu.open||document.querySelector('canvas')!==canvas)throw Error('天气切换重置了页面')
            if(nav.scrollWidth>nav.clientWidth)throw Error('窄屏导航被裁切')
            ids.push(active())
          }
          const walk=()=>nav.querySelector('.walk').dispatchEvent(new MouseEvent('click',{detail:1}))
          walk()
          if(trigger.getClientRects().length)throw Error('步行时顶部天气按钮仍可见')
          nav.querySelector('.phone-launch').click()
          const phone=document.querySelector('.handset[open]')
          await waitFor(()=>phone?.querySelector('.funds'),'手机首页未就绪')
          const card=phone.querySelector('.weather-widget')
          if(card.querySelector('time').textContent!==phone.querySelector('.status-bar time').textContent)
            throw Error('天气卡片时间与手机不一致')
          card.querySelector('summary').click()
          if(!card.open||card.querySelector('[aria-pressed="true"]').dataset.weather!=='night')
            throw Error('手机未同步空中选定的天气')
          const funds=phone.querySelector('.funds'),day=card.querySelector('[data-weather=day]')
          day.focus()
          window.dispatchEvent(new StorageEvent('storage',{storageArea:localStorage}))
          await waitFor(()=>!funds.isConnected,'跨页账本刷新未完成')
          if(!card.open||document.activeElement!==day)throw Error('刷新账本打断了天气选择')
          const close=phone.querySelector('.close')
          close.focus()
          close.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))
          if(!phone.open||card.open||document.activeElement!==card.querySelector('summary'))
            throw Error('Esc 应优先收起天气选项并恢复焦点')
          card.querySelector('summary').click()
          day.click()
          await frame()
          if(!document.body.classList.contains('walking')||canvas.getContext('webgl2').getError())
            throw Error('切换后步行首帧异常')
          if(card.open||!phone.open||!card.querySelector('summary').textContent.includes('晴日'))
            throw Error('选择天气后应回到更新的手机主屏')
          phone.querySelector('.close').click()
          walk()
          if(!trigger.getClientRects().length||!trigger.textContent.includes('晴日')||document.querySelector('canvas')!==canvas)
            throw Error('回到空中后应保留天气和原画布')
          ids.push(active())
          return ids
        `)
        await cdp.send('Target.closeTarget',{targetId})
        assert.deepEqual(errors,[])
        assert.deepEqual(sequence,['classic','day','after','rain','classic','night','day'])
        continue
      }

      const result=await evalAsync(`
        const deadline=Date.now()+45000
        while(typeof window.captureStudy!=='function'){
          if(Date.now()>deadline)throw new Error('captureStudy 未就绪')
          await new Promise(r=>setTimeout(r,50))
        }
        async function decodeRgb(base64){
          const img=new Image()
          img.src='data:image/png;base64,'+base64
          await img.decode()
          const c=document.createElement('canvas')
          c.width=img.width;c.height=img.height
          const ctx=c.getContext('2d')
          ctx.drawImage(img,0,0)
          return ctx.getImageData(0,0,c.width,c.height).data
        }
        const beforeAlley=window.captureStudy('alley')
        const beforeData=await decodeRgb(beforeAlley.png)

        const canvas=document.querySelector('canvas')
        const gl=canvas.getContext('webgl2')||canvas.getContext('webgl')
        const ext=gl?.getExtension('WEBGL_lose_context')
        if(!ext)throw new Error('缺少 WEBGL_lose_context 扩展')

        const lost=new Promise((res,rej)=>{
          const t=setTimeout(()=>rej(new Error('webglcontextlost 超时')),10000)
          canvas.addEventListener('webglcontextlost',()=>{clearTimeout(t);res(true)},{once:true})
        })
        const restored=new Promise((res,rej)=>{
          const t=setTimeout(()=>rej(new Error('webglcontextrestored 超时')),10000)
          canvas.addEventListener('webglcontextrestored',()=>{clearTimeout(t);res(true)},{once:true})
        })
        ext.loseContext()
        await lost
        await new Promise(r=>setTimeout(r,60))
        ext.restoreContext()
        await restored
        await new Promise(r=>setTimeout(r,120))

        const afterAlley=window.captureStudy('alley')
        const afterBridge=window.captureStudy('bridge')
        const afterData=await decodeRgb(afterAlley.png)

        let diffSum=0,nonBlack=0
        for(let i=0;i<beforeData.length;i+=4){
          diffSum+=Math.abs(beforeData[i]-afterData[i])+
            Math.abs(beforeData[i+1]-afterData[i+1])+
            Math.abs(beforeData[i+2]-afterData[i+2])
          if(afterData[i]+afterData[i+1]+afterData[i+2]>30)nonBlack++
        }
        const pixels=beforeData.length/4
        return {
          beforeCalls:beforeAlley.calls,
          beforeTris:beforeAlley.triangles,
          afterCalls:afterAlley.calls,
          afterTris:afterAlley.triangles,
          bridgeCalls:afterBridge.calls,
          bridgeTris:afterBridge.triangles,
          meanRgbDiff:diffSum/(pixels*3),
          nonBlackRatio:nonBlack/pixels
        }
      `)

      await cdp.send('Target.closeTarget',{targetId})
      assert.deepEqual(errors,[],`${preset} 模式下上下文恢复不应产生任何异常或控制台错误`)
      assert.ok(result.beforeCalls>0&&result.beforeTris>0,`${preset} 丢失前正常绘制`)
      assert.ok(result.afterCalls>0&&result.afterTris===result.beforeTris,
        `${preset} 恢复后三角面应完整重绘 (before=${result.beforeTris}, after=${result.afterTris})`)
      assert.ok(result.bridgeCalls>0&&result.bridgeTris>0,`${preset} 恢复后运河桥景可继续绘制`)
      assert.ok(result.nonBlackRatio>.5,`${preset} 恢复后画面非黑屏 (nonBlackRatio=${result.nonBlackRatio.toFixed(3)})`)
      assert.ok(result.meanRgbDiff<4,`${preset} 恢复前后石阶横丁画面保持一致 (meanRgbDiff=${result.meanRgbDiff.toFixed(2)})`)
    }
  }finally{
    cdp?.close()
    if(chrome?.proc&&chrome.proc.exitCode===null&&chrome.proc.signalCode===null){
      try{chrome.proc.kill()}catch{}
      await Promise.race([
        new Promise(r=>chrome.proc.once('exit',r)),
        new Promise(r=>setTimeout(()=>{
          if(chrome.proc.exitCode===null&&chrome.proc.signalCode===null){
            try{chrome.proc.kill('SIGKILL')}catch{}
          }
          r()
        },3000))
      ])
    }
    await new Promise(resolve=>server.close(resolve))
    await rm(profileDir,{recursive:true,force:true}).catch(()=>{})
  }
})
