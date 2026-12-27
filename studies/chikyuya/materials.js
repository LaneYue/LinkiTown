import {T,tau,sin,canvas,finish,rnd} from './draw.js'

// Repeatable fibre and mineral patterns; all image maps are generated at build time.
function grain(kind){
  const w=512
  return canvas(w,w,c=>{
    const data=c.createImageData(w,w)
    const grid=Array.from({length:256*256},()=>rnd()-.5)
    function noise(x,y,n,m=n){
      const i=Math.floor(x*n),j=Math.floor(y*m),u=x*n-i,v=y*m-j
      const k=(p,q)=>grid[(p&(n-1))+256*(q&(m-1))]
      return ((1-u)*k(i,j)+u*k(i+1,j))*(1-v)+((1-u)*k(i,j+1)+u*k(i+1,j+1))*v
    }
    for(let j=0;j<w;j++)for(let i=0;i<w;i++){
      const x=i/w,y=j/w
      let v=226+42*noise(x,y,4)+20*noise(x,y,16)+17*noise(x,y,64)+10*noise(x,y,128)
      if(kind==='wood'){
        const q=y+.028*noise(x,y,4,8)+.002*noise(x,y,16,32)
        v=214+45*noise(x,q,2,16)+54*noise(x,q,4,128)+38*noise(x,q,32,256)-23*(.5+.5*sin(tau*67*q))**6
      }
      v+=(rnd()-.5)*(kind==='stone'?40:18)
      const k=4*(i+w*j)
      data.data[k]=v;data.data[k+1]=v;data.data[k+2]=v;data.data[k+3]=255
    }
    c.putImageData(data,0,0)
  })
}
const fibre=grain('wood'),stone=grain('stone')
export const wood=c=>finish('Timber',c,{map:fibre,roughness:.53},'wood')
export const plaster=c=>finish('Lime',c,{map:stone,roughness:.93},1.64)
export const rock=c=>finish('Stone',c,{map:stone,roughness:.92},1.07)
export const metal=c=>finish('Hardware',c,{metalness:.51,roughness:.32})
export const ceramic=c=>finish('Porcelain',c,{metalness:.05,roughness:.23})
export const gold=metal(0xe9b865),brass=metal(0xc28b46),black=metal(0x302b29),iron=metal(0x44514c)
export const teak=wood(0x885337),oak=wood(0xb98050),walnut=wood(0x5e3926),ebony=wood(0x422720),pine=wood(0xe3af70)
export const green=wood(0x286055),sash=wood(0x204841),ivory=wood(0xfff2d6),peach=plaster(0xe28a5b),cream=plaster(0xffefce)
export const snow=plaster(0xfff9e9),ink=0x271e20
export const roof=finish('Slate',0x657481,{map:stone,roughness:.76},.81)
export const glass=finish('Glazing',0x9ac3c7,{transparent:true,opacity:.16,depthWrite:false,roughness:.1,metalness:.17,side:T.DoubleSide})
export const sheer=finish('Lace',0xfff3de,{transparent:true,opacity:.31,depthWrite:false,side:T.DoubleSide})
export const glow=finish('Filament',0xfff0ba,{emissive:0xffcf88,emissiveIntensity:3.5})
export const ember=finish('Ember',0xff9430,{emissive:0xff790f,emissiveIntensity:2.1})
export const shade=finish('Parchment',0xffdfaa,{emissive:0xffbe77,emissiveIntensity:.74,side:T.DoubleSide})
export const drape=finish('Velvet',0x8c2031,{side:T.DoubleSide,roughness:.94})
export const blade=c=>finish('Leaf',c,{side:T.DoubleSide,roughness:.83})
const painted=new Map()
export function art(name,w,h,draw,options={}){
  if(!painted.has(name))painted.set(name,finish(name,0xffffff,{map:canvas(w,h,draw),side:T.DoubleSide,...options}))
  return painted.get(name)
}
export function lettering(c,label,x,y,size,fill,font='Georgia, "Yu Mincho", serif',width=1000){
  c.fillStyle=fill;c.textAlign='center';c.textBaseline='middle'
  c.font='bold '+size+'px '+font
  c.fillText(label,x,y,width)
}
export const print=(name,label,bg,fg,w=512,h=160)=>art(name,w,h,(c)=>{
  c.fillStyle=bg;c.fillRect(0,0,w,h)
  c.strokeStyle=fg;c.lineWidth=h*.025;c.strokeRect(6,6,w-12,h-12)
  lettering(c,label,w/2,h*.53,h*.57,fg,undefined,w*.91)
})
export function brick(){
  return art('Brick courses',1024,1024,(c,w,h)=>{
    c.fillStyle='#998274';c.fillRect(0,0,w,h)
    for(let j=0;j<20;j++)for(let i=-1;i<8;i++){
      const x=128*i+64*(j%2),y=j*h/20
      c.fillStyle='hsl('+(14+16*rnd())+' 36% '+(38+rnd()*25)+'%)'
      c.beginPath();c.roundRect(x+2,y+2,124,h/20-4,5);c.fill()
      c.fillStyle='#f4dec34a';c.fillRect(x+5,y+3,119,2)
      c.fillStyle='#33201465';c.fillRect(x+4,y+h/20-4,120,3)
    }
    c.globalCompositeOperation='multiply';c.drawImage(stone.image,0,0,w,h)
  })
}
