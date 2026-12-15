import * as T from 'three'
import {mountShop, disposeTree, RADIUS, SIDE} from './shop.js'
import {makeScenery} from './scenery.js'
import {createWorld} from '../runtime/world/index.js'

export const lotAt=x=>Math.max(0,Math.floor((x+SIDE/2)/SIDE))

// One row of addresses. The ground is hidden for the mirror pass, the buildings stay.
export function createStreet(scene,home,catalog,startAt,checkout){
  const world=createWorld(scene)
  const tenants=new Map(catalog.map(shop=>[shop.meta.lot,shop]))
  const addresses=[0,...[...tenants.keys()].sort((a,b)=>a-b)]
  const last=addresses.at(-1)
  const loaded=new Map(),states=new Map()
  let active=catalog.find(s=>s.meta.id===startAt)?.meta.lot??0
  // Walking moves the active tile, not the last selected shop view.
  let viewedLot=active
  const homeBlock={ground:home.ground,objects:home.town}
  function removeTenant(tile){
    try{tile.shop?.dispose()}catch(e){console.error(tile.meta.id,e)}
    tile.shop=null
  }
  function dispose(){
    world.dispose()
    states.clear()
  }
  function failed(tile,error){
    console.error('店铺暂停运行',tile.meta.id,error)
    removeTenant(tile)
  }
  function load(lot,scope){
    const entry=tenants.get(lot)
    const meta=entry?.meta??{id:'lot-'+lot,name:'空き地',lot,author:'月见坂',indoor:[0,0,0,0]}
    const objects=new T.Group(),ground=new T.Group(),walls=[]
    scope.root.position.x=lot*SIDE
    scope.root.add(ground,objects)
    const tile={meta,ground,objects,walls,shop:null}
    scope.onDispose(()=>{
      loaded.delete(lot)
      removeTenant(tile)
      disposeTree(scope.root)
    })
    const block=(x,z,w,d)=>walls.push({x,z,w:w/2+RADIUS,d:d/2+RADIUS})
    tile.rain=makeScenery({ground,objects,home,meta,block})
    if(entry){
      try{
        if(!states.has(meta.id))states.set(meta.id,{})
        const announce=text=>{if(lot===active)home.store.announce(text)}
        tile.shop=mountShop(meta,entry.factory(),announce,states.get(meta.id),checkout,{
          assets:world.assets,storage:home.storage
          ,openMenu:home.openMenu && ((config,signal)=>lot===active && home.openMenu(config,signal))
        })
        objects.add(tile.shop.root)
      }catch(error){failed(tile,error)}
    }
    loaded.set(lot,tile)
  }
  let lastActive=-1,lastWalking=false
  function focus(lot,walking){
    if(world.closed || (lastActive===lot && lastWalking===walking))return
    lastActive=active=lot
    lastWalking=walking
    const radius=walking?1:0
    homeBlock.ground.visible=homeBlock.objects.visible=lot<=radius
    // Acquire the next street before releasing any shared assets on the old one.
    for(let n=Math.max(1,lot-radius);n<=Math.min(last,lot+radius);n++){
      if(!loaded.has(n))world.load('lot:'+n,scope=>load(n,scope))
    }
    for(const n of loaded.keys())if(Math.abs(n-lot)>radius)world.unload('lot:'+n)
  }
  function canWalk(x,z){
    if(Math.abs(z)>SIDE/2-RADIUS || x< -SIDE/2+RADIUS || x>(last+.5)*SIDE-RADIUS)return false
    const n=lotAt(x)
    if(n===0)return true
    const tile=loaded.get(n)
    if(!tile)return false
    const local=x-n*SIDE
    return !tile.walls.some(b=>Math.abs(local-b.x)<b.w && Math.abs(z-b.z)<b.d) &&
      (!tile.shop || tile.shop.accessible(local,z))
  }
  function frame(time,dt,walker,rainLevel,visitLot){
    focus(walker?lotAt(walker.position.x):active,!!walker)
    if(walker)home.city.position.x=walker.position.x
    for(const tile of loaded.values()){
      if(!tile.ground.visible)continue
      tile.rain(time,rainLevel)
      try{tile.shop?.update(time,dt,walker?.position)}catch(error){failed(tile,error)}
      if(walker)visitLot?.(tile.meta.lot,tile.walls,tile.shop)
    }
  }
  function pick(camera,x=0,y=0){
    const tile=loaded.get(active)
    try{return tile?.shop?.pick(camera,x,y)??null}
    catch(error){failed(tile,error);return null}
  }
  function action(item){
    if(!item?.use)return home.store.action(item)
    try{item.use()}catch(error){
      const tile=loaded.get(active)
      if(tile)failed(tile,error)
    }
  }
  function cycle(delta){
    const list=delta>0?addresses:[...addresses].reverse()
    select(list.find(n=>(n-active)*delta>0)??list[0])
  }
  function mirrorPass(mirroring){
    home.ground.visible=!mirroring && home.town.visible
    for(const tile of loaded.values())tile.ground.visible=!mirroring && tile.objects.visible
  }
  function select(lot){
    if(lot!==0 && !tenants.has(lot))return
    viewedLot=lot
    focus(lot,false)
  }
  function restoreView(){
    select(viewedLot)
  }
  function suspend(){
    homeBlock.ground.visible=homeBlock.objects.visible=false
    for(const n of loaded.keys())world.unload('lot:'+n)
    lastActive=-1
  }
  if(startAt===null)suspend()
  else focus(active,false)
  return {frame,pick,action,canWalk,cycle,select,restoreView,suspend,mirrorPass,dispose,
    get pending(){return world.assets.pending},
    get seatedShop(){
      const shop=loaded.get(active)?.shop
      return shop?.restView?shop:null
    },
    get lot(){return active},get x(){return active*SIDE}}
}
