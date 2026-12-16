import * as T from 'three'

const tau=Math.PI*2
function fade(c,h,...colors){
  const g=c.createLinearGradient(0,0,0,h)
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
  return g
}
function text(c,word,x,y,size,color,width,font='bold'){
  c.fillStyle=color
  c.font=font+' '+size+'px "Yu Mincho","Kaiti","STKaiti","SimSun",serif'
  c.textAlign='center'
  c.textBaseline='middle'
  c.fillText(word,x,y,width)
}
function oval(c,x,y,a,b,col,angle=0){
  c.fillStyle=col
  c.beginPath()
  c.ellipse(x,y,a,b,angle,0,tau)
  c.fill()
}
function path(c,col,points){
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.closePath()
  c.fillStyle=col
  c.fill()
}

// Two original penki-e. Irregular ridges, dry brush, and short strokes in the
// reflection are painted once. The same atlas is sampled by the bath water.
function vista(c,fuji,r){
  const fill=(col,...v)=>{c.fillStyle=col;c.fillRect(...v)}
  const sky=fuji?['#126eaa','#68ceeb','#f8ddaa']:['#0a7caf','#6fdbea','#ffeed4']
  fill(fade(c,290,...sky),0,0,1024,300)
  for(let i=0;i<490;i++){
    const x=r()*1024,y=r()*264
    fill('#f6ffff0e',x,y,4+r()*80,1+r()*3)
  }
  oval(c,fuji?766:300,fuji?84:102,36,36,fuji?'#ffe8ba':'#fff3d4')
  function cloud(x,y,w){
    for(let i=0;i<55;i++){
      const a=r()-.5,f=.2+Math.cos(a*Math.PI)
      oval(c,x+a*w,y-f*r()*23,4+r()*w*.16,2+f*r()*25,i%3?'#fffbe5b8':'#fffdec76')
    }
    for(let i=0;i<8;i++)fill('#fffce6ad',x+(r()-.7)*w,y+3+r()*15,r()*185,1+r()*4)
  }
  cloud(32,123,380);cloud(908,157,365)
  cloud(fuji?308:378,180,234)
  function ridge(y,amp,col,phase,slope=0){
    const list=[[0,293]]
    for(let x=0;x<=1024;x+=3){
      const a=x/94+phase
      list.push([x,y+amp*(Math.sin(a)+.33*Math.sin(a*2.48)+.15*Math.sin(a*6.1))+
        slope*Math.abs(x-512)/512+r()*4])
    }
    path(c,col,[...list,[1024,293]])
  }
  function mountain(){
    const X=474,Y=47
    const sides=[-1,1]
    for(const d of sides){
      const edge=t=>[X+d*(34+t*254+t*t*106),Y+73*t+162*(1-(1-t)**2)]
      const line=[]
      for(let i=0;i<=80;i++){
        const [x,y]=edge(i/80)
        line.push([x,y+r()*3])
      }
      const base=c.createLinearGradient(X-55,0,X+71,0)
      base.addColorStop(0,'#315988');base.addColorStop(.56,'#3e699b');base.addColorStop(1,'#637fa2')
      path(c,base,[[X,Y+2],...line,[X,285]])
      for(let i=0;i<120;i++){
        const a=r(),[x,y]=edge(a*.88),k=(1-a)*(r()*.88+.12)
        const tail=x+d*r()*165*k,base=y+92*k
        path(c,palette(i,d),[[x,y+1],[x-d*r()*54*(1-a),y+2],
          [x-d*8,y+14*k],[tail,base],[x+d*22*k,y+16*k]])
      }
    }
    function palette(i,d){return (d<0?['#193e737a','#6586ad68','#a6c5db44']:['#fdbd9a55','#3c59959e','#fff5de6c'])[i%3]}
    const snow=[[439,48],[450,44],[463,47],[475,44],[482,47],[498,44],[510,49]]
    for(let i=0;i<=60;i++){
      const u=1-i/30,jag=r()**3*45,x=X+96*u
      snow.push([x+u*jag*.5,Y+48+26*Math.abs(u)+jag+7*Math.sin(9*u)])
    }
    c.save()
    path(c,'#fff5df',snow)
    c.clip()
    for(let i=0;i<78;i++){
      const u=r()*2-1,x=X+u*65,dy=r()*64
      path(c,i%2?'#4b72a2ab':'#a9d6dece',[[x,Y+dy],[x+u*55,156],[x+u*100,175],[x+u*16,Y+dy+21]])
    }
    c.restore()
    cloud(656,199,197)
    cloud(128,206,270)
  }
  if(fuji)mountain()
  else{
    ridge(197,36,'#508eb1',0,-18)
    ridge(219,34,'#356887',1,-21)
    cloud(551,151,187)
  }
  ridge(250,19,'#387998',1,-16)
  ridge(274,17,'#15687b',4,-52)
  ridge(287,11,'#134861',6,-39)
  c.save()
  c.translate(0,279)
  fill(fade(c,161,'#91dedf','#208bad','#0e5a7e'),0,0,1024,165)
  for(let i=0;i<1650;i++){
    const y=144*r(),x=r()*1024
    fill(Math.abs(x-(fuji?766:300))<32+r()*y*.8?'#fff6c895':
      ['#ddffff54','#0b4b7c56','#a9f8e95e'][i%3],x,y,1+r()*(12+y*.26),.6+r()*1.3)
  }
  c.restore()
  function headland(x,y,w,h){
    const points=[[x,y]]
    for(let k=0;k<=36;k++)points.push([x+k*w/36,y-h*(.04+r()*.16+Math.sin(k*Math.PI/36))])
    path(c,'#153c51',[...points,[x+w,y]])
    c.save()
    c.clip()
    for(let i=0;i<250;i++){
      const a=x+r()*w,b=y-r()*h*1.25
      path(c,['#47686aab','#cac4a59c','#253952','#2573739e'][i%4],
        [[a,b],[a+6,b-17],[a+8,b],[a+3,b+r()*35]])
    }
    c.restore()
    for(let i=0;i<86;i++){
      const [a,b]=points[1+Math.floor(r()*35)]
      oval(c,a,b,r()*9+6,r()*6+2,['#204d44','#528150','#8faa55','#427351'][i%4])
    }
    for(let i=0;i<36;i++)fill('#effffbb3',x-14+r()*w,y+r()*7,r()*46,1+r()*2)
  }
  headland(-35,305,265,57)
  headland(811,318,258,85)
  if(!fuji){
    headland(614,322,162,47)
    headland(754,322,99,88)
    path(c,'#2a4b58',[[713,304],[732,272],[768,262],[795,297],[772,310],[757,287],[734,293],[726,314]])
    headland(472,311,78,19)
  }
  function sail(x,y,k){
    path(c,'#142f49',[[x-15*k,y],[x+20*k,y],[x+14*k,y+5*k],[x-10*k,y+5*k]])
    path(c,'#fffbe6',[[x,y-42*k],[x,y-3*k],[x-15*k,y-3*k]])
    path(c,'#ffddaa',[[x+2*k,y-35*k],[x+3*k,y-4*k],[x+16*k,y-5*k]])
    for(let i=0;i<14;i++)fill('#ffebcba6',x+(r()-.6)*21*k,y+7+i*.96,k*10,1)
  }
  sail(fuji?668:364,335,1.18);sail(fuji?596:428,315,.69)
  for(let i=0;i<6;i++){
    const x=fuji?151+i*34:534+i*27,y=65+Math.sin(i*2.4)*16+i*5
    c.strokeStyle='#214667';c.lineWidth=2.2
    c.beginPath();c.moveTo(x-9,y-2);c.quadraticCurveTo(x-3,y-3,x,y+3)
    c.quadraticCurveTo(x+3,y-3,x+10,y-6);c.stroke()
  }
  function pine(x,y,k,dir){
    c.save();c.translate(x,y);c.scale(k*dir,k)
    path(c,'#282c38',[[-12,12],[1,-96],[39,-144],[53,-214],[46,-136],[12,-92],[6,14]])
    for(let j=0;j<12;j++){
      const t=j/12,a=36+Math.sin(j*2.8)*(78-46*t),b=-88-t*125
      path(c,'#273543',[[t*52,-71-t*118],[a,b],[t*44,-60-t*121]])
      for(let i=0;i<26;i++){
        const u=r()-.5
        oval(c,a+u*(84-20*t),b-r()*13+u*u*30,6+r()*15,3+6*r(),['#0b3440','#144e47','#2a6147','#71833c'][i%4])
      }
    }
    c.restore()
  }
  for(let i=0;i<6;i++)headland(i%2?846+r()*130:-60+r()*98,427,175+r()*95,43+r()*46)
  pine(953,400,.8,-1);pine(66,398,.66,1);pine(180,403,.39,1)
  for(let i=0;i<24000;i++)fill(i%2?'#fffbd616':'#1a3c6513',r()*1024,r()*424,r()*5,.4+r()*2)
  const shade=c.createRadialGradient(520,214,112,520,214,580)
  shade.addColorStop(0,'#14294600');shade.addColorStop(1,'#102b5363')
  fill(shade,0,0,1024,424)
}

export function artwork(){
  const N=2048
  const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(N,N):
    typeof document==='undefined'?null:document.createElement('canvas')
  if(canvas){canvas.width=N;canvas.height=N}
  const c=canvas?.getContext('2d'),map=c?new T.CanvasTexture(canvas):new T.Texture()
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const cache=new Map()
  let x=0,y=432,row=0,seed=385
  const r=()=>((seed=Math.imul(seed,48271)>>>0)/4294967296)
  function draw(X,Y,w,h,fn){
    if(c){
      c.save()
      c.translate(X,Y);c.beginPath();c.rect(0,0,w,h);c.clip()
      fn(c,w,h,r)
      c.restore()
    }
    return [(X+1)/N,(Y+1)/N,(w-2)/N,(h-2)/N]
  }
  const scenes=[0,1].map(i=>draw(i*1024,0,1024,424,c=>vista(c,i,r)))
  function tile(key,w,h,fn){
    if(cache.has(key))return cache.get(key)
    if(x+w+4>N){x=0;y+=row+6;row=0}
    if(y+h>N)throw Error('稲荷湯画布空间不足 '+key)
    const slot=draw(x,y,w,h,fn)
    cache.set(key,slot)
    x+=w+5;row=Math.max(row,h)
    return slot
  }
  function label(word,bg='#faf0d5',fg='#263852',{ratio=2,vertical=false,size=64,border=false}={}){
    const w=Math.round(size*Math.max(1,ratio)),h=Math.round(size*Math.max(1,1/ratio))
    return tile([word,bg,fg,w,h,vertical,border].join('/'),w,h,(c,w,h)=>{
      c.fillStyle=bg;c.fillRect(0,0,w,h)
      if(border){c.strokeStyle=fg;c.lineWidth=2;c.strokeRect(5,5,w-10,h-10)}
      if(vertical)[...word].forEach((ch,i)=>text(c,ch,w/2,h*(i+.54)/word.length,Math.min(w*.77,h/word.length*.91),fg,w*.8))
      else text(c,word,w/2,h*.535,h*.69,fg,w*.89)
    })
  }
  return {tile,label,map,scenes,text,oval,fade,finish:()=>{map.needsUpdate=true;cache.clear()}}
}
