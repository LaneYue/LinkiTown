import * as T from 'three'
import {mountShop, disposeTree, RADIUS, SIDE} from './shop.js'
import {makeScenery} from './scenery.js'
import {createWorld} from '../runtime/world/index.js'

export const lotAt=x=>Math.max(0,Math.floor((x+SIDE/2)/SIDE))

// One row of addresses. The ground is hidden for the mirror pass, the buildings stay.
export function createStreet(scene,home,catalog,startAt,checkout){
  const world=createWorld(scene)
  const tenants=new Map(catalog.map(shop=>[shop.meta.lot,shop]))
  const last=Math.max(0,...tenants.keys())
  const loaded=new Map()
  let active=catalog.find(s=>s.meta.id===startAt)?.meta.lot??0
  function removeTenant(tile){
    try{tile.shop?.dispose()}catch(e){console.error(tile.meta.id,e)}
    tile.shop=null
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
        const announce=text=>{if(lot===active)home.store.announce(text)}
        tile.shop=mountShop(meta,entry.factory(),announce,{},checkout,{
          assets:world.assets,storage:home.storage,
          openMenu:home.openMenu && ((config,signal)=>lot===active && home.openMenu(config,signal))
        })
        objects.add(tile.shop.root)
      }catch(error){failed(tile,error)}
    }
    loaded.set(lot,tile)
  }
  // Keep the actual shops and the road across vacant lots in one scene.
  // Only the ground player's collision neighbourhood changes as they travel.
  try{
    for(let n=1;n<=last;n++)world.load('lot:'+n,scope=>load(n,scope))
  }catch(error){
    world.dispose()
    throw error
  }
  function setLot(lot){
    if(!world.closed && Number.isInteger(lot) && lot>=0 && lot<=last)active=lot
  }
  function canWalk(x,z){
    if(!Number.isFinite(x) || !Number.isFinite(z))return false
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
    if(walker)setLot(lotAt(walker.position.x))
    for(const tile of loaded.values()){
      tile.rain(time,rainLevel)
      try{tile.shop?.update(time,dt,walker?.position)}catch(error){failed(tile,error)}
      if(walker && Math.abs(tile.meta.lot-active)<=1)visitLot?.(tile.meta.lot,tile.walls,tile.shop)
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
  function mirrorPass(mirroring){
    home.ground.visible=!mirroring && home.town.visible
    for(const tile of loaded.values())tile.ground.visible=!mirroring && tile.objects.visible
  }
  return {frame,pick,action,canWalk,setLot,mirrorPass,dispose:world.dispose,
    get pending(){return world.assets.pending},
    get seatedShop(){
      const shop=loaded.get(active)?.shop
      return shop?.restView?shop:null
    },
    get lot(){return active},get x(){return active*SIDE}}
}
