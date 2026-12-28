import * as T from 'three'

// Longitudinal veneer, cut once for the two door faces. Cache only the CPU
// pixels so each mounted home can release its own GPU resources independently.
let pixels
export function walnutVeneer(){
  const W=512,H=1024
  if(!pixels){
    pixels=new Uint8Array(W*H*4)
    let seed=18107
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const fibres=Float32Array.from({length:1100},()=>rand()-.5)
    for(let j=0;j<H;j++){
      const y=j/H
      for(let i=0;i<W;i++){
        const x=i/W,band=Math.min(4,Math.floor(x*5)),u=x*5-band-.49
        const v=y-.23-.13*(band%4),grain=u+.028*Math.sin(8*y+band)+.021*Math.sin(15*y+x*13)
        const ring=Math.hypot(grain,v*1.48)*51+grain*9+band*13
        const fibre=(x+.005*Math.sin(y*7+x*41)+.003*Math.sin(ring))*1024+20
        const t=94+9*Math.sin(ring)+5*Math.sin(2*ring+.4)+5*Math.sin(47*grain+y*8)
          +11*Math.sin(8*grain+band)+16*fibres[Math.floor(fibre)]+8*(rand()-.5)
        const k=(j*W+i)*4
        pixels[k]=t+4;pixels[k+1]=t*.641;pixels[k+2]=t*.422;pixels[k+3]=255
      }
    }
  }
  const map=new T.DataTexture(pixels,W,H)
  map.name='smoked-walnut';map.colorSpace=T.SRGBColorSpace
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.anisotropy=4;map.needsUpdate=true
  return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.00065,roughness:.52,
    emissive:0xfff1dc,emissiveMap:map,emissiveIntensity:.38})
}
