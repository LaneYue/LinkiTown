import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

export function vending({T,town,local,box,cyl,rod,shape,shade,glow,panel,texture,rect,disc,text,label,logo,store,white,ivory,dark,moon,steel,metal}){
  const X=-5.79,Y=.159,Z=.776,pi=Math.PI
  const cherry=0xb2203c,berry=0x79182f,shadow=0x10172b,ice=0x67e9ff
  function rounded(x,y,z,w,h,d,r,color){
    shape(new RoundedBoxGeometry(w,h,d,1,r),x,y,z,1,1,1,color)
  }
  function plate(x,y,w,h,r){
    const path=new T.Shape(),l=x-w/2,b=y-h/2,R=x+w/2,t=y+h/2
    path.moveTo(l+r,b)
    path.lineTo(R-r,b);path.quadraticCurveTo(R,b,R,b+r)
    path.lineTo(R,t-r);path.quadraticCurveTo(R,t,R-r,t)
    path.lineTo(l+r,t);path.quadraticCurveTo(l,t,l,t-r)
    path.lineTo(l,b+r);path.quadraticCurveTo(l,b,l+r,b)
    return path
  }
  function extrude(path,y,z,d,color,curveSegments=4){
    const geo=new T.ExtrudeGeometry(path,{depth:d,curveSegments,bevelThickness:.003,bevelSize:.003,bevelSegments:1})
    shape(geo,0,y,z,1,1,1,color,true)
  }
  const advert=texture(768,236,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,w,h)
    sky.addColorStop(0,'#123670');sky.addColorStop(1,'#168cd3')
    rect(c,sky,0,0,w,h)
    for(let i=0;i<60;i++)disc(c,'#b4fbff68',i*107%w,i*43%h,2+i%8)
    for(let i=0;i<2;i++){
      c.fillStyle=i?'#23cddc':'#ccffed'
      c.beginPath();c.moveTo(0,h)
      c.bezierCurveTo(251,59+31*i,405,342,768,75+36*i)
      c.lineTo(w,h);c.fill()
    }
    logo(c,113,105,87)
    text(c,'星 屑 ソ ー ダ',448,96,75,'#fff9d4')
    text(c,'T S U K I M I     S O D A',411,151,25,'#a1faff')
    text(c,'✦',686,63,53,'#fffeb1')
    for(let i=0;i<8;i++)disc(c,'#e3fffa',663+i*13,179-i*i*2,4+i*.85)
  })
  // Samples share the same geometry, artwork and price data as the shop.
  const placements=new Map()
  const rows=[
    [0,0,6,6,4,4,10,0,6,10],
    [7,7,4,4,10,10,1,1,9,9],
    [5,5,11,11,3,3,8,8,1,9]
  ]
  const key=new RoundedBoxGeometry(.075,.025,.016,1,.008)
  const lamp=new RoundedBoxGeometry(.056,.013,.008,1,.004)
  local(X,Y,Z,0,()=>{
    shade(0,.003,.415,2.24,1.65,.94)
    for(const sign of [-1,1]){
      box(.487*sign,.014,.394,.128,.028,.788,steel,true)
      for(const z of [.105,.676]){
        cyl(.487*sign,.055,z,.044,.054,metal)
        cyl(.487*sign,.032,z,.058,.01,dark)
      }
    }
    box(0,.11,.387,1.189,.064,.749,dark,true)
    rounded(0,1.04,.323,1.26,1.81,.646,.019,cherry)
    box(0,1.036,.649,1.225,1.77,.01,berry,true)
    // Cut the window and pickup recess out of the steel door itself.
    const door=plate(0,1.036,1.233,1.778,.017)
    door.holes.push(plate(0,1.315,1.105,.872,.013),plate(-.174,.422,.765,.23,.026))
    extrude(door,0,.655,.136,cherry)
    for(const y of [.362,1.022,1.671]){
      box(-.625,y,.641,.022,.092,.071,metal)
      cyl(-.625,y,.681,.019,.112,metal)
    }
    for(const sign of [-1,1]){
      const x=sign*.631
      panel(advert,x,1.162,.324,.493,.152,sign*pi/2)
      for(let i=0;i<8;i++)box(x,.245+i*.024,.27,.006,.01,.344,berry)
      box(sign*.56,1.315,.796,.012,.892,.012,dark)
    }
    const header=texture(1100,125,(c,w,h)=>{
      rect(c,'#bd1732',0,0,w,h)
      logo(c,69,63,54)
      text(c,'月見ドリンク',381,65,75,'#fff4db')
      text(c,'TSUKIMI',798,64,47,'#ffe9d1')
      rect(c,'#fff9e4',932,25,152,75)
      text(c,'24 H',1008,65,55,'#ad102b')
    })
    panel(header,0,1.836,.796,1.085,.124)
    for(const y of [.872,1.758])box(0,y,.796,1.111,.012,.012,dark)
    box(0,1.314,.659,1.114,.878,.009,0xd2f8ff)
    box(0,1.736,.705,1.09,.015,.083,white)
    panel(texture(384,384,c=>{
      rect(c,'#8afaff13',0,0,384,384)
      for(const [x,width] of [[73,34],[119,6],[328,16]]){
        c.fillStyle='#fffdf721'
        c.beginPath();c.moveTo(x,0);c.lineTo(x+width,0);c.lineTo(x+width-147,384);c.lineTo(x-147,384);c.fill()
      }
    }),0,1.315,.75,1.105,.872,0,.93)
    rows.forEach((ids,i)=>{
      const y=.93+i*.282,hot=i===0
      const strip=texture(1080,37,(c,w,h)=>{
        rect(c,hot?'#ffead3':'#defaff',0,0,w,h)
        ids.forEach((id,j)=>{
          const x=108*j
          rect(c,hot?'#e13335':'#18549b',x,0,28,37)
          text(c,hot?'温':'冷',x+14,20,22,'white')
          text(c,'¥'+store.drinks[id].price,x+68,20,29,hot?'#c22834':moon)
        })
      })
      box(0,y+.021,.707,1.095,.026,.086,white)
      box(0,y,.771,1.096,.083,.042,0x1b3451)
      panel(strip,0,y+.019,.793,1.08,.037)
      ids.forEach((id,j)=>{
        const x=(j-4.5)*.108,drink=store.drinks[id]
        if(!placements.has(drink))placements.set(drink,[])
        placements.get(drink).push(new T.Matrix4().makeTranslation(X+x,Y+y+.034,Z+.705))
        shape(key,x,y-.02,.799,1,1,1,metal)
        shape(lamp,x,y-.02,.809,1,1,1,hot?0xff7434:ice)
      })
    })
    // A hinged smoked flap sits behind the rounded opening, above a projecting tray.
    box(-.174,.422,.664,.773,.235,.016,shadow)
    box(-.174,.44,.738,.744,.173,.018,0x253451,true)
    rod(-.545,.526,.742,.195,.526,.742,.012,metal)
    box(-.174,.314,.752,.737,.022,.16,metal)
    box(-.174,.33,.829,.737,.031,.018,dark)
    panel(label('取 出 口','#213653','#edfbff',4.6),-.174,.438,.749,.213,.047)
    panel(advert,-.174,.707,.796,.759,.233)
    box(0,.222,.798,1.07,.089,.014,berry,true)
    for(let i=0;i<4;i++)for(let j=0;j<3;j++)box((j-1)*.351,.195+.018*i,.806,.325,.01,.007,shadow)
    // The coin mechanism, IC pad, bill slot and coin return are separate fittings.
    rounded(.396,.582,.801,.336,.517,.036,.014,dark)
    panel(label('販売中    ¥ 0','#082a34','#5ff3cb',4.7),.396,.778,.821,.288,.063)
    rounded(.323,.647,.831,.151,.151,.032,.014,metal)
    panel(texture(168,168,c=>{
      rect(c,moon,0,0,168,168);disc(c,'#81ffe7',84,84,77);disc(c,moon,84,84,70)
      text(c,'IC',84,71,62,'white');text(c,'タッチ',84,114,26,'#acfff0')
    }),.323,.647,.848,.125,.125)
    rod(.482,.668,.818,.482,.668,.844,.056,steel)
    box(.482,.668,.845,.069,.009,.007,shadow)
    rod(.451,.588,.828,.514,.588,.828,.013,0xfd7736)
    box(.396,.517,.833,.281,.081,.036,metal)
    box(.396,.507,.852,.244,.02,.005,shadow)
    panel(label('1000 円','#14385c','#92ffad',5),.396,.538,.853,.133,.027)
    box(.396,.394,.831,.252,.09,.026,shadow,true)
    box(.396,.357,.843,.242,.015,.04,steel)
    box(.396,.426,.851,.239,.014,.016,metal)
    glow(0,1.348,.857,1.94,1.66,0xa8eaff,.14)
    glow(-.24,.593,.862,1.81,1.29,0xff3251,.19)
  })
  for(const [drink,transforms] of placements){
    for(const mesh of drink.model.children){
      mesh.updateMatrix()
      const batch=new T.InstancedMesh(mesh.geometry,mesh.material,transforms.length)
      transforms.forEach((m,i)=>batch.setMatrixAt(i,m.clone().multiply(mesh.matrix)))
      town.add(batch)
    }
  }

  // Both bins have a real opening, a rolled lip, a recessed liner and a removable hood.
  const hood=plate(0,0,.432,.247,.017)
  const hole=new T.Path()
  hole.absarc(0,0,.079,0,2*pi,true)
  hood.holes.push(hole)
  const rim=new T.TorusGeometry(.083,.008,6,24)
  for(const pet of [false,true])local(pet?-7.255:-6.77,Y,1.22,0,()=>{
    const color=pet?0x0b9e96:0x205fb6,bg=pet?'#087970':'#1858a4'
    shade(0,.002,0,.86,.88)
    box(0,.03,0,.375,.06,.441,dark,true)
    rounded(0,.351,0,.409,.595,.472,.018,0xc3cfe3)
    box(0,.65,0,.415,.023,.475,dark)
    rounded(0,.778,-.061,.438,.252,.37,.017,color)
    rod(0,.778,.121,0,.778,.127,.094,shadow)
    extrude(hood,.778,.126,.116,color,12)
    shape(rim,0,.778,.244,1,1,1,ivory)
    box(0,.58,.239,.133,.023,.011,metal)
    box(0,.199,.236,.408,.021,.006,color)
    const decal=texture(384,256,c=>{
      rect(c,bg,0,0,384,256)
      text(c,'リサイクル',192,35,32,'#baffef')
      rect(c,'#fffce3',162,87,60,75)
      if(pet){
        rect(c,'#fffce3',178,61,28,36)
        rect(c,bg,178,72,28,4)
      }else rect(c,'#fffce3',159,77,66,6)
      rect(c,bg,160,109,68,27)
      text(c,pet?'ペットボトル':'びん・カン',192,212,48,'white')
    })
    panel(decal,0,.409,.238,.311,.207)
  })
}
