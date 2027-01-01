import * as T from 'three'
import {createHeadland} from './headland.js'
import {createMarket} from './market.js'
import {createHillside} from './hillside.js'
import {mountShop, disposeTree, RADIUS, SIDE} from './shop.js'
import {makeScenery,makeVacantLand} from './scenery.js'
import {registerBuilding} from '../render/buildings.js'
import {makeStreetFabric} from './street-fabric.js'
import {createTerrain} from './terrain.js'
import {createCanal} from './canal.js'
import {createTrain} from './train.js'
import {createInfill} from './infill.js'
import {createHorizon} from './horizon.js'
import {createWorldRain} from './rain.js'
import {createSignposts} from './signposts.js'
import {cellAt,createLayout,toLocal,EAST_WALK,HILL_CURB} from './layout.js'
import {createWorld} from '../runtime/world/index.js'

// Legacy single-row API. Use layout.atWorld(x,z) to resolve an actual address.
export {cellAt as lotAt} from './layout.js'

// Shops and their surroundings share one transform. Only the ground is hidden for reflections.
export function createStreet(scene,home,catalog,startAt,checkout,layout=createLayout(catalog),residents,viewCamera,reducedMotion){
  if(viewCamera && !viewCamera.isCamera && 'matches' in viewCamera && reducedMotion===undefined){
    reducedMotion=viewCamera
    viewCamera=null
  }
  const world=createWorld(scene)
  if(home&&!home.wind)home.wind={value:1}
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
  let vacant,fabricGround,terrain,terrainGround,canal,canalGround,canalWater
  let train,trainGround,infill,infillGround,horizon,horizonGround,market,hillside,worldRain,worldRainRoot,signposts
  let lastRainTime=-1,throttledCount=0
  function removeTenant(tile){
    trackCarrier(tile,false)
    tile.shadows?.dispose()
    tile.shadows=null
    try{tile.shop?.dispose()}catch(e){console.error(tile.meta.id,e)}
    tile.shop=null
  }
  function failed(tile,error){
    console.error('店铺暂停运行',tile.meta.id,error)
    home.environment?.probes?.remove(tile.plot.lot)
    removeTenant(tile)
  }
  function load(plot,scope){
    const {lot}=plot
    const entry=tenants.get(lot)
    const {meta}=entry
    const objects=new T.Group(),ground=new T.Group(),walls=[]
    scope.root.position.set(plot.x,plot.y??0,plot.z)
    scope.root.rotation.y=plot.yaw
    scope.root.add(ground,objects)
    const tile={meta,plot,ground,objects,walls,shop:null,measuredTopY:plot.maxHeight,pendingDt:0,skipCount:0,wasHere:false}
    scope.onDispose(()=>{
      loaded.delete(lot)
      removeTenant(tile)
      disposeTree(scope.root)
    })
    const block=(x,z,w,d)=>walls.push({x,z,w:w/2+RADIUS,d:d/2+RADIUS})
    try{
      const announce=text=>{if(lot===current.lot)home.store.announce(text)}
      tile.shop=mountShop(meta,entry.factory(),announce,{},checkout,{
        assets:world.assets,storage:home.storage,maxHeight:plot.maxHeight,
        weather:home.environment?.weather,environment:home.environment,
        onCarrier:()=>trackCarrier(tile,!!tile.shop?.heldItem),
        openMenu:home.openMenu && ((config,signal)=>lot===current.lot && home.openMenu(config,signal))
      })
      const bounds=new T.Box3().setFromObject(tile.shop.root)
      if(plot.advance){
        // Validate in the tenant's own frame first. A revised awning or step
        // may use some of the margin originally surveyed for this shop.
        let front=bounds.max.z
        for(const wall of tile.shop.blocks)front=Math.max(front,wall[3])
        for(const box of tile.shop.cuboids)front=Math.max(front,box.bounds.max.z)
        const limit=plot.tier==='hill'?HILL_CURB-2.2:EAST_WALK
        if(front+plot.advance>limit){
          plot.advance=Math.max(0,limit-front)
          home.environment?.probes?.refresh?.()
        }
        tile.shop.root.position.z=plot.advance
      }
      objects.add(tile.shop.root)
      tile.shadows=registerBuilding(tile.shop.root,home.environment)
      if(Number.isFinite(bounds.max.y))tile.measuredTopY=bounds.max.y
    }catch(error){failed(tile,error)}
    tile.rain=makeScenery({ground,objects,home,meta,plot,block,alleys:layout.alleys,worldRain:layout.terraced})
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
    const streetPosts=[]
    world.load('fabric',scope=>{
      fabricGround=new T.Group()
      const fabricObjects=new T.Group()
      scope.root.add(fabricGround,fabricObjects)
      scope.onDispose(()=>{fabricGround=null;disposeTree(scope.root)})
      makeStreetFabric({ground:fabricGround,objects:fabricObjects,home,layout,streetPosts})
    })
    if(layout.terraced){
      world.load('terrain',scope=>{
        terrainGround=new T.Group()
        const terrainObjects=new T.Group()
        scope.root.add(terrainGround,terrainObjects)
        scope.onDispose(()=>{terrain=terrainGround=null;disposeTree(scope.root)})
        terrain=createTerrain({ground:terrainGround,objects:terrainObjects,home,layout,streetPosts})
        createHeadland({objects:terrainObjects,home,layout})
      })
      world.load('canal',scope=>{
        canalGround=new T.Group()
        canalWater=new T.Group()
        const canalObjects=new T.Group()
        scope.root.add(canalGround,canalWater,canalObjects)
        scope.onDispose(()=>{canal=canalGround=canalWater=null;disposeTree(scope.root)})
        canal=createCanal({ground:canalGround,water:canalWater,objects:canalObjects,home,layout})
      })
      world.load('train',scope=>{
        trainGround=new T.Group()
        const trainObjects=new T.Group()
        scope.root.add(trainGround,trainObjects)
        scope.onDispose(()=>{train=trainGround=null;disposeTree(scope.root)})
        train=createTrain({ground:trainGround,objects:trainObjects,home})
      })
      world.load('infill',scope=>{
        infillGround=new T.Group()
        const infillObjects=new T.Group()
        scope.root.add(infillGround,infillObjects)
        scope.onDispose(()=>{infill=infillGround=null;disposeTree(scope.root)})
        infill=createInfill({ground:infillGround,objects:infillObjects,home,layout})
      })
      world.load('horizon',scope=>{
        horizonGround=new T.Group()
        const horizonObjects=new T.Group()
        scope.root.add(horizonGround,horizonObjects)
        scope.onDispose(()=>{horizon=horizonGround=null;disposeTree(scope.root)})
        horizon=createHorizon({ground:horizonGround,objects:horizonObjects,home,layout})
      })
      if(layout.market)world.load('market',scope=>{
        scope.onDispose(()=>{market=null;disposeTree(scope.root)})
        market=createMarket(scope.root,layout.market,home)
      })
      if(layout.hillside)world.load('hillside',scope=>{
        scope.onDispose(()=>{hillside=null;disposeTree(scope.root)})
        hillside=createHillside(scope.root,layout.hillside,home)
      })
      world.load('rain',scope=>{
        worldRainRoot=scope.root
        scope.onDispose(()=>{worldRain=worldRainRoot=null;disposeTree(scope.root)})
        const extraRoofs=infill.roofs.concat(market?.roofs??[],hillside?.roofs??[])
        worldRain=createWorldRain({root:worldRainRoot,layout,loaded,groundHeightAt,extraRoofs})
      })
      world.load('signposts',scope=>{
        const signpostObjects=new T.Group()
        scope.root.add(signpostObjects)
        scope.onDispose(()=>{signposts=null;disposeTree(scope.root)})
        signposts=createSignposts({objects:signpostObjects,home,layout})
      })
    }
  }catch(error){
    world.dispose()
    throw error
  }
  function setLot(lot){
    if(!world.closed)current=layout.lookup(lot)??current
  }
  function refreshBuilding(lot){
    loaded.get(lot)?.shadows?.refresh()
  }
  function canWalk(x,z,feet){
    if(!Number.isFinite(x) || !Number.isFinite(z) || world.closed || residents?.blocks(x,z))return false
    const margin=SIDE/2-RADIUS
    if(market && x>maxX+margin){
      if(z<layout.market.minZ+RADIUS)return hillside.canWalk(x,z,feet)
      return market.canWalk(x,z)
    }
    if(x<minX-margin || x>maxX+margin || z<minZ-margin || z>maxZ+margin)return false
    const plot=layout.atWorld(x,z)
    if(!plot)return false
    if(train && !train.canWalk(x,z))return false
    if(infill && !infill.canWalk(x,z))return false
    if(terrain && !terrain.canWalk(x,z))return false
    if(canal && !canal.canWalk(x,z))return false
    if(plot.lot===0 || plot.empty)return true
    const tile=loaded.get(plot.lot)
    const local=toLocal(plot,x,z)
    return !tile.walls.some(b=>Math.abs(local.x-b.x)<b.w && Math.abs(local.z-b.z)<b.d) &&
      (!tile.shop || tile.shop.accessible(local.x,local.z-(plot.advance??0)))
  }
  function updateWorldRain(center,time,rainLevel){
    if(!worldRain || !center)return
    worldRain.update(center,time,rainLevel)
    lastRainTime=time
  }
  function preloadNeighborhood(px,pz,visitLot){
    if(!visitLot)return
    const cx=cellAt(px),cz=cellAt(pz)
    const visited=new Set()
    for(let z=cz-1;z<=cz+1;z++)for(let x=cx-1;x<=cx+1;x++){
      const plot=layout.at(x,z)
      if(!plot || plot.lot===0 || visited.has(plot.lot))continue
      visited.add(plot.lot)
      const tile=loaded.get(plot.lot)
      visitLot(plot.lot,tile?.walls??emptyWalls,tile?.shop,plot)
    }
  }
  // Physics needs neighbours before movement. Shops need the final feet and
  // camera pose, including any change of seat, after movement.
  function prepare(time,walker,visitLot){
    if(walker)current=layout.atWorld(walker.position.x,walker.position.z)??current
    const rm=Boolean(reducedMotion?.matches)
    residents?.update(time)
    train?.update(time,{reducedMotion:rm,walkerPos:walker?.position??null})
    if(walker && visitLot)preloadNeighborhood(walker.position.x,walker.position.z,visitLot)
  }
  function updateShops(time,dt,walker,rainLevel){
    if(walker)current=layout.atWorld(walker.position.x,walker.position.z)??current
    const rm=Boolean(reducedMotion?.matches)
    const windLevel=rm?0:.35+.65*T.MathUtils.clamp(rainLevel??0,0,1)
    if(home?.environment?.uniforms){
      home.environment.uniforms.uTime.value=time
      home.environment.uniforms.uWind.value=windLevel
    }
    if(home?.wind)home.wind.value=windLevel
    canal?.update(time,rainLevel)
    horizon?.update(time,{reducedMotion:rm})
    if(worldRain && walker?.position && lastRainTime!==time){
      worldRain.update(walker.position,time,rainLevel)
      lastRainTime=time
    }
    let farThrottled=0, isolation=0, quiet=false
    for(const tile of loaded.values()){
      tile.rain(time,rainLevel)
      try{
        const here=!!walker && tile.meta.lot===current.lot
        let runUpdate=true
        let stepDt=dt
        if(layout.terraced && walker?.position && !here && !tile.wasHere && !tile.shop?.heldItem){
          const dist=Math.hypot(walker.position.x-tile.plot.x,walker.position.z-tile.plot.z)
          if(dist>45){
            farThrottled++
            tile.pendingDt+=dt
            tile.skipCount=(tile.skipCount+1)%4
            if(tile.skipCount!==0){
              runUpdate=false
            }else{
              stepDt=tile.pendingDt
              tile.pendingDt=0
            }
          }else if(tile.pendingDt>0){
            stepDt+=tile.pendingDt
            tile.pendingDt=0
            tile.skipCount=0
          }
        }else if(tile.pendingDt>0){
          stepDt+=tile.pendingDt
          tile.pendingDt=0
          tile.skipCount=0
        }
        if(runUpdate){
          tile.shop?.update(time,stepDt,walker?.position,home.store?.audio?.muted,here?viewCamera:null)
          trackCarrier(tile,!!tile.shop?.heldItem)
          tile.wasHere=here
        }
        if(here && tile.shop){
          quiet=tile.shop.quiet
          isolation=tile.shop.rainIsolation
        }
      }catch(error){failed(tile,error)}
    }
    throttledCount=farThrottled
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
    const signpost=signposts?.pick(camera,x,y)
    if(signpost)return signpost
    const sign=infill?.pick(camera,x,y)
    if(sign)return sign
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
    if(fabricGround)fabricGround.visible=!mirroring
    if(terrainGround)terrainGround.visible=!mirroring
    if(canalGround)canalGround.visible=!mirroring
    if(canalWater)canalWater.visible=!mirroring
    if(trainGround)trainGround.visible=!mirroring
    if(infillGround)infillGround.visible=!mirroring
    if(horizonGround)horizonGround.visible=!mirroring
    if(market)market.ground.visible=!mirroring
    if(hillside)hillside.ground.visible=!mirroring
    if(worldRainRoot)worldRainRoot.visible=!mirroring
    for(const tile of loaded.values())tile.ground.visible=!mirroring && tile.objects.visible
  }
  function groundHeightAt(x,z){
    const plot=layout.atWorld(x,z)
    if(hillside && plot===layout.hillside)return hillside.groundHeightAt(x,z)
    if(layout.terraced && layout.inSpine?.(cellAt(x),cellAt(z))){
      const ry=train?.groundHeightAt(x,z)
      if(ry!=null)return ry
      const cy=canal?.groundHeightAt(x,z)
      if(cy!=null)return cy
      const ty=terrain?.groundHeightAt(x,z)
      if(ty!=null)return ty
    }
    return (plot?.y??0)+.005
  }
  function loadTerrainColliders(physics,scope,col,row){
    if(hillside && col===layout.hillside.col && row===layout.hillside.row){
      hillside.loadColliders(physics,scope)
      return
    }
    if(market && col===layout.market.col && row===layout.market.row){
      market.loadColliders(physics,scope)
      return
    }
    if(col===-1){
      train?.loadCellColliders(physics,scope,col,row)
      return
    }
    if(row===2)canal?.loadCellColliders(physics,scope,col,row)
    else terrain?.loadCellColliders(physics,scope,col,row)
    infill?.loadCellColliders(physics,scope,col,row)
  }
  function setReflectionMode(mode){
    canal?.setReflectionMode(mode)
  }
  return {frame,prepare,updateShops,pick,action,useHeld,canWalk,setLot,mirrorPass,groundHeightAt,loadTerrainColliders,setReflectionMode,updateWorldRain,preloadNeighborhood,dispose:world.dispose,
    refreshBuilding,
    get layout(){return layout},
    get train(){return train},
    get infill(){return infill},
    get horizon(){return horizon},
    get worldRain(){return worldRain},
    get signposts(){return signposts},
    get throttledCount(){return throttledCount},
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
