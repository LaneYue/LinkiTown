// Grid coordinates are in lots. Model, camera and physics coordinates are in metres.
export const SIDE=16
// In a multi-row town reserve a lane on each side and behind every shop.
export const ALLEY_EDGE=6.8
export const CURB=3.64
const home=Object.freeze({lot:0,id:'tsukimi',name:'月见便利店'})
const directions=['south','east','north','west']
const key=(x,z)=>x+','+z
export const cellAt=n=>Math.floor(n/SIDE+.5)

export function address({lot,position,facing='south',id}){
  if(position===undefined)position={x:lot,z:0}
  // Keep sub-centimetre Rapier contacts representable in float32.
  if(!position || typeof position!=='object' || Array.isArray(position) ||
    Object.keys(position).some(k=>k!=='x' && k!=='z') ||
    ![position.x,position.z].every(v=>Number.isInteger(v) && Math.abs(v)<=1024))
    throw Error(id+' · position 须含整数 x、z，范围为 −1024 到 1024 格。')
  const turn=directions.indexOf(facing)
  if(turn<0)throw Error(id+' · facing 应为 north、east、south 或 west。')
  const {x:col,z:row}=position
  // Exact quarter turns keep collision boxes axis-aligned at every orientation.
  return {id,lot,col,row,x:col*SIDE,z:row*SIDE,facing,yaw:turn*Math.PI/2,
    cos:[1,0,-1,0][turn],sin:[0,1,0,-1][turn]}
}

export function toWorld(plot,x,z){
  return {x:plot.x+plot.cos*x+plot.sin*z,z:plot.z-plot.sin*x+plot.cos*z}
}
export function toLocal(plot,x,z){
  x-=plot.x
  z-=plot.z
  return {x:plot.cos*x-plot.sin*z,z:plot.sin*x+plot.cos*z}
}

export function createLayout(catalog){
  const shops=[home,...catalog.map(({meta})=>meta).sort((a,b)=>a.lot-b.lot)]
  const byLot=new Map(),cells=new Map(),rows=new Map()
  let left=0,right=0,top=0,bottom=0,alleys=false
  for(const meta of shops){
    const plot=address(meta)
    const {col,row,lot}=plot
    const previous=cells.get(key(col,row))
    if(previous)throw Error(meta.id+' 与 '+previous.id+' 的地块坐标重复 ('+col+', '+row+')')
    if(byLot.has(lot))throw Error(meta.id+' 与 '+byLot.get(lot).id+' 的 lot 重复 '+lot)
    cells.set(key(col,row),plot)
    byLot.set(lot,plot)
    if(!rows.has(row))rows.set(row,[])
    rows.get(row).push(col)
    left=Math.min(left,col)
    right=Math.max(right,col)
    top=Math.min(top,row)
    bottom=Math.max(bottom,row)
    if(row!==0 || plot.yaw!==0)alleys=true
  }
  // Batch empty land into strips. Even a distant address needs only O(shops)
  // surfaces, and only the 3×3 walking neighbourhood gets physics bodies.
  const gaps=[]
  function gap(x,z,w,d){
    if(w && d)gaps.push({x:(x+(w-1)/2)*SIDE,z:(z+(d-1)/2)*SIDE,w,d})
  }
  let next=top
  for(const row of [...rows.keys()].sort((a,b)=>a-b)){
    gap(left,next,right-left+1,row-next)
    let start=left
    for(const col of rows.get(row).sort((a,b)=>a-b)){
      gap(start,row,col-start,1)
      start=col+1
    }
    gap(start,row,right-start+1,1)
    next=row+1
  }
  function at(col,row){
    if(!Number.isInteger(col) || !Number.isInteger(row) ||
      col<left || col>right || row<top || row>bottom)return null
    const plot=cells.get(key(col,row))
    if(plot)return plot
    // Preserve the original unclaimed street numbers without shadowing a moved shop.
    const lot=row===0 && col>0 && !byLot.has(col)?col:'empty:'+key(col,row)
    return {...address({lot,position:{x:col,z:row}}),empty:true}
  }
  function lookup(lot){
    return byLot.get(lot)??(Number.isInteger(lot) && lot>0 && !cells.has(key(lot,0))?at(lot,0):null)
  }
  function atWorld(x,z){return at(cellAt(x),cellAt(z))}
  return {shops,byLot,gaps,alleys,at,atWorld,lookup,
    minX:left*SIDE,maxX:right*SIDE,minZ:top*SIDE,maxZ:bottom*SIDE}
}
