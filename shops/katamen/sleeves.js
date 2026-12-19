import {tracks} from './record-music.js'

const TAU = Math.PI * 2
export const palette=['#425d69','#bb674d','#d8c7a4','#505b5c','#315d8a','#bd704f',
 '#2d4259','#a7785d','#7d8988','#e1d5c2','#4f595d','#b49463']
export const rng=(s=1)=>()=>{s=(Math.imul(s,1664525)+1013904223)|0;return (s>>>0)/4294967296}
const sleevePrints=[]
export function sleeveCanvas(i){
 if(!Number.isInteger(i)||i<0||i>=tracks.length)return null
 if(sleevePrints[i])return sleevePrints[i]
 const C=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(384,384)
      :typeof document!=='undefined'?document.createElement('canvas'):null
 if(!C)return null
 C.width=C.height=384
 const g=C.getContext('2d')
 if(!g)return null
 const r=rng(90+i*33),bw=palette[i],fg=palette[(i+2)%palette.length]
 g.fillStyle=bw;g.fillRect(0,0,384,384)
 g.globalAlpha=.72;g.fillStyle=fg;g.fillRect(13,13,358,357)
 g.globalAlpha=1
 for(let n=0;n<4;n++){
  g.strokeStyle=n%2?'rgba(250,232,199,.5)':'rgba(25,33,37,.5)'
  g.lineWidth=1;g.strokeRect(21+n*2,21+n*2,342-4*n,342-4*n)
 }
 g.save();g.beginPath();g.rect(35,57,314,245);g.clip()
 if(i===4){
  // A station canopy receding into a blue platform, with five lit bays.
  g.fillStyle='#203b58';g.fillRect(35,57,315,245)
  g.fillStyle='#809fad';g.fillRect(35,174,315,128)
  for(let j=0;j<5;j++){
   const scale=.72**j
   const x=291-232*scale
   g.fillStyle='#1c3349';g.fillRect(x,170-121*scale,14*scale,177*scale)
   g.fillStyle='#ffe3a3';g.fillRect(x+9*scale,173-91*scale,48*scale,9*scale)
  }
  for(const [to,color] of [[55,'#f5ca76'],[121,'#29435a'],[194,'#29435a'],[326,'#142c46']]){
   g.strokeStyle=color;g.lineWidth=5;g.beginPath();g.moveTo(291,174);g.lineTo(to,302);g.stroke()
  }
 }else if(i===5){
  // Six street lamps reflected in the wet pavement.
  g.fillStyle='#3d343d';g.fillRect(35,57,315,245)
  for(let j=0;j<6;j++){
   const x=57+48*j,y=108+Math.sin(j*.98)*29
   g.fillStyle='#e3a458';g.fillRect(x-1,y,2,193-y)
   g.fillStyle=j%2?'#df794d':'#ffdda1'
   g.beginPath();g.arc(x,y,12+j,0,TAU);g.fill()
   for(let k=0;k<16;k++){
    const w=27*r()+5
    g.fillRect(x-w/2+r()*9-4,203+6*k,w,2+r()*2)
   }
  }
 }else if(i===0){
  g.fillStyle=bw;g.fillRect(35,57,315,245)
  g.fillStyle='#efe0ba';g.beginPath();g.ellipse(201,167,86,85,0,0,TAU);g.fill()
  for(let j=0;j<29;j++){
   const y=61+j*8.5
   g.beginPath();g.moveTo(27,y);g.lineTo(358,y-15);g.strokeStyle=j%5?'rgba(43,57,63,.42)':'#dcd6bf';g.stroke()
  }
 }else if(i===1){
  g.fillStyle='#dde0d2';g.fillRect(35,60,315,246)
  g.translate(38,78)
  for(let j=0;j<10;j++){
   g.lineWidth=3.7;g.strokeStyle=j%3?bw:'#242a31'
   g.beginPath();g.moveTo(9,218-j*8)
   g.bezierCurveTo(79,197-j*3,122,35+j*5,315,32+j*8);g.stroke()
  }
  for(let k=0;k<5;k++){g.fillStyle=fg;g.fillRect(241+k*9,119-k*5,3,62)}
 }else if(i===2){
  g.fillStyle='#2e4259';g.fillRect(35,57,315,246)
  for(let j=0;j<12;j++){
   g.strokeStyle=j%3?'#94a3a3':'#eac184';g.lineWidth=j%3?1.5:3.5
   g.beginPath();g.ellipse(173+j*4,174,46+j*10,20+j*6,.24,0,TAU);g.stroke()
  }
  g.fillStyle='#eadcb2';g.fillRect(78,97,4,4);g.fillRect(278,237,3,3)
 }else{
  g.fillStyle='#cbc1b3';g.fillRect(35,57,315,246)
  for(let k=0;k<7;k++){
   const x=k*37+56,y=72+43*r()
   g.fillStyle=k%3===0?fg:bw;g.fillRect(x,y,27,197-(y-70))
   g.fillStyle='rgba(31,34,42,.50)';g.fillRect(x+2,y+25,3,109)
  }
 }
 g.restore()
 // Fine flecks printed in the artwork; opacity low enough to retain silhouettes.
 for(let q=0;q<1400;q++){
  g.fillStyle=q%2?'rgba(217,209,190,.10)':'rgba(24,26,24,.08)'
  g.fillRect(r()*384,r()*384,r()*1.4+.6,1)
 }
 g.fillStyle='#e9e3d2';g.fillRect(30,308,324,45)
 g.fillStyle='#262e34';g.font='bold 21px sans-serif';g.fillText(tracks[i].english,40,332,287)
 g.font='11px sans-serif';g.fillText((tracks[i]?.title || '') + '    /    KATAMEN  33⅓ RPM',41,347)
 g.fillStyle='#ece4cf';g.fillRect(39,33,225,16)
 g.fillStyle='#373e3e';g.font='9px monospace';g.fillText('MASTER PRESS  /  VOL. '+String(i+1).padStart(2,'0'),43,45)
 sleevePrints[i]=C
 return C
}
