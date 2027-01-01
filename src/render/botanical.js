import {CanvasTexture} from 'three'
import {borderMap,canopyMap} from './foliage-atlas.js'

// Mixed street batches use the same art as the dedicated east garden without
// separating plants into additional draw calls or binding a second sampler.
let atlas
export function botanicalMap(){
  if(typeof document==='undefined')return null
  if(!atlas){
    const canvas=document.createElement('canvas')
    canvas.width=2048
    canvas.height=1024
    const ctx=canvas.getContext('2d')
    for(const [x,map] of [[0,canopyMap()],[1024,borderMap()]]){
      ctx.drawImage(map.image,x,0)
      map.dispose()
    }
    atlas=new CanvasTexture(canvas)
    atlas.anisotropy=4
  }
  return atlas.clone()
}

// The left half is 2x2 crowns, the right is 4x4 foliage and flower heads.
export function plantRegion(kind,grain,tile){
  const k=Math.floor(grain*397)>>>0
  if(kind===4){
    const cell=tile??k%4
    return [cell%2/4,Math.floor(cell/2)/2,.25,.5]
  }
  const cell=tile??(kind===1?2+k%4:kind===2?8+k%4:kind===3?k%2:kind===5?15:6+k%2)
  return [.5+cell%4/8,Math.floor(cell/4)/4,.125,.25]
}
