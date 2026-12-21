// Original illustrated short stories. A single reusable spread is mounted
// on the shelf, so the same controls work with touch, the mouse and E.
export const books=[
  {title:'月夜の海',ink:'#214664',pages:[
    ['纸船','我把一张旧车票，折成了船。'],
    ['潮声','浪推着它，驶进月光铺的小路。'],
    ['回信','天亮时，船上多了一枚贝壳。']
  ]},
  {title:'星の舞台',ink:'#752e51',pages:[
    ['开场','灯全灭了，只有一颗星没走。'],
    ['独舞','它踮起脚，在空座位间跳起舞。'],
    ['谢幕','散场的掌声，原来是一场雨。']
  ]},
  {title:'雨止みを待つ',ink:'#27515b',pages:[
    ['檐下','雨落进空杯，杯里多了一个月亮。'],
    ['涟漪','屋檐下的猫伸爪，捞起一圈涟漪。'],
    ['归途','雨停了，猫带着月亮回了家。']
  ]},
  {title:'最終電車',ink:'#623338',pages:[
    ['站台','站牌上的灯，又眨了一次。'],
    ['车窗','最后一节车厢里，只坐着一把伞。'],
    ['到站','车门一开，整条街的雨都停了。']
  ]}
]

function panel(c,i,p){
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  const disk=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()}
  const poly=(color,...points)=>{
    c.fillStyle=color;c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    c.closePath();c.fill()
  }
  const paper='#fff1c5',night='#172337',ink=books[i].ink
  rect(0,0,268,224,ink)
  for(let j=0;j<26;j++)disk((j*63+18)%268,(j*73+7)%158,j%3*.65+.55,paper)
  if(i===0){
    disk(207-30*p,62,36,paper)
    for(let j=0;j<6;j++){
      const y=119+j*19
      rect(0,y,268,20,j%2?'#214461':'#396783')
      rect(155-30*p+5*j,y+6,91-j*8,3,paper)
    }
    const x=[58,143,93][p],y=[177,140,183][p]
    poly('#dcad71',[x-48,y-23],[x+48,y-23],[x+23,y],[x-22,y])
    poly('#fff7dc',[x-39,y-23],[x+6,y-55],[x+25,y-23])
    poly('#ac6746',[x+6,y-55],[x+25,y-23],[x+7,y-23])
    if(p===2)for(let j=0;j<6;j++)disk(x+16+j*4,y-27-Math.sin(j*.6)*6,5,'#ff9976')
  }else if(i===1){
    const x=[73,142,210][p],y=[71,121,61][p]
    poly('#ffdc9738',[x-12,0],[x+12,0],[x+77,191],[x-77,191])
    const points=Array.from({length:10},(_,k)=>{
      const a=k*Math.PI/5,r=k%2?16:38
      return [x+Math.sin(a)*r,y-Math.cos(a)*r]
    })
    poly(paper,...points)
    for(let j=0;j<9;j++){disk(j*35,193,16,night);rect(j*35-16,193,32,31,night)}
  }else if(i===2){
    disk(72,54,29,paper)
    rect(0,178,268,46,night)
    rect(24,122,106,56,'#b2d7d0')
    disk(77,121,37,'#b2d7d0');disk(77,121,32,ink);disk(78,121,14,paper)
    if(p){
      disk(198,153,36,night);disk(192,103,31,night)
      for(const x of [166,201])poly(night,[x,91],[x+2,60],[x+23,86])
      for(const x of [180,202])disk(x,103,4,paper)
      if(p===1)poly(night,[187,135],[98,125],[174,156])
      else disk(189,149,17,paper)
    }
  }else{
    const x=[148,8,61][p]
    rect(x,39,188,151,'#f5c991');rect(x+9,53,170,80,night)
    rect(x,143,188,13,'#bb3d37')
    for(const u of [x+29,x+155])disk(u,172,9,paper)
    if(p===1){
      disk(100,102,34,'#e86752');rect(65,102,70,31,night);rect(99,98,4,34,paper)
    }else rect(x+90,53,p===2?59:6,p===2?137:80,p===2?paper:'#d18c62')
    rect(0,193,268,31,night);rect(0,198,268,3,paper)
  }
  if((i>=2&&p<2)||(i===1&&p===2)){
    for(let j=0;j<32;j++)rect(j*79%268,j*39%195,1.4,18,'#bcdaf693')
  }
}

export function makeReader(h,ctx,z){
  const {shop,group,batch,host,label,board,PI,b}=h
  // The side guards start at x=2.088. Keep the page buttons in front at every scale.
  const root=group(shop,'月見文庫 · 摊开的漫画',2.06,1.38,z)
  root.rotation.y=-PI/2
  root.userData.moving=true
  let book=null,page=0,sheet,near=false
  const covers=[]
  function close(){
    book=null;root.visible=false
    for(const cover of covers)cover.visible=true
  }
  function draw(){
    const {title,ink,pages}=books[book], [caption,line]=pages[page]
    const map=sheet.material.map
    if(map){
      const c=map.image.getContext('2d')
      c.fillStyle='#fff0ce';c.fillRect(0,0,640,420)
      c.fillStyle='#debc92';c.fillRect(316,0,8,420)
      label(c,title,160,42,29,ink,268)
      label(c,`第 ${page+1} 话　${caption}`,480,42,28,ink,263)
      c.save();c.translate(26,80);panel(c,book,page);c.restore()
      const split=line.includes('，')?line.indexOf('，')+1:Math.ceil(line.length/2)
      label(c,line.slice(0,split),482,162,27,ink,269)
      label(c,line.slice(split),482,216,27,ink,269)
      label(c,`—  ${page+1} / ${pages.length}  —`,480,285,21,ink)
      map.needsUpdate=true
    }
    ctx.say(`《${title}》 ${page+1}/${pages.length} · ${caption}　${line}`)
  }
  function turn(dir){
    if(book===null)return
    const next=page+dir
    if(next<0||next>=books[book].pages.length){
      ctx.say(next<0?'已经是第一页了。':'全书完。点击「合上」换一本。')
      return
    }
    page=next;draw()
  }
  batch(root,()=>{
    b(0,0,0,1.22,.84,.025,0x633326,true)
    sheet=host.plane(host.texture(640,420,()=>{}),0,0,.015,1.18,.79)
    for(const [text,x,action] of [['上一页',-.388,()=>turn(-1)],['合上',0,close],['下一页',.388,()=>turn(1)]]){
      const button=board(x,-.277,.019,.34,.126,x?'#23354a':'#9e4030',(c,w,H)=>
        label(c,text,w/2,H/2,H*.55,'#fff2d6',w*.89))
      button.name='漫画 · '+text
      ctx.interact(button,action,2.9)
    }
  })
  function bind(cover,i){
    covers.push(cover)
    cover.name='翻阅 · '+books[i].title
    ctx.interact(cover,()=>{
      book=i;page=0;root.visible=true
      for(const other of covers)other.visible=false
      draw()
    },2.55)
  }
  function tick(p){
    const distance=p?Math.hypot((p.x-root.position.x)*shop.scale.x,(p.z-z)*shop.scale.z):Infinity
    if(distance>2.45||p.z< -6.03||p.x>2.45){
      if(book!==null)close()
      root.visible=false;near=false
      return
    }
    if(!near&&distance<1.25&&Math.abs(p.z-z)<.55){
      near=true;ctx.say('漫画棚 · 点击封面或书脊阅读，用书页下方的按钮翻页。')
    }
    root.visible=book!==null
    if(root.visible){
      const scale=Math.min(1,Math.max(.42,distance*1.12))
      root.scale.setScalar(scale)
      root.position.y=1.79-.48*scale
    }
  }
  return {bind,tick}
}
