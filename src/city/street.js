import * as T from 'three'
import {mountShop, disposeTree, RADIUS, SIDE} from './shop.js'
import {makeScenery,makeVacantLand} from './scenery.js'
import {createLayout,toLocal} from './layout.js'
import {createWorld} from '../runtime/world/index.js'

// Legacy single-row API. Use layout.atWorld(x,z) to resolve an actual address.
export {cellAt as lotAt} from './layout.js'

// Shops and their surroundings share one transform. Only the ground is hidden for reflections.
export function createStreet(scene,home,catalog,startAt,checkout,layout=createLayout(catalog),residents,viewCamera){
  const world=createWorld(scene)
  const tenants=new Map(catalog.map(shop=>[shop.meta.lot,shop]))
  const {minX,maxX,minZ,maxZ}=layout
  const emptyWalls=[]
  const loaded=new Map()
  let current=layout.lookup(catalog.find(s=>s.meta.id===startAt)?.meta.lot??0)
  // The most recent pickup owns both the foreground and F. Older servings
  // stay parked until the new one is put down, finished or unloaded. Moving
  // between lots or changing a serving's label never changes that order.
  const carriers=[]
  const targetOwners=new WeakMap()
  function trackCarrier(tile,holding){
    const index=carriers.indexOf(tile)
    if(holding&&index<0)carriers.push(tile)
    if(!holding&&index>=0)carriers.splice(index,1)
  }
  let vacant
  function removeTenant(tile){
    trackCarrier(tile,false)
    try{tile.shop?.dispose()}catch(e){console.error(tile.meta.id,e)}
    tile.shop=null
  }
  function failed(tile,error){
    console.error('店铺暂停运行',tile.meta.id,error)
    removeTenant(tile)
  }
  function load(plot,scope){
    const {lot}=plot
    const entry=tenants.get(lot)
    const {meta}=entry
    const objects=new T.Group(),ground=new T.Group(),walls=[]
    scope.root.position.set(plot.x,0,plot.z)
    scope.root.rotation.y=plot.yaw
    scope.root.add(ground,objects)
    const tile={meta,ground,objects,walls,shop:null}
    scope.onDispose(()=>{
      loaded.delete(lot)
      removeTenant(tile)
      disposeTree(scope.root)
    })
    const block=(x,z,w,d)=>walls.push({x,z,w:w/2+RADIUS,d:d/2+RADIUS})
    tile.rain=makeScenery({ground,objects,home,meta,block,alleys:layout.alleys})
    try{
      const announce=text=>{if(lot===current.lot)home.store.announce(text)}
      tile.shop=mountShop(meta,entry.factory(),announce,{},checkout,{
        assets:world.assets,storage:home.storage,
        onCarrier:()=>trackCarrier(tile,!!tile.shop?.heldItem),
        openMenu:home.openMenu && ((config,signal)=>lot===current.lot && home.openMenu(config,signal))
      })
      objects.add(tile.shop.root)
    }catch(error){failed(tile,error)}
    loaded.set(lot,tile)
  }
  // Keep the actual shops and the road across vacant lots in one scene.
  // Only the ground player's collision neighbourhood changes as they travel.
  try{
    for(const plot of layout.byLot.values()){
      if(plot.lot)world.load('lot:'+plot.lot,scope=>load(plot,scope))
    }
    if(layout.gaps.length)world.load('vacant',scope=>{
      vacant=scope.root
      scope.onDispose(()=>disposeTree(vacant))
      makeVacantLand(vacant,home,layout.gaps)
    })
  }catch(error){
    world.dispose()
    throw error
  }
  function setLot(lot){
    if(!world.closed)current=layout.lookup(lot)??current
  }
  function canWalk(x,z){
    if(!Number.isFinite(x) || !Number.isFinite(z))return false
    const margin=SIDE/2-RADIUS
    if(x<minX-margin || x>maxX+margin || z<minZ-margin || z>maxZ+margin)return false
    const plot=layout.atWorld(x,z)
    if(!plot || world.closed || residents?.blocks(x,z))return false
    if(plot.lot===0 || plot.empty)return true
    const tile=loaded.get(plot.lot)
    const local=toLocal(plot,x,z)
    return !tile.walls.some(b=>Math.abs(local.x-b.x)<b.w && Math.abs(local.z-b.z)<b.d) &&
      (!tile.shop || tile.shop.accessible(local.x,local.z))
  }
  // Physics needs neighbours before movement. Shops need the final feet and
  // camera pose, including any change of seat, after movement.
  function prepare(time,walker,visitLot){
    if(walker)current=layout.atWorld(walker.position.x,walker.position.z)??current
    residents?.update(time)
    if(walker && visitLot){
      for(let z=current.row-1;z<=current.row+1;z++)for(let x=current.col-1;x<=current.col+1;x++){
        const plot=layout.at(x,z)
        if(!plot || plot.lot===0)continue
        const tile=loaded.get(plot.lot)
        visitLot(plot.lot,tile?.walls??emptyWalls,tile?.shop,plot)
      }
    }
  }
  function updateShops(time,dt,walker,rainLevel){
    if(walker)current=layout.atWorld(walker.position.x,walker.position.z)??current
    let isolation=0, quiet=false
    for(const tile of loaded.values()){
      tile.rain(time,rainLevel)
      try{
        const here=!!walker && tile.meta.lot===current.lot
        tile.shop?.update(time,dt,walker?.position,home.store?.audio?.muted,here?viewCamera:null)
        trackCarrier(tile,!!tile.shop?.heldItem)
        if(here && tile.shop){
          quiet=tile.shop.quiet
          isolation=tile.shop.rainIsolation
        }
      }catch(error){failed(tile,error)}
    }
    home.store?.audio?.setRainIsolation?.(isolation)
    home.store?.audio?.setQuiet?.(quiet)
  }
  function frame(time,dt,walker,rainLevel,visitLot){
    prepare(time,walker,visitLot)
    updateShops(time,dt,walker,rainLevel)
  }
  function pick(camera,x=0,y=0){
    const resident=residents?.pick(camera,x,y)
    if(resident)return resident
    const tile=loaded.get(current.lot)
    try{
      const item=tile?.shop?.pick(camera,x,y)
      if(item){targetOwners.set(item,tile);return item}
    }catch(error){failed(tile,error);return null}
    // Center aim assists conversation only when neither model nor shop was hit.
    return x===0 && y===0 ? residents?.facing(camera)??null : null
  }
  function action(item){
    if(!item?.use)return home.store.action(item)
    const owner=targetOwners.get(item)
    const trackTile=owner??loaded.get(current.lot)
    try{
      item.use()
      if(trackTile)trackCarrier(trackTile,!!trackTile.shop?.heldItem)
    }catch(error){
      if(owner)failed(owner,error)
      else console.error('交互失败',error)
    }
  }
  function useHeld(){
    while(carriers.length){
      const tile=carriers.at(-1)
      const item=tile.shop?.heldItem
      if(!item){carriers.pop();continue}
      try{
        item.use()
        trackCarrier(tile,!!tile.shop?.heldItem)
      }catch(error){failed(tile,error)}
      return true
    }
    return false
  }
  function mirrorPass(mirroring){
    home.ground.visible=!mirroring && home.town.visible
    if(vacant)vacant.visible=!mirroring
    for(const tile of loaded.values())tile.ground.visible=!mirroring && tile.objects.visible
  }
  return {frame,prepare,updateShops,pick,action,useHeld,canWalk,setLot,mirrorPass,dispose:world.dispose,
    get pending(){return world.assets.pending},
    // A carried object stays with the walker when crossing a lot boundary.
    get heldItem(){
      while(carriers.length){
        const item=carriers.at(-1).shop?.heldItem
        if(item)return item
        carriers.pop()
      }
      return null
    },
    get seatedShop(){
      const shop=loaded.get(current.lot)?.shop
      return shop?.restView?shop:null
    },
    get lot(){return current.lot},get x(){return current.x},get plot(){return current},
    alleys:layout.alleys}
}
