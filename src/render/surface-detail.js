import * as T from 'three'

// One seamless, linear tile. R is cut timber, G mineral aggregate, B fine
// pores and A broad moisture variation. Mip levels filter all four together.
function makeTile(){
  const n=512, data=new Uint8Array(n*n*4)
  let seed=84653
  const grid=Float32Array.from({length:n*n},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5)
  function field(u,v,w,h=w){
    const x=u*w,y=v*h,i=Math.floor(x),j=Math.floor(y)
    const a=i&(w-1),b=(i+1)&(w-1),p=(j&(h-1))*n,q=((j+1)&(h-1))*n
    let s=x-i,t=y-j
    s*=s*(3-2*s);t*=t*(3-2*t)
    return (grid[p+a]*(1-s)+grid[p+b]*s)*(1-t)+(grid[q+a]*(1-s)+grid[q+b]*s)*t
  }
  const byte=x=>Math.min(255,Math.max(0,Math.round(128+x*255)))
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i/n,v=j/n,k=j*n+i
    const cloud=field(u,v,4)*.65+field(u,v,16)*.28+field(u,v,64)*.16
    const sand=field(u,v,128),grit=grid[k]
    const ring=v+.041*field(u,v,4,8)+.01*field(u,v,8,32)+.002*field(u,v,16,64)
    const late=.5+.5*Math.cos(ring*2*Math.PI*43)
    const fibres=field(u,ring,8,256)*.31+field(u,ring,16,512)*.18
    const knots=field(u,v,8,16)
    data[4*k]=byte(fibres+.32*field(u,ring,4,32)+.17*cloud+.105-.39*late**5-.4*Math.max(0,knots-.3)+grit*.083)
    data[4*k+1]=byte(.48*cloud+.31*field(u,v,32)+.25*sand+.19*grit-(sand<-.34?.21:0))
    data[4*k+2]=byte(grit)
    data[4*k+3]=byte(1.14*cloud+.25*field(u,v,8)+.07*sand)
  }
  const map=new T.DataTexture(data,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=4
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

let tile,users=0
function release({target}){
  target.removeEventListener('dispose',release)
  if(--users===0)tile.dispose()
}
export function surfaceTile(material){
  tile??=makeTile()
  if(!material.hasEventListener('dispose',release)){
    users++
    material.addEventListener('dispose',release)
  }
  return tile
}
