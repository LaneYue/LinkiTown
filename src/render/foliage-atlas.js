import * as T from 'three'
export function generator(seed){
  let k=seed|0
  return ()=>((k=(Math.imul(k,1664525)+1013904223)>>>0)/4294967296)
}
const {sin,cos,PI}=Math
const TAU=PI*2
const grey=(v,t=0)=>'rgb('+Math.round(v*(1+t))+','+Math.round(v)+','+Math.round(v*(1-t))+')'
function brushes(c,rnd){
  function line(x,y,X,Y,w,color){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
  }
  function leaf(x,y,dx,dy,w,tone,sharp=false){
    c.save();c.translate(x,y);c.rotate(-Math.atan2(dx,dy))
    const h=Math.hypot(dx,dy),tilt=.17*rnd()-.08
    const width=t=>w*(1.3-.64*t)*sin(t*PI)**(sharp?.78:.69)
    const axis=t=>w*tilt*sin(PI*t)
    const tooth=sharp?42:12
    for(const side of [1,-1]){
      const grad=c.createLinearGradient(0,0,side*.45*w,h)
      grad.addColorStop(0,grey(tone*(.50+side*.03),-.08))
      grad.addColorStop(.5,grey(tone*(.93+side*.068),tilt*.6))
      grad.addColorStop(1,grey(tone*1.125,.06))
      c.beginPath();c.moveTo(0,0)
      for(let j=1;j<=tooth;j++){
        const t=j/tooth
        c.lineTo(axis(t)+width(t)*side*((sharp&&j%2===1)?.90+.058*rnd():1),h*t)
      }
      c.quadraticCurveTo(w*tilt, h*.52,0,0);c.fillStyle=grad;c.fill()
      if(!sharp)continue
      for(let j=1;j<=9;j++){
        const t=.015+.09*j
        c.beginPath();c.moveTo(axis(t),t*h)
        c.quadraticCurveTo(side*width(t)*.6, (t+.046)*h,side*width(t+.13)*.9,(t+.13)*h)
        c.strokeStyle='rgba(248,255,212,.46)';c.lineWidth=2.25;c.stroke()
      }
    }
    c.strokeStyle='rgba(251,247,177,.64)';c.lineWidth=sharp?2.6:1.2
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(w*tilt,.54*h,0,.92*h);c.stroke()
    c.restore()
  }
  function twig(n,tight=false){
    const lean=(rnd()-.5)*82
    let last=[0,2]
    for(let j=1;j<=n;j++){
      const t=j/n,Y=20+t*362,X=lean*t+17*sin(t*4.8)
      line(...last,X,Y,7-3.5*t,'#817359')
      last=[X,Y]
    }
    for(let j=0;j<n;j++){
      const t=(j+.58)/n,side=(j%2?1:-1)
      const x=lean*t+17*sin(t*4.8),y=20+t*362
      const dx=(1-t*.64)*(65+72*rnd())*side,dy=36+rnd()*45
      line(x,y,x+dx,y+dy,3.6,'#8f905e')
      const count=tight?7:4
      for(let k=0;k<count;k++){
        const f=(.26+k)/count,ax=x+dx*f,ay=y+dy*f
        const rot=Math.atan2(dy,dx)+((k%2===1?1:-1)*.85+.4*rnd())*(k===count-1?.18:1)
        const len=(tight?48:62)+(tight?40:52)*rnd(),v=119+60*t+63*rnd()
        leaf(ax,ay,cos(rot)*len,sin(rot)*len,len*(.16+.091*rnd()),v)
      }
    }
    leaf(...last,lean*.5,92,29,213)
  }
  function ivy(variant){
    line(0,0,-4,104,9,'#b3bb7a')
    const notch=variant%2?.86:1
    for(const side of [-1,1]){
      c.save();c.scale(side,1)
      const v=201+side*10
      c.beginPath()
      c.moveTo(0,103);c.bezierCurveTo(64,68,107,81,168,59)
      c.quadraticCurveTo(169,119,116*notch,152)
      c.quadraticCurveTo(166,178,224,239+variant*4)
      c.quadraticCurveTo(177,270,77*notch,265)
      c.bezierCurveTo(58,330,34,410,0,481)
      c.lineTo(0,103);c.closePath()
      const g=c.createLinearGradient(0,95,182,355)
      g.addColorStop(0,grey(v*.62,-.05));g.addColorStop(.52,grey(v,.02));g.addColorStop(1,grey(v*1.12,.035))
      c.fillStyle=g;c.fill()
      for(const [a,b] of [[145,81],[190,235],[62,259],[10,395]]){
        line(0,105,a*.68,b*.68+37,3.4,'rgba(242,245,168,.53)')
        line(a*.68,b*.68+37,a,b,1.7,'rgba(241,250,177,.27)')
      }
      c.restore()
    }
    line(0,104,0,444,2.8,'rgba(252,255,203,.6)')
  }
  function bloom(x,y,r,az,v,count=4){
    c.save();c.translate(x,y);c.rotate(az)
    for(let i=0;i<count;i++){
      c.rotate(TAU/count)
      const scale=.83+.34*rnd(),w=r*scale*(.42+.23*rnd()),h=r*scale
      const grad=c.createLinearGradient(0,0,w*.24,h)
      grad.addColorStop(0,grey(v*.48,-.13))
      grad.addColorStop(.43,grey(v*.87,-.02))
      grad.addColorStop(1,grey(v*1.16,.016))
      c.fillStyle=grad
      c.beginPath();c.moveTo(0,0)
      c.bezierCurveTo(w*.41,h*.18,w*1.33,h*.72,w*.16,h)
      c.bezierCurveTo(-w*.9,h*.9,-w*.87,h*.44,0,0)
      c.fill()
      line(0,0,w*.15,h*.8,r*.024,'rgba(250,244,255,.27)')
    }
    c.fillStyle='#ffffdf';c.beginPath();c.arc(0,0,r*.148,0,TAU);c.fill()
    c.restore()
  }
  function florets(k){
    const count=[5,4,7,3][k]
    for(let j=0;j<count;j++){
      const a=j*TAU/count+.53*k,dist=116+23*rnd()
      bloom(cos(a)*dist,248+sin(a)*dist,(k===2?66:81)+22*rnd(),a,154+49*rnd())
    }
    bloom(2,250,85+31*rnd(),TAU*rnd(),212,k===1?5:4)
  }
  function groundLeaf(){
    let anchor=[0,0]
    for(let i=0;i<6;i++){
      const t=(i+1)/6,x=18*sin(3*t),y=t*358
      line(...anchor,x,y,7-4*t,'#75895b');anchor=[x,y]
      const len=115+68*rnd(),s=i%2===1?1:-1
      leaf(x,y,s*len,61+43*rnd(),len*.37,146+55*t+42*rnd(),true)
    }
    leaf(12,295,41,171,71,215,true)
  }
  return {line,leaf,ivy,twig,florets,bloom,groundLeaf}
}
let borderSheet
export function borderMap(){
  if(borderSheet)return borderSheet.clone()
  if(typeof document==='undefined')return null
  const canvas=document.createElement('canvas')
  const N=256
  canvas.width=canvas.height=4*N
  const c=canvas.getContext('2d'),rnd=generator(5919),p=brushes(c,rnd)
  for(let i=0;i<16;i++){
    c.save();c.setTransform(.472,0,0,-.472,N*(.5+i%4),N*(4-Math.floor(i/4))-5)
    c.beginPath();c.rect(-255,0,510,505);c.clip()
    if(i<=1){p.line(0,0,0,68,9,'#c6c785');p.leaf(0,39,i===0?14:-15,439,i===0?174:144,206,true)}
    else if(i<=5)p.twig(i===4?11:8+i%2,i%2===0)
    else if(i<=7)p.ivy(i-6)
    else if(i<=11)p.florets(i-8)
    else if(i===12)p.groundLeaf()
    else if(i===13)p.twig(5,false)
    else if(i===14)p.bloom(0,259,208,.2,239)
    else{
      // Drooping willow sprays occupy the last cell of the roadside atlas.
      for(let k=0;k<4;k++){
        let x=0,y=0
        for(let j=1;j<=24;j++){
          const t=j/24,X=(k-1.5)*83*sin(t*1.65)+sin(t*9+k)*19,Y=t*(420-k*27)
          p.line(x,y,X,Y,5-2*t,'#847557')
          x=X;y=Y
          p.leaf(x,y,(j%2?1:-1)*(33+rnd()*63),40+rnd()*23,5+rnd()*5,116+rnd()*130)
        }
      }
    }
    c.restore()
  }
  borderSheet=new T.CanvasTexture(canvas)
  borderSheet.anisotropy=4
  return borderSheet.clone()
}
let crownSheet
export function canopyMap(){
  if(crownSheet)return crownSheet.clone()
  if(typeof document==='undefined')return null
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const c=canvas.getContext('2d'),rnd=generator(51397),p=brushes(c,rnd)
  for(let k=0;k<4;k++){
    c.save()
    c.setTransform(.943,0,0,-.956,256+(k%2)*512,1018-Math.floor(k/2)*512)
    c.beginPath();c.rect(-254,0,508,511);c.clip()
    const amp=[-35,44,52,-55][k]
    const tipX=t=>amp*t+13*sin(k+t*5)
    const strays=k>=2
    const count=[16,14,11,11][k]
    for(let i=0;i<16;i++){
      const t=i/16,u=t+1/16
      p.line(tipX(t),398*t+4,tipX(u),398*u+4,6-4*t,'#7d7662')
    }
    for(let i=0;i<count;i++){
      const sign=(i%2===0?1:-1),f=(i+.44+rnd()*.23)/count
      const y=29+f*328,x=tipX(y/398)
      const length=(118+91*rnd())*(.8+.20*sin(PI*f)-.41*f*f)
      const tip=clampX(x+sign*length)
      const rise=46+85*rnd()
      const twigs=strays?4:6
      let last=[x,y]
      for(let j=0;j<twigs;j++){
        const u=(j+1)/twigs,U=x+(tip-x)*u,V=y+rise*(.32*u+.42*u*u)+9*sin(u*6.28)
        p.line(last[0],last[1],U,V,3.9-2.2*u,'#848469')
        last=[U,V]
        const a=(sign>0?0:PI)+sign*(j===twigs-1?.42:((j+i)%2?1.18:-.68)+rnd()*.51)
        const dist=34+46*rnd(),endX=clampX(U+cos(a)*dist),endY=Math.min(455,V+sin(a)*dist)
        p.line(U,V,endX,endY,2.1,'#76835a')
        const light=128+52*f+27*u+39*(rnd()-.39)
        const n=strays?6:8
        for(let m=0;m<n;m++){
          const g=(m+.66)/n
          const X=U+(endX-U)*g,Y=V+(endY-V)*g
          const angle=a+(m===n-1?0:(m%2===0?1:-1)*(.61+.78*rnd()))
          const h=(strays?22:26)+(strays?14:18)*rnd()
          p.leaf(X,Y,cos(angle)*h,sin(angle)*h,h*(.185+.129*rnd()),light*(.82+.47*rnd()))
        }
      }
    }
    for(let i=0;i<9;i++){
      const a=PI/2+.93*sin(i*2.9)
      const t=(i+.4)*.108
      p.leaf(tipX(.95)+8*t,378+50*t,cos(a)*48,sin(a)*45,13,178+57*rnd())
    }
    c.restore()
  }
  crownSheet=new T.CanvasTexture(canvas);crownSheet.anisotropy=4
  return crownSheet.clone()
}
function clampX(x){return 209*Math.tanh(x/214)}
