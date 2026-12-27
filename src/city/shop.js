import * as T from 'three'
import {tabletOrigin} from './tablet-motion.js'
import {createScene} from '../runtime/world/index.js'
import {createStorage} from '../runtime/storage/index.js'
import {shopStorage} from '../runtime/storage/profile.js'
import {SIDE, parseSpan} from './layout.js'
import {resolveMaxHeight} from './town-plan.js'
import {MATERIAL_PRESETS,createBuildingMaterial} from '../render/materials.js'
import {createShopLighting,applyShadowFlags} from '../render/shop-lighting.js'
import {sunLayer,invalidateSunMap} from '../render/sun.js'
import {createBatches} from '../render/instances.js'

export {SIDE} from './layout.js'
export const SIDEWALK = .159
export const RADIUS = .21
const finite = (...args) => args.every(Number.isFinite)
const positive = (...args) => args.every(v=>Number.isFinite(v) && v>0)
const contains = ([a,b,c,d],x,z,r=0) => x>a-r && x<c+r && z>b-r && z<d+r
const inEntrance = ({min,max}) => min.x<RADIUS && max.x>-RADIUS && min.z<2.8+RADIUS && max.z>-RADIUS

function drawLetters(c,text,bg,fg){
  const g=c.getContext('2d')
  g.clearRect(0,0,c.width,c.height)
  g.fillStyle=bg
  g.fillRect(0,0,c.width,c.height)
  g.textAlign='center'
  g.textBaseline='middle'
  g.fillStyle=fg
  g.font='bold 108px "Yu Gothic","Microsoft YaHei",sans-serif'
  g.fillText(text,c.width/2,100,c.width*.91)
}

function letterTexture(text,bg,fg,ratio){
  if(typeof document==='undefined')return null // geometry tests
  const c=document.createElement('canvas')
  c.height=192
  c.width=T.MathUtils.clamp(Math.round(c.height*ratio),64,2048)
  drawLetters(c,text,bg,fg)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

export function disposeTree(root){
  const items=new Set()
  root.traverse(node=>{
    if(node.isInstancedMesh)items.add(node)
    if(node.geometry)items.add(node.geometry)
    for(const mat of [node.material].flat()){
      if(!mat)continue
      items.add(mat)
      for(const value of Object.values(mat))if(value?.isTexture)items.add(value)
    }
  })
  for(const item of items)item.dispose()
  root.removeFromParent()
  root.clear()
}

// A shop always builds in metres around its own origin. Only the street
// knows its world offset. No camera, renderer or mutable city state is passed in.
export function mountShop(info,createShop,announce,state={},checkout,{assets,openMenu:showMenu,storage=createStorage(),onCarrier,maxHeight:limitHeight,weather,environment}={}){
  const envWeather=weather??environment?.weather
  const meta=Object.freeze({...info,indoor:Object.freeze([...info.indoor]),
    ...(info.position && {position:Object.freeze({...info.position})}),
    ...(info.span && {span:Object.freeze([...info.span])})})
  const [spanX]=parseSpan(info.span,meta.id)
  const maxX=6.001+(spanX-1)*SIDE
  const maxHeight=Number.isFinite(limitHeight) && limitHeight>0 ? limitHeight : resolveMaxHeight(info)
  const within=(x,z)=>x>=-6.001 && x<=maxX && z>=-6.001 && z<=2.501
  const scene=createScene(meta.id,null,assets)
  const {root,signal,onDispose,loadModel}=scene
  const lighting=createShopLighting(environment,root)
  const walls=[],cuboids=[],targets=new Map(),raycaster=new T.Raycaster()
  const player=new T.Vector3(),point=new T.Vector3(),origin=new T.Vector3()
  let live=true,building=true,hooks={}
  const check=(ok,msg)=>{if(!ok)throw Error(meta.id+' · '+msg)}
  function block(x,z,w,d){
    check(building && finite(x,z) && positive(w,d),'碰撞体须在建店时定义，宽和深须为正数')
    const bounds=[x-w/2,z-d/2,x+w/2,z+d/2]
    check(within(bounds[0],bounds[1]) && within(bounds[2],bounds[3]),'碰撞体超出铺位')
    walls.push(bounds)
  }
  // Keep height-aware bodies out of the legacy XZ wall list.
  function cuboid(x,y,z,w,h,d,{blocksSight=true}={}){
    check(building && finite(x,y,z) && positive(w,h,d) && typeof blocksSight==='boolean',
      '三维碰撞体须在初始化时定义，尺寸须为正数')
    const half=new T.Vector3(w/2,h/2,d/2)
    const center=new T.Vector3(x,y,z)
    const bounds=new T.Box3(center.clone().sub(half),center.clone().add(half))
    const {min,max}=bounds
    check(within(min.x,min.z)&&within(max.x,max.z)&&min.y>=-.001&&max.y<=maxHeight+.001,'三维碰撞体超出铺位')
    if(inEntrance(bounds)){
      const step=max.y<=.22
      check(step || min.y>=1.7,'三维碰撞体阻挡门口中央通道')
      // A legal step and lintel can still pinch the capsule between them.
      for(const {bounds:other} of cuboids){
        if(!inEntrance(other) || step===(other.max.y<=.22))continue
        if(min.z>=other.max.z+2*RADIUS || other.min.z>=max.z+2*RADIUS)continue
        const clearance=step?other.min.y-max.y:min.y-other.max.y
        check(clearance>=1.7-1e-6,'三维碰撞体导致门口中央通道净高不足')
      }
    }
    cuboids.push({center,half,bounds,blocksSight})
  }

  let resting=null,using=false
  function stand(){resting=null}
  function rest(eye,lookAt){
    if(!using||!live)return false
    if(resting){stand();return false}
    const valid=p=>Array.isArray(p)&&p.length===3&&finite(...p)&&within(p[0],p[2])&&p[1]>=0&&p[1]<=maxHeight
    if(!valid(eye)||!valid(lookAt))return false
    const at=new T.Vector3(...eye),dir=new T.Vector3(...lookAt).sub(at)
    if(dir.lengthSq()<1e-6||at.distanceTo(origin)>3||!visible(origin,at))return false
    root.localToWorld(at)
    dir.transformDirection(root.matrixWorld)
    resting={eye:at,yaw:Math.atan2(-dir.x,-dir.z),
      pitch:Math.atan2(dir.y,Math.hypot(dir.x,dir.z))}
    return true
  }
  function place(mesh,x,y,z,yaw){
    check(building && finite(x,y,z,yaw),'位置和旋转角度必须为有限数字')
    mesh.position.set(x,y,z)
    mesh.rotation.y=yaw
    root.add(mesh)
    return mesh
  }
  function material(options={}){
    return createBuildingMaterial(environment,options)
  }
  function batches(options={}){
    check(building,'合批几何须在建店时定义')
    const {parent=root,...rest}=options
    check(parent===root||belongs(parent),'合批父节点必须属于本店 root')
    return createBatches(parent,environment,{...rest,building:true})
  }
  function box(x,y,z,w,h,d,color,options={}){
    const {
      solid=false,opacity,yaw=0,outline=false,
      lit=false,surface,material:customMaterial,
      map,colorSpace,roughness,metalness,emissive,emissiveIntensity,emissiveMap,
      transparent,alphaTest,depthWrite,side,doubleSided,vertexColors,
      wetResponse,translucency,grain,nprSpecular,
      castShadow,receiveShadow,dynamic=false
    }=options
    check(positive(w,h,d) && (opacity===undefined || (Number.isFinite(opacity) && opacity>=0 && opacity<=1)),'方块尺寸或透明度无效')
    const useLit=Boolean(
      lit||customMaterial||surface!==undefined||map!==undefined||
      roughness!==undefined||metalness!==undefined||
      emissive!==undefined||emissiveIntensity!==undefined||emissiveMap!==undefined||
      nprSpecular!==undefined||wetResponse!==undefined||translucency!==undefined
    )
    const g=new T.BoxGeometry(w,h,d)
    let mat
    if(useLit){
      if(customMaterial){
        check(customMaterial.isMaterial,'自定义材质必须为 Three.js Material 实例')
        mat=customMaterial
      }else{
        mat=createBuildingMaterial(environment,{
          color,opacity,surface,map,colorSpace,roughness,metalness,
          emissive,emissiveIntensity,emissiveMap,
          transparent,alphaTest,depthWrite,side,doubleSided,vertexColors,
          wetResponse,translucency,grain,nprSpecular,
          castShadow,receiveShadow,dynamic
        })
      }
    }else{
      const legacyOpacity=opacity??1
      // The same baked lighting is visible in the street reflection.
      const tint=[]
      for(const k of [.81,.58,1.12,.48,1,.71])for(let i=0;i<4;i++)tint.push(k,k,k)
      g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
      mat=new T.MeshBasicMaterial({color,opacity:legacyOpacity,vertexColors:true,transparent:legacyOpacity<1,depthWrite:legacyOpacity===1})
    }
    const mesh=place(new T.Mesh(g,mat),x,y,z,yaw)
    if(useLit||castShadow!==undefined||receiveShadow!==undefined||dynamic){
      const metaShadow=mat.userData?.townMaterial
      applyShadowFlags(mesh,{
        cast:castShadow??metaShadow?.castShadow??(useLit&&!mat.transparent),
        receive:receiveShadow??metaShadow?.receiveShadow??useLit,
        dynamic
      },environment)
    }
    if(outline)mesh.add(new T.LineSegments(new T.EdgesGeometry(g),new T.LineBasicMaterial({color:0x242746,opacity:.58,transparent:true})))
    if(solid){
      const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw))
      block(x,z,w*c+d*s,d*c+w*s)
    }
    return mesh
  }
  function sign(text,x,y,z,w,h,options={}){
    const {bg='#16414b',fg='#fff0cc',yaw=0,lit=false,surface,emissiveIntensity,roughness,metalness,castShadow,receiveShadow,side}=options
    check(typeof text==='string' && text.trim() && positive(w,h),'请提供招牌文案、宽和高')
    const useLit=Boolean(lit||surface!==undefined||emissiveIntensity!==undefined)
    const map=letterTexture(text,bg,fg,w/h)
    let mat
    if(useLit){
      const resolvedSurface=surface??'emissive'
      mat=createBuildingMaterial(environment,{
        surface:resolvedSurface,
        color:0xffffff,
        map,
        colorSpace:'srgb',
        emissive:0xffffff,
        emissiveIntensity:emissiveIntensity??(resolvedSurface==='emissive'?1:0),
        roughness,metalness,
        castShadow:castShadow??false,
        receiveShadow:receiveShadow??(resolvedSurface!=='emissive'),
        side
      })
    }else{
      mat=new T.MeshBasicMaterial({map})
    }
    const mesh=place(new T.Mesh(new T.PlaneGeometry(w,h),mat),x,y,z,yaw)
    if(useLit){
      const metaShadow=mat.userData?.townMaterial
      applyShadowFlags(mesh,{
        cast:castShadow??metaShadow?.castShadow??false,
        receive:receiveShadow??metaShadow?.receiveShadow??false,
        dynamic:false
      },environment)
    }
    return mesh
  }
  const prices=new WeakMap()
  function priceTag(offer,x,y,z,w,h,style={}){
    const {id,name,price}=offer
    let label='¥'+price
    const card=sign(name+'  '+label,x,y,z,w,h,style)
    const map=card.material.map
    prices.set(card,price)
    const {bg='#16414b',fg='#fff0cc'}=style
    onDispose(checkout.watch(meta.id,id,listing=>{
      if(!live)return
      prices.set(card,listing.price)
      const next=!listing.open?'休息中':listing.stock===0?'售完':'¥'+listing.price
      // Keep the texture live across context restoration and ledger refreshes.
      if(!map||next===label)return
      label=next
      drawLetters(map.image,name+'  '+label,bg,fg)
      map.needsUpdate=true
    }))
    return card
  }
  // A shop may only request a modal in direct response to an interaction.
  const openMenu=showMenu && (config=>{
    if(!live||!using)return false
    const menu=bindPayment(config)
    if(menu?.layout!=='tablet')return showMenu(menu,signal)
    const {tabletDisplay,...tablet}=menu
    // A detachable panel must be the picked glass's direct parent, never
    // the fixture or a separate part of the shop. Keep the group host-side.
    const detachable=tabletDisplay?.isGroup && tabletDisplay===using.parent &&
      tabletDisplay!==root && tabletDisplay.visible
    const texture=using.material?.map
    return showMenu({...tablet,tabletOrigin:tabletOrigin(using,raycaster.camera),
      setDocked:detachable?visible=>{tabletDisplay.visible=visible}:null,
      tabletFace:detachable&&texture?.isCanvasTexture?texture.image:null
    },signal)
  })
  // Wallet opt-in. No payment capability is handed to the shop when a menu opens.
  const pendingCleanup=new Set() // UI hint only; the ledger owns deduplication.
  let pickupPending=false
  function bindPickup(config){
    // Only the host's review screen gets the payment capability. A shop gets
    // the receipt after the wallet and inventory commit in one transaction.
    const items=config.items.map(item=>({...item}))
    const byId=new Map(items.map(item=>[item.id,item]))
    let paid=false
    const pending=()=>checkout.pendingPickup(meta.id)
    async function prices(){
      if(!live||!checkout?.buy||!checkout.read)throw Error('游戏钱包暂不可用')
      // A paid order remains deliverable even if a price changed, a product
      // sold out or the shop closed since checkout.
      const ticket=await pending()
      if(ticket)return {ticket}
      const [account,...list]=await Promise.all([checkout.read(),...items.map(item=>
        checkout.quote?.(meta.id,item.sku)??{price:item.priceJPY,open:true,stock:null})])
      return {balance:account.balance,list}
    }
    async function deliver({cart,receipt,extra}){
      const id=receipt.requestId
      try{
        let accepted
        try{accepted=await config.onConfirm(cart,receipt,false,extra)}
        finally{if(live)onCarrier?.()}
        if(!live || accepted===false)throw Error('店铺未接单')
        if(live)await checkout.acceptPickup(meta.id,id)
      }catch(error){
        throw Error('已付款，出餐尚未确认。请重试出餐，不会再次扣款。',{cause:error})
      }
      return receipt
    }
    async function retryPickup(requestId){
      if(!live||pickupPending)throw Error('正在处理，请勿重复操作')
      pickupPending=true
      try{
        const ticket=await pending()
        if(!ticket||ticket.requestId!==requestId)throw Error('该笔订单已处理，请重新打开平板')
        paid=true
        return await deliver(ticket)
      }finally{pickupPending=false}
    }
    async function pay(lines,takeaway,extra=false){
      if(!live||paid||pickupPending||!checkout?.buy)throw Error('请勿重复结账')
      if(!Array.isArray(lines)||!lines.length||lines.length>(takeaway?1:items.length)||
         !lines.every(line=>byId.has(line?.id)&&Number.isSafeInteger(line.priceJPY)&&line.priceJPY>0)||
         new Set(lines.map(line=>line.id)).size!==lines.length)throw Error('请重新选择餐品')
      const cart=lines.map(({id})=>({id,quantity:1}))
      const sale=lines.map(({id,priceJPY})=>({sku:byId.get(id).sku,quantity:1,quotedPrice:priceJPY}))
      pickupPending=true
      try{
        if(!await config.canOrder(cart,takeaway,extra)||!live)throw Error('订单已变化，请重新点单')
        const pickup=takeaway?undefined:{ids:cart.map(line=>line.id),extra}
        const receipt=await checkout.buy(meta.id,sale,undefined,!takeaway,pickup)
        paid=true
        if(!takeaway)return await deliver({cart,receipt,extra})
        // Takeaway was already handed out by the inventory transaction.
        if(live){
          try{await config.onConfirm(cart,receipt,true,false)}
          catch(error){console.error(meta.id,'外带回调失败',error);announce('付款成功，请查看背包。')}
          finally{if(live)onCarrier?.()}
        }
        return receipt
      }finally{pickupPending=false}
    }
    return {...config,items,prices,pay,retryPickup}
  }
  function bindPayment(config){
    if(config?.layout==='tablet' && config.service==='pickup' && typeof config.canOrder==='function' &&
       Array.isArray(config.items))return bindPickup(config)
    if(config?.layout!=='tablet' || config.billJPY===undefined || typeof config.onPay!=='function')return config
    const {billId,billJPY,onPay,bill}=config
    let payment
    async function pay(){
      if(!live || !checkout?.buy)throw Error('手机钱包暂不可用')
      if(!Number.isSafeInteger(billJPY) || billJPY<1)throw Error('没有待结账的订单')
      if(typeof billId!=='string' || !billId.trim())throw Error('缺少账单号，暂时不能结账')
      if(bill){
        const current=bill()
        if(current.billId!==billId)throw Error('账单已变化，请重新打开菜单')
        if(current.total!==billJPY)throw Error('金额已变化，请重新打开菜单')
        if(!current.canPay)throw Error('暂时不能结账')
      }
      let active=true,submitted,feedback
      function charge(lines){
        if(!active || !live || submitted)throw Error('请重新确认结账')
        const cart=lines.map(({sku,quantity,quotedPrice})=>({sku,quantity,quotedPrice}))
        const total=cart.reduce((sum,line)=>sum+line.quantity*line.quotedPrice,0)
        if(total!==billJPY)throw Error('金额已变化，请重新打开菜单')
        // Reopening the tablet (even after remount) must replay the ledger's
        // receipt for this bill, while letting the shop retry its cleanup.
        const requestId=JSON.stringify(['dining',meta.id,billId])
        return submitted=checkout.buy(meta.id,cart,requestId)
      }
      try{feedback=onPay(charge)}catch(error){feedback=Promise.reject(error)}
      finally{active=false}
      if(!submitted){
        const result=await feedback
        throw Error(result?.message || '暂时不能结账')
      }
      // The ledger, not a failed post-sale animation, decides whether a retry is safe.
      const [sale,after]=await Promise.allSettled([submitted,feedback])
      if(sale.status==='rejected')throw sale.reason
      let pending=after.status==='rejected' || after.value===false
      if(after.status==='rejected')console.error(meta.id,'结账反馈失败',after.reason)
      if(live && bill){
        try{
          const current=bill()
          pending=current.billId===billId && current.total>0
        }catch(error){console.error(meta.id,'结账后读取账单失败',error)}
      }
      if(pending){
        pendingCleanup.add(billId)
        payment=null // allow another cleanup attempt under the same ledger key
      }else pendingCleanup.delete(billId)
      return sale.value
    }
    return {...config,
      cleanupPending:()=>pendingCleanup.has(billId),
      readBalance:async()=>live && checkout?.read ? (await checkout.read()).balance : null,
      onPay:()=>payment??=pay().catch(error=>{payment=null;throw error})
    }
  }
  function interact(mesh,callback,range=2.8){
    check(building && mesh?.isMesh && !mesh.isInstancedMesh && typeof callback==='function','请注册单独的 Mesh 和交互回调')
    check(positive(range) && range<=4 && !targets.has(mesh),'交互点重复或超出 4 米')
    targets.set(mesh,{obj:{children:[mesh]},range,use:()=>{
      if(!live)return
      using=mesh
      try{callback()}finally{using=false}
    }})
  }
  function sell(mesh,sku,onPurchase,range){
    check(typeof sku==='string' && typeof onPurchase==='function','请提供商品编号和成交回调')
    let pending=false
    interact(mesh,()=>{
      if(pending)return
      pending=true
      checkout.buy(meta.id,[{sku,quantity:1,quotedPrice:prices.get(mesh)}]).then(
        receipt=>{if(live)return onPurchase(receipt)},
        error=>{if(live)announce(error.message)}
      ).catch(error=>console.error(meta.id,'成交回调失败',error))
        .finally(()=>{pending=false})
    },range)
  }
  // Gates are checked by canWalk on every tick. The static physics bodies
  // stay unchanged while an interior door slides open or closed.
  const closed=new Set()
  let feet=null
  function gate(x,z,w,d){
    check(building && finite(x,z) && positive(w,d),'请在建店时定义门的有效尺寸')
    const rect=[x-w/2,z-d/2,x+w/2,z+d/2]
    check(within(rect[0],rect[1]) && within(rect[2],rect[3]),'门超出铺位')
    check(rect[2]<=-RADIUS || rect[0]>=RADIUS || rect[3]<=-RADIUS,'门不能封住中央入口')
    return shut=>{
      if(!live)return false
      if(shut){
        // The controller may move after the last shop update, before a click.
        if(feet){
          const at=root.worldToLocal(point.copy(feet))
          if(contains(rect,at.x,at.z,RADIUS))return false
        }
        closed.add(rect)
      }else closed.delete(rect)
      return true
    }
  }
  function accessible(x,z){
    for(const rect of closed)if(contains(rect,x,z,RADIUS))return false
    return !walls.some(rect=>contains(rect,x,z,RADIUS))
  }
  const sight=new T.Ray(),entry=new T.Vector3()
  function visible(from,to){
    if(cuboids.length){
      sight.origin.copy(from)
      sight.direction.subVectors(to,from).normalize()
      const limit=from.distanceTo(to)-.012
      for(const {bounds,blocksSight} of cuboids){
        if(blocksSight&&sight.intersectBox(bounds,entry)&&entry.distanceTo(from)<limit)return false
      }
    }
    // Intersect the segment with the footprint of each wall. Allow flush signs.
    for(const [x,z,X,Z] of closed.size?[...walls,...closed]:walls){
      const dx=to.x-from.x || 1e-9,dz=to.z-from.z || 1e-9
      const a=(x-from.x)/dx,b=(X-from.x)/dx,c=(z-from.z)/dz,d=(Z-from.z)/dz
      const start=Math.max(0,Math.min(a,b),Math.min(c,d))
      const end=Math.min(.985,Math.max(a,b),Math.max(c,d))
      if(start<end)return false
    }
    return true
  }
  function belongs(node){
    for(let current=node;current;current=current.parent){
      if(!current.visible)return false
      if(current===root)return true
    }
    return false
  }
  function pick(camera,x=0,y=0){
    if(!live || !targets.size)return null
    root.updateWorldMatrix(true,true)
    raycaster.setFromCamera({x,y},camera)
    origin.copy(camera.position)
    root.worldToLocal(origin)
    for(const hit of raycaster.intersectObjects([...targets.keys()],false)){
      const target=targets.get(hit.object)
      if(hit.distance<=target.range && belongs(hit.object) && visible(origin,root.worldToLocal(point.copy(hit.point))))return target
    }
    return null
  }
  const view={eye:new T.Vector3(),direction:new T.Vector3()}
  const inverse=new T.Matrix4()
  let rainIsolation=0
  function update(time,dt,position,muted=false,camera=null){
    rainIsolation=0
    feet=position
    if(!position)stand()
    if(!live)return
    if(position)root.worldToLocal(player.copy(position))
    const inside=!!position && contains(meta.indoor,player.x,player.z)
    if(inside && camera){
      inverse.copy(root.matrixWorld).invert()
      camera.getWorldPosition(view.eye).applyMatrix4(inverse)
      camera.getWorldDirection(view.direction).transformDirection(inverse)
    }
    hooks.update?.({time,dt,rainTime:environment?.rainTime,muted,player:position?player:null,resting:!!resting,inside,
      view:inside && camera ? view : null})
    if(inside){
      const amount=hooks.rainIsolation
      if(Number.isFinite(amount))rainIsolation=T.MathUtils.clamp(amount,0,1)
    }
  }
  function dispose(){
    if(!live)return
    live=false
    let hadCaster=false
    if(environment?.shadows){
      root.traverse(node=>{
        if((node.isMesh||node.isInstancedMesh)&&node.layers.isEnabled(sunLayer))hadCaster=true
      })
    }
    try{hooks.dispose?.()}finally{
      // Detach borrowed meshes before collecting the shop's own resources.
      scene.dispose()
      targets.clear()
      stand()
      feet=null
      cuboids.length=0
      walls.length=0
      closed.clear()
      disposeTree(root)
      if(hadCaster)invalidateSunMap(environment)
    }
  }
  async function confirmPickup(requestId){
    if(!live||!checkout?.pendingPickup||!checkout.acceptPickup||typeof requestId!=='string'||!requestId)return false
    const ticket=await checkout.pendingPickup(meta.id)
    if(!live||ticket?.requestId!==requestId)return false
    return checkout.acceptPickup(meta.id,requestId)
  }
  try{
    check(typeof createShop==='function','缺少 createShop(ctx) 导出')
    const say=s=>{if(live && !building)announce(String(s).slice(0,100))}
    hooks=createShop(Object.freeze({meta,root,box,material,materials:MATERIAL_PRESETS,batches,lighting,block,cuboid,rest,sign,interact,say,state,gate,openMenu,
      ...(envWeather&&{weather:envWeather}),
      get resting(){return !!resting},
      sell:checkout?sell:undefined,priceTag:checkout?.watch?priceTag:undefined,
      confirmPickup:checkout?.acceptPickup?confirmPickup:undefined,
      signal,onDispose,loadModel,storage:shopStorage(storage,meta.id)
    }))??{}
    building=false
    check(typeof hooks==='object' && !hooks.then && ['update','dispose'].every(k=>hooks[k]===undefined || typeof hooks[k]==='function'),'createShop 必须同步返回生命周期对象或不返回')
    check(root.position.lengthSq()===0 && root.quaternion.w===1 && root.scale.equals(new T.Vector3(1,1,1)),'不要变换根节点')
    for(const mesh of targets.keys())check(belongs(mesh),'交互物品必须加入本店 root 并可见')
    const {min,max}=new T.Box3().setFromObject(root)
    check(within(min.x,min.z) && within(max.x,max.z) && min.y>=-.02 && max.y<=maxHeight+.001,'模型为空或超出用地')
    for(let z=2.8;z>=-.001;z-=.05)check(accessible(0,z),'门口中央通道被阻挡')
    root.position.y=SIDEWALK
    return {root,meta,pick,update,accessible,dispose,blocks:walls,cuboids,stand,
      get rainIsolation(){return live?rainIsolation:0},
      get quiet(){return hooks.quiet===true},get heldItem(){return hooks.heldItem},get restView(){return resting}}
  }catch(error){
    dispose()
    throw error
  }
}
