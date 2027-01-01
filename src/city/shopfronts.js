import {finishes} from '../render/surface.js'
import {addUtilityPole} from './terrain.js'
import {EAST_CURB} from './layout.js'

const cedar=0x654030, ink=0x352b2c, slate=0x34404b, cream=0xffe8bb
const shops={
  fruit:['青果 やまもと','八百屋',0xeee1b9,0xb3432e,5.38],
  books:['古書 しおり','古本',0x849c94,0x22504c,6.1],
  soba:['手打そば 三日月','そば',0xd9c3a0,0x293b53,5.7],
  tea:['川辺の茶屋','団子',0xf3d8ae,0x326354,3.26]
}

export function eastPoles(b,obj,eastStreet){
  const poles=[]
  const verge=EAST_CURB-.2
  const front=eastStreet?[[-3.09,verge,7.54],[5.95,verge,7.82]]:[[-3.54,2.96,7.54],[6.79,3.12,7.82]]
  for(const [x,z,h] of [...front,[7.6,-5.55,7.39]]){
    const p=b.worldPt(x,z)
    poles.push(addUtilityPole(obj,p.x,b.baseY,p.z,h,Math.PI/2))
    b.lSolid(x,z,.3,.3,h)
  }
  if(eastStreet){
    const x=front[0][0],z=verge+.56
    const plate=b.paint(512,166,c=>{
      c.fillStyle='#194763'
      c.fillRect(0,0,512,166)
      c.strokeStyle=c.fillStyle='#f4f2e2'
      c.lineWidth=5
      c.strokeRect(7,7,498,152)
      c.textAlign='center'
      c.font='bold 75px "Yu Gothic",sans-serif'
      c.fillText('月 見 本 通',256,88)
      c.font='bold 31px Arial,sans-serif'
      c.fillText('TSUKIMI-DORI',256,135)
    })
    for(const y of [2.81,3.07])b.lBox(x,y,z,.065,.044,1.24,0x343e47)
    b.lBox(x-.17,2.94,z,.072,.424,1.28,0x35424e)
    b.lPanel(x-.211,2.94,z,1.26,.41,-Math.PI/2,plate)
  }
  for(let i=0;i<2;i++){
    const a=poles[i],c=poles[i+1]
    for(const [dz,dy] of [[-.55,.2],[.2,.2],[.55,.2],[-.2,1.35]]){
      const wire=[]
      for(let j=0;j<=9;j++){
        const t=j/9
        wire.push([a.x+(c.x-a.x)*t,a.y+(c.y-a.y)*t-dy-2.14*t*(1-t),a.z+(c.z-a.z)*t+dz])
      }
      b.craft.tube(wire,.019,4,{color:0x192237,surface:finishes.iron})
    }
  }
}

function lettering(b,label,color,vertical=false){
  const w=vertical?128:768,h=vertical?384:136
  return b.paint(w,h,c=>{
    c.fillStyle='#'+color.toString(16).padStart(6,'0')
    c.fillRect(0,0,w,h)
    c.lineWidth=3
    c.fillStyle=c.strokeStyle='#ffedc7'
    c.strokeRect(6,6,w-12,h-12)
    c.font='bold 84px "Yu Mincho","Noto Serif JP",serif'
    c.textAlign='center'
    c.textBaseline='middle'
    if(vertical)Array.from(label).forEach((ch,i)=>c.fillText(ch,w/2,(i+.5)*h/label.length,108))
    else c.fillText(label,w/2,72,w-56)
  })
}

function pot(b,x,z,r,color){
  b.lFrame(x,0,z,()=>{
    b.craft.lathe([[.69*r,0,.56],[r,1.37*r],[1.04*r,1.39*r],[1.04*r,1.57*r],[.9*r,1.58*r],[.88*r,1.37*r,.58]],
      12,{color,surface:finishes.paint})
    b.craft.withFrame({y:1.38*r},()=>b.craft.displacedDome(.88*r,.28*r,.88*r,8,2,{color:0x30261e}))
    for(let j=0;j<17;j++){
      const a=j*2.4+x,reach=.64+.071*j
      b.craft.grid(2,4,{color:[0x295337,0x538147,0x456441][j%3],surface:finishes.leaf,doubleSided:true},(u,v,p)=>{
        const w=(u-.5)*.68*Math.sin(Math.PI*v),d=.12+reach*v
        p.x=r*(d*Math.sin(a)+w*Math.cos(a))
        p.z=r*(d*Math.cos(a)-w*Math.sin(a))
        p.y=r*(1.43+v*(3.22-reach*1.53)+.86*Math.sin(Math.PI*v)-.42*Math.abs(w))
        p.ao=.45+.55*v
      })
    }
  })
  b.lSolid(x,z,r*2,r*2,2.85*r)
}

function produceStand(b,left,front){
  const fruit=[
    ['みかん',180,0xd87918,0xf2a32e],
    ['りんご',150,0xad3021,0xbc4123],
    ['青りんご',130,0x758a34,0x97a044]
  ]
  for(const [i,[name,price,dark,light]] of fruit.entries()){
    const x=left+.66+i*.94,h=[.56,.63,.52][i]
    // Slatted crates with a raised back and a recessed tray.
    b.lBox(x,h/2,front+.46,.79,h,.64,0x3a2920)
    for(const s of [-1,1]){
      for(const z of [.137,.792])b.lBox(x+s*.39,h/2+.045,front+z,.062,h+.085,.064,0x74513b)
      for(let j=0;j<4;j++)b.lBox(x+s*.415,(j+.54)*h/4,front+.46,.042,h/4-.023,.7,0x855638)
    }
    for(let j=0;j<4;j++)b.lBox(x,(j+.53)*h/4,front+.839,.86,h/4-.023,.03,j%2?0x845333:0x99633e)
    b.lBox(x,h+.058,front+.47,.84,.04,.69,0x453126,.23)
    for(const s of [-1,1])b.lBox(x+s*.417,h+.11,front+.47,.037,.154,.72,0xa17045,.23)
    b.lBox(x,h+.012,front+.83,.87,.114,.055,0xa27048)
    for(let k=0;k<20;k++){
      const px=x+(k%5-2)*.152+.011*Math.sin(13*k)
      const dz=(Math.floor(k/5)-1.5)*.154
      const y=h+.154-dz*.23+.011*Math.cos(7*k)
      b.lFrame(px,y,front+.47+dz,()=>{
        b.craft.lathe([[.02,-.072,.55],[.062,-.046],[.076,.006],[.061,.058],[.022,.071],[0,.062]],9,
          {color:(k+i)%3?dark:light,surface:finishes.paint,fine:true})
      })
      if(k%3===0)b.lLeaf(px+.018,y+.073,front+.47+dz,.043,.012,.021,0x45642a,.1,k)
    }
    const label=b.paint(256,148,c=>{
      c.fillStyle='#f6dfa2'
      c.fillRect(0,0,256,148)
      c.textAlign='center'
      c.fillStyle='#352924'
      c.font='bold 43px "Yu Gothic",sans-serif'
      c.fillText(name,128,49)
      c.fillStyle='#b0251a'
      c.font='bold 78px "Yu Gothic",sans-serif'
      c.fillText(price+'円',128,130,220)
    })
    b.lBox(x+.11,h+.22,front+.62,.026,.44,.022,ink)
    b.lPanel(x+.11,h+.383,front+.636,.304,.176,0,label)
  }
  b.lSolid(left+1.6,front+.47,2.81,.82,1.06)
}

// A shallow shop window and side returns, all inside the footprint of the vacant lot.
export function shopfront(b,roofs,kind,cx,front,w,d){
  const [name,short,wall,cloth,h]=shops[kind]
  const half=w/2,fruit=kind==='fruit',books=kind==='books',tea=kind==='tea'
  const pitch=books ? .21 : .32, roof=books?0x4a5d60:slate
  const facing=Math.cos(b.yaw)
  const box=(x,y,z,W,H,D,color,tilt=0,finish)=>b.lBox(cx+x,y,front+z,W,H,D,color,tilt*facing,0,0,finish)
  const wood=(x,y,z,W,H,D,color=cedar)=>box(x,y,z,W,H,D,color,0,finishes.wood)
  // The tea room has a separate porch, so its own shelter stops at the roof edge.
  const roofHalf=half+(tea ? .18 : 0)
  const a=b.worldPt(cx-roofHalf,front-d-(tea ? .45 : 0))
  const c=b.worldPt(cx+roofHalf,front+(tea ? .45 : 1.33))
  roofs.push({minX:Math.min(a.x,c.x),maxX:Math.max(a.x,c.x),
    minZ:Math.min(a.z,c.z),maxZ:Math.max(a.z,c.z),topY:b.baseY+h+pitch*d/2})
  b.lSolid(cx,front-d/2,w,d,h)
  box(0,h/2,-d/2-.25,w,h,d-.5,wall)
  box(0,1.4,-.44,w-.12,2.8,.16,0x241e24)
  box(0,.18,-d/2,w+.04,.36,d,0x625f59)
  for(const y of [.39,2.62,3.04,h-.16])wood(0,y,-d/2,w+.1,.135,d+.18,ink)
  for(const s of [-1,1]){
    const side=s*half
    wood(side-s*.06,h/2,-.18,.17,h,.6)
    wood(side-s*.05,h/2,-d+.1,.16,h,.17)
    for(let i=0;i<Math.floor(d/.165);i++)wood(side,.91,-d+.15+i*.165,.05,1.09,.14,i%3?cedar:0x795640)
    b.lCyl(cx+side+s*.073,h/2,front-.54,.058,h,0x625d55)
    for(const y of [.65,2.4,h-.38])box(side+s*.08,y,-.54,.15,.07,.18,ink)
    const depth=d/2+.45
    b.lFrame(cx+side,h-.01,front-d/2,()=>b.craft.grid(2,1,{color:wall,surface:finishes.paint,flip:s>0},(u,v,p)=>{
      p.z=(u-.5)*d
      p.y=v*(d/2-Math.abs(p.z))*pitch
    }))
    box(0,h+pitch*(d/4-.225),-d/2+s*depth/2,w+.34,.17,depth*Math.hypot(1,pitch),roof,s*Math.atan(pitch))
    for(let j=0;j<depth;j+=.34)
      box(0,h+pitch*(d/2-j)+.09,-d/2+s*j,w+.37,.045,.086,0x47545f,s*Math.atan(pitch))
    wood(0,h-.18,-d/2+s*depth,w+.35,.15,.14,ink)
    if(tea)continue
    // Separate service door on the back lane.
    if(s===1){
      wood(-1,1.1,-d-.055,1.18,2.2,.11,0x3c4142)
      box(-1,1.57,-d-.13,.85,.75,.056,0x698188)
      box(-.63,.9,-d-.17,.055,.22,.097,ink)
      box(1.01,1.18,-d-.21,1.27,.84,.45,0xaea998)
      b.lSolid(cx+1.01,front-d-.245,1.27,.49,1.64)
      b.lCyl(cx+.86,1.2,front-d-.46,.314,.057,slate,Math.PI/2)
      for(let j=0;j<9;j++)box(.86,.89+j*.078,-d-.5,.64,.018,.025,0x88857e)
    }
    const x=s*w*.22
    // Inset windows, a narrow laundry rail and the bathroom window on the return.
    box(x,4.23,-.47,w*.365,1.56,.13,ink)
    box(x,4.23,-.387,w*.35,1.41,.04,s===1?0x76939b:0xd9aa72,0,finishes.glass)
    for(let i=-2;i<=2;i++)wood(x+i*w*.07,4.23,-.35,.042,1.43,.06,ink)
    for(const y of [3.56,4.44,4.94])wood(x,y,-.34,w*.36,.061,.08,ink)
    box(side,4.1,-d*.56,.08,1.25,1.64,ink)
    box(side+s*.05,4.1,-d*.56,.04,1.14,1.52,0x778688,0,finishes.glass)
    for(const z of [-.45,0,.45])wood(side+s*.08,4.1,-d*.56+z,.065,1.18,.054,ink)
    for(const y of [3.54,4.28])wood(side+s*.12,y,-d*.56,.28,.068,1.76,ink)
    if(books){
      for(const u of [-1,1])wood(x+u*w*.178,4.24,-.24,.14,1.72,.22,0x213e3b)
      box(x,3.59,-.14,w*.353,.29,.52,0x66402d)
      for(let i=0;i<9;i++){
        const u=x+(i-4)*.18
        b.lLeaf(cx+u,3.83,front-.08,.18,.13+.038*Math.cos(i),.17,i%2?0x345632:0x536e3b)
        if(i%3===0)b.lLeaf(cx+u,3.94,front-.01,.083,.079,.078,0xe69886)
      }
      continue
    }
    wood(x,3.51,-.065,w*.394,.12,.64)
    for(let i=-4;i<=4;i++)wood(x+i*w*.044,3.83,.19,.033,.64,.042,ink)
    wood(x,4.16,.19,w*.39,.067,.077,ink)
  }
  box(0,h+pitch*d/2+.092,-d/2,w+.39,.19,.24,roof)
  if(books){
    box(0,5.85,-.31,w+.08,1.69,.41,wall)
    for(const y of [5.16,6.45,6.76])box(0,y,-.28,w+.23,.12,.66,0x415653)
    for(const s of [-1,1])box(s*(half-.16),5.93,-.117,.18,1.68,.28,0xe3d6bb)
    b.lPanel(cx,5.82,front-.085,3.1,.62,0,lettering(b,'書 籍 ・ 雑 誌',0x344d46))
  }
  // The front door is set behind the display and the fabric curtain.
  const door=half-1.03
  wood(door,1.21,-.19,1.48,2.42,.1,ink)
  box(door,1.42,-.116,1.32,1.8,.054,0x937763,0,finishes.glass)
  for(let j=-4;j<=4;j++)wood(door+j*.146,1.41,-.062,.041,1.86,.058)
  for(const y of [.54,1.54,2.26])wood(door,y,-.055,1.4,.06,.06)
  const span=w-2.22
  box(-.84,1.44,-.326,span,1.93,.065,books?0x544234:0xdb9155,0,books?finishes.wood:finishes.strip)
  if(!books){
    const window=b.paint(512,256,c=>{
      const glow=c.createLinearGradient(0,0,0,256)
      glow.addColorStop(0,'#523125')
      glow.addColorStop(.27,fruit?'#aa8648':'#e3b16f')
      glow.addColorStop(.79,'#b98051')
      glow.addColorStop(1,'#51372c')
      c.fillStyle=glow
      c.fillRect(0,0,512,256)
      if(fruit)return
      c.fillStyle='#512f2552'
      for(let j=0;j<8;j++)c.fillRect(0,22+j*29,512,2)
      for(let i=0;i<6;i++)c.fillRect(43+i*85,0,3,256)
      c.fillStyle='#412d20a6'
      c.fillRect(0,194,512,62)
      if(!tea)for(let j=0;j<5;j++){
        const x=16+j*34
        c.fillStyle='#bd8b53';c.fillRect(x,24,30,108)
        c.fillStyle='#472f1e';c.font='bold 15px "Yu Mincho",serif'
        Array.from(['もり','かけ','山菜','月見','天ぷら'][j]).forEach((ch,i)=>c.fillText(ch,x+7,52+i*21))
      }
    })
    b.lPanel(cx-.84,1.44,front-.28,span,1.93,0,window)
    if(!fruit){
      wood(-.84,.934,-.122,span,.07,.28)
      for(let i=0;i<(tea?7:4);i++){
        const x=tea?-.84+(i-3)*.366:1.02-i*.358
        b.lFrame(cx+x,.97,front-.13,()=>{
          if(tea){
            const h=.20+.057*(i%3)
            b.craft.lathe([[.084,0,.64],[.114,.044],[.11,h*.85],[.077,h],[0,h]],10,
              {color:[0x466452,0xa36646,0x87937e][i%3],surface:finishes.paint})
            b.craft.lathe([[.091,h],[.092,h+.029],[.033,h+.03],[.03,h+.058],[0,h+.058]],10,
              {color:cedar,surface:finishes.wood})
          }else for(let j=0;j<=i%3;j++){
            const h=.055*j
            b.craft.lathe([[.047,h],[.081,h+.035],[.112,h+.096],[.113,h+.11],[.096,h+.112],[0,h+.054]],10,
              {color:j%2?0x4a5863:0xa49778,surface:finishes.paint})
          }
        })
      }
    }
  }
  if(fruit){
    for(const [j,y] of [1.02,1.46].entries()){
      wood(-.84,y,-.1,span,.056,.35)
      for(let i=0;i<4;i++){
        const x=-.84+span*((i+.5)/4-.5)
        box(x,y+.104,-.118,.58,.15,.237,0x835333)
        box(x,y+.115,.004,.18,.08,.012,0xe8d8ae)
        for(let k=0;k<6;k++)b.lLeaf(cx+x+(k-2.5)*.089,y+.205+.018*Math.cos(i+k),front-.114,
          .06,.086,.064,[0x974126,0xc2812c,0x698437,0xc3aa56][(i+j)%4],.16,i+k)
      }
    }
  }
  for(let j=0;j<(books?4:1);j++)wood(-.84,.61+j*.407,-.08,span,.069,.52)
  const divisions=books||fruit?4:14
  for(let i=0;i<=divisions;i++)wood(-.84+span*(i/divisions-.5),1.48,.04,.065,2.2,.082,ink)
  for(const y of [1.76,2.06,2.35])wood(-.84,y,.03,span,.042,.065,ink)
  if(books)for(let i=0;i<4;i++)for(let j=0;j<span/.135-1;j++){
    const n=i*13+j,H=.16+.16*Math.abs(Math.sin(7*n))
    const color=[0xb07043,0xdabc82,0x734232,0x566975,0xfcedb9,0x817854][n%6]
    box(-.76-span/2+j*.135,.65+i*.408+H/2,-.108,.122,H,.185,color)
  }
  if(fruit){
    produceStand(b,cx-half,front)
    pot(b,cx-half-.25,front+.26,.233,0x9e5737)
    pot(b,cx-half-.27,front-.28,.177,0x734333)
  }else if(books){
    pot(b,cx-half+.15,front+.74,.24,0x486259)
  }else{
    const x=-half+.6,z=tea?2.74:.61
    wood(x,.83,z,.85,.85,.084,0x482f23)
    for(const s of [-1,1])wood(x+s*.36,.61,z,.071,1.22,.09)
    b.lPanel(cx+x,.83,front+z+.053,.731,.75,0,b.paint(256,256,c=>{
      c.fillStyle='#223135';c.fillRect(0,0,256,256)
      c.font='bold 37px "Yu Mincho",serif';c.textAlign='center'
      c.fillStyle='#ffdb87';c.fillText(tea?'本日の甘味':'おしながき',128,59)
      c.font='29px "Yu Mincho",serif'
      c.fillStyle='#ffefd6'
      const menu=tea?['みたらし団子','抹茶かき氷','ほうじ茶']:['ざるそば','山菜そば','天ぷらそば']
      menu.forEach((s,i)=>c.fillText(s,128,114+i*48))
    }))
    b.lSolid(cx+x,front+z,.85,.15,1.26)
    if(!tea){
      for(const s of [-1,1])wood(s*.86,.2,.48,.102,.4,.36,ink)
      for(let j=0;j<3;j++)wood(0,.436,.335+.14*j,2.14,.082,.125,0x885438)
      b.lSolid(cx,front+.48,2.14,.42,.48)
      pot(b,cx+1.46,front+.44,.206,0x976044)
      pot(b,cx-1.5,front+.36,.257,0x475d63)
      pot(b,cx-half-.18,front+.4,.216,0xb06239)
    }
  }
  const strips=fruit?13:1
  if(!tea)for(let j=0;j<strips;j++){
    const W=(w-.18)/strips,x=W*(j+.5-strips/2),color=j%2?cream:cloth
    box(x,2.7,.58,W+.004,.065,1.54,color,.296,finishes.fabric)
    box(x,2.37,1.305,W-.01,.23,.046,color)
  }
  if(!fruit)for(let i=-2;i<=2;i++)
    box(door+i*.306,1.98,.35,.289,.57+.05*Math.cos(i),.035,cloth,.07,finishes.fabric)
  if(!fruit)for(const [i,ch] of Array.from(short).entries()){
    b.lPanel(cx+door+(i?1:-1)*.306,1.99,front+.397,.263,.314,0,b.paint(112,128,c=>{
      c.fillStyle='#'+cloth.toString(16);c.fillRect(0,0,112,128)
      c.fillStyle='#faeacb';c.font='bold 86px "Yu Mincho",serif';c.textAlign='center';c.fillText(ch,56,97)
    }))
  }
  wood(0,3.035,.01,w-.16,.65,.23,ink)
  if(tea){
    wood(.64,2.94,2.47,3.16,.64,.15,ink)
    b.lPanel(cx+.64,2.94,front+2.556,3.06,.54,0,lettering(b,name,ink))
    return
  }
  b.lPanel(cx,3.04,front+.134,Math.min(w-.52,3.35),.54,0,lettering(b,name,books?ink:cloth))
  const blade=lettering(b,short,cloth,true)
  const sx=-half+.225
  wood(sx,3.91,.54,.089,.113,1.7,ink)
  box(sx,3.28,1.02,.184,1.36,.55,ink)
  for(const s of [-1,1])b.lPanel(cx+sx+s*.099,3.28,front+1.02,.5,1.29,s*Math.PI/2,blade)
  for(const x of [-half+.42,door+.67]){
    b.lFrame(cx+x,2.23,front+.84,()=>{
      b.craft.lathe([[.088,-.204],[.125,-.178],[.148,-.104],[.152,0],[.148,.104],[.125,.178],[.088,.204]],14,
        {color:fruit?0xffdb98:0xffbc68,surface:finishes.bulb})
      for(let j=-3;j<=3;j++){
        const r=[.155,.154,.151,.137][Math.abs(j)]
        b.craft.lathe([[r,j*.05-.005],[r,j*.05+.005]],14,{color:0x774228,surface:finishes.wood,fine:true})
      }
    })
    for(const y of [2.016,2.444])b.lCyl(cx+x,y,front+.84,.093,.047,ink)
    b.lCyl(cx+x,2.5,front+.84,.014,.11,ink)
    b.lGlow(0xffb962,cx+x,2.24,front+1.01,1.9,.45)
  }
}
