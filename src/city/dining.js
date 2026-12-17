import {buildTablet} from './dining-tablet.js'
import {moveTablet} from './tablet-motion.js'

// Shop data stays declarative. Never load a remote URL or inject markup.
export function readMenu(config){
  if(!Array.isArray(config?.items) || !config.items.length || config.items.length>64 ||
      typeof config.onConfirm!=='function' ||
      (config.canOrder!==undefined&&typeof config.canOrder!=='function') ||
      (config.service!==undefined&&config.service!=='pickup') ||
      (config.service==='pickup'&&config.complimentary!==undefined&&typeof config.complimentary!=='string') ||
      (config.capacity!==undefined && typeof config.capacity!=='function') ||
      (config.maxPlaces!==undefined && (!Number.isSafeInteger(config.maxPlaces)||config.maxPlaces<1)) ||
      (config.drinkCapacity!==undefined && typeof config.drinkCapacity!=='function') ||
      (config.onPay!==undefined && typeof config.onPay!=='function'))return null
  const ids=new Set(),items=[]
  for(const item of config.items){
    if(!item)return null
    const {id,group,label,detail,image,priceJPY,variant,pickupSlot,sku}=item
    if(![id,group,label,image].every(v=>typeof v==='string'&&v.length) || ids.has(id) ||
      !Number.isSafeInteger(priceJPY) || priceJPY<0 ||
      !/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/i.test(image))return null
    if(config.service==='pickup'&&pickupSlot!==undefined&&
        (typeof pickupSlot!=='string'||!pickupSlot.trim()))return null
    if(config.service==='pickup' && (typeof sku!=='string'||!sku.trim()||typeof config.canOrder!=='function'))return null
    ids.add(id)
    items.push({id,group,label,detail,image,priceJPY,...(config.service==='pickup'?{pickupSlot}:{}),variant:variant==='拌面'||variant==='饭'?variant:null,orderable:item.orderable===true})
  }
  return {...config,items}
}

export function createDiningMenu(pauseInput){
  let view
  return {
    open(options,signal,onStand){
      const config=readMenu(options)
      if(!config || signal.aborted)return false
      view??=createDialog(pauseInput)
      return view.open(config,signal,onStand)
    },
    dispose(){view?.dispose();view=null}
  }
}

function createDialog(pauseInput){
  const css=document.createElement('style')
  css.textContent=`
    .town-dining-menu{box-sizing:border-box;margin:auto;border:1px solid #ad8758;border-radius:8px;padding:0;width:min(826px,95vw);max-width:96vw;max-height:92dvh;background:#f6ead1;color:#39241b;box-shadow:0 18px 75px #14090bbb;font:15px "Microsoft YaHei",system-ui,sans-serif;overflow:hidden}
    .town-dining-menu[open]{display:flex;flex-direction:column}
    .town-dining-menu [hidden]{display:none!important}
    .town-dining-menu::backdrop{background:#101321a8}
    .town-dining-menu header,.town-dining-menu footer,.town-dining-menu .qty,.town-dining-menu nav{display:flex;align-items:center;gap:9px}
    .town-dining-menu header{padding:12px 20px;background:#19253c;color:#ffedc1}
    .town-dining-menu h2{font:600 25px/1.3 KaiTi,"Yu Mincho",serif;letter-spacing:.08em;margin-right:auto}
    .town-dining-menu button{color:inherit;background:#b7885414;border:1px solid #ae834a77;border-radius:5px;cursor:pointer;font:inherit;padding:7px 13px}
    .town-dining-menu button:hover:not(:disabled){background:#bc895533}
    .town-dining-menu button:disabled{opacity:.38;cursor:default}
    .town-dining-menu button:focus-visible{outline:3px solid #da8d32;outline-offset:-3px}
    .town-dining-menu .close{font-size:22px;padding:0;width:34px;height:34px}
    .town-dining-menu nav{padding:10px 18px;flex-shrink:0;overflow-x:auto;scrollbar-width:thin}
    .town-dining-menu nav button{padding:5px 20px;border-radius:20px;font-size:14px;white-space:nowrap}
    .town-dining-menu button[aria-pressed=true],.town-dining-menu .primary{background:#a43925;color:#fff8ea}
    .town-dining-menu button[aria-pressed=true]:hover:not(:disabled),.town-dining-menu .primary:hover:not(:disabled){background:#872d1c}
    .town-dining-menu .cards{overflow:auto;overscroll-behavior:contain;display:grid;grid-auto-rows:max-content;align-content:start;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding:0 17px 15px;scrollbar-color:#b38b61 transparent;scrollbar-width:thin}
    .town-dining-menu .card{display:flex;flex-direction:column;gap:8px;padding:0 0 10px;overflow:hidden;border-radius:6px;border:1px solid #dac597;background:#fff8e9}
    .town-dining-menu .chosen{border-color:#a43925;box-shadow:inset 0 0 0 1px #a43925}
    .town-dining-menu .shot,.town-dining-menu .shot:hover:not(:disabled){flex-shrink:0;overflow:hidden;padding:0;border:0;border-radius:0;background:radial-gradient(ellipse at 45% 35%,#966040,#563126 85%);cursor:zoom-in}
    .town-dining-menu .shot img{display:block;width:100%;height:clamp(102px,16vh,154px);object-fit:contain;transition:transform .2s}
    .town-dining-menu .shot:hover img{transform:scale(1.07)}
    .town-dining-menu .name{padding:0 12px;font-size:16px;font-weight:600}
    .town-dining-menu small{display:block;font:13px/1.55 "Yu Mincho",serif;color:#785944}
    .town-dining-menu .qty{padding:0 12px;margin-top:auto;flex-wrap:wrap}
    .town-dining-menu .qty strong{margin-right:auto;font:600 20px Georgia,serif;color:#9c381d}
    .town-dining-menu .qty button{width:34px;height:32px;padding:0;color:#832f20;font-size:19px}
    .town-dining-menu .qty span{min-width:15px;text-align:center}
    .town-dining-menu footer{padding:11px 18px;background:#edd9b5;flex-wrap:wrap;font-size:14px}
    .town-dining-menu footer p{margin-right:auto;font-size:13px}
    .town-dining-menu footer button{white-space:nowrap}
    .town-dining-menu .detail{grid-template-columns:minmax(0,1fr)}
    .town-dining-menu .detail .shot{cursor:zoom-out}
    .town-dining-menu .detail .shot img{height:min(44dvh,390px)}
    .town-dining-menu .detail .qty strong{margin-right:12px}
    @media(max-width:700px){
      .town-dining-menu .cards{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;padding:0 8px 9px}
      .town-dining-menu .detail{grid-template-columns:minmax(0,1fr)}
      .town-dining-menu header,.town-dining-menu nav,.town-dining-menu footer{padding:8px 10px;gap:6px}
      .town-dining-menu h2{font-size:20px}
      .town-dining-menu nav button,.town-dining-menu footer button{padding:6px 9px;font-size:13px}
      .town-dining-menu footer p{width:100%}
      .town-dining-menu .qty,.town-dining-menu .name{padding:0 6px;gap:4px;font-size:14px}
      .town-dining-menu .qty strong{font-size:16px}
      .town-dining-menu .qty button{width:29px;height:32px}
      .town-dining-menu .shot img{height:102px}
    }
    @media(max-width:330px){.town-dining-menu .cards{grid-template-columns:minmax(0,1fr)}}
  `
  document.head.append(css)
  const dialog=document.createElement('dialog')
  dialog.className='town-dining-menu'
  dialog.setAttribute('aria-labelledby','town-dining-menu-title')
  document.body.append(dialog)
  let resume=null,signal=null,back=null,motion=null
  function close(){
    if(!dialog.open)return false
    if(motion){motion.close();return true}
    return finish()
  }
  function finish(){
    if(!dialog.open)return false
    motion?.reset();motion=null
    dialog.close();dialog.replaceChildren()
    signal.removeEventListener('abort',finish)
    const release=resume
    resume=signal=back=null
    release()
    return true
  }
  dialog.addEventListener('cancel',event=>{event.preventDefault();if(back)back();else close()})
  dialog.addEventListener('click',event=>{if(event.target===dialog){
    const r=dialog.getBoundingClientRect()
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)close()
  }})
  const el=(tag,text,klass)=>{
    const n=document.createElement(tag);if(text)n.textContent=text;if(klass)n.className=klass;return n
  }
  const button=(label,action,klass)=>{
    const n=el('button',label,klass);n.type='button';n.addEventListener('click',action);return n
  }
  function open(config,owner,onStand){
    if(dialog.open || owner.aborted)return false
    dialog.classList.toggle('town-dining-tablet',config.layout==='tablet')
    if(config.layout==='tablet'){
      const screen=buildTablet(config,close,owner)
      const release=pauseInput()
      resume=()=>{config.setDocked?.(true);release()}
      try{
        dialog.append(screen)
        dialog.showModal()
        motion=moveTablet(dialog,config.tabletOrigin,finish,config.tabletFace)
        config.setDocked?.(false)
      }catch(error){
        if(dialog.open)dialog.close()
        dialog.replaceChildren()
        resume()
        resume=null
        throw error
      }
      signal=owner
      signal.addEventListener('abort',finish,{once:true})
      return true
    }
    const title=el('h2',config.title??'菜单')
    title.id='town-dining-menu-title'
    const summary=el('p',typeof config.note==='string'?config.note:'选择数量后确认点单。')
    summary.setAttribute('role','status')
    const header=el('header'),nav=el('nav'),cards=el('section',null,'cards'),footer=el('footer')
    const closeButton=button('×',()=>close(),'close')
    closeButton.setAttribute('aria-label','关闭菜单')
    header.append(title,closeButton)
    nav.setAttribute('aria-label','菜品分类')
    const qty=new Map(),entries=[]
    const submit=button('确认点单',()=>{
      const cart=[...qty].filter(([,q])=>q>0).map(([id,quantity])=>({id,quantity}))
      if(!cart.length)return
      if(config.onConfirm(cart)===false){
        summary.textContent='本桌已满，请先点击桌上餐点享用。'
        return
      }
      close()
    },'primary')
    function refresh(){
      const count=[...qty.values()].reduce((n,q)=>n+q,0)
      const available=config.capacity?.()??4
      const amount=config.items.reduce((n,it)=>n+it.priceJPY*(qty.get(it.id)??0),0)
      for(const entry of entries){
        const n=qty.get(entry.it.id)??0
        entry.row.classList.toggle('chosen',n>0)
        entry.plus.disabled=count>=available
        entry.minus.disabled=!n
        entry.number.textContent=String(n)
      }
      submit.textContent=`确认点单　${count} 份　¥${amount}`
      submit.disabled=!count||count>available
    }
    let category='全部'
    const tags=new Set(['全部',...config.items.map(it=>it.group)])
    function filter(tag){
      category=tag
      for(const tab of nav.children)tab.setAttribute('aria-pressed',String(tab.textContent===tag))
      for(const {it,row} of entries)row.hidden=tag!=='全部'&&tag!==it.group
      cards.scrollTop=0
    }
    for(const tag of tags)nav.append(button(tag,()=>filter(tag)))
    function enlarge(it,shot){
      if(back){back();return}
      const scroll=cards.scrollTop
      cards.classList.add('detail')
      for(const e of entries)e.row.hidden=e.it!==it
      cards.scrollTop=0
      shot.setAttribute('aria-label','缩小图片')
      back=()=>{
        back=null
        cards.classList.remove('detail')
        nav.replaceChildren(...tabs)
        filter(category)
        cards.scrollTop=scroll
        shot.setAttribute('aria-label','放大 '+it.label)
        shot.focus({preventScroll:true})
      }
      nav.replaceChildren(button('‹  返回菜单',back))
      nav.firstChild.focus()
    }
    const tabs=[...nav.children]
    for(const it of config.items){
      const row=el('article',null,'card'),name=el('div',it.label,'name'),controls=el('div',null,'qty')
      const image=el('img'),shot=button('',()=>enlarge(it,shot),'shot')
      image.src=it.image
      image.alt=it.label
      shot.setAttribute('aria-label','放大 '+it.label)
      shot.append(image)
      name.append(el('small',it.detail))
      const adjust=delta=>{qty.set(it.id,Math.max(0,(qty.get(it.id)??0)+delta));refresh()}
      const minus=button('−',()=>adjust(-1)),plus=button('＋',()=>adjust(1)),number=el('span','0')
      minus.setAttribute('aria-label','减少 '+it.label);plus.setAttribute('aria-label','添加 '+it.label)
      controls.append(el('strong','¥'+it.priceJPY),minus,number,plus)
      row.append(shot,name,controls)
      cards.append(row)
      entries.push({it,row,minus,plus,number})
    }
    filter(category)
    refresh()
    footer.append(summary)
    if(config.onPay)footer.append(button('结账',()=>{
      summary.textContent=config.onPay()?'已虚拟结账。':'还没有待结账的订单。'
    }))
    if(onStand)footer.append(button('起身',()=>{close();onStand()}))
    footer.append(submit)
    if(owner.aborted)return false
    resume=pauseInput()
    try{
      dialog.append(header,nav,cards,footer)
      dialog.showModal()
    }catch(error){
      dialog.replaceChildren()
      resume()
      resume=null
      throw error
    }
    signal=owner
    signal.addEventListener('abort',finish,{once:true})
    return true
  }
  function dispose(){
    finish()
    dialog.remove()
    css.remove()
  }
  return {open,dispose}
}
