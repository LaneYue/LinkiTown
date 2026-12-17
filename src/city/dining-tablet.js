import {fillPickupTablet} from './pickup-tablet.js'
// Host-owned DOM: shop menu content is rendered as text and validated data images.
const amount=(value)=>new Intl.NumberFormat('zh-CN').format(value)
const el=(tag,text,klass)=>{
  const node=document.createElement(tag)
  if(text!==null&&text!==undefined)node.textContent=text
  if(klass)node.className=klass
  return node
}
const action=(text,fn,klass)=>{
  const btn=el('button',text,klass)
  btn.type='button'
  btn.addEventListener('click',fn)
  return btn
}
const css=`
dialog.town-dining-tablet{transform-origin:0 0;width:min(940px,96vw);max-width:96vw;max-height:94dvh;padding:13px;border:2px solid #747b74;border-radius:31px;background:#171d1c;box-shadow:0 28px 100px #000b,0 0 0 1px #151c1a,inset 0 0 0 1px #313c36;font-family:system-ui,"Microsoft YaHei",sans-serif}
.town-dining-tablet button{font-family:inherit}
.town-dining-tablet[data-motion]{will-change:transform,opacity}
.river-pad .pad-cover{display:none;pointer-events:none;position:absolute;inset:0;width:100%;height:100%;z-index:2}
@keyframes pad-uncover{from{opacity:1}to{opacity:0}}
.town-dining-tablet[data-motion="opening"] .pad-cover{display:block;animation:pad-uncover .13s ease-out both}
.town-dining-tablet[data-motion="closing"] .pad-cover{display:block;animation:pad-uncover .12s .185s ease-in reverse both}
.town-dining-tablet[data-motion="closing"] .river-pad{pointer-events:none}
@keyframes pad-acquire{from{background:#10242100;backdrop-filter:blur(0)}to{background:#102421a1;backdrop-filter:blur(3px)}}
.town-dining-tablet[data-motion="opening"]::backdrop{animation:pad-acquire .38s ease-out both}
.town-dining-tablet[data-motion="closing"]::backdrop{animation:pad-acquire .29s ease-in reverse both}
@keyframes pad-glass{0%{opacity:0;transform:translateX(-60%)}33%{opacity:.12}100%{opacity:0;transform:translateX(72%)}}
.town-dining-tablet[data-motion="opening"]::after{position:absolute;content:'';inset:0;pointer-events:none;background:linear-gradient(115deg,transparent 22%,#fff 43%,transparent 55%);animation:pad-glass .42s ease-out both}
.town-dining-tablet::backdrop{background:#102421a1;backdrop-filter:blur(3px)}
.river-pad{position:relative;display:flex;flex-direction:column;min-height:0;height:min(696px,88dvh);overflow:hidden;border-radius:19px;background:#f6f0e3;color:#202d28}
.river-pad *{box-sizing:border-box}
.river-pad::after{position:absolute;pointer-events:none;content:'';left:calc(50% - 41px);bottom:5px;width:82px;height:4px;border-radius:10px;background:#425049}
.river-pad .pad-status{display:flex;justify-content:space-between;gap:12px;background:#183d34;color:#d1e4d7;padding:7px 18px 1px;font-size:10px;letter-spacing:.15em}
.river-pad .pad-header{padding:12px 18px 16px;background:#183d34;color:#fff5df;gap:16px}
.river-pad .pad-header h2{font:700 clamp(23px,4.2vw,37px)/1.1 "Songti SC","SimSun",serif;letter-spacing:.1em;margin:0}
.river-pad .pad-header p{color:#d8ca9c;font-size:12px;margin:6px 0 0;letter-spacing:.1em}
.river-pad .pad-close{align-self:flex-start;margin-left:auto;border-color:#a6baa5;background:#294d43;padding:5px 10px;border-radius:20px}
.river-pad .pad-tabs{display:flex;align-items:center;gap:8px;padding:9px 13px;border-bottom:1px solid #e2d8bf;flex-shrink:0}
.river-pad .pad-tabs button{border-color:transparent;border-radius:21px;padding:5px 14px;color:#24483e;white-space:nowrap}
.town-dining-tablet .river-pad .pad-tabs button[aria-pressed=true],.town-dining-tablet .river-pad .pad-tabs button[aria-pressed=true]:hover:not(:disabled){background:#d7e7d9;color:#193a30;font-weight:700}
.river-pad .pad-tabs span{margin-left:auto;color:#675641;font-size:11px;white-space:nowrap}
.river-pad .pad-content{overflow:auto;flex:1;min-height:0;overscroll-behavior:contain;scrollbar-width:thin;padding:10px 13px}
.river-pad .pad-list{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.river-pad .pad-row{display:grid;align-items:center;grid-template-columns:114px minmax(0,1fr);min-height:98px;gap:10px;padding:6px;border:1px solid #e5d7bc;background:#fffaf0;border-radius:11px}
.river-pad .pad-row.active{border-color:#386c56;box-shadow:inset 0 0 0 1px #386c56}
.river-pad .pad-row h3{font-size:15px;line-height:1.24;margin:0 0 4px;font-weight:700}
.river-pad .pad-row p{font-size:11px;color:#685945;margin:0 0 5px}
.river-pad .pad-price{font-weight:750;color:#8d3928;white-space:nowrap}
.river-pad .pad-photo{position:relative;border:0;padding:0;display:block;width:100%;min-height:80px;overflow:hidden;background:#715440;border-radius:8px;cursor:zoom-in}
.river-pad .pad-photo img{display:block;width:100%;height:80px;object-fit:cover}
.river-pad .pad-row .pad-choice{padding:4px 10px;margin:3px 4px 1px 0;border-radius:6px;border-color:#b3beb1;font-size:13px;color:#24483e;min-height:34px}
.river-pad .pad-row .pad-choice[aria-pressed=true]{background:#276352;color:#fff9e8;border-color:#276352}
.town-dining-tablet .river-pad .pad-row .pad-choice[aria-pressed=true]:hover:not(:disabled){background:#174a3a;color:#fff8e5}
.river-pad .pad-portions{display:flex;gap:5px;flex-wrap:wrap}
.river-pad .pad-counter{display:flex;align-items:stretch;overflow:hidden;border-radius:7px;border:1px solid #a9b8a8}
.river-pad .pad-counter .pad-choice,.river-pad .pad-counter .pad-minus{margin:0;border:none;border-radius:0;min-height:32px;padding:3px 7px;font-size:13px;white-space:nowrap}
.river-pad .pad-counter .pad-choice{display:flex;align-items:center;justify-content:center;gap:4px;min-width:59px;font-variant-numeric:tabular-nums}
.river-pad .pad-counter .pad-choice[aria-pressed=true]{padding:3px 5px}
.river-pad .pad-counter .pad-choice[aria-pressed=true]:disabled{opacity:1}
.river-pad .pad-counter .pad-minus{padding:2px 4px;width:29px;font-size:17px;font-weight:700;color:#276352;background:#e2eddf}
.river-pad .pad-counter .pad-minus:hover:not(:disabled){background:#c2dec0}
.river-pad .pad-counter .pad-choice span{font-size:12px;font-weight:700}
.river-pad .pad-footer{padding:8px 13px 17px;background:#ece4d2;color:#294439;display:flex;justify-content:space-between;gap:10px;flex-shrink:0;border-top:1px solid #ded0b6}
.river-pad .pad-footer .pad-cta{white-space:nowrap;padding:7px 14px;background:#225747;color:#fff8e5;border:0;border-radius:8px}
.river-pad .pad-footer .pad-cta:hover:not(:disabled){background:#174739}
.river-pad .pad-footer p{font-size:12px;margin:0;line-height:1.35}
.river-pad .pad-beverages .pad-row{min-height:132px;grid-template-columns:minmax(94px,44%) 1fr}
.river-pad .pad-beverages .pad-photo img{height:clamp(97px,16dvh,145px);object-fit:cover}
.river-pad .pad-serve{display:inline-block;font-size:12px;color:#275a4c;font-weight:600;margin-top:6px}
.river-pad .pad-account{max-width:510px;margin:4px auto 15px;padding:18px;border:1px solid #e4d8c0;border-radius:12px;background:#fffaf0}
.river-pad .pad-account h3{margin:0 0 7px;font-size:21px}
.river-pad .pad-balance{color:#255e4b;font-size:13px}
.river-pad .pad-ledger{list-style:none;margin:16px 0;padding:0}
.river-pad .pad-ledger li,.river-pad .pad-total{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid #e4d8c0}
.river-pad .pad-paid{display:grid;justify-items:center;text-align:center;padding:8px 0 12px}
.river-pad .pad-check{display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:#dbeadf;color:#1b684c;font-size:24px;margin:4px 0 10px}
.river-pad .pad-paid strong{color:#1b684c;font-size:23px;line-height:1.5}
.river-pad .pad-empty{color:#77654d;font-size:14px}
.river-pad .pad-large{display:flex;width:100%;align-items:center;flex-direction:column;gap:9px}
.river-pad .pad-large img{width:min(100%,620px);max-height:56dvh;object-fit:contain;background:#563c30;border-radius:8px}
@media(min-width:691px) and (max-width:846px){.river-pad .pad-list:not(.pad-beverages) .pad-row{grid-template-columns:81px minmax(0,1fr);gap:6px}}
@media(max-width:690px){.river-pad .pad-list{grid-template-columns:1fr}.river-pad .pad-header{padding:8px 12px 11px}.river-pad .pad-row{grid-template-columns:100px minmax(0,1fr)}.river-pad .pad-row .pad-choice{min-height:38px}}
@media(max-width:390px){.river-pad .pad-list:not(.pad-beverages) .pad-row{grid-template-columns:85px minmax(0,1fr);gap:7px}.river-pad .pad-counter .pad-choice,.river-pad .pad-counter .pad-minus{min-height:37px}dialog.town-dining-tablet{padding:7px;border-radius:22px}.river-pad{border-radius:14px}.river-pad .pad-tabs{padding:8px 6px;gap:2px}.river-pad .pad-tabs button{padding:6px 8px}.river-pad .pad-content{padding:6px}.river-pad .pad-footer{padding-left:7px;padding-right:7px}}
`
// Group names can be shared across tabs; only the item variant selects its tab.
export function groupTabletItems(items){
  const tabs={'热菜':new Map(),'饮品':new Map()}
  for(const item of items){
    const groups=tabs[item.variant?'热菜':'饮品']
    if(!groups.has(item.group))groups.set(item.group,[])
    groups.get(item.group).push(item)
  }
  return tabs
}

export function buildTablet(config,close,owner){
  const screen=el('section',null,'river-pad'),style=el('style',css)
  const status=el('div',null,'pad-status'),header=el('header',null,'pad-header'),brand=el('div')
  const title=el('h2',config.title,'pad-brand')
  title.id='town-dining-menu-title'
  brand.append(title,el('p',config.note))
  const pickup=config.service==='pickup'
  status.append(el('span','店内点单 · ORDER'),el('span',pickup?'吧台自取　●':`座位 ${config.seat}　●`))
  const exit=action('关闭',close,'pad-close')
  exit.setAttribute('aria-label','关闭平板')
  header.append(brand,exit)
  const tabs=el('div',null,'pad-tabs'),content=el('section',null,'pad-content'),footer=el('footer',null,'pad-footer')
  const summary=el('p')
  summary.setAttribute('role','status')
  summary.setAttribute('aria-live','polite')
  const cta=pickup?el('button','','pad-cta'):action('',primary,'pad-cta')
  cta.type='button'
  footer.append(summary,cta)
  screen.append(style,status,header,tabs,content,footer)
  if(pickup)return fillPickupTablet({config,owner,screen,content,tabs,summary,cta,close,action,el})
  const groups=groupTabletItems(config.items)
  let submitted=false,drink=null,selected=null,view='热菜',busy=false,notice='',receipt=null,balance=null,large=null,restoreScroll=null,balanceRead=0
  const multiple=(config.maxPlaces??config.capacity?.()??1)>1
  const basket=new Map()
  const count=()=>[...basket.values()].reduce((n,qty)=>n+qty,0)
  const capacity=()=>config.capacity?.()??config.maxPlaces??1
  const chosen=m=>multiple?basket.has(m.id):m.id===selected
  const preview=choices=>choices.find(m=>m.id===selected&&chosen(m))??choices.find(chosen)??choices[0]
  const keys=['热菜','饮品','账单']
  for(const name of keys){
    tabs.append(action(name,()=>{
      notice='';large=null;restoreScroll=null;view=name;render()
      if(name==='账单')readBalance()
    }))
  }
  const currency=el('span','金额单位：日元')
  tabs.append(currency)
  function readBalance(){
    if(!config.readBalance)return
    const seq=++balanceRead
    Promise.resolve().then(()=>config.readBalance()).then(value=>{
      if(seq!==balanceRead||!screen.isConnected)return
      if(Number.isSafeInteger(value))balance=value
      if(view==='账单'&&!busy&&screen.isConnected)render()
    }).catch(()=>{})
  }
  function bill(){return config.bill?.()??{total:0,canPay:false,lines:[]}}
  function drinkSeats(){return config.drinkCapacity?.()??1}
  function refreshFooter(){
    if(view==='账单'){
      const b=bill()
      cta.hidden=false
      cta.disabled=busy||!b.canPay||!config.onPay
      if(b.total&&config.cleanupPending?.()){
        cta.textContent=busy?'正在清账…':'重试清账'
        summary.textContent=notice||'钱包已扣款，重试清账不会再次扣款。'
        return
      }
      cta.textContent=busy?'正在扣款…':b.total?`钱包支付 ${amount(b.total)}元`:'暂无待支付'
      summary.textContent=notice||(b.total&&!b.canPay?'师傅还在做，菜上桌后即可结账。':'仅使用游戏内手机钱包')
    }else if(config.cleanupPending?.()){
      cta.hidden=false
      cta.disabled=true
      cta.textContent='暂不可点单'
      summary.textContent='本桌已付款，请先到「账单」重试清账。'
    }else if(view==='饮品'){
      const item=config.items.find(m=>m.id===drink&&m.orderable)
      cta.hidden=!item
      cta.disabled=busy||!item||drinkSeats()<1
      cta.textContent=item?`确认点单 ${amount(item.priceJPY)}元`:'确认点单'
      summary.textContent=notice||(item?(drinkSeats()>0?item.label+' · 送到本桌':'桌上没有空位了。'):'冷柜饮品自取，入座后自动放上桌。')
    }else if(multiple){
      const n=count(),free=capacity()
      const total=config.items.reduce((sum,m)=>sum+(basket.get(m.id)??0)*m.priceJPY,0)
      cta.hidden=false
      cta.disabled=busy||!n||n>free
      cta.textContent=n?`确认点单 ${amount(total)}元`:'确认点单'
      summary.textContent=notice||(!free?'本桌已满，吃完后可再点。':
        `已选 ${n}/${free} 份 · `+(n>=free?'分餐位上桌':'可重复点同一道菜'))
      for(const add of content.querySelectorAll('[data-choice]'))add.disabled=n>=free
    }else{
      const item=config.items.find(m=>m.id===selected)
      cta.hidden=false
      cta.disabled=busy||!item||capacity()<1
      cta.textContent=item?`确认点单 ${amount(item.priceJPY)}元`:'确认点单'
      summary.textContent=notice||(item?item.label:capacity()>0?'选一道热菜，再选拌面或饭。':'桌上这份吃完后，可继续点单。')
    }
  }
  function updatePortions(row,choices){
    for(const unit of row.querySelectorAll('.pad-counter')){
      const add=unit.querySelector('[data-choice]'),minus=unit.querySelector('[data-minus]')
      const n=basket.get(add.dataset.choice)??0
      add.setAttribute('aria-pressed',String(n>0))
      add.querySelector('span').textContent=n?'×'+n:'＋'
      add.title=add.getAttribute('aria-label')+' · 已选 '+n+' 份，点击加一份'
      minus.hidden=!n
    }
    row.classList.toggle('active',choices.some(chosen))
    const item=preview(choices),img=row.querySelector('img')
    if(img.src!==item.image){img.src=item.image;img.alt=item.label}
  }
  function adjust(row,choices,id,delta){
    const n=(basket.get(id)??0)+delta
    if(n<0||delta>0&&count()>=capacity())return
    if(n)basket.set(id,n)
    else basket.delete(id)
    selected=id
    notice=''
    updatePortions(row,choices)
    refreshFooter()
  }
  function setSelection(id){
    if(view==='饮品')drink=id
    else selected=id
    for(const node of content.querySelectorAll('[data-choice]')){
      const active=node.dataset.choice===id
      node.setAttribute('aria-pressed',String(active))
    }
    for(const row of content.querySelectorAll('.pad-row')){
      const chosen=row.querySelector('[aria-pressed="true"]')
      row.classList.toggle('active',!!chosen)
      if(chosen){
        const m=config.items.find(it=>it.id===id),img=row.querySelector('img')
        img.src=m.image
        img.alt=m.label
      }
    }
    notice=''
    refreshFooter()
  }
  function image(item){
    const img=el('img');img.src=item.image;img.alt=item.label;img.decoding='async'
    return img
  }
  function render(){
    content.replaceChildren()
    content.scrollTop=0
    for(const tab of tabs.querySelectorAll('button'))tab.setAttribute('aria-pressed',String(view===tab.textContent))
    if(view==='账单'){
      const b=bill(),sheet=el('div',null,'pad-account')
      const paid=receipt&&!b.total&&!b.lines.length
      if(paid){
        const confirmed=el('div',null,'pad-paid')
        confirmed.append(el('span','✓','pad-check'),el('h3','已用手机钱包结账'),
          el('strong',`${amount(receipt.total)}元`),
          el('p',`余额 ${amount(receipt.balance)}元 · 可在手机钱包查看记录`,'pad-balance'))
        sheet.append(confirmed)
      }else{
        sheet.append(el('h3','本桌账单'))
        sheet.append(el('p',balance===null?'手机钱包 · 游戏内余额':`手机钱包余额　${amount(balance)}元`,'pad-balance'))
      }
      const lines=paid?receipt.lines:b.lines
      if(!lines.length)sheet.append(el('p','本桌还没有点单。','pad-empty'))
      else{
        const list=el('ul',null,'pad-ledger')
        for(const line of lines){
          const li=el('li')
          li.append(el('span',line.label+(line.quantity>1?` × ${line.quantity}`:'')),el('span',`${amount(line.total)}元`))
          list.append(li)
        }
        const total=el('div',null,'pad-total')
        total.append(el('strong','合计'),el('strong',`${amount(b.total)}元`,'pad-price'))
        sheet.append(list)
        if(!paid)sheet.append(total)
      }
      content.append(sheet)
    }else if(large){
      const panel=el('div',null,'pad-large')
      panel.append(action('‹ 返回菜单',()=>{
        large=null
        render()
        content.scrollTop=restoreScroll
        restoreScroll=null
      }),image(large),el('strong',large.label))
      content.append(panel)
    }else{
      const list=el('div',null,view==='饮品'?'pad-list pad-beverages':'pad-list')
      for(const [group,items] of groups[view]){
        const choices=view==='热菜'?items:[]
        for(const first of choices.length?[choices[0]]:items){
          const row=el('article',null,'pad-row')
          const shot=action('',()=>{
            large=preview(choices)??first
            restoreScroll=content.scrollTop
            render()
          },'pad-photo')
          shot.setAttribute('aria-label',`查看${choices.length?group:first.label}实物图`)
          shot.append(image(preview(choices)??first))
          const words=el('div')
          const name=el('h3')
          name.append(document.createTextNode((choices.length?group+'拌面/饭':first.label)+' '),el('span',first.priceJPY+'元','pad-price'))
          words.append(name,el('p',first.detail))
          if(!choices.length){
            if(first.orderable){
              const order=action('点一份',()=>setSelection(first.id),'pad-choice')
              order.dataset.choice=first.id
              order.setAttribute('aria-label',first.label)
              order.setAttribute('aria-pressed',String(drink===first.id))
              words.append(order)
            }else words.append(el('span','冷柜自取','pad-serve'))
          }
          const controls=multiple&&choices.length?el('div',null,'pad-portions'):null
          for(const dish of choices){
            const btn=action(dish.variant,()=>controls?adjust(row,choices,dish.id,1):setSelection(dish.id),'pad-choice')
            btn.dataset.choice=dish.id
            btn.setAttribute('aria-label',dish.label)
            btn.setAttribute('aria-pressed',String(chosen(dish)))
            if(!controls){words.append(btn);continue}
            const unit=el('div',null,'pad-counter')
            const minus=action('−',()=>adjust(row,choices,dish.id,-1),'pad-minus')
            minus.dataset.minus=dish.id
            minus.setAttribute('aria-label','减一份'+dish.label)
            btn.append(el('span','＋'))
            unit.append(btn,minus)
            controls.append(unit)
          }
          if(controls)words.append(controls)
          row.classList.toggle('active',choices.length?choices.some(chosen):drink===first.id)
          row.append(shot,words)
          if(controls)updatePortions(row,choices)
          list.append(row)
        }
      }
      content.append(list)
    }
    refreshFooter()
  }
  async function primary(){
    if(busy||submitted||!screen.isConnected||owner?.aborted||screen.closest('[data-motion="closing"]'))return
    if(view!=='账单'){
      if(config.cleanupPending?.()){refreshFooter();return}
      const beverage=view==='饮品'
      const id=beverage?drink:selected
      if(beverage&&(!config.items.some(item=>item.id===id&&item.orderable)||drinkSeats()<1))return
      const cart=!beverage&&multiple?[...basket].map(([id,quantity])=>({id,quantity})):id?[{id,quantity:1}]:[]
      if(!cart.length||!beverage&&cart.reduce((n,line)=>n+line.quantity,0)>capacity())return
      if(config.onConfirm(cart)!==false){submitted=true;close()}
      else{notice=beverage?'请先腾出一个饮品位置。':'可用餐位有变化，请调整份数。';refreshFooter()}
      return
    }
    if(view!=='账单'||busy||!bill().canPay||!config.onPay)return
    const snapshot=bill(),retry=config.cleanupPending?.()
    busy=true;notice='';balanceRead++;refreshFooter()
    try{
      const result=await config.onPay()
      if(Number.isSafeInteger(result?.total)){
        receipt={...result,lines:snapshot.lines};balance=result.balance
        if(!config.cleanupPending?.())notice=retry?'清账完成，未重复扣款。':`已扣款 ${amount(result.total)}元`
      }else notice=result?.message??'付款没有完成，请重试。'
    }catch(error){notice=error.message||'付款没有完成，请重试。';readBalance()}
    finally{busy=false;if(screen.isConnected)render()}
  }
  render()
  let previous,previousPending
  const timer=setInterval(()=>{
    if(!screen.isConnected||owner?.aborted){clearInterval(timer);return}
    const next=view==='账单'?bill().canPay:view==='饮品'?drinkSeats():config.capacity?.()
    const pending=config.cleanupPending?.()
    if(previous!==next||previousPending!==pending){previous=next;previousPending=pending;refreshFooter()}
  },280)
  return screen
}
