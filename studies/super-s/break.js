import * as T from 'three'
import {parts,paint,seeded} from './parts.js'
import {panel} from './facade.js'

function partition(c,w,h){
  const rand=seeded(163)
  const g=c.createLinearGradient(0,0,0,h)
  for(const [y,col] of [[0,'#d4d6d0'],[.22,'#d0d1cd'],[.81,'#bebfb9'],[1,'#a8a8a1']])g.addColorStop(y,col)
  c.fillStyle=g;c.fillRect(0,0,w,h)
  // Overlapping light and dark patches break up the frosted backing.
  for(let i=0;i<180;i++){
    const x=rand()*w,y=rand()*h,r=18+rand()*83
    const haze=c.createRadialGradient(x,y,0,x,y,r)
    haze.addColorStop(0,i%2?'#37463e0c':'#fcfff818')
    haze.addColorStop(1,'#9fa79d00')
    c.fillStyle=haze;c.fillRect(x-r,y-r,2*r,2*r)
  }
  for(let i=0;i<72;i++){
    const x=rand()*w,y=i%3?rand()*h:0,d=rand()*h*.22
    const drip=c.createLinearGradient(0,y,0,y+d)
    drip.addColorStop(0,'#514e4310');drip.addColorStop(1,'#736f6000')
    c.fillStyle=drip;c.fillRect(x,y,1+rand()*2,d)
  }
  const image=c.getImageData(0,0,w,h),p=image.data
  for(let i=0;i<p.length;i+=4){
    const x=i/4%w,y=Math.floor(i/(4*w))
    const t=(rand()+rand()-1)*16-32*Math.exp(-Math.min(x,w-x,y,h-y)/5)
    p[i]+=t;p[i+1]+=t;p[i+2]+=t
  }
  c.putImageData(image,0,0)
}

function drinks(group,x){
  const {box,mat,mesh}=parts(group)
  const packs=['#3576b4','#51a8b8','#549b56','#ab753c','#ed9f21','#be4144','#372e31','#916955']
  const labels=['天然水','ラムネ','緑茶','麦茶','ゆず','COLA','珈琲','ラテ']
  // Each atlas column holds a cylindrical label above its flat price card.
  const map=paint(2048,384,c=>{
    c.textAlign='center'
    packs.forEach((color,k)=>{
      const u=k*256
      c.fillStyle=k<5?'#c1dae1':'#d5d5ce';c.fillRect(u,0,256,256)
      c.fillStyle=color;c.fillRect(u,0,256,24);c.fillRect(u,k<5?84:14,256,k<5?131:228)
      c.fillStyle='#ffffff65';c.fillRect(u,94,256,4);c.fillRect(u,198,256,4)
      c.fillStyle='#fff';c.font='bold 32px "Yu Gothic",sans-serif';c.fillText(labels[k],u+128,154,89)
      c.font='bold 13px sans-serif';c.fillText(k<5?'500 ml':'280 ml',u+128,180)
      c.fillStyle=k<6?'#266ca6':'#b72c25';c.fillRect(u,256,256,55)
      c.fillStyle='white';c.font='bold 40px "Yu Gothic",sans-serif';c.fillText(k<6?'つめたい':'あったかい',u+128,298)
      c.fillStyle='#eef1e7';c.fillRect(u,311,256,73)
      c.fillStyle='#182332';c.font='bold 64px sans-serif';c.fillText(k<5?'¥120':'¥140',u+128,371)
    })
  })
  const print=mat(0xc3c6c5,{map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.43,roughness:.45})
  const samples=packs.map((_,k)=>{
    const profile=k<5?[[25,0],[29,7],[29,111],[27,119],[14,135],[14,154],[0,154]]
      :[[26,0],[30,6],[30,103],[27,109],[27,113],[0,113]]
    const bottle=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r/1000,y/1000)),12,-Math.PI)
    const card=new T.PlaneGeometry(.078,.036)
    const height=profile.at(-1)[1]/1000
    for(const g of [bottle,card]){
      const {uv,position}=g.attributes
      for(let i=0;i<uv.count;i++){
        const v=g===card?uv.getY(i)*124:130+position.getY(i)/height*252
        uv.setXY(i,(k*256+2+252*uv.getX(i))/2048,(v+1)/384)
      }
    }
    return {bottle,card}
  })
  const rows=[[3,2,2,5,6,6,7,7,6,7,6,6],[1,1,4,4,5,5,5,0,0,3,3,2],[0,0,0,1,1,2,2,2,3,3,4,4]]
  rows.forEach((row,j)=>{
    const y=.94+j*.26
    box(x,y+.034,.827,.966,.068,.074,0x454e55)
    row.forEach((k,i)=>{
      const u=x+(i-5.5)*.08
      mesh(samples[k].bottle,u,y+.068,.826,print)
      mesh(samples[k].card,u,y+.049,.865,print)
      box(u,y+.016,.869,.057,.021,.01,0x171e25)
      box(u,y+.016,.876,.041,.008,.004,0x577878)
    })
  })
}

export function addBreak(group){
  const {box,rod,mat,mesh}=parts(group),slab=panel(group)
  const metal=mat(0xa1a4a4,{metalness:.24,roughness:.43})
  const dark=0x394049,deep=0x181d26
  const sheet=mat(0xffffff,{map:paint(384,768,partition),roughness:.63})
  // The four panels share their posts, including one square upright at the turn.
  const posts=[[-3.66,1.413],[-3.66,1.953],[-3.66,2.495],[-2.78,2.495],[-1.916,2.495]]
  for(const [i,[x,z]] of posts.entries()){
    box(x,.004,z,.08,.008,.08,dark)
    box(x,.023,z,.05,.03,.05,metal)
    for(const s of [-1,1])rod([x+s*.031,.008,z],[x+s*.031,.014,z],.005,metal,6)
    slab(x,1.022,z,.042,1.968,.042,metal,.15)
    if(!i)continue
    const [px,pz]=posts[i-1],w=Math.hypot(x-px,z-pz)-.042
    const cx=(x+px)/2,cz=(z+pz)/2,turn=x===px?Math.PI/2:0
    slab(cx,1.028,cz,w,1.9,.02,sheet,.15).rotation.y=turn+(i%2)*Math.PI
    for(const [y,h] of [[.058,.04],[1.992,.028]])slab(cx,y,cz,w,h,.036,metal).rotation.y=turn
  }

  const scuffs=paint(384,256,(c,w,h)=>{
    const random=seeded(89)
    c.fillStyle='#f4f3f1';c.fillRect(0,0,w,h)
    for(let i=0;i<640;i++){
      const x=random()*w,y=i%3?random()*h:h*(1-random()**3)
      c.strokeStyle=i%4?'#544a3e28':'#ffffffbb'
      c.beginPath();c.moveTo(x,y);c.lineTo(x+random()**4*24,y+random()*4-2);c.stroke()
    }
  })
  for(const [x,color,lid,ribbed] of [[-2.254,0xa1a8ac,0x5a7590,false],[-1.42,0xf3bf60,0xf4c46b,true]]){
    const skin=mat(color,{map:scuffs,roughness:.62})
    box(x,.016,.24,.455,.032,.354,lid)
    box(x,.163,.24,.416,.262,.316,deep)
    box(x,.155,.24,.458,.01,.356,color)
    box(x,.301,.24,.463,.014,.36,color)
    for(const s of [-1,1]){
      box(x,.329,.24+s*.09,.457,.042,.177,lid)
      box(x,.352,.24+s*.09,.433,.004,.155,lid)
    }
    for(let i=0;i<4;i++){
      const side=new T.Group(),angle=i*Math.PI/2,w=i%2 ? .316 : .436,d=i%2 ? .208 : .158
      side.position.set(x+d*Math.sin(angle),0,.24+d*Math.cos(angle))
      side.rotation.y=angle;group.add(side)
      const {box:bar}=parts(side)
      // Leave a recessed handhold with a projecting grip above it.
      bar(0,.091,.005,w,.118,.01,skin)
      bar(0,.192,.005,w,.064,.01,skin)
      bar(0,.273,.005,w,.042,.01,skin)
      bar(0,.253,.014,.128,.01,.008,color)
      for(const s of [-1,1]){
        bar(s*(w+.11)/4,.238,.005,(w-.11)/2,.028,.01,skin)
        bar(s*(w/2-.007),.163,.014,.014,.262,.008,color)
        if(ribbed)bar(s*.083,.163,.014,.009,.262,.008,color)
      }
      if(i%2){
        bar(0,.306,.024,.065,.046,.004,dark)
        bar(0,.310,.0275,.055,.021,.003,metal)
        bar(0,.293,.028,.047,.006,.006,deep)
      }
    }
  }
  const ax=-2.944,az=.736
  box(ax,.018,az,.295,.036,.295,dark)
  slab(ax,.401,az,.285,.73,.285,mat(0x544c46,{map:scuffs,roughness:.56}),.13)
  box(ax,.769,az,.295,.006,.295,deep)
  for(const s of [-1,1]){
    box(ax,.797,az+s*.139,.3,.05,.022,metal)
    box(ax+s*.139,.797,az,.022,.05,.256,metal)
    box(ax,.823,az+s*.139,.3,.002,.022,0xc7c9c6)
    box(ax+s*.139,.823,az,.022,.002,.256,0xc7c9c6)
  }
  // Only part of the perforated insert is visible in the reference.
  const tray=new T.Shape()
  tray.moveTo(-.128,-.128);tray.lineTo(.128,-.128);tray.lineTo(.128,.128);tray.lineTo(-.128,.128);tray.closePath()
  const brushed=paint(384,384,(c,w,h)=>{
    c.drawImage(scuffs.image,0,0,w,h)
    const grain=seeded(48)
    for(let i=0;i<h;i++){
      c.fillStyle=i%2?'#43494e1c':'#ffffff8c'
      c.fillRect(grain()*w*.7,i,w*grain(),1)
    }
    for(const x of [-.087,-.029,.029,.087])for(const z of [-.087,-.029,.029,.087]){
      const hole=new T.Path()
      hole.absarc(x,z,.017,0,Math.PI*2,true);tray.holes.push(hole)
      const u=w*(.5+x/.256),v=h*(.5-z/.256)
      const stain=c.createRadialGradient(u,v,24,u,v,37)
      stain.addColorStop(0,'#442c1f45');stain.addColorStop(1,'#442c1f00')
      c.fillStyle=stain;c.fillRect(u-42,v-42,84,84)
    }
  })
  const insert=new T.ExtrudeGeometry(tray,{depth:.004,curveSegments:8,bevelSize:.001,bevelThickness:.001,bevelSegments:1})
  brushed.repeat.setScalar(1/.256);brushed.offset.set(.5,.5)
  mesh(insert,ax,.797,az,mat(0xc0c3c1,{map:brushed,roughness:.31,metalness:.4}),[-Math.PI/2,0,0])

  const x=-3.866,blue=mat(0x31548a,{roughness:.43})
  for(const d of [-.365,.365])box(x+d,.042,.47,.13,.084,.692,dark)
  slab(x,.957,.428,1.045,1.746,.706,blue,.15)
  box(x,.957,.785,1.041,1.74,.008,deep)
  for(let j=0;j<7;j++)box(x,.209+j*.021,.424,1.047,.009,.315,0x1d3553)

  // Recesses leave room behind the trim for both the display and the pickup flap.
  for(const [a,b] of [[.084,.19],[.394,.94],[1.72,1.83]])slab(x,(a+b)/2,.8245,1.045,b-a,.071,blue,.15)
  for(const s of [-1,1]){
    box(x+s*.503,1.33,.8245,.039,.78,.071,blue)
    box(x+s*.476,.292,.8245,.093,.204,.071,blue)
    box(x+s*.49,1.33,.869,.013,.78,.018,metal)
    box(x,1.33+s*.397,.869,.993,.014,.018,metal)
  }
  box(x,1.33,.7895,.966,.78,.001,mat(0x87979c,{emissive:0xdaebfc,emissiveIntensity:.91}))
  drinks(group,x)
  const pane=paint(512,384,(c,w,h)=>{
    const sheen=c.createLinearGradient(0,0,w,h)
    for(const [t,a] of [[0,.7],[.16,.04],[.32,.02],[.33,.36],[.45,.15],[.46,.02],[.8,.04],[1,.28]]){
      sheen.addColorStop(t,'rgba(215,229,237,'+a+')')
    }
    c.fillStyle=sheen;c.fillRect(0,0,w,h)
  })
  mesh(new T.PlaneGeometry(.966,.78),x,1.33,.882,mat(0xd1edff,{map:pane,transparent:true,opacity:.25,roughness:.16,depthWrite:false}))
  box(x-.129,.661,.864,.648,.362,.008,metal)
  box(x-.129,.661,.87,.627,.341,.004,0xced3c8)

  box(x+.34,.708,.873,.216,.358,.026,dark)
  const display=paint(288,96,c=>{
    c.fillStyle='#091511';c.fillRect(0,0,288,96)
    c.fillStyle='#7be1bd';c.font='bold 35px "Yu Gothic",sans-serif';c.fillText('販売中',12,62)
    c.font='bold 57px monospace';c.fillText('¥ 0',166,70)
  })
  mesh(new T.PlaneGeometry(.184,.061),x+.34,.835,.887,
    mat(0xc1c6be,{map:display,emissiveMap:display,emissive:0xffffff,emissiveIntensity:.45}))
  rod([x+.39,.741,.886],[x+.39,.741,.903],.041,metal,20)
  box(x+.39,.741,.905,.007,.045,.004,deep)
  rod([x+.303,.741,.886],[x+.303,.741,.904],.023,deep)
  box(x+.285,.732,.91,.063,.016,.012,0xea9231,[0,0,.35])
  box(x+.34,.633,.895,.171,.062,.018,deep)
  box(x+.34,.63,.908,.139,.011,.008,metal)
  box(x+.34,.48,.866,.121,.084,.012,deep)
  box(x+.34,.489,.877,.108,.058,.01,metal)

  box(x,.292,.802,.858,.204,.026,deep)
  box(x,.293,.83,.771,.132,.012,0x343e49,[-.15,0,0])
  for(const s of [-1,1]){
    box(x+s*.41,.292,.841,.039,.204,.052,dark)
    box(x,.292+s*.088,.843,.781,.028,.056,metal)
  }
}
