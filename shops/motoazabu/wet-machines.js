import * as T from 'three'
import {W,clamp,smooth} from './wet-controls.js'

// Each basket starts with its own load. The shared hand and each drum
// accept one load. Keep the two fabric states independent.
export function laundry(ctx,f,root,carry,sound){
  const {group,box,cylinder,oval,lathe,band,water,tube,pack,bind}=f
  const stations={},models=[],machines=[]
  let location='lower',fabric='dirty',p=null
  const stored=new Map([['upper','dirty']])

  const bodyX=20.83,front=20.43,centerY=.505
  const shade={dirty:0xe9e5df,wet:0x91a8a6,dry:0xffffff}
  function linen(p){
    const g=group(p)
    for(let i=0;i<4;i++){
      const b=box(g,0,(i-1.5)*.031,0,.234-i*.005,.052,.183+i*.012,[0xbab0a0,0x9caaaa,0xb3b497,0xe3dac5][i],'fabric',.024)
      b.rotation.y=(i-1.5)*.07
      for(let a=0;a<3;a++)box(g,0,(i-1.5)*.031+.024,-.067+a*.009,.204,.003,.005,0xe3dac5,'fabric')
    }
    pack(g);g.traverse(o=>{if(o.isMesh)o.material=o.material.clone()});models.push(g);return g
  }
  const held=linen(null)
  held.position.set(.128,-.13,-.32);held.rotation.y=-.13
  const item={id:'r8-linen-load',kind:'laundry',model:held,label:'衣物：放入洗烘设备或衣篮',title:'一篮衣物',use(){ctx.say('手里的衣物可以放入打开的洗衣机、烘干机或空篮。')}}
  ctx.onDispose?.(()=>held.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}}))
  function set(){
    item.label=({dirty:'待洗衣物',wet:'已洗湿衣',dry:'烘干衣物'})[fabric]+'：点开舱或空篮放回'
    for(const [key,s] of Object.entries(stations))s.load.visible=location===key||stored.has(key)
    for(const m of machines)m.occupied.visible=location===m.key
    // Hue modulation of the moist fabric adds a clear visual cue without
    // changing shared baked materials across unrelated household props.
    for(const m of models)m.traverse(o=>{if(o.isMesh)o.material.color.setHex(shade[fabric])})
    for(const [key,state] of stored)stations[key].load.traverse(o=>{if(o.isMesh)o.material.color.setHex(shade[state])})
  }
  function take(key){
    if(stored.has(key)){
      if(carry.current){ctx.say('先放好手里的物品。');return false}
      if(!stations[location]){ctx.say('另一批衣物还在设备里，先完成这一批。');return false}
      stored.set(location,fabric);location=key;fabric=stored.get(key);stored.delete(key)
    }

    if(location!==key){ctx.say('这里没有衣物。');return false}
    if(!carry.take(item)){ctx.say('先放下正在拿的物品。');return false}
    location='held';set();ctx.say('拿起'+({dirty:'待洗衣物',wet:'已经洗净的湿衣',dry:'烘干的衣物'})[fabric]+'。');return true
  }
  function place(key){
    if(stored.has(key)){ctx.say('这个篮子已有衣物，另一层还有空篮。');return false}
    if(!carry.isHeld(item)){
      ctx.say(carry.current?'手中的物件不是衣物。':location==='washer'?'衣物在一楼洗衣机里。':location==='dryer'?'衣物在一楼烘干机里。':location==='upper'?'衣物在二楼淋浴间门边的藤篮里。':'衣物在一楼洗衣区的藤篮里。')
      return false
    }
    if(!carry.release(item))return false
    location=key;set();return true
  }
  function basket(key,x,y,z){
    const g=group(root,x,y,z,'r8-'+key+'-basket')
    const b=group(g),rim=box(g,0,.313,0,.365,.052,.286,0x7f7461,'wood',.015)
    // The open basket remains visibly hollow and reachable when empty.
    // Rim is four thin rails, not a fake opaque lid.
    rim.geometry.dispose();rim.geometry=new T.BoxGeometry(.377,.047,.022);rim.position.z=.136
    for(const s of [-1,1]){
      box(b,s*.17,.143,0,.033,.282,.28,0xb0a18a,'wood',.006)
      box(b,0,.143,s*.127,.328,.282,.019,0xb0a18a,'wood')
      for(let i=0;i<6;i++){
        box(b,0,.035+i*.043,s*.141,.332,.007,.012,0x8d806a,'wood')
        box(b,s*.191,.035+i*.043,0,.008,.007,.28,0x8d806a,'wood')
      }
      box(b,s*.176,.31,0,.037,.047,.286,0x82705a,'wood',.012)
    }
    box(b,0,.31,-.137,.377,.043,.025,0x82705a,'wood',.012)
    box(b,0,.022,0,.333,.042,.245,0x847661,'wood')
    pack(b)
    const load=linen(g);load.position.y=.323
    load.rotation.y=.06
    for(let j=0;j<3;j++){
      const roll=cylinder(load,-.088+j*.087,.096,.018,.042,.042,.184,[0xb58165,0x587775,0xd9c4a0][j],'fabric',18)
      roll.rotation.x=Math.PI/2;roll.material=roll.material.clone()
    }
    stations[key]={g,load}
    bind(rim,key+'-basket',()=>{if(!carry.isHeld(item)&&(location===key||stored.has(key)))take(key);else if(place(key)){ctx.say(fabric==='dry'?'把干净衣物放入衣篮。':'衣物放入衣篮。')}},[.035,.164,.273],()=>true,2)
    ctx.cuboid(x,y+.164,z,.39,.328,.303,{blocksSight:false})
  }
  basket('lower',18.49,.094,-4.12)
  basket('upper',-.29,3.336,-1.77)
  const segments=[[0,.041,'h'],[-.022,.020,'v'],[.022,.020,'v'],[0,0,'h'],[-.022,-.020,'v'],[.022,-.020,'v'],[0,-.041,'h']]
  const patterns=['012456','25','02346','02356','1235','01356','013456','025','0123456','012356']
  function digital(p,x,y,z){
    const g=group(p,x,y,z);g.rotation.y=-Math.PI/2
    const marks=[]
    for(let i=0;i<2;i++){const a=[];for(const [j,k,s] of segments){
      const m=box(g,(i-.5)*.065+j,k,.004,s==='h'?.039:.007,s==='v'?.034:.006,.004,0xffffff,'emissive')
      m.material=m.material.clone();a.push(m)
    }marks.push(a)}
    let last=-1
    return n=>{let v=Math.ceil(Math.max(0,n));if(v===last)return;last=v;let a=String(Math.min(99,v)).padStart(2,'0')
      for(let i=0;i<2;i++)for(let j=0;j<7;j++)marks[i][j].material.color.setHex(patterns[Number(a[i])].includes(String(j))?0x9be9d0:0x2e403c)
    }
  }
  function machine(key,z,index){
    const groupRoot=group(root,front,centerY,z,'r8-'+key)
    const h=.92,d=.78,depth=.78
    const shell=group(groupRoot),drum=group(groupRoot,.25,0,0,'r8-'+key+'-drum')
    // Shell is a casing around an actually empty drum cavity.
    for(const s of [-1,1])box(shell,depth/2,0,s*(d/2-.022),depth,.92,.043,W.ivory,'ceramic',.01)
    for(const s of [-1,1])box(shell,depth/2,s*(h/2-.024),0,depth,.047,d,W.ivory,'ceramic',.012)
    box(shell,depth-.028,0,0,.051,h-.08,d-.075,0x908f87,'metal')
    const face=new T.Shape()
    const w=d/2,hh=h/2,r=.018
    face.moveTo(-w+r,-hh);face.lineTo(w-r,-hh);face.quadraticCurveTo(w,-hh,w,-hh+r)
    face.lineTo(w,hh-r);face.quadraticCurveTo(w,hh,w-r,hh)
    face.lineTo(-w+r,hh);face.quadraticCurveTo(-w,hh,-w,hh-r)
    face.lineTo(-w,-hh+r);face.quadraticCurveTo(-w,-hh,-w+r,-hh)
    const bore=new T.Path();bore.absarc(0,0,.291,0,Math.PI*2,true);face.holes.push(bore)
    let frontFace=f.mesh(shell,new T.ShapeGeometry(face,32).rotateY(-Math.PI/2),W.ivory,-.005,0,0,'ceramic')
    frontFace.material=frontFace.material.clone();frontFace.material.side=T.DoubleSide;frontFace.userData.keep=true
    const radii=[[.258,.306,0x7f8178],[.242,.258,0x414944],[.305,.324,W.ivory]]
    for(const [inner,outer,c] of radii)f.mesh(shell,new T.RingGeometry(inner,outer,48).rotateY(-Math.PI/2),c,-.016,0,0,'metal')
    const innerDrum=f.mesh(drum,new T.CylinderGeometry(.237,.237,.368,40,1,true).rotateZ(Math.PI/2),0x818d89,0,0,0,'metal')
    innerDrum.material=innerDrum.material.clone();innerDrum.material.side=T.DoubleSide;innerDrum.userData.keep=true
    let back=f.mesh(drum,new T.CircleGeometry(.237,40).rotateY(-Math.PI/2),0x66716d,.18,0,0,'metal')
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8
      for(let j=0;j<3;j++){
        oval(drum,-.13+j*.12,.232*Math.sin(a),.232*Math.cos(a),.010,.010,.010,0x414d4a,'metal')
      }
    }
    for(let j=0;j<3;j++){
      const a=j*2.094
      const vane=box(drum,0,.206*Math.sin(a),.206*Math.cos(a),.31,.041,.046,W.brass,'metal',.013)
      vane.rotation.x=-a
    }
    const occupy=group(drum,0,-.055,0);const load=linen(occupy);load.rotation.y=Math.PI/2
    pack(drum);pack(shell)
    const door=group(groupRoot,-.047,0,.296,'r8-'+key+'-door-hinge')
    const rim=group(door,0,0,-.296)
    const ring=band(rim,0,0,0,.281,.027,0x7e877e);ring.rotation.y=-Math.PI/2
    const gasket=band(rim,.021,0,0,.243,.025,W.ink);gasket.rotation.y=-Math.PI/2
    const glass=water(rim,new T.SphereGeometry(.222,28,16,0,Math.PI,0,Math.PI).scale(.23,1,1).rotateY(Math.PI/2),-.012,0,0,.28)
    glass.material.color.setHex(0x788e96)
    for(const y of [-.091,.091])box(door,.027,y,0,.066,.043,.051,W.iron,'metal',.006)
    const handle=box(rim,-.063,0,-.265,.048,.114,.052,W.brass,'metal',.012)
    const panel=group(groupRoot,-.038,.376,0)
    box(panel,0,0,0,.045,.137,.697,0x6d756e,'metal',.008)
    box(panel,-.03,.005,.06,.012,.102,.252,W.ink)
    const display=digital(panel,-.04,.006,.056)
    ctx.sign?.(index?'乾燥 / DRY':'洗濯 / WASH',front-.063,.958,z-.048,.315,.043,{yaw:-Math.PI/2,bg:'#6d756e',fg:'#f2e6ce'})
    ctx.sign?.('启 / 暂停',front-.069,.843,z+.237,.087,.023,{yaw:-Math.PI/2,bg:'#b89b69',fg:'#222b2a'})
    const control=f.mesh(panel,new T.CylinderGeometry(.055,.055,.047,24).rotateZ(Math.PI/2),W.ivory,-.048,0,-.23,'ceramic')
    const start=box(panel,-.036,-.017,.237,.023,.070,.076,W.brass,'metal',.01)
    const led=box(panel,-.05,.032,.234,.009,.016,.054,0xffffff,'emissive');led.material=led.material.clone()
    let opened=0,target=0,mode='idle',remain=0,announced=false,blocked=false
    // The original machine footprints survive as body collision; these two
    // local stops test swing occupancy without a false 2F barrier.
    function sweepOccupied(){
      return p&&p.y<2.35&&p.y>.01&&p.x>front-.69&&p.x<front+.12&&p.z>z-.38&&p.z<z+.55
    }
    function toggleDoor(){
      if(mode==='running'){ctx.say('运行时舱门已锁定；先暂停。');return}
      target=target?0:1
      sound.play('click');ctx.say(target?'舱门向外旋开。':'合上舱门。')
    }
    function startStop(){
      if(mode==='running'){mode='paused';ctx.say('已暂停，等滚筒停止后可开舱。');sound.play('click');return}
      if(opened>.02||target!==0){ctx.say('请先关闭舱门。');return}
      if(location!==key){ctx.say('请先放入衣物。');return}
      if(key==='washer'&&fabric!=='dirty'||key==='dryer'&&fabric!=='wet'){ctx.say(key==='washer'?'这批衣物已洗净。':'请先清洗衣物，再烘干。');return}
      if(mode!=='paused'||remain<=0)remain=index?14:18
      mode='running';announced=false;ctx.say(key==='washer'?'启动洗衣程序。':'开始柔和烘干。');sound.play('water')
    }
    function loadDoor(){
      if(opened<.82||mode==='running'){ctx.say('先将机器暂停并完全打开舱门。');return}
      if(location===key){
        if(take(key)){mode='idle';remain=0;announced=false}return
      }
      if(key==='dryer'&&fabric!=='wet'){ctx.say('烘干机只接收已经洗净的湿衣。');return}
      if(key==='washer'&&fabric!=='dirty'){ctx.say('此件衣物无需再洗。');return}
      if(place(key)){mode='idle';remain=0;ctx.say('衣物已放入滚筒。请关门后按启动。')}
    }
    bind(handle,key+'-handle',toggleDoor,[.055,.087,.04],()=>true,2.45)
    bind(ring,key+'-rim',toggleDoor,[.03,.04,.04],()=>opened<.09,2.35)
    const cavity=f.mesh(groupRoot,new T.RingGeometry(.208,.249,48).rotateY(-Math.PI/2),0x46524d,-.032,0,0,'metal')
    // The actual dark rubber mouth is a single selectable surface. Its
    // local tolerant opening includes the inside of the ring (a click on
    // the visible bundle/drum interior is a click on this same cavity).
    // No target is offered through the closed hatch or from the rear.
    bind(cavity,key+'-drum',loadDoor,[.062,.019,.019],()=>opened>.82&&mode!=='running'&&!!p&&p.y<2.35&&p.x<front-.025,2.55)
    bind(start,key+'-start',startStop,[.036,.045,.03])
    bind(control,key+'-program',startStop,[.03,.042,.038])
    machines.push({key,occupied:occupy,update(dt){
      if(Math.abs(opened-target)>1e-7){
        // Stop a closing motion if feet are in the swept area; opening
        // remains limited while a player is in front of the moving glass.
        if(sweepOccupied()){
          if(!target){target=1;ctx.say('舱门前有人，已停止合门。');blocked=true}
          else if(!blocked){ctx.say('退离舱门的摆动区域，门会继续开启。');blocked=true}
        }else {blocked=false;opened=clamp(opened+Math.sign(target-opened)*dt*1.9)}
      }
      door.rotation.y=smooth(opened)*1.80
      if(mode==='running'){
        remain=Math.max(0,remain-dt)
        const t=(index?14:18)-remain
        drum.rotation.x+=dt*(index?2.4:2.9*Math.sin(t*.63))
        if(!remain){mode='done';fabric=index?'dry':'wet';set();announced=false}
      }
      if(mode==='done'&&!announced&&p&&p.y<2.3&&p.x>17&&Math.hypot(p.x-front,p.z-z)<4){announced=true;sound.play('end');ctx.say(index?'烘干完成，开舱取出衣物。':'清洗完成，取出湿衣送入烘干机。')}
      display(remain);led.material.color.setHex(mode==='running'?0x83d1a6:mode==='done'?0xeacb81:mode==='paused'?0xc68f58:0x414f4a)
    },report:()=>({mode,remain,opened,target,occupied:location===key})})
  }
  machine('washer',-3.86,0);machine('dryer',-3.03,1)
  set()
  return {update(player,dt){p=player;for(const m of machines)m.update(dt)},report:()=>({location,fabric,stored:Object.fromEntries(stored),hand:carry.isHeld(item),machines:Object.fromEntries(machines.map(m=>[m.key,m.report()]))})}
}
