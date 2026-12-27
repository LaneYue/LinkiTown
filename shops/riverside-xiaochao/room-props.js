import * as T from 'three'
import {createSeasoning,createChili} from './action-props.js'
import {createDrink} from './food.js'
import {drinks} from './dining.js'

const {sin,cos,PI}=Math
const sans='"Microsoft YaHei","Noto Sans CJK SC","Yu Gothic",sans-serif'
const serif='"KaiTi","STKaiti","Songti SC","Noto Serif CJK SC",serif'

// Screen artwork is embedded in the room. The town still owns clicks, focus,
// the order dialog and settlement; the tablet never touches the page.
function tabletDisplay(){
  const material=new T.MeshBasicMaterial({color:0x20433b})
  if(typeof OffscreenCanvas!=='function')return {material,paint(){}}
  const canvas=new OffscreenCanvas(900,600),p=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  material.color.set(0xffffff);material.map=map
  const oval=(x,y,w,h,c)=>{
    p.fillStyle=c;p.beginPath();p.ellipse(x,y,w,h,0,0,2*PI);p.fill()
  }
  function line(x0,y0,x1,y1,w,c){
    p.strokeStyle=c;p.lineWidth=w;p.lineCap='round'
    p.beginPath();p.moveTo(x0,y0);p.lineTo(x1,y1);p.stroke()
  }
  function type(str,x,y,s,c,f=sans){
    p.fillStyle=c;p.font='bold '+s+'px '+f;p.fillText(str,x,y)
  }
  let total=-1
  function paint(bill=0){
    if(bill===total)return
    total=bill
    const bg=p.createLinearGradient(0,0,300,600)
    bg.addColorStop(0,'#236656');bg.addColorStop(.58,'#10443b');bg.addColorStop(1,'#102d2b')
    p.fillStyle=bg;p.fillRect(0,0,900,600)
    p.lineWidth=2;p.strokeStyle='#fada8d37'
    // Seigaiha waves, interrupted by the vermilion house seal.
    for(let j=0;j<4;j++)for(let i=0;i<10;i++){
      const x=i*118-(j%2)*59,y=625-j*33
      for(let k=0;k<5;k++){
        p.beginPath();p.arc(x,y,9+12*k,PI,2*PI);p.stroke()
      }
    }
    p.textAlign='center';p.textBaseline='middle'
    type('河边小炒',450,121,103,'#fff3cf',serif)
    p.fillStyle='#af4425';p.fillRect(690,77,76,82)
    type('湘',728,119,55,'#ffe1a6',serif)
    for(const s of [-1,1])line(450+s*322,121,450+s*386,121,3,'#cea367')
    p.fillStyle='#b63b24';p.beginPath();p.roundRect(163,232,574,161,80);p.fill()
    p.strokeStyle='#ffb85d';p.lineWidth=4;p.stroke()
    type(total?'加菜 / 结账':'开始点单',439,315,total?84:90,'#fff5d6')
    line(653,293,674,314,9,'#ffe4a9');line(653,335,674,314,9,'#ffe4a9')
    type(total?'本桌  '+total+'元':'点单 ・ 结账',450,463,49,'#ffdb97')
    line(371,581,529,581,8,'#ffffecbd')
    p.fillStyle='#fcfff608';p.beginPath();p.moveTo(0,0);p.lineTo(339,0);p.lineTo(128,600);p.lineTo(0,600);p.fill()
    map.needsUpdate=true
  }
  paint()
  return {material,paint}
}

// Finite rounded rectangles keep polished edges and corners even in a close-up.
function rounded(w,h,r,d=0){
  const a=w/2,b=h/2,s=new T.Shape()
  s.moveTo(-a+r,-b);s.lineTo(a-r,-b)
  s.absarc(a-r,-b+r,r,-PI/2,0,false);s.lineTo(a,b-r)
  s.absarc(a-r,b-r,r,0,PI/2,false);s.lineTo(-a+r,b)
  s.absarc(-a+r,b-r,r,PI/2,PI,false);s.lineTo(-a,-b+r)
  s.absarc(-a+r,-b+r,r,PI,1.5*PI,false);s.closePath()
  if(d)return new T.ExtrudeGeometry(s,{depth:d,bevelThickness:.0007,bevelSize:.0006,bevelSegments:1,curveSegments:4}).translate(0,0,-d/2)
  const geo=new T.ShapeGeometry(s,4)
  const {uv,position}=geo.attributes
  for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)/w,.5+position.getY(i)/h)
  return geo
}

export function buildRoomProps(ctx,room,kit){
  const {group,box,cy,add,line,flush,lamp,contact,bloom,steelShape,topShape,words}=kit
  const brass=0xd89c4f,oak=0x80432a,edge=0x562b22,iron=0x332b30,steel=0x98a8a8,dim=0x48565c,shine=0xd6e3db
  const screens=[],supplies=[]
  const pickMaterial=new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false})
  const paperProxy=new T.BoxGeometry(.201,.191,.130)
  const stocked=['vinegar','sesame'].map(id=>{
    const mesh=createSeasoning(id)
    mesh.geometry.computeBoundingBox()
    return {id,mesh,h:mesh.geometry.boundingBox.max.y-mesh.geometry.boundingBox.min.y}
  })
  const jar=createChili()
  const spoonProxy=new T.BoxGeometry(.124,.170,.113)
  function rack(x,h,z,seats,bar){
    const w=bar?.136:.344,d=bar?.344:.136
    add(topShape,x,h+.009,z,w,.018,d,edge)
    box(x,h+.019,z,w-.012,.004,d-.012,0x482f22)
    for(const s of [-1,1]){
      box(x+s*(w/2-.005),h+.022,z,.01,.023,d,oak)
      box(x,h+.022,z+s*(d/2-.005),w-.021,.023,.01,oak)
      for(const p of [-1,1])box(x+s*(w/2-.012),h+.028,z+p*(d/2-.012),.019,.012,.019,brass)
    }
    for(const [j,{id,mesh,h:height}] of stocked.entries()){
      const target=mesh.clone()
      const offset=j===0?-.118:-.028
      target.position.set(x+(bar?0:offset),h+.021+height/2,z+(bar?offset:0))
      target.rotation.y=bar?-PI/2+.2:0
      target.name=mesh.name+' '+seats[0]
      room.add(target)
      supplies.push({id,name:mesh.name,seats,target})
    }
    // The hit area covers the ladle and the jar, but only the spoon leaves.
    const pot=jar.pot.clone(),target=jar.spoon.clone(),pick=new T.Mesh(spoonProxy,pickMaterial)
    const yaw=bar?-PI/2:0
    pot.position.set(x+(bar?0:.085),h+.021,z+(bar?.085:0))
    pot.rotation.y=yaw
    pot.name='辣椒罐 '+seats[0]
    target.position.copy(pot.position);target.position.y+=.060
    target.rotation.set(0,yaw,1.04,'YXZ')
    target.name='辣椒小勺 '+seats[0]
    pick.position.copy(pot.position);pick.position.y+=.086
    pick.rotation.y=yaw
    pick.name='陶罐辣椒 '+seats[0]
    room.add(pot,target,pick)
    supplies.push({id:'chili',name:'陶罐辣椒',seats,target,pick})
    contact(x,h+.001,z,w+.07,d+.07,.58)
  }
  // A single folded sheet emerges through the real slit. The hand-off hides
  // this mesh, leaving the wood dispenser and its brass edge in place.
  function tissue(x,h,z,seats,bar){
    const angle=bar?PI/2:0
    add(steelShape,x,h+.05,z,.195,.101,.124,oak,0,angle)
    add(topShape,x,h+.099,z,.204,.013,.131,edge,0,angle)
    add(topShape,x,h+.107,z,.195,.008,.123,oak,0,angle)
    box(x,h+.112,z,.143,.004,.030,brass,0,angle)
    box(x,h+.115,z,.137,.003,.024,0x291b15,0,angle)
    for(const s of [-1,1])box(x+(bar?s*.064:0),h+.062,z+(bar?0:s*.063),.145,.002,.003,brass,0,angle)
    contact(x,h+.001,z,bar?.217:.32,bar?.32:.217,.54)
    flush(room,'Lacquered trays and tissue dispenser')
    const paper=new T.PlaneGeometry(.12,.07,11,4)
    const p=paper.attributes.position
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),t=.5+v/.07
      p.setXYZ(i,u*(1+.13*t),v+.008*sin(62*u+.8)*t,.006*sin(138*u+t)+t*t*(.013+.014*cos(43*u)))
    }
    paper.computeVertexNormals()
    add(paper,0,0,0,1,1,1,0xfff7ec,0,0,0,true)
    add(paper,.001,-.003,-.004,.998,.909,.57,0xf1e6d4,0,0,-.055,true)
    const target=flush(room,'纸巾 '+seats[0])
    target.position.set(x,h+.149,z);target.rotation.y=-angle
    paper.dispose()
    const pick=new T.Mesh(paperProxy,pickMaterial)
    pick.name='抽纸 '+seats[0]
    pick.position.set(x,h+.096,z);pick.rotation.y=-angle
    room.add(pick)
    supplies.push({id:'tissue',name:'抽纸',seats,target,pick})
  }
  for(const [i,z] of [.35,-2.25].entries()){
    const seats=[4*i,4*i+1,4*i+2,4*i+3]
    rack(-3.12,.771,z,seats,false)
    tissue(-2.49,.771,z,seats,false)
  }
  for(const [i,z] of [.35,-.55,-1.45].entries()){
    rack(2.942,1.065,z-.284,[8+i],true)
    tissue(2.938,1.065,z+.329,[8+i],true)
  }

  // Back-left cold cabinet is tucked into the end of the old dresser.
  const cx=-3.871,cz=-4.841,front=-4.542
  if(ctx.cuboid)ctx.cuboid(cx,1.044,cz,.678,2.088,.617,{blocksSight:false})
  else ctx.block?.(cx,cz-.111,.678,.390)
  const cold=0xd9f7f2,enamel=0x304f4e
  const rows=[]
  const bodyWidth=.678
  for(const s of [-1,1]){
    box(cx+s*.316,1.085,cz,.046,2.032,.58,enamel)
    box(cx+s*.288,1.053,cz,.014,1.426,.548,cold)
    lamp(cx+s*.282,1.054,-4.625,.009,1.361,.023,0xe9ffff)
    box(cx+s*.31,1.06,front,.031,1.399,.022,steel)
    for(const side of [-1,1]){
      cy(cx+s*.267,.055,cz+side*.224,.066,.08,.066,dim)
      cy(cx+s*.267,.022,cz+side*.224,.072,.014,.072,iron)
    }
  }
  box(cx,1.072,-5.1,.61,1.526,.037,0x8c9892)
  lamp(cx,1.042,-5.074,.598,1.432,.006,0xabc5c1)
  for(let i=0;i<15;i++)box(cx-.274+i*.039,1.045,-5.065,.007,1.365,.009,dim)
  for(const y of [.375,1.757])box(cx,y,cz,.596,.046,.57,shine)
  add(steelShape,cx,.229,cz+.01,bodyWidth,.305,.592,steel)
  add(steelShape,cx,1.914,cz,bodyWidth,.327,.591,enamel)
  box(cx,.238,front+.009,.565,.161,.033,iron)
  for(let j=0;j<9;j++)box(cx,.171+j*.017,front+.029,.375,.007,.011,steel)
  box(cx+.206,.247,front+.032,.111,.068,.013,0x152725)
  words('4°C',cx+.208,.249,front+.041,.105,.06,'#142c2d','#a1ffd5')
  for(const s of [-1,1])lamp(cx+.204+s*.027,.192,front+.046,.027,.011,.006,s<0?0x59fa9e:0xffc64d)
  box(cx,1.934,front,.631,.208,.044,steel)
  words('冷 蔵　・　冷 饮',cx,1.934,front+.024,.60,.166,'#bff1e6','#17403b')
  lamp(cx,1.814,front,.574,.018,.022,0x9fe8df)
  lamp(cx,1.738,cz+.178,.557,.014,.042,0xe0ffff)
  // A reserve basket rests under the three chilled shelves.
  box(cx,.508,-4.781,.462,.194,.292,0x2c6263)
  for(let i=0;i<12;i++)box(cx-.208+i*.038,.515,-4.619,.014,.125,.017,0x213939)
  for(const y of [.406,.597])box(cx,y,-4.77,.488,.023,.325,enamel)
  for(let j=0;j<6;j++)cy(cx-.188+j*.075,.628,-4.68,.062,.076,.062,j%2?brass:steel)
  contact(cx,.0169,cz,.966,1.144,.77)
  bloom(cx,.017,-4.529,1.37,1.349,.29,'floor',0x89ffee)
  const drinkProxy=new T.BoxGeometry(.529,.237,.146)
  // Shochu is poured to order; only the soft drinks are self-service.
  for(const [j,item] of drinks.filter(item=>!item.served).entries()){
    const h=1.455-.347*j
    const {id,name,yen}=item
    for(let k=0;k<15;k++)line(cx-.271+.0387*k,h-.009,-5.022,cx-.271+.0387*k,h-.009,-4.596,.011,shine)
    for(const z of [-5.024,-4.601])box(cx,h-.013,z,.561,.023,.022,steel)
    box(cx,h-.031,-4.571,.562,.058,.018,dim)
    words(name+'  '+yen+'元',cx,h-.031,-4.56,.309,.056,['#8d201a','#155247','#6e5026'][j],'#fffad8')
    const source=createDrink(id).children[0]
    const shelf=new T.InstancedMesh(source.geometry,source.material,12)
    shelf.name='冷藏架 · '+name
    const m=new T.Matrix4()
    for(let i=0;i<12;i++){
      const x=cx+(i%6-2.5)*.085,z=-4.661-.111*Math.floor(i/6)
      m.makeRotationY(.188*sin(i*2.32+j*.5)+.23).setPosition(x,h,z)
      shelf.setMatrixAt(i,m)
    }
    room.add(shelf)
    const target=new T.Mesh(drinkProxy,pickMaterial)
    target.name='冷饮 '+id
    target.position.set(cx,h+.061,-4.627)
    room.add(target)
    rows.push({id,target,shelf,h,replenish:0})
  }
  flush(room,'Glazed one-door beverage case • wire racks and thermostat')
  const hinge=group(room,'Cold cabinet • hinge',cx-.308,1.058,front+.025)
  hinge.userData.moving=true
  const pane=new T.Mesh(new T.PlaneGeometry(.638,1.421),new T.MeshBasicMaterial({
    color:0xabf6f2,transparent:true,opacity:.119,depthWrite:false,side:T.DoubleSide
  }))
  pane.material.forceSinglePass=true
  pane.name='冷饮柜门'
  pane.position.set(.308,0,.009);hinge.add(pane)
  for(const s of [-1,1]){
    box(.308+s*.299,0,0,.036,1.426,.044,enamel)
    box(.308+s*.302,0,.023,.012,1.40,.006,shine)
    box(.308,s*.691,0,.574,.047,.044,enamel)
    box(.308,s*.687,.023,.559,.013,.008,steel)
    cy(0,s*.592,0,.046,.125,.046,steel)
    box(.569,s*.237,.053,.043,.034,.107,steel)
  }
  line(.569,-.248,.109,.569,.248,.109,.035,shine)
  line(.569,-.172,.109,.569,.172,.109,.038,dim)
  for(let j=0;j<3;j++)line(.058+j*.018,.404,.013,.151+j*.018,.635,.013,j?.002:.005,cold)
  flush(hinge,'Gasket • hinges • brushed pull')
  let requested=false,amount=0
  // A spring shoe in the middle lane brings the next drink forward. Keep
  // using the original instance buffer and collision proxies while it moves.
  const itemMatrix=new T.Matrix4()
  function take(id){
    const row=rows.find(item=>item.id===id)
    if(row&&requested)row.replenish=.43
  }
  function update(frame){
    if(requested&&!frame.inside)requested=false
    const dt=frame.dt||0
    if(requested&&amount<1||!requested&&amount>0){
      amount=T.MathUtils.clamp(amount+(requested?1:-1)*dt*2.32,0,1)
      hinge.rotation.y=-1.57*amount*amount*(3-2*amount)
    }
    for(const row of rows){
      const {target,shelf,h}=row
      target.visible=requested&&amount>.83
      if(row.replenish>0){
        row.replenish=Math.max(0,row.replenish-dt)
        const t=T.MathUtils.smoothstep(1-row.replenish/.43,.08,1)
        for(const i of [3,9]){
          itemMatrix.makeRotationY(.188*sin(i*2.32+rows.indexOf(row)*.5)+.23)
          itemMatrix.setPosition(cx+.0425,h,-4.661-.111*(Math.floor(i/6)+1-t))
          shelf.setMatrixAt(i,itemMatrix)
        }
        shelf.instanceMatrix.needsUpdate=true
      }
    }
  }
  const cooler={take,door:pane,drinks:rows,get open(){return requested},toggle(){return requested=!requested},close(){requested=false}}
  const stand=new T.Group()
  add(topShape,0,.009,-.010,.213,.016,.042,dim)
  add(topShape,0,.015,-.010,.199,.012,.046,steel)
  box(0,.085,-.018,.068,.142,.017,dim)
  box(0,.083,-.007,.045,.124,.005,shine)
  cy(0,.145,-.019,.068,.02,.068,iron,PI/2)
  flush(stand,'Swivel pedestal')
  const display=group(stand,'Bezel and laminated glass',0,.194,0)
  display.rotation.x=-.13
  const layer=(w,h,r,d,z,c)=>{
    const part=new T.Mesh(rounded(w,h,r,d),new T.MeshBasicMaterial({color:c}))
    part.position.z=z;display.add(part)
  }
  layer(.337,.234,.018,.012,-.004,0x859396)
  layer(.334,.231,.017,.003,.003,0x13181a)
  const lens=new T.Mesh(new T.CircleGeometry(.0026,12),new T.MeshBasicMaterial({color:0x415468}))
  lens.position.set(0,.1097,.0054);display.add(lens)
  const lockButton=new T.Mesh(new T.BoxGeometry(.029,.002,.005),new T.MeshBasicMaterial({color:0xbcc1be}))
  lockButton.position.set(.117,.118,-.004);display.add(lockButton)
  const glass=rounded(.309,.206,.010)
  function addTablet(i,anchor,y,yaw){
    const unit=stand.clone()
    unit.name='点餐平板 '+i
    room.add(unit)
    unit.position.set(anchor[0],y,anchor[1]);unit.rotation.y=yaw
    const panel=unit.getObjectByName('Bezel and laminated glass')
    const {material,paint}=tabletDisplay()
    screens[i]=paint
    // The host's built-in text card is the fallback on older canvas hosts.
    if(!material.map&&ctx.sign){
      const label=words('河边小炒   开始点单',0,0,0,.291,.074,'#b63b24','#fff5d6')
      label.position.z=.0067
      panel.add(label)
    }
    const button=new T.Mesh(glass,material)
    button.name='菜单 '+i
    button.position.z=.0058;panel.add(button)
    return button
  }
  function setTablet(i,total){screens[i]?.(total)}
  function wallMenu(menu){
    const {box,sign,interact,say}=ctx
    const x=-.085
    box(x,2.32,-5.105,2.704,1.135,.126,0x553429)
    box(x,2.32,-5.036,2.651,1.08,.016,0xd3a05e)
    box(x,2.32,-5.025,2.629,1.057,.011,0x204438)
    sign('河 边 小 炒　 •　小 炒 套 餐　 /　日 元',x,2.727,-5.015,2.572,.214,{bg:'#204438',fg:'#ffe7bb'})
    for(const [j,m] of menu.entries()){
      const col=j<4?-1:1,row=j%4
      const copy=m.name+'拌面/饭 '+m.yen+'元'
      const board=sign(copy,x+col*.647,2.511-row*.197,-5.012,1.278,.184,
        {bg:row%2?'#f0d4a4':'#f9e1ba',fg:'#48271e'})
      board.name=copy
      interact(board,()=>say(m.ja+'。'+copy+'。'),3.95)
    }
  }
  return {addTablet,setTablet,wallMenu,supplies,cooler,update}
}
