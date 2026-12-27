import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {paint,parts} from '../parts.js'

const red=0xcc383a,lip=0xe04a45,base=0xa42a2f
let holes,print

// Each UV tile is one moulded slot. Sharing the texture keeps the entire stack in one batch.
function perforated(w,h,n,m,taper=0){
  const face=new T.PlaneGeometry(w,h,1,m),{position,uv}=face.attributes
  for(let i=0;i<position.count;i++){
    position.setX(i,position.getX(i)*(1-(1-uv.getY(i))*taper/w))
    uv.setXY(i,uv.getX(i)*n,uv.getY(i)*m)
  }
  return face
}

function printing(c){
  function text(str,x,y,size,color,width){
    c.fillStyle=color;c.font='bold '+size+'px "Yu Gothic",sans-serif'
    c.textAlign='center';c.textBaseline='middle';c.fillText(str,x,y,width)
  }
  c.fillStyle='#fffdfa';c.fillRect(0,0,768,768)
  c.fillStyle='#d73b3d';c.fillRect(0,0,768,192)
  text('スーパーS',384,100,151,'white',686)
  c.fillStyle='#eedab1';c.fillRect(0,192,384,576)
  c.fillStyle='#f6f8f5';c.fillRect(12,195,360,566)
  c.strokeStyle='#37281f';c.lineWidth=4;c.strokeRect(126,232,135,320)
  for(const [i,ch] of [...'おかき'].entries())text(ch,194,292+i*94,84,'#3e3329',110)
  for(let i=0;i<3;i++){
    c.fillStyle=['#b96a23','#e1a745','#c28534'][i]
    c.beginPath();c.ellipse(123+i*67,666-i%2*38,52,41,i,0,Math.PI*2);c.fill()
  }
  for(let x=17;x<370;x+=7)for(const y of [198,733]){
    c.fillStyle='#a4b0b1';c.fillRect(x,y,2,26)
  }
  c.fillStyle='#fbce39';c.beginPath();c.arc(498,313,102,0,Math.PI*2);c.fill()
  c.strokeStyle='#c9281a';c.lineWidth=15;c.stroke()
  text('半額',498,315,78,'#c92718',172)
  for(const [y,name,price] of [[200,'焼き魚',518],[310,'煮物',352]]){
    text(name,686,y+22,29,'#362e28',120)
    text('税込 '+price+'円',686,y+54,21,'#362e28',124)
    for(let x=623;x<749;x+=6)c.fillRect(x,y+71,x%5+1,23)
  }
  c.fillStyle='#245142';c.fillRect(384,440,384,328)
  for(const y of [452,745]){c.fillStyle='#f3c574';c.fillRect(384,y,384,9)}
  text('麦  茶',576,595,99,'#fff9de',298)
}

function label(w,h,x,y,dx,dy){
  const plane=new T.PlaneGeometry(w,h),uv=plane.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,(x+dx*uv.getX(i))/768,1-(y+dy*(1-uv.getY(i)))/768)
  return plane
}

function groceries(root){
  const {box,mesh,mat,rod}=parts(root)
  const steel=mat(0xd4d8d8,{metalness:.35,roughness:.24})
  const cover=mat(0xf8fdff,{transparent:true,opacity:.16,roughness:.15,depthWrite:false})
  const up=[-Math.PI/2,0,0]
  for(const y of [.01,.074]){
    mesh(new RoundedBoxGeometry(.201,.02,.137,1,.009),-.112,y+.01,-.064,0x211f21)
    for(let j=0;j<5;j++){
      mesh(new RoundedBoxGeometry(.032,.027,.088,1,.011),-.18+.034*j,y+.032,-.064,
        [0xb36a26,0xe99c38,0x78a144,0xe5bb75,0xcf7826][j],[0,.065*j,0])
    }
    mesh(new RoundedBoxGeometry(.202,.046,.139,1,.01),-.112,y+.041,-.064,cover)
    box(-.112,y+.024,-.064,.206,.003,.141,0x343033)
    mesh(label(.044,.044,388,200,222,225),-.168,y+.065,-.081,print,up)
    mesh(label(.044,.033,614,y<.05?200:310,146,102),-.05,y+.065,-.033,print,up)
  }
  for(const [x,z] of [[.028,-.072],[-.157,.085]]){
    rod([x,.009,z],[x,.14,z],.034,steel,24)
    const wrap=new T.CylinderGeometry(.0343,.0343,.116,24,1,true,.8-Math.PI),uv=wrap.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,.504+.49*uv.getX(i),.01+.407*uv.getY(i))
    mesh(wrap,x,.075,z,print)
    mesh(new T.TorusGeometry(.031,.002,4,20),x,.14,z,steel,up)
    box(x,.142,z,.012,.003,.024,0x676d6d)
  }
  const bag=new T.Group()
  bag.position.set(.145,.154,.035)
  bag.rotation.set(-.15,1.08,0)
  root.add(bag)
  const p=parts(bag)
  for(const side of [-1,1]){
    const g=new T.PlaneGeometry(.18,.28,12,12),{position,uv}=g.attributes
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i),v=uv.getY(i)
      position.setZ(i,Math.sin(Math.PI*u)*Math.sin(Math.PI*v)*(.032+.002*Math.sin(42*u)))
      uv.setXY(i,.006+u*.486,.005+v*.739)
    }
    g.computeVertexNormals()
    p.mesh(g,0,0,0,print,[0,side<0?Math.PI:0,0])
  }
}

export function addBasket(group,x,y,z,count=1,loaded=false){
  const root=new T.Group()
  root.position.set(x,y,z)
  group.add(root)
  const {box,mesh,mat,rod}=parts(root)
  if(!holes){
    const map=paint(96,192,(c,w,h)=>{
      c.fillStyle='#d84143';c.fillRect(0,0,w,h)
      c.beginPath();c.roundRect(21,18,54,156,27)
      c.strokeStyle='#9a2224';c.lineWidth=8;c.stroke()
      c.globalCompositeOperation='destination-out';c.fill()
    })
    map.wrapS=map.wrapT=T.RepeatWrapping
    holes=mat(0xffffff,{map,alphaTest:.4,side:T.DoubleSide})
    print=mat(0xffffff,{map:paint(768,768,printing)})
  }
  const top=(count-1)*.032
  function rim(w,d,r,h,b,color){
    const path=new T.Shape()
    for(const t of [0,.011]){
      const a=w/2-t,c=d/2-t,s=r-t
      const outline=t?new T.Path():path
      outline.moveTo(-a+s,-c);outline.lineTo(a-s,-c);outline.quadraticCurveTo(a,-c,a,-c+s)
      outline.lineTo(a,c-s);outline.quadraticCurveTo(a,c,a-s,c)
      outline.lineTo(-a+s,c);outline.quadraticCurveTo(-a,c,-a,c-s)
      outline.lineTo(-a,-c+s);outline.quadraticCurveTo(-a,-c,-a+s,-c)
      if(t)path.holes.push(outline)
    }
    mesh(new T.ExtrudeGeometry(path,{depth:h,bevelEnabled:false,curveSegments:3}),0,b,0,color,[-Math.PI/2,0,0])
  }
  for(const offset of top?[0,top]:[0]){
    rim(.46,.29,.015,.013,offset,base)
    mesh(perforated(.45,.28,15,6),0,offset+.008,0,holes,[-Math.PI/2,0,0])
    for(const s of [-1,1]){
      mesh(perforated(.51,.234,18,3,.062),0,offset+.121,s*.159,holes,[s*.13,0,0])
      mesh(perforated(.339,.234,12,3,.062),s*.244,offset+.121,0,holes,[.13,s*Math.PI/2,0,'YXZ'])
      for(const a of [-1,1])rod([a*.224,offset+.005,s*.139],[a*.255,offset+.237,s*.168],.008,red,8)
      for(const half of [false,true]){
        const badge=new T.Group()
        root.add(badge)
        badge.rotation.set(.13,s*(half?Math.PI/2:0)+(s<0&&!half?Math.PI:0),0,'YXZ')
        badge.position.set(half?s*.253:0,offset+.165,half?0:s*.168)
        const p=parts(badge)
        p.box(0,0,0,.169,.049,.006,red)
        p.mesh(label(.166,.045,2,2,764,188),0,0,.0035,print)
      }
    }
  }
  for(let i=0;i<count;i++){
    const lift=i*.032
    rim(.526,.351,.023,.023,.211+lift,red)
    rim(.54,.365,.025,.011,.234+lift,lip)
  }
  for(const s of [-1,1]){
    for(const k of [-1,1]){
      rod([k*.24,top+.247,s*.033],[k*.265,top+.247,s*.033],.009,base)
      box(k*.249,top+.247,s*.098,.013,.011,.135,red)
    }
    box(0,top+.247,s*.159,.503,.012,.015,red)
    box(0,top+.247,s*.159,.173,.014,.02,lip)
  }
  if(loaded)groceries(root)
}
