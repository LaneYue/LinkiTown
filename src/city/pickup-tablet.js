export function pickupBasket(items){
  const selected=new Map()
  return {
    toggle(item,limit){
      const slot=item.pickupSlot??item.id
      if(selected.get(slot)===item)selected.delete(slot)
      else if(selected.has(slot)||selected.size<limit)selected.set(slot,item)
    },
    has:item=>selected.get(item.pickupSlot??item.id)===item,
    lines:()=>items.filter(item=>selected.get(item.pickupSlot??item.id)===item),
    clear:()=>selected.clear()
  }
}

export function fillPickupTablet({config,owner,screen,content,tabs,summary,cta,close,action,el}){
  const note=el('style',`
.river-pad.pickup .pad-status{padding:8px 19px 0}
.river-pad.pickup .pad-header{gap:8px;padding:9px 18px 14px}
.river-pad.pickup .pad-header h2{font-weight:500;letter-spacing:.035em}
.river-pad.pickup .pad-tabs{gap:4px;overflow-x:auto;scrollbar-width:thin}
.river-pad.pickup .pad-tabs button{padding:6px 12px}
.river-pad.pickup .pad-tabs .to-go{margin-left:auto;border:1px solid #a1865b;color:#764323}
.river-pad.pickup .pad-tabs .to-go[aria-pressed=true]{background:#8d492b;color:#fff1d9}
.river-pad.pickup .pad-row{grid-template-columns:minmax(90px,33%) minmax(0,1fr);gap:12px;min-height:106px}
.river-pad.pickup .pad-photo img{height:100px;object-fit:cover}
.river-pad.pickup .pad-row h3{line-height:1.42;overflow-wrap:anywhere}
.river-pad.pickup .pad-row p{font-size:12px;line-height:1.5;margin:0}
.river-pad.pickup .pad-choice{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:106px}
.river-pad.pickup .pad-choice[aria-pressed=true] .pad-price{color:#fff4d8}
.river-pad.pickup .pad-footer{gap:8px;flex-wrap:nowrap}
.river-pad.pickup .pad-footer p{flex:1;overflow-wrap:anywhere}
.river-pad.pickup .pad-cta{padding:10px 15px;font-size:14px}
.river-pad.pickup .order-summary{margin:6px auto;max-width:530px;background:#fffcf2;border:1px solid #e0d7bf;border-radius:12px;padding:18px 6%}
.river-pad.pickup .order-summary h3{font:600 21px/1.35 "Microsoft YaHei",sans-serif;margin:0 0 13px;color:#1a4839}
.river-pad.pickup .order-summary div{display:flex;gap:10px;justify-content:space-between;align-items:center;padding:12px 0;line-height:1.5;font-size:15px}
.river-pad.pickup .order-summary label{display:flex;align-items:center;cursor:pointer;color:#1f5c4a;padding:8px 0 16px;font-size:14px}
.river-pad.pickup .order-summary input{width:18px;height:18px;accent-color:#245544}
.river-pad.pickup .order-summary .total{border-top:1px dashed #cbb998;font-size:18px;font-weight:700}
.river-pad.pickup .order-summary small{display:block;overflow-wrap:anywhere;font-size:13px;line-height:1.8;color:#6e5743}
.river-pad.pickup .order-summary button{margin-top:15px;color:#1a4839;padding:7px 13px;border:1px solid #b9c6b3;border-radius:7px}
.river-pad.pickup .pad-large .pad-back{align-self:flex-start;position:sticky;top:0;background:#fffcf2}
@media(max-width:690px){
 .river-pad.pickup .pad-tabs{padding:6px;gap:2px}
 .river-pad.pickup .pad-tabs button{padding:7px 9px;font-size:13px}
 .river-pad.pickup .pad-header{padding:7px 10px 10px}
 .river-pad.pickup .pad-header p{font-size:11px;line-height:1.5;margin:4px 0 0;letter-spacing:0}
 .river-pad.pickup .pad-row{gap:8px}
 .river-pad.pickup .pad-footer{display:grid;grid-template-columns:1fr auto;gap:6px}
 .river-pad.pickup .pad-footer p{font-size:11px}
 .river-pad.pickup .pad-cta{padding:10px 9px;font-size:13px}
}
@media(max-width:420px){
 .river-pad.pickup .pad-tabs button{padding:7px 6px;font-size:12px}
 .river-pad.pickup .pad-row h3{font-size:14px}
 .river-pad.pickup .pad-footer{display:flex;flex-direction:column;align-items:stretch}
 .river-pad.pickup .pad-footer p{line-height:1.3}
}
@media(max-height:480px){
 .river-pad.pickup .pad-status{display:none}
 .river-pad.pickup .pad-header{padding:5px 10px}
 .river-pad.pickup .pad-header h2{font-size:18px}
 .river-pad.pickup .pad-header p{display:none}
 .river-pad.pickup .pad-tabs{padding:3px 6px}
 .river-pad.pickup .pad-footer{padding:4px 8px 12px}
}
`)
  screen.classList.add('pickup')
  screen.append(note)
  const {items}=config,basket=pickupBasket(items)
  const groups=[...new Set(items.map(item=>item.group))]
  let ticket=null
  let current=null,extra=false,takeaway=false,submitted=false,notice='',detail=null,review=false,loading=true,balance=0
  const available=()=>Math.max(0,config.capacity?.()??items.length)
  const limit=()=>takeaway?Math.min(1,available()):available()
  const categoryButtons=new Map()
  for(const tag of [null,...groups]){
    const button=action(tag??'全部',()=>{
      current=tag;detail=null;notice='';render()
    })
    categoryButtons.set(tag,button);tabs.append(button)
  }
  const toggle=action('外带',()=>{
    if(submitted)return
    takeaway=!takeaway;extra=false
    basket.clear();detail=null;current=null;notice=''
    render()
  },'to-go')
  tabs.append(toggle)
  function refresh(){
    if(ticket){
      cta.disabled=loading||submitted
      cta.textContent=submitted?'正在出餐…':'重试出餐'
      summary.textContent=notice||'该笔订单已付款，重试不会再次扣款。'
      return
    }
    const selected=basket.lines(),limitNow=limit()
    for(const row of content.querySelectorAll('[data-choice]')){
      const item=items.find(i=>i.id===row.dataset.choice),checked=basket.has(item)
      row.setAttribute('aria-pressed',String(checked))
      row.children[1].textContent=item.unavailable||(checked?'✓ 已选':takeaway?'装袋':'选取')
      row.closest('.pad-row').classList.toggle('active',checked)
      row.disabled=loading||!limitNow||!!item.unavailable||submitted
    }
    const sum=selected.reduce((s,item)=>s+item.priceJPY,0)
    const caption=selected.map(item=>item.label).join(' ＋ ')
    cta.disabled=loading||submitted||!selected.length||selected.length>limitNow||selected.some(item=>item.unavailable)||(review&&sum>balance)
    cta.textContent=submitted?'支付中…':(review?'确认支付':'去结账')+(selected.length?'　¥'+sum:'')
    summary.textContent=notice||(loading?'正在读取游戏钱包…':!limitNow?'上一单还没结束，请先取餐并享用。':
      review?(sum>balance?'余额不足，请修改订单。':'确认后从游戏钱包扣款。'):
      caption||(takeaway?'外带可选一件，付款后放入背包。':'堂食可选一杯饮品和一份甜点。'))
    for(const control of content.querySelectorAll('.order-summary input,.order-summary button'))control.disabled=submitted
    for(const button of tabs.querySelectorAll('button'))button.disabled=submitted||loading
  }
  function receipt(){
    const sheet=el('div',null,'order-summary'),lines=basket.lines()
    sheet.append(el('h3',takeaway?'外带结账':'堂食结账'))
    function row(label,n,style){
      const line=el('div',null,style)
      line.append(el('span',label),el('strong','¥'+n))
      sheet.append(line)
    }
    const sum=lines.reduce((n,item)=>n+item.priceJPY,0)
    for(const item of lines)row(item.label+' × 1',item.priceJPY)
    if(!takeaway&&config.complimentary){
      const choice=el('label'),box=el('input')
      box.type='checkbox';box.checked=extra
      box.addEventListener('change',()=>{extra=box.checked})
      choice.append(box,'　'+config.complimentary+'　¥0')
      sheet.append(choice)
    }
    row('合计',sum,'total')
    sheet.append(el('small','钱包余额 ¥'+balance+(balance>=sum?'　付款后 ¥'+(balance-sum):'　余额不足')),
      el('small',takeaway?'付款后装入背包，可在手机中查看。':'可先入座，做好后自动上桌。也可以在吧台取餐。'),
      action('‹ 修改订单',()=>{if(!submitted){review=false;notice='';render()}}))
    content.append(sheet)
  }
  function paidOrder(){
    const {receipt,extra}=ticket
    const sheet=el('div',null,'order-summary')
    sheet.append(el('h3','已付款 · 待出餐'))
    for(const item of receipt.items){
      const line=el('div')
      line.append(el('span',item.name+' × '+item.quantity),el('strong','¥'+item.price*item.quantity))
      sheet.append(line)
    }
    if(extra&&config.complimentary)sheet.append(el('small',config.complimentary+'　¥0'))
    sheet.append(el('div','已付 ¥'+receipt.total,'total'),el('small','订单号 '+receipt.requestId))
    content.append(sheet)
  }
  async function loadPrices(){
    loading=true;refresh()
    try{
      const current=await config.prices()
      if(owner?.aborted)return
      ticket=current.ticket??null
      if(ticket){loading=false;render();return}
      balance=current.balance
      current.list.forEach(({open,stock,price},i)=>{
        items[i].priceJPY=price
        items[i].unavailable=!open?'休息中':stock===0?'售完':''
        if(items[i].unavailable&&basket.has(items[i]))basket.toggle(items[i],limit())
      })
      loading=false
    }catch(error){notice=error.message+'，请关闭平板后重试。'}
    render()
  }
  function picture(item){
    const img=el('img');img.src=item.image;img.alt=item.label;img.decoding='async'
    return img
  }
  function render(){
    for(const [tag,button] of categoryButtons)button.setAttribute('aria-pressed',String(tag===current))
    toggle.setAttribute('aria-pressed',String(takeaway))
    toggle.textContent=takeaway?'回堂食':'外带'
    content.replaceChildren();content.scrollTop=0
    tabs.hidden=review||!!ticket
    if(ticket)paidOrder()
    else if(review)receipt()
    else if(detail){
      const {item,scroll}=detail
      const panel=el('div',null,'pad-large')
      const back=action('‹ 返回菜单',()=>{
        detail=null;render();content.scrollTop=scroll
        const shot=[...content.querySelectorAll('.pad-photo')].find(s=>s.querySelector('img').alt===item.label)
        shot?.focus({preventScroll:true})
      },'pad-back')
      panel.append(back,picture(item),el('strong',item.label+' · ¥'+item.priceJPY),el('small',item.detail??''))
      content.append(panel)
      back.focus({preventScroll:true})
    }else{
      const list=el('div',null,'pad-list')
      for(const item of items){
        if(current!==null&&item.group!==current)continue
        const row=el('article',null,'pad-row')
        const shot=action('',()=>{detail={item,scroll:content.scrollTop};render()},'pad-photo')
        shot.append(picture(item))
        shot.setAttribute('aria-label','查看'+item.label+'实物图')
        const info=el('div')
        const pick=action('',()=>{
          if(takeaway&&!basket.has(item))basket.clear()
          basket.toggle(item,limit());notice='';refresh()
        },'pad-choice')
        pick.dataset.choice=item.id
        pick.setAttribute('aria-label',item.label)
        pick.append(el('span','¥'+item.priceJPY,'pad-price'),el('span','选取'))
        info.append(el('h3',item.label),el('p',item.detail??''),pick)
        row.append(shot,info)
        list.append(row)
      }
      content.append(list)
    }
    refresh()
  }
  cta.addEventListener('click',async()=>{
    if(loading||submitted||owner?.aborted||!screen.isConnected||screen.closest('[data-motion="closing"]'))return
    const lines=basket.lines()
    if(!ticket){
      if(!lines.length||lines.length>limit()){refresh();return}
      if(!review){review=true;notice='';render();return}
    }
    submitted=true;refresh()
    try{
      if(ticket)await config.retryPickup(ticket.requestId)
      else await config.pay(lines,takeaway,extra)
      if(screen.isConnected&&!owner?.aborted)close()
    }catch(error){
      if(!screen.isConnected||owner?.aborted)return
      submitted=false;review=false;notice=error.message
      await loadPrices()
    }
  })
  render();loadPrices()
  return screen
}
