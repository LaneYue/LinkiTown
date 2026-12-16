import * as T from 'three'

// Original house labels. Keep the white strip below the print for the
// aluminium, glass and tab so each cold drink is a single instancable mesh.
const {sin,cos,PI}=Math
const TAU=2*PI
function wrap(id){
  if(typeof OffscreenCanvas!=='function')return null
  const sheet=new OffscreenCanvas(768,512),c=sheet.getContext('2d')
  if(!c)return null
  const soup=id==='mung-bean',lime=id==='sprite',spirit=id==='shochu'
  const ink=soup?'#1b6040':lime?'#00533f':'#98172a'
  const foil=spirit?'#fff5d9':soup?'#fdefce':lime?'#069c63':'#db1821'
  const b=spirit?350:soup?240:380
  function dot(x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
  }
  function words(str,x,y,size,color,style='sans-serif'){
    c.fillStyle=color
    c.font='900 '+size+'px '+style
    c.fillText(str,x,y)
  }
  c.fillStyle='white';c.fillRect(0,0,768,512)
  c.fillStyle=foil;c.fillRect(0,0,768,b+4)
  c.textAlign='center';c.textBaseline='middle'
  if(spirit){
    // Unbleached paper over a thick-walled cobalt flask. Wheat heads,
    // evening waves and a vermilion chop are painted on its own UV island.
    const blue='#183951',gold='#b08542'
    c.strokeStyle=gold;c.lineWidth=4;c.strokeRect(13,10,742,330)
    c.fillStyle='#f5e3be'
    for(let j=0;j<680;j++)c.fillRect((j*31.83)%760,(j*17.15)%332,4+3*sin(j),1.5)
    c.strokeStyle='#e6cb99';c.lineWidth=3
    for(let j=0;j<5;j++)for(let k=0;k<24;k++){
      c.beginPath();c.arc(33*k+(j%2)*16.5,252+j*21,17,PI,TAU);c.stroke()
    }
    for(const s of [-1,1]){
      c.save();c.translate(384+s*113,247);c.rotate(.32*s)
      c.strokeStyle=gold;c.lineWidth=4;c.beginPath();c.moveTo(0,8);c.lineTo(0,-142);c.stroke()
      for(let j=0;j<12;j++){
        const sign=j%2===1?-1:1
        c.fillStyle=gold
        c.beginPath();c.ellipse(sign*9,-138+j*9,5.8,14,.57*sign,0,TAU);c.fill()
      }
      c.restore()
    }
    words('本 格 麦 焼 酎',384,48,28,blue)
    words('月',384,118,94,blue,'serif');words('浜',384,211,94,blue,'serif')
    c.fillStyle='#ba341e';c.fillRect(454,200,43,61)
    words('河',475,219,20,'#fff4d0','serif');words('辺',475,241,20,'#fff4d0','serif')
    words('二十五度　•　180 mL',384,303,22,blue)
  }else if(soup){
    c.strokeStyle=ink;c.lineWidth=3
    c.strokeRect(2,10,764,b-20)
    for(let j=0;j<12;j++){
      const x=74+(j%3)*50+(j<6?0:495),y=64+Math.floor((j%6)/3)*92
      c.save();c.translate(x,y);c.rotate(j*1.81)
      c.fillStyle=j%2?'#57863d':'#b0bd50'
      c.beginPath();c.ellipse(0,0,29,17,0,0,TAU);c.fill()
      c.fillStyle='#fbedb0';c.fillRect(-9,-5,18,7)
      c.restore()
    }
    words('手 づ く り',384,48,23,'#b14c19')
    words('绿豆汤',384,119,66,ink,'serif')
    words('緑豆スープ',384,188,23,ink)
  }else{
    // Two different curved soda wraps with carbonation, not copied logos.
    c.save();c.translate(384,189);c.rotate(lime?-.27:-.17)
    c.fillStyle=ink;c.fillRect(-450,-78,900,188)
    for(let i=0;i<54;i++){
      const x=i*151%784-392,y=i*97%360-180
      if(Math.abs(x)>121||Math.abs(y)>105)dot(x,y,3+i%9,'#fffbe262')
    }
    if(lime){
      for(const [x,y,r] of [[-204,-70,77],[195,125,75],[34,-146,39],[-107,172,55]]){
        dot(x,y,r,'#f1ec42');dot(x,y,r*.88,'#fffcd8');dot(x,y,r*.79,'#fee210')
        c.strokeStyle='#fff7a1';c.lineWidth=4
        for(let i=0;i<9;i++){
          c.beginPath();c.moveTo(x,y);c.lineTo(x+cos(i*TAU/9)*r*.8,y+sin(i*TAU/9)*r*.8);c.stroke()
        }
      }
    }else{
      c.strokeStyle='#ffc059';c.lineWidth=5
      for(const y of [-72,103]){
        c.beginPath();c.moveTo(-440,y);c.lineTo(440,y);c.stroke()
      }
      for(let k=0;k<5;k++){
        c.fillStyle='#ffecaa'
        c.save();c.translate((k-2)*28,-123);c.rotate(PI/4);c.fillRect(-6,-6,12,12);c.restore()
      }
    }
    words(lime?'雪碧':'可乐',0,-4,95,'#fffeeb')
    words(lime?'LEMON  •  LIME':'C R A F T   C O L A',0,66,18,lime?'#fbfa74':'#ffdd83')
    c.restore()
    words(lime?'レモンソーダ':'クラフトコーラ',384,334,19,'#fffcd8')
    words('330 mL',148,340,19,'#fffcd8')
  }
  // A short production mark on the back and condensation in the printing.
  c.fillStyle='#fff8df';c.fillRect(20,b*.29,70,b*.42)
  c.fillStyle=ink
  for(let j=0;j<18;j++)c.fillRect(24+j*3.5,b*.31,1+j%3,b*.37)
  for(let i=0;i<96;i++){
    const x=(i*402.21)%768,y=(i*(173.4+i))%(b-6)+3,r=1+(i*5%17)*.14
    dot(x,y,r,'#020b1226');dot(x-.27*r,y-.3*r,.67*r,'#ffffff7b')
  }
  const tex=new T.CanvasTexture(sheet)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return tex
}

function vessel(id,taken,texture){
  const soup=id==='mung-bean',spirit=id==='shochu'
  const xyz=[],colors=[],uv=[],index=[],color=new T.Color()
  const steel=0xdbe4e8,shade=0x7e898d,gold=0xe2ab32,glass=0xd9e3ce
  const fallback=spirit?0xffefd1:soup?0xfdefce:id==='cola'?0xe21d27:0x05ab71
  // Profile loops and the eccentric shapes of the rivet, aperture and tab.
  // A negative colour is a row of the paper / screen printed wrap.
  function lathe(profile,cx=0,cz=0,ratio=1,n=32){
    const start=xyz.length/3
    for(let i=0;i<profile.length;i++){
      const [rad,h,col]=profile[i]
      color.set(col<0?texture?0xffffff:fallback:col)
      for(let j=0;j<=n;j++){
        const a=TAU*(j/n-.5)
        xyz.push((cx+rad*sin(a)*ratio)*.001,h*.001,(cz+rad*cos(a))*.001)
        const line=Math.exp(-((cos(a+.65)-1)**2)*155)+.6*Math.exp(-((cos(a-1.33)-1)**2)*350)
        const light=col<0?.55+.30*cos(a+.15)+.11*line:
          (h<9?.49:h>118?.92:.72)+.15*cos(a)+.36*line
        colors.push(color.r*light,color.g*light,color.b*light)
        uv.push(j/n,col<0?1-(-col-1)/512:.07)
        if(i&&j){
          const k=start+i*(n+1)+j
          index.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
        }
      }
    }
  }
  // A narrow unprinted window on the glass. The meniscus sits within
  // the window instead of being painted on top of the front typography.
  function windowStrip(radius,angle,y0,y1,level,full,empty){
    const h=Math.max(y0,Math.min(y1,level))
    const offset=xyz.length/3
    for(const [i,[y,col]] of [[y0,full],[h,full],[h,empty],[y1,empty]].entries()){
      for(let j=0;j<5;j++){
        const a=angle+(j-2)*.069
        xyz.push(.001*radius*sin(a),y*.001,.001*radius*cos(a))
        color.set(j===0||j===4?0xb0a178:j===3?0xd1e1d7:col)
        colors.push(.77*color.r,.75*color.g,.76*color.b)
        uv.push(.5,.07)
        if(j&&i){
          const k=offset+i*5+j
          index.push(k-6,k-5,k,k-6,k,k-1)
        }
      }
    }
  }
  if(spirit){
    const blue=0x163143,hero=0x1f5878,rim=0x5c8d9c,night=0x0f2232,reflect=0x6a9ead
    const tint=taken===3?0x457a89:0x13334b
    const level=[128,90,46,6][taken]
    const profile=[[0,3,night],[23,4,blue],[25,1.2,rim],[27,0,blue],
      [29,0,night],[30,2,rim],[31,4,tint],[31.5,8,tint],[31.5,14,blue],
      [31.5,15,reflect],[31.7,15.5,-351],[31.7,100.5,-1],
      [31.5,101,rim],[31.5,104,blue],[31,111,blue],[29,115,hero],
      [25,120,reflect],[19,125,rim],[14,128,blue],[12.2,134,hero],
      [12.2,140,blue],[12.2,142,gold],[12.2,144,blue],[12.2,147,hero],
      [13.4,148.2,rim],[13.4,150,night],[12.4,151.4,blue]]
    for(const row of profile)if(row[1]>=104&&row[1]<140&&row[1]>level)row[2]=row[1]<123?0x4a8193:0x72a5b6
    if(taken){
      profile.push([12.5,157,hero],[14,157.5,blue],[14,161,rim],[13.5,162,0x84b0c1],
        [10.2,162,0x588796],[9.6,160,blue],[9.3,154,night],[0,151,0x071020])
    }else{
      profile.push([14.6,151.7,gold],[15,153,0xe8ac48],[14.8,154,0x523b2e],[14.9,155,gold],
        [14.9,162,0xc19347],[14.5,164,0xffffb4],[13.5,165,gold],[9,165,0xc98c2c],[8.8,165,blue],
        [0,165,hero])
    }
    lathe(profile)
    for(const side of [-1,1])windowStrip(31.96,side*1.32,16,100,level,0x214561,0x8cabbc)
  }else if(soup){
    const level=[115,83,47,8][taken]
    const line=[[0,2,shade],[23,2,shade],[28,0,shade],[30,0,0xf9eebc],
      [32,2,glass],[33,5,0x89a764],[33,7,0xe0dea1],[33,10,0x667033],
      [33,25,0x91a43b],[33,34,0xb5bc56],[33.2,34,0x758339],[33.2,34.4,-241],
      [33.2,99.5,-1],[33,100,0x849638],[33,107,0xbbc860],[32,112,0xb2c069],
      [29,118,0xb6bf62],[27,120,0xe1de91],[26,121,0x7b873b],[25,122,glass],
      [25,129,0x719570],[27,129,0x816225]]
    for(const row of line)if(row[1]>level&&row[2]>0)row[2]=0x9db5a3
    if(taken){
      line.push([27,130,glass],[26,132,0x7d9685],[23.2,132,glass],[22.4,130,0x91a89a],
        [22.4,120,taken===3?0x71887b:0x717235],[0,120,taken===3?0x53685f:0x858644])
    }else{
      line.push([28,130,gold],[28,131,0x91662e],[28,132,0xffcf4b],[28,141,gold],
        [27,142,0xffe092],[24,142,gold],[23,141,0xa67412],[22,141,0xffda52],[0,141,0xfac356])
    }
    lathe(line)
    windowStrip(33.48,1.15,35,99,level,0x9aaa40,0xd7dfdb)
    // Bean halves visible through the glass, denser near the bottom.
    for(let i=0;i<(taken===3?0:52);i++){
      const a=i*2.4,d=31.7
      lathe([[0,0,0x566927],[2.1,1.5,0x839538],[2.1,3.4,0x95a745],[0,5,0xc1c16c]]
        .map(([r,h,col])=>[r,h+8+(i*31%19),col]),d*sin(a),d*cos(a),1,6)
    }
  }else{
    const rows=taken===3?[37,51,59,62,71,80].map(y=>[33,y,-1-380*(109-y)/101.5]):[]
    lathe([[0,2,shade],[23,2,shade],[24,0,shade],[26,0,steel],[26.6,1,steel],
      [27,2,shade],[29,3,steel],[32,5,steel],[33,7,0xa6b0b1],[33,7.5,-381],...rows,
      [33,109,-1],[33,110,id==='cola'?0xcc1726:0x07995d],[32,112,shade],
      [28.2,118,steel],[28.2,119,shade],[29,119.5,steel],[29,121,0xfafcff],
      [28,122,steel],[27,122,steel],[26,121,shade],[25,118,shade],[24,118,steel],
      [23,119,0xbcc8c6],[21,119,steel],[20,118.5,shade],[19,118.5,steel],[0,118.5,0xb4bfc6]])
    const opening=taken?0x171614:0x9ba9ae
    lathe([[8,118.55,shade],[8.5,119.08,steel],[7.9,119.1,shade],
      [7.3,118.78,opening],[0,118.78,taken?opening:steel]],0,10,1.11,18)
    lathe([[5,119,shade],[8,119.05,shade],[8.1,120,steel],[7.4,120.3,0xfff9e8],
      [4.5,120.3,steel],[4,119.9,shade],[4,119,shade]],0,-7,.77,20)
    lathe([[0,119,shade],[5.5,119,shade],[5.5,120.4,steel],[1.86,120.4,shade],
      [1.4,120.8,steel],[0,120.8,0xc5cfd8]],0,1,1,16)
  }
  if(taken===3&&!spirit&&!soup){
    // The soft drink can is opaque: leave a slight squeeze in the empty can.
    for(let i=0;i<xyz.length;i+=3){
      const x=xyz[i],y=xyz[i+1],z=xyz[i+2]
      if(y<=.009||y>=.108)continue
      const pinch=(y-.061+.29*z-.12*x)*87
      const dent=Math.exp(-pinch*pinch)*(x>0?.16:.095)
      xyz[i]*=1-dent
      colors[i]*=1-dent*2
      colors[i+1]*=1-dent*2
      colors[i+2]*=1-dent*2
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(index);geo.computeVertexNormals();geo.computeBoundingSphere()
  geo.computeBoundingBox()
  return geo
}

export function createDrink(id){
  if(!['cola','sprite','mung-bean','shochu'].includes(id))throw new RangeError('Unknown restaurant drink: '+id)
  const root=new T.Group(),map=wrap(id)
  const mat=new T.MeshBasicMaterial({map,vertexColors:true})
  const mesh=new T.Mesh(vessel(id,0,map),mat)
  mesh.name='drink:'+id
  mesh.userData={taken:0,drinkId:id}
  root.userData={taken:0,drinkId:id}
  // Keep all the unopened/partial geometries in the source tree for native
  // disposal. clone() shares the buffers; swapping levels never creates meshes.
  for(let i=1;i<=3;i++){
    const hidden=new T.Mesh(vessel(id,i,map),mat)
    hidden.visible=false
    hidden.name='drink-level:'+i
    mesh.add(hidden)
  }
  root.add(mesh)
  return root
}

export function setDrinkLevel(group,taken){
  const mesh=group.isMesh?group:group.children[0]
  if(!Number.isInteger(taken)||taken<0||taken>3)throw RangeError('Drink sips must be 0 to 3')
  const before=mesh.userData.taken
  if(before!==taken){
    const cache=mesh.getObjectByName('drink-level:'+taken)
    cache.name='drink-level:'+before
    const old=mesh.geometry
    mesh.geometry=cache.geometry
    cache.geometry=old
    mesh.userData.taken=taken
  }
  group.userData.taken=taken
  return group
}
