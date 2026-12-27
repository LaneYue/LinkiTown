import {readFile,writeFile} from 'node:fs/promises'
import {upstairs,downstairs,toStair} from './route.js'
import assert from 'node:assert/strict'

async function section(page,png){
  const image='data:image/png;base64,'+png.toString('base64')
  return page.evaluate(async src=>{
    const img=new Image();img.src=src;await img.decode()
    const c=document.createElement('canvas');c.width=img.width;c.height=img.height
    const pen=c.getContext('2d')
    pen.scale(img.width/1600,img.height/1000)
    pen.drawImage(img,0,0,1600,1000)
    function text(x,y,str,size,fill='#193c36',weight=600){
      pen.font=weight+' '+size+'px "Microsoft YaHei", system-ui, sans-serif'
      pen.fillStyle=fill;pen.fillText(str,x,y)
    }
    const copper='#925021',white='#fff8da'
    function mark(x,y,px,py,color=copper){
      pen.lineWidth=2;pen.strokeStyle=color
      pen.beginPath();pen.moveTo(x,y);pen.lineTo(px-22*Math.sign(px-x),y);pen.lineTo(px,py);pen.stroke()
      pen.fillStyle=color;pen.beginPath();pen.arc(px,py,5,0,7);pen.fill()
    }
    text(64,88,'地球屋',54)
    text(66,135,'沿坡纵剖面',27,copper,500)
    text(67,170,'左侧为庭院，右侧为环岛街道',17,'#4c625c',400)
    text(68,481,'古董店与起居室',27)
    text(68,516,'±0.00 m   ·   上层阳台',21,copper)
    mark(68,535,446,563)
    text(68,631,'制琴工坊',27)
    text(68,671,'−3.42 m   ·   下层阳台',21,copper)
    mark(68,688,423,741)
    text(1217,262,'屋顶储藏夹层',23)
    mark(1419,278,1014,295)
    text(1233,468,'坡顶街道',26)
    text(1233,501,'−0.18 m',21,copper)
    mark(1424,514,1170,545)
    text(1112,659,'室内木梯',29,white)
    text(1112,705,'18 级　/　高差 3.42 m',22,white,500)
    mark(1107,721,841,677,white)
    text(199,959,'庭院步道   −6.06 m',21)
    text(1100,959,'尺寸为本模型推定值　·　非原作测绘图',17,'#4c625c',400)
    return c.toDataURL().split(',')[1]
  },image)
}

export async function plates(page,out,views){
  const frames={}
  for(const [key]of Object.entries(views))for(const suffix of ['','-night']){
    const name=key+suffix
    let png
    try{png=await readFile(new URL(name+'.png',out))}
    catch(e){if(e.code==='ENOENT')continue;throw e}
    if(name==='section'){
      png=Buffer.from(await section(page,png),'base64')
      await writeFile(new URL('cutaway.png',out),png)
    }
    frames[name]=await page.evaluate(async data=>{
      const img=new Image()
      img.src='data:image/png;base64,'+data
      await img.decode()
      const c=document.createElement('canvas')
      c.width=img.width;c.height=img.height
      c.getContext('2d').drawImage(img,0,0)
      return c.toDataURL('image/jpeg',.925).split(',')[1]
    },png.toString('base64'))
    assert(frames[name].length>18000)
    if(['plan','lower'].includes(name)){
      const data=await planCard(page,name,png)
      await writeFile(new URL(name+'-path.png',out),Buffer.from(data.png,'base64'))
      frames[name+'-path']=data.jpg
    }
  }
  if(['front','slope','clock','atelier'].every(id=>frames[id]))await board(page,out,frames)
  return frames
}

async function planCard(page,id,raw){
  const data={id,png:raw.toString('base64'),upstairs,toStair,downstairs}
  return page.evaluate(async({id,png,upstairs,toStair,downstairs})=>{
    const img=new Image();img.src='data:image/png;base64,'+png;await img.decode()
    const c=document.createElement('canvas')
    c.width=img.width;c.height=img.height
    const p=c.getContext('2d')
    p.scale(img.width/1600,img.height/1000)
    p.drawImage(img,0,0,1600,1000)
    const isShop=id==='plan'
    const ink='#183f36',rust='#8a4122',light='#fffadf'
    function label(x,y,s,size=21,color=ink,align='left'){
      p.textAlign=align;p.textBaseline='middle'
      p.fillStyle=color;p.font='600 '+size+'px "Microsoft YaHei", sans-serif';p.fillText(s,x,y)
    }
    function map([x,,z]){
      return [800+(z+.23)*1600/22.86,500-(x+1.483)*.98748*1600/22.86]
    }
    function line(data,col){
      const a=data.map(map)
      p.lineCap='round';p.lineJoin='round'
      p.beginPath();a.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y))
      p.lineWidth=9;p.strokeStyle='#1b1c1c7c';p.stroke()
      p.lineWidth=5.2;p.strokeStyle=col;p.stroke()
      for(let i=1;i<a.length;i++){
        const [x,y]=a[i-1],[u,v]=a[i]
        if(Math.hypot(u-x,v-y)<64)continue
        p.save();p.translate((x+u)/2,(y+v)/2);p.rotate(Math.atan2(v-y,u-x))
        p.beginPath();p.moveTo(-6,-7);p.lineTo(5,0);p.lineTo(-6,7);p.strokeStyle=col;p.lineWidth=4.2;p.stroke();p.restore()
      }
    }
    function dot(a,n,col=ink){
      const [x,y]=map(a)
      p.fillStyle=col;p.beginPath();p.arc(x,y,17,0,7);p.fill();p.lineWidth=2;p.strokeStyle=light;p.stroke()
      label(x,y-1,String(n),18,light,'center')
    }
    const yellow='#ffd684'
    const white='#f4fff3'
    const flight=[toStair.at(-1),downstairs[0]]
    line(flight,yellow)
    if(isShop){
      line(upstairs,white);line(toStair,yellow)
      dot(upstairs[0],1);dot([1.16,0,1.19],2);dot(upstairs.at(-1),3);dot(flight[0],4,rust)
    }else{
      line(downstairs,white)
      dot(flight[0],4,rust);dot(flight[1],5,rust);dot([-.327,-3.42,-.161],6);dot(downstairs.at(-1),7)
    }
    label(51,105,isShop?'上层平面':'下层平面',42)
    label(53,161,isShop?'±0.00 m':'−3.42 m',31,rust)
    label(55,212,isShop?'古董店与起居室':'制琴工坊',22)
    const tags=isShop?['临街正门','古董店','上层阳台','下楼起点']:['楼梯上口','工坊落脚处','制琴台前','下层阳台']
    tags.forEach((t,i)=>{
      const n=isShop?i+1:i+4,y=344+i*63
      p.beginPath();p.arc(81,y,18,0,7);p.fillStyle=n===4||n===5?rust:ink;p.fill()
      label(81,y,String(n),18,light,'center')
      label(116,y,t,21)
    })
    label(1312,415,'坡顶街道 →',24,rust)
    label(782,877,'← 临坡长阳台',22,ink,'right')
    label(826,877,'室内楼梯沿图上方的砖墙布置',20,ink)
    label(63,945,'地球屋    /    建筑习作',18,ink)
    label(1537,945,'俯视投影，路线与标高按模型标注',17,'#576158','right')
    return {png:c.toDataURL().split(',')[1],jpg:c.toDataURL('image/jpeg',.95).split(',')[1]}
  },data)
}

async function board(page,out,frames){
  const names=['front','slope','clock','atelier']
  const result=await page.evaluate(async shots=>{
    const canv=document.createElement('canvas')
    canv.width=3000;canv.height=2176
    const g=canv.getContext('2d')
    g.fillStyle='#f8f5ee';g.fillRect(0,0,canv.width,canv.height)
    function label(x,y,str,size,fill='#193d33',weight=600){
      g.fillStyle=fill;g.font=weight+' '+size+'px "Microsoft YaHei",sans-serif';g.fillText(str,x,y)
    }
    label(60,102,'地球屋',76)
    label(331,100,'从环岛街面到坡下工坊',39,'#986040',500)
    g.textAlign='right';label(2938,97,'CHIKYUYA     /     建筑模型',34,'#486257',500);g.textAlign='left'
    const title=['坡顶入口','背坡双层阳台','古董店与起居室','制琴工坊']
    const note=['折线屋顶与白色弧形阳台','上下两道木廊沿山坡架空','街面层   ±0.00 m','下层   −3.42 m']
    for(let i=0;i<4;i++){
      const img=new Image();img.src='data:image/jpeg;base64,'+shots[i];await img.decode()
      const x=60+i%2*1452,y=150+Math.floor(i/2)*1000
      g.drawImage(img,x,y,1428,892.5)
      label(x,y+952,'0'+(i+1),35,'#a3562e')
      label(x+75,y+953,title[i],38)
      g.textAlign='right';label(x+1428,y+951,note[i],31,'#57675d',500);g.textAlign='left'
    }
    return canv.toDataURL('image/jpeg',.968).split(',')[1]
  },names.map(name=>frames[name]))
  await writeFile(new URL('overview.jpg',out),Buffer.from(result,'base64'))
}
