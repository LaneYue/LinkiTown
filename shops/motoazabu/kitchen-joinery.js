// R6 · original millwork. Coordinates measured on the inherited ground floor.
import * as T from 'three'
import {colors as C} from './kitchen-forms.js'
const mix=(a,b,t)=>a+(b-a)*t,clamp=t=>Math.min(1,Math.max(0,t)),ease=t=>t*t*(3-2*t)
const foods=[
 ['milk','鲜奶',2.81,.587,-5.01],['juice','橙汁',2.99,.586,-5.01],
 ['water','瓶装水',3.15,.586,-5.02],['food','鸡蛋盒',2.96,.2305,-4.995]
]
export const stockInfo=Object.freeze(foods)
export function joinery(ctx,world,f,control){
  const {box,cylinder,lathe,tube,oval,group,pick,pack}=f, {WHITE,INK,BRASS,OAK}=C
  const structure=group(world,0,0,0,'r6-joinery'),hinges=[],drawers=[]
  const glaze=0xd4c9b6
  const materialOak=0xb18a65,metal=0xa7aaa2
  // Continuous cabinetry around the visibly open stock, with separate walls
  // rather than a filled block hiding a shelf or an interior dark void.
  function shell(x,w,inside){
    for(const sign of [-1,1])box(structure,x+sign*(w*.5-.013),.564,-5.082,.026,.771,.697,inside)
    box(structure,x,.566,-5.422,w-.037,.752,.029,inside)
    for(const y of [.178,.939])box(structure,x,y,-5.078,w,.024,.697,inside)
    box(structure,x,.19,-4.740,w-.024,.015,.018,0x696959)
  }
  shell(2.982,.582,0xcbd1c5);shell(3.558,.571,materialOak);shell(4.134,.573,materialOak)
  // Physical outer walls prevent reaching the fridge through its side or lid.
  for(const [x,y,z,w,h,d] of [[2.700,.55,-5.08,.022,.795,.70],[3.268,.55,-5.08,.022,.795,.70],[2.983,.965,-5.085,.578,.033,.68]]){
    ctx.cuboid?.(x,y,z,w,h,d)
  }
  // Fridge rear, two shelves with metal guards, drip channel and fan cover.
  const liner=group(world,0,0,0,'r6-refrigerator-liner')
  for(const y of [.225,.58]){
    box(liner,2.982,y,-5.056,.514,.016,.56,0xc0d2ca,'shelfGlass')
    box(liner,2.982,y+.004,-4.78,.513,.025,.019,0xa1a9a1,'metal')
    for(const side of [-1,1])box(liner,2.982+side*.248,y-.022,-5.048,.014,.03,.486,WHITE)
  }
  for(let j=0;j<7;j++)box(liner,2.955+(j-3)*.035,.793,-5.393,.010,.079,.012,0x8a988c)
  box(liner,2.982,.211,-4.755,.515,.008,.016,0x7e8b82)
  const coldLamp=box(liner,2.981,.898,-5.339,.38,.025,.049,0xf7ebc2,'emissive')
  coldLamp.name='r6-fridge-light';coldLamp.userData.keep=true;coldLamp.visible=false
  const coldPool=box(liner,2.982,.760,-5.397,.49,.26,.0015,0xd7e0ce)
  coldPool.name='r6-fridge-bounce';coldPool.visible=false
  function door(x,w,y0,h,finish,name,toggle,z=-4.754){
    const pivot=group(world,x-w/2,y0,z,'r6-'+name+'-hinge')
    const face=box(pivot,w*.5,h*.5,0,w-.012,h,.048,finish,name==='fridge'?'metal':'ceramic',.009)
    pick(face,name+'-door',toggle,[.004,.01,.012])
    for(const side of [-1,1]){
      box(pivot,w*.5,h*.5+side*(h*.5-.022),-.030,w-.045,.014,.018,0x575a54)
      box(pivot,w*.5+side*(w*.5-.023),h*.5,-.031,.014,h-.05,.018,0x575a54)
    }
    const pullX=w-.071,zFace=.043
    tube(pivot,[[pullX,h*.59,.022],[pullX,h*.59,zFace+.023],[pullX,h*.85,zFace+.023],[pullX,h*.85,.022]],.012,BRASS,'metal',12)
    for(const hy of [.095,h-.105]){
      box(pivot,.056,hy,-.040,.086,.049,.010,metal,'metal')
      const pin=cylinder(pivot,.023,hy,-.046,.011,.011,.056,INK,'metal',10);pin.rotation.z=.1
      box(structure,x-w/2+.020,hy+y0,z-.057,.024,.063,.055,metal,'metal')
    }
    pack(pivot);const d={pivot,progress:0,goal:false};hinges.push(d);return d
  }
  const fridge=door(2.982,.572,.181,.754,0x858e86,'fridge',()=>{
    fridge.goal=!fridge.goal;control.sound('latch')
    ctx.say(fridge.goal?'冷藏柜打开了。点实物取出；放回时点原格。':'关上冷藏柜。')
  })
  for(let i=0;i<3;i++)box(fridge.pivot,.257,.185+i*.024,.026,.301,.006,.006,0x6c726b)
  // Moving drawer boxes have floor, sides, back and divided contents. The
  // shallow lower pull is offset from the upper drawer and remains operable.
  function drawer(y,h,which){
    const drawer=group(world,3.558,y,-4.763,'r6-drawer-box-'+which)
    const face=box(drawer,0,h*.5,0,.565,h,.052,glaze,'ceramic',.007)
    box(drawer,0,h*.68,.037,.19,.02,.037,BRASS,'metal',.004)
    for(const sign of [-1,1])box(drawer,sign*.248,.082,-.228,.015,.136,.419,OAK,'wood')
    box(drawer,0,.030,-.222,.51,.023,.411,OAK,'wood')
    box(drawer,0,.086,-.425,.51,.139,.019,OAK,'wood')
    if(which==='cutlery'){
      for(const x of [-.086,.087])box(drawer,x,.066,-.219,.012,.063,.368,0x805b3e,'wood')
      for(const [i,x] of [-.185,-.145,-.034,.025,.14,.18].entries()){
        box(drawer,x,.074,-.235,.009,.009,.197,i<4?metal:OAK,i<4?'metal':'wood')
        if(i<4)oval(drawer,x,.077,-.133,.013,.004,.021,metal,'metal')
      }
    }else {
      for(let j=0;j<3;j++)box(drawer,-.064,.054+j*.019,-.215,.28,.017,.22,j===2?0xd1c9ad:0x898f7b,'fabric',.006)
    }
    const d={g:drawer,progress:0,goal:false,z:drawer.position.z};drawers.push(d)
    pick(face,'drawer-'+which,()=>{d.goal=!d.goal;control.sound('latch');ctx.say((d.goal?'拉开':'合上')+(which==='cutlery'?'餐具抽屉。':'餐布抽屉。'))},[.002,.008,.017])
    pack(drawer)
  }
  drawer(.184,.371,'linen');drawer(.573,.363,'cutlery')
  const pantry=door(4.134,.570,.186,.751,glaze,'pantry',()=>{
    pantry.goal=!pantry.goal;control.sound('latch');ctx.say(pantry.goal?'打开储物柜，里面是饭碗和茶罐。':'合上橱柜门。')
  })
  box(structure,4.134,.554,-5.052,.52,.020,.535,OAK,'wood')
  for(let k=0;k<3;k++)lathe(structure,4.04,.564+k*.029,-5.034,[[0,.003],[.045,0],[.074,.018],[.091,.053],[.088,.06],[.081,.056],[.040,.014],[0,.011]],k%2?0xb4bca9:WHITE)
  for(const x of [4.02,4.244]){cylinder(structure,x,.325,-5.026,.063,.062,.235,0x535f50);cylinder(structure,x,.45,-5.026,.066,.066,.020,OAK,'wood')}
  // Sink strainers and overflow holes; a warm brass rail reveals thickness.
  for(const x of [4.845,5.44]){
    for(let k=0;k<7;k++){const a=k*Math.PI*2/7;cylinder(structure,x+.027*Math.cos(a),.950,-5.03+.027*Math.sin(a),.0045,.0045,.003,0xbabbb4,'metal',8)}
    box(structure,x,.989,-5.229,.064,.010,.003,0x534f47)
  }
  for(const x of [4.710,5.286,5.862]){
    for(const y of [.3695,.7545]){
      box(structure,x,y,-4.763,.565,.373,.052,glaze,'ceramic',.007)
      box(structure,x,y+.066,-4.726,.19,.02,.037,BRASS,'metal',.004)
    }
  }
  pack(structure);pack(liner)
  function update(dt){
    for(const d of hinges){d.progress=clamp(d.progress+(d.goal?1:-1)*dt*1.6);d.pivot.rotation.y=-ease(d.progress)*Math.PI*.48}
    for(const d of drawers){d.progress=clamp(d.progress+(d.goal?1:-1)*dt*2.0);d.g.position.z=mix(d.z,d.z+.302,ease(d.progress))}
    coldLamp.visible=fridge.progress>.10;coldPool.visible=fridge.progress>.18
  }
  return {fridge,canReachStock:()=>fridge.progress>.73,update}
}

export function diningRoom(ctx,world,f,carry){
  const {group,box,cylinder,oval,lathe,pick,pack}=f,{OAK,BRASS}=C
  const table=group(world,0,0,0,'r6-dining-accents')
  for(const [i,x,z] of [[0,4.285,-2.84],[1,4.327,-2.733],[2,4.408,-2.806]]){
    cylinder(table,x,.937,z,.003,.005,.013,0x74623c,'wood',7)
    const leaf=oval(table,x+.009,.94,z,.011,.002,.006,0x77814c);leaf.rotation.y=i*1.83
  }
  // Small folded indigo napkin, ceramic chopstick rest and four brass foot caps.
  const n=box(table,4.885,.818,-2.838,.156,.014,.113,0x65746a,'fabric',.004);n.rotation.y=.30
  for(let i=0;i<3;i++){const stripe=box(table,4.917+i*.01,.826,-2.833,.002,.0015,.101,0xcac4ae);stripe.rotation.y=.30}
  const seats=[]
  for(let i=0;i<4;i++){
    const a=(.25+i*.5)*Math.PI,dx=Math.cos(a),dz=Math.sin(a),x=4.56+dx*.938,z=-2.99+dz*.938
    const seat=group(world,x,0,z,'r6-chair-'+(i+1))
    seat.rotation.y=Math.PI*.5-a
    const top=box(seat,0,.56,0,.392,.012,.387,0xb9ad93,'fabric',.0058)
    for(const side of [-1,1]){box(seat,side*.186,.564,0,.004,.003,.361,0xe1d3af,'fabric')
      for(const tz of [-1,1])cylinder(seat,side*.177,.393,tz*.159,.012,.012,.011,BRASS,'metal',8)}
    pick(top,'dining-seat-'+(i+1),()=>{
      if(ctx.resting){ctx.say('已经坐好了，按 Q 或移动起身。');return}
      const eye=[x,1.255,z],look=[4.56,.98,-2.99]
      const success=ctx.rest?.(eye,look)
      ctx.say(success?'坐在餐桌旁，可用杯垫取放咖啡，按 F 饮用。':'请向这把椅子靠近一点。')
    },[.037,.064,.039],()=>!ctx.resting,2.7)
    pack(seat);seats.push([x,z])
  }
  carry.createDrinkSpot({id:'dining',x:4.876,y:.811,z:-3.278,radius:.113})
  pack(table);return seats
}
