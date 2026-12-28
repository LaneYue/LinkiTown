import * as T from 'three'

// One continuous drawing in physical proportions, sampled by both paper faces.
// No external artwork, font or browser canvas is needed.
export function moonPaper(){
  const W=1100,H=800,data=new Uint8Array(W*H*4)
  let seed=707
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const clamp=x=>Math.min(1,Math.max(0,x))
  function ink(x,y,c,a){
    x=Math.round(x);y=Math.round(y)
    if(x<0||x>=W||y<0||y>=H)return
    const k=(y*W+x)*4
    for(let j=0;j<3;j++)data[k+j]+=Math.round((c[j]-data[k+j])*a)
  }
  const gold=[205,151,63],pine=[61,94,89],sage=[124,148,135]
  for(let x=0;x<W;x++){
    const far=281+64*Math.sin(x*.008)+19*Math.sin(x*.022)+7*Math.cos(x*.046)
    const mid=221+65*Math.cos(x*.006+.1)+14*Math.cos(x*.024)
    const near=93+70*Math.sin(1.8+x*.005)+13*Math.cos(x*.017)
    for(let y=0;y<H;y++){
      const k=(y*W+x)*4,noise=(random()-.5)*9+2*Math.sin(x*1.9+y*.004)
      data[k]=247+noise;data[k+1]=239+noise;data[k+2]=217+noise;data[k+3]=255
      const d=Math.hypot((x-650)*1.256,y-515)
      if(d<116)ink(x,y,gold,d>112?.84:.46+.16*Math.sin(.018*y)+random()*.17)
      if(y<far)ink(x,y,sage,.38*clamp(1-(far-y)/125))
      if(y<mid)ink(x,y,pine,.36*clamp(1-(mid-y)/158))
      if(y<near)ink(x,y,pine,.64-.26*(near-y)/180)
      if(Math.abs(y-near)<1.2)ink(x,y,gold,.72)
    }
  }
  function stroke(x,y,u,v,bend,width,c,a){
    const n=Math.ceil(Math.hypot(u-x,v-y)*1.6)
    for(let i=0;i<=n;i++){
      const t=i/n,r=width*Math.sin(Math.PI*t)**.65
      const X=x+(u-x)*t,Y=y+(v-y)*t+bend*4*t*(1-t)
      for(let j=-Math.ceil(r);j<=r;j++)ink(X,Y+j,c,a*clamp(r+1-Math.abs(j)))
    }
  }
  for(let i=0;i<33;i++){
    const x=i<21?random()*340:820+random()*300,y=105+random()*285
    const u=x+45+random()*100,c=i%3?pine:gold
    stroke(x,-8,u,y,30,1.5,c,.78)
    for(let j=0;j<3;j++){
      const t=.14+j*.15,X=x+t*(u-x),Y=t*y+120*t*(1-t)
      stroke(X,Y,X+(j===1?-1:1)*(55+random()*105),Y+random()*65,27,3,c,.66)
    }
    for(let j=0;j<32;j++){
      const t=j/32,X=u+t*74,Y=y+t*46+13*Math.sin(t*3.14)
      stroke(X,Y,X+15+random()*16,Y+(random()-.38)*24,4,1,j%3?gold:[255,251,222],.57)
    }
  }
  for(let i=0;i<1600;i++)ink(random()*W,random()*360,gold,.55)
  const map=new T.DataTexture(data,W,H)
  map.name='tsukimi-susuki';map.colorSpace=T.SRGBColorSpace
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}
