import * as T from 'three'
import {buildExterior} from './exterior.js'
import {buildInterior} from './interior.js'
import * as food from './food.js'
import {createService,menu,options,drinks,trayLimit,drinkSips} from './dining.js'
import {createChopstickHand,createPlaceSetting} from './hand.js'
import {photos} from './photos.js'
import {createPayments} from './payments.js'

const boothRows=[.35,-2.25]
const boothCount=boothRows.length*4
const seats=[
  ...boothRows.flatMap(z=>[1,-1].flatMap(d=>[-3.46,-2.73].map(x=>({x,z:z+d*.72,tableX:x,tableZ:z+d*.245,top:.77,dir:[0,-d],eye:1.24})))),
  ...[.35,-.55,-1.45].map(z=>({x:2,z,tableX:2.56,tableZ:z,top:.95,dir:[1,0],eye:1.39})),
]
const sharedTablet=i=>i<0?-1:i<boothCount?i-i%4:i
function drinkPosition(s,j){
  const [dx,dz]=s.dir, across=[-dz,dx]
  // The fourth glass rests beside the far edge of the plate, not behind a can.
  const lateral=j===3?-.218:.188+.079*j
  const toward=j===3?.039:.096
  return new T.Vector3(s.tableX+across[0]*lateral-dx*toward,s.top+.001,
    s.tableZ+across[1]*lateral-dz*toward)
}

export function createShop(ctx){
  const {root,box,block,cuboid,sign,interact,say}=ctx
  const shell=buildExterior(ctx)
  const interior=buildInterior(ctx)
  ctx.lighting?.floorShadow?.(.016,[-4.51,-5.3,4.51,1.48])
  const service=createService(seats.length,boothRows.map((_,table)=>[0,1,2,3].map(i=>table*4+i)))
  const payments=createPayments(ctx)
  let player=null, inside=false, wasInside=false, lastSeat=-1, doorOpen=0
  const pendingDrinks=[]
  let activeSupply=null,activeDrink=null
  function wall(x,z,w,d){block(x,z,w,d)}
  wall(-4.64,-1.94,.15,7.10)
  wall(4.64,-1.94,.15,7.10)
  wall(0,-5.45,9.28,.18)
  for(const d of [-1,1])wall(d*2.78,1.57,3.70,.13)
  const solid=(x,y,z,w,h,d)=>cuboid?cuboid(x,y,z,w,h,d,{blocksSight:false}):wall(x,z,w,d)
  for(const z of boothRows)solid(-3.15,.39,z,1.96,.78,.94)
  solid(2.57,.48,-.55,.59,.96,2.66)
  for(const s of seats)solid(s.x,.24,s.z,.40,.48,.39)
  // Wok side is staff-only; diners can watch it from the counter and aisle.
  solid(2.96,.51,-4.21,3.26,1.02,2.16)
  solid(3.21,.43,-3.01,2.31,.86,.36)
  solid(-2.44,.85,-5.14,2.5,1.7,.48)
  solid(4.36,.60,-.55,.49,1.20,3.10)
  for(const [x,z,w,d,h] of [
    [-4.18,2,.24,.25,.21],[-3.79,2.03,.21,.23,.20],[4.23,1.985,.28,.26,.23],
    [3.62,2.09,.53,.34,.77],[-1.578,1.95,.31,.29,.54],
  ])solid(x,h*.5,z,w,h,d)
  const door=new T.Group(), doorPanes=[]
  door.userData.moving=true
  root.add(door)
  for(const side of [-1,1]){
    const g=new T.Group()
    g.position.set(.454*side,0,1.596)
    door.add(g)
    doorPanes.push(g)
    const append=(y,w,h,d,color,opts)=>g.attach(box(g.position.x,y,g.position.z,w,h,d,color,opts))
    append(1.27,.872,2.25,.029,0x9ac3c2,{opacity:.18})
    append(.087,.880,.141,.073,0x5e5549)
    for(const y of [.035,.058,.127,.147])append(y,.849,.007,.077,0x9b8d74)
    for(const y of [.173,1.045,2.37]) append(y,.884,.06,.072,0x655b4e)
    for(const x of [-.422,.422]){
      const rail=box(g.position.x+x,1.26,g.position.z,.048,2.20,.069,0x706455)
      g.attach(rail)
    }
    shell?.fitDoor?.(g,side)
  }

  interior.wallMenu?.(menu)

  const placeSetting=createPlaceSetting()
  const pickedMaterial=new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false})
  const hand=createChopstickHand(root)
  const models=new Map()
  let chopAnimation=null
  const steamPlane=new T.PlaneGeometry(.165,.225)
  function steamAt(x,y,z,phase){
    // Two intersecting soft wisps fade after serving; no texture, no new lights.
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,
      uniforms:{age:{value:100},t:{value:phase}},
      vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader:`varying vec2 v;uniform float age,t;void main(){
        float wiggle=.13*sin(v.y*11.0-t*1.7)+.048*sin(v.y*21.0+t*.9);
        float x=(v.x-.5-wiggle)/(.07+v.y*.20);
        float density=exp(-x*x)*smoothstep(0.0,.23,v.y)*(1.0-smoothstep(.49,1.0,v.y));
        density*=.77+.19*cos(v.y*10.0-t*2.1);
        gl_FragColor=vec4(.98,.83,.67,density*.21*exp(-age*.27));}`
    })
    const group=new T.Group()
    group.position.set(x,y+.142,z)
    for(const angle of [Math.PI*.21,Math.PI*.71]){
      const wisp=new T.Mesh(steamPlane,material)
      wisp.rotation.y=angle
      group.add(wisp)
    }
    root.add(group)
    group.visible=false
    return {group,material,age:100,phase}
  }
  function tableScreen(i){
    const active=service.tab(i)
    interior.setTablet?.(sharedTablet(i),active.total)
  }
  function order(i,cart){
    if(!atSeat(i)||!cart.length)return false
    if(cart.length===1&&cart[0].id==='shochu'&&cart[0].quantity===1){
      if(!service.addDrinks(i,['shochu']))return false
      showSeat(i)
      tableScreen(i)
      say('日式烧酒，给你放桌上了。')
      return true
    }
    const placed=service.orderParty(i,cart)
    if(!placed)return false
    for(const {seat} of placed)showSeat(seat)
    tableScreen(i)
    if(placed.length===1)say(options.find(m=>m.id===placed[0].id).label+'，好嘞。')
    else say('好嘞，'+placed.length+'份，给你们分到各自餐位。')
    return true
  }
  function tablet(i,tabletDisplay){
    if(!atSeat(i)||hand.busy)return
    if(!ctx.openMenu)return say('当前版本的街区不支持桌上点单。')
    const {billId,total}=service.tab(i)
    ctx.openMenu({
      layout:'tablet',tabletDisplay,title:'河边小炒',seat:i+1,billId,billJPY:total,
      note:'精品黑猪肉专业大厨炒',
      maxPlaces:i<boothCount?4:1,
      items:[
        ...options.map(m=>({id:m.id,group:m.dish.name,label:m.label,detail:m.dish.ja,priceJPY:m.yen,image:photos[m.id],variant:m.baseLabel})),
        ...drinks.map(m=>({id:m.id,group:'饮品',label:m.name,detail:m.served?'本格麦烧酒 · 小瓶随单上桌':'请到后墙玻璃门冷柜自取',priceJPY:m.yen,image:photos[m.id],orderable:!!m.served})),
      ],
      capacity:()=>service.capacity(i),
      drinkCapacity:()=>service.drinkSpace(i),
      bill:()=>{
        const tab=service.tab(i)
        return {...tab,lines:tab.lines.map(({id,quantity})=>{
          const item=options.find(m=>m.id===id)||drinks.find(m=>m.id===id)
          return {label:item.label??item.name,quantity,total:item.yen*quantity}
        })}
      },
      onConfirm:cart=>order(i,cart),
      onPay:token=>typeof token==='function'?pay(i,token):false,
    })
  }
  async function pay(i,token){
    if(!atSeat(i))throw new Error('请先入座。')
    const ticket=service.beginCheckout(i)
    if(!ticket)throw new Error('没有可结账的账单。')
    try{
      const result=await payments.pay(token,ticket.lines,ticket.total)
      if(result?.total!==ticket.total)throw new Error('账单金额有误。')
      service.markCharged(i,ticket)
      service.finishCheckout(i,ticket,true)
      for(const seat of service.tableSeats(i)){
        if(!inside||seat>=boothCount&&!atSeat(seat))service.clearPaid(seat)
        showSeat(seat)
      }
      tableScreen(i)
      say('结清了，谢谢。')
      return {total:result.total,balance:result.balance}
    }catch(err){
      service.finishCheckout(i,ticket,false)
      throw err
    }
  }
  function transferDrinks(i){
    const able=pendingDrinks.slice(0,service.drinkSpace(i))
    if(able.length&&service.addDrinks(i,able)){
      pendingDrinks.splice(0,able.length)
      showSeat(i)
      return true
    }
    return false
  }
  const drinkHitGeometry=new T.CylinderGeometry(.039,.039,.17,12)
  const visuals=seats.map((s,i)=>{
    const {x,z,tableX:px,tableZ:pz,top:y,dir:[dx,dz],eye}=s
    const yaw=Math.atan2(-dx,-dz)
    const across=[-dz,dx]
    const isBooth=i<boothCount
    const anchor=isBooth?[-4.015,boothRows[Math.floor(i/4)]]:[px+across[0]*.072+dx*.184,pz+across[1]*.072+dz*.184]
    if(sharedTablet(i)===i){
      const tabletScreen=interior.addTablet?.(i,anchor,y,isBooth?Math.PI/2:yaw)
      if(tabletScreen)interact(tabletScreen,()=>{
        if(sharedTablet(lastSeat)===i)tablet(lastSeat,tabletScreen.parent)
      },isBooth?2.15:1.45)
    }
    const target=interior.seatTargets?.[i]??box(x,.48,z,.37,.08,.37,0x814f39)
    target.name='座位 '+i
    interact(target,()=>{
      if(!inside)return
      const current=ctx.resting
      // The center cursor starts on the physical tablet for this table.
      const seated=ctx.rest?.([x-dx*.24,eye,z-dz*.24],[anchor[0],y+.194,anchor[1]-(isBooth?0:.05)])
      if(seated||(!ctx.rest&&!current)){
        lastSeat=i
        tableScreen(i)
        say(transferDrinks(i)?'饮品给你放桌上了。':'点一下桌上的平板就能下单。')
      }else if(current)finishMotion()
    },isBooth?2.4:1.75)
    const retreat=isBooth?.095:.155
    const restX=px-across[0]*.155-dx*retreat,restZ=pz-across[1]*.155-dz*retreat
    const sticks=placeSetting.sticks.clone()
    const base=new T.Vector3(restX,y+.022,restZ)
    sticks.position.copy(base)
    const rest=placeSetting.rest.clone()
    rest.position.set(restX+dx*.030,y+.013,restZ+dz*.030)
    rest.rotation.y=yaw
    rest.name='陶筷架'
    sticks.rotation.y=yaw
    root.add(sticks,rest)
    const pickup=new T.Mesh(new T.BoxGeometry(.054,.03,.225),pickedMaterial)
    pickup.name='拿起筷子 '+i
    pickup.position.copy(base)
    pickup.rotation.y=yaw
    root.add(pickup)
    interact(pickup,()=>{
      if(!atSeat(i)||hand.busy||service.places[i].checkout)return
      const v=visuals[i]
      v.held=!v.held
      if(v.held&&service.places[i].phase==='served')say('趁热。')
    },1.35)
    const portion=new T.Mesh(new T.CylinderGeometry(.147,.147,.135,24),pickedMaterial)
    portion.name='夹一口 '+i
    portion.position.set(px,y+.067,pz)
    root.add(portion)
    interact(portion,()=>{
      if(!atSeat(i)||hand.busy||service.places[i].checkout)return
      const v=visuals[i]
      if(chopAnimation)return
      if(!v.held)v.held=true
      const count=service.bite(i,v.bites.length||4)
      if(!count)return
      const dish=service.places[i].dish
      const color={pepper:0x56813a,yuxiang:0x9a4b27,noodles:0xc2995c,pork:0x914427,nongjia:0xc79744,mapo:0xad4d24,huangmen:0xaa7338,mala:0xa2361e}[dish.id]
      chopAnimation={seat:i,elapsed:0,bite:v.bites[count-1],color}
      if(service.places[i].phase==='finished')portion.visible=false
      if(count===1)say(dish.finish)
    },1.6)
    const drinkTargets=Array.from({length:trayLimit},(_,j)=>{
      const hit=new T.Mesh(drinkHitGeometry,pickedMaterial)
      hit.name='喝饮品 '+i+' '+j
      hit.position.copy(drinkPosition(s,j))
      hit.position.y+=.081
      root.add(hit)
      interact(hit,()=>{
        const v=visuals[i], place=service.places[i], model=v.drinks[j]?.model
        if(!atSeat(i)||hand.busy||chopAnimation||!model||place.checkout)return
        if(place.sips[j]>=drinkSips){say('已经喝完了。');return}
        if(hand.play?.(place.drinks[j],model.position,model,place.sips[j]))activeDrink={seat:i,slot:j,model}
      },1.58)
      return hit
    })
    return {pickup,drinkTargets,drinks:[],dishes:new Map(),portion,sticks,bites:[],held:false,yaw,
      seatEye:new T.Vector3(x-dx*.24,eye,z-dz*.24),steam:steamAt(px,y,pz,i*.87),
      foodAt:new T.Vector3(px,y+.087,pz)}
  })
  if(interior.cooler){
    const cooler=interior.cooler
    interact(cooler.door,()=>{if(inside)cooler.toggle()},2.2)
    for(const {id,target} of cooler.drinks)interact(target,()=>{
      if(!inside||!cooler.open)return
      if(pendingDrinks.length>=trayLimit)return say('先把手上的饮品放到桌上吧。')
      pendingDrinks.push(id)
      cooler.take?.(id)
      say('拿了'+drinks.find(m=>m.id===id).name+'。入座时会放在桌上。')
    },2.05)
  }
  for(const supply of interior.supplies??[])interact(supply.pick??supply.target,()=>{
    if(!atSeat(lastSeat)||!supply.seats.includes(lastSeat)||chopAnimation||hand.busy)return
    const source=root.worldToLocal(supply.target.getWorldPosition(new T.Vector3()))
    if(hand.play?.(supply.id,source))activeSupply=supply
  },1.85)
  function releaseSupply(){
    if(activeSupply)activeSupply.target.visible=true
    activeSupply=null
  }
  function atSeat(i){return inside&&lastSeat===i&&(ctx.resting||!ctx.rest)}
  function finishMotion(){
    if(chopAnimation?.bite)chopAnimation.bite.visible=false
    chopAnimation=null
  }
  function showSeat(i){
    const v=visuals[i], place=service.places[i]
    if(!v||!place)return
    const shown=['served','finished'].includes(place.phase)?place.meal?.id:null
    if(shown&&!v.dishes.has(shown)){
      const {dish,base}=place.meal,s=seats[i]
      if(!models.has(shown))models.set(shown,food.makeDish(dish.id,base))
      const model=models.get(shown).clone(true)
      model.position.set(s.tableX,s.top+.006,s.tableZ)
      model.rotation.y=v.yaw
      root.add(model)
      v.dishes.set(shown,model)
    }
    for(const [id,dish] of v.dishes){
      dish.visible=id===shown
      if(id===shown){
        v.bites=[]
        dish.traverse(node=>{if(node.name==='bite')v.bites.push(node)})
        v.bites.forEach((part,j)=>{part.visible=j>=place.bites})
      }
    }
    if(lastSeat===i)tableScreen(i)
    const s=seats[i]
    for(let j=0;j<trayLimit;j++){
      const id=place.drinks[j], current=v.drinks[j]
      v.drinkTargets[j].visible=!!id&&place.sips[j]<drinkSips
      if(current&&current.id===id){
        current.model.userData.sips=place.sips[j]
        food.setDrinkLevel?.(current.model,place.sips[j])
        continue
      }
      if(current){root.remove(current.model);v.drinks[j]=null}
      if(!id||!food.createDrink)continue
      if(!models.has(id)){
        const template=food.createDrink(id)
        template.visible=false
        root.add(template)
        models.set(id,template)
      }
      const model=models.get(id).clone(true)
      model.visible=true
      model.name='桌上饮品 '+i+' '+id+' '+j
      model.position.copy(drinkPosition(s,j))
      model.rotation.y=v.yaw
      model.userData.sips=place.sips[j]
      food.setDrinkLevel?.(model,place.sips[j])
      root.add(model)
      v.drinks[j]={id,model}
    }
    v.portion.visible=place.phase==='served'
    if(!shown&&place.phase==='empty'&&i===lastSeat){v.held=false;finishMotion()}
  }
  let setupFrame=true,previousSeat=-1
  return {update(frame){
    if(setupFrame){
      for(const v of visuals){
        v.portion.visible=false
        for(const drink of v.drinkTargets)drink.visible=false
      }
      setupFrame=false
    }
    ({player,inside}=frame)
    const {dt}=frame
    if(inside&&!wasInside)say('晚上好。吧台还有位。')
    if(!inside&&wasInside){
      pendingDrinks.length=0
      interior.cooler?.close()
      lastSeat=-1
      for(let i=0;i<seats.length;i++)if(service.clearPaid(i))showSeat(i)
    }
    wasInside=inside
    const near=player&&Math.abs(player.x)<1.24&&Math.abs(player.z-1.57)<1.62
    doorOpen=T.MathUtils.damp(doorOpen,near?1:0,dt,11)
    doorPanes.forEach((g,i)=>{g.position.x=(i===0?-1:1)*(.454+doorOpen*.89)})
    const next=service.tick(dt)
    if(next!==null){
      showSeat(next)
      visuals[next].steam.age=0
      if(inside&&sharedTablet(lastSeat)===sharedTablet(next)){
        const label=service.places[next].meal.label
        say(next===lastSeat?label+'，请慢用。'+(next<boothCount?'转向餐盘，点菜即可夹取。':''):label+'，放在 '+(next+1)+' 号餐位。')
      }
    }
    shell?.update?.(frame)
    interior.update?.(frame,service.cooking)
    const selectedIndex=inside&&(ctx.resting||!ctx.rest)?lastSeat:-1
    const selected=visuals[selectedIndex]??null
    if(previousSeat>=boothCount&&previousSeat!==selectedIndex&&service.clearPaid(previousSeat))showSeat(previousSeat)
    previousSeat=selectedIndex
    for(const v of visuals){
      if(v!==selected)v.held=false
      v.sticks.visible=!v.held
      v.pickup.visible=!chopAnimation
      v.steam.age+=dt
      v.steam.group.visible=v.portion.visible&&v.steam.age<12
      if(v.steam.group.visible){
        v.steam.material.uniforms.age.value=v.steam.age
        v.steam.material.uniforms.t.value=frame.time+v.steam.phase
      }
    }
    if(!selected||chopAnimation&&chopAnimation.seat!==lastSeat)finishMotion()
    if(!selected||activeSupply&&!activeSupply.seats.includes(lastSeat)||activeDrink&&activeDrink.seat!==selectedIndex){
      hand.cancel?.()
      releaseSupply()
      if(activeDrink)activeDrink.model.visible=true
      activeDrink=null
    }
    if(chopAnimation){
      chopAnimation.elapsed+=dt
      if(chopAnimation.elapsed>=.444&&chopAnimation.bite)chopAnimation.bite.visible=false
      if(chopAnimation.elapsed>=1.48)finishMotion()
    }
    hand.update({held:!!selected?.held,bite:chopAnimation?chopAnimation.elapsed/1.48:null,
      foodColor:chopAnimation?.color,dt,time:frame.time,target:selected?.foodAt,eye:selected?.seatEye,
      dish:service.places[lastSeat]?.dish?.id,noodles:service.places[lastSeat]?.meal?.base==='noodles'})
    if(hand.busy&&activeSupply)activeSupply.target.visible=false
    if(hand.busy&&activeDrink)activeDrink.model.visible=false
    if(!hand.busy){
      releaseSupply()
      if(activeDrink){
        const {seat,slot,model}=activeDrink
        activeDrink=null
        model.visible=true
        const count=service.sip(seat,slot)
        if(count!==null){
          model.userData.sips=count
          food.setDrinkLevel?.(model,count)
        }
        if(count===drinkSips){
          visuals[seat].drinkTargets[slot].visible=false
          say('喝完了。')
        }
      }
    }
  },dispose(){
    if(typeof shell==='function')shell()
    interior.dispose?.()
    hand.dispose?.()
  }}
}
