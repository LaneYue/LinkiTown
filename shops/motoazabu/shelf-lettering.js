// Original micro-press spines for the upstairs shelf. One 4x4 atlas and one
// draw call; external fonts, network textures and canvas/DOM are not needed.
import * as T from 'three'
const GLYPH={
  A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],D:[30,17,17,17,17,17,30],
  E:[31,16,16,30,16,16,31],G:[14,17,16,23,17,17,15],H:[17,17,17,31,17,17,17],
  I:[14,4,4,4,4,4,14],K:[17,18,20,24,20,18,17],M:[17,27,21,21,17,17,17],
  N:[17,25,21,19,17,17,17],O:[14,17,17,17,17,17,14],R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],Y:[17,17,10,4,4,4,4]
}
const TITLES=['AME','MADO','KIRI','TANE','NIWA','KAGE','OTO','KASA','AOI','NAGI','HANA','MORI','SORA','YUKI','YORU','ISHI']
GLYPH.W=[17,17,17,21,21,27,17]
export function shelfLettering(parent){
  const W=64,H=192,pixels=new Uint8Array(W*H*4)
  const ink=(x,y)=>{const p=(x+y*W)*4;pixels[p]=233;pixels[p+1]=221;pixels[p+2]=194;pixels[p+3]=255}
  TITLES.forEach((s,n)=>{
    const ox=(n%4)*16,oy=Math.floor(n/4)*48
    for(let j=0;j<s.length;j++){
      const glyph=GLYPH[s[j]]
      for(let row=0;row<7;row++)for(let bit=0;bit<5;bit++)
        if((glyph[row]>>(4-bit))&1)ink(ox+5+bit,oy+41-j*9-row)
    }
    // An original colophon per edition: dew drops, parallel lines or a gate.
    for(let i=3;i<12;i++){if(n%3===0||i===4||i===10)ink(ox+i,oy+4);if(n%3===1||i<7)ink(ox+i,oy+6)}
  })
  const tex=new T.DataTexture(pixels,W,H);tex.magFilter=T.NearestFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true;tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true
  const pos=[],uv=[],ids=[]
  for(let row=0;row<4;row++){
    const base=4.18+row*.309;let z=-1.27
    for(let j=0;j<14;j++){
      if(j===8&&row%2===0)z+=.102
      const t=.033+((j*7+row*3)%6)*.007,h=.173+((j*3+row*5)%9)*.010,d=.139+((j+row)%4)*.014
      if(z+t>.104)break
      if(j%3!==2){
        const n=(row*5+j)%16,x=-2.43-d/2-.0035,zz=z+t*.5,w=t*.79,y=base+h*.14,l=h*.54
        pos.push(x,y,zz-w/2,x,y,zz+w/2,x,y+l,zz+w/2,x,y+l,zz-w/2)
        const u0=(n%4)/4,u1=u0+.25,v0=Math.floor(n/4)/4,v1=v0+.25,k=pos.length/3-4
        uv.push(u0,v0,u1,v0,u1,v1,u0,v1);ids.push(k,k+1,k+2,k,k+2,k+3)
      }
      z+=t+.004
    }
  }
  const g=new T.BufferGeometry();g.setIndex(ids);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const m=new T.Mesh(g,new T.MeshBasicMaterial({color:0xd7c4a4,map:tex,alphaTest:.30,side:T.DoubleSide}))
  m.name='r7-original-spine-stamps';m.userData.townShadow={cast:false,receive:false};parent.add(m)
}
