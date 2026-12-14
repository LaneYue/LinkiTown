import {initPhysics} from './runtime/physics/index.js'

// esbuild keeps the compat WASM and this import in the same offline IIFE.
// Boot the synchronous runtime only after Rapier can construct a world.
initPhysics().then(()=>import('./main.js')).catch(error=>{
  console.error('城镇启动失败',error)
  const message=document.createElement('p')
  message.style.cssText='color:white;text-align:center;padding:3rem'
  message.textContent='无法启动月见坂，请使用支持 WebAssembly 和 WebGL 2 的浏览器。'
  document.body.replaceChildren(message)
})
