import {CanvasTexture} from 'three'

let atlas
export function botanicalMap(){
  if(typeof document==='undefined')return null
  if(atlas)return atlas.clone()
  const canvas=document.createElement('canvas')
  canvas.width=5*512
  canvas.height=512
  const c=canvas.getContext('2d')
  const {sin,cos,PI,sqrt}=Math
  let seed=4187
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const tint=(v,w=0)=>`rgb(${v*(1+w)},${v},${v*(1-w)})`
  function line(x,y,X,Y,width,color){
    c.strokeStyle=color;c.lineWidth=width
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
  }
  function leaf(x,y,dx,dy,width,light,serrated=false){
    c.save()
    c.translate(x,y)
    c.rotate(-Math.atan2(dx,dy))
    const h=Math.hypot(dx,dy)
    const half=t=>width*sin(PI*t)**.71*(1.2-.48*t)
    const warm=rand()*.35-.09
    for(const side of [-1,1]){
      c.beginPath();c.moveTo(0,0)
      if(serrated){
        for(let i=1;i<=32;i++){
          const t=i/32
          c.lineTo(half(t)*side*(i%2?.91:1),t*h)
        }
      }else c.bezierCurveTo(width*side*1.47,h*.25,width*side,h*.62,0,h)
      const v=light*(1-side*.105)
      if(serrated){
        const g=c.createLinearGradient(0,0,width*side*.45,h)
        g.addColorStop(0,tint(v*.49,warm));g.addColorStop(.58,tint(v,warm))
        g.addColorStop(1,tint(v*1.21,warm))
        c.fillStyle=g
      }else c.fillStyle=tint(v,warm)
      c.fill()
      if(serrated)for(let i=1;i<=8;i++){
        const t=i*.094
        c.strokeStyle='rgba(245,255,191,.30)';c.lineWidth=h*.005
        c.beginPath();c.moveTo(0,t*h)
        c.quadraticCurveTo(half(t)*side*.56,(t+.065)*h,half(t+.15)*side*.9,(t+.15)*h)
        c.stroke()
      }
    }
    if(serrated)line(0,0,0,h*.93,h*.009,'rgba(233,254,186,.55)')
    c.restore()
  }

  function hydrangea(){
    const count=43
    c.fillStyle='#5a5366'
    c.beginPath();c.arc(0,242,197,0,PI*2);c.fill()
    // Draw the rim first so each flower overlaps its neighbours toward the light.
    for(let i=count-1;i>=0;i--){
      const a=i*2.39996,r=sqrt(i/count),h=sqrt(1-r*r)
      const x=cos(a)*r,y=sin(a)*r
      const light=160+54*h+55*y-22*x
      c.save()
      c.translate(215*x,242+215*y)
      c.rotate(a);c.scale(.75+.6*h,1.35);c.rotate(rand()*PI)
      for(let k=0;k<4;k++){
        c.rotate(PI/2)
        const v=light*(.81+rand()*.25)
        const g=c.createLinearGradient(-7,0,8,37)
        g.addColorStop(0,tint(v*.33));g.addColorStop(.56,tint(v*.83));g.addColorStop(1,tint(v*1.35))
        c.fillStyle=g
        c.beginPath();c.moveTo(0,-2)
        c.bezierCurveTo(-12,6,-29,33,-3,37)
        c.bezierCurveTo(19,43,23,18,0,-2)
        c.fill()
        line(0,4,-2,30,1,'rgba(251,248,255,.26)')
      }
      c.fillStyle='#fff5db'
      c.beginPath();c.arc(0,0,5,0,PI*2);c.fill()
      c.restore()
    }
  }

  function canopy(){
    for(let i=0;i<22;i++){
      const a=i*2.4,r=sqrt(i/22)
      const x=cos(a)*r*166,y=252+sin(a)*r*154
      const bx=x*.32,by=y*.58
      line(0,0,bx,by,4,'#695141')
      line(bx,by,x,y,3,'#80705a')
      for(let j=0;j<23;j++){
        const t=rand()*2*PI,d=rand()*45
        const X=x+cos(t)*d,Y=y+sin(t)*d
        const len=26+rand()*32
        line(x,y,X,Y,1.8,'#6c7447')
        leaf(X,Y,cos(t)*len,(sin(t)+.28)*len*.83,7+rand()*9,77+78*r+85*rand())
      }
    }
  }

  function willow(){
    for(let i=0;i<4;i++){
      let x=0,y=0
      const height=420-i*27
      for(let j=1;j<=24;j++){
        const t=j/24,X=(i-1.5)*80*sin(t*1.65)+sin(t*9+i)*19,Y=t*height
        line(x,y,X,Y,5-2*t,'#847557')
        x=X;y=Y
        const dx=(j%2?1:-1)*(33+rand()*63)
        leaf(x,y,dx,40+rand()*23,5+rand()*5,78+rand()*158)
      }
    }
  }

  function shrub(){
    for(let i=0;i<14;i++){
      const a=i*2.4,r=sqrt(i/14)
      const x=213*sin(a)*r,y=258+211*cos(a)*r
      const X=x*.27,Y=y*.34
      line(0,0,X,Y,6,'#758358')
      leaf(X,Y,x-X,y-Y,56+rand()*30,119+rand()*95,true)
    }
  }
  function broadLeaf(){
    line(0,0,0,72,11,'#adb375')
    leaf(0,42,0,437,211,193,true)
  }
  // Each tile grows from bottom centre in UV space. Gutters keep mips from bleeding.
  for(const [i,draw] of [shrub,hydrangea,broadLeaf,canopy,willow].entries()){
    c.save()
    c.setTransform(1,0,0,-1,256+512*i,499)
    c.beginPath();c.rect(-244,0,488,486);c.clip()
    draw()
    c.restore()
  }
  atlas=new CanvasTexture(canvas)
  return atlas.clone()
}
