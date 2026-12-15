import * as T from 'three'
import {PI,H,wood,silk,metal,lit,cedar,oak,brass,cream,ink} from './atelier.js'

export function linen(s,bed){
  // One draped runner. End threads share the position of the hem.
  const {part,line}=s
  const shape=new T.PlaneGeometry(2.28,.429,96,18)
  const p=shape.attributes.position
  function cloth(a,b){
    const d=Math.max(0,Math.abs(a)-.993),fold=.006*Math.cos(19*a+14*b)+.004*Math.sin(39*a-9*b)
    return [Math.sign(a)*(Math.abs(a)-d+.086*Math.tanh(11*d)),.139+fold-12.7*d*d,.394+b+.009*Math.sin(a*22)]
  }
  for(let i=0;i<p.count;i++)p.setXYZ(i,...cloth(p.getX(i),p.getY(i)))
  shape.computeVertexNormals()
  part(bed,shape,0,0,0,1,1,1,0x264c55,silk)
  for(const side of [-1,1]){
    for(let j=0;j<25;j++){
      const [x,y,z]=cloth(1.14*side,j*.017-.204)
      line(bed,[x,y,z],[x+side*.013,y-.045-.017*Math.cos(j),z+.006],.003,0xd5c292,silk,.0015,4)
    }
    for(const b of [.152,.17,.177]){
      for(let i=0;i<60;i++){
        const hem=a=>{const [x,y,z]=cloth(-1.14+a*.038,side*b);return [x,y+.003,z]}
        line(bed,hem(i),hem(i+1),.0025,0xe6c886,silk,.0025,4)
      }
    }
  }
}

export function study(s,seats,books){
  const {upper:g,box:B,cyl:C,group,ball,line,ring,action,state,animate,say,approach,block}=s
  // Headboard shelves face the study. The main passage stays on the stair side.
  for(const y of [.235,.573,.911,1.249])B(g,-2.545,y,-2.793,3.148,.033,.205,cedar)
  for(const x of [-4.097,-3.13,-2.225,-.998])B(g,x,.748,-2.797,.043,1.048,.207,oak)
  for(let j=0;j<3;j++){
    if(j!==1)books(s,g,-4.067,.252+j*.338,-2.792,17)
    books(s,g,-3.084,.252+j*.338,-2.792,14)
    if(j!==0)books(s,g,-2.172,.252+j*.338,-2.792,18)
  }
  for(const x of [-3.672,-1.662]){
    const y=x< -3?.735:.392
    B(g,x,y,-2.794,.699,.243,.177,0xb0a285,silk,0,.013)
    B(g,x,y,-2.89,.181,.066,.007,brass,metal)
    B(g,x,y,-2.895,.153,.041,.005,cream)
  }
  block(-2.55,-2.798,3.16,.21,1,1.134)
  const task=group(g,-3.422,.933,-4.794)
  C(task,0,.022,0,.088,.045,0x3e4c3d,metal,.079)
  line(task,[0,.043,0],[-.107,.381,-.12],.012,brass)
  line(task,[-.107,.381,-.12],[.129,.589,-.037],.012,brass)
  for(const [x,y,z] of [[0,.054,0],[-.107,.381,-.12],[.129,.589,-.037]])
    ball(task,x,y,z,.024,.024,.023,brass,metal)
  C(task,.129,.519,-.037,.112,.118,0x264746,metal,.046,[0,0,.16])
  const glow=group(task)
  C(glow,.138,.461,-.037,.104,.013,0xffe5b7,lit,.104,[0,0,.16])
  ring(task,.139,.46,-.037,.108,.004,brass,metal,[PI/2,0,.16])
  action(task,'开关台灯',()=>{state.taskOff=!state.taskOff;say(state.taskOff?'台灯关了。':'照亮桌上的手账。')})
  animate(({dt})=>{
    glow.visible=!state.taskOff
    s.uniforms.desk.value=approach(s.uniforms.desk.value,state.taskOff?0:1,dt)
  })
  // Cork board with pinned instant photographs and a hand-drawn calendar.
  B(g,-2.758,1.847,-5.159,1.53,.746,.06,cedar)
  B(g,-2.758,1.847,-5.12,1.487,.698,.023,0xb29169,silk)
  for(let i=0;i<4;i++){
    const card=group(g,-3.312+i*.245,1.936-.057*(i%2),-5.096)
    card.rotation.z=[.117,-.076,.036,-.152][i]
    B(card,0,0,0,.202,.257,.006,cream,0)
    B(card,0,.013,.005,.18,.176,.003,[0x5a7779,0xd7a773,0x6c88a6,0xc36a46][i],0)
    C(card,-.037,.058,.008,.021,.003,0xffe2a6,0,.021,[PI/2,0,0])
    for(let j=0;j<5;j++)B(card,-.071+.035*j,-.042,.012,.036,.07+.036*Math.sin(i+j),.002,j%2?0x3d5554:0x2d4043)
    ball(card,0,.114,.012,.013,.013,.009,i%2?0x982c1f:brass,metal)
  }
  B(g,-2.237,1.837,-5.094,.308,.376,.008,cream,silk)
  B(g,-2.237,1.974,-5.088,.308,.097,.005,0x8f352a)
  for(let i=0;i<31;i++)B(g,-2.352+i%7*.038,1.888-Math.floor(i/7)*.046,-5.084,.015,.012,.003,i%7?0x57483d:0xa4422b)
  ring(g,-2.237,1.796,-5.08,.021,.002,0x8e3929,0,[0,0,0])
  B(g,-2.989,1.613,-5.093,.615,.038,.02,oak)
  B(g,-3.003,1.643,-5.085,.477,.013,.011,cream,0)
  const notes=group(g,-2.311,.943,-4.658)
  notes.rotation.y=-.147
  B(notes,0,0,0,.351,.019,.241,0x33535c,silk)
  for(let i of [-1,1]){
    B(notes,.082*i,.013,0,.163,.012,.226,cream,0)
    for(let j=0;j<10;j++)B(notes,.083*i,.02,-.088+.019*j,.076+.052*s.rand(),.001,.002,0x716359)
  }
  line(notes,[.043,.026,-.093],[.125,.026,.082],.006,0x164045)
  line(notes,[.043,.026,-.093],[.039,.026,-.102],.006,brass,metal,.001)
  C(g,-2.196,1.002,-4.994,.051,.143,0x6c5740,wood)
  for(let i=-2;i<=2;i++)line(g,[-2.196+.013*i,1.02,-4.99],[-2.196+.028*i,1.131+.011*i,-4.99+.016*(i%2)],.005,i%2?ink:brass)
  const stool=group(g,-2.823,.597,-3.949)
  C(stool,0,0,0,.249,.082,0x748572,silk)
  ring(stool,0,.039,0,.237,.004,0xd7c7ab,silk)
  for(let j=0;j<3;j++)B(stool,.17*Math.sin(j*2.094),-.238,.17*Math.cos(j*2.094),.046,.442,.046,oak)
  if(seats)action(stool,'坐到书桌前',()=>seats.sit([-2.823,H+1.318,-3.949],[-2.855,H+1.121,-4.873]))
}

export function wardrobe(s){
  const {upper:g,box:B,line,group,action,block,animate,state,say,approach}=s
  const a=group(g,.442,0,-2.35)
  a.rotation.y=-PI/2
  B(a,0,1.355,-.236,1.61,2.45,.047,cedar)
  for(let x of [-.791,.791])B(a,x,1.355,0,.046,2.45,.513,cedar)
  for(let y of [.168,.546,2.109,2.552])B(a,0,y,0,1.565,.049,.494,oak)
  B(a,0,2.069,.111,1.411,.012,.023,0xffca86,lit)
  line(a,[-.769,1.976,0],[.769,1.976,0],.012,brass)
  for(let j=0;j<5;j++){
    const x=-.681+j*.126
    ringHook(x)
    const c=[0x495467,0x955746,0xb0aba2,0x3f6063,0xd7bb87][j]
    B(a,x,1.355,0,.113,.957,.332,c,silk,[.02,.043,.009],.04)
    B(a,x,1.442,.158,.076,.72,.087,c,silk,[.066,0,.013],.037)
    B(a,x,1.102,.184,.078,.041,.075,cream,silk)
  }
  function ringHook(x){
    s.ring(a,x,1.962,0,.032,.004,brass,metal,[0,PI/2,0])
    for(let i of [-1,1])line(a,[x,1.935,0],[x,1.806,i*.19],.008,oak,wood)
  }
  for(let i=0;i<3;i++)B(a,-.425,.243+i*.092,.027,.489,.091,.351,[0x7f9a96,0xbeb2a8,0xa17e72][i],silk,0,.034)
  B(a,-.438,2.311,0,.562,.29,.352,0x958764,silk,0,.012)
  const sliding=group(a)
  sliding.userData.moving=true
  for(let side of [-1,1]){
    const d=side<0?sliding:a,x=side*.404,z=side<0?.31:.254
    B(d,x,1.352,z,.807,2.366,.043,0x633d2a)
    B(d,x,1.352,z+.026,.739,2.278,.013,0xddc7a8,silk)
    B(d,x-side*.314,1.189,z+.044,.042,.213,.02,brass,metal,0,.01)
  }
  action(sliding,'推开衣柜 · 合上',()=>{state.dressed=!state.dressed;say(state.dressed?'外套和干净的毛巾都在这里。':'合好衣柜。')})
  animate(({dt})=>{sliding.position.x=approach(sliding.position.x,state.dressed?.783:0,dt,6)})
  block(.412,-2.35,.598,1.621,1,2.41)
}
