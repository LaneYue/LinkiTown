import * as T from 'three'
import {makeGoods} from './goods.js'
import {makeBakery} from './bakery.js'
import {makeDeli} from './deli.js'
import {makeHotFood} from './hot-food.js'
import {hotCounter} from './hot-counter.js'
import {arrangeShelves,shelfDisplay} from './shelves.js'
import {makeNightClerk} from './chisa.js'
import {makeSound} from './sound.js'
import {voice} from './voice.js'
import {greeting} from './greeting.js'
import {makeRegister} from './register.js'

const {PI:pi,sin,cos}=Math,H=pi/2,V=T.Vector3
const ink=0x253048,latte=0xfbe5af,oak=0xb76c43,cyan=0x20c8ba
const navy='#15365e',milk='#fff6df'
export function openStore({town,local,box,fixtures,cyl,rod,panel,shade,glow,texture,rect,disc,text,label,logo,ads,profile}){
  const goods={...makeGoods(),...makeBakery(),...makeDeli()},stock=[]
  const menu=makeHotFood()
  const offers=Object.values({...goods,...menu}).flat().map(({sku,name,price,category})=>{
    if(category==='daily')return {id:sku,name,price,category:'goods'}
    const drink=category==='drink' || category==='coffee'
    return {id:sku,name,price,category:drink?'drink':'food',effects:drink?{stamina:15}:{satiety:20}}
  })
  let trade
  const audio=makeSound(),clerk=makeNightClerk(updateBadge)

  town.add(clerk.root)
  const tag=new Map()
  function price(product){
    if(!tag.has(product)){
      tag.set(product,texture(256,94,c=>{
        rect(c,milk,0,0,256,94);rect(c,'#f5663d',0,0,11,94)
        text(c,product.name,132,22,25,navy)
        text(c,'¥'+product.price,133,66,53,'#aa2939')
        for(let i=0;i<8;i++)rect(c,navy,19+i*4,47,1+i%2,36)
      }))
    }
    return tag.get(product)
  }
  const batches=new Map(),hidden=new T.Matrix4().makeScale(0,0,0)
  function instance(key,mesh,matrix){
    if(!batches.has(key))batches.set(key,{mesh,slots:[]})
    const batch=batches.get(key)
    const index=batch.slots.push(matrix)-1
    return visible=>{
      batch.draw.setMatrixAt(index,visible?matrix:hidden)
      batch.draw.instanceMatrix.needsUpdate=true
    }
  }
  function put(product,x,y,z,a=0,chiller=null){
    const obj=product.model.clone()
    obj.position.set(x,y,z)
    obj.rotation.y=a
    // Keep a pickable copy at its actual location, batch identical shelf packages for rendering.
    const bounds=new T.Box3().setFromObject(obj),center=bounds.getCenter(new V())
    const slots=obj.children.map(m=>instance(m.geometry,m,m.matrixWorld))
    const i=stock.length
    stock.push({product,obj,bounds,center,front:new V(sin(a),0,cos(a)),chiller,
      show(visible){obj.visible=visible;shelves.show(i,visible);for(const change of slots)change(visible)}
    })
  }
  const tagPlane=new T.PlaneGeometry(1,1)
  function shelfPrice(product,x,y,z,a,w){
    if(!batches.has(product)){
      const mesh=new T.Mesh(tagPlane,new T.MeshBasicMaterial({map:price(product)}))
      batches.set(product,{mesh,slots:[]})
    }
    const matrix=new T.Matrix4().makeRotationY(a).scale(new V(w,w*.367,1)).setPosition(x,y,z)
    batches.get(product).slots.push(matrix)
  }
  const slideDoors=arrangeShelves({goods,put,shelfPrice,town,local,box,panel,shade,glow,texture,rect,disc,text,logo})
  const candy=goods.sweet.find(p=>p.name==='星花糖')
  console.assert(candy && Object.values(goods).flat().every(p=>stock.some(s=>s.product===p)),'Missing stock')

  // The counter, its customer display and the preparation area.
  const walnut=0x743e34,sea=0x174c57
  box(1.367,1.727,-3.157,2.56,2.91,.135,sea,true)
  for(let j=0;j<21;j++)box(.193+j*.117,1.565,-3.077,.079,2.535,.045,0x255561)
  box(1.36,2.68,-2.994,2.604,.67,.139,walnut,true)
  for(let i=0;i<3;i++){
    const menuBoard=texture(480,340,(c,w,h)=>{
      const bg=['#144950','#aa4434','#266583'][i]
      rect(c,milk,0,0,w,h);rect(c,bg,7,7,w-14,h-14)
      text(c,['月見珈琲','だし香る おでん','夜のごほうび'][i],240,54,45,milk)
      if(i===1){
        disc(c,'#ffe2a8',86,200,65);disc(c,'#883721',86,200,58)
        disc(c,'#fff0b5',68,177,27);disc(c,'#ffe4ac',107,217,23);disc(c,'#f28e2c',107,217,13)
        rect(c,'#da773e',50,219,35,16)
        for(const x of [69,89,111])rect(c,'#fcc998',x,105,4,21)
        text(c,'あつあつ',86,283,23,milk)
      }else c.drawImage(ads[i===0?1:2].image,20,100,132,196)
      const items=[menu.coffee,menu.oden,[goods.rice[0],candy,goods.sweet[4]]][i]
      items.forEach(({name,price},k)=>{
        text(c,name,260,126+k*66,Math.min(29,169/name.length),milk)
        text(c,'¥'+price,401,126+k*66,30,'#ffdc7a')
        rect(c,'#ffffff83',174,151+k*66,263,2)
      })
    })
    panel(menuBoard,.504+i*.854,2.68,-2.919,.833,.596)
  }
  const clock=texture(384,384,c=>{
    c.clearRect(0,0,384,384)
    for(const [r,fill] of [[191,navy],[182,'#cd965d'],[169,milk]])disc(c,fill,192,192,r)
    for(let i=0;i<60;i++){
      const a=i*pi/30
      disc(c,navy,192+151*sin(a),192-151*cos(a),i%5?1.8:5)
      if(!(i%5))text(c,i===0?'12':String(i/5),192+119*sin(a),192-119*cos(a),29,navy)
    }
    text(c,'TSUKIMI',192,241,17,navy)
    disc(c,'#b13522',192,192,11)
  })
  const clockFace=panel(clock,1.926,2.01,-2.994,.446,.446)
  clockFace.material.alphaTest=.6
  const handsOfClock=[.105,.139,.164].map((length,i)=>{
    const hand=new T.Mesh(new T.BoxGeometry(i===2?.004:.011,length,.005).translate(0,length/2,0),
      new T.MeshBasicMaterial({color:i===2?0xc13730:ink}))
    hand.position.set(1.926,2.01,-2.986+.006*i)
    town.add(hand)
    return hand
  })
  for(let i=0;i<2;i++){
    const x=.403+i*.21
    const note=label(i?'雨の日':'新商品',i?'#fdc0a1':'#ffe78a',navy,3)
    panel(note,x,2.173-i*.06,-3.02,.19,.117).rotation.z=i?.126:-.11
    rod(x,2.223-i*.06,-3.018,x,2.223-i*.06,-3.008,.011,0xe34350)
  }
  box(1.37,.829,-2.887,2.51,1.099,.37,oak,true)
  box(1.37,1.368,-2.887,2.578,.084,.471,latte,true)
  for(let j=0;j<4;j++){
    box(.47+.595*j,.818,-2.682,.56,1,.041,walnut,true)
    box(.47+.595*j,1.22,-2.648,.214,.031,.027,latte)
  }
  // Microwave
  box(.548,1.562,-2.802,.504,.304,.386,0xeee0c9,true)
  box(.499,1.562,-2.603,.359,.25,.021,ink,true)
  box(.723,1.55,-2.593,.067,.112,.026,sea)
  for(let i=0;i<9;i++)box(.697+i%3*.026,1.58-Math.floor(i/3)*.03,-2.576,.019,.016,.01,i===8?0xeb6861:latte)
  box(.644,1.562,-2.573,.016,.229,.045,0xcbc2ac,true)
  for(let i=0;i<14;i++)box(.483,1.455+i*.016,-2.589,.303,.004,.005,0x3f4559)
  panel(label('00 00','#1d3650','#9cffe6',3),.73,1.655,-2.594,.089,.039)
  const heatLamp=glow(.483,1.56,-2.542,.78,.55,0xff9023,0)
  box(1.34,.758,-1.553,2.46,.97,.734,walnut,true)
  for(let j=0;j<26;j++)box(.17+j*.0938,.78,-1.17,.08,.886,.048,oak)
  box(1.34,1.259,-1.553,2.537,.102,.826,latte,true)
  // Countertop nosing, recessed kick and brushed guards around the fluted panels.
  const trimFront=-1.129
  box(1.34,1.259,trimFront-.007,2.537,.069,.014,0xc59258)
  box(1.34,1.214,-1.136,2.538,.021,.015,0x6a4636)
  box(1.34,.348,-1.145,2.45,.138,.043,ink)
  box(1.34,.423,-1.126,2.46,.026,.018,0xb4b5a9)
  for(const x of [.127,2.553]){
    box(x,.793,-1.141,.059,.83,.062,walnut)
    box(x,.793,-1.106,.021,.83,.012,0xe4b16a)
  }
  for(let i=0;i<8;i++)box(.107,.787,-1.222-i*.093,.031,.708,.078,oak)
  box(1.31,.868,-1.142,1.391,.283,.006,0xe7bc74)
  for(const [x,z,w,d] of [[1.755,-1.60,.78,.61],[2.29,-1.63,.968,.927]])shade(x,1.311,z,w,d,.8)
  box(1.34,1.156,-1.137,2.486,.067,.027,cyan)
  panel(label('月見マート    24 H','#134a58','#ffffe7',8),1.31,.868,-1.138,1.336,.241)
  shade(1.27,.276,-1.37,3.94,1.82)
  box(.185,.88,-2.499,.091,1.202,1.119,sea,true)
  const slip=texture(360,640,()=>{})
  const {till,update:updateRegister}=makeRegister({town,texture,shade,glow,rect,text,logo,slip})
  // A physical nameplate sits on the customer side of the scanner.
  function drawBadge(c){
    rect(c,'#dba45f',0,0,560,150)
    rect(c,'#13394b',5,5,550,140)
    rect(c,'#1da698',9,121,542,18)
    logo(c,72,65,49)
    text(c,clerk.name,260,69,77,milk)
    text(c,'夜 勤',458,62,38,'#ffdd97')
    rect(c,'#ffdd97',376,28,2,73)
  }
  const badge=texture(560,150,drawBadge)
  function updateBadge(name){
    clerk.name=name
    drawBadge(badge.image.getContext('2d'))
    badge.needsUpdate=true
  }
  box(1.221,1.315,-1.261,.197,.01,.058,walnut,true)
  panel(badge,1.221,1.344,-1.248,.19,.051,0,1,-.32)
  const handShadows=[-1,1].map(side=>shade(1.19+side*.145,1.312,-1.853,.271,.17,.5))
  // Counter candy, hot soup, coffee and a stack of takeaway cups
  put(candy,.894,1.312,-1.467,-.16)
  const shelves=shelfDisplay(stock)
  town.add(shelves.root)
  for(const batch of batches.values()){
    const {mesh,slots}=batch
    const draw=batch.draw=new T.InstancedMesh(mesh.geometry,mesh.material,slots.length)
    slots.forEach((matrix,i)=>draw.setMatrixAt(i,matrix))
    shelves.near.add(draw)
  }
  const displayCandy=stock.at(-1).obj
  const candyShadow=shade(.894,1.311,-1.467,.192,.105,.72)
  panel(price(candy),.894,1.255,trimFront+.002,.118,.044)
  const counter=hotCounter({town,box,cyl,rod,panel,glow,texture,rect,disc,text,logo,menu})
  for(let i=0;i<3;i++){
    const x=2.125+.12*i,n=[9,14,6][i],height=.115+.014*n
    cyl(x,1.41+height/2,-2.797,.044,height,latte)
    for(let j=0;j<=n;j++)cyl(x,1.525+.014*j,-2.797,.047,.006,0xfffaf0)
    cyl(x,1.525+.014*n,-2.797,.04,.007,oak)
  }

  // One-off magazine covers, facing the street.
  const books=['旅 日 和','夜行列車','ねこ日記','街と人','おやつ','週刊 星','お弁当','喫茶店'].map((title,i)=>
    texture(250,360,c=>{
      const bg=['#228d90','#365494','#ad5744','#2d5949','#af567d','#594776','#a2482b','#91494a'][i]
      rect(c,milk,0,0,250,360);rect(c,bg,8,8,234,342)
      text(c,title,125,52,48,milk)
      text(c,'N° '+(20+i)+'     /     TSUKIMI',125,91,15,'#ffd994')
      if(i<4){
        disc(c,'#ffdd95',149,163,53)
        for(let j=0;j<11;j++){
          const h=39+Math.sin(j*4+i)*25
          rect(c,navy,13+20*j,259-h,23,h)
          for(let k=0;k<h-10;k+=11)rect(c,milk,19+20*j,251-k,7,5)
        }
      }else c.drawImage(ads[(i+2)%4].image,30,103,199,151,36,106,178,148)
      text(c,'夏の特別号',125,288,27,milk);rect(c,milk,24,319,202,4)
    }))
  // A stepped base, side cheeks and front lips support both magazine rows.
  box(1.51,.321,.204,1.975,.094,.293,ink,true)
  for(const x of [.515,2.505])box(x,.493,.202,.024,.436,.268,oak,true)
  box(1.51,.51,.137,1.974,.187,.049,oak,true)
  for(let i=0;i<2;i++){
    box(1.51,.398+i*.217,.251-i*.081,1.974,.067,.199,walnut,true)
    box(1.51,.445+i*.217,.347-i*.066,1.974,.032,.014,latte)
    for(let j=0;j<8;j++){
      const x=.684+j*.236,z=.307-i*.066
      panel(books[(i+j)%8],x,.579+i*.217,z,.217,.311,0,1,-.19)
      panel(books[(i+j+2)%8],x,.579+i*.217,z-.038,.217,.311,pi,1,.19)
    }
  }

  // The bag, receipt and product in hand are foreground geometry.
  const foreground=new T.Scene(),hands=new T.PerspectiveCamera(48,1,.01,4)
  const carry=new T.Group(),focus=new T.Group(),basket=new T.Group(),bag=new T.Group()
  foreground.add(carry,focus)
  carry.add(basket,bag)
  function piece(group,x,y,z,w,h,d,color){
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color}))
    m.position.set(x,y,z)
    group.add(m)
    return m
  }
  function print(group,map,x,y,z,w,h){
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
    m.position.set(x,y,z);group.add(m)
    return m
  }
  for(const s of [-1,1]){
    piece(basket,s*.219,.068,0,.012,.128,.286,0x09606b)
    for(let i=0;i<17;i++)piece(basket,i*.026-.208,.069,s*.139,.012,.124,.009,0x12ae9d)
    piece(basket,0,.128,.139*s,.463,.025,.022,0xa2ffdb)
    piece(basket,0,.11,.139*s,.45,.014,.015,0x16877c)
    piece(basket,s*.219,.128,0,.022,.025,.279,0x44c6b2)
    const handle=new T.Mesh(new T.TorusGeometry(.079,.008,7,26,pi),new T.MeshBasicMaterial({color:0xb98456}))
    handle.position.set(0,.33,.063*s);bag.add(handle)
    piece(bag,s*.14,.164,0,.033,.33,.13,oak)
  }
  piece(basket,0,0,0,.449,.026,.294,0x116c70)
  piece(bag,0,.16,0,.295,.329,.156,0xf2c485)
  const stamp=texture(348,256,c=>{
    rect(c,'#f2c485',0,0,348,256);logo(c,174,90,80)
    text(c,'月見マート',174,214,46,navy)
  })
  print(bag,stamp,0,.18,.079,.252,.185)
  const ticket=print(bag,slip,.084,.301,.083,.126,.224)
  ticket.rotation.z=-.093
  let printedAt=-Infinity,printing=false
  const items=new T.Group()
  basket.add(items)
  const tagCard=print(foreground,price(candy),0,-.279,-1,.245,.089)
  const veil=new T.Mesh(new T.PlaneGeometry(9,5),new T.MeshBasicMaterial({color:0x091530,transparent:true,opacity:.64,depthWrite:false}))
  veil.position.z=-2.5;veil.renderOrder=-1
  foreground.add(veil)
  const subs=document.createElement('div')
  subs.id='sub';subs.setAttribute('role','status')
  document.body.appendChild(subs)
  let {visits,star,metChisa}=profile.history
  let subtitles=true
  function remember(){
    profile.remember({visits,star,metChisa})
  }
  const dialogue={
    intro:'晚上好，我是值夜班的千咲。雨还没停呢。',
    hello:'欢迎光临。雨这么大，辛苦了。',back:'你回来啦。今天也下雨呢。',
    star:'给你留了一盒星花糖。',candy:'这种糖，吃起来像夏日祭的味道。',
    wait:'等雨停了再走吧。慢慢逛。',coffee:'咖啡这就给你冲。',heat:'我来帮你热一下便当。',
    thanks:'谢谢惠顾。路滑，慢点走哦。',bye:'别忘了带伞。',chat:'晚上好。夜里的便利店，真安静啊。',
    note:'今晚，说不定能看见流星哦。',scan:'好，我来结账。'
  }
  let now=0,line='',mouthUntil=0,captionUntil=0,dragHintShown=false
  function announce(message){
    line=''
    subs.textContent=message
    captionUntil=now+3.6
  }
  function explainDrag(){
    if(dragHintShown || (line && now<captionUntil))return
    dragHintShown=true
    subs.textContent='鼠标未锁定。单击空处重试，或按住左键拖动环顾。'
    captionUntil=now+4
  }
  function say(id){
    line=id
    const start=now
    mouthUntil=now+2.4
    captionUntil=now+3.46
    subs.textContent=dialogue[id]
    audio.speak(id==='intro'?greeting:voice[id]).then(duration=>{
      if(id===line && duration){
        mouthUntil=start+duration
        captionUntil=Math.max(start+3.3,mouthUntil+.48)
      }
    }).catch(()=>{})
  }
  let selected=null,payment=null,bagged=false,showBasket=false,basketReady=false
  let heating=0,entered=0,wasInside=false,spoken=0,chat=0,doorOpen=false
  const cart=[],sold=[]
  function fillBasket(){
    // New clones have no camera-space matrix until the next foreground draw.
    basketReady=false
    items.clear()
    // Pack real-size items into the 42 × 26 cm interior. Keep trays flat.
    const rows=[]
    const products=cart.slice(-6).map(s=>s.product).sort((a,b)=>b.size.z-a.size.z)
    for(const p of products){
      const turn=p.category==='bento'
      const width=turn?p.size.z:p.size.x,depth=turn?p.size.x:p.size.z
      let row=rows.find(r=>r.width+width+.004<=.418)
      if(!row){
        row={width:0,depth:0,height:0,parts:[]}
        rows.push(row)
      }
      const m=p.model.clone()
      if(turn)m.rotation.y=H
      row.parts.push({m,x:row.width+width*.5})
      row.width+=width+.004
      row.height=Math.max(row.height,p.size.y)
      row.depth=Math.max(row.depth,depth)
    }
    let floor=.014
    while(rows.length){
      const layer=[]
      let depth=0
      while(rows.length && (!layer.length || depth+rows[0].depth<=.26)){
        const row=rows.shift()
        layer.push(row)
        depth+=row.depth+.004
      }
      let z=-depth*.5
      for(const row of layer){
        for(const {m,x} of row.parts){
          m.position.set(x-row.width*.5+.002,floor,z+row.depth*.5+.002)
          items.add(m)
        }
        z+=row.depth+.004
      }
      floor+=Math.max(...layer.map(r=>r.height))
    }
    till(cart)
    printedAt=-Infinity
  }
  function inspect(s){
    selected=s
    s.show(false)
    const model=s.product.model.clone()
    const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new V())
    model.position.copy(bounds.getCenter(new V())).negate()
    focus.add(model)
    const tilt={bento:.99,pasta:.99,salad:.83,dessert:.36,oden:.85,coffee:.51}
    focus.rotation.set(tilt[s.product.category]??.12,-.16,0,'YXZ')
    // Keep the size difference visible even in close-up, within the viewing area.
    const length=Math.max(size.x,size.y,size.z)
    const viewSize=T.MathUtils.clamp(length*2.84,.28,.44)
    focus.scale.setScalar(viewSize/length)
    tagCard.position.y=-viewSize*.5-.061
    tagCard.material.map=price(s.product)
    if(s.chiller)s.chiller.last=now
    audio.play('pick')
    if(s.product===candy)say('candy')
    showBasket=false
  }
  function release(keep){
    if(selected){
      selected.show(!keep)
      if(keep){
        cart.push(selected)
        bagged=false
        fillBasket()
      }
      selected=null
      focus.clear()
      audio.play(keep?'basket':'pick')
    }else if(cart.length && !payment){
        cart.pop().show(true)
      fillBasket();audio.play('pick')
    }else showBasket=false
  }
  function receipt(sum){
    const c=slip.image.getContext('2d')
    rect(c,'#fffef1',0,0,360,640)
    text(c,'月見マート',180,49,45,navy)
    text(c,'レシート   ・   月見坂店',180,99,23,navy)
    rect(c,navy,18,134,324,2)
    cart.slice(0,8).forEach(({product:p},i)=>{
      text(c,p.name,121,165+i*39,22,navy)
      text(c,'¥'+p.price,288,165+i*39,25,navy)
    })
    if(cart.length>8)text(c,'ほか '+(cart.length-8)+' 品',170,477,21,navy)
    const divider=146+Math.min(cart.length,9)*39
    rect(c,navy,18,divider,324,3)
    console.assert(sum>0 && Number.isSafeInteger(sum) && payment.index===cart.length,'Invalid receipt')
    text(c,'合計   ¥ '+sum,180,divider+37,38,navy)
    for(let j=0;j<64;j++)rect(c,navy,54+j*4,divider+72,1+(j*sum%3),46)
    // Crop the unused rows on the same paper texture in the printer and bag.
    slip.repeat.y=(divider+143)/640
    slip.offset.y=1-slip.repeat.y
    ticket.scale.y=slip.repeat.y
    slip.needsUpdate=true
    printedAt=now
    till(cart,true)
    if(cart.some(s=>s.product===candy))star=true
    remember()
    sold.push(...cart.splice(0).filter(s=>!s.service))
    payment=null
    audio.play('print');say('thanks')
    bagged=showBasket=true
    spoken=now+3.82
  }
  function checkout(heat){
    payment={next:now+.27,index:0,heat:heat && cart.some(s=>s.product.category==='bento'),
      coffeeAnnounced:false,moving:null}
    till()
    showBasket=false
    say('scan')
  }
  async function settle(order){
    order.submitting=true
    const lines=cart.map(({product})=>({sku:product.sku,quantity:1}))
    let sale
    try{
      sale=await trade.buy('tsukimi',lines)
    }catch(error){
      if(payment!==order)return
      payment=null
      fillBasket()
      announce(error.message)
      return
    }
    // Leaving the store can replace the basket while a transaction is in flight.
    if(payment===order)receipt(sale.total)
  }
  function scanCart(){
    if(!payment || payment.submitting)return 0
    const o=payment
    if(now>=o.next){
      if(o.moving){town.remove(o.moving);o.moving=null}
      counter.clear()
      if(o.index<cart.length){
        const order=cart[o.index],product=order.product
        if(order.service){
          // Hot orders are entered on the till, not passed through the barcode scanner.
          if(product.category==='coffee' && !o.coffeeAnnounced){
            if(now<mouthUntil){o.next=mouthUntil+.04;return 0}
            say('coffee')
            o.coffeeAnnounced=true
          }
          o.index++
          till(cart.slice(0,o.index))
          audio.play(product.category)
          o.next=now+counter.start(order,now)
          return 0
        }
        o.index++
        o.moving=product.model.clone()
        town.add(o.moving)
        const bounds=new T.Box3().setFromObject(o.moving)
        o.size=bounds.getSize(new V())
        o.floor=bounds.min.y
        o.beep=false
        o.next=now+.94
      }else if(now<mouthUntil){
        o.next=mouthUntil+.06
      }else if(o.heat){
        say('heat');audio.play('heat')
        o.heat=false;heating=o.next=now+2.35
      }else settle(o)
    }
    if(!o.moving)return 0
    const t=1-(o.next-now)/.94
    o.phase=t
    if(!o.beep && t>=.47){
      o.beep=true
      audio.play('scan')
      till(cart.slice(0,o.index))
    }
    const reach=T.MathUtils.smoothstep(sin(pi*t),0,.86)
    const side=T.MathUtils.smoothstep(t,.19,.81)
    const travel=Math.min(.104,.156-o.size.z/2)
    o.moving.position.set(1.092+side*.218,1.343-o.floor+.012*reach,-1.632-travel*reach)
    return reach
  }
  function chatOrPay(heat){
    if(cart.length)checkout(heat)
    else say(['chat',star?'star':'candy','wait','note'][chat++%4])
  }
  const microwave=new T.Box3(new V(.296,1.41,-2.995),new V(.8,1.714,-2.55))
  const register=new T.Box3(new V(.064,.274,-2.86),new V(1.485,2.13,-1.128))
  function toggleBasket(){
    if(payment || selected)return
    if(!cart.length){
      trade.read().then(({balance,items})=>{
        const count=Object.values(items).reduce((sum,n)=>sum+n,0)
        announce('余额 ¥'+balance+' · 随身 '+count+' 件')
      },error=>announce(error.message))
      if(!bagged)return
    }
    if(bagged)spoken=showBasket?0:Infinity
    showBasket=!showBasket
  }
  const picker=new T.Raycaster(),hits=[],relative=new V(),point=new V()
  const sight=new T.Ray(),block=new V()
  function blocked(p,to){
    const length=sight.direction.subVectors(to,p).length()
    sight.direction.normalize()
    sight.origin.copy(p)
    for(const box of fixtures){
      if(sight.intersectBox(box,block) && block.distanceTo(p)<length-.006)return true
    }
    return false
  }
  function atTill(p){
    return p.x>-.87 && p.z> -1.2 && p.z<.52
  }
  // Picking is shared by the live outline, left click, E and touch. Only test
  // triangles for packages whose actual bounding box intersects the ray.
  function pick(view,x=0,y=0){
    if(payment)return null
    if(selected)return selected
    if(basketReady && !printing && (bagged || cart.length)){
      picker.setFromCamera({x,y},hands)
      hits.length=0
      if(picker.intersectObject(bagged?bag:basket,true,hits).length)return 'basket'
      if(showBasket)return null
    }
    if(!wasInside)return null
    const p=view.position
    picker.setFromCamera({x,y},view)
    const ray=picker.ray
    let best=null,nearest=Infinity,assist=null,miss=Infinity,nearShelf=false
    for(const s of stock){
      if(!s.obj.visible)continue
      relative.subVectors(s.center,p)
      if(relative.lengthSq()>2.65**2 || relative.dot(s.front)>-.023)continue
      const depth=relative.dot(ray.direction)
      if(depth<=0 || depth>nearest+.15)continue
      const offset2=relative.lengthSq()-depth*depth
      if(offset2>.34**2)continue
      nearShelf=true
      if(offset2>.19**2)continue
      if(ray.intersectsBox(s.bounds)){
        hits.length=0
        const hit=picker.intersectObject(s.obj,true,hits)[0]
        if(hit){
          if(hit.distance<nearest && !blocked(p,hit.point)){
            nearest=hit.distance
            best=s
          }
          continue
        }
      }
      // Bridge small gaps between packages without attracting a direct hit
      // on a neighbouring item. Prefer the closest edge, then the centre.
      if(best)continue
      ray.at(depth,point)
      const gap=s.bounds.distanceToPoint(point)
      if(gap>Math.min(.038,depth*.026))continue
      const score=(gap+.15*Math.sqrt(Math.max(0,offset2)))/depth
      if(score<miss && !blocked(p,s.center)){assist=s;miss=score}
    }
    if(!best && atTill(p)){
      const order=counter.pick(ray)
      if(order)return order
    }
    if(best || assist)return best || assist
    if(atTill(p) && ray.intersectsBox(register))return ray.intersectsBox(microwave)?'heat':'till'
    return nearShelf?'shelf':null
  }
  function action(target){
    if(payment || !target)return
    if(selected){
      if(target===selected)release(true)
      return
    }
    if(target==='basket')toggleBasket()
    else if(wasInside){
      if(target==='heat' || target==='till')chatOrPay(target==='heat')
      else if(target.obj?.visible)inspect(target)
    }
  }
  function leave(){
    if(selected)release(false)
    if(payment?.moving)town.remove(payment.moving)
    if(payment || cart.length){
      payment=null
      cart.splice(0).forEach(s=>s.show(true))
      fillBasket()
    }
    heating=0
    counter.clear()
    showBasket=false
    wasInside=false
  }
  function reset(){
    leave()
    audio.stop()
    line=''
    subs.textContent=''
    subs.classList.remove('speak')
  }
  function update(t,dt,view,inside,open,rainLevel){
    now=t
    shelves.root.visible=!view||shelves.visibleFrom(view.position)
    const seconds=trade.time.seconds()
    handsOfClock[0].rotation.z=-seconds*pi/21600
    handsOfClock[1].rotation.z=-seconds*pi/1800
    handsOfClock[2].rotation.z=-Math.floor(seconds)*pi/30
    if(open && !doorOpen && view)audio.play('door')
    doorOpen=open
    const proximity=inside?T.MathUtils.clamp((view.position.z+3.1)/-2,0,1):0
    audio.update(t,inside,proximity,rainLevel)
    if(inside!==wasInside){
      if(inside){
        const firstTime=clerk.isChisa && !metChisa
        if(firstTime)metChisa=true
        visits++;remember()
        for(const s of sold)s.show(true)
        sold.length=0
        bagged=false
        till();printedAt=-Infinity
        say(firstTime?'intro':star?'star':visits>1?'back':'hello')
        entered=t
      }else{
        leave()
        if(t>mouthUntil)say('bye')
      }
      wasInside=inside
    }
    if(inside && entered && t-entered>27 && !selected && !payment && t>captionUntil){
      say('wait');entered=0
    }
    slideDoors(t,dt,view,inside)
    const scan=scanCart()
    candyShadow.visible=displayCandy.visible
    for(const shadow of handShadows){
      shadow.position.z=-1.853+.054*scan
      shadow.material.opacity=.49-.35*scan
    }
    if(bagged && t>spoken)showBasket=false
    printing=updateRegister(scan,payment?.phase??0,t-printedAt)
    heatLamp.material.opacity=t<heating?.9:0
    counter.update(t)
    subs.classList.toggle('speak',!!subs.textContent && subtitles && t<captionUntil)
    clerk.update(t,dt,inside?view.position:null,!!line && t<mouthUntil,scan,audio.speech(),line,payment)
  }
  function draw(renderer,aspect){
    basketReady=false
    if(payment || (printing && !selected) || (!selected && !bagged && !cart.length))return
    hands.aspect=aspect;hands.updateProjectionMatrix()
    const scale=Math.min(1,aspect)
    focus.visible=veil.visible=tagCard.visible=!!selected
    focus.position.set(0,.04,-1/scale)
    tagCard.position.z=-1/scale
    carry.visible=!selected
    basket.visible=!bagged;bag.visible=bagged
    const detail=showBasket && (!bagged || now<spoken)
    const angled=detail && bagged && aspect>1.15
    if(detail)carry.position.set(angled?.213*aspect:0,angled?-.309:-.17,angled?-.993:-.90/scale)
    else carry.position.set(.356*aspect,bagged?-.692:-.49,-1.18)
    carry.rotation.set(bagged?.086:detail?.73:.41,detail?.08:-.24,.032*sin(now*2))
    renderer.autoClear=false
    renderer.clearDepth()
    renderer.render(foreground,hands)
    basketReady=carry.visible
    renderer.autoClear=true
  }
  function rotate(dx,dy){
    focus.rotation.y+=dx*.011
    focus.rotation.x+=dy*.011
  }
  return {update,draw,pick,action,rotate,reset,explainDrag,announce,audio,drinks:goods.drink,offers,
    connectCheckout(checkout){trade=checkout},
    dispose(){
      reset()
      clerk.dispose?.()
      subs.remove()
    },
    heat(view){if(wasInside && !selected && atTill(view.position))action('heat')},
    get inspecting(){return selected!==null},
    mute(){audio.toggle()},
    subtitles(){subtitles=!subtitles},
    putBack(){release(false)},
    basket:toggleBasket
  }
}
