import {buildShell} from './shell.js'
import {buildStations} from './stations.js'
import {buildCommons} from './commons.js'
import {createCarry} from './carry.js'
import {buildMotor} from './motor.js'
import {createVisitStore} from './persistence.js'
import * as wash from './wash.js'

export function createShop(ctx){
  const state=ctx.state.laundry??(ctx.state.laundry=wash.newVisit())
  let feet=null,resting=false,inside=false,streetWindow=false,previousInside=false,previousWindow=false,foodCarry=null,seenReady=new Set(),seenRinses=new Set(),needsCheckpoint=false
  const sound=buildMotor()
  const tell=message=>{if(message)ctx.say(message)}
  const readQueue=()=>wash.queueFor(state)
  const store=createVisitStore(ctx,state,{say:tell,restored(reason){
    const q=readQueue()
    seenReady=new Set(q.ready.map(r=>r.id))
    seenRinses=new Set(q.running.filter(r=>r.kind==='rinse').map(r=>r.id))
    needsCheckpoint=false
    // A clear changes the visit, not the player's location. Keep its notice on screen.
    if(reason!=='cleared'){previousInside=false;previousWindow=false}
  }})
  function useInStore(fn){return (...args)=>{
    if(!inside){tell('请进店，走到设备前再操作。');return}
    sound.enable()
    void store.run((s,now)=>fn(s,now,...args))
  }}
  // A longer aiming range lets a visitor on the door side ask for directions.
  // Use the player's feet to limit reach, even when the camera moves separately.
  function atCounter(side,item){
    if(side==='inside'){
      if(!inside){tell('这是室内柜台，请进店后到右手边操作。');return false}
      const z=item==='coffee'?-2.89:item==='bagel'?-1.94:-.50
      if(resting||Math.hypot(feet.x-3.15,feet.z-z)>2.36){
        tell('请走到店内右侧柜台前。')
        return false
      }
      return true
    }
    if(side!=='street'||!streetWindow){
      tell('请走到门外的外带窗前，面向两张菜单卡。')
      return false
    }
    const x=item==='coffee'?3.201:item==='bagel'?3.609:4.039
    if(Math.hypot(feet.x-x,feet.z-1.13)>1.72){
      tell(item?'再靠近一点，站到窗台菜单前点单。':'请靠近窗台右端的绿色取餐托盘。')
      return false
    }
    return true
  }
  function order(which,side='inside'){
    if(!atCounter(side,which))return
    sound.enable()
    void store.run(s=>wash.cafe(s,which,side))
  }
  function pickup(side='inside'){
    if(atCounter(side))void store.run(s=>wash.pickup(s,side))
  }
  const action=useInStore((s,now,id,shownKey)=>wash.applyAction(s,Number(id),shownKey,now))
  const controls={
    getAction:id=>wash.actionFor(state,Number(id)),action,
    getRinse:id=>wash.rinseFor(state,Number(id)),
    rinse:useInStore((s,now,id,key)=>wash.applyRinse(s,Number(id),key,now)),
    getQueue:readQueue,queueHint:()=>{if(inside)tell(wash.queueNote(readQueue())||wash.visitHint(state))},
    takeBag:useInStore((s,_now,kind)=>wash.takeBag(s,kind)),
    takeShoes:useInStore(wash.takeShoes),
    fold:useInStore(wash.fold),takeParcel:useInStore(wash.takeParcel),
    cafe:order,pickup
  }
  const shell=buildShell(ctx),stations=buildStations(ctx,controls),commons=buildCommons(ctx,controls)
  ctx.lighting?.floorShadow?.(.026,[-4.36,-5.5,4.36,.9])
  function useHeld(finish=false){
    if(state.foodStage==='held'){if(finish)void store.run(wash.consume);else foodCarry?.taste();return}
    if(state.hand==='empty')return
    if(state.hand==='parcel'){void store.run(wash.putAway);return}
    if(['bag','wet','shoes'].includes(state.hand)&&inside){
      void store.run(wash.storeBag);return
    }
    tell(state.hand==='dry'?'带到店内后墙白色折衣台，把干衣折好。':state.hand==='washedShoes'?'这双运动鞋要送到 06 号烘鞋机。':state.hand==='dryShoes'?'回到鞋架，收好烘干的鞋。':'回店后可将衣篮或运动鞋放回。')
  }
  foodCarry=createCarry(state,commons,useHeld)
  return {
    // An open storefront keeps the town rain and footsteps on the user's mix.
    quiet:false,
    get heldItem(){return foodCarry.held},
    update(frame){
      const p=frame.player
      feet=p;resting=!!frame.resting
      inside=!!frame.inside&&!!p&&p.y<3.32
      // The window is reachable from the public apron but not through glass.
      // Body position, not a seated/free camera, authorizes the street service.
      // Include the near-side apron where the menu is already in interaction
      // range when approached from the entrance. Keep the doorway and glass
      // separations; the scene ray still must reach the chosen menu or tray.
      streetWindow=!!p&&!frame.resting&&!inside&&p.x>=1.75&&p.x<=4.70&&p.z>1.05&&p.z<=3.15&&p.y>=-.20&&p.y<.50
      const loaded=store.status.phase!=='loading'
      if(loaded)wash.tick(state,store.now())
      const queue=readQueue()
      const ready=loaded?queue.ready.filter(r=>!seenReady.has(r.id)):[]
      const rinsing=new Set(queue.running.filter(r=>r.kind==='rinse').map(r=>r.id))
      const clearRinses=loaded?[...seenRinses].filter(id=>!rinsing.has(id)&&state.machines[id].phase==='idle'):[]
      if(loaded){seenReady=new Set(queue.ready.map(r=>r.id));seenRinses=rinsing}
      if(inside&&!previousInside)tell(loaded?wash.visitHint(state,queue):'正在读取这家洗衣所的进度。')
      else if((inside||streetWindow)&&ready.length)tell(wash.queueNote(queue))
      else if(inside&&clearRinses.length)tell(clearRinses.map(id=>String(id).padStart(2,'0')).join('、')+'号空筒已冲洗，现在可以放入衣物。')
      if(streetWindow&&!previousWindow&&loaded){
        if(state.foodStage==='served')tell(wash.foodCounter(state)==='street'?'外带已备好，点窗台右端的绿色托盘领取。':'你的餐在室内柜台，请进店领取。')
        else if(state.foodStage!=='held'&&!ready.length)tell('外带咖啡窗 · 点菜单卡，再点右侧绿色托盘。')
      }
      previousInside=inside;previousWindow=streetWindow&&loaded
      // A newly completed batch needs one checkpoint, not a write per tick.
      // The machine already has an absolute start time if the user reloads first.
      if(ready.length||clearRinses.length)needsCheckpoint=true
      if(needsCheckpoint&&!store.status.pending&&store.status.phase==='ready'){needsCheckpoint=false;void store.checkpoint()}
      shell?.update?.(frame,state);stations?.update?.(frame,state);commons?.update?.(frame,state)
      sound.update(state,frame,ready.length>0);foodCarry.update(Math.max(0,Math.min(.25,frame.dt||0)),frame.time||0)
    },
    dispose(){store.dispose();sound.dispose();foodCarry.dispose();shell?.dispose?.();stations?.dispose?.();commons?.dispose?.()}
  }
}
