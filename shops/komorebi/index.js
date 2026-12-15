import * as T from 'three'
import offers from './offers.json' with {type:'json'}

// 静物按形状合批。明暗写进顶点色，同一盏灯在店里和街面的倒影里都一样暖。
function stillLife(root){
  const cube=new T.BoxGeometry(), tube=new T.CylinderGeometry(1,1,1,16)
  const leaf=new T.IcosahedronGeometry(1,0), shade=new T.CylinderGeometry(.37,1,1,16)
  const batches=new Map(), pose=new T.Object3D()
  const add=shape=>(x,y,z,w,h,d,color,rx=0,ry=0,rz=0)=>{
    pose.position.set(x,y,z)
    pose.scale.set(w,h,d)
    pose.rotation.set(rx,ry,rz)
    pose.updateMatrix()
    if(!batches.has(shape))batches.set(shape,[])
    batches.get(shape).push([pose.matrix.clone(),new T.Color(color)])
  }
  function bake(){
    const paint=new T.MeshBasicMaterial({vertexColors:true})
    for(const [shape,parts] of batches){
      const n=shape.attributes.normal, tones=[]
      for(let i=0;i<n.count;i++){
        const k=n.getY(i)>.6?1.2:n.getY(i)<-.6?.46:n.getX(i)>.4?.71:n.getZ(i)>.45?1:.82
        tones.push(k,k,k)
      }
      shape.setAttribute('color',new T.Float32BufferAttribute(tones,3))
      const mesh=new T.InstancedMesh(shape,paint,parts.length)
      parts.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
      root.add(mesh)
    }
  }
  return {box:add(cube),round:add(tube),oval:add(leaf),cone:add(shade),bake}
}

/** @param {import('../../src/city/shop-api').ShopContext} ctx */
export function createShop(ctx){
  const {box,round,oval,cone,bake}=stillLife(ctx.root)
  const ink=0x2c2331, pine=0x1a544e, wood=0x804538, honey=0xd38a55
  const cream=0xffdfae, brass=0xe6ad5a, lamp=0xfff7c6, red=0xae4341
  const menu={bg:'#193b39',fg:'#fff2c0'}
  function pendant(x,z,y){
    round(x,(2.735+y)/2,z,.012,2.735-y,.012,ink)
    cone(x,y,z,.246,.171,.246,pine)
    round(x,y-.09,z,.25,.025,.25,brass)
    oval(x,y-.104,z,.17,.093,.17,lamp)
  }
  function plant(x,z){
    ctx.block(x,z,.48,.48)
    round(x,.204,z,.25,.4,.25,0xb85539)
    round(x,.38,z,.277,.083,.277,0xe18858)
    for(let i=0;i<17;i++){
      const a=i*2.4,h=.24+.031*i
      oval(x+.19*Math.cos(a),.38+h*.6,z+.19*Math.sin(a),.105,h*.63,.1,
        [0x277468,0x51865c,0x80ad67][i%3],.48*Math.sin(a),0,-.48*Math.cos(a))
    }
  }
  // 店面朝向 +Z。墙和窗各有碰撞，门口中央的两米留空。
  box(0,1.8,-4.94,8,3.6,.12,cream)
  ctx.block(0,-4.94,8,.12)
  for(let i=0;i<32;i++)box(i*.25-3.875,.026,-2,.248,.05,6,i%2?0xc48157:0xba744c)
  for(const s of [-1,1]){
    ctx.block(s*3.94,-2,.12,6)
    ctx.block(s*2.5,1,3,.12)
    box(s*3.94,1.78,-3.66,.12,3.56,2.68,cream)
    box(s*3.94,.52,-.66,.12,1.04,3.32,pine)
    ctx.box(s*3.94,1.9,-.66,.02,1.85,3.32,0x8ad7ff,{opacity:.13})
    for(let k=0;k<=4;k++)box(s*3.94,1.55,1-k*.83,.16,3.1,.075,ink)
    box(s*2.5,.271,1,3,.542,.13,pine)
    ctx.box(s*2.5,1.66,1,3,2.25,.016,0x93d0ec,{opacity:.1})
    for(let k=0;k<=3;k++)box(s*(1+k),1.4,1,.084,2.8,.19,ink)
    for(const y of [.56,2.25])box(s*2.5,y,1,3.06,.073,.19,wood)
    box(s*2.5,.62,1,3,.026,.17,brass)
    plant(s*3.57,1.53)
    // 窗边长椅、双人桌和吊灯
    box(s*3.47,.29,-.7,.8,.48,3.04,red)
    box(s*3.75,.71,-.7,.22,.8,3.04,red)
    ctx.block(s*3.47,-.7,.8,3.04)
    for(const z of [-1.48,.08]){
      const x=s*2.62
      ctx.block(x,z,.88,.88)
      round(x,.4,z,.057,.72,.057,ink)
      round(x,.76,z,.49,.062,.49,honey)
      round(x,.85,z,.054,.112,.054,cream)
      oval(x,.99,z,.078,.108,.08,0xe76951)
      pendant(x,z,2.21)
    }
  }
  // 深绿条纹雨篷、铜边灯箱与屋脊
  box(0,3.14,-2,8.16,.92,6.18,wood)
  box(0,3.65,-2,8.49,.18,6.52,ink)
  for(let i=-18;i<=18;i++)box(i*.226,3.74,-2,.158,.05,6.37,0x3c4860)
  for(let i=-12;i<=12;i++){
    const x=i*.33,color=i%3?pine:0xffce86
    box(x,2.69,1.59,.33,.086,1.26,color,.32)
    box(x,2.4,2.18,.33,.22,.05,color)
    box(x,2.31,2.205,.33,.024,.025,brass)
  }
  box(0,3.15,1.15,4.86,.86,.16,ink)
  box(0,3.15,1.24,4.76,.79,.04,brass)
  ctx.sign('木 漏 れ 日 喫 茶',0,3.15,1.266,4.64,.706,{bg:'#ffe5aa',fg:'#583328'})
  ctx.sign('KOMOREBI  COFFEE',4.088,3.14,-.68,3.45,.57,{...menu,yaw:Math.PI/2})
  for(const x of [-2.9,-2,2,2.9])pendant(x,1.49,2.31)
  box(-1.94,.59,1.88,.93,1.18,.14,wood)
  ctx.block(-1.94,1.88,.93,.14)
  const board=ctx.sign('営業中',-1.94,.858,1.955,.811,.423,menu)
  ctx.sign('OPEN  18–02',-1.94,.371,1.955,.811,.534,menu)
  ctx.interact(board,()=>ctx.say('木漏れ日喫茶 · 欢迎来躲雨。今晚的招牌是手冲咖啡。'))

  // 后墙的咖啡豆罐与吧台
  box(0,.538,-3.02,5.92,.986,.78,wood)
  ctx.block(0,-3.02,6,.92)
  for(let i=-14;i<=14;i++)box(i*.2,.57,-2.616,.158,.95,.042,honey)
  box(0,1.075,-3.02,6,.112,.92,ink)
  ctx.sign('今夜の珈琲',0,1.9,-4.86,2.4,1.06,menu)
  for(const s of [-1,1]){
    pendant(s*1.21,-2.99,2.12)
    box(s*2.57,1.56,-4.75,2.36,2.14,.19,pine)
    for(const y of [.99,1.54,2.09]){
      box(s*2.57,y,-4.56,2.41,.06,.46,wood)
      for(let i=0;i<7;i++){
        const x=s*(1.64+i*.31)
        round(x,y+.195,-4.5,.119,.33,.119,[honey,cream,red][i%3])
        round(x,y+.354,-4.5,.124,.045,.124,brass)
        box(x,y+.207,-4.381,.12,.118,.008,ink)
      }
    }
  }
  // 吧台上两块可点击的价牌，点咖啡时杯口会冒热气。
  round(-.58,1.147,-2.91,.15,.03,.15,cream)
  round(-.58,1.23,-2.91,.093,.15,.093,cream)
  round(-.58,1.308,-2.91,.085,.01,.085,wood)
  round(.58,1.155,-2.91,.21,.04,.21,cream)
  cone(.58,1.259,-2.91,.146,.168,.146,brass)
  oval(.58,1.365,-2.91,.05,.052,.05,red)
  bake()
  const steam=new T.Mesh(new T.IcosahedronGeometry(.07,1),new T.MeshBasicMaterial({color:lamp,transparent:true,depthWrite:false}))
  ctx.root.add(steam)
  steam.position.set(-.58,1.35,-2.91)
  steam.visible=false
  let age=8
  function sell(x,sku,serve){
    const offer=offers.find(offer=>offer.id===sku)
    const card=ctx.priceTag
      ? ctx.priceTag(offer,x,1.022,-2.548,.78,.22,menu)
      : ctx.sign(offer.name+'  ¥'+offer.price,x,1.022,-2.548,.78,.22,menu)
    if(ctx.sell)ctx.sell(card,sku,serve)
    else ctx.interact(card,serve)
  }
  sell(-.58,'coffee',()=>{age=0;ctx.say('给你一杯刚冲好的咖啡。坐在窗边听会儿雨吧。')})
  sell(.58,'pudding',()=>ctx.say('今晚的布丁有一点苦，是焦糖的味道。'))
  return {update({dt}){
    age+=dt
    steam.visible=age<8
    if(!steam.visible)return
    const f=age%1
    steam.position.set(-.58+.046*Math.sin(5*f),1.35+f*.42,-2.91)
    steam.scale.set(.5+f,1.38,.54+f)
    steam.material.opacity=.42*Math.sin(Math.PI*f)
  }}
}
