import menu from './menu.json' with {type:'json'}
// Renders of the original serving models from community/dishphotos.js.
import photos from './photos.json' with {type:'json'}
import {plateFood} from './food.js'

const byId=new Map(menu.map(item=>[item.id,item]))
const drinks=new Set(['draft_beer','highball','oolong_tea'])
const portions=id=>drinks.has(id)||id==='yaki_onigiri'?2:
  ['assorted_yakitori','chicken_shoyu_ramen','edamame'].includes(id)?3:4
const items=menu.map(({id,zh,ja,priceJPY},i)=>({
  id,label:zh,detail:ja,image:photos[id],priceJPY,group:drinks.has(id)?'饮品':i<7||id==='assorted_yakitori'?'烧鸟':'料理'
}))
// Keep each section contiguous, including the assorted skewers.
items.sort((a,b)=>['烧鸟','料理','饮品'].indexOf(a.group)-['烧鸟','料理','饮品'].indexOf(b.group))
const waitSeconds=2.5,maxDishes=4

// Click the visible tent to order for this table. The optional preview menu
// belongs to the host; ordinary v1 hosts instead reveal a small tabletop menu.
export function serve(ctx,h){
  const state=ctx.state.dining??={balance:0,sequence:0,tables:{}}
  const cards=h.menuCards??[]
  const counter=new Map(),fallback=new Map()
  const rack=h.group(h.shop,'备用餐具')
  const previews=new Map()
  let disposed=false
  // Decode only requested pictures on v1. No page access or external fetch.
  function preview(id){
    if(!previews.has(id)){
      const bytes=Uint8Array.from(atob(photos[id].split(',')[1]),ch=>ch.charCodeAt(0))
      const promise=createImageBitmap(new Blob([bytes],{type:'image/webp'}))
        .then(image=>{if(disposed){image.close();return null}return image})
        .catch(()=>null)
      previews.set(id,promise)
    }
    return previews.get(id)
  }
  function dispose(){
    disposed=true
    for(const p of previews.values())p.then(image=>image?.close())
    previews.clear()
  }
  let active=null,clock=0
  const table=c=>state.tables[c.id]??={selection:0,orders:[]}
  const remaining=c=>table(c).orders.filter(o=>!o.ready||o.left>0)
  const capacity=c=>maxDishes-remaining(c).length
  const selected=c=>menu[table(c).selection]

  // Register the actual food and glass meshes once, during createShop.
  // Each order keeps its own slot until the last bite, even for identical dishes.
  function makeSlot(c,i){
    const food=new h.T.Mesh(new h.T.PlaneGeometry(.001,.001),new h.T.MeshBasicMaterial({vertexColors:true}))
    const wall=new h.T.Mesh(new h.T.CylinderGeometry(.039,.034,.168,32,1,true),
      new h.T.MeshBasicMaterial({color:0xc9efff,opacity:.21,transparent:true,depthWrite:false,side:h.T.DoubleSide}))
    food.name=`料理 ${c.id} ${i}`
    wall.name=`杯身 ${c.id} ${i}`
    wall.position.y=.092
    rack.add(food,wall)
    const slot={food,wall,order:null,model:null}
    for(const mesh of [food,wall])ctx.interact(mesh,()=>takeBite(c,slot.order),2.85)
    return slot
  }
  function arrange(c){
    const slots=counter.get(c.id)
    const orders=table(c).orders.filter(o=>o.ready&&o.left>0)
    for(const slot of slots){
      if(slot.order&&!orders.includes(slot.order)){
        slot.model.remove()
        rack.add(slot.food,slot.wall)
        slot.order=slot.model=null
      }
    }
    const {x,y,z}=c.center,bar=c.id.startsWith('bar-')
    // Keep tall glasses behind low plates at the counter. Sort positions
    // independently of the order IDs, so a second identical dish is distinct.
    const height=o=>drinks.has(o.id)?2:o.id==='chicken_shoyu_ramen'?1:0
    const layout=bar&&orders.length>2?[...orders].sort((a,b)=>height(b)-height(a)):orders
    orders.forEach(o=>{
      const i=layout.indexOf(o)
      const slot=slots.find(s=>s.order===o)??slots.find(s=>!s.order)
      if(slot.order!==o||slot.left!==o.left){
        slot.model?.remove()
        if(!drinks.has(o.id))rack.add(slot.wall)
        slot.order=o
        slot.left=o.left
        slot.model=plateFood(h,{...byId.get(o.id),left:o.left,picked:o.picked},slot)
      }
      const {root}=slot.model
      const span=orders.length>2&&i<2?.154:.105
      const u=orders.length>1?(i%2===0?-span:span):0
      const v=orders.length>2?(i<2?-.083:.083):0
      root.position.set(x+(bar?v:u)*h.aspect,y,z+(bar?-u:v))
      root.rotation.y=bar?Math.PI/2:0
      root.scale.set(bar?1:h.aspect,1,bar?h.aspect:1).multiplyScalar(orders.length>1?.557:1.16)
    })
  }

  function order(c,cart){
    if(!Array.isArray(cart)||!cart.length)return false
    const pending=[]
    let total=0
    for(const {id,quantity} of cart){
      const item=byId.get(id)
      if(!item||!Number.isInteger(quantity)||quantity<1||pending.length+quantity>capacity(c)){
        ctx.say('桌上最多放 4 份，先享用几口，再点下一轮。')
        return false
      }
      for(let i=0;i<quantity;i++)pending.push(item)
      total+=item.priceJPY*quantity
    }
    active=c
    state.balance+=total
    table(c).orders.push(...pending.map(({id})=>({
      id,uid:++state.sequence,left:portions(id),readyAt:clock+waitSeconds,ready:false
    })))
    ctx.say(`${c.name??'本桌'}已下单 · 约 2.5 秒后自动上桌。`)
    const slip=fallback.get(c.id)
    if(slip)slip.root.visible=false
    return true
  }

  function takeBite(c,dish){
    const t=table(c)
    if(!dish?.ready||!t.orders.includes(dish)||dish.left<=0)return
    const {zh}=byId.get(dish.id),drink=drinks.has(dish.id)
    dish.left--
    if(!dish.left)t.orders=t.orders.filter(o=>o!==dish)
    arrange(c)
    ctx.say(dish.left?`${zh}还剩 ${dish.left} 口。`:
      `${zh}${drink?'喝':'吃'}完了。多谢款待！`)
    refresh(c)
  }

  function pay(c){
    if(!state.balance){ctx.say('还没有未结账的订单。');return false}
    ctx.say(`本次共计 ¥${state.balance}，已虚拟结账。多谢光临！`)
    state.balance=0
    refresh(c)
    return true
  }

  function refresh(c){
    const t=table(c),item=selected(c),ready=t.orders.find(o=>o.ready&&o.left>0)
    fallback.get(c.id)?.draw({
      id:item.id,label:item.zh,detail:item.ja,priceJPY:item.priceJPY,gap:state.balance,
      message:ready?`${byId.get(ready.id).zh} · 余 ${ready.left} 口`:t.orders.length?'备餐中 · 即将上桌':'确认后自动送到本桌'
    })
  }

  for(const c of cards){
    counter.set(c.id,Array.from({length:maxDishes},(_,i)=>makeSlot(c,i)))
    if(typeof ctx.openMenu!=='function'){
      fallback.set(c.id,makeFallback(ctx,h,c,{
        next(){const t=table(c);t.selection=(t.selection+1)%menu.length;refresh(c);ctx.say(`${selected(c).zh} · ¥${selected(c).priceJPY}`)},
        order:()=>order(c,[{id:selected(c).id,quantity:1}]),
        preview,
        pay:()=>pay(c)
      }))
    }
    const open=()=>{
      const reopen=active===c&&fallback.get(c.id)?.root.visible
      active=c
      if(typeof ctx.openMenu==='function'){
        ctx.openMenu({
          title:`お品書き · ${c.name??'月見鳥'}`,items,
          note:`约 2.5 秒上桌 · 可再点 ${capacity(c)} 份 · 待结 ¥${state.balance}`,
          capacity:()=>capacity(c),
          onSelect:id=>order(c,[{id,quantity:1}]),
          onConfirm:cart=>order(c,cart),
          onPay:()=>pay(c)
        })
      }else{
        for(const f of fallback.values())f.root.visible=false
        if(reopen){active=null;return}
        fallback.get(c.id).root.visible=true
        refresh(c)
        ctx.say(`翻开${c.name??'桌上'}的菜单。点击菜图切换菜品，上桌后直接点击餐盘或饮品。`)
      }
    }
    for(const face of c.faces)ctx.interact(face,open,2.85)
    arrange(c)
  }

  return {dispose,tick(time,eye){
    rack.visible=false
    clock=time
    if(fallback.size&&active&&(!eye||Math.hypot((eye.x-active.center.x)*h.shop.scale.x,(eye.z-active.center.z)*h.shop.scale.z)>2.9)){
      fallback.get(active.id).root.visible=false
      active=null
    }
    if(fallback.size&&!active)for(const f of fallback.values())f.root.visible=false
    for(const c of cards){
      let served=false
      for(const o of table(c).orders)if(!o.ready&&time>=o.readyAt){
        o.ready=true
        o.picked=time
        served=true
      }
      if(served){
        arrange(c)
        refresh(c)
        if(c===active)ctx.say(`${c.name??'本桌'}的料理上桌了！点击餐盘或饮品即可享用。`)
      }
      for(const slot of counter.get(c.id))slot.model?.tick(time,false)
    }
  }}
}

// This is a fold-out slip above the selected tent, not a new fixture. Mount
// every interactive Mesh at build time, then show only the activated slip.
function makeFallback(ctx,h,c,actions){
  const {shop,group,batch,board,label,host}=h
  // v1 treats even short stools as vertical ray occluders. The preview slip
  // extends toward the customer, clearing the stools without moving furniture.
  const bar=c.id.startsWith('bar-'),yaw=bar?Math.PI/2:-Math.PI/2
  const root=group(shop,`桌上翻页菜单 · ${c.id}`,bar?-.52:1.51,c.center.y+(bar?.424:.548),c.center.z)
  root.rotation.y=yaw
  let sheet
  batch(root,()=>{
    sheet=host.plane(host.texture(640,286,()=>{}),0,.142,.019,.565,.243)
    sheet.name='菜图 '+c.id
    ctx.interact(sheet,actions.next,2.85)
    const buttons=[
      ['换一道','next',-.19],['点单','order',0],['结账','pay',.19]
    ]
    for(const [name,key,x] of buttons){
      const target=board(x,-.027,.019,.176,.081,key==='order'?'#a33d29':'#35293c',(dc,w,H)=>
        label(dc,name,w/2,H/2,Math.min(w*.26,H*.59),'#ffdfaa',w*.93))
      target.name=`${name} ${c.id}`
      ctx.interact(target,actions[key],2.85)
    }
  })
  let revision=0
  function draw({id,label:name,detail,priceJPY,gap,message}){
    const map=sheet.material.map
    if(!map)return
    const dc=map.image.getContext('2d'),{width:w,height:H}=map.image
    dc.save();dc.resetTransform()
    const version=++revision
    host.paint(dc,'#ffefd4',0,0,w,H)
    host.paint(dc,'#573224',10,10,295,196)
    label(dc,name,470,58,44,'#43261d',300)
    label(dc,detail,470,114,29,'#765a43',300)
    label(dc,`¥${priceJPY}`,470,173,44,'#a23b22')
    label(dc,`${message}  /  待结 ¥${gap}`,w*.5,248,30,'#492e23',w*.95)
    if(typeof createImageBitmap==='function')actions.preview(id).then(image=>{
      if(!image||version!==revision||!root.visible)return
      dc.drawImage(image,10,16,295,184)
      map.needsUpdate=true
    })
    dc.restore()
    map.needsUpdate=true
  }
  return {root,draw}
}
