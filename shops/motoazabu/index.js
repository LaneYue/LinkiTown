import {living} from './life.js'
import {house} from './house.js'
import {contacts} from './night.js'

// All coordinates are local to hill-n2. The town owns transforms, movement and audio.
export function createShop(ctx){
  const settings={living:true,bedside:true,vanity:true,bowLit:true,closed:false,curtains:false}
  const changed=new Set()
  let warned=false
  function fail(){
    if(warned||ctx.signal.aborted)return
    warned=true
    ctx.say('住宅偏好读写失败，本次仍可使用。')
  }
  function change(key,value){
    settings[key]=value
    changed.add(key)
    ctx.storage.transact('home',1,old=>({
      data:{...old,[key]:value},result:true
    })).catch(fail)
  }
  const model=house(ctx,settings)
  contacts(ctx.root)
  ctx.lighting?.floorShadow?.(.076,[-2.35,-5.45,7.3,.85])

  // Mount the plaque on the street-facing nose of the canopy, not the hidden lintel.
  // Two lines stay legible; one target shows the exact full caption in the HUD.
  const title='毛坯展位房'
  const note='（plus and dog can not come in.）'
  const plaque=ctx.box(0,2.734,2.098,1.90,.384,.036,0x917453)
  ctx.box(0,2.734,2.119,1.867,.351,.012,0x292b28)
  const ink={bg:'#292b28',fg:'#f2e2be'}
  ctx.sign(title,0,2.798,2.127,1.71,.200,ink)
  ctx.sign(note,0,2.644,2.127,1.80,.100,ink)
  ctx.interact(plaque,()=>ctx.say(title+note),3.5)
  function target(x,y,z,w,h,d,action,range=2.35){
    const mesh=ctx.box(x,y,z,w,h,d,0xffffff,{opacity:0})
    ctx.interact(mesh,action,range)
  }
  const rest=(eye,look)=>()=>ctx.rest(eye,look)
  target(3.88,.48,.182,3.39,.14,.775,rest([3.88,1.231,.123],[9.96,1.36,-1.32]))
  target(9.325,.532,.72,2.78,.092,.65,rest([9.32,1.205,.72],[10.69,1.71,-.75]))
  target(4.65,3.74,1.356,1.859,.107,.736,rest([4.65,4.48,1.286],[4.66,4.53,2.36]))
  target(4.66,7.032,-.15,2.21,.073,.68,rest([4.66,7.67,-.15],[4.66,7.65,2.38]))
  target(14.87,.632,-1.418,1.93,.144,1.93,rest([14.87,.977,-1.78],[12.54,1.15,-1.06]))
  target(5.45,3.814,-5.02,2.23,.15,.77,rest([5.45,4.55,-4.97],[7.16,4.59,-3.65]))
  target(2.06,.503,-2.531,.817,.158,.81,rest([2.038,1.237,-2.534],[7.14,1.348,-1.189]))

  const bulb=ctx.box(3.28,4.14,1.17,.31,.36,.31,0xffca82)
  const applyLamp=()=>bulb.material.color.setScalar(settings.bowLit===false ? .14 : 1.87).multiply({r:1,g:.617,b:.304})
  applyLamp()
  ctx.interact(bulb,()=>{
    change('bowLit',!settings.bowLit)
    applyLamp()
    ctx.say(settings.bowLit?'开了阅读灯。':'关了灯，窗玻璃里映出街灯。')
  },2.2)

  // Guard the full track using the town's live player check. Never move a static collider.
  const gate=ctx.gate(7.33,-1.35,.10,3.2)
  const life=living(ctx,settings,change,target,rest)
  let width=0
  target(7.33,1.19,.322,.23,.41,.124,()=>{
    const closed=!settings.closed
    if(!gate(closed)){ctx.say('请先站到门轨外侧。');return}
    change('closed',closed)
    model.door(closed?1:0)
    ctx.say(closed?'庭门已合上，北侧回廊仍然通行。':'枫庭的门打开了。')
  },2.75)

  // User input wins if the storage backend responds after the first interaction.
  ctx.storage.read('home',1).then(data=>{
    if(ctx.signal.aborted||!data)return
    for(const key of Object.keys(settings)){
      if(!changed.has(key)&&typeof data[key]==='boolean')settings[key]=data[key]
    }
    if(!changed.has('closed')){
      if(!gate(settings.closed))settings.closed=false
      model.door(settings.closed?1:0)
    }
    applyLamp()
    width=Number(settings.curtains)
    model.curtainWidth(width)
  }).catch(fail)

  let greeted=false
  return {
    rainIsolation:0,
    get heldItem(){return life.heldItem},
    update({player:p,inside,dt}){
      const closed=settings.closed
      life.update(p,dt)
      const next=Math.max(0,Math.min(1,width+(settings.curtains?1:-1)*dt*1.65))
      if(next!==width){width=next;model.curtainWidth(width)}
      const outside=!inside||!p||p.y>=6.48||
        (p.y<3.2&&((p.x>=7.33&&p.x<=12.48&&p.z> -3.8)||(p.x< -2.51&&p.z> -3.32)||p.z>1))
      this.rainIsolation=outside ? 0 : p.x>12.48 ? .64 : closed ? .56 : .29
      if(!inside){greeted=false;return}
      if(!greeted&&Math.abs(p.x)<1&&p.z<.85&&p.z>-.7&&p.y<1){
        ctx.say('右边是客厅。按 E 拉窗帘、用手冲壶，或转动卫浴门旁的铜锁。')
        greeted=true
      }
    }
  }
}
