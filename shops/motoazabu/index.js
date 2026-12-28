import * as T from 'three'
import {moonPaper} from './moon-paper.js'
import {living,WET_DEFAULTS} from './life.js'
import {house} from './house.js'
import {contacts} from './night.js'
import {createCourtyardDoor,createGalleryDoor} from './courtyard-door.js'
import {createGarage} from './garage.js'
import {createHomeCarry} from './carry.js'
import {createEntrance,ENTRY} from './entrance.js'
import {createLounge} from './lounge.js'
import {createKitchen} from './kitchen.js'
import {createBedrooms,BEDROOM_DEFAULTS} from './bedrooms.js'
import {createHouseFinish} from './finish-details.js'
import {createTeaScreen} from './tea-screen.js'
import {createGarden,isGardenOutdoor,isRoofOutdoor} from './garden.js'

// All coordinates are local to hill-n2. The town owns transforms, movement and audio.
export function createShop(ctx){
  const settings={living:true,bedside:true,vanity:true,bowLit:true,closed:false,galleryClosed:false,curtains:false,garageClosed:true,entryLocked:false,loungeLamp:true,readingLamp:true,...BEDROOM_DEFAULTS,...WET_DEFAULTS}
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
  createHouseFinish(ctx,settings)
  contacts(ctx.root)

  // A small surname plate sits under the existing east porch sconce.
  const title='桜島麻衣の家'
  const plaque=ctx.box(1.46,1.358,1.025,.436,.184,.039,0x3b332b)
  ctx.box(1.46,1.358,1.047,.427,.177,.008,0x272624)
  const face=ctx.sign('桜 島',1.46,1.36,1.053,.327,.116,{bg:'#272624',fg:'#d9bc87'})
  if(globalThis.document?.createElement&&face?.material?.map?.image?.getContext){
    const map=face.material.map,c=map.image,g=c.getContext('2d')
    g.fillStyle='#272624';g.fillRect(0,0,c.width,c.height)
    g.font='500 '+Math.round(c.height*.84)+'px "Yu Mincho","Noto Serif CJK JP","SimSun",serif'
    g.textAlign='center';g.textBaseline='middle'
    g.shadowColor='#100e0c';g.shadowOffsetY=c.height*.026;g.shadowBlur=c.height*.025
    const gold=g.createLinearGradient(0,0,0,c.height)
    gold.addColorStop(0,'#ffedc8');gold.addColorStop(.56,'#d9bb85');gold.addColorStop(1,'#aa8656')
    g.fillStyle=gold
    for(const [letter,x] of [['桜',.30],['島',.70]])g.fillText(letter,x*c.width,c.height*.55)
    map.needsUpdate=true
  }
  ctx.interact(plaque,()=>ctx.say(title+'　月見坂 七番地'),3.5)
  // A landscape print of the same original drawing as the folding screen.
  const widthArt=1.10,heightArt=.80
  ctx.box(-5.432,4.815,-4.69,.054,heightArt+.14,widthArt+.14,0x3a302b)
  ctx.box(-5.4,4.815,-4.69,.012,heightArt+.094,widthArt+.094,0xe9dfcf)
  const print=new T.Mesh(new T.PlaneGeometry(widthArt,heightArt),new T.MeshBasicMaterial({map:moonPaper(),toneMapped:false}))
  print.position.set(-5.392,4.815,-4.69);print.rotation.y=Math.PI/2
  print.name='landing-evening-print';ctx.root.add(print)
  // One controller owns the four sashes, physical segments and settling.
  // An immediate command wins over a late storage read, while only the
  // fully settled target is written to the existing home@1 record.
  const door=createCourtyardDoor(ctx,{
    onCommand:()=>changed.add('closed'),
    onSettled:closed=>change('closed',closed)
  })
  const gallery=createGalleryDoor(ctx,()=>changed.add('galleryClosed'),v=>change('galleryClosed',v))
  const garage=createGarage(ctx,{
    onCommand:()=>changed.add('garageClosed'),
    onSettled:closed=>change('garageClosed',closed)
  })
  const carry=createHomeCarry(ctx)
  const entrance=createEntrance(ctx,settings,change,carry)
  const lounge=createLounge(ctx,settings,change,carry)
  const kitchen=createKitchen(ctx,settings,change,carry)
  const rooms=createBedrooms(ctx,settings,change,carry)
  const screen=createTeaScreen(ctx)
  const garden=createGarden(ctx,settings,carry)
  const life=living(ctx,settings,change,carry)
  // The shared fixed-furniture penumbra is baked after modular furniture.
  // Split upper-floor panels around the stair/atrium; never shadow the void.
  ctx.lighting?.floorShadow?.(.076,[-2.35,-5.45,7.3,.85])
  ctx.lighting?.floorShadow?.(3.304,[-5.45,-2.58,-2.19,.85])
  ctx.lighting?.floorShadow?.(3.304,[4.62,-2.16,7.24,.85])
  let width=0

  // User input wins if the storage backend responds after the first interaction.
  ctx.storage.read('home',1).then(data=>{
    if(ctx.signal.aborted||!data)return
    for(const key of Object.keys(settings)){
      if(!changed.has(key)&&typeof data[key]==='boolean')settings[key]=data[key]
    }
    if(!changed.has('closed'))door.restore(settings.closed)
    if(!changed.has('galleryClosed'))gallery.restore(settings.galleryClosed)
    if(!changed.has('garageClosed'))garage.restore(settings.garageClosed)
    width=Number(settings.curtains)
    model.curtainWidth(width)
  }).catch(fail)

  let greeted=false
  return {
    rainIsolation:0,
    get heldItem(){return carry.heldItem},
    update({player:p,inside,dt,muted,resting,view}){
      door.update(p,dt)
      gallery.update(p,dt)
      garage.update(p,dt,muted,resting,view)
      entrance.update(p,dt,muted)
      lounge.update(p,dt,resting,view)
      kitchen.update(p,dt,resting,view,muted)
      rooms.update(p,dt,resting,view)
      screen.update(p,dt)
      garden.update(p,dt,resting,view)
      life.update(p,dt,resting,view,muted)
      const next=Math.max(0,Math.min(1,width+(settings.curtains?1:-1)*dt*1.65))
      if(next!==width){width=next;model.curtainWidth(width)}
      const terraceRoof=!!p&&p.y>=6.49
      const outside=!inside||!p||isGardenOutdoor(p)||isRoofOutdoor(p)||
        (p.y<3.2&&((p.x< -2.51&&p.z> -3.32)||p.z>1))
      // Use actual sash progress, not a requested endpoint. The air gap
      // is outdoors; softly transition at the track without altering the
      // isolated east suite or the upper storey as the ground door moves.
      const room=.29+.27*door.closure
      let isolation=terraceRoof?.19:p?.x>12.48?.64:p?.y>=3.2?.56:room
      if(p&&p.y<3.2&&p.x>7.10&&p.x<=12.48){
        // The rear gallery remains enclosed (z<=-3.77); a 0.51m
        // veranda under the eave is outside but receives no vertical rain.
        const t=Math.max(0,Math.min(1,(p.x-7.10)/.39))
        if(p.z<=-3.77){
          const nearOpening=Math.max(0,1-Math.hypot(p.x-8.84,p.z+3.975)/2.15)
          isolation+=nearOpening*(.22*gallery.closure-.13*door.closure)
        }
        if(p.z> -3.26)isolation=room*(1-t*t*(3-2*t))
        else if(p.z> -3.77)isolation=room*(1-t)+.14*t
      }
      if(p&&p.y<1&&Math.abs(p.x)<.90&&p.z>=ENTRY.z-.27&&p.z<1){
        const outsideVestibule=p.z>ENTRY.z
        isolation=outsideVestibule?.12+.06*entrance.openness:Math.max(isolation,.40-.14*entrance.openness)
      }
      const garageIsolation=garage.isolation(p)
      this.rainIsolation=garageIsolation!==null&&inside?garageIsolation:outside ? 0 : isolation
      if(!inside){greeted=false;return}
      if(!greeted&&Math.abs(p.x)<1&&p.z<.85&&p.z>-.7&&p.y<1){
        ctx.say('右边是客厅。玄关会自动开关门，左侧鞋柜与换鞋凳可使用。')
        greeted=true
      }
    }
  }
}
