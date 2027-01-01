import {finishMasonry} from './masonry.js'
import * as T from 'three'
import {R} from '../runtime/physics/index.js'
import {finishes} from '../render/surface.js'
import {ALLEY_EDGE,CURB,EAST_COL,EAST_CURB,EAST_ROAD,EAST_WALK,HILL_CURB,HILL_ROAD,SIDE,sidewalkBounds} from './layout.js'
import {SIDEWALK} from './shop.js'
import {makeHillLaneTexture,makeStreetTexture,STONE_SCALE,SIDEWALK_SCALE} from './ground-textures.js'
import {createWetMaterial} from './wet-shader.js'

const lip=.012,half=SIDE/2,roadSpan=SIDE-2*CURB
const {lerp}=T.MathUtils
const westCurb=(SIDE-6)/2
const crossings=[[1.85,4.25],[9.73,11.92],[41.5,43.5]]

// Sections are [world x, kerb in local z, outer height, inner height].
// The two gaps on the north side continue the 4.46 m uphill road.
function mainSections(col,north,last){
  const start=(col-.5)*SIDE,end=start+SIDE
  const sections=[]
  const add=(x,z=EAST_CURB,y=SIDEWALK,h=SIDEWALK)=>sections.push([x,z,y,h])
  if(col===0){
    add(start,CURB)
    add(-6.6,4.54)
    add(-5,westCurb)
    add(.82,westCurb)
    add(crossings[0][0],westCurb,lip)
    add(crossings[0][1],westCurb,lip)
    if(north){
      add(4.55,4.75,lip)
      add(4.7,CURB,SIDEWALK)
    }else{
      add(5.5,westCurb,lip)
      add(end,EAST_CURB,lip)
    }
  }else if(col===1){
    if(north){
      add(9.2,CURB,SIDEWALK)
      add(9.35,4.7,lip)
    }else add(start,EAST_CURB,lip)
    add(crossings[1][0],EAST_CURB,lip)
    add(crossings[1][1],EAST_CURB,lip)
    add(13)
    add(end)
  }else{
    add(start)
    if(col===EAST_COL){
      add(crossings[2][0],EAST_CURB,lip)
      add(crossings[2][1],EAST_CURB,lip)
      add(44.65)
    }
    if(last)add(end-1.65)
    if(last)add(end,EAST_CURB,lip,lip)
    else add(end)
  }
  return sections
}

function hillSections(col,plot,last){
  const start=(col-.5)*SIDE,end=start+SIDE
  // The overlook, plaza and torii each open onto a level apron.
  if(plot.landmark){
    const h=col===1?.025:lip
    return [[start,HILL_CURB,h,h],[end,HILL_CURB,h,h]]
  }
  const ramps=plot.row===-3?[[-4.8,-2.2],[14,16.5],[41.4,43.6]]:[[25.1,26.9]]
  const sections=[[start,HILL_CURB,SIDEWALK,SIDEWALK]]
  for(const [a,b] of ramps)if(a>start&&b<end){
    sections.push([a-1,HILL_CURB,SIDEWALK,SIDEWALK],[a,HILL_CURB,lip,SIDEWALK],
      [b,HILL_CURB,lip,SIDEWALK],[b+1,HILL_CURB,SIDEWALK,SIDEWALK])
  }
  if(last)sections.push([end-1.65,HILL_CURB,SIDEWALK,SIDEWALK])
  sections.push([end,HILL_CURB,last?lip:SIDEWALK,last?lip:SIDEWALK])
  return sections
}

function walkGeometry(sections,row,sign,join,baseY,scale){
  const origin=row*SIDE+sign*join
  const positions=[],uv=[],indices=[]
  for(const [j,[x,curb,outer,inner]] of sections.entries()){
    const i=positions.length/3
    const w=curb-join,edge=origin+sign*w
    positions.push(x,baseY+inner,origin,x,baseY+outer,edge,x,baseY-.012,edge)
    const u=x/scale,v=-origin/scale
    uv.push(u,v,u,v-sign*w/scale,u,v-sign*w/scale-.04)
    if(!i)continue
    if(w>0)indices.push(i-3,i+1,i)
    if(sections[j-1][1]>join)indices.push(i-3,i-2,i+1)
    indices.push(i-2,i-1,i+2,i-2,i+2,i+1)
  }
  for(const i of [0,positions.length/3-3]){
    if(positions[i*3+5]===origin)continue
    const k=positions.length/3
    positions.push(positions[i*3],baseY-.012,origin)
    uv.push(uv[i*2],uv[i*2+1]-.04)
    if(i===0)indices.push(i,k,i+2,i,i+2,i+1)
    else indices.push(i,i+1,i+2,i,i+2,k)
  }
  if(sign===-1)indices.reverse()
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  return geo
}

// Interpolate across the same diagonal as the rendered and physical triangles.
function surfaceY(sections,x,d,join){
  if(x<sections[0][0]||x>=sections.at(-1)[0])return null
  const i=sections.findIndex(s=>s[0]>x)
  const [x0,c0,outer0,inner0]=sections[i-1],[x1,c1,outer1,inner1]=sections[i]
  const w0=c0-join,w1=c1-join,t=(x-x0)/(x1-x0)
  if(d>lerp(w0,w1,t))return .005
  if(w1>0&&d<=t*w1)return lerp(inner0,inner1,t)+(outer1-inner1)*d/w1
  return lerp(inner0,outer1,t)+(outer0-inner0)*(d-t*w1)/w0
}

function kerbs(craft,obj,sections,row,sign,join,y,hill){
  for(let i=1;i<sections.length;i++){
    const [x0,c0,y0]=sections[i-1], [x1,curb,outer]=sections[i]
    if(c0!==curb)continue
    const z=offset=>row*SIDE+sign*(curb-offset)
    if(outer===lip&&y0===lip&&!hill&&crossings.some(([a,b])=>a===x0&&b===x1)){
      const slope=(SIDEWALK-lip)/(curb-join),tilt=sign*Math.atan(slope)
      const n=Math.floor((x1-x0)/.3)
      for(let j=0;j<n;j++){
        const x=(x0+x1)/2+(j+.5-n/2)*.3
        obj.box(x,lip+.5*slope+.004,z(.5),.295,.012,.295,0xaf7c33,tilt)
        for(let a=-1.5;a<=1.5;a++)for(let b=-1.5;b<=1.5;b++){
          const offset=.5+b*.067
          obj.box(x+a*.067,lip+offset*slope+.012,z(offset),.024,.007,.024,0xd4a344,tilt)
        }
      }
    }
    if(y0!==SIDEWALK||outer!==SIDEWALK)continue
    const count=Math.max(1,Math.round((x1-x0)/(hill?.92:.74))),w=(x1-x0)/count
    for(let j=0;j<count;j++){
      const x=x0+(j+.5)*w
      craft.bevelBox(x,y+.088,z(.076),w-.009,.177,.17,{
        color:[0x414751,0x383f4a,0x454b52,0x3d454e][(j+row+4)%4],surface:finishes.stone,
        bevel:.014,skipBottom:true,aoBottom:.46,aoTop:.93
      })
      const grate=(j+row+4)%7===1
      obj.box(x,y+.161,z(.282),w-.01,.012,.226,grate?0x192029:hill?0x534541:0x54575a)
      if(grate){
        for(let k=-7;k<=7;k++)obj.box(x+w*k/16,y+.171,z(.282),.022,.009,.2,0x697073)
        for(const s of [-1,1])obj.box(x,y+.171,z(.282+s*.104),w-.02,.01,.018,0x535960)
      }else{
        for(const s of [-1,1])obj.box(x+s*w*.32,y+.168,z(.282),.076,.005,.024,0x24282a)
      }
    }
  }
}

export function createStreetSurfaces({ground,home,layout,craft,obj,asphaltTex,sidewalkTex,stoneLightTex,hillY}){
  const decks=new Map()
  const key=(col,row)=>row*16+col
  function addStreet(north,baseY,hill){
    const walkway=createWetMaterial(home,(hill?stoneLightTex:sidewalkTex).clone(),true)
    const setts=hill&&createWetMaterial(home,makeHillLaneTexture(SIDE,HILL_ROAD),true)
    for(let col=0;col<=layout.activeMaxX;col++){
      const last=col===layout.activeMaxX
      const material=setts||createWetMaterial(home,makeStreetTexture(asphaltTex,SIDE,roadSpan,EAST_ROAD,col,crossings,last),false,{crowned:true})
      const road=finishMasonry(new T.Mesh(new T.PlaneGeometry(SIDE,hill?HILL_ROAD:roadSpan),material))
      road.rotation.x=-Math.PI/2
      road.position.set(col*SIDE,baseY+.005,(north+.5)*SIDE)
      road.name='street-road-'+north+'-'+col
      ground.add(road)
      for(const row of [north,north+1]){
        const plot=layout.at(col,row),sign=row===north?1:-1
        const sections=hill?hillSections(col,plot,last):mainSections(col,row===north,last)
        const join=!hill&&col===EAST_COL&&plot.empty?EAST_WALK:CURB
        const geometry=walkGeometry(sections,row,sign,join,baseY,hill?STONE_SCALE:SIDEWALK_SCALE)
        // Keep the whole crossing apron flush. Ease into the recessed joints away from each ramp.
        const drops=sections.filter(([,,outer,inner])=>outer!==inner)
        const relief=x=>{
          let nearest=Infinity
          for(const [start] of drops)nearest=Math.min(nearest,Math.abs(x-start))
          return T.MathUtils.smoothstep(nearest,1,1.35)
        }
        const mesh=finishMasonry(new T.Mesh(geometry,walkway),relief)
        mesh.name='street-walk-'+row+'-'+col
        ground.add(mesh)
        if(!plot.landmark)kerbs(craft,obj,sections,row,sign,join,baseY,hill)
        const pad=sidewalkBounds(plot,true)
        decks.set(key(col,row),{geometry,sections,baseY,plot,sign,join,pad})
      }
    }
  }
  if(layout.mainStreet)addStreet(0,0,false)
  if(layout.hillStreet)addStreet(-3,hillY,true)

  function loadColliders(physics,scope,col,row){
    const deck=decks.get(key(col,row))
    if(!deck)return
    const geo=deck.geometry
    const shape=new R.TriMesh(geo.attributes.position.array,new Uint32Array(geo.index.array))
    scope.onDispose(physics.body({type:'fixed',shape}).dispose)
  }
  function heightAt(x,z){
    const col=Math.floor(x/SIDE+.5),row=Math.floor(z/SIDE+.5)
    if(col<0||col>layout.activeMaxX)return null
    const deck=decks.get(key(col,row))
    if(!deck)return null
    const {sections,baseY,plot,sign,join,pad}=deck
    const localZ=(z-row*SIDE)*sign
    if(localZ<join){
      if(plot.landmark)return null
      if(plot.lot===0)return x<=4.7?SIDEWALK:.005
      if(plot.empty)return localZ>=-ALLEY_EDGE||row<0?baseY+SIDEWALK:baseY+.005
      const lx=(x-plot.x)*plot.cos
      return localZ>=-pad.edge&&lx>=pad.left&&lx<=pad.right?baseY+SIDEWALK:baseY+.005
    }
    return baseY+(surfaceY(sections,x,localZ-join,join)??.005)
  }
  return {loadColliders,heightAt}
}
