import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Product name, tax-included price, package color, accent and illustration.
// The first column is part of the saved SKU. Keep it with the product when reordering.
const stock={
  drink:[
    [101,'月見珈琲',150,'38203b','d59e5c','coffee'],
    [102,'星屑ソーダ',168,'2164ba','47ecf8','star'],
    [103,'雨音ミルク',185,'2871a4','97d3fe','milk'],
    [104,'桃のしずく',162,'d84d75','ffc7a3','peach'],
    [105,'朝霧緑茶',140,'145948','acce52','tea'],
    [106,'ゆず日和',154,'fa841b','ffe979','citrus'],
    [107,'黒糖ラテ',180,'83544e','ffc077','coffee'],
    [108,'深山の水',100,'0078c2','7adffe','water'],
    [109,'雪いちご',192,'e03e54','ff919b','berry'],
    [110,'青空サイダー',155,'005986','7cdf95','star'],
    [111,'濃い抹茶',177,'364c3a','89c451','tea'],
    [112,'夕焼け果汁',168,'ed4733','ffbe27','citrus']
  ],
  bento:[
    [113,'銀鮭弁当',540,'c7432e','ffa661','salmon'],
    [114,'鶏の唐揚げ',498,'932e28','f59121','chicken'],
    [115,'にぎり寿司',685,'125c68','f5ae6a','sushi'],
    [116,'厚切りかつ',598,'623837','d78e19','pork'],
    [117,'海苔巻き',428,'192e53','cbaa5b','maki'],
    [118,'野菜御膳',458,'347152','c6de68','veggie']
  ],
  rice:[
    [119,'紅鮭',149,'d3453e','ff9053'],[120,'南高梅',119,'a62159','ff9aa5'],[121,'焼たらこ',162,'d25a37','ffb97c'],
    [122,'ツナマヨ',135,'216195','54dacf'],[123,'おかか',128,'7a4934','bc974c'],[124,'昆布',130,'145445','81b946']
  ],
  snack:[
    [125,'うすしお',158,'df4239','ffc431','chip'],[126,'のり塩',158,'147852','cad62d','chip'],
    [127,'ポテト辛口',162,'962530','ff6b26','chip'],[128,'猫せんべい',177,'d58426','ffe2a6','cat'],
    [129,'チョコ棒',189,'68273c','ffa494','choco'],[130,'苺ビスケ',162,'db3576','ffc6d1','berry'],
    [131,'星空グミ',128,'5444a0','56e7e5','star'],[132,'梅チップ',154,'bb2251','ffb664','chip']
  ],
  noodle:[
    [133,'豚骨麺',242,'8f3022','fabc43'],[134,'濃厚みそ',225,'d24819','ffc438'],[135,'海老しお',235,'1676a0','97ded5'],
    [136,'激辛担々麺',257,'431f34','f1392c'],[137,'山菜そば',216,'31513b','d8b95a']
  ],
  sweet:[
    [138,'星花糖',220,'39246d','f1b754','star'],[139,'ねこパン',148,'b85b29','ffcd82','cat'],
    [140,'苺大福',195,'d03a69','ffaabc','berry'],[141,'桜もち',166,'ab4167','ffafcb','peach'],
    [142,'月見プリン',198,'d35730','ffd75c','pudding'],[143,'抹茶ケーキ',273,'406646','9ed652','tea'],
    [144,'ミルク飴',128,'25609c','9bdeee','milk'],[145,'生チョコ',265,'5b2533','fea758','choco']
  ],
  daily:[
    [146,'やわらか紙',118,'2a79b0','87d5dd','cat'],[147,'ハンドソープ',275,'067a79','6cddc5','water'],
    [148,'洗顔フォーム',318,'6f539d','e4b4e5','star'],[149,'香り石けん',180,'de7054','ffd081','citrus'],
    [150,'口元マスク',308,'296b88','96cae6','water']
  ],
  ice:[
    [151,'雪見バニラ',210,'23639e','ffe4aa','milk'],[152,'桃シャーベット',220,'eb6c7c','ffd5b9','peach'],
    [153,'宇治抹茶',240,'315c41','bdd653','tea'],[154,'苺アイス',228,'bb3355','ff9da3','berry'],
    [155,'カカオ氷',208,'5b2436','ffc067','choco'],[156,'レモン氷',188,'e99517','fff179','citrus']
  ]
}
const {PI:pi,cos,sin}=Math
const paper='#fff5dc', navy='#272039',ink='#431e31'
function artwork(item,category,code){
  const [name,price,c1,c2,art]=item,base='#'+c1,accent='#'+c2
  const canvas=document.createElement('canvas')
  canvas.width=640;canvas.height=384
  const c=canvas.getContext('2d')
  function rect(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function oval(color,x,y,w,h=w,a=0){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,a,0,2*pi);c.fill()
  }
  function path(color,...xy){
    c.fillStyle=color;c.beginPath()
    for(let i=0;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
    c.closePath();c.fill()
  }
  function word(s,x,y,size,color,w=298,outline){
    c.font='900 '+size+'px Arial,"Yu Gothic","Microsoft Yahei",sans-serif'
    c.textAlign='center';c.textBaseline='middle'
    if(outline){c.lineWidth=6;c.strokeStyle=outline;c.lineJoin='round';c.strokeText(s,x,y,w)}
    c.fillStyle=color;c.fillText(s,x,y,w)
  }
  function star(x,y,r,color){
    const coords=[]
    for(let i=0;i<10;i++){
      const a=i*pi/5,r2=i%2?r*.51:r
      coords.push(x+r2*sin(a),y-r2*cos(a))
    }
    path(color,...coords)
  }
  rect(base,0,0,640,384)
  // Front and rear share a single print sheet, including the sleeves of the cans.
  for(let i=0;i<85;i++)oval('#fff5d327',(i*137)%640,(i*251)%384,(i%5)*1.8+2)
  for(const y of [9,370])rect(accent,0,y,640,5)
  const simple=category==='bento'||category==='rice'
  if(simple){
    rect(paper,9,10,302,364)
    rect(base,18,20,284,64)
    word('月見食堂',160,53,38,paper)
    word(name,160,152,82,navy,264)
    rect(accent,32,214,256,4)
    word(category==='bento'?'手づくり弁当':'国産米  •  おにぎり',160,257,30,base)
    word('税込  '+price+' 円',160,328,48,ink)
  }else{
    const wide=category==='noodle'||category==='drink'||category==='ice'
    const wrappedCare=code===147||code===148
    const printScale=code===147 ? .44 : (wide||wrappedCare) ? .71 : 1
    c.save();c.translate(160,0);c.scale(printScale,1)
    oval(paper,-66,45,13);oval(base,-60,41,11)
    word('T S U K I M I',18,46,19,paper)
    c.translate(0,162)
    if(art==='star'){
      for(let j=0;j<14;j++){
        const a=j*2.4,r=42+j*4
        star(cos(a)*r,sin(a)*r,6+j*.78,j%2?paper:accent)
      }
      oval(accent,0,0,63);oval(base,17,-14,56)
      star(19,-14,39,paper);star(-4,21,16,'#fda0ae')
    }else if(art==='cat'){
      path('#e48b38',-79,-27,-77,-89,-19,-55,18,-55,76,-88,79,-16)
      oval('#ffcc7b',0,9,85,69);oval(paper,0,30,72,49)
      for(const x of [-1,1]){
        oval(ink,x*32,3,6,11);oval('#f69776',x*48,24,13,6)
        for(let j=0;j<3;j++)rect(ink,x*68-16,15+j*11,32,3)
        oval(ink,x*11,20,14,12);oval(paper,x*11,16,13,12)
      }
      oval(ink,0,12,7,5)
    }else if(art==='berry'||art==='peach'){
      if(art==='berry'){
        oval(paper,0,4,80)
        oval('#eb2a3f',0,0,61,66,.4)
        for(let j=0;j<21;j++){const r=12*Math.sqrt(j);oval('#ffd976',cos(j*2.4)*r,sin(j*2.4)*r,2.6,4.5)}
      }else for(let i of [-1,1])oval(i>0?'#ffb79d':'#ffdbb6',22*i,4,56,71,.35*i)
      for(let a of [-1,-.3,.65,1.17])oval('#389e52',sin(a)*34,-54,12,32,a)
      oval('#fff8ea',-35,-13,6,15,.35)
    }else if(art==='citrus'){
      oval('#fff7b1',0,0,85);oval('#ffac16',0,0,72)
      for(let j=0;j<10;j++){
        c.rotate(pi/5);rect('#fff7b1',-2,0,4,75);oval('#fff7b1',0,26,3,6)
      }
    }else if(art==='tea'){
      oval('#ffeda7',0,0,72)
      for(let j of [-1,1]){
        c.save();c.rotate(j*.66);oval('#53a53e',j*32,-12,30,75)
        rect('#d0efa8',j*32,-62,3,124);c.restore()
      }
    }else if(art==='coffee'){
      oval(accent,0,4,83);oval(paper,61,16,34);oval(base,61,16,23)
      oval(paper,-8,20,65,48);rect(paper,-73,-16,130,32)
      oval('#e1bea3',-8,-13,65,24);oval('#60342c',-8,-12,59,17)
      oval('#fff2d4',-8,-10,34,8);oval('#ba6734',-6,-12,28,6)
      for(const x of [-30,0,30])oval(paper,x,-58,4,18,.29)
    }else if(art==='chip'){
      oval(accent,0,0,78)
      for(let j of [-1,1,0]){
        oval('#df7f19',j*48,21-j*25,56,39,.58*j)
        oval('#ffe698',j*48,15-j*25,56,39,.58*j)
        for(let i=0;i<20;i++)oval('#fbba3f',j*48+31*cos(i),15-j*25+22*sin(2*i),2+i%4,2)
      }
    }else if(art==='choco'){
      c.rotate(-.31)
      for(let i=0;i<3;i++)for(let j=0;j<3;j++){
        rect('#a16442',i*50-74,j*51-73,48,49);rect('#562132',i*50-74,j*51-36,48,12)
        rect('#743925',i*50-70,j*51-70,39,37)
      }
    }else if(art==='pudding'){
      oval(paper,0,48,94,25)
      path('#ffd85e',-51,-41,51,-41,72,49,-72,49)
      oval('#86412d',0,-40,54,19)
      oval('#ea1937',11,-65,20)
    }else if(category==='noodle'){
      oval(paper,0,0,92);oval('#bd6426',0,0,82)
      for(let i=0;i<15;i++){
        c.rotate(.38);oval('#ffda77',0,45,34,4)
      }
      oval(paper,-31,-21,32,42,-.49);oval('#ff9719',-30,-19,22)
      for(let j=0;j<3;j++)oval('#af3529',39,j*25-24,30,19,-.5)
      for(let j=0;j<10;j++)oval('#6abd53',-20+42*sin(j),40+20*cos(3*j),6)
    }else{
      oval(accent,30,-34,54)
      path(paper,-110,37,-15,-64,103,37)
      path(base,-110,37,-51,-25,-25,-4,0,-31,26,-1,41,-20,103,37)
      for(let i=0;i<3;i++)oval(paper,0,43+i*15,102-i*18,4)
    }
    c.restore()
    c.save();c.translate(160,276)
    if(category==='snack')c.rotate(-.11)
    word(name,0,0,category==='noodle'?77:59,paper,wrappedCare?174:wide?228:291,ink)
    c.restore()
    rect(accent,0,321,320,35)
    word(({drink:'飲 料   350ml',noodle:'熱湯 3 分',ice:'アイスミルク',snack:'おやつ時間',sweet:'きょうのお菓子',daily:'やさしい暮らし'})[category],160,341,21,navy,205)
  }
  rect('#fffde9',362,35,236,312)
  word(name,480,57,26,base,212)
  rect(navy,373,80,214,2)
  word('月見マート  商品案内',480,101,17,navy)
  const lines=category==='daily'?['使用上の注意','高温多湿を避けて保管してください','乳幼児の手の届かない所に保管','お問い合わせはお近くの店舗まで']:
    ['栄養成分表示  1包装当たり','熱量     '+(price+13)+' kcal     脂質     '+(code%12)+' g','たんぱく質   3.6 g    炭水化物  21 g','食塩相当量  0.8 g    （推定値）']
  for(let i=0;i<4;i++){
    word(lines[i],480,125+i*21,14,navy,210);rect('#80748b',374,135+i*21,212,1)
  }
  word('製造所  東京都月見区 2-4',480,218,15,navy)
  let x=389
  for(let i=0;x<568;i++){
    const w=1+(code*i+3*i*i)%5
    rect(navy,x,237,w,55)
    x+=w+1+i%3
  }
  word('4 972016  84'+code,480,311,19,navy)
  if(category==='bento'){
    rect(paper,326,0,306,34)
    word(name+'   '+price+' 円',479,18,28,base,287)
  }
  rect('#fff',624,368,16,16)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

const lidMaterial=new T.MeshBasicMaterial({color:0xcbeaff,transparent:true,opacity:.14,depthWrite:false})

// Width, height and depth in millimetres, with the same world metre as the cashier.
// Flat trays and soft pouches have very different proportions even at similar widths.
function packSize(category,art,name){
  switch(category){
    case 'drink':
      if(art==='milk')return [67,149,67]
      if(art==='coffee'||art==='star')return [66,123,66]
      return [65,181,65]
    case 'bento':return art==='sushi'||art==='maki'?[210,56,151]:[218,62,161]
    case 'rice':return [100,97,46]
    case 'noodle':return [105,113,105]
    case 'ice':return [91,61,91]
    case 'snack':
      if(art==='choco')return [76,146,31]
      if(art==='star')return [102,145,43]
      return [142,189,62]
    case 'sweet':
      if(name==='星花糖')return [78,105,38]
      if(art==='cat')return [118,144,57]
      if(art==='pudding')return [81,74,81]
      if(art==='choco')return [93,91,32]
      return [91,119,51]
    case 'daily':
      if(art==='citrus')return [89,64,37]
      if(art==='star')return [69,163,48]
      if(art==='cat')return [116,117,64]
      return [106,149,63]
    default:throw Error('Missing package dimensions for '+name)
  }
}
function makeProduct(item,category,code){
  const [name,price,c1,c2,art]=item,base='#'+c1,accent='#'+c2
  const pieces=[]
  const model=new T.Group()
  function part(g,x,y,z,color,print,rz=0){
    if(g.index)g=g.toNonIndexed()
    if(print==='back')g.rotateY(pi)
    g.rotateZ(rz).translate(x,y,z)
    const {uv,normal}=g.attributes
    const tint=new T.Color(color)
    const colors=[]
    for(let i=0;i<uv.count;i++){
      const k=.84+.24*normal.getY(i)+.14*normal.getZ(i)-.16*normal.getX(i)
      colors.push(tint.r*k,tint.g*k,tint.b*k)
      if(!print)uv.setXY(i,.9875,.021)
      else if(print==='back')uv.setX(i,uv.getX(i)*.44+.53)
      else if(print!=='wrap')uv.setX(i,uv.getX(i)*.497+.001)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    pieces.push(g)
  }
  function box(x,y,z,w,h,d,color,r=0,rz=0){
    part(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),x,y,z,color,null,rz)
  }
  function round(x,y,z,r,h,color,bottom=r){
    part(new T.CylinderGeometry(r,bottom,h,16),x,y,z,color)
  }
  function ball(x,y,z,rx,ry,rz,color){
    part(new T.IcosahedronGeometry(1,0).scale(rx,ry,rz),x,y,z,color)
  }
  function sticker(x,y,z,w,h,back=false){
    part(new T.PlaneGeometry(w,h),x,y,z,'white',back?'back':'face')
  }
  function sleeve(y,r,h,bottom=r){
    part(new T.CylinderGeometry(r,bottom,h,24,1,true,-pi/2),0,y,0,'white','wrap')
  }
  function seal(y,r){
    const top=new T.CircleGeometry(r,24)
    const uv=top.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,.5+(uv.getX(i)-.5)*.85,.5+(uv.getY(i)-.5)*.87)
    part(top.rotateX(-pi/2),0,y,0,'white','face')
  }
  if(category==='bento'){
    box(0,.024,0,.286,.048,.222,'#3e2434',.019)
    box(0,.045,0,.294,.013,.23,'#b93c28',.006)
    box(0,.05,0,.283,.01,.217,'#552633',.005)
    if(art==='sushi'||art==='maki'){
      for(let j=0;j<2;j++)for(let i=0;i<4;i++){
        const x=-.102+.068*i,z=-.05+.1*j
        if(art==='maki'){
          round(x,.079,z,.032,.049,'#22353d')
          round(x,.103,z,.028,.005,paper)
          round(x,.107,z,.016,.004,['#f37659','#f4bc4a','#9fac47','#fa8c42'][i])
        }else{
          box(x,.074,z,.054,.043,.087,paper,.018)
          box(x,.095,z,.059,.019,.089,['#ff8853','#ffdb54','#d94b50','#fcaf81'][i],.009)
          if(i===1)box(x,.096,z,.061,.024,.02,'#273b3f')
          else for(let k=-1;k<2;k++)box(x,.104,z+k*.02,.043,.002,.004,'#ffceac')
        }
      }
    }else{
      box(-.066,.072,0,.13,.04,.192,paper,.017)
      for(let j=0;j<40;j++)ball(-.117+(j*43%105)*.001,.092,-.085+(j*83%170)*.001,.007,.005,.01,j%7?'#fff9eb':'#3a2531')
      ball(-.069,.094,.002,.021,.016,.022,'#d93e4a')
      box(.007,.076,0,.006,.046,.21,'#893326')
      for(let j=0;j<12;j++){
        ball(.044+.032*(j%3),.074+.008*sin(j),-.069+.046*Math.floor(j/3),.03,.024,.025,
          ['#56a348','#8ac537','#d35421','#e88f2a'][j%4])
      }
      for(let i=0;i<3;i++){
        const z=-.068+i*.021
        box(.044,.091,z,.047,.032,.021,'#fdba3f',.006)
        box(.102,.088,z,.049,.026,.022,i%2?'#6cba55':'#d34627',.006)
      }
      if(art==='chicken')for(let j=0;j<5;j++){
        ball(.045+j%2*.054,.093,.014+Math.floor(j/2)*.033,.033,.025,.03,j%2?'#b7631e':'#e29a34')
      }
      if(art==='salmon'||art==='pork'){
        const salmon=art==='salmon'
        box(.076,.095,.039,.104,.026,.082,salmon?'#ff8852':'#a35020',.012)
        for(let j=0;j<5;j++)box(.04+.018*j,.11,.039,.004,.003,.07,salmon?'#ffdbaf':'#e8a62f')
      }
    }
    const lid=new T.Mesh(new RoundedBoxGeometry(.289,.078,.227,1,.013),lidMaterial)
    lid.position.y=.087; model.add(lid)
    for(let side of [-1,1]){
      box(side*.139,.12,0,.002,.002,.19,'#f3efd8')
      box(0,.121,side*.106,.252,.002,.002,'#f3efd8')
    }
    part(new T.PlaneGeometry(.091,.098).rotateX(-pi/2),-.08,.127,-.04,'white','face')
    box(0,.05,.116,.173,.028,.003,paper)
    const tag=new T.PlaneGeometry(.155,.026)
    const uv=tag.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,(327+uv.getX(i)*304)/640,1-(33-32*uv.getY(i))/384)
    part(tag,0,.05,.118,'white','wrap')
    sticker(0,.059,-.116,.09,.087,true)
  }else if(category==='rice'){
    const shape=new T.Shape()
    shape.moveTo(-.079,.01);shape.lineTo(.079,.01)
    shape.quadraticCurveTo(.09,.01,.08,.029)
    shape.lineTo(.012,.158);shape.quadraticCurveTo(0,.177,-.012,.158);shape.closePath()
    part(new T.ExtrudeGeometry(shape,{depth:.066,bevelSegments:2,bevelThickness:.009,bevelSize:.008,curveSegments:3}),0,-.002,-.033,paper)
    box(0,.048,0,.107,.096,.087,'#1e3635',.004)
    box(0,.06,0,.006,.118,.089,'#e0634f')
    sticker(0,.074,.046,.077,.083)
    sticker(0,.064,-.046,.068,.077,true)
    for(let i=0;i<20;i++){
      let y=.029+(i*23%132)*.001
      ball((i%2?1:-1)*(.17-y)*.44,y,.042,.003,.004,.002,'#dcc9a0')
    }
  }else if(category==='drink' && art==='milk'){
    box(0,.119,0,.119,.238,.118,base)
    for(const s of [-1,1]){
      const flap=new T.BoxGeometry(.121,.009,.081).rotateX(s*.768)
      part(flap,0,.264,s*.03,paper)
    }
    box(0,.297,0,.121,.017,.009,base)
    sticker(0,.119,.06,.119,.237)
    sticker(0,.119,-.06,.119,.237,true)
    for(const s of [-1,1])box(.059*s,.089,0,.002,.014,.118,paper)
  }else if(category==='drink'){
    const can=art==='coffee'||art==='star'
    const h=can?.2:.173
    round(0,.009,0,.059,.018,'#cfced8',.053)
    sleeve(.018+h/2,.059,h)
    if(can){
      round(0,.224,0,.052,.012,'#ddd2c6',.059)
      round(0,.23,0,.055,.007,'#e8f4ff')
      round(0,.234,0,.049,.003,'#95a9bc')
      round(0,.237,.019,.015,.003,navy)
      box(0,.24,-.004,.019,.003,.035,paper)
    }else{
      round(0,.199,0,.058,.016,accent,.059)
      round(0,.233,0,.024,.052,accent,.058)
      round(0,.268,0,.023,.021,paper)
      round(0,.289,0,.029,.029,base)
      round(0,.276,0,.03,.005,paper)
    }
    box(-.056,.018+h*.5,.018,.002,h*.82,.002,'#fffcd4')
  }else if(code===147){
    const body=new T.LatheGeometry([[0,0],[.044,0],[.052,.006],[.052,.087],
      [.05,.097],[.038,.106],[.019,.111],[0,.111]].map(p=>new T.Vector2(...p)),24)
    part(body.scale(1,1,.60),0,0,0,paper)
    part(new T.CylinderGeometry(.0525,.0525,.073,24,1,true,-pi/2).scale(1,1,.60),0,.047,0,'white','wrap')
    round(0,.114,0,.017,.012,base)
    round(0,.119,0,.0174,.003,accent)
    round(0,.129,0,.008,.02,paper)
    box(-.011,.142,0,.054,.012,.022,base,.005)
    box(-.038,.138,0,.014,.009,.015,base,.003,.4)
    round(-.04,.133,0,.004,.005,navy)
  }else if(code===148){
    // Compress the shoulder to a welded seam while keeping the full front and back print.
    const tube=new T.CylinderGeometry(.034,.022,.132,24,5,true,-pi/2)
    const p=tube.attributes.position
    for(let i=0;i<p.count;i++){
      const t=(p.getY(i)+.066)/.132
      p.setZ(i,p.getZ(i)*(1-.95*t*t))
    }
    tube.computeVertexNormals()
    part(tube,0,.094,0,'white','wrap')
    box(0,.16,0,.069,.006,.004,accent,.001)
    round(0,.026,0,.022,.006,accent,.021)
    round(0,.012,0,.021,.024,paper)
    round(0,.009,0,.0213,.002,base)
    box(0,.012,.020,.016,.007,.004,accent,.002)
  }else if(category==='noodle'||category==='ice'||art==='pudding'){
    const h=category==='noodle'?.193:.115
    round(0,.006,0,.072,.012,paper)
    sleeve(.012+h/2,.088,h,.072)
    round(0,.011+h,0,.094,.013,paper)
    round(0,.021+h,0,.094,.008,base)
    seal(.026+h,.09)
  }else if((category==='snack' && art!=='choco')||art==='cat'){
    const bag=new T.BoxGeometry(.183,.242,.096,10,9,1)
    const {position,normal,uv}=bag.attributes
    for(let i=0;i<position.count;i++){
      let x=position.getX(i),y=position.getY(i)
      const wrinkle=Math.max(0,1-(x/.094)**4)*Math.max(0,1-(y/.12)**4)
      position.setZ(i,position.getZ(i)*(.12+.88*wrinkle+.042*sin(159*x)))
      if(normal.getZ(i)<-.5)uv.setX(i,uv.getX(i)*.44+.53)
      else uv.setX(i,uv.getX(i)*.5)
    }
    bag.computeVertexNormals()
    part(bag,0,.121,0,'white','wrap')
    for(const y of [.005,.237]){
      box(0,y,0,.184,.009,.014,base)
      box(0,y,0,.184,.002,.015,accent)
    }
  }else{
    const h=art==='choco'?.162:.222
    box(0,h/2,0,.164,h,.093,base,.006)
    sticker(0,h/2,.047,.16,h-.006)
    sticker(0,h/2,-.047,.16,h-.006,true)
    for(let y of [.015,h-.018])box(0,y,0,.165,.006,.092,accent)
    if(name==='星花糖'){
      for(let j=0;j<9;j++){
        const a=j*2.4
        ball(cos(a)*.058,.12+.052*sin(a),.048,.009,.009,.005,[paper,'#ffacb9',accent,'#92ecfa'][j%4])
      }
    }
  }
  const mat=new T.MeshBasicMaterial({map:artwork(item,category,code),vertexColors:true})
  model.add(new T.Mesh(mergeGeometries(pieces),mat))
  model.name=name
  const size=new T.Vector3(...packSize(category,art,name)).multiplyScalar(.001)
  const bounds=new T.Box3().setFromObject(model)
  const scale=size.clone().divide(bounds.getSize(new T.Vector3()))
  // Bake the conversion once, including the separate clear lid. All copies start at 1:1.
  for(const mesh of model.children){
    mesh.geometry.scale(scale.x,scale.y,scale.z)
    mesh.position.y-=bounds.min.y
    mesh.position.multiply(scale)
  }
  return {model,name,price,category,size,sku:category+'-'+code}
}

export function makeGoods(){
  const goods={}
  for(const [category,items] of Object.entries(stock)){
    goods[category]=items.map(([code,...item])=>makeProduct(item,category,code))
    for(const {model,name,size} of goods[category]){
      const bounds=new T.Box3().setFromObject(model)
      const measured=bounds.getSize(new T.Vector3())
      console.assert(Math.abs(bounds.min.y)<.001 && measured.distanceTo(size)<.0001,'Check product dimensions',name)
    }
  }
  return goods
}
