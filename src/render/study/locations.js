import {buildingFrame} from '../../city/layout.js'

// World metres, [eye, target]. Keep poses fixed across all render profiles.
export const shots={
  alley:['石阶横丁',[42.5,1.62,-6.2],[42.5,3.1,-17.5]],
  eaves:['雨庭门前投影',[1.8,1.7,8.3],[0,1.7,14.1]],
  crossing:['列车道口',[-11.2,1.65,9.6],[-17.2,1.75,8]],
  entrance:['便利店移门',[-.8,1.62,4.3],[-.72,1.36,.62]],
  postal:['邮差与街沿',[-3.2,1.52,5.7],[-1.8,1.1,3.07]],
  awning:['临街檐影',[13.55,1.59,7.2],[15.8,1.45,1.3]],
  alleySide:['石阶中段',[41.38,2.84,-12.8],[43.2,4.62,-19.1]],
  slope:['月见坂',[6.23,1.61,-7.25],[5.55,3,-16.9]],
  main:['月见本通',[-8.3,1.6,6.4],[14,1.96,5.3]],
  bridge:['月见川',[6.5,-.81,35.9],[11.3,-1.36,28.9]],
  shore:['岸边浅水',[12.7,-.81,34.28],[13.2,-3.41,30.6]],
  stream:['石桥望川',[-2.94,1.62,29.1],[8.4,-2.3,29.1]],
  sign:['站前案内板',[-10.3,1.59,17],[-11.8,1.63,11.4]],
  shop:['售货机',[-5.02,1.64,4.25],[-5.18,1.5,1.53]],
  prices:['价签近景',[-5.79,1.734,3.46],[-5.79,1.29,1.57]],
  storeSign:['隔街看灯箱',[-4.8,1.58,7.45],[-4.55,1.59,1.57]],
  table:['雨庭餐桌',[1.09,1.839,15.59],[2.59,1.149,17.48]],
  coffee:['Sonder 吧台',[15.77,1.76,.19],[14.28,1.31,-1.62]],
  overlook:['展望台',[14.3,5.82,-13.4],[22.7,1.65,6.8]],
  garden:['紫阳花',[0,5.82,-18.45],[2.3,4.82,-14.8]],
  sonderFacade:['Sonder 门面',[16,2.05,8.2],[16,2.35,.8]],
  katamenFacade:['片面堂门面',[48,1.85,7.6],[48,1.85,14.2]],
  materialLab:['材质库与墙面对照',[48,1.85,5.2],[48,1.25,-2.4]],
  nprSpec:['NPR 高光对照',[48.1,1.28,2.85],[48.05,.96,1.55]]
}

// Shop-anchored shots in shop-local metres ([shopId, eye, target]).
// Resolved from the active layout plot (x, y, z, facing) at runtime so
// relocating a shop across lots or elevation tiers keeps the shot aligned.
export const shopShots={
  eaves:['amaniwa',[-1.8,1.7,7.7],[0,1.7,1.9]],
  awning:['komorebi',[-2.45,1.59,7.2],[-.2,1.45,1.3]],
  sonderFacade:['komorebi',[0,2.05,8.2],[0,2.35,.8]],
  katamenFacade:['katamen',[0,1.85,8.4],[0,1.85,1.8]]
}

function localToWorld(plot,[lx,ly,lz]){
  const cos=plot.cos??1,sin=plot.sin??0,y=plot.y??plot.elevation??0
  return [
    Number((plot.x+cos*lx+sin*lz).toFixed(4)),
    Number((y+ly).toFixed(4)),
    Number((plot.z-sin*lx+cos*lz).toFixed(4))
  ]
}

function findPlot(layout,shopId){
  const plots=layout?.byLot?.values?.()
  if(!plots)return null
  for(const plot of plots){
    if(plot?.id===shopId&&Number.isFinite(plot.x)&&Number.isFinite(plot.z))return plot
  }
  return null
}

// Time in seconds, eye in world coordinates, yaw and pitch in degrees.
// Angles are continuous through the turn at the top of the stairs.
export const routes={
  climb:['登阶回望',[
    [0,42.5,1.62,-6.2,0,8],
    [1,42.5,1.62,-8,0,9],
    [5,42.15,3.72,-16,0,8],
    [9,42.5,5.82,-24,0,0],
    [10,42.5,5.82,-26,0,0],
    [13,42.5,5.82,-26,180,-16]
  ]],
  street:['沿街进雨庭',[
    [0,-6.3,1.6,5.8,0,0],
    [3,-1.8,1.6,6.5,-77,1],
    [6,0,1.6,8,-180,0],
    [9,0,1.75,13.8,-180,0],
    [11,0,1.85,16.35,-180,-3],
    [13,0,1.85,16.7,-125,-13]
  ]],
  bank:['沿河横移',[
    [0,3,-.81,36.8,-31,-9],
    [5,12,-.81,36.8,0,-10],
    [10,21,-.81,36.8,48,-8]
  ]]
}

export function poseAt(id,seconds=0,layout=null){
  if(Object.hasOwn(shopShots,id)){
    const [shopId,localEye,localTarget]=shopShots[id]
    const plot=buildingFrame(findPlot(layout,shopId))
    if(plot)return [localToWorld(plot,localEye),localToWorld(plot,localTarget)]
  }
  if(Object.hasOwn(shots,id))return shots[id].slice(1)
  const [,keys]=routes[id]
  let i=1
  while(i<keys.length-1&&seconds>keys[i][0])i++
  const a=keys[i-1],b=keys[i]
  const t=Math.max(0,Math.min(1,(seconds-a[0])/(b[0]-a[0])))
  const [,x,y,z,heading,tilt]=a.map((v,k)=>v+t*(b[k]-v))
  const yaw=heading*Math.PI/180,pitch=tilt*Math.PI/180
  return [[x,y,z],[x-Math.sin(yaw)*Math.cos(pitch),y+Math.sin(pitch),z-Math.cos(yaw)*Math.cos(pitch)]]
}

export function frameTimes(times){
  const sorted=times.slice().sort((a,b)=>a-b)
  const p=q=>sorted.length?Number(sorted[Math.ceil(sorted.length*q)-1].toFixed(2)):null
  return {samples:sorted.length,p50:p(.50),p95:p(.95)}
}
