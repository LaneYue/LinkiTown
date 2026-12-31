import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {SEASIDE_PLATFORM as platform, STATION_BLOCKS} from './seaside-station.js'
import {RADIUS} from './shop.js'
import {makeAshlarFlagstoneTexture, makeWetCedarDeckTexture, GROUND_PALETTE} from './ground-textures.js'
import {createWetMaterial} from './wet-shader.js'
import {R} from '../runtime/physics/index.js'

const bridgeY=6.65, bridgeZ=-43, half=1.2
const top=bridgeZ+half
const hill={x:-10.35,foot:-35.4,y:4.205}
const coast={x:-21.4,foot:platform.minZ,y:platform.topY}
const landingEnd=-32.35, promenadeEnd=22.2
const road=.005
const lamps=[1.65,13.5,21.8]
const benchX=-22.67,benchZ=17.6
const promenadeBlocks=[[benchX-.29,benchZ-1.24,benchX+.32,benchZ+1.24],
  [-23.69,6.46,-23.31,7.62],[-20.5,3.52,-19.45,4.43],[-20.5,11.57,-19.45,12.59],
  ...lamps.map(z=>[-23.675,z-.055,-23.565,z+.055])]
const blocks=[...STATION_BLOCKS,...promenadeBlocks]

// Both routes turn onto the deck above the catenary. The track at grade stays closed.
export function accessHeight(x,z){
  if(z>=bridgeZ-half+RADIUS&&z<=top&&x>=coast.x-half+RADIUS&&x<=hill.x+half-RADIUS)return bridgeY
  for(const leg of [hill,coast]){
    if(z>=top&&z<=leg.foot&&Math.abs(x-leg.x)<=half-RADIUS)
      return T.MathUtils.lerp(bridgeY,leg.y,(z-top)/(leg.foot-top))
  }
  if(x>=hill.x-half+RADIUS&&x<=-8&&z>=hill.foot&&z<=landingEnd-RADIUS)return hill.y
  if(z>=platform.minZ&&z<=promenadeEnd-RADIUS&&x>=platform.minX+RADIUS+.09&&x<=platform.maxX-RADIUS-.09){
    for(const [l,n,r,s] of blocks){
      if(x>l-RADIUS&&x<r+RADIUS&&z>n-RADIUS&&z<s+RADIUS)return null
    }
    return z<=platform.maxZ?platform.topY:road
  }
  return null
}

export function addStationColliders(physics,scope,row){
  function floor(x,y,z,w,d,pitch=0,h=.28){
    const {sin,cos}=Math
    const part=physics.body({type:'fixed',
      position:{x,y:y-h*cos(pitch)/2,z:z-h*sin(pitch)/2},
      rotation:{x:sin(pitch/2),y:0,z:0,w:cos(pitch/2)},
      shape:new R.Cuboid(w/2,h/2,d/2)})
    scope.onDispose(part.dispose)
  }
  // Each span is owned by one cell; its full length is inside that cell's 3x3 neighbourhood.
  if(row===-3){
    floor((hill.x+coast.x)/2,bridgeY,bridgeZ,hill.x-coast.x+2*half,2*half)
    for(const leg of [hill,coast]){
      const run=leg.foot-top,rise=bridgeY-leg.y
      floor(leg.x,(leg.y+bridgeY)/2,(top+leg.foot)/2,2*half,Math.hypot(run,rise)+.02,Math.atan2(rise,run))
    }
    floor((hill.x-half-8)/2,hill.y,(hill.foot+landingEnd)/2,-8-hill.x+half,landingEnd-hill.foot)
  }
  if(row===-1){
    floor(coast.x,coast.y,(platform.minZ+platform.maxZ)/2,platform.maxX-platform.minX,platform.maxZ-platform.minZ)
    for(const [l,n,r,s] of STATION_BLOCKS)floor((l+r)/2,2.75,(n+s)/2,r-l,s-n,0,2.75)
  }
  if(row===1){
    floor(coast.x,road,(promenadeEnd+platform.maxZ)/2,platform.maxX-platform.minX,promenadeEnd-platform.maxZ)
    for(const [l,n,r,s] of promenadeBlocks)floor((l+r)/2,1.1,(n+s)/2,r-l,s-n,0,1.1)
  }
}

function wayfinding(objects,box){
  const station=['海岸站','SEASIDE STATION'], plaza=['坂顶广场','HILL PLAZA']
  const signs=[
    // Approaching from the plaza faces west, so north is on the right.
    [hill.x-half,(landingEnd+hill.foot)/2,hill.y,Math.PI/2,station,'→'],
    [hill.x,bridgeZ-half,bridgeY,0,station,'←'],
    [coast.x,bridgeZ-half,bridgeY,0,plaza,'→'],
    [coast.x,coast.foot,coast.y,0,plaza,'↑'],
    [coast.x,coast.foot,coast.y,Math.PI,station,'↑'],
    [hill.x,landingEnd,hill.y,Math.PI,plaza,'←']
  ]
  const canvas=typeof document!=='undefined'?document.createElement('canvas'):null
  if(canvas){canvas.width=512;canvas.height=144*signs.length}
  const ctx=canvas?.getContext('2d')
  const panels=signs.map(([x,z,base,yaw,[label,en],arrow],i)=>{
    const gate=z===coast.foot,y=base+(gate?2.65:1.56),w=gate?2*half:1.97
    const dx=Math.sin(yaw),dz=Math.cos(yaw)
    if(!gate||yaw===0){
      const bottom=base+(gate?0:.62)
      for(const k of [-1,1]){
        const u=(gate?half:.71)*k
        box(x+dz*u,(y+bottom)/2,z-dx*u,.064,y-bottom,.064,0x23403c)
      }
      box(x,y,z,w+.08,.6,.088,0x23403c,0,yaw)
    }
    if(ctx){
      ctx.fillStyle='#fff4d6';ctx.fillRect(0,0,512,144)
      ctx.fillStyle='#165442';ctx.fillRect(0,0,132,144)
      ctx.fillStyle='#daa84a';ctx.fillRect(132,0,9,144)
      ctx.textAlign='center'
      ctx.fillStyle='#fff4d6';ctx.font='bold 102px Arial,sans-serif'
      ctx.fillText(arrow,66,103)
      ctx.fillStyle='#15362e';ctx.font='bold 64px "Microsoft YaHei",sans-serif'
      ctx.fillText(label,325,78)
      ctx.font='bold 26px Arial,sans-serif';ctx.fillText(en,325,117)
      ctx.translate(0,144)
    }
    const panel=new T.PlaneGeometry(w,.544)
    const uv=panel.attributes.uv
    for(let k=0;k<uv.count;k++)uv.setY(k,1-(i+1-uv.getY(k))/signs.length)
    return panel.rotateY(yaw).translate(x+dx*.05,y,z+dz*.05)
  })
  const map=canvas?new T.CanvasTexture(canvas):new T.Texture()
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const signsMesh=new T.Mesh(mergeGeometries(panels),new T.MeshBasicMaterial({map}))
  signsMesh.name='station-wayfinding'
  objects.add(signsMesh)
}

export function stationAccess(obj,ground,home,objects=ground){
  const {box}=obj
  const steel=0x54627c,green=0x23403c,wood=GROUND_PALETTE.cedarWarmHex,stone=GROUND_PALETTE.stoneLightHex
  const width=hill.x-coast.x+2*half,mid=(hill.x+coast.x)/2
  box(mid,bridgeY-.12,bridgeZ,width,.24,2*half,steel)
  for(let i=0;i<50;i++)box(mid-width/2+(i+.5)*width/50,bridgeY,bridgeZ,width/50-.012,.04,2*half,wood)
  function rail(x,z,w,y,alongZ=false){
    const k=Math.ceil(w/1.5)
    for(let i=0;i<=k;i++){
      const a=w*(i/k-.5)
      box(x+(alongZ?0:a),y+.54,z+(alongZ?a:0),.07,1.1,.07,green)
    }
    for(const dy of [.28,.63,1.09]){
      const color=dy>1?wood:green
      if(alongZ)obj.spanZBox(x,y+dy,z-w/2,z+w/2,.075,.065,color)
      else obj.spanBox(x-w/2,x+w/2,y+dy,z,.065,.075,color)
    }
  }
  for(const sign of [-1,1]){
    box(mid,bridgeY-.21,bridgeZ+sign*half,width,.34,.16,green)
    box(mid,bridgeY-.367,bridgeZ+sign*half,width,.048,.24,steel)
    rail(mid,bridgeZ+sign*half,sign<0?width:width-4*half,bridgeY)
    rail(sign<0?coast.x-half:hill.x+half,bridgeZ,2*half,bridgeY,true)
    for(const leg of [hill,coast]){
      const x=leg.x+sign*half,run=leg.foot-top,rise=bridgeY-leg.y
      const slope=Math.atan2(rise,run)
      box(x,(bridgeY+leg.y)/2-.12,(top+leg.foot)/2,.13,.32,Math.hypot(run,rise),green,slope)
      box(x,(bridgeY+leg.y)/2+1.03,(top+leg.foot)/2,.085,.079,Math.hypot(run,rise),wood,slope)
      box(x,(bridgeY+leg.y)/2+.49,(top+leg.foot)/2,.05,.048,Math.hypot(run,rise),green,slope)
      box(x,leg.y+(rise-.2)/2,bridgeZ,.23,rise-.2,.27,green)
      box(x,leg.y+.108,bridgeZ,.54,.47,.54,stone)
      box(x,bridgeY-.28,bridgeZ,.32,.21,2*half,green)
      box(x-sign*.5,bridgeY-.8,bridgeZ,.144,1.49,.17,green,0,0,sign*.8)
      // Inner support columns stop below the deck. Lights stay on the rail at the turn.
      const inner=(leg===hill && sign<0) || (leg===coast && sign>0)
      const lampZ=inner ? top : bridgeZ
      box(x,bridgeY+.56,lampZ,.105,1.12,.105,green)
      box(x,bridgeY+1.2,lampZ,.16,.28,.16,0xffda8e)
      box(x,bridgeY+1.355,lampZ,.205,.04,.205,green)
    }
  }
  for(const leg of [hill,coast]){
    for(const [y,z] of [[bridgeY,top-.34],[leg.y,leg.foot+.34]]){
      box(leg.x,y+.023,z,2*half-.21,.013,.295,0xc99549)
      for(const offset of [-.099,0,.099])box(leg.x,y+.031,z+offset,2*half-.25,.008,.034,0xeabc65)
    }
    const steps=Math.ceil((bridgeY-leg.y)/.18),run=(leg.foot-top)/steps
    for(let i=0;i<steps;i++){
      const y=T.MathUtils.lerp(bridgeY,leg.y,i/steps),z=top+(i+.5)*run
      box(leg.x,y-.094,z,2*half,.186,run+.02,stone)
      box(leg.x,y-.009,z+run*.38,2*half,.034,.061,steel)
      if(i%3===0)for(const sign of [-1,1])box(leg.x+sign*half,y+.43,z,.053,1.07,.053,green)
    }
  }
  box(-9.775,4.13,-33.875,3.55,.15,3.05,stone)
  rail(hill.x-half,-33.875,3.05,hill.y,true)
  rail(-9.775,landingEnd,3.55,hill.y)
  rail(-8.57,hill.foot,1.14,hill.y)
  const d=promenadeEnd-platform.maxZ,z=platform.maxZ+d/2
  // Put the cedar bay outside the through route. Wet materials sample raw UVs.
  function patch(left,right,start,end,tile){
    const part=new T.PlaneGeometry(right-left,end-start)
    const uv=part.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,(left+uv.getX(i)*(right-left))/tile,(uv.getY(i)*(end-start)-end)/tile)
    return part.rotateX(-Math.PI/2).translate((left+right)/2,road+.012,(start+end)/2)
  }
  const edge=-22.1,begin=benchZ-2.7,end=benchZ+2.7
  const walk=new T.Mesh(mergeGeometries([
    patch(edge,platform.maxX,platform.maxZ,promenadeEnd,4.8),
    patch(platform.minX,edge,platform.maxZ,begin,4.8),
    patch(platform.minX,edge,end,promenadeEnd,4.8)
  ]),createWetMaterial(home,makeAshlarFlagstoneTexture({tone:'waterfront'}),true))
  const deck=new T.Mesh(patch(platform.minX,edge,begin,end,2.7),createWetMaterial(home,makeWetCedarDeckTexture(),true))
  ground.add(walk,deck)
  box(edge,.019,benchZ,.087,.029,end-begin,steel)
  for(const sz of [begin,end])box((platform.minX+edge)/2,.019,sz,edge-platform.minX,.029,.075,steel)
  for(let i=0;i<4;i++){
    box(benchX-.22+i*.122,.436,benchZ,.109,.07,2.48,wood)
    if(i<3)box(benchX+.21+i*.025,.563+i*.117,benchZ,.054,.098,2.48,wood,0,0,-.2)
  }
  for(const s of [-1,1]){
    const sz=benchZ+s*.951
    box(benchX,.204,sz,.42,.39,.105,green)
    box(benchX,.36,sz,.559,.084,.12,green)
    box(benchX+.242,.573,sz,.068,.55,.097,green,0,0,-.2)
    box(benchX,.633,sz,.56,.071,.095,green)
    box(benchX-.187,.539,sz,.058,.18,.074,green)
  }
  // A pale edge and a drainage slot announce the single step down from the platform.
  box(-21.5,platform.topY+.003,platform.maxZ-.07,4.83,.015,.098,0xcbbf9f)
  box(-21.5,.018,platform.maxZ+.13,4.8,.013,.139,green)
  for(const sz of [.08,.18])box(-21.5,.029,platform.maxZ+sz,4.8,.015,.028,steel)
  // Continue the raised platform coping under the seaward posts after the step down.
  obj.spanZBox(-23.856,platform.topY/2,platform.maxZ,promenadeEnd,.188,platform.topY,stone)
  rail(-23.9,(promenadeEnd+platform.minZ)/2,promenadeEnd-platform.minZ,platform.topY,true)
  rail(-19.1,z,d,road,true)
  rail(-21.5,promenadeEnd,4.8,road)
  for(const x of [-23.27,-19.6])rail(x,platform.minZ,1.17,platform.topY)
  wayfinding(objects,box)
  for(const z of lamps){
    box(-23.62,1.43,z,.11,2.86,.11,green)
    box(-23.62,2.72,z,.325,.094,.325,green)
    box(-23.62,2.95,z,.26,.43,.26,0xffda8e)
    box(-23.62,3.22,z,.44,.09,.44,green)
    box(-23.62,3.29,z,.24,.065,.24,steel)
  }
}
