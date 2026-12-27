import * as T from 'three'
import {orderDesk} from './tablet.js'
import {mountSelfServe} from './self-serve.js'
import {buildShell} from './shell.js'
import {buildInterior} from './interior.js'
import {mountCoffeeStation} from './coffee-station.js'
import {product} from './products.js'
import {createJazz} from './jazz.js'
import {createService,menu,types,STEPS} from './service.js'
import {photos} from './photos.js'

function adjustText(sign,name,yaw=0){
  sign.name=name;sign.rotation.y=yaw;return sign
}
const paper={bg:'#eadaba',fg:'#2d453a'}
const dark={bg:'#324e40',fg:'#fff0c8'}
const items=menu.map(({id,sku,group,label,detail,priceJPY,course})=>({
  id,sku,group,label,detail,priceJPY,pickupSlot:course,image:photos[id]
}))

export function createShop(ctx){
  const block=(parent,n,dimensions,position,color,ops={})=>{
    const {surface,roughness,metalness,emissiveIntensity,...basicOps}=ops
    const mat=surface&&ctx.material
      ?ctx.material({surface,color,roughness,metalness,emissiveIntensity,...basicOps,
          castShadow:false,receiveShadow:surface!=='glass'&&surface!=='emissive'})
      :new T.MeshBasicMaterial({color,...basicOps})
    const mesh=new T.Mesh(new T.BoxGeometry(...dimensions),mat)
    mesh.position.set(...position)
    mesh.name=n
    parent.add(mesh)
    return mesh
  }
  const shell=buildShell(ctx),room=buildInterior(ctx),machine=mountCoffeeStation(ctx)
  ctx.lighting?.floorShadow?.(.012,[-5.4,-5.6,5.4,.98])
  ctx.lighting?.floorShadow?.(3.06,[-5.4,-3.04,.82,.98])
  const jazz=createJazz(),service=createService(ctx.state,ctx.storage)
  const root=ctx.root
  let floorInside=false,playerFloor=0,welcome=false,currentSeat=null,active=null,displayKey=''
  const notify=text=>ctx.say(text)
  const [x,y,z]=room.counter
  const [dx,dy,dz]=room.display

  const desk=orderDesk(root,room.counter)
  const pickupMat=block(root,'sonder-pickup-mat',[.404,.008,.35],[x-.094,y+.004,z-.23],0x5e5746,{surface:'fabric'})
  const pickupTray=new T.Group();pickupTray.name='sonder-ready-tray'
  pickupTray.position.set(x-.094,y+.013,z-.23);root.add(pickupTray)
  block(pickupTray,'low sides double-woven tray',[.38,.013,.313],[0,.008,0],0x4c3a25,{surface:'wood'})
  block(pickupTray,'natural linen lined tray',[.357,.004,.287],[0,.017,0],0xc0a682,{surface:'fabric'})
  const selfServe=mountSelfServe(ctx,startMood)
  let savingBite=false
  function serveWater(){
    const {requestId,waterLeft}=service.order
    if(waterLeft)selfServe.addWater(waterLeft,left=>{
      service.drinkWater(requestId,left)?.catch(()=>notify('柠檬水余量保存失败。'))
    })
  }
  // Read at mount. Do not acknowledge a paid ticket until the order has
  // committed to the profile's shop storage, even if the tablet was closed.
  let loadError=false
  const loaded=service.restore().then(async()=>{
    if(!ctx.signal?.aborted&&service.order){
      serveWater()
      renderService()
      if(service.order.requestId)await Promise.resolve().then(()=>ctx.confirmPickup?.(service.order.requestId)).catch(()=>{})
    }
  }).catch(()=>{loadError=true})

  const caseGroup=new T.Group();caseGroup.name='sonder-pastry-case'
  caseGroup.position.set(dx,dy,dz-.20);root.add(caseGroup)
  const glass={surface:'glass',transparent:true,opacity:.065,depthWrite:false}
  block(caseGroup,'pastry case smoked silver plinth',[.58,.026,.70],[0,.013,0],0x756754,{surface:'metal',roughness:.35})
  block(caseGroup,'glass cake counter lid',[.572,.013,.68],[0,.226,0],0xc5d7c7,glass)
  block(caseGroup,'glass cake counter aisle pane',[.012,.208,.67],[.281,.119,0],0x9dbeb4,glass)
  block(caseGroup,'glass cake counter nose',[.56,.208,.01],[0,.119,.343],0xafc8c4,glass)
  for(const a of [-1,1]) for(const b of [-1,1])
    block(caseGroup,'brass glass case post',[.012,.214,.012],[a*.274,.119,b*.334],0x938067,{surface:'metal'})
  block(caseGroup,'pastry case warm edge',[.012,.013,.68],[.278,.227,0],0xffd69c,{surface:'emissive',emissiveIntensity:.85})
  for(const [id,d] of [['fig',-.135],['citrus',.135]]){
    const sweet=product(id);sweet.scale.setScalar(.90);sweet.position.set(0,.029,d);sweet.rotation.y=Math.PI*.45;caseGroup.add(sweet)
  }
  adjustText(ctx.sign('今日のケーキ',dx+.307,dy+.067,dz-.155,.335,.107,{...paper,surface:'emissive',emissiveIntensity:.88}),'sonder-cake-menu',Math.PI/2)
  const recycle=new T.Group();recycle.name='retained table props';recycle.visible=false
  root.add(recycle)
  const cached=new Map()
  function getPiece(id,left){
    const k=id+':'+left
    if(!cached.has(k)){
      const asset=product(id,{serving:left/STEPS,coaster:false})
      recycle.add(asset)
      cached.set(k,asset)
    }
    return cached.get(k)
  }
  function sweep(host){
    for(const child of [...host.children]){
      if(!child.userData.sonderPortion)continue
      recycle.add(child)
      child.position.set(0,0,0);child.rotation.set(0,0,0)
    }
  }
  function putPiece(host,id,left,position,yaw){
    const piece=getPiece(id,left)
    piece.userData.sonderPortion=true
    host.add(piece)
    piece.position.set(...position);piece.rotation.set(0,yaw,0)
    return piece
  }
  const tableMap=new Map()
  const coaster=new T.MeshBasicMaterial({color:0xcab698})
  const hem=new T.MeshBasicMaterial({color:0xb67464})
  const stain=new T.MeshBasicMaterial({color:0x78523e,transparent:true,opacity:.23,depthWrite:false})
  const tmp=new T.Vector3()
  function getTable(seat) {
    const at=new T.Vector3(...seat.table)
    const front=new T.Vector3(seat.x-at.x,0,seat.z-at.z)
    if(front.lengthSq()<.0001)front.z=1
    front.normalize()
    const left=new T.Vector3(-front.z,0,front.x)
    const cake=at.clone().addScaledVector(left,.117)
    const drink=at.clone().addScaledVector(left,-.106).addScaledVector(front,-.036)
    const cupMat=new T.Mesh( new T.BoxGeometry(.13,.003,.13),hem )
    const cupFace=new T.Mesh(new T.BoxGeometry(.117,.003,.117),coaster)
    const ring=new T.Mesh(new T.RingGeometry(.027,.029,26,1,.12,5.10),stain)
    ring.rotation.x=-Math.PI/2
    cupMat.position.copy(drink).y+=.003;cupFace.position.copy(drink).y+=.0045
    ring.position.copy(drink).y+=.007
    const bowl=new T.Group(), beverage=new T.Group(), set=new T.Group()
    const fork=new T.Group();fork.name='sonder-dessert-fork'
    const forkMetal=0xddd0b3
    block(fork,'fork satin handle',[.012,.008,.091],[0,0,.027],forkMetal)
    block(fork,'fork shoulder',[.024,.007,.030],[0,0,-.023],forkMetal)
    for(let i=0;i<4;i++)block(fork,'four slender tines',[.0032,.006,.021],[(i-1.5)*.006,0,-.043],0xe7d7bd)
    fork.position.copy(cake).addScaledVector(left,.103).addScaledVector(front,.045)
    fork.position.y+=.009
    const forkHome=fork.position.clone()
    set.add(cupMat,cupFace,ring,bowl,beverage,fork);root.add(set)
    bowl.position.copy(cake).y+=.006;beverage.position.copy(drink).y+=.008
    const aim=course=>{
      const p=course==='cake'?cake:drink
      // This visible only to raycasting; outlines refer to the placement, not a hidden hand.
      const target=block(set,'sonder-item-'+seat.id+'-'+course,
        course==='cake'?[.20,.065,.18]:[.125,.11,.12],[p.x,p.y+(course==='cake'?.04:.065),p.z],
        0xd5b894,{colorWrite:false,depthWrite:false})
      ctx.interact(target,()=>take(seat.id,course),1.45)
      return target
    }
    const yaw=Math.atan2(front.x,front.z)
    fork.rotation.y=yaw+.22
    return {set,bowl,beverage,aimCake:aim('cake'),aimDrink:aim('drink'),cupMat,cupFace,ring,fork,forkHome,yaw}
  }
  function startMood(){jazz.start?.()}
  function counterMenu(){
    if(!floorInside||playerFloor!==1){notify('进店后，用一楼吧台的平板点单。');return}
    if(loadError){notify('无法读取本店存档，请刷新后重试。');return}
    if(!service.available){
      if(service.order?.requestId)Promise.resolve().then(()=>ctx.confirmPickup?.(service.order.requestId)).catch(()=>{})
      notify(({preparing:'这单正在制作，入座后会送到桌上。',ready:'托盘已备好，请到右侧取餐。',carrying:'你端着托盘，找个座位吧。',served:'请先享用桌上的餐点。'})[service.order.status])
      return
    }
    startMood()
    const opened=ctx.openMenu?.({
      title:'Sonder · 种子',layout:'tablet',service:'pickup',tabletDisplay:desk.glass.parent,
      note:'堂食入座后上桌，外带放入背包。两层均有免费柠檬水。',items,
      capacity:()=>service.available?2:0,
      complimentary:selfServe.canAddWater?'加一杯柠檬水':undefined,
      canOrder:async(cart,pack,water)=>{
        await loaded
        return !loadError&&floorInside&&playerFloor===1&&(!pack||cart.length===1)&&
          (!water||!pack&&selfServe.canAddWater)&&service.validCart(cart)&&service.canStart()
      },
      onConfirm:async(cart,receipt,pack,water)=>{
        if(!receipt)return false
        await loaded
        if(loadError||ctx.signal?.aborted)return false
        const paid='已结账 ¥'+receipt.total+'，余额 ¥'+receipt.balance+'。'
        if(pack){notify(paid+types[cart[0].id].label+'已放进背包。');return true}
        if(receipt.requestId&&service.order?.requestId===receipt.requestId)return true
        if(!await service.place(cart,receipt,water))return false
        if(ctx.signal?.aborted)return false
        serveWater()
        const drink=service.order.lines.find(l=>l.course==='drink')
        if(service.order.status==='preparing'){
          if(drink)machine.brew(drink.id)
          notify(paid+(drink?'正在制作。':'正在装盘。'))
        }
        renderService()
        return true
      }
    })
    if(!opened)notify('请使用支持柜台平板的街区版本。')
  }
  ctx.interact(desk.glass,counterMenu,2.4)
  function collect(){
    if(!floorInside||playerFloor!==1)return
    startMood()
    if(!service.pickup()){
      notify(service.order?.status==='preparing'?'这杯还在制作。':service.order?.status==='carrying'?'你已经端着托盘了。选一张椅子吧。':'在吧台平板点单，做好后在这里取。')
      return
    }
    notify('托盘已取。选座坐下，甜点和饮品会放到手边。')
    renderService()
  }
  ctx.interact(desk.pickup,collect,2.25)
  ctx.interact(pickupMat,collect,2.25)
  const named=(mesh,name)=>{if(mesh?.isMesh)mesh.name=name;return mesh?.isMesh?mesh:null}
  const speaker=named(room.speaker??room.targets?.speaker,'sonder-jazz')
    ?? adjustText(ctx.sign('JAZZ　/　ON・OFF',x-.80,y+.24,z+.49,.53,.136,dark),'sonder-jazz',.20)
  ctx.interact(speaker,()=>{
    const now=jazz.toggle()
    notify(now?'黑胶轻响：《四米巷的雨》。':'店内爵士已暂停。')
  },2.35)
  // Standalone nearby previews on physical objects never charge the account.
  for(const [key,id] of [['espresso','flat-white'],['tap','ume'],['grinder','grinder']]){
    const target=named(machine.targets?.[key],'sonder-station-'+key)
    if(!target)continue
    ctx.interact(target,()=>{
      if(!floorInside||service.order?.status==='preparing')return
      startMood()
      machine.brew(id)
      notify({espresso:'暖过的瓷杯，接两道浓缩。',tap:'酒液沿杯壁落下，杯顶留一层薄沫。',grinder:'现磨一份，闻到一点烘烤坚果的香。'}[key])
    },3.25)
  }
  for(const seat of room.seats){
    const id=String(seat.id);seat.id=id
    tableMap.set(id,getTable(seat))
    const target=named(seat.mesh,'sonder-seat-'+id)
    if(!target || !ctx.rest)continue
    ctx.interact(target,()=>{
      if(!floorInside)return
      startMood()
      if(!ctx.rest(seat.eye??[seat.x,seat.y,seat.z],seat.look)){
        currentSeat=null;selfServe.sit(null)
        return
      }
      currentSeat=id
      selfServe.sit(seat)
      service.pickup()
      if(service.serve(id)){
        renderService()
        notify('餐点已上桌。点击杯子或甜点享用。')
      }
    },2.38)
  }

  function renderService(){
    const order=service.order
    const k=order?JSON.stringify([order.status,order.seat,order.lines]):''
    if(k===displayKey)return
    displayKey=k
    sweep(pickupTray)
    pickupTray.visible=order?.status==='ready'
    desk.paint(order?.status)
    for(const table of tableMap.values()){
      sweep(table.bowl);sweep(table.beverage)
      table.set.visible=false
      table.aimCake.visible=false;table.aimDrink.visible=false
    }
    if(!order)return
    if(order.status==='ready'){
      for(const line of order.lines)putPiece(pickupTray,line.id,line.left,[line.course==='cake'?-.078:.102,.023,line.course==='cake'?+.023:-.026],.30)
    }
    if(!['served','done'].includes(order.status)||!tableMap.has(order.seat))return
    const table=tableMap.get(order.seat);table.set.visible=true
    const drink=order.lines.find(line=>line.course==='drink')
    table.fork.visible=order.lines.some(line=>line.course==='cake')
    table.cupMat.visible=table.cupFace.visible=!!drink;table.ring.visible=!!drink&&drink.left<STEPS
    for(const line of order.lines){
      const isCake=line.course==='cake'
      putPiece(isCake?table.bowl:table.beverage,line.id,line.left,[0,0,0],table.yaw)
      ;(isCake?table.aimCake:table.aimDrink).visible=line.left>0
    }
  }
  function take(seat,course){
    if(!floorInside||currentSeat!==seat||!ctx.resting||active||savingBite)return
    const table=tableMap.get(seat),slot=course==='cake'?table.bowl:table.beverage
    const line=service.order?.lines.find(line=>line.course===course)
    if(!slot || !line?.left)return
    const part=slot.children.find(o=>o.userData.sonderPortion)
    if(!part)return
    const vessel=course==='drink'?part.getObjectByName('sonder-vessel'):null
    active={course,seat,item:vessel??part,vessel:!!vessel,t:0,yaw:part.rotation.y,table}
  }

  function eat(seat,course){
    function finish(ok){
      savingBite=false
      if(!ok||ctx.signal?.aborted)return
      const line=service.order.lines.find(line=>line.course===course)
      if(!line.left)notify(course==='cake'?'剩下一点碎屑。':'杯垫上留下一圈浅浅的水痕。')
      renderService()
    }
    const result=service.consume(seat,course)
    if(!result?.then){finish(result);return}
    savingBite=true
    result.then(finish,()=>{
      savingBite=false
      notify('餐点进度未保存，请稍后再试。')
    })
  }

  // The mount validator requires all registered target Meshes visible while
  // building. Hide unused targets in the first update, before the first pick.
  let first=true
  return {
    get quiet(){return floorInside},
    get heldItem(){return selfServe.heldItem},
    update(frame){
      const {player,inside,dt,resting}=frame
      if(first){first=false;displayKey='none';renderService()}
      floorInside=!!player&&inside&&player.y>=-.05&&player.y<5.6
      playerFloor=floorInside?(player.y>=2.90?2:1):0
      if(floorInside&&!welcome){
        welcome=true
        notify(service.order?.status==='ready'?'上次已付款的餐点还在。请到吧台取餐或直接入座。':
          '种子 · 在左手边的平板点单结账。沿后墙的楼梯上楼可到露台。')
      }
      if(!resting){
        currentSeat=null
        if(service.leaveSeat())renderService()
      }
      shell?.update?.(frame);room?.update?.(frame)
      selfServe.update(frame)
      machine.update?.(frame)
      jazz.update({...frame,inside:floorInside})
      if(service.tick(dt)){
        if(currentSeat&&resting){service.pickup();service.serve(currentSeat)}
        renderService()
        if(floorInside)notify(currentSeat?'餐点已上桌，点击杯子或甜点享用。':'托盘备好了。点击「取餐」贴纸或直接入座。')
      }
      if(active){
        const {item,course,seat,yaw,table,vessel}=active
        active.t+=Math.max(0,Math.min(.10,dt||0))
        const d=course==='drink'?.62:.49,u=Math.min(1,active.t/d)
        const ease=Math.sin(Math.PI*u)
        if(course==='drink'){
          tmp.set(Math.sin(vessel?0:yaw),0,Math.cos(vessel?0:yaw)).multiplyScalar(.125*ease)
          item.position.set(tmp.x,.19*ease,tmp.z)
          item.rotation.x=-.25*ease*Math.cos(vessel?0:yaw)
          item.rotation.z=.25*ease*Math.sin(vessel?0:yaw)
        }else{
          table.fork.position.copy(table.forkHome)
          const cut=1-Math.abs(2*u-1)
          table.fork.position.x+=(table.bowl.position.x-table.forkHome.x)*.68*cut
          table.fork.position.z+=(table.bowl.position.z-table.forkHome.z)*.68*cut
          table.fork.position.y+=.13*ease
          table.fork.rotation.x=-.58*ease
        }
        if(u>=1 || currentSeat!==seat){
          item.position.set(0,0,0);item.rotation.set(0,vessel?0:yaw,0)
          table.fork.position.copy(table.forkHome);table.fork.rotation.x=0;active=null
          if(currentSeat===seat)eat(seat,course)
        }
      }
    },
    dispose(){selfServe.dispose();jazz.dispose();shell?.dispose?.();room?.dispose?.();machine?.dispose?.()}
  }
}
