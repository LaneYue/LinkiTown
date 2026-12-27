import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {parts,paint} from '../parts.js'

const items=[['おいしいおかき',1,128],['焼き魚弁当　半額',1,259],['煮物　半額',1,176],['麦茶 350ml',2,320]]
// Amounts are the discounted line totals, including both cans of tea.
export const total=items.reduce((sum,row)=>sum+row[2],0)
export const count=items.reduce((sum,row)=>sum+row[1],0)
function print(c,str,x,y,size,ink='#223149',align='left'){
  c.fillStyle=ink
  c.font='bold '+size+'px "Yu Gothic",sans-serif'
  c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y)
}
function display(c,w,h){
  c.fillStyle='#c7d5e6';c.fillRect(0,0,w,h)
  c.fillStyle='#305486';c.fillRect(0,0,w,60)
  print(c,'スーパーS    ｜    レジ  02     商品登録',22,31,30,'white')
  print(c,'22:48',986,31,30,'white','right')
  c.fillStyle='#243344';c.fillRect(8,68,742,92)
  print(c,items.at(-1)[0],23,114,38,'#bcecc6')
  print(c,'¥ '+items.at(-1)[2],717,114,48,'#e8ffdb','right')
  for(const [x,title] of [[23,'商品名'],[464,'数量'],[622,'金額']])print(c,title,x,190,23)
  items.forEach(([item,n,price],i)=>{
    const y=216+i*56
    c.fillStyle=i===3?'#ace0c8':i%2?'#e1e9f6':'#ffffff'
    c.fillRect(8,y,742,53)
    print(c,item,23,y+26,26);print(c,n,485,y+26,26)
    print(c,price,718,y+26,28,'#263b54','right')
  })
  c.fillStyle='#284778';c.fillRect(8,453,742,105)
  print(c,'合計    '+count+'点',26,504,33,'white')
  print(c,'¥ '+total,722,504,67,'#ffffce','right')
  const op=['野菜','果物','鮮魚','精肉','惣菜','弁当','お菓子','飲料','雑貨','酒類','割引','取消']
  op.forEach((key,i)=>{
    const x=760+i%2*131,y=68+Math.floor(i/2)*82
    c.fillStyle=['#b5dcb9','#ffdeb4','#f5d2bf','#c8e9e5','#e0d4fc','#ebabb4'][i>>1]
    c.fillRect(x,y,124,76);print(c,key,x+62,y+39,26,'#26384b','center')
  })
  print(c,'会員カードを確認してください',24,600,25)
}
function slip(c,w,h){
  c.fillStyle='#fffcf3';c.fillRect(0,0,w,h)
  print(c,'スーパーS',w/2,48,55,'#282625','center')
  print(c,'レジ 02                   22:48',22,109,26)
  items.forEach(([name,n,price],i)=>{
    print(c,name,22,173+i*40,25)
    print(c,price,w-24,173+i*40,27,'#343332','right')
  })
  c.fillRect(22,323,w-44,3)
  print(c,'合計',22,360,33);print(c,'¥ '+total,w-22,360,41,'#20201f','right')
  for(let x=36,i=1;x<w-36;i++){
    const width=2+(i*17%7)
    c.fillRect(x,409,width,53);x+=width+3
  }
}

function keypad(parent){
  const deck=new T.Group()
  deck.position.set(0,.129,.134);deck.rotation.x=.19;parent.add(deck)
  const {box,mesh,mat}=parts(deck)
  mesh(new RoundedBoxGeometry(.553,.062,.235,1,.01),0,0,0,0xe6dfce)
  box(0,.032,0,.521,.004,.203,0x626363)
  const keys=[
    '開設 締切 点検 休止 登録 売上 伝票 検索 訂正 値引 割引 取消 返品 中止',
    '青果 果物 鮮魚 精肉 惣菜 弁当 ７ ８ ９ × 10% 20% 30% 半額',
    'パン 日配 菓子 食品 乾物 麺類 ４ ５ ６ 数量 税込 会員 Ｐ券 袋',
    '飲料 酒類 米 雑貨 花 玩具 １ ２ ３ Ｃ 戻る 保留 両替 万券',
    '野菜 豆腐 肉 魚 卵 牛乳 ０ 00 000 ％ 済 券 小計 合計',
    '特売 通常 予約 配送 商品券 確認 入金 出金 残高 非課税 ＩＣ カード 現金 預り'
  ].map(row=>row.split(' '))
  const labels=mat(0xffffff,{map:paint(14*96,6*80,c=>{
    keys.forEach((row,j)=>row.forEach((key,i)=>{
      const num=i>=6&&i<=8&&j>=1&&j<=4
      c.fillStyle=num?'#606670':i===0||j===0&&i>8?'#ef975a':i===13&&j>3?'#75bd98':i>9?'#f3d983':'#e0e0d9'
      c.fillRect(i*96,j*80,96,80)
      print(c,key,i*96+48,j*80+40,num?40:key.length>2?23:30,num?'white':'#393e47','center')
    }))
  })})
  const keycap=new T.BoxGeometry(.033,.016,.029)
  const p=keycap.attributes.position
  for(let i=0;i<p.count;i++)if(p.getY(i)>0)p.setXYZ(i,p.getX(i)*.91,p.getY(i),p.getZ(i)*.9)
  keys.forEach((row,j)=>row.forEach((key,i)=>{
    const x=(i-6.5)*.0355+(i<6?-.006:i>9?.006:0),z=(j-2.5)*.0324
    mesh(keycap,x,.042,z,0xb6b4ad)
    const face=new T.PlaneGeometry(.0301,.0261),uv=face.attributes.uv
    for(let k=0;k<uv.count;k++)uv.setXY(k,(i+.02+uv.getX(k)*.96)/14,(5-j+.02+uv.getY(k)*.96)/6)
    mesh(face,x,.0501,z,labels,[-Math.PI/2,0,0])
  }))
}

export function addRegister(group){
  // In the operator's view local X runs across the keys and +Z faces the cashier.
  const pos=new T.Group()
  pos.rotation.y=-Math.PI/2;pos.position.set(-.054,.9,.344);group.add(pos)
  const {box,mesh,mat,rod}=parts(pos)
  const warm=0xeee9db,grey=0xa39d94,ink=0x35383e
  const shell=(x,y,z,w,h,d,r,color=warm)=>mesh(new RoundedBoxGeometry(w,h,d,1,r),x,y,z,color)
  box(0,.007,0,.519,.014,.457,ink)
  shell(0,.06,0,.56,.102,.49,.01)
  box(0,.06,.245,.54,.079,.004,grey)
  shell(0,.06,.248,.535,.074,.009,.003,0xe6dfd0)
  box(0,.077,.253,.283,.02,.004,ink)
  box(0,.087,.256,.288,.007,.009,grey)
  rod([.208,.053,.252],[.208,.053,.258],.011,ink,16)
  box(.208,.053,.259,.012,.002,.002,grey)
  shell(0,.14,-.114,.55,.072,.25,.007)
  keypad(pos)

  // Thermal printer and a curved strip curling out towards the operator.
  shell(-.192,.23,-.111,.16,.143,.20,.016)
  box(-.192,.273,-.009,.124,.04,.006,grey)
  box(-.192,.273,-.005,.107,.018,.005,ink)
  box(-.192,.257,.007,.12,.006,.035,grey)
  box(-.134,.225,-.009,.009,.005,.004,0x62ad84)
  const paper=new T.PlaneGeometry(.083,.113,1,12)
  const strip=paper.attributes.position
  for(let i=0;i<strip.count;i++){
    const t=Math.floor(i/2)/12
    strip.setXYZ(i,strip.getX(i),.273-.074*t*t,-.005+.085*t-.025*t*t)
  }
  paper.computeVertexNormals()
  mesh(paper,-.192,0,0,mat(0xffffff,{map:paint(400,500,slip),side:T.DoubleSide}))

  shell(.077,.192,-.129,.194,.039,.136,.012,grey)
  box(.077,.297,-.148,.093,.208,.069,grey)
  const head=new T.Group()
  head.position.set(.077,.436,-.095);head.rotation.x=-.285;pos.add(head)
  const screen=parts(head)
  screen.mesh(new RoundedBoxGeometry(.38,.27,.061,2,.014),0,0,0,warm)
  screen.box(0,.004,.031,.348,.222,.004,ink)
  const map=paint(1024,640,display)
  screen.mesh(new T.PlaneGeometry(.338,.211),0,.004,.034,mat(0xffffff,{map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.17,roughness:.31}))
  screen.box(.15,-.119,.032,.015,.004,.002,0x4ba97b)
}
