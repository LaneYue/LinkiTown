import * as T from 'three'
import {mountShop, disposeTree, RADIUS, SIDE} from './shop.js'
import {makeScenery} from './scenery.js'

export const lotAt=x=>Math.max(0,Math.floor((x+SIDE/2)/SIDE))

// One row of addresses. The ground is hidden for the mirror pass, the buildings stay.
export function createStreet(scene,home,catalog,startAt,checkout){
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
  function unload(n,tile){
    removeTenant(tile)
    disposeTree(tile.ground)
    disposeTree(tile.objects)
    loaded.delete(n)
  }
  function dispose(){
    for(const [n,tile] of loaded)unload(n,tile)
    states.clear()
  }
  function failed(tile,error){
    console.error('店铺暂停运行',tile.meta.id,error)
    removeTenant(tile)
  }
  function load(lot){
    const entry=tenants.get(lot)
    const meta=entry?.meta??{id:'lot-'+lot,name:'空き地',lot,author:'月见坂',indoor:[0,0,0,0]}
    const objects=new T.Group(),ground=new T.Group(),walls=[]
    ground.position.x=objects.position.x=lot*SIDE
    scene.add(ground,objects)
    const block=(x,z,w,d)=>walls.push({x,z,w:w/2+RADIUS,d:d/2+RADIUS})
    const rain=makeScenery({ground,objects,home,meta,block})
    const tile={meta,ground,objects,walls,rain,shop:null}
    if(entry){
      try{
        if(!states.has(meta.id))states.set(meta.id,{})
        const announce=text=>{if(lot===active)home.store.announce(text)}
        tile.shop=mountShop(meta,entry.factory(),announce,states.get(meta.id),checkout)
        objects.add(tile.shop.root)
      }catch(error){failed(tile,error)}
    }
    loaded.set(lot,tile)
  }
  let lastActive=-1,lastWalking=false
  function focus(lot,walking){
    if(lastActive===lot && lastWalking===walking)return
    lastActive=active=lot
    lastWalking=walking
    const radius=walking?1:0
    homeBlock.ground.visible=homeBlock.objects.visible=lot<=radius
    for(const [n,tile] of loaded){
      const show=Math.abs(n-lot)<=radius
      tile.ground.visible=tile.objects.visible=show
      if(Math.abs(n-lot)>1)unload(n,tile)
    }
    for(let n=Math.max(1,lot-radius);n<=Math.min(last,lot+radius);n++){
      if(!loaded.has(n))load(n)
    }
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
  function frame(time,dt,walker,rainLevel){
    focus(walker?lotAt(walker.position.x):active,!!walker)
    if(walker)home.city.position.x=walker.position.x
    for(const tile of loaded.values()){
      if(!tile.ground.visible)continue
      tile.rain(time,rainLevel)
      try{tile.shop?.update(time,dt,walker?.position)}catch(error){failed(tile,error)}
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
    for(const [n,tile] of loaded)unload(n,tile)
    lastActive=-1
  }
  if(startAt===null)suspend()
  else focus(active,false)
  return {frame,pick,action,canWalk,cycle,select,restoreView,suspend,mirrorPass,dispose,get lot(){return active},get x(){return active*SIDE}}
}
