import * as T from 'three'
import {paint,seeded} from './parts.js'

function text(c, str, x, y, size, color, width) {
  c.fillStyle = color
  c.font = `bold ${size}px "Yu Gothic","Meiryo",sans-serif`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(str, x, y, width)
}

function atlas(cols, rows, w, h, draw) {
  return paint(cols*w, rows*h, c => {
    for (let i=0; i<cols*rows; i++) {
      c.save()
      c.translate((i%cols)*w, Math.floor(i/cols)*h)
      c.beginPath()
      c.rect(0,0,w,h)
      c.clip()
      draw(c,i,w,h)
      c.restore()
    }
  })
}

const groceries = [
  '緑茶','ほうじ茶','麦茶','天然水','珈琲','ミルク','炭酸水','紅茶',
  'みかん','りんご','果汁ぶどう','白桃','野菜生活','レモン','完熟トマト','洋なし',
  'あられ','おせんべい','ポテト','チョコ','クッキー','黒糖','えび塩','ナッツ',
  'カレー','和風だし','味噌汁','お米','小麦粉','だし醤油','らーめん','うどん'
]
const colors = [
  '#478451','#96673c','#daa53b','#7cc9db','#694633','#5277ab','#33a9a1','#ad453e',
  '#ea861e','#db3d23','#724779','#e48988','#4b8b30','#efbd22','#d84529','#7fab48',
  '#ad4f37','#22645e','#e9ae20','#562a29','#427ab1','#62422c','#d75b36','#e6c380',
  '#aa4032','#30586c','#e39a46','#5ba295','#5c68ab','#963625','#d56326','#b89b54'
]

function packages() {
  return atlas(8,4,192,256,(c,i,w,h) => {
    const color = colors[i], pale = i%4 === 1 || i%4 === 3
    const shade = c.createLinearGradient(0,0,w,0)
    shade.addColorStop(0,'#0b08134f')
    shade.addColorStop(.28,'#ffffff22')
    shade.addColorStop(.73,'#ffffff00')
    shade.addColorStop(1,'#110a1340')
    c.fillStyle = pale ? '#fff7e3' : color
    c.fillRect(0,0,w,h)
    c.fillStyle = pale ? color : '#fff3d9'
    c.fillRect(0,0,w,i<8?23:9)
    c.fillRect(0,220,w,22)
    c.beginPath()
    c.ellipse(96,159,77,49,-.16,0,Math.PI*2)
    c.fill()
    if (i<8) {
      c.fillStyle = i===4 ? '#75311f' : '#63944d'
      for (let j=-1;j<=1;j++) {
        c.beginPath()
        c.ellipse(96+j*27,155,14,31,j*.77,0,Math.PI*2)
        c.fill()
      }
    } else if (i<16) {
      c.fillStyle = '#fff6cc'
      c.beginPath()
      c.arc(96,157,44,0,Math.PI*2)
      c.fill()
      c.fillStyle = color
      for(let j=0;j<8;j++){
        c.beginPath()
        c.moveTo(96,157)
        c.arc(96,157,39,j*Math.PI/4,j*Math.PI/4+.71)
        c.fill()
      }
    } else if(i<24){
      for (let j=0; j<5; j++) {
        const x = 50+(j*31)%104, y = 151+Math.sin(j*4)*14
        c.fillStyle = j%2 ? '#f5c664' : '#ce782c'
        c.beginPath()
        c.ellipse(x,y,21,24,j*.7,0,Math.PI*2)
        c.fill()
        c.fillStyle = '#ffffff67'
        c.fillRect(x-7,y-14,6,10)
      }
    } else {
      c.fillStyle = '#70342b'
      c.beginPath()
      c.arc(96,145,51,0,Math.PI)
      c.fill()
      c.fillRect(69,190,54,8)
      c.fillStyle = '#f3ba56'
      c.beginPath()
      c.ellipse(96,145,51,12,0,0,Math.PI*2)
      c.fill()
      for (let j=0; j<9; j++) {
        c.fillStyle = j%2 ? '#7f9b54' : '#eee8cf'
        c.fillRect(60+j*8,142+Math.sin(j*9)*5,6,6)
      }
    }
    const ink = pale ? color : '#fffdf3'
    text(c,'●  まいにちの味',96,40,15,ink,150)
    text(c,groceries[i],96,82,42,ink,168)
    text(c,i<16?'すっきり仕立て':'こだわり素材',96,231,14,pale?'#fffaf0':color,166)
    c.fillStyle = shade
    c.fillRect(0,0,w,h)
  })
}

const departments = ['お飲み物','果実飲料','お菓子','調味料','冷蔵食品','お弁当','乳製品','パン・麺']

function notices() {
  return atlas(4,6,384,128,(c,i,w,h) => {
    c.fillStyle = i<8 ? (i%3 ? '#fffcdf' : '#ffda46') : i<18 ? '#266c4e' : '#fffaf1'
    c.fillRect(0,0,w,h)
    if (i < 8) {
      text(c,'本日のお買得',87,34,23,'#bc3b29',158)
      text(c,'税込価格',86,90,21,'#2d4135',144)
      text(c,['128','98','168','198','258','78','138','298'][i],245,69,86,'#c63024',158)
      text(c,'円',348,84,38,'#302a27',39)
    } else if (i < 16) {
      c.fillStyle = '#99bf76'
      c.fillRect(0,113,w,7)
      text(c,departments[i-8],192,63,47,'#fffde8',327)
    } else if (i < 18) {
      text(c,String(i-15),97,66,110,'#fff',82)
      text(c,'お会計',231,67,40,'#fff',180)
    } else if (i < 21) {
      text(c,['ペットボトル','紙パック','食品トレー'][i-18],192,46,44,'#267352',349)
      text(c,'リサイクル回収',192,96,23,'#306347',335)
    } else if (i===21) {
      c.fillStyle = '#163945'
      c.fillRect(0,0,w,h)
      text(c,'いらっしゃいませ',192,34,24,'#a3daca',350)
      text(c,'合計　¥ 1,286',192,87,44,'#f0fbce',335)
    } else if (i===22) {
      text(c,'毎日のお買得',192,63,50,'#c73921',352)
    } else {
      text(c,'できたてのおいしさ',192,63,45,'#bd5e22',350)
    }
  })
}

function tiledSurface(ceiling) {
  const map = paint(512,512,c => {
    c.fillStyle = ceiling ? '#cdc9bc' : '#bfb7a3'
    c.fillRect(0,0,512,512)
    const tileH = ceiling ? 256 : 128
    for (let y=0; y<512; y+=tileH) for (let x=0; x<512; x+=128) {
      c.fillStyle = ceiling ? '#f2efe7' : (x/128+y/128)%2 ? '#e6c2a8' : '#eac7ac'
      c.fillRect(x+1,y+1,126,tileH-2)
    }
    c.fillStyle = '#74664b1c'
    for (let i=1; i<=4850; i++) c.fillRect((i*101)%511,(i*i*11)%509,1.45,1.6)
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(10,5)
  return map
}

export const centers = Object.freeze([-8.42,-5.63,-2.82,-.02,2.80,8.55])
const laneZ = -2.87
// Lane numbers decrease from left to right. Lane 2 is a separate, detailed mesh.
export const checkoutPoint = (x,y,z) => [centers[2]+x,y,laneZ+z]

export function addInterior(group,{compact=false}={}) {
  const block = new T.BoxGeometry()
  const face = new T.PlaneGeometry()
  const drum = new T.CylinderGeometry(.5,.5,1,10)
  const solid = new Map()
  const material = (color,options={}) => new T.MeshStandardMaterial({color,...options})
  const metal = material(0xb3bcb8,{roughness:.36,metalness:.4})
  const light = material(0xfff9e8,{emissive:0xfff4d8,emissiveIntensity:1.85})
  const warm = 0xeee9dd, dark = 0x303a3b, green = 0x377b6c, herb = 0x588572
  const goods = material(0xffffff,{map:packages(),roughness:.51})
  const signs = material(0xffffff,{map:notices()})

  function mesh(parent, geo, color, x,y,z,w,h,d) {
    if (typeof color==='number') {
      if (!solid.has(color)) solid.set(color,material(color))
      color = solid.get(color)
    }
    const object = new T.Mesh(geo,color)
    object.position.set(x,y,z)
    object.scale.set(w,h,d)
    parent.add(object)
    return object
  }
  const box = (p,x,y,z,w,h,d,color) => mesh(p,block,color,x,y,z,w,h,d)
  const cyl = (p,x,y,z,w,h,color) => mesh(p,drum,color,x,y,z,w,h,w)
  function section(x,z,yaw=0) {
    const root = new T.Group()
    root.position.set(x,0,z)
    root.rotation.y = yaw
    group.add(root)
    return root
  }

  function crop(source,cols,rows,i) {
    const g = source.clone(), uv = g.attributes.uv
    const x = i%cols, y = rows-1-Math.floor(i/cols)
    for (let j=0; j<uv.count; j++) {
      uv.setXY(j,(x+.016+uv.getX(j)*.968)/cols,(y+.016+uv.getY(j)*.968)/rows)
    }
    return g
  }
  const bottle = new T.LatheGeometry([
    [.5,-.5],[.5,.29],[.26,.38],[.26,.5],[0,.5]
  ].map(([x,y])=>new T.Vector2(x,y)),compact?5:8,-Math.PI)
  const bottleUV = bottle.attributes.uv
  for(let i=0;i<bottleUV.count;i++) bottleUV.setY(i,[0,.81,.91,.96,1][i%5])
  const cartons = groceries.map((_,i) => crop(block,8,4,i))
  const packs = cartons.map((carton,i) => i<8 ? crop(bottle,8,4,i) : carton)
  const labels = Array.from({length:24},(_,i) => crop(face,4,6,i))
  const tag = (p,i,x,y,z,w,h) => mesh(p,labels[i],signs,x,y,z,w,h,1)

  const floor = material(0xffffff,{name:'Tile',map:tiledSurface(false),roughness:.34})
  const ceiling = material(0xffffff,{map:tiledSurface(true)})
  // The room-wide planes need interior vertices for the baked fluorescent light.
  const room = compact ? new T.PlaneGeometry(22.7,11.5) : new T.PlaneGeometry(22.7,11.5,72,36)
  mesh(group,room,floor,0,0,-5.90,1,1,1).rotation.x = -Math.PI/2
  mesh(group,room,ceiling,0,3.60,-5.90,1,1,1).rotation.x = Math.PI/2
  mesh(group,new T.PlaneGeometry(22.7,3.6,72,12),0xf1e8d4,0,1.8,-11.645,1,1,1)
  box(group,0,2.91,-11.52,22.68,.045,.1,green)
  for (let col=-3; col<=3; col++) {
    const x = col*3.15
    for (let row=0; row<6; row++) {
      const z = -.85-row*1.93
      box(group,x,3.543,z,2.08,.103,.34,warm)
      for (const off of [-.072,.072]) box(group,x,3.472,z+off,1.96,.062,.099,light)
    }
    if (col%2===0) for (const z of [-3.74,-9.45]) {
      box(group,x,3.58,z,.68,.034,.60,0xb8b7af)
      for (let i=-3;i<=3;i++) box(group,x,3.554,z+i*.067,.57,.014,.032,0x8e908d)
    }
  }

  const random = seeded(1963)

  // Sections face local +Z, with set-back merchandise behind a narrow price rail.
  function shelf(p, x, z, category, {end=false, chilled=false}={}) {
    const width = end ? 1.39 : 1.49, rows = chilled ? 6 : 5
    const rail = end ? green : chilled ? warm : herb
    const height = .18 + rows*.314
    box(p,x,.087,z,width,.174,.69,rail)
    box(p,x,height/2,z-.31,width,height,.07,chilled ? 0xd4d5c9 : 0xb4bba7)
    for (const s of [-1,1]) {
      const u=x+s*(width/2-.022)
      if(chilled)box(p,u,height/2,z,.039,height,.65,rail)
      else{
        for(const dz of [-.292,.309])box(p,u,height/2,z+dz,.042,height,.039,0x387364)
        if(compact)continue
        for(let j=1;j<8;j++)box(p,u,height/2,z-.292+j*.075,.007,height,.007,0x3c7061)
        for(let j=1;j<9;j++)box(p,u,height*j/9,z,.009,.009,.61,0x3c7061)
      }
    }
    for (let r=0;r<rows;r++) {
      const y = .18 + r*.314
      box(p,x,y,z,width,.034,.67,warm)
      box(p,x,y-.008,z+.34,width,.060,.038,rail)
      for (let part=0; part<3; part++) {
        const cx = x + (part-1)*(width-.09)/3
        const kind = (category + (r===0 ? 1 : 0)) % 4
        const item = kind*8 + Math.floor(random()*8)
        const tall = (item<8 ? .209 : .186) + random()*.067
        const step = (width-.108)/9
        if(!compact||end)mesh(p,cartons[item],goods,cx,y+.018+tall*.46,z-.102,step*2.90,tall*.92,.308)
        const count = random()<.094 ? 2 : 3
        for (let k=0;k<count;k++) {
          const px = cx + (k-1)*step
          const pz = z+.203 - random()*.038
          const w = item<8 ? .108 : step*.935
          mesh(p,packs[item],goods,px,y+.018+tall/2,pz,w,tall,item<8?w:.161)
        }
        tag(p,item%8,cx,y-.006,z+.362,.146,.053)
      }
    }
    box(p,x,height,z,width,.048,.68,rail)
    if (end || chilled) {
      box(p,x,height+.112,z+.25,width,.22,.165,rail)
      tag(p,category+8,x,height+.112,z+.336,.92,.216)
      if (chilled) box(p,x,height-.04,z+.254,width-.08,.026,.084,light)
    }
  }

  for(const s of [-1,1]) box(group,s*11.335,1.80,-5.90,.027,3.60,11.51,0xeee5d1)
  const rear = section(0,-11.18)
  for (let i=0; i<14; i++) {
    const x=(i-6.5)*1.49
    shelf(rear,x,0,4+Math.floor(i/4),{chilled:true})
    if (i%4===1) tag(rear,i%8===1?22:23,x,2.64,-.343,2.23,.44)
  }
  for (const s of [-1,1]) {
    const side = section(s*10.97,-6.12,-s*Math.PI/2)
    for (let j=-3;j<=3;j++) shelf(side,j*1.49,0,s===1?0:2,{chilled:true})
  }
  centers.forEach((x,i) => {
    const bays = i<4 ? 2 : 4
    const z = -9.5 + bays*1.49/2
    for (const s of [-1,1]) {
      const aisle = section(x+s*.35,z,s*Math.PI/2)
      for (let k=0;k<bays;k++) shelf(aisle,(k-(bays-1)/2)*1.49,0,(i+(s===1?1:0))%4)
    }
    const front = section(x,z+bays*1.49/2+.35)
    shelf(front,0,0,[2,3,1,0,2,1][i],{end:true})
    if (i%2===0) {
      const id=i/2
      const header=material(0xffffff,{map:paint(668,148,(c,w,h)=>{
        c.fillStyle='#4689b9';c.fillRect(0,0,w,h);c.fillStyle='#4a5053';c.fillRect(264,0,140,h)
        text(c,String(id+1),334,76,116,'#fff',127)
        text(c,['お菓子','乾物','飲料'][id],132,73,46,'white',231)
        text(c,['せんべい','製菓材料','お茶'][id],534,73,46,'white',226)
      })})
      box(front,1.395,2.59,-1.64,1.325,.32,.054,0x467ba2)
      mesh(front,face,header,1.395,2.59,-1.61,1.324,.319,1)
      for(const s of [-1,1])cyl(front,1.395+s*.494,3.166,-1.64,.012,.837,metal)
    }
  })

  const laneIDs=material(0xffffff,{map:atlas(4,1,256,256,(c,i)=>{
    c.fillStyle='#d64035';c.fillRect(0,0,256,256)
    text(c,String(i+1),128,126,184,'#ffffff',215)
  }),emissive:0x2e0d08})
  const notice=material(0xffffff,{map:paint(364,158,(c,w,h)=>{
    c.fillStyle='#fffdf2';c.fillRect(0,0,w,h)
    c.fillStyle='#354a70';c.fillRect(0,0,w,40)
    text(c,'お客様へ',182,20,25,'#fff',300)
    text(c,'お買い物かごは',182,77,31,'#383637',310)
    text(c,'こちらにお戻しください',182,122,28,'#383637',330)
  })})
  const ad=material(0xffffff,{map:paint(360,196,(c,w,h)=>{
    c.fillStyle='#fcecbd';c.fillRect(0,0,w,h)
    c.fillStyle='#50976d';c.fillRect(0,0,w,58)
    text(c,'スーパーS',180,30,36,'#fff',316)
    text(c,'マイバッグで',180,96,31,'#3c5a36',300)
    text(c,'エコなお買い物',180,146,36,'#3c5a36',310)
  })})
  for(const i of [0,1,3]){
    const lane=section(centers[i],laneZ),brick=0x97564d,slate=0x3e3738
    box(lane,0,.44,0,.765,.855,2.54,slate)
    box(lane,0,.111,0,.79,.20,2.56,0x4a4843)
    box(lane,0,.839,0,.815,.14,2.60,slate)
    box(lane,0,.936,0,.89,.07,2.68,0xf6eee1)
    box(lane,0,.892,0,.89,.025,2.68,0x332f2b)
    box(lane,-.049,.976,-.783,.715,.012,1.04,0xc5b9ac)
    box(lane,.335,1.18,.048,.16,.423,1.31,brick)
    box(lane,.341,1.392,.048,.16,.02,1.31,0x693f33)
    box(lane,.004,1.142,.704,.812,.345,.123,brick)
    mesh(lane,face,notice,.206,1.23,.77,.248,.108,1)
    box(lane,-.129,1.125,.051,.357,.309,.366,warm)
    box(lane,-.129,1.267,.206,.456,.33,.104,0xe8e1d7)
    tag(lane,21,-.129,1.267,.259,.41,.278)
    box(lane,-.129,1.282,.141,.41,.224,.025,0x8598ac)
    for(let j=0;j<4;j++) for(let k=0;k<7;k++)box(lane,-.299+k*.056,1.229+j*.041,.127,.049,.036,.007,[0xb8d8df,0xf3ecc7,0x92bda7,0xc1d3dc][(j+2*k)%4])
    box(lane,-.19,1.008,-.345,.312,.06,.33,0xe5dbce)
    for(let k=0;k<4;k++)for(let j=0;j<6;j++)box(lane,-.293+j*.041,1.048,-.436+k*.054,.036,.02,.047,j===5?0xe79255:0xb6ad9e)
    box(lane,.12,1.072,-.287,.20,.211,.192,warm)
    box(lane,.12,1.149,-.386,.151,.027,.008,slate)
    box(lane,-.285,1.063,.409,.17,.081,.22,0x353c40).rotation.x=.26
    box(lane,-.285,1.109,.394,.135,.012,.13,0x82a797).rotation.x=.26
    cyl(lane,.332,1.813,.121,.032,1.323,metal)
    box(lane,.332,2.47,.121,.461,.461,.16,0x642925)
    for(const s of [1,-1])mesh(lane,crop(face,4,1,3-i),laneIDs,.332,2.47,.121+.084*s,.458,.458,1).rotation.y=s>0?0:Math.PI
    const red=0xc23c38
    box(lane,0,.982,1.041,.526,.019,.331,red)
    for(const s of [-1,1]){
      for(let j=-11;j<=11;j++)box(lane,j*.0234,1.059,1.041+s*.163,.009,.149,.01,red)
      for(let k=-7;k<=7;k++)box(lane,s*.262,1.059,1.041+k*.023,.01,.149,.009,red)
      for(const y of [1.022,1.073,1.123,1.159,1.195]){
        box(lane,0,y,1.041+s*.17,.569,.017,.02,red)
        box(lane,s*.273,y,1.041,.021,.017,.343,red)
      }
      box(lane,0,1.112,1.041+s*.168,.163,.051,.008,red)
      box(lane,s*.253,1.099,1.041,.02,.048,.106,red)
      box(lane,0,1.207,1.041+s*.147,.515,.009,.01,0x7f2b28)
    }
    mesh(lane,face,ad,.417,1.184,-.29,.455,.264,1).rotation.y=Math.PI/2
    for(const z of [-.481,-.102])box(lane,.419,1.326,z,.012,.048,.048,0x66883e)
  }
  for (const [x,z,n] of [[7.61,-.75,14],[8.49,-.75,22]]) {
    const cart = section(x,z)
    box(cart,0,.167,0,.79,.075,.57,metal)
    for (const s of [-1,1]) {
      for (const d of [-1,1]) cyl(cart,.305*s,.075,.207*d,.127,.065,dark).rotation.z=Math.PI/2
      cyl(cart,s*.374,.635,-.15,.027,.94,metal)
    }
    const h = .045*n
    box(cart,0,h/2+.20,0,.655,h,.425,0xa02429)
    for (const s of [-1,1]) {
      box(cart,0,.293+h,s*.206,.655,.192,.021,0x952628)
      box(cart,s*.317,.293+h,0,.023,.192,.411,0x952628)
    }
    for (let j=0;j<n;j++) {
      const y=.396+j*.045
      box(cart,0,y,0,.723,.03,.496,0xd23736)
      box(cart,.342,y+.014,0,.021,.015,.45,0x822326)
    }
    for (const s of [-1,1]) {
      for (let k=-5;k<=5;k++) box(cart,k*.049,.292,s*.216,.025,.117,.012,0x661f20)
      box(cart,0,.40+.045*n,s*.242,.706,.055,.028,0xbe2b2d)
      box(cart,s*.342,.40+.045*n,0,.029,.055,.47,0xbe2b2d)
    }
    box(cart,0,.2+h,0,.619,.014,.4,0x782227)
    for (const s of [-1,1]) box(cart,0,.43+h,s*.214,.65,.022,.024,dark)
  }
  const returns = section(3.22,-.775)
  for (let i=0;i<3;i++) {
    const x=(1-i)*.465
    box(returns,x,.49,0,.453,.935,.54,0xe4e0cb)
    box(returns,x,1.02,0,.458,.23,.55,[0x456ab5,0x34835b,0x984e83][i])
    box(returns,x,.449,.272,.258,.658,.011,0x958774)
    box(returns,x+.171,.46,.278,.021,.13,.025,0x686464)
    box(returns,x,.871,.279,.32,.051,.029,0x272e33)
    box(returns,x,.871,-.279,.32,.051,.029,0x272e33)
    tag(returns,18+i,x,1.036,-.293,.419,.192).rotation.y=Math.PI
    tag(returns,18+i,x,1.036,.293,.419,.192)
  }
}
