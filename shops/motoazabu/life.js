// R8 replaces the old compressed privacy panels, fake bath disc and
// permanently occupied washer fronts. R6 still owns the kitchen's cups.
import * as T from 'three'
import {wetKit,W,clamp,smooth,privacyDoors,wetSound} from './wet-controls.js'
import {laundry} from './wet-machines.js'
export const WET_DEFAULTS={mainVanity:true,upperVanity:true}
export function living(ctx,settings,change,carry){
  const f=wetKit(ctx),{group,box,cylinder,oval,band,tube,water,pack,bind}=f
  const lod=new T.LOD();lod.name='r8-wet-lod';lod.position.set(8,2,-2.6);ctx.root.add(lod)
  const root=group(null,-8,-2,2.6,'r8-wet-near');lod.addLevel(root,0);lod.addLevel(group(null),37,.12)
  const doors=privacyDoors(ctx,f,root),sound=wetSound(ctx)
  const clothes=laundry(ctx,f,root,carry,sound)
  const glaze=ctx.root.getObjectByName('wc-glaze')?.material,roll=ctx.root.getObjectByName('wc-paper')?.material
  const toilets=[],basins=[],showers=[],mirrors=[]
  let player=null,phase=0
  function toilet(id,x,y,z,s){
    const unit=group(root,x,y,z,'r8-'+id+'-wc')
    const top=group(unit,0,.499,-s*.174,'r8-'+id+'-lid-hinge')
    // Real hinged cover has the same footprint as its seat when closed.
    // D-shaped porcelain cover. The flat hinge line clears the cistern.
    const outline=new T.Shape()
    outline.moveTo(-.141,0)
    outline.bezierCurveTo(-.21,0,-.215,.076,-.215,.184)
    outline.bezierCurveTo(-.215,.355,-.131,.482,0,.482)
    outline.bezierCurveTo(.131,.482,.215,.355,.215,.184)
    outline.bezierCurveTo(.215,.076,.21,0,.141,0)
    outline.closePath()
    const shell=new T.ExtrudeGeometry(outline,{depth:.018,bevelThickness:.009,bevelSize:.007,bevelSegments:4,curveSegments:16})
    shell.translate(0,0,-.009).rotateX(s*Math.PI/2)
    const lid=f.mesh(top,shell,0xd5d1c7,0,0,0,'ceramic')
    for(const u of [-1,1]){
      box(top,u*.129,-.032,s*.355,.033,.028,.042,0x939a90,'rubber',.004)
      const k=band(unit,u*.138,.493,-s*.174,.021,.007,W.brass);k.rotation.y=Math.PI/2
    }
    const seat=f.mesh(unit,new T.RingGeometry(.69,1,48).scale(.221,.312,1).rotateX(-Math.PI/2),0xd5d1c7,0,.453,0,'ceramic')
    if(glaze)seat.material=lid.material=glaze
    let openness=1,want=1,flushing=0,tissue=0
    bind(lid,id+'-lid',()=>{if(ctx.resting){ctx.say('起身后再合盖。');return}want=want?0:1;sound.play('click');ctx.say(want?'打开马桶盖。':'盖上马桶盖。')},[.02,.04,.025])
    bind(seat,id+'-seat',()=>{
      if(!want||openness<.97){ctx.say('先打开马桶盖。');return}
      if(carry.current){ctx.say('先将手中物品放好。');return}
      ctx.rest([x,y+1.19,z+s*.075],[x,y+1.12,z+s*1.05])
    },[.013,.035,.018],()=>want===1&&openness>.93,2.2)
    const flush=box(unit,.311,.926,-s*.347,.136,.089,.054,W.brass,'metal',.007)
    box(unit,.311,.926,-s*.347,.164,.125,.032,W.ink,'metal')
    bind(flush,id+'-flush',()=>{if(flushing<=0){flushing=1.86;sound.play('flush');ctx.say('冲水中。')}},[.045,.06,.045])
    const rings=[]
    for(let i=0;i<3;i++){
      const r=band(unit,0,.237,0,.084,.003,0xcce5e0,'metal');r.rotation.x=-Math.PI/2;r.material=r.material.clone();r.material.transparent=true;r.material.opacity=.65;r.material.depthWrite=false;r.visible=false;rings.push(r)
    }
    // A curved perforated sheet folds away at the tear line, leaving a short fresh end.
    const paper=group(unit,-.284,.718,s*.413)
    const page=new T.PlaneGeometry(.121,.106,10,12)
    const points=page.attributes.position
    for(let i=0;i<points.count;i++){
      const u=points.getX(i),v=.053-points.getY(i)
      points.setXYZ(i,.012*(1-Math.cos(v*19))+.002*Math.sin(99*u)*v*9,-v,u)
    }
    page.computeVertexNormals()
    const sheet=f.mesh(paper,page,0xe4dece,0,0,0,'fabric')
    if(roll)sheet.material=roll
    for(let i=-4;i<=4;i++)box(paper,.003,-.031,i*.013,.001,.0015,.006,0xbab09c,'fabric')
    bind(sheet,id+'-paper',()=>{
      if(carry.current){ctx.say('先放回手中的物品。');return}
      if(tissue<=0){tissue=.9;ctx.say('沿虚线取下一张卫生纸。');sound.play('click')}
    },[.05,.08,.04],()=>true,1.95)
    toilets.push({id,step(dt){
      openness=clamp(openness+Math.sign(want-openness)*dt*2.15)
      top.rotation.x=-s*1.57*smooth(openness)
      if(flushing>0)flushing=Math.max(0,flushing-dt)
      rings.forEach((r,i)=>{let t=((1-flushing/1.86)*1.9+i/3)%1;r.visible=flushing>0;r.scale.setScalar(.25+t*.86);r.scale.y*=1.37;r.material.opacity=(1-t)*.56})
      tissue=Math.max(0,tissue-dt);const t=1-tissue/.9
      paper.rotation.z=t<.56?.92*Math.sin(Math.PI*t/.56):0
      paper.scale.y=t<.35?1:t<.56?1-.72*smooth((t-.35)/.21):.28+.72*smooth((t-.56)/.44)
    },report:()=>({openness,want,flushing,tissue})})
  }
  toilet('guest',-1.872,.089,-3.565,1)
  toilet('suite',18.653,.094,-.193,-1)
  toilet('upper',-1.57,3.336,.40,-1)

  function stream(x,y,z,h,p=root){
    const g=group(p,x,y,z)
    const q=water(g,new T.CylinderGeometry(.006,.010,h,10),0,-h/2,0,.62)
    const white=water(g,new T.CylinderGeometry(.002,.004,h*.98,5),.002,-h*.49,0,.42)
    const r=band(g,0,-h+.007,0,.043,.002,0xd2e9e3,'metal');r.rotation.x=-Math.PI/2;r.material=r.material.clone();r.material.transparent=true;r.material.opacity=.64;r.material.depthWrite=false
    return {g,q,white,r,animate(on,t){g.visible=on;if(on){r.scale.setScalar(.55+(t*2.3%1)*.7);r.material.opacity=.6*(1-t*2.3%1)}}}
  }
  function hand(g,x,y,z,a){
    const p=group(g,x,y,z);p.rotation.y=a
    oval(p,0,0,.016,.037,.015,.069,0xbe957b)
    for(let i=0;i<4;i++)oval(p,-.025+i*.016,.004,-.041,.008,.009,.042,0xc6a087)
    oval(p,.03,.004,.018,.012,.012,.033,0xb18a73)
    box(p,0,-.012,.090,.081,.059,.062,0x739188,'fabric',.019)
    pack(p);return p
  }
  function tap(id,x,y,z,endY,key,lx,ly,lz,orient=0,canWash=true){
    const sink=group(root,x,y,z,'r8-'+id+'-wash-station')
    const s=stream(0,0,0,y-endY,sink)
    let running=0,wash=0,soap=0
    const lever=box(sink,-.055,-.085,-.024,.083,.035,.063,W.brass,'metal',.009)
    const turn=()=>{if(running){running=wash=0;ctx.say('龙头已关好。')}else{running=8;sound.play('water');ctx.say('打开龙头，点手盆或皂液泵洗手。')}}
    bind(lever,id+'-tap',turn,[.035,.032,.035],()=>true,2)
    const drain=band(sink,0,endY-y+.008,0,.025,.005,W.iron);drain.rotation.x=-Math.PI/2
    for(let i=0;i<5;i++)box(sink,-.016+i*.008,endY-y+.008,0,.002,.003,.032,0x828b85,'metal')
    const handRig=group(sink,0,-Math.min(.17,(y-endY)*.63),0,'r8-'+id+'-wash-hands');handRig.rotation.y=orient
    const hands=[hand(handRig,-.037,0,.02,.33),hand(handRig,.037,.022,.018,-.38)]
    const foam=group(handRig)
    for(let i=0;i<9;i++)oval(foam,.033*Math.cos(i*2.4),.03+.012*Math.sin(i),.029*Math.sin(i*2.4),.011,.009,.011,0xf2f3df)
    pack(foam)
    const washStart=()=>{
      if(!canWash){turn();return}
      if(carry.current||ctx.resting){ctx.say('请先空手站好。');return}
      wash=2.9;running=Math.max(4,running);soap=1;sound.play('water');ctx.say('搓洗双手，清水冲去泡沫。')
    }
    if(canWash){
      bind(drain,id+'-hands',washStart,[.105,.028,.095],()=>true,1.95)
      const pump=group(sink,.225,-.14,.058)
      cylinder(pump,0,.04,0,.033,.038,.113,0x819b91,'ceramic')
      cylinder(pump,0,.112,0,.021,.021,.025,W.ivory,'ceramic')
      const press=box(pump,.014,.132,0,.058,.016,.034,W.brass,'metal',.005)
      bind(press,id+'-soap',washStart,[.046,.045,.045],()=>true,2)
      pack(pump)
    }
    if(key){
      const m=group(root,lx,ly,lz)
      m.rotation.y=orient
      const button=box(m,0,0,0,.072,.104,.037,W.brass,'metal',.006)
      bind(button,id+'-mirror-light',()=>{change(key,!settings[key]);ctx.say(settings[key]?'镜前灯亮了。':'镜前灯关闭。')},[.045,.05,.021],()=>true,2.45)
      const strip=box(m,0,.143,0,.067,.018,.035,0xffffff,'emissive');strip.material=strip.material.clone()
      mirrors.push({key,strip})
    }
    handRig.visible=false;s.g.visible=false
    basins.push({id,step(dt,t){
      running=Math.max(0,running-dt);wash=Math.max(0,wash-dt);soap=Math.max(0,soap-dt*.43)
      s.animate(running>0,t);handRig.visible=wash>0&&running>0;foam.visible=soap>.15
      if(wash>0){hands[0].rotation.z=.24*Math.sin(t*11);hands[1].rotation.z=-hands[0].rotation.z;hands[1].position.z=.023+.03*Math.sin(t*9)}
    },report:()=>({running,wash})})
  }
  tap('guest',-1.747,1.115,-2.177,.892,'vanity',-1.044,1.19,-1.991,Math.PI)
  tap('upper',-1.81,4.392,-1.44,4.188,'upperVanity',-1.98,4.43,-.95,Math.PI/2)
  tap('main-left',19,1.21,-5.036,.984,'mainVanity',18.33,1.5,-5.38)
  tap('main-right',20.35,1.21,-5.036,.984)
  // Original kitchen faucet tap gameplay is retained independently of R6.
  tap('kitchen-left',4.845,1.296,-5.097,.956,null,0,0,0,0,false)
  tap('kitchen-right',5.44,1.296,-5.097,.956,null,0,0,0,0,false)
  // Individual warm mirror lamps in the master suite and upstairs.
  for(const [key,x,y,z,w,angle] of [['mainVanity',19.69,2.342,-5.309,2.66,0],['mainVanity',19.69,1.255,-5.309,2.66,0],['upperVanity',-1.974,5.522,-1.44,.88,Math.PI/2]]){
    const g=group(root,x,y,z);g.rotation.y=angle
    const lamp=box(g,0,0,0,w,.042,.057,0xffffff,'emissive',.008);lamp.material=lamp.material.clone();mirrors.push({key,strip:lamp})
  }

  // Fillable elliptical bath following actual ceramic cross section. No
  // floating opaque cylinder: thin transparent mesh, radius follows bowl,
  // a meniscus ring and a dynamic wave cap.
  const tub=group(root,20.618,.094,-1.008,'r8-soaking-tub')
  const n=52,rows=7,verts=[],inds=[]
  for(let r=0;r<=rows;r++)for(let i=0;i<=n;i++){
    const a=i/n*2*Math.PI,f=r/rows;verts.push(Math.cos(a)*f,0,Math.sin(a)*f)
    if(r<rows&&i<n){const q=r*(n+1)+i;inds.push(q,q+n+1,q+1,q+1,q+n+1,q+n+2)}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(inds);geo.computeVertexNormals()
  const surface=water(tub,geo,0,0,0,.42);surface.material.color.setHex(0x82b8b6)
  const rim=band(tub,0,0,0,1,.004,0xd7e6da,'metal');rim.rotation.x=-Math.PI/2;rim.material=rim.material.clone();rim.material.transparent=true;rim.material.opacity=.55;rim.material.depthWrite=false
  const source=stream(-.261,.762,-.721,.42,tub)
  const vapor=group(tub)
  const mist=new Uint8Array(32*64*4)
  for(let j=0;j<64;j++)for(let i=0;i<32;i++){
    const x=i/31*2-1,y=j/63*2-1,u=x+.15*Math.sin(8*y),f=Math.max(0,1-u*u-y*y)
    const k=(j*32+i)*4;mist[k]=mist[k+1]=mist[k+2]=245;mist[k+3]=Math.round(255*f*f*f)
  }
  const mistMap=new T.DataTexture(mist,32,64,T.RGBAFormat);mistMap.needsUpdate=true;mistMap.magFilter=T.LinearFilter;mistMap.minFilter=T.LinearFilter
  for(let i=0;i<8;i++){const s=new T.Sprite(new T.SpriteMaterial({map:mistMap,color:0xffffff,transparent:true,opacity:.12,depthWrite:false}));vapor.add(s)}
  ctx.onDispose?.(()=>mistMap.dispose())
  const waveRings=[]
  for(let i=0;i<3;i++){const r=band(tub,-.2,0,-.56,.082,.0017,0xe3e9e2,'metal');r.rotation.x=-Math.PI/2;r.material=r.material.clone();r.material.transparent=true;r.material.depthWrite=false;waveRings.push(r)}
  let amount=0,mode='idle'
  const command=()=>{
    if(mode==='fill'){mode='idle';ctx.say('已停止注水。');return}
    if(amount>=.999){ctx.say('浴缸已盛满。需要放水请点排水钮。');return}
    mode='fill';sound.play('water');ctx.say('放入温水，水面会缓慢升高。')
  }
  const fillKey=box(tub,-.508,.58,-.468,.073,.032,.102,W.brass,'metal',.009)
  bind(fillKey,'bath-fill',command,[.048,.05,.05],()=>true,2.25)
  const filler=box(root,20.28,.781,-2.099,.105,.038,.074,W.brass,'metal',.007)
  bind(filler,'bath-faucet',command,[.045,.055,.07],()=>true,2)
  const drainKey=box(tub,-.509,.58,-.291,.065,.033,.081,W.iron,'metal',.007)
  bind(drainKey,'bath-drain',()=>{
    if(ctx.resting){ctx.say('先从浴缸起身。');return}
    if(amount<=.001){ctx.say('浴缸已经排空。');return}
    mode=mode==='drain'?'idle':'drain';if(mode==='drain')sound.play('water');ctx.say(mode==='drain'?'打开排水口，水位下降。':'排水暂停。')
  },[.04,.05,.04])
  // Woven towel follows the rim and falls over the outside of the tub.
  const cloth=new T.PlaneGeometry(1,1,22,32),a=cloth.attributes.position
  for(let i=0;i<a.count;i++){
    const u=a.getX(i),v=.5-a.getY(i),z=.46+.30*u
    const x=-.56*Math.sqrt(1-(z/1.034)**2),fold=Math.sin(u*23+v)*.005+.003*Math.cos(39*u)
    const t=Math.min(1,v/.42),bend=t*Math.PI/2
    a.setXYZ(i,x+.051*(1-t)**2-.026*Math.sin(bend)-fold,.585-.034*(1-Math.cos(bend))-.34*Math.max(0,v-.42)+fold,z)
  }
  cloth.computeVertexNormals()
  const restEdge=f.mesh(tub,cloth,0x819994,0,0,0,'fabric')
  restEdge.material=restEdge.material.clone();restEdge.material.side=T.DoubleSide
  for(const row of [28,30]){
    const path=[]
    for(let k=0;k<23;k++){const j=row*23+k;path.push([a.getX(j)-.002,a.getY(j),a.getZ(j)])}
    f.tube(tub,path,.002,0xd1c5a6,'fabric',24)
  }
  bind(restEdge,'bath-rest',()=>{
    if(carry.current){ctx.say('先把手中的物品放好。');return}
    if(amount<.28){ctx.say('水量不足，先打开浴缸注水。');return}
    if(mode==='drain'){ctx.say('先关闭排水口。');return}
    if(ctx.rest([20.52,.91,-.543],[20.62,.98,-1.63]))ctx.say('坐进温水里，按 Q 或移动可以起身。')
  },[.05,.055,.055],()=>true,2.35)
  // Bath wash area and floor drainage: grate openings cast fine shadows.
  for(const [x,y,z] of [[19.60,.101,-1.63],[-.43,3.468,.33]]){
    const g=group(root,x,y,z);box(g,0,0,0,.168,.016,.168,W.iron,'metal')
    for(let i=0;i<7;i++)box(g,-.066+i*.022,.012,0,.012,.008,.139,W.brass,'metal')
    pack(g)
  }
  function shower(id,x,y,z,landingY,control){
    const g=group(root,x,y,z,'r8-'+id+'-shower')
    let on=false,remain=0
    // The existing engine regression identifies live shower geometry by this
    // semantic group; keep the actual moving jets and splash together.
    const spray=group(g,0,0,0,'spray'),jets=[]
    const upper=id==='upper',tilt=upper?.36:0
    const droplets=new T.BufferGeometry()
    const positions=new T.BufferAttribute(new Float32Array(24*9*3),3).setUsage(T.DynamicDrawUsage)
    droplets.setAttribute('position',positions)
    const mist=new T.Points(droplets,new T.PointsMaterial({color:0xd6f3ff,size:.009,transparent:true,opacity:.58,depthWrite:false}))
    mist.frustumCulled=false;spray.add(mist)
    for(let i=0;i<24;i++){
      const a=i*2.39996,r=.098*Math.sqrt((i+.5)/24),u=r*Math.cos(a),v=r*Math.sin(a)
      const start=new T.Vector3(u,-v*Math.sin(tilt),v*Math.cos(tilt))
      const vy=3.15+.2*Math.sin(i*5),vx=u*4.7,vz=upper?-1.28+v*4.3:1.03+v*3.6
      const arc=(time,out)=>out.set(start.x+vx*time,start.y-vy*time-4.905*time*time,start.z+vz*time)
      const flight=h=>(Math.sqrt(vy*vy+19.62*(h+start.y))-vy)/9.81
      const path=Array.from({length:9},(_,k)=>arc(.185*k/8,new T.Vector3()))
      const jet=water(spray,new T.TubeGeometry(new T.CatmullRomCurve3(path),8,.0018,4,false),0,0,0,.34)
      jets.push({arc,flight,jet})
    }
    const drop=new T.Vector3()
    const splash=band(spray,0,landingY-y+.013,0,.096,.003,0xc9e1db);splash.rotation.x=-Math.PI/2;splash.material=splash.material.clone();splash.material.transparent=true;splash.material.depthWrite=false
    const faucet=box(root,...control,.235,.067,.084,W.brass,'metal',.014)
    bind(faucet,id+'-shower-control',()=>{on=!on;remain=on?18:0;if(on)sound.play('water');ctx.say(on?'花洒已打开。':'花洒已关闭。')},[.05,.04,.048],()=>true,2.55)
    g.visible=false
    showers.push({id,step(dt,t,bathY){
      remain=Math.max(0,remain-dt);if(!remain)on=false
      g.visible=on
      if(on){
        const length=id==='main'?y-bathY:y-landingY
        for(let i=0;i<jets.length;i++){
          const {arc,flight,jet}=jets[i],end=flight(length)
          jet.material.opacity=.31+.075*Math.sin(t*16+i)
          for(let j=0;j<9;j++){
            const q=(t/end+(j+.22*Math.sin(j*23+i))/9+i*.38197)%1
            arc(.14+q*(end-.14),drop)
            positions.setXYZ(i*9+j,drop.x+.009*q*Math.cos(j+t*16),drop.y,drop.z+.008*q*Math.sin(i+t*12))
          }
        }
        positions.needsUpdate=true
        splash.position.set(0,-length+.012,(upper?-1.28:1.03)*jets[0].flight(length))
        splash.scale.setScalar(.7+(t*2.2%1)*.62);splash.material.opacity=.54*(1-t*2.2%1)
      }
    },report:()=>({on,remain})})
  }
  shower('main',20.626,2.145,-1.893,.202,[20.61,1.005,-2.176])
  shower('upper',-.43,5.466,.351,3.468,[-.43,4.275,.655])
  function bathDraw(){
    const h=.109+amount*.384,ratio=(h<=.181?.71+(h-.108)/.073*.096:.806+(h-.181)/(.57-.181)*.074)
    surface.position.y=h;surface.scale.set(.56*ratio,1,1.034*ratio);surface.visible=amount>.015
    rim.position.y=h+.003;rim.scale.set(.56*ratio,1.034*ratio,1);rim.visible=surface.visible
    const p=geo.attributes.position
    if(player&&player.y<2.4&&Math.hypot(player.x-20.618,player.z+1.008)<6){for(let i=0;i<p.count;i++){let x=verts[i*3],z=verts[i*3+2],r=Math.hypot(x,z)
      p.setY(i,(.003*Math.sin(14*r-phase*4)+.002*Math.sin(x*16+z*8+phase*2))*(1-r*r))}
    p.needsUpdate=true;geo.computeVertexNormals()}
    const len=.762-h
    source.g.visible=mode==='fill';source.q.scale.y=source.white.scale.y=len/.42;source.q.position.y=source.white.position.y=-len/2;source.r.position.y=-len+.012
    source.r.scale.setScalar(.75+.42*((phase*2)%1))
    vapor.visible=amount>.35
    vapor.children.forEach((o,i)=>{const q=(phase*.21+i/8)%1;o.position.set(.2*Math.sin(i*2.4+q),h+q*.46,(i%3-1)*.37);o.scale.set(.13+q*.21,.19+q*.36,1);o.material.opacity=.18*Math.sin(Math.PI*q)*amount})
    waveRings.forEach((o,i)=>{const q=(phase*.7+i/3)%1;o.visible=mode==='fill'&&amount>.04;o.position.y=h+.006;o.scale.set(.42+q*2.0,.42+q*2.0,1);o.material.opacity=.40*(1-q)})
    return h+.094
  }
  bathDraw()
  return {update(p,dt,resting,view,muted){
    player=p;phase=(phase+Math.max(0,dt))%10000
    sound.enable(!!p&&!muted&&(p.x>18||p.x<-.6))
    doors.update(p,dt)
    toilets.forEach(q=>q.step(dt))
    basins.forEach(q=>q.step(dt,phase))
    mirrors.forEach(({key,strip})=>strip.material.color.setHex(settings[key]===false?0x393b38:0xffe7be))
    if(mode==='fill'){amount=clamp(amount+dt*.137);if(amount===1){mode='idle';ctx.say('浴缸已注满。')}}
    if(mode==='drain'){amount=clamp(amount-dt*.195);if(amount===0)mode='idle'}
    // Geometry edits only while the water actually changes or the avatar
    // is nearby. The program continues with the same session inventory.
    const bathY=(surface.visible||mode!=='idle')?bathDraw():.203
    showers.forEach(q=>q.step(dt,phase,bathY))
    clothes.update(p,dt)
  },report:()=>({doors:doors.report(),toilets:Object.fromEntries(toilets.map(q=>[q.id,q.report()])),basins:Object.fromEntries(basins.map(q=>[q.id,q.report()])),showers:Object.fromEntries(showers.map(q=>[q.id,q.report()])),bath:{amount,mode},laundry:clothes.report()})}
}
