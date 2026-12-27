import {PI,half,blue,ink,cream,chrome,copper,wood,metal,lamp,stone,slate,
  tile,mosaic,enamel,mirror,windowGlass,cloth} from './studio.js'
import {bathWater,spray,vapour} from './water.js'

const porcelain=0xe9efe9,sea=0x277fa1,storm=0x243f54
export function baths(s,visit){
  const {wet:g,outer,box:b,rod,ball,cyl,surface,unit,wall,panel,paint,halo,ring}=s
  const lights=unit(g)
  const fixtures={...s,wet:unit(g)}
  fixtures.wet.userData.moving=true
  s.tick(({player})=>{
    fixtures.wet.visible=!player||(Math.abs(player.x)<5.81&&player.z<.1&&player.z> -5.91)
  })
  b(g,0,.087,-3.865,11.456,.106,3.925,0xb7d7d4,tile)
  s.ctx.cuboid?.(0,.068,-3.873,11.331,.134,3.838)
  b(g,0,1.983,-5.853,11.529,3.966,.142,0x426577,stone)
  wall(0,-5.853,11.529,.141)
  b(g,0,2.067,-5.757,11.387,3.87,.043,0x89c8dc,enamel)
  b(g,0,.766,-5.723,11.37,1.302,.035,porcelain,tile)
  wall(0,-3.855,.127,3.86)
  b(g,0,1.273,-3.855,.143,2.327,3.86,porcelain,tile)
  b(g,0,2.464,-3.855,.196,.085,3.856,storm,enamel)
  b(g,0,1.859,-3.855,.158,.241,3.844,0xd9edeb,mosaic)
  b(g,0,3.589,-1.96,11.39,.826,.12,0x9bcad6,enamel)
  b(g,0,3.214,-1.999,11.421,.13,.12,sea,enamel)
  // Tuck the dry-room roof into the bath monitor, including the side valleys.
  for(const d of [-1,1]){
    surface(outer,1,1,(u,v)=>[d*(1.644+4.2*u),4.533-v*(u*1.064-.502),-1.938+v*.558],0x344558,slate)
    b(g,d*5.625,2.012,-3.862,.08,3.836,3.818,0x84bcd0,enamel)
    b(g,d*5.558,.791,-3.892,.082,1.379,3.82,porcelain,tile)
    b(g,d*5.513,1.461,-3.887,.037,.067,3.821,blue,enamel)
    // Diffuse transoms let in moonlight above the privacy glazing.
    b(g,d*5.553,2.598,-3.844,.077,1.778,3.52,0x82aec9,windowGlass)
    for(let j=0;j<=5;j++){
      const z=-5.596+j*.698
      b(g,d*5.493,2.602,z,.087,1.818,.043,storm,metal)
      if(j!==5)b(g,d*5.496,3.086,z+.349,.052,.632,.656,0xd8f6fe,windowGlass)
    }
    for(const y of [1.703,2.736,3.489])b(g,d*5.49,y,-3.85,.105,.079,3.59,sea,enamel)
    const f=(u,v,off=0)=>[d*(1.461+4.229*u),4.865-1.076*u+off,-5.723+3.761*v]
    surface(g,4,3,(u,v)=>f(u,v),0xc5e5eb,enamel)
    for(let j=0;j<33;j++)rod(g,f(j/32,0,-.009),f(j/32,1,-.009),.007,0x8aafba,enamel,.007,4)
    for(let j=0;j<4;j++)rod(g,f(0,j/3,-.035),f(1,j/3,-.035),.057,sea,enamel,.057,4)
    b(g,d*1.53,5.153,-3.821,.083,.758,3.76,0xfbd7a3,windowGlass)
    for(let j=0;j<=8;j++)b(g,1.489*d,5.165,-5.685+j*.455,.054,.748,.052,sea,enamel)
    b(g,d*1.502,4.825,-3.844,.183,.156,3.851,sea,enamel)
    for(const z of [-5.676,-2.029]){
      surface(g,2,1,(u,v)=>[d*5.6*u,3.72+v*(1.57-1.4*Math.max(0,u-.23)),z],0x9ec8d5,enamel)
    }
    const X=d*2.858
    panel(g,X,2.426,-5.681,5.46,2.306,paint.scenes[d===1?1:0])
    for(const y of [1.246,3.606])b(g,X,y,-5.683,5.53,.066,.073,sea,enamel)
    // A band of stepped turquoise tiles under the painted waterline.
    b(g,X,1.138,-5.692,5.496,.134,.041,0x227e8e,mosaic)
    for(let j=-15;j<=15;j++){
      const at=X+j*.174
      b(g,at,1.135,-5.664,.084,.084,.013,0xe7e6b9,enamel,[0,0,PI/4])
      b(g,at,1.135,-5.654,.039,.039,.011,storm,enamel,[0,0,PI/4])
    }
    for(const h of [1.067,1.211])b(g,X,h,-5.668,5.505,.015,.052,0x185672,enamel)
    for(const x of [.096,5.619])b(g,d*x,2.431,-5.688,.072,2.398,.078,sea,enamel)
    for(const x of [.51,5.207]){
      b(g,d*x,2.373,-5.597,.103,.595,.126,storm,metal)
      cyl(g,d*x,2.373,-5.488,.054,.526,0xffe5ad,lamp)
      for(const y of [2.083,2.664])cyl(g,d*x,y,-5.49,.069,.067,chrome)
      halo(lights,d*x,2.368,-5.387,.91,1.76,0xffbd62,.37)
    }
    for(const z of [-2.61,-4.835]){
      rod(g,[X,4.51,z],[X,3.744,z],.014,storm)
      cyl(g,X,3.7,z,.243,.144,sea,enamel,.101)
      ball(g,X,3.608,z,.198,.123,.198,0xfff3d3,lamp)
      halo(lights,X,3.584,z+.21,1.686,1.481,0xffe5b0,.45)
    }
    for(const [x,width] of [[1.162,2.154],[4.63,2.003]]){
      b(g,x*d,1.066,-1.984,width,1.821,.049,porcelain,tile)
      b(g,x*d,1.188,-2.012,width,.061,.017,0x418ba0,mosaic)
      b(g,x*d,2.441,-1.985,width,.872,.061,0xfbd297,windowGlass)
      for(let i=-1;i<=1;i++)b(g,d*x+i*.648,2.453,-2.028,.056,.903,.048,blue,enamel)
    }
    // Four adjacent bathing choices, each with its own water and eye height.
    basin(fixtures,visit,d,.909,-4.981,1.603,1.407,0)
    basin(fixtures,visit,d,2.805,-4.981,2.197,1.407,1)
    basin(fixtures,visit,d,4.704,-4.981,1.605,1.407,2)
    basin(fixtures,visit,d,4.914,-2.622,1.246,1.162,3)
    washing(fixtures,visit,d,.097,-2.547,false)
    washing(fixtures,visit,d,.097,-3.598,false)
    washing(fixtures,visit,d,5.487,-3.742,true)
    for(const x of [1.455,4.132]){
      const drain=unit(g,d*x,.149,-3.318)
      b(drain,0,0,0,.117,.016,1.663,0x304950,metal)
      for(let i=0;i<40;i++)b(drain,0,.012,i*.041-.8,.112,.009,.024,chrome,metal)
    }
  }
  b(g,0,5.479,-3.876,3.176,.128,3.955,0xe1eff0,enamel)
  for(let j=0;j<5;j++)b(g,0,5.383,-5.636+j*.88,3.162,.109,.071,sea,enamel)
  b(g,0,3.57,-5.611,.089,2.332,.088,0x796855,metal)
}

const waterTypes=[
  ['絹の湯','绢汤 · 约 37℃','乳白色的微气泡从池底升起',0xb0e5dc,.31,0x4c908a],
  ['中温湯','中温汤 · 约 42℃','靠在池边，看水纹掠过壁画',0x198d9a,.56,0x176780],
  ['あつ湯','热汤 · 约 46℃','热雾盖住了池沿',0x45afae,.63,0x9e4634],
  ['水風呂','水浴','凉水映着高窗',0x236d96,.68,0x2c5585]
]
function basin(s,v,d,at,z,w,l,i){
  const {wet:g,unit,box:b,rod,ring,cyl,ball,bind,solid,tick}=s
  const x=d*at,id='pool'+d+'-'+i
  const [jp,title,detail,color,depth,rim]=waterTypes[i]
  const Y=i===3?.595:.643,front=z+l*.5,back=z-l*.5
  const side=unit(g)
  solid(x,z,w,l,Y)
  b(side,x,.339,z,w,.46,l,rim,mosaic)
  for(const k of [-1,1]){
    b(side,x,Y-.06,z+k*(l*.5-.056),w,.105,.123,0x435462,stone,0,.021)
    b(side,x+k*(w*.5-.059),Y-.06,z,.116,.1,l-.215,0x526677,stone,0,.018)
    b(side,x,Y-.129,z+k*(l*.5-.009),w,.022,.038,0x9abfbe,enamel)
  }
  // Coping stones and coved skirting meet the vertical mosaic face.
  b(side,x,.197,front+.006,w-.017,.061,.028,storm,enamel)
  b(side,x,.237,front+.006,w-.018,.019,.026,porcelain,enamel)
  const stones=Math.ceil(w/.396)
  for(let j=1;j<stones;j++)
    b(side,x+w*(j/stones-.5),Y-.06,front-.056,.009,.106,.125,0xa9b7b2,stone)
  for(const k of [-1,1]){
    b(side,x+k*(w/2-.063),.371,front+.013,.024,.241,.026,0x9fbfbb,enamel)
    cyl(side,x+k*.266,.408,front+.023,.009,.008,chrome,metal,.009,[half,0,0],8)
  }
  const tag=unit(g,x,.404,front+.019)
  const text=jp+(i===3?'':' '+[37,42,46][i]+'°')
  const bg=['#195954','#154960','#933d27','#285773'][i]
  const txt=s.paint.label(text,bg,'#fff6de',{ratio:3.2,size:65,border:true})
  s.panel(tag,0,0,0,.597,.186,txt)
  if(i<3){
    // Mechanical wall thermometers above the taps leave the view clear
    // from water level. The larger type on the front rim faces the aisle.
    const gauge=unit(g,x+d*.36,.95,-5.654)
    cyl(gauge,0,0,0,.102,.067,chrome,metal,.102,[half,0,0])
    cyl(gauge,0,0,.04,.088,.021,cream,enamel,.088,[half,0,0])
    for(let k=-5;k<=5;k++){
      const a=.423*k
      b(gauge,Math.sin(a)*.071,Math.cos(a)*.071,.054,.006,.017,.005,k<3?ink:0xbe3d2b,metal,[0,0,-a])
    }
    const angle=[.47,.9,1.27][i]
    rod(gauge,[0,0,.061],[Math.sin(angle)*.062,Math.cos(angle)*.062,.061],.004,0xbe2821)
    ball(gauge,0,0,.069,.012,.012,.005,storm,metal)
  }
  else s.panel(g,x-.631*d,.393,z,.628,.184,txt,-d*half)
  function use(){
    const view=i===3?[d*4.81,.989,-2.745]:[x+(i===1?-.46:0)*d,.882,z+.51]
    const look=i===3?[d*2.7,1.313,-5.4]:[d*(i===1?3.74:2.84),1.234,-5.68]
    return v.immerse(d,id,title+'，'+detail,view,look)
  }
  bind(side,jp+'池沿',use,2.45)
  bathWater(s,g,x,Y-.052,z,w-.211,l-.211,color,depth,{name:title,use})
  const towel=unit(g,x-d*(w*.5-.21),Y+.04,front-.14)
  b(towel,0,0,0,.229,.08,.138,cream,cloth,0,.034)
  for(const offset of [.062,.088])b(towel,d*offset,0,0,.011,.081,.14,0x4a9a9e,cloth)
  tick(()=>{towel.visible=v.trip.seat===id})
  if(i<3){
    vapour(s,g,x,Y-.047,z+.19,w*.99,1.037+.283*i,.245+i*.058)
    vapour(s,g,x,Y-.047,z-.333,w*1.07,1.276+.23*i,.25)
    const dx=x+d*(w/2-.18)
    for(const zz of [front-.205,back+.258]){
      cyl(g,dx,Y-.047,zz,.053,.04,storm,metal,.037)
      cyl(g,dx,Y-.023,zz,.039,.039,chrome)
      cyl(g,dx,.819,zz,.026,.155,0x476476,enamel)
      rod(g,[dx,.512,zz],[dx,.917,zz],.023,chrome)
      ball(g,dx,.919,zz,.026,.026,.026,chrome,metal)
    }
    rod(g,[dx,.919,front-.205],[dx,.919,back+.258],.024,chrome)
    const spout=unit(g,x-d*.392,.864,-5.46)
    b(spout,0,.009,-.22,.293,.216,.055,copper,metal,0,.02)
    b(spout,0,.009,-.187,.247,.157,.064,storm,metal,0,.017)
    b(spout,0,.01,-.097,.189,.087,.292,chrome,metal,0,.018)
    b(spout,0,-.017,.046,.147,.039,.024,ink,metal)
    for(let j=0;j<5;j++)rod(spout,[(j-2)*.025,-.036,.05],[(j-2)*.022,-.285,.076],.014,0xa4e7ed,enamel)
    const foam=unit(spout,0,-.269,.069)
    for(let j=0;j<22;j++){
      const r=.005+.022*s.random()
      ball(foam,s.random()*.188-.094,s.random()*.018,s.random()*.112,r,.012,r,0xb3ebed,enamel)
    }
    tick(({time})=>{foam.scale.y=1+.362*Math.sin(time*18+i)})
    for(const t of [-1,1]){
      const x0=x+t*.193
      cyl(g,x0,.727,-5.68,.082,.046,storm,metal,.059,[half,0,0])
      cyl(g,x0,.727,-5.658,.047,.088,chrome,metal,.047,[half,0,0])
      ring(g,x0,.727,-5.608,.054,.01,t<0?0xae3626:0x16678c,enamel,0,12)
      for(let j=0;j<3;j++){
        const a=j*PI*2/3
        rod(g,[x0,.727,-5.604],[x0+.053*Math.cos(a),.727+.053*Math.sin(a),-5.604],.006,chrome,metal,.006,6)
      }
      cyl(g,x0,.727,-5.602,.017,.03,copper,metal,.017,[half,0,0],8)
    }
    if(i===1)hinokiPail(s,g,x-d*(w/2-.017),Y-.008,front-.185)
  }
}

// A rinsing pail sits across the two neighbouring coping stones.
function hinokiPail({turned,rod,ring,box:b},g,x,y,z){
  turned(g,x,y,z,[[0,0],[.112,0],[.137,.159],[.124,.159],[.102,.015],[0,.015]],0xe8bb75,wood,0,16)
  for(let j=0;j<16;j++){
    const a=j*PI/8,c=Math.cos(a),t=Math.sin(a)
    rod(g,[x+.112*c,y,z+.112*t],[x+.137*c,y+.157,z+.137*t],.002,0x704130,wood,.002,4)
  }
  for(const h of [.029,.119])ring(g,x,y+h,z,.113+.15*h,.006,0x97532c,metal,[half,0,0],16)
  b(g,x,y+.17,z,.192,.029,.279,porcelain,cloth,0,.013)
  b(g,x,y+.123,z+.141,.192,.106,.026,porcelain,cloth,0,.011)
  for(const h of [.085,.094])b(g,x,y+h,z+.155,.189,.005,.003,sea,cloth)
}

function washing(s,v,d,xx,z,outside){
  const {wet,unit,box:b,cyl,rod,ring,turned,ball,solid,bind,tick,ease}=s
  const face=outside?-d:d,x=xx*d,g=unit(wet,x,0,z,face*half)
  const id='wash'+face+z,width=outside?.907:.993
  solid(x+face*.146,z,.334,width,1.55)
  const fixture=unit(g)
  b(fixture,0,.86,.071,width,1.427,.142,porcelain,tile)
  b(fixture,0,.425,.206,width,.544,.144,0xb7d2d2,tile)
  b(g,0,.667,.232,width,.055,.318,0x375266,stone,0,.014)
  b(g,0,1.57,.097,width,.062,.208,storm,metal)
  b(g,0,1.119,.156,.674,.674,.048,chrome,metal,0,.024)
  b(fixture,0,1.119,.183,.636,.637,.02,0xbcd1d4,mirror)
  b(fixture,0,1.394,.195,.47,.026,.006,cream,windowGlass)
  for(const k of [-1,1]){
    const a=.149*k
    cyl(fixture,a,.528,.326,.058,.137,chrome,metal,.048,[half,0,0])
    rod(fixture,[a,.528,.386],[a,.527,.484],.021,chrome)
    cyl(fixture,a,.489,.484,.027,.085,chrome)
    cyl(fixture,a,.583,.386,.027,.092,chrome)
    cyl(fixture,a,.634,.386,.051,.032,k===1?0x2875cd:0xcf3521,enamel)
    b(fixture,a,.65,.386,.059,.009,.084,chrome,metal)
    rod(fixture,[.395*k,.827,.201],[.395*k,1.189,.201],.017,chrome)
    for(const y of [.827,1.189])rod(fixture,[.395*k,y,.071],[.395*k,y,.201],.019,chrome)
  }
  // Gooseneck shower, white flexible hose, and pump bottle.
  cyl(fixture,-.402,1.416,.17,.043,.08,chrome,metal,.043,[half,0,0])
  const hose=[[-.402,1.416,.117],[-.444,.946,.328],[-.39,.507,.449],[-.333,.447,.45],
    [-.285,.543,.393],[-.325,1.326,.219],[-.236,1.592,.226],[0,1.765,.264],[0,1.685,.419]]
  for(let i=1;i<hose.length;i++)rod(fixture,hose[i-1],hose[i],.012,i<7?0xe6e4d1:chrome,enamel)
  cyl(fixture,0,1.675,.415,.062,.082,0x9a2730,enamel,.026,[-.296,0,0])
  cyl(fixture,0,1.638,.431,.056,.018,chrome,metal,.056,[-.296,0,0])
  cyl(g,.325,.809,.306,.049,.212,0xcf8f33,enamel)
  cyl(g,.325,.842,.306,.05,.083,cream,enamel)
  cyl(g,.325,.947,.306,.012,.073,cream)
  b(g,.349,.98,.306,.089,.021,.027,cream,enamel)
  const tub=unit(g,0,.153,.583)
  turned(tub,0,0,0,[[0,0],[.123,0],[.147,.151],[.135,.151],[.116,.022],[0,.022]],0xe6ac5f,wood)
  for(const y of [.027,.113])ring(tub,0,y,0,.126+y*.16,.006,copper)
  for(let j=0;j<18;j++){
    const a=j*PI/9
    rod(tub,[Math.cos(a)*.124,.006,Math.sin(a)*.124],[Math.cos(a)*.147,.15,Math.sin(a)*.147],.0017,0x8c6032,wood)
  }
  const water=unit(tub)
  cyl(water,0,.031,0,.126,.01,0x78c2cb,enamel)
  const seat=unit(g,0,.15,1.023)
  const col=outside?0xc74030:0xeae1c8
  b(seat,0,.245,0,.329,.069,.271,col,enamel,0,.032)
  for(const k of [-1,1])b(seat,.132*k,.113,0,.031,.231,.246,col,enamel,[0,0,k*.131],.014)
  solid(x+face*1.023,z,.284,.342,.402)
  const active=()=>v.trip.seat===id
  const wash=()=>v.wash(d,id,[x+face*1.07,1.081,z],[x+face*.232,.492,z])
  bind(tub,'木桶 · 掛け湯',wash,2.47)
  bind(fixture,'カラン · 坐洗淋浴',wash,2.76)
  bind(seat,'洗い椅子',wash,2.39)
  let elapsed=0
  tick(({dt})=>{
    elapsed=active()?elapsed+dt:0
    const lift=Math.max(0,1-Math.abs(elapsed-1.304)*2)
    tub.position.y=ease(tub.position.y,.153+.386*lift,dt,14)
    tub.rotation.x=ease(tub.rotation.x,1.1*lift,dt,13)
    water.position.y=.026+.088*Math.max(0,Math.min(1,elapsed*1.32,3.7-elapsed*2))
  })
  spray(s,g,()=>active()&&elapsed<6)
}
