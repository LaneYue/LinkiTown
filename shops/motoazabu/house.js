import {wetRooms} from './wet.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {bake,makeSurfaces} from './night.js'

// The floor, rails and openings register their solids at the point of construction.
// Only the moving garden door uses a 2D gate. All other geometry is height-aware.
export function house(ctx,settings) {
  const {root}=ctx
  const material=makeSurfaces(ctx.weather,settings,ctx.lighting)
  const metalBatch=ctx.lighting?.finish?'iron':'solid'

  const wall=0xc6c0ba, trim=0xf4efe6, dark=0x312f2d, glass=0x91a6b0, cream=0xf5eddb, stone=0xa29b90, floor=0xd9b386, oak=0xac794e, linen=0xe5d9c4, slate=0x544e48, gold=0xffc689,brass=0xc09863,steel=0xaba9a1,soil=0x4a4536
  let seed=54321
  const rnd=()=>((seed=Math.imul(16807,seed)>>>0)/4294967296), pick=a=>a[Math.floor(rnd()*a.length)]
  const drapes=[]
  const bins=new Map(),doors=[]
  const fixed=new T.Group()
  fixed.name='motoazabu'
  root.add(fixed)
  // Keep structural parts and windows in both views. The kitchen, bedding and
  // detailed vegetation need no draw calls while looking across the town.
  const lod=new T.LOD()
  lod.position.set(8,2.8,-1.75)
  root.add(lod)
  const close=new T.Group(),far=new T.Group()
  close.name='interior'
  far.name='canopy'
  for(const m of [close,far])m.position.copy(lod.position).negate()
  lod.addLevel(close,0)
  lod.addLevel(far,35,.13)
  far.visible=false
  let detail=false,layer
  function level(i){layer=new T.Group();layer.name='L'+i;root.add(layer)}
  const V=(a,b,c)=>new T.Vector3(a,b,c),v=a=>new T.Vector3(...a)
  function family(c){return c===oak||c===floor?'wood':c===slate||c===dark?'iron':c===stone?'stone':c===brass||c===steel?'metal':c===glass?'glass':'plaster'}
  const color=new T.Color()
  function shape(g,x,y,z,c,r=0,kind='matte'){
    if(kind==='matte')kind=family(c)
    if(r)g.rotateY(r);g.translate(x,y,z)
    const p=g.attributes.position,n=g.attributes.normal,N=p.count
    let uv=new Float32Array(N*2),rgb=new Float32Array(N*3)
    color.set(c)
    const ou=rnd(),ov=rnd()
    const wood=kind==='wood', vertical=wood&&(g.parameters?.height>Math.max(g.parameters?.width||0,g.parameters?.depth||0))
    const scale=wood ? .45 : kind==='cloth' ? 2.15 : kind==='rug' ? 2.6 : .87
    for(let i=0;i<N;i++){
      let a=p.getX(i),b=p.getY(i),d=p.getZ(i)
      const ny=Math.abs(n.getY(i)),nx=Math.abs(n.getX(i))
      let s=ny>.6?a:nx>.6?d:a,t=ny>.6?d:b
      if(vertical&&ny<.6)[s,t]=[t,s]
      uv[2*i]=s*scale+ou;uv[2*i+1]=t*scale+ov;color.toArray(rgb,i*3)
    }
    g.setAttribute('uv',new T.BufferAttribute(uv,2))
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    const parent=doors.includes(layer)||drapes.includes(layer)?layer:detail||kind==='rib'?close:fixed
    const group=kind==='light'||kind==='paper'||kind==='rib'?'light':
      kind==='glass'||kind==='silk'||kind==='wood'||kind==='stone'?kind:
      kind==='cloth'||kind==='rug'?'cloth':
      kind==='metal'||kind==='iron'?metalBatch:'solid'
    bake(g,kind)
    const key=parent.name+'_'+group
    if(!bins.has(key))bins.set(key,{parent,geos:[],kind:group})
    bins.get(key).geos.push(g.index?g.toNonIndexed():g)
  }
  const b=(x,y,z,w,h,d,c,r=0,k)=>shape(new T.BoxGeometry(w,h,d,Math.ceil(w/.60),Math.ceil(h/.58),Math.ceil(d/.60)),x,y,z,c,r,k)
  function round(x,y,z,w,h,d,rad,c,kind,ry=0,rx=0,rz=0,seg=1){
    let g=new RoundedBoxGeometry(w,h,d,seg,rad)
    if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz)
    shape(g,x,y,z,c,ry,kind)
  }
  function hit(x,y,z,w,h,d,clear=false){
    ctx.cuboid(x,y,z,w,h,d,clear?{blocksSight:false}:undefined)
  }
  function solid(x,y,z,w,h,d,c,clear=false){
    b(x,y,z,w,h,d,c)
    hit(x,y,z,w,h,d,clear)
  }
  function rect(a,v,e,f,bot,top,c=wall){
    const h=top-bot
    if(c===wall&&f<.84&&v> -5.45&&a> -5.44&&e<7.28)c=0xede6db
    if(h<.23&&c===linen)c=0xf2eadf
    solid((a+e)/2,(bot+top)/2,(v+f)/2,e-a,h,f-v,c)
  }
  const cyl=(x,y,z,r,h,c,k,S=14)=>shape(new T.CylinderGeometry(r,r,h,S),x,y,z,c,0,k)
  const oval=(x,y,z,w,h,d,c,k)=>shape(new T.SphereGeometry(1,14,9).scale(w,h,d),x,y,z,c,0,k)
  const beam=(p,q,r,c,k,t=r,N=9)=>{const a=v(p),vec=v(q).sub(a),m=a.clone().addScaledVector(vec,.5)
    shape(new T.CylinderGeometry(t,r,vec.length(),N,1,true).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),vec.normalize())),m.x,m.y,m.z,c,0,k)}
  function tube(pts,r,c,k='metal',div=18,closed=false){
    const spine=new T.CatmullRomCurve3(pts.map(v),closed)
    shape(new T.TubeGeometry(spine,div,r,6,closed),0,0,0,c,0,k)
  }
  function lathe(x,y,z,pairs,c,kind,sides=24){
    const g=new T.LatheGeometry(pairs.map(([r,h])=>new T.Vector2(r,h)),Math.min(sides,32))
    shape(g,x,y,z,c,0,kind)
  }
  const lamp=(x,y,z,w,h,d)=>b(x,y,z,w,h,d,gold,0,'light')
  function cloth(x,y,z,w,h,d,c,ry=0,rx=0,rz=0,roundness=.12,wrinkle=.006){
    const g=new T.BoxGeometry(w,h,d,9,5,6),p=g.attributes.position
    const cr=Math.min(roundness,h*.46,d*.46,w*.46),q=V(),m=V()
    for(let i=0;i<p.count;i++){
      q.fromBufferAttribute(p,i)
      let u=q.x*2/w,a=q.y*2/h,b=q.z*2/d
      m.set(...[q.x,q.y,q.z].map((t,j)=>Math.sign(t)*Math.min(Math.abs(t),[w,h,d][j]/2-cr)))
      const no=q.sub(m).normalize()
      const fold=wrinkle*(Math.sin(u*17+a*1.5+b*3)*.45+Math.sin(a*8+u*8+b*7)*.45+Math.sin(u*33+b*10+a*1.2)*.27)
      m.addScaledVector(no,cr+fold)
      m.y+=a*(1-u*u)*(1-b*b)*Math.min(.055,h*.16)
      m.z+=b*(1-u*u)*(1-a*a)*Math.min(.043,d*.2)
      p.setXYZ(i,m.x,m.y,m.z)
    }
    g.computeVertexNormals();g.rotateX(rx).rotateZ(rz);shape(g,x,y,z,c,ry,'cloth')
  }
  function grid(nx,ny,fn,c,k){
    let p=[],ix=[]
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      p.push(...fn(i/nx,j/ny))
      if(i<nx&&j<ny){let u=i+j*(nx+1);ix.push(u,u+1,u+1+nx,u+1,u+2+nx,u+1+nx)}
    }
    let g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals()
    shape(g,0,0,0,c,0,k)
  }
  function curtain(a,e,z,y,Y){
    grid(190,4,(u,t)=>[a+u*(e-a),y+t*(Y-y)+.011*Math.cos(u*183)*(1-t),z+.051*Math.sin(u*244+.47*Math.sin(u*29)+.68*t)+.022*Math.cos(u*75+t)],0xf3eddd,'silk')
  }
  function bowCurtain(R,cz,angle){
    grid(215,5,(u,t)=>{const a=(u*2-1)*angle,r=R-.18+.054*Math.sin(266*u+.6*t+.74*Math.sin(u*44));return [4.6+r*Math.sin(a),4.004+t*1.91,cz+r*Math.cos(a)]},0xeee3d0,'silk')
    for(let j=0;j<=4;j++){let a=(j/2-1)*angle;b(4.6+R*Math.sin(a),4.96,cz+R*Math.cos(a),.056,1.91,.09,dark,a)}
  }

  const slot=(x,z,y,width,h,side=false)=>{
    const piece=(u,v,w,t,d,c,k)=>b(x+(side?0:u),v,z+(side?u:0),side?d:w,t,side?w:d,c,0,k)
    piece(0,y,width,h,.036,glass,'glass')
    hit(x,y,z,side ? .09 : width,h,side?width:.09,true)
    for(const s of [-1,1]){piece(s*width/2,y,.07,h,.15,dark);piece(0,y+s*h/2,width+.12,.07,.15,dark)}
    piece(0,y,.025,h,.075,dark)
  }
  function strip(a,e,lo,hi,left,right) {
    rect(a,-5.6,left,-5.46,lo,hi)
    rect(right,-5.6,e,-5.46,lo,hi)
    rect(left,-5.6,right,-5.46,lo,lo+2.02)
    rect(left,-5.6,right,-5.46,lo+2.57,hi)
    slot((left+right)/2,-5.53,lo+2.295,right-left,.55)
    b((left+right)/2,lo+1.987,-5.665,right-left+.18,.065,.171,trim)
  }
  function rear(lo,hi){
    strip(-5.6,7.4,lo,hi,-3.6,1.1)
    b(.9,hi-.065,-5.627,13,.13,.088,trim)
    for(const x of [-5.26,6.91]){
      cyl(x,(lo+hi)/2,-5.718,.053,hi-lo,slate)
      for(const h of [.42,2.39])cyl(x,lo+h,-5.718,.071,.064,stone)
    }
  }
  function front(lo,hi,end,centers) {
    let from=-5.6
    for(const x of centers){
      rect(from,.86,x-.53,1,lo,hi)
      rect(x-.53,.86,x+.53,1,lo,lo+.51)
      rect(x-.53,.86,x+.53,1,lo+2.53,hi)
      slot(x,.935,lo+1.52,1.06,2.02)
      for(let s of [-1,1]){
        b(x+s*.59,lo+1.52,1.035,.095,2.27,.095,trim)
        b(x,lo+1.52+s*1.08,1.045,1.3,.12,.13,trim)
      }
      b(x,lo+1.82,1.02,1.04,.04,.07,dark)
      from=x+.53
    }
    rect(from,.86,end,1,lo,hi)
  }
  function plant(x,y,z,r){
    lathe(x,y,z,[[.001,0],[r*.7,.003],[r*.94,.07],[r,.314],[r-.021,.326],[r-.035,.29],[.002,.28]],0xdcd5c1,'stone')
    cyl(x,y+.299,z,r*.88,.023,soil)
    for(let i=0;i<7;i++){
      let a=i*2.4,h=y+.52+rnd()*.56,tx=x+r*1.6*Math.cos(a),tz=z+r*1.6*Math.sin(a)
      tube([[x,y+.29,z],[x+.053*Math.cos(a),h-.15,z+.053*Math.sin(a)],[tx,h,tz]],.0045,0x4d6242,'twig',6)
      for(let j=0;j<9;j++){
        let q=a+j*1.8,rad=.053+rnd()*.15
        leaf([tx,h,tz],rad,q,.023+rnd()*.126,pick([0x718132,0x768c45,0x4e692b,0x395324]),true)
      }
    }
  }
  function cushion(x,y,z,S,clr,r,tilt=.19){
    cloth(x,y,z,S,S*.85,S*.31,clr,r,tilt,(rnd()-.5)*.22,.077,.011)
  }
  function seat(x,z,y,w){
    hit(x,y+.22,z,w,.44,.856,true)
    const side=y>3?-1:1,N=w>3?3:2
    round(x,y+.163,z,w+.045,.088,.852,.017,oak,'wood')
    for(const i of [-1,1])for(const j of [-1,1])beam([x+i*(w/2-.104),y,z+j*.32],[x+i*(w/2-.145),y+.17,z+j*.298],.023,oak,'wood',.037)
    for(let i=0;i<N;i++){
      const u=x-w/2+(i+.5)*w/N
      cloth(u,y+.313,z,w/N-.025,.213,.862,0xe8e0d0,0,0,0,.066,.0023)
      cloth(u,y+.612,z+side*.32,w/N-.025,.48,.207,0xeee8dc,0,side*.117,0,.073,.0034)
    }
    cushion(x-w*.34,y+.637,z+side*.124,.503,0xb99266,-.12,side*.192)
    cushion(x+w*.34,y+.608,z+side*.086,.443,0x7a8878,.2,side*.28)
    if(w>3)cushion(x+w*.233,y+.652,z+side*.103,.517,0xe8e1d3,.07,side*.19)
  }
  function bed(x,z,Y,w){
    hit(x,Y+.22,z,w+.075,.44,2.08,true)
    round(x,Y+.145,z,w+.082,.203,2.09,.034,oak,'wood')
    round(x,Y+.325,z,w,.217,2.04,.064,cream,'cloth')
    for(let j of [-1,1])cloth(x+j*w*.228,Y+.499,z-.694,w*.435,.158,.507,0xf3eddf,j*.032,-.085,0,.083,.008)
    const W=w+.036
    grid(30,17,(u,v)=>{
      const q=u*2-1,t=v*1.49-.414
      let dr=Math.pow(Math.abs(q),16),end=v**24
      return [x+q*(W*.5+.06)-q*dr*.036,Y+.506+.061*Math.exp(-v*11)-dr*.206-end*.214+.009*Math.cos(t*17+q*5)+.013*Math.sin(q*17+t*3.3)+.014*Math.sin(31*q+Math.sin(t*3)*2)*(.12+Math.abs(q)),z+t-.041*end+.019*Math.sin(q*7)]
    },0xf4f0e7,'cloth')
    grid(24,6,(u,v)=>{let q=u*2-1,d=Math.abs(q)**15;return [x+q*(W/2+.068)-q*d*.022,Y+.562-d*.301+.014*Math.sin(q*19+v)+.007*Math.cos(v*8+q*7),z+.364+v*.443+.017*Math.sin(q*5)]},0x969c87,'rug')
  }
  function globe(x,y,z,r,stretch,top){
    cyl(x,(top+y)/2,z,.0065,top-y,0x393633)
    cyl(x,top-.022,z,.061,.046,0x635744)
    const pale=0xffe8bc
    let pts=[]
    for(let i=0;i<=18;i++){
      let t=.214+2.714*i/18
      pts.push([r*Math.sin(t),-stretch*r*Math.cos(t)])
    }
    lathe(x,y,z,pts,pale,'paper',52)
    for(let i=0;i<=13;i++){
      const a=(i/13-.5)*1.94
      shape(new T.TorusGeometry(r*Math.sqrt(1-a*a),.0019,3,22).rotateX(Math.PI/2),x,y+r*stretch*a,z,0xd7be92,0,'rib')
    }
    cyl(x,y-r*stretch*.93,z,r*.25,.034,pale,'light')
  }
  function cup(x,y,z,r,c){
    lathe(x,y,z,[[0,.003],[r*.61,.003],[r*.65,.012],[r*.85,.016],[r,.081],[r*.917,.081],[r*.877,.066],[0,.059]],c,'ceramic')
    cyl(x,y+.071,z,r*.897,.003,0x583625,'ceramic')
    tube([[x+r*.92,y+.066,z],[x+r*1.451,y+.074,z],[x+r*1.65,y+.043,z],[x+r*.91,y+.019,z]],.0065,c,'ceramic',12)
  }
  function chair(x,z,a){
    hit(x,.427,z,.402,.737,.402,true)
    const local=(u,y,r)=>[x+Math.cos(a)*r-Math.sin(a)*u,y,z+Math.sin(a)*r+Math.cos(a)*u]
    const C=0xb88450
    for(let u of [-1,1])for(let d of [-1,1]){
      beam(local(u*.215,.064,d*.207),local(u*.179,.517,d*.165),.017,C,'wood',.026)
      beam(local(u*.186,.396,d*.175),local(-u*.186,.396,d*.175),.016,C,'wood')
      if(d===1)beam(local(u*.183,.44,.155),local(u*.201,.816,.148),.02,C,'wood',.016)
    }
    const p=local(0,.484,0)
    round(...p,.423,.062,.426,.029,C,'wood',Math.PI*.5-a)
    round(p[0],.529,p[2],.404,.065,.404,.032,0xaca38d,'rug',Math.PI*.5-a)
    const back=[]
    for(let j=-7;j<=7;j++){
      const q=j*.226
      back.push(local(.244*Math.sin(q),.84+.053*Math.cos(q),.194*Math.cos(q)+.025))
    }
    tube(back,.022,C,'wood',30)
    for(let d of [-1,1]){
      tube([local(.035*d,.489,.174),local(.026*d,.701,.212),local(.109*d,.876,.201)],.014,C,'wood',10)
      beam(local(d*.176,.48,-.11),local(d*.238,.839,.03),.017,C,'wood',.012)
    }
    for(let i=-9;i<=9;i++)beam(local(-.167,.438,i*.016),local(.167,.438,i*.016),.0037,0xcdb28a,'rug',.0037,4)
  }
  function dining(){
    hit(4.56,.439,-2.99,1.315,.75,1.315,true)
    const dx=4.56,dz=-2.99
    lathe(dx,.064,dz,[[0,0],[.32,0],[.337,.017],[.332,.036],[.244,.092],[.212,.188],[.20,.48],[.24,.619],[.43,.668],[0,.68]],0xb98553,'wood',54)
    lathe(dx,.064,dz,[[0,.672],[.631,.672],[.69,.703],[.704,.716],[.705,.737],[.69,.747],[0,.747]],0xcfab79,'wood',76)
    for(let i=0;i<4;i++){
      let a=i*1.571+.785
      chair(dx+Math.cos(a)*.938,dz+Math.sin(a)*.938,a)
    }
    globe(dx,1.986,dz,.425,.426,3.12)
    lathe(dx,.812,dz,[[0,0],[.078,0],[.089,.036],[.089,.139],[.078,.172],[.047,.185],[.038,.23],[.038,.257],[.032,.257],[.031,.212]],0x6b7c75,'ceramic')
    for(let i=0;i<6;i++){
      let a=i*2.398,hh=1.16+.269*rnd(),L=rnd()*.195+.102
      let pt=[dx+Math.cos(a)*L,hh,dz+Math.sin(a)*L]
      beam([dx,1.017,dz],pt,.0022,0x525634,'twig')
      for(let j=0;j<6;j++){
        let t=.42+j*.115
        leaf([dx+Math.cos(a)*L*t,1.017+(hh-1.017)*t,dz+Math.sin(a)*L*t],.062+rnd()*.065,a+j*2.49,.038,pick([0x586e36,0x758c49,0x536336]),true)
      }
    }
    lathe(dx-.231,.811,dz+.198,[[.015,.001],[.112,0],[.146,.044],[.15,.054],[.145,.055],[.126,.039],[.075,.011],[0,.01]],0xe3dbc1,'ceramic')
    for(const [x,z] of [[-.244,.26],[-.277,.155],[-.16,.18]])oval(dx+x,.88,dz+z,.056,.053,.056,pick([0xe0a145,0xe9b644,0xd58525]),'fruit')

  }

  level(1)

  // One compact car on the west edge. East facade opens entirely to the garden.
  rect(-5.6,-5.6,7.4,1,0,.06,floor)
  rear(.06,3.12)
  rect(-5.6,-5.46,-5.46,1,.06,3.12)
  rect(-5.46,-3.46,-2.51,-3.32,.06,3.12)
  rect(-2.51,-4.04,-2.37,1,.06,3.12)
  rect(-5.46,.86,-2.51,1,2.43,3.12)
  rect(-2.37,.86,-1,1,.06,3.12)
  rect(-1,.86,1,1,2.62,3.12)
  rect(1,.86,1.83,1,.06,3.12)
  rect(1.83,.86,7.4,1,.06,.53)
  rect(1.83,.86,7.4,1,2.78,3.12)
  slot(4.615,.93,1.655,5.57,2.25)
  const roomLayer=layer
  for(const [a,e] of [[1.85,4.61],[4.61,7.37]]){
    level('curtain'+drapes.length)
    layer.userData.moving=true
    drapes.push(layer)
    curtain(a,e,.772,.504,2.8)
  }
  layer=roomLayer
  for(let i=0;i<6;i++)b(-5.08+i*.43,2.756,1.01,.154,.154,.024,dark)
  for(let j=0;j<9;j++)b(-5.32+j*.328,.068,-1.16,.32,.014,4.32,stone)
  hit(-3.985,.824,-1.16,1.68,1.41,3.62)
  // Compact urban car, 3.62 m. Shape generated from transverse sections.
  {
    const x=-3.985,z=-1.16,white=0xe9e5d8,tire=0x242323,smoke=0x20333b
    round(x,.57,z,1.66,.637,3.62,.174,white,'paint',0,0,0,4)
    round(x,.928,z-.233,1.559,.498,2.704,.201,white,'paint')
    round(x,1.191,z-.206,1.525,.704,2.439,.219,smoke,'window',0,0,0,4)
    round(x,1.51,z-.223,1.49,.122,2.22,.095,white,'paint')
    round(x,1.163,z+.952,1.365,.574,.083,.035,smoke,'window',0,-.334)
    round(x,.854,z+1.36,1.527,.121,.803,.076,white,'paint')
    round(x,.536,z+1.815,.723,.216,.055,.03,tire,'iron')
    round(x,.465,z+1.855,.333,.157,.024,.01,0xeedda9,'ceramic')
    for(let i of [-1,1]){
      for(let j of [-1,1]){
        let a=x+i*.763,d=z+j*1.16
        shape(new T.CylinderGeometry(.303,.303,.19,36).rotateZ(Math.PI/2),a,.369,d,tire,0,'iron')
        shape(new T.CylinderGeometry(.198,.198,.198,32).rotateZ(Math.PI/2),a,.369,d,steel,0,'metal')
        for(let k=0;k<7;k++)shape(new T.CylinderGeometry(.037,.037,.207,8).rotateZ(Math.PI/2),a,.369+.132*Math.sin(k*.8976),d+.132*Math.cos(k*.8976),slate)
      }
      for(let d of [-1.15,-.16,.99])b(x+i*.762,1.194,z+d,.043,.56,.05,white)
      round(x+.603*i,.683,z+1.782,.289,.155,.089,.036,steel,'metal')
      round(x+.603*i,.693,z+1.828,.247,.102,.016,.032,0xa1b5c6,'window')
      b(x+.611*i,.643,z+1.841,.215,.013,.013,cream)
      round(x+.867*i,1.059,z+.874,.256,.105,.14,.049,white,'paint')
      for(let d of [-.94,.11])b(x+.827*i,.808,z+d,.025,.035,.169,steel)
      for(let d of [1,1.144])b(x+i*.592,.705,z-1.79,.196,.201,.044,0xaa2121)
    }
  }

  for(let s of [-1,1]){
    b(s*1.085,1.36,1.056,.17,2.6,.16,trim)
    b(s*1.47,1.85,1.16,.24,.49,.18,dark)
    lamp(s*1.47,1.85,1.27,.17,.38,.08)
    b(s*1.47,2.12,1.18,.33,.07,.31,dark)
  }
  solid(0,2.73,1.49,3.52,.17,1.18,trim)
  lamp(0,2.63,1.55,1.52,.027,.07)
  b(.12,.07,.27,2.22,.02,1.45,stone)

  detail=true
  // Arrival: shoe bench and a discreet washroom next to the garage.
  rect(-5.46,-4.12,-.72,-4.02,.06,3.12,trim)
  rect(-2.38,-1.94,-.70,-1.82,.06,3.12,trim)
  rect(-.81,-4.02,-.70,-3.59,.06,3.12,trim)
  rect(-.81,-2.59,-.70,-1.94,.06,3.12,trim)
  wetRooms({T,b,round,cyl,beam,shape,tube,hit,lamp})
  solid(-2.085,.306,-.45,.55,.49,2.14,oak)
  for(let k=0;k<23;k++)b(-2.263,1.75,-1.69+k*.108,.076,2.38,.049,oak)
  plant(-2.01,.56,-1.19,.176)
  solid(.257,.51,-4.079,2.16,.90,.086,trim)
  b(.257,.988,-4.079,2.17,.075,.108,oak)
  b(-1.63,1.505,-1.739,1.29,1.14,.07,oak)
  b(-1.63,1.505,-1.69,1.20,1.04,.032,0xb8b39a)
  oval(-1.73,1.65,-1.66,.28,.28,.026,0xcc7646)
  // Millwork and kitchen: 2 real recessed bowls, swan necks and fluted door fronts.
  function kitchen(){
    hit(4.43,.55,-5.09,3.48,.95,.735)
    const L=2.69,H=6.172,base=0xd4c9b6
    b(4.43,.122,-5.095,3.34,.126,.57,0x695b4c)
    b(4.718,.564,-5.14,2.85,.769,.565,0x826e5b)
    for(let i=1;i<6;i++){
      const x=L+.292+i*.576
      for(let j=0;j<2;j++)round(x,.364+j*.391,-4.817,.57,.382,.096,.007,base,'plaster',0,0,0,1)
      b(x,.923,-4.75,.326,.011,.031,brass)
    }
    const counter=(x,x2,a=-5.456,e=-4.717)=>round((x+x2)/2,.985,(a+e)/2,x2-x,.075,e-a,.006,0xbfb8aa,'stone',0,0,0,1)
    counter(L,4.596);counter(4.596,5.688,-5.456,-5.244);counter(4.596,5.688,-4.819,-4.717)
    counter(5.093,5.19,-5.244,-4.819);counter(5.688,H)
    for(let x of [4.845,5.44]){
      for(let t of [-1,1]){
        b(x+t*.241,.965,-5.031,.014,.13,.422,steel)
        b(x,.965,-5.031+t*.206,.477,.13,.014,steel)
      }
      b(x,.934,-5.03,.48,.024,.396,0x75746e,0,'metal')
      cyl(x,.947,-5.03,.044,.003,slate)
      tube([[x,1.017,-5.335],[x,1.319,-5.335],[x,1.397,-5.302],[x,1.421,-5.217],[x,1.39,-5.116],[x,1.296,-5.097]],.0145,brass)
      cyl(x,1.076,-5.335,.027,.14,brass)
      beam([x,1.129,-5.335],[x+.056,1.207,-5.335],.009,brass)
    }
    b(4.43,1.597,-5.417,3.48,1.146,.054,0xc0b9ab,0,'stone')
    for(let j=0;j<3;j++){
      b(3.55+.86*j,1.47,-5.386,.003,.88,.005,0x817466)
    }
    for(let j=0;j<6;j++){
      let x=L+.293+j*.58
      b(x,2.431,-5.233,.574,1.274,.357,0xe1dbd1)
      for(let k=0;k<16;k++)b(x-.272+k*.03624,2.432,-5.047,.026,1.269,.023,0xf3f0ea)
    }
    b(4.43,1.797,-5.239,3.459,.032,.342,stone)
    lamp(4.43,1.769,-5.175,3.34,.027,.041)
    round(3.41,1.034,-5.046,.837,.019,.486,.008,0x282a29,'ceramic')
    for(let x of [3.203,3.608])shape(new T.TorusGeometry(.16,.002,4,40).rotateX(Math.PI/2),x,1.045,-5.055,0x6d6761)
    lathe(3.2,1.047,-5.06,[[0,0],[.105,0],[.126,.022],[.135,.116],[.156,.137],[.143,.146],[.096,.186],[0,.188]],0x3b3933,'ceramic')
    cyl(3.2,1.25,-5.06,.029,.054,oak)
    tube([[3.07,1.152,-5.06],[3.076,1.339,-5.06],[3.2,1.381,-5.06],[3.322,1.339,-5.06],[3.33,1.152,-5.06]],.011,0x38342e)
    for(let i=0;i<3;i++){
      let x=4.045+i*.125,h=.134+i*.041
      cyl(x,1.024+h/2,-5.223,.052,h,i===1?0x575745:cream,'ceramic')
      cyl(x,1.038+h,-5.223,.055,.024,oak,'wood')
    }
    round(5.88,1.26,-5.325,.283,.474,.032,.015,oak,'wood',.05,-.132)
    cyl(5.961,1.098,-5.052,.068,.139,0xded8c4,'ceramic')
    for(let j=-1;j<=1;j++)beam([5.96,1.1,-5.051],[5.96+.069*j,1.39-.048*j*j,-5.066+j*.053],.009,oak)
    for(let x of [2.61,4.41,6.28]){
      cyl(x,3.114,-4.39,.054,.009,slate)
      cyl(x,3.106,-4.39,.039,.009,0xffdfaf,'light')
    }
  }
  // staggered wide planks with individual shifts in grain and reflectance
  function planks(x0,x1,z0,z1,y,gap=.003){
    let count=Math.ceil((z1-z0)/.211),w=(z1-z0)/count
    for(let row=0;row<count;row++){
      let x=x0
      while(x<x1-.002){
        let d=Math.min(x1-x,(x===x0 ? .41 : 1.59)+rnd()*1.39)
        if(x+d>x1-.34)d=x1-x
        const tint=new T.Color(0xd5af80).multiplyScalar(.849+rnd()*.219)
        b(x+d/2,y-.005,z0+(row+.5)*w,d-gap,.012,w-gap,tint,0,'wood')
        x+=d
      }
    }
  }
  planks(-2.364,7.34,-5.456,.859,.073)
  planks(7.34,12.48,-5.456,-3.778,.073)
  planks(12.48,18,-5.456,.275,.073)
  kitchen();dining()
  // lounge
  hit(4.19,.267,-.646,.799,.356,.799,true)
  hit(2.07,.42,-2.531,.92,.68,.93,true)
  hit(6.403,.312,.307,.671,.469,.67,true)
  hit(1.734,.844,.278,.219,1.524,.219,true)
  round(3.97,.086,-.655,4.65,.022,2.58,.01,0xe1d7c1,'rug')
  for(const i of [-1,1]){
    for(let j=0;j<3;j++)b(3.97+i*(2.185+j*.025),.098,-.655,.009,.001,2.54,0xb0a48e)
    for(let j=0;j<94;j++)b(3.97+i*2.348,.088,-1.90+j*.027,.071,.004,.009,0xd1c6a8,.14-rnd()*.28)
  }
  seat(3.88,.216,.082,3.48)
  lathe(4.19,.096,-.646,[[0,0],[.203,0],[.210,.026],[.192,.218],[.156,.255],[.24,.282],[0,.29]],0x413b36,'wood')
  lathe(4.19,.096,-.646,[[0,.275],[.404,.275],[.45,.298],[.45,.341],[.428,.35],[0,.35]],0x936045,'wood',54)

  b(4.308,.461,-.791,.215,.031,.175,0x363731,-.232)
  b(4.309,.48,-.791,.207,.009,.171,0xcab488,-.232)
  for(let i=0;i<8;i++)b(4.356,.485,-.827+.008*i,.077,.001,.002,0x343632,-.232)
  const sage=0x87917c
  round(2.05,.271,-2.531,.89,.115,.877,.028,oak,'wood')
  cloth(2.09,.417,-2.531,.849,.224,.824,sage,0,0,0,.088,.005)
  cloth(1.72,.648,-2.531,.205,.618,.897,sage,0,0,.147,.096,.006)
  for(let s of [-1,1]){
    for(let u of [-1,1])beam([2.052+u*.38,.073,-2.531+s*.33],[2.052+u*.341,.241,-2.531+s*.316],.024,oak,'wood',.035)
    round(2.142,.61,-2.531+s*.426,.74,.048,.075,.021,oak,'wood')
    beam([2.374,.263,-2.531+s*.426],[2.44,.60,-2.531+s*.426],.0198,oak,'wood')
  }
  cyl(6.403,.305,.307,.261,.447,oak,'wood')
  cyl(6.403,.545,.307,.412,.038,floor,'wood',42)
  plant(6.403,.564,.307,.161)
  for(const z of [-5.405,.802])b(3.681,.137,z,7.31,.127,.036,trim)

  detail=false
  const panel=(x,y,z,w,h,d,c,g=false)=>b(x,y,z,w,h,d,c,0,g?'glass':'iron')
  const mainLayer=layer
  for(let i=0;i<4;i++){
    level('door'+i)
    layer.userData.moving=true
    doors.push(layer)
    let x=7.21+i*.063
    panel(x,1.474,0,.012,2.80,.78,0x98acb5,true)
    for(let sign of [-1,1]){
      panel(x,1.474,sign*.395,.046,2.815,.033,dark)
      panel(x,1.474+sign*1.38,0,.048,.052,.83,dark)
    }
    if(i===3)b(x-.047,1.184,.334,.048,.449,.029,brass)
  }
  layer=mainLayer
  for(let i=0;i<4;i++)b(7.21+i*.063,.077,-1.735,.025,.009,4.08,dark)
  b(7.31,1.19,.324,.14,.38,.077,oak)
  for(let y of [1.02,1.36])b(7.31,y,.324,.154,.026,.09,brass)

  slot(7.33,.564,1.48,.624,2.84,true)
  solid(7.33,3.005,-1.42,.145,.23,4.62,trim)
  rect(7.4,-5.6,12.4,-3.77,0,.06,floor)
  strip(7.4,12.4,.06,3.02,7.97,11.83)
  slot(7.75,-3.84,1.53,.70,2.88);slot(10.99,-3.84,1.53,2.82,2.88)
  b(8.84,2.92,-3.84,1.48,.15,.16,oak)
  rect(12.4,-5.6,21.4,.4,0,.06,floor)
  strip(12.4,21.4,.06,3.02,16.46,17.85)
  for(let x of [12.73,20.95])cyl(x,1.52,-5.75,.058,3.02,slate)
  for(let z of [-4.35,-3.18]){b(21.57,.67,z,.34,.92,1,stone);for(let i=0;i<9;i++)b(21.76,.35+i*.077,z,.045,.028,.88,slate)}
  rect(21.26,-5.46,21.4,.4,.06,3.02)
  rect(12.4,-3.77,12.54,-3.26,.06,3.02)
  slot(12.47,-1.50,1.54,3.52,2.96,true)
  rect(12.4,.26,21.26,.4,.06,.63,stone)
  slot(16.9,.33,1.83,8.85,2.39)
  for(let i=0;i<64;i++) b(12.49+.14*i,1.565,.514,.072,1.87,.165,oak,.25)
  for(let y of [.66,2.54,2.98])b(16.9,y,.52,9.06,.086,.19,dark)
  rect(18,-5.46,18.12,-3.72,.06,3.02,trim);rect(18,-2.58,18.12,.26,.06,3.02,trim)
  rect(18.12,-5.46,21.26,.26,.06,.08,0xbab4ae)
  detail=true
  solid(19.69,.52,-5.025,2.9,.88,.75,linen)

  rect(18.12,-2.42,19.13,-2.32,.06,3.02,trim);rect(20.22,-2.42,21.26,-2.32,.06,3.02,trim)
  solid(14.91,1.38,-5.09,2.62,2.62,.64,linen)
  for(let i=0;i<4;i++)b(13.75+i*.65,1.4,-4.76,.024,2.54,.046,oak)

  // A quiet suite. The return screen conceals the bed from the end of the gallery.
  solid(14.85,1.27,-2.66,3.34,2.42,.125,oak)
  for(let k=0;k<27;k++)b(13.24+k*.124,1.30,-2.58,.043,2.37,.043,0xd5a87a)
  b(14.85,.097,-1.116,3.31,.044,2.72,0xcabea9)
  bed(14.87,-1.478,.11,2.03)
  for(const x of [13.55,16.19]){
    solid(x,.318,-2.146,.49,.46,.54,oak)
    cyl(x,.732,-2.146,.022,.385,slate)
    cyl(x,.97,-2.146,.161,.267,gold,'light')
  }
  solid(17.51,.45,-.85,.60,.74,1.89,oak)
  plant(17.52,.85,-.35,.14)
  hit(13.55,.343,-2.146,.49,.437,.54,true)
  hit(16.19,.343,-2.146,.49,.437,.54,true)
  hit(10.71,1.01,-.796,.406,1.93,.378)
  hit(11.60,1.55,-3.31,.33,3.02,.32)
  hit(16.92,.256,1.12,8.97,.44,.77,true)
  detail=false
  // A courtyard occupied every day, with a covered return path.
  rect(7.40,-3.77,12.4,1.56,0,.036,0x87896b)
  rect(7.4,-3.77,9.64,1.41,.036,.06,oak)
  for(let j=0;j<15;j++)b(7.47+j*.149,.064,-1.176,.14,.008,5.15,j%2?0xc28c5c:0xcb996c)
  for(let j=0;j<3;j++)b(9.98+.68*j,.062,-2.66,.63,.051,.785,stone)
  solid(9.325,.281,.72,2.72,.432,.62,oak,true)
  b(9.325,.532,.72,2.78,.102,.65,floor,0,'matte')

  solid(9.94,.473,1.395,4.89,.866,.143,stone)
  for(let j=0;j<45;j++)b(7.536+j*.109,1.139,1.39,.039,.59,.098,oak,.22)
  b(9.94,1.452,1.395,4.89,.055,.15,oak)
  cyl(11.6,1.58,-3.31,.017,3,dark)
  for(let v=0;v<16;v++)cyl(11.6,.25+v*.174,-3.31,.063,.05,oak)
  cyl(11.6,.14,-3.31,.38,.21,slate)
  // Leaves are folded geometry, grouped once, no billboard planes.
  function leaf(p,L,a,rise,c,wide=false){
    const x=p[0],y=p[1],z=p[2],dx=Math.cos(a)*L,dz=Math.sin(a)*L
    const width=(wide ? .315 : .206),drop=rnd()*.44
    const P=(u,w,t)=>[x+dx*u-dz*w,y+rise*u+L*t,z+dz*u+dx*w]
    const base=P(0,0,0),e=P(1,0,-drop),l=P(.42,-width,.054),r=P(.46,width,-.016),mid=P(.508,0,.118)
    petals(base,l,mid,c);petals(mid,l,e,c);petals(mid,e,r,c);petals(base,mid,r,c)
  }
  function petals(a,d,c,clr){
    for(const pt of [a,d,c])pt[1]=Math.max(.014,pt[1])
    const pool=layer.userData.leaves??={pos:[],col:[]}
    pool.pos.push(...a,...d,...c);let t=color.set(clr)
    pool.col.push(t.r,t.g,t.b,t.r,t.g,t.b,t.r,t.g,t.b)
  }
  function maple(X,Z,S,autumn=false){
    const P=(x,y,z)=>[X+x*S,.032+y*S,Z+z*S]
    const palette=autumn?[0x977029,0xb84615,0x872f18,0xbb6f25,0xce8536,0xd04d20,0xb64717]:[0x779045,0x93ad44,0x667c31,0x789b3e,0x516423,0x828e3d]
    let bark=0x514030
    for(let h=0;h<4;h++){
      let a=h*2.41+1.23
      let k=.33+rnd()*.51,H=2.68+rnd()*1.62,ex=Math.cos(a)*k,ez=Math.sin(a)*k
      let last=P((h-.5)*.066,0,(h-.5)*.035)
      for(let i=1;i<=6;i++){
        let f=i/6,here=P(ex*f**1.6+.08*Math.sin(f*6+h),H*f,ez*f**1.2+.06*Math.sin(f*4))
        beam(last,here,S*(.057-.007*i),bark,'twig',S*(.05-.007*i),8)
        if(i>1){
          for(let j=0;j<2;j++){
            let b=a+2.21*i+j*2.9,dir=V(Math.cos(b),0,Math.sin(b)),len=(.61+rnd()*.81)*(i===6 ? .64 : 1)*S
            let trunk=v(here),joint=trunk.clone().addScaledVector(dir,len*.46)
            joint.y+=(.19+rnd()*.49)*S
            beam(here,joint.toArray(),.022*S,bark,'twig',.012*S,6)
            for(let n=-1;n<=1;n++){
              let angle=b+n*.64,x=joint.x+Math.cos(angle)*len*.57,z=joint.z+Math.sin(angle)*len*.57,y=joint.y+(.105+rnd()*.373)*S
              beam(joint.toArray(),[x,y,z],.011*S,bark,'twig',.0037*S,5)
              for(let r=0;r<4;r++){
                let A=b+r*2.40,d=S*(.125+.30*rnd()),tx=x+d*Math.cos(A),tz=z+d*Math.sin(A),ty=y+S*(rnd()*.32-.196)
                beam([x,y,z],[tx,ty,tz],.0035*S,bark,'twig',.0014*S,4)
                for(let k=0;k<6;k++){
                  let q=A+2.4*k,l=(.082+.125*rnd())*S
                  let bx=tx+(.5-rnd())*.21*S,bz=tz+(.5-rnd())*.21*S,by=ty+(.5-rnd())*.125*S
                  const tint=pick(palette)
                  for(let j=-1;j<=1;j++){
                    let m=q+j*.59,len=l*(1-Math.abs(j)*.245)
                    const u=len*Math.sin(m),w=len*Math.cos(m),r=len*(rnd()-.43)
                    const tip=[bx+w,by+r,bz+u],base=[bx,by,bz]
                    petals(base,[bx+w*.47+u*.196,by+len*.16,bz+u*.47-w*.196],tip,tint)
                    petals(tip,[bx+w*.43-u*.211,by+len*.09,bz+u*.43+w*.211],base,tint)
                  }
                }
              }
            }
          }
        }
        last=here
      }
    }
  }
  function rock(x,y,z,r,s,t,c){
    const g=new T.IcosahedronGeometry(1,1);let p=g.attributes.position
    for(let i=0;i<p.count;i++){
      let a=p.getX(i),b=p.getY(i),d=p.getZ(i)
      let m=1+.072*Math.sin(a*6+b*4)+.05*Math.sin(d*7+a*4)
      p.setXYZ(i,r*a*m,s*b*m,t*d*m)
    }
    g.computeVertexNormals();shape(g,x,Math.max(y,s*1.24+.004),z,c,rnd()-.5,'stone')
  }
  function clump(x,z,S,flowers){
    for(let j=0;j<22;j++){
      let a=j*2.40,L=(.202+rnd()*.239)*S,y=(.076+rnd()*.27)*S
      let p=[x+Math.cos(a)*L*.56,.094+y*.34,z+Math.sin(a)*L*.56]
      leaf(p,L,a,y,pick([0x263c1b,0x476d39,0x617737,0x344f22,0x718647]),true)
    }
    if(flowers)for(let i=0;i<4;i++){
      let a=i*2.46,r=(.087+.044*rnd())*S,center=V(x+Math.cos(a)*.19*S,.074+(.278+.201*rnd())*S,z+Math.sin(a)*.174*S)
      beam([x,.04,z],center.toArray(),.006,0x516425,'twig')
      let C=pick([0x9998bd,0x8595c0,0xa293ae,0xc1c0c9,0xb1bd97])
      for(let j=0;j<20;j++){
        let f=(j/20)*1.42-.42,d=Math.sqrt(1-f*f),n=V(Math.cos(j*2.4)*d,f,Math.sin(j*2.4)*d)
        let m=center.clone().addScaledVector(n,r),u=n.clone().cross(V(0,1,0)).normalize().multiplyScalar(.027*S),v1=n.clone().cross(u)
        let p=m.toArray(),q=m.clone().addScaledVector(n,.008)
        for(let s of [1,-1]){
          let A=q.clone().addScaledVector(u,s).toArray(),B=q.clone().addScaledVector(v1,s).toArray()
          petals(p,A,q.clone().addScaledVector(u,s*.63).addScaledVector(v1,.52).toArray(),C)
          petals(p,B,q.clone().addScaledVector(v1,s*.63).addScaledVector(u,-.63).toArray(),C)
        }
      }
    }
  }
  detail=true
  maple(10.71,-.796,1.04,true)
  for(let j=0;j<35;j++){
    let x=10+rnd()*2.18,z=-2.069+rnd()*2.831,r=.14+.276*rnd()
    rock(x,.107,z,r,r*.57,r*.917,pick([0x57613b,0x657036,0x656257,0x807666]))
  }
  for(let j=0;j<20;j++)clump(9.95+rnd()*2.12,-2.01+rnd()*2.795,.75+rnd()*.64,j%5===0)
  b(16.92,.066,1.12,9.02,.126,1.01,soil)
  for(let i=0;i<26;i++){
    const x=12.76+.332*i,z=1.024+rnd()*.24
    rock(x,.135,z,.32,.166,.28,0x757261)
    clump(x,z,.76+rnd()*.62,i%3===1)
  }
  for(let j=0;j<480;j++){
    let x=9.74+rnd()*2.62,z=-2.189+rnd()*3.1
    let h=.061+rnd()*.24
    petals([x,.023,z],[x+.016,.025,z+.029],[x+rnd()*.108,h,z+.023],0x81904b)
  }
  for(let j=0;j<31;j++){
    let x=7.81+rnd()*1.78,z=-3.51+rnd()*3.52
    leaf([x,.098,z],.043+rnd()*.083,rnd()*6,.013,0xae5a32)
  }

  detail=false
  for(const [x,z] of [[7.91,1.21],[10.13,.07],[9.89,-3.31],[12.05,1.14],[16.4,1.52],[20.96,1.43]]){
    b(x,.25,z,.18,.5,.18,dark);lamp(x,.456,z,.19,.146,.19);b(x,.55,z,.22,.04,.22,dark)
  }
  function stairs(y){
    for(let i=0;i<18;i++){
      const x=1.4-(i+.5)*.3,top=y+.18*(i+1)
      solid(x,top-.09,-4.8,.30,.18,1.35,floor)
      b(x+.13,top+.004,-4.8,.029,.008,1.31,oak)
    }
  }
  stairs(.06)
  // Two stacked westbound flights. Each landing lies beyond the hole.
  function deck(y){

    if(y<4){
      rect(-5.6,-5.6,-4,1,y-.18,y,linen)
      rect(-4,-4.1,.40,1,y-.18,y,linen)
      rect(.40,-4.10,3.32,-2.55,y-.18,y,linen)
      rect(.40,.43,3.32,1,y-.18,y,linen)
      rect(3.32,-5.6,7.4,1,y-.18,y,linen)
      rect(1.40,-5.6,3.32,-4.1,y-.18,y,linen)
      for(let z of [-2.55,.43]){
        b(1.86,3.825,z,2.92,1.05,.043,0xa5b5af,0,'glass')
        solid(1.86,4.38,z,2.97,.073,.075,oak,true);hit(1.86,3.83,z,2.92,1.06,.056,true)
      }
      for(let x of [.40,3.32]){
        b(x,3.825,-1.06,.046,1.05,2.98,0xb6c6c0,0,'glass')
        solid(x,4.38,-1.06,.076,.073,3.03,oak,true);hit(x,3.83,-1.06,.053,1.06,2.98,true)
      }
    }else{
    rect(-5.6,-5.6,-4,1,y-.18,y,linen)
    rect(-4,-4.10,.40,1,y-.18,y,linen)
    rect(.40,-4.10,3.32,-2.55,y-.18,y,linen)
    rect(.40,.43,3.32,1,y-.18,y,linen)
    rect(3.32,-5.60,7.4,1,y-.18,y,linen)
    rect(1.40,-5.6,3.32,-4.1,y-.18,y,linen)
    b(1.86,6.488,-1.06,2.92,.09,2.98,0x96b7c1,0,'glass')
    hit(1.86,6.47,-1.06,2.92,.14,2.98,true)
    for(const x of [.40,1.132,1.86,2.59,3.32])b(x,6.47,-1.06,.055,.14,2.98,slate)
    for(const z of [-2.55,.43])b(1.86,6.47,z,2.92,.14,.06,slate)
    }
    rect(-4,-5.6,1.4,-5.49,y-.18,y,linen)
    for(let i=0;i<=18;i++)b(-4+i*.3,y+.52,-4.09,.034,1.04,.04,dark)
    b(-1.3,y+1.04,-4.09,5.47,.064,.074,oak)
    hit(-1.3,y+.53,-4.09,5.42,1.06,.073,true)
  }
  const R=(2.8*2.8+1.15*1.15)/2.3,cz=2.15-R, angle=Math.asin(2.8/R)
  function arc(y,h,thick,c,n=32,k='matte',offset=0){
    for(let i=0;i<n;i++){
      let t=angle*((i+.5)*2/n-1),r=(R+offset)*Math.cos(angle/n)
      b(4.6+r*Math.sin(t),y,cz+r*Math.cos(t),2*(R+offset)*Math.sin(angle/n)+.012,h,thick,c,t,k)
    }
  }
  level(20)
  rect(7.4,-5.66,12.4,-3.26,3.02,3.23,slate)
  rect(12.25,-5.73,21.58,.89,3.02,3.23,slate)
  b(16.91,3.136,.89,9.36,.073,.036,oak)
  for(let z=-5.54;z<.87;z+=.62)b(16.916,3.246,z,9.29,.032,.033,0x74716d)
  level(2)
  deck(3.3)
  for(let i=0;i<40;i++){
    const x=1.8+(i+.5)*.14,d=cz+Math.sqrt(R*R-(x-4.6)**2)-1
    rect(x-.07,1,x+.07,1+d,3.12,3.3,linen)
    rect(x-.07,1+d-.15,x+.07,1+d,3.3,4.03)
    hit(x,5.17,1+d-.074,.14,2.28,.15,true)
  }
  arc(3.55,.94,.19,wall);arc(3.19,.16,.25,trim)
  arc(4.95,1.90,.025,glass,36,"glass",-.048);bowCurtain(R,cz,angle);
  for(let y of [4.02,5.91])arc(y,.086,.127,dark)
  arc(6.185,.485,.19,wall)
  rear(3.3,6.36)

  // West bedroom and a compact bath. North-east washitsu is set behind the bow room.
  rect(-5.60,-5.46,-5.46,1,3.30,6.36)
  rect(7.26,-5.46,7.40,-4.99,3.30,6.36)
  rect(7.26,-2.83,7.40,1,3.30,6.36)
  rect(7.26,-4.99,7.40,-2.83,3.30,3.99)
  rect(7.26,-4.99,7.40,-2.83,5.97,6.36)
  slot(7.33,-3.91,4.98,2.16,1.98,true)
  front(3.30,6.36,1.8,[-3.88,-1.05])
  b(-1.875,3.245,1.063,7.46,.104,.14,trim)
  rect(-2.19,-2.66,-2.07,.86,3.30,6.36,trim)
  rect(.04,-2.66,.16,.86,3.30,6.36,trim)
  for(let [a,e] of [[-5.46,-3.57],[-2.48,-1.65],[-.57,.15]])rect(a,-2.7,e,-2.58,3.3,6.36,trim)
  detail=true
  bed(-4.48,-1.35,3.3,1.44)
  solid(-3.69,3.7,.529,2.5,.76,.56,floor)
  b(-4.1,4.121,.46,.51,.066,.31,0x637d73)
  cyl(-2.71,4.38,.46,.025,.55,dark)
  cyl(-2.71,4.61,.46,.16,.166,gold,'light')
  for(let j=0;j<4;j++)b(-5.234,4.55+.35*j,-1.12,.41,.052,2.55,oak)
  for(let j=0;j<11;j++)b(-5.21,4.698,-2.19+j*.123,.26,.241,.091,[linen,slate,0xb47855][j%3])
  rect(-2.07,-2.58,.04,.86,3.3,3.324,stone)
  solid(-.45,3.39,.051,.89,.132,1.38,linen)
  b(-.96,4.38,.148,.035,2.11,1.39,glass,0,'glass');hit(-.96,4.38,.148,.035,2.11,1.39,true)
  b(-1.04,4.83,.759,1.55,2.11,.036,cream,0,'glass')
  detail=false
  rect(3.80,-5.46,3.92,-4.99,3.30,6.36,trim)
  rect(3.80,-3.41,4.60,-3.29,3.30,6.36,trim)
  rect(4.48,-3.29,4.60,-2.23,3.30,6.36,trim)
  rect(4.48,-2.29,7.26,-2.17,3.30,6.36,trim)
  detail=true
  for(let i=0;i<2;i++)for(let j=0;j<3;j++)b(j===2?5.255+1.335*i:4.763+1.663*i,3.351,-4.91+j*1.045,j===2?1.30:1.638,.079,1.016,(i+j)%2?0xbbb690:0xd2c9a0)
  hit(5.59,3.345,-4.385,3.34,.09,2.15,true)
  hit(5.93,3.345,-2.79,2.66,.09,1.04,true)
  solid(5.45,3.54,-5.02,2.32,.32,.762,oak,true)
  b(5.45,3.786,-5.02,2.32,.175,.79,0x7d938d)
  b(4.67,3.98,-5.03,.53,.21,.59,linen,.06)
  b(5.55,3.91,-5.33,1.59,.385,.14,linen)
  cyl(5.84,3.759,-3.44,.438,.072,oak);cyl(5.84,3.568,-3.44,.148,.33,slate)
  hit(5.84,3.58,-3.44,.73,.37,.73,true)
  for(let x of [5.075,6.614])b(x,3.488,-3.44,.528,.156,.54,0x859486)
  for(let j=0;j<3;j++)b(3.79+j*.057,4.72,-5.229,.052,2.84,.455,oak)
  // A thickened edge to the void gives the upstairs passage light. Paper pendants hang in the opening.
for(let [x,z,y,r] of [[1.26,-1.75,4.55,.386],[2.021,-.58,3.70,.457],[2.78,-1.74,5.31,.28]])globe(x,y,z,r,1.08,6.36)

  detail=false
  // The bay entry turns through a rounded reveal, not a third door on the landing.
  rect(4.48,-2.17,4.60,-1.92,3.30,6.36,trim)
  rect(4.48,-.66,4.60,.48,3.30,6.36,trim)
  const arch=new T.Shape()
  arch.moveTo(-.63,6.36);arch.lineTo(-.63,5.15)
  for(let i=0;i<=56;i++)arch.lineTo(-.63*Math.cos(Math.PI*i/56),5.15+.63*Math.sin(Math.PI*i/56))
  arch.lineTo(.63,6.36);arch.closePath()
  shape(new T.ExtrudeGeometry(arch,{depth:.12,bevelEnabled:false}),4.48,0,-1.29,trim,Math.PI/2)
  rect(1.78,.43,4.54,.51,3.30,4.35,trim)
  rect(1.78,.43,1.89,1,3.30,6.36,trim)
  detail=true
  bed(6.22,-1.02,3.3,1.76)
  b(6.2,3.969,-2.104,2.056,1.21,.109,oak)
  b(6.21,4.421,-2.036,1.985,.036,.039,gold,0,'light')
  seat(4.65,1.286,3.30,1.86,[4.66,4.53,2.36])
  plant(6.59,3.30,.72,.19)
  // Separate clickable lampshade added in index.js.
  cyl(3.28,3.635,1.17,.044,.66,oak)
  detail=false
  stairs(3.3)
  level(3)
  deck(6.54)
  for(let i=0;i<40;i++){
    const x=1.8+(i+.5)*.14,d=cz+Math.sqrt(R*R-(x-4.6)**2)-1
    rect(x-.07,1,x+.07,1+d,6.36,6.54,linen)
  }
  arc(6.478,.167,.258,trim)
  b(-1.89,6.475,1.029,7.47,.16,.22,trim)
  for(let i=0;i<21;i++){
    const z=-4.02+i*.242
    if(z< -2.55||z>.43)b(.9,6.546,z,12.83,.009,.014,stone)
    else {b(-2.56,6.546,z,5.90,.009,.014,stone);b(5.316,6.546,z,3.98,.009,.014,stone)}
  }
  function fence(x,z,len,side=false){
    const n=Math.ceil(len/.186)
    for(let j=0;j<=n;j++)b(x+(side?0:j*len/n-len/2),7.075,z+(side?j*len/n-len/2:0),.027,1.07,.027,slate)
    b(x,7.61,z,side ? .056 : len,.066,side?len:.056,slate)
    hit(x,7.08,z,side ? .078 : len,1.08,side?len:.078,true)
  }
  fence(.9,-5.55,12.94);fence(-5.54,-2.28,6.54,true);fence(7.34,-2.28,6.54,true);fence(-1.85,.94,7.4)
  arc(7.61,.066,.053,slate,32,'matte',-.055)
  for(let i=0;i<=36;i++){
    const t=angle*(i/18-1),x=4.6+(R-.053)*Math.sin(t),z=cz+(R-.053)*Math.cos(t)
    b(x,7.07,z,.028,1.06,.028,slate,t);hit(x,7.08,z,.186,1.08,.186,true)
  }
  hit(1.436,7.06,-4.8,.071,1.04,1.4,true); b(1.436,7.57,-4.8,.07,.068,1.4,slate)
  // Raised clear hatch, hinge along north edge. The walking lane below remains open.
  for(let i=0;i<=1;i++){
    const x=-4+i*5.4
    beam([x,6.57,-5.43],[x,8.67,-4.77],.033,slate)
  }
  shape(new T.BoxGeometry(5.4,2.2,.04).rotateX(.305),-1.3,7.62,-5.1,glass,0,'glass')
  b(-1.3,8.67,-4.77,5.46,.064,.063,slate)
  solid(6.51,6.95,-4.82,1.17,.82,.65,trim)
  for(let i=0;i<3;i++)b(6.13+i*.37,6.95,-4.48,.285,.45,.05,slate)
  solid(4.66,6.775,-.15,2.18,.45,.64,oak,true)
  b(4.66,7.032,-.15,2.22,.075,.68,floor,0,'matte')

  for(let x of [-4.8,-3.88,6.51])plant(x,6.54,.13,.245)
  detail=true
  // Upholstery: welting, linen throw on seat, side table and a stitched journal.
  function piping(x,y,z,w,d,r,c){
    let path=[]
    for(let i=0;i<4;i++){
      let signx=i===0||i===3?1:-1,signz=i===0||i===1?1:-1
      for(let j=0;j<5;j++){
        let a=i*1.570796+j*.392699
        path.push([x+signx*(w/2-r)+r*Math.cos(a),y,z+signz*(d/2-r)+r*Math.sin(a)])
      }
    }
    tube(path,.0035,c,'cloth',68,true)
  }
  for(let j=0;j<3;j++)piping(3.88+1.16*(j-1),.422,.216,1.134,.83,.053,0xc4b69e)
  for(let k=0;k<2;k++){
    let x=5.27+.022*k
    b(x,.532+k*.038,.255,.245,.032,.188,k?0xdac9a8:0x465646,-.17+.26*k)
    b(x,.533+k*.038,.252,.246,.019,.19,0xe7e2cb,-.17+.26*k)
  }
  // A low folded throw draped over the open end. Uneven woven fringe.
  function blanket(u,v){
    const x=2.219+.567*u+.048*Math.cos(4.62*v)+.014*Math.sin(u*8)
    const w=Math.min(1,v/.555),fall=Math.max(0,(v-.555)/.445)
    return [x,.542+.014*Math.sin(w*3.8)+.015*Math.cos(u*26+w*1.6)+.005*Math.sin(38*u+8*v)-.386*fall**1.185,
      .318-.532*w-.038*Math.sin(fall*2.5)+.012*Math.sin(u*30+.3)*fall]
  }
  grid(25,22,blanket,0xa8aa95,'rug')
  for(let i=0;i<34;i++){
    let q=blanket((i+.5)/34,1)
    beam(q,[q[0]+rnd()*.007,q[1]-.035-rnd()*.016,q[2]+.003],.003,0xc3c5aa,'cloth',.002,4)
  }
  // Lamp pierces the sheers only in projection, kept inside the window reveal.
  cyl(1.734,.102,.278,.183,.045,slate)
  cyl(1.734,.817,.278,.012,1.42,brass)
  lathe(1.734,1.457,.278,[[.236,0],[.225,.012],[.166,.236],[.17,.242]],0xf4e1c6,'paper',34)
  for(let j=0;j<6;j++){
    let t=j/6*6.283
    beam([1.734,1.471,.278],[1.734+Math.cos(t)*.23,1.472,.278+Math.sin(t)*.23],.0024,brass)
  }
  for(let j=0;j<3;j++)b(1.713,1.124+j*.006,.261,.042,.003,.044,dark)
  for(let [x,w] of [[1.852,.167],[7.178,.14]]){
    grid(26,4,(u,t)=>[x+u*w,.394+2.437*t+.009*Math.sin(u*18.86),.688+.054*Math.cos(u*24+.22*Math.cos(t*5))],0xd9ccba,'cloth')
  }
  b(4.615,2.80,.727,5.63,.058,.144,0xe0d7cb)
  b(4.615,2.83,.751,5.66,.031,.135,oak)
  // Light oak stringer and rail. Dowel ends and brass standoffs above each run.
  for(let floor of [0,3.24]){
    beam([1.25,1.147+floor,-4.21],[-3.875,4.226+floor,-4.21],.031,oak,'wood',.031,14)
    for(let j=0;j<18;j++){
      const y=floor+.24+j*.18,x=1.25-j*.30
      beam([x,y,-4.21],[x,y+.91,-4.21],.011,dark)
      cyl(x,y+.018,-4.21,.022,.036,brass)
    }
  }
  b(-2.65,4.56,-2.64,.17,2.53,.094,0xc19569,0,'wood')
  for(let [x,y,z,h] of [[-.77,.06,-3.558,2.41],[-.77,.06,-2.60,2.41]])b(x,y+h/2,z,.153,h,.052,oak)
  b(-.76,2.816,-3.081,.129,.608,1.056,0xede7dc)
  b(-.76,2.504,-3.081,.178,.078,1.076,oak)
  // Pale recessed bedroom ceiling, hanging artwork and night reading.
  b(16.916,2.995,-2.606,8.808,.045,5.669,0xf1eadf)
  b(9.867,2.994,-4.691,4.969,.045,1.548,0xcea57d,0,'wood')
  for(let i=0;i<25;i++)b(7.522+i*.198,2.963,-4.699,.011,.016,1.51,oak)
  for(let i of [-1,1]){
    let x=14.87+i*1.32
    cyl(x,.565,-2.146,.079,.029,0x665749,'metal')
    cyl(x,.843,-2.146,.164,.017,brass)
    cyl(x,1.106,-2.146,.164,.012,brass)
    cloth(14.87+i*.495,.667,-2.291,.902,.424,.221,0xf2e8d5,0,-.176,-.018*i,.081,.005)
  }
  // grain and shadow gaps to the floating washstand
  b(17.16,.48,-.86,.045,.73,1.933,0x916743,0,'wood')
  for(let j=0;j<3;j++)b(17.131,.479,-1.493+j*.637,.034,.69,.63,0xbf9165,0,'wood')
  b(17.114,.46,-.857,.007,.009,1.918,dark)
  b(17.489,.843,-.85,.789,.046,1.968,0xe0d9ca,0,'stone')
  b(17.654,1.697,-.888,.088,1.555,1.336,oak)
  b(17.599,1.699,-.89,.033,1.481,1.278,0xd3d0bd,0,'cloth')
  for(let j=0;j<4;j++){
    let x=17.518-j*.007
    grid(31,9,(u,t)=>[x,1.133+j*.164+t*(.28+.086*Math.sin(u*5.46+j*.82)),u*1.214-1.485],pick([0x677567,0x70614b,0xb39475,0x8c9787]),'cloth')
  }
  oval(17.571,2.01,-.695,.007,.155,.155,0xbd6e3b,'cloth')
  for(let t=0;t<3;t++)b(17.367,.914+.042*t,-1.349,.267,.039,.36,t===0?0x747e62:linen,-.02*t)
  b(16.9,2.91,.142,8.798,.051,.094,oak)
  // Tones and texture behind the paper screens.
  for(const i of [-1,1]){
    let x=5.35+i*.189
    b(x,3.446,-3.48,.297,.018,.235,oak)
  }
  for(let j=0;j<2;j++)cup(5.66+j*.351,3.797,-3.454+j*.031,.041,0x5f6256)
  b(4.856,4.829,-2.365,.312,2.9,.096,oak)
  b(6.836,4.83,-2.365,.312,2.9,.096,oak)
  b(5.89,4.846,-2.412,1.823,2.862,.092,0xede7d7,0,'cloth')
  for(let j=0;j<7;j++)b(4.984+j*.304,4.85,-2.484,.027,2.862,.038,oak)
  for(let j=0;j<12;j++)b(5.894,3.48+j*.245,-2.483,1.818,.022,.036,oak)
  b(5.851,4.829,-5.411,.947,1.548,.068,0xc8b999)
  oval(5.84,5.061,-5.368,.286,.286,.027,0xa04b33)
  for(let x of [4.36,5.42,6.48])cyl(x,6.346,-3,.049,.017,0xffdeb2,'light')
  // Mortised rails at the rear of the deck.
  for(let i=0;i<17;i++)b(9.599,.072,-3.624+i*.298,.019,.004,.023,brass)

  // Opposite settings leave the fruit dish and the playable coffee coaster clear.
  for(const s of [-1,1]){
    const x=4.56+s*.322,z=-2.99+s*.322
    b(x,.814,z,.432,.005,.327,0x656d58,Math.PI/4,'cloth')
    lathe(x,.817,z,[[0,0],[.069,0],[.076,.004],[.128,.023],[.13,.029],[.12,.029],[.08,.01],[0,.01]],cream,'ceramic',20)
    lathe(x,.827,z,[[0,0],[.032,0],[.052,.014],[.072,.067],[.068,.068],[.047,.019],[0,.008]],s<0?0x92573d:0x3d5654,'ceramic',16)
    for(const offset of [.108,.119]){
      beam([x+s*(offset+.071),.821,z+s*(.071-offset)],[x+s*(offset-.071),.829,z-s*(offset+.071)],.0038,oak,'wood',.0023,6)
    }
    b(x+s*.069,.821,z-s*.158,.045,.009,.016,0x674134,Math.PI/4,'wood')
  }
  // Tall oak end unit, set back into the dead space beside the sinks.
  hit(6.745,1.531,-5.229,1.062,2.91,.448)
  b(6.745,1.531,-5.417,1.062,2.91,.076,0x71523d,0,'wood')
  for(const x of [6.238,7.252])b(x,1.531,-5.229,.048,2.91,.448,oak)
  for(const y of [.168,.988,1.48,1.955,2.394,2.968])b(6.745,y,-5.226,.979,.045,.443,oak)
  for(let i=0;i<2;i++){
    const x=6.5+i*.49
    b(x,.573,-5.03,.477,.776,.041,0xa17754,0,'wood')
    b(x,.901,-4.996,.206,.014,.032,brass)
    for(let j=0;j<4;j++){
      lathe(x,1.504+j*.026,-5.195,[[0,0],[.076,0],[.127,.044],[.123,.048],[.07,.011],[0,.011]],
        i?0x697367:linen,'ceramic',16)
    }
    lamp(x,1.926,-5.067,.44,.01,.019)
    cup(x,1.008,-5.178,.06,i?linen:0x495956)
  }
  for(let j=0;j<8;j++){
    const h=.219+(j*5%7)*.018
    b(6.335+j*.069,1.978+h/2,-5.232,.064,h,.236,[0x873c2c,slate,linen,0x677767][j%4],0,'cloth')
    b(6.335+j*.069,2.031,-5.111,.059,.009,.008,brass)
  }
  lathe(7.026,1.978,-5.192,[[0,0],[.078,0],[.107,.139],[.095,.139],[.09,.12],[0,.12]],0x9f6048,'ceramic',14)
  for(let j=0;j<18;j++)leaf([7.026,2.098,-5.192],.164-j*.006,j*2.4,.057+j*.01,j%2?0x718149:0x566538,true)
  for(const [x,r,h,c] of [[6.556,.124,.267,0x607772],[6.826,.086,.188,linen],[7.04,.083,.351,0x9e6a47]]){
    lathe(x,2.414,-5.17,[[0,0],[r*.61,0],[r,.08],[r*.91,h*.61],[r*.39,h*.84],[r*.42,h],[r*.32,h],[r*.3,h*.8]],c,'ceramic',16)
  }
  // Woven selvedge, inset from the tassels so the sofa feet sit on the rug.
  for(const s of [-1,1]){
    for(const [offset,width,c] of [[1.12,.068,0x7e826d],[1.19,.016,0x9f6248],[1.054,.018,0x7e826d]]){
      b(3.97,.099,-.655+s*offset,4.27,.002,width,c,0,'cloth')
      b(3.97+s*(offset+.949),.099,-.655,width,.002,offset*2-width,c,0,'cloth')
    }
  }
  b(4.326,.491,-.784,.163,.01,.117,0x854f38,-.215,'cloth')
  cup(4.413,.446,-.515,.048,0x76857c)

  detail=false
  level(4)
  // Front portal and trim. The road, passers-by, reflections and street furniture belong to the town.
  for(const sign of [-1,1])hit(sign*.928,1.36,.99,.144,2.61,.11)
  hit(0,.05,1.27,2.374,.10,.75,true)
  hit(.017,.05,1.829,2.417,.10,.365,true)
  for(let i of [-1,1]){
    b(i*.941,1.367,1.009,.127,2.61,.094,oak)
    b(i*.918,1.38,.975,.073,2.52,.05,glass,0,'glass')
    b(i*.881,1.38,.982,.052,2.51,.091,brass)
    for(let y of [.174,2.57])b(i*.781,y,1.018,.331,.085,.085,oak)
  }
  b(0,2.525,.998,1.675,.147,.083,oak)
  for(let x of [-1.47,1.47]){
    b(x,1.606,1.183,.302,.054,.298,dark)
    for(let j of [-1,1])b(x+j*.091,1.841,1.321,.016,.43,.018,brass)
  }
  for(let j=0;j<2;j++){
    let y=3.104+j*3.274
    b(-1.89,y,1.027,7.41,.072,.148,trim)
    b(-1.89,y-.066,1.036,7.41,.048,.11,0xa69b90)
    arc(y-.074,.044,.247,0xa1948c,52);arc(y-.043,.049,.281,trim,52)
    b(-5.625,y,-2.31,.18,.103,6.636,trim)
    b(7.427,y,-2.31,.18,.103,6.636,trim)
  }
  for(let x of [-3.93,-.987])curtain(x-.535,x+.526,.798,3.806,5.85)
  // Miscellaneous service details, porch stoop, mail slot and drain grids
  b(0,.05,1.27,2.374,.10,.75,0x938878,0,'stone')
  b(.017,.082,1.829,2.417,.036,.365,0xab9f8f,0,'stone')
  b(-1.984,1.381,1.042,.365,.544,.084,0x433e38)
  b(-1.99,1.567,1.09,.298,.028,.03,0x191a1a)
  b(-1.994,1.474,1.097,.207,.094,.018,brass)
  for(let i=0;i<4;i++)b(-2.053+i*.038,1.476,1.109,.024,.049,.009,dark)
  for(let j=0;j<12;j++)b(-2.108+j*.022,1.231,1.095,.012,.142,.016,dark)
  for(let x of [-5.563,7.364]){
    cyl(x,3.217,1.071,.052,6.346,0x989089,'iron')
    for(let j=0;j<4;j++)cyl(x,.352+1.686*j,1.071,.064,.052,0x605b57,'iron')
  }
  b(4.616,.503,1.038,5.566,.103,.193,0xbbb8ae,0,'stone')
  for(let x of [1.874,3.708,5.526,7.309])b(x,1.63,1.024,.041,2.169,.04,dark)
  for(let j=0;j<5;j++){
    b(1.847+j*1.11+.554,.282,1.012,1.106,.306,.028,0xb4afa6,0,'stone')
  }
  for(let i=0;i<29;i++)b(-5.525+.43*i,.049,1.283,.423,.023,.405,0xbcb5aa,0,'stone')
  // A small far silhouette replaces individual twigs and folded petals.
  const canopy=[]
  function crown(x,y,z,w,h,d,c){
    const g=new T.IcosahedronGeometry(1,0).scale(w,h,d).translate(x,Math.max(y,h+.01),z)
    const colors=new Float32Array(g.attributes.position.count*3)
    color.set(c)
    for(let j=0;j<colors.length;j+=3)color.toArray(colors,j)
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    bake(g,'leaves')
    canopy.push(g)
  }
  for(let j=0;j<24;j++){
    const a=j*2.4,h=2.32+rnd()*2.65,r=.34+(5.1-h)*.425
    crown(10.69+r*Math.cos(a),h,-.71+r*Math.sin(a),.837,.534,.74,pick([0xb64819,0xb4762b,0x8b4024]))
  }
  crown(10.71,1.391,-.78,.185,1.424,.152,0x573526)
  for(let i=0;i<18;i++)crown(12.75+.48*i,.26,1.12,.47,.32,.382,0x57703d)
  // The curved window needs separate jambs and a continuous drip edge.
  for(let i=-3;i<=3;i++){
    const a=angle*i/4
    b(4.6+R*Math.sin(a),4.966,cz+R*Math.cos(a),.045,1.86,.133,slate,a)
  }
  arc(3.991,.065,.203,brass,32,'metal',.052)
  arc(3.604,.612,.059,0xa4784f,32,'wood',.111)
  for(let i=0;i<64;i++){
    const a=angle*((i+.5)/32-1)
    b(4.6+(R+.146)*Math.sin(a),3.604,cz+(R+.146)*Math.cos(a),.032,.608,.037,0x674330,a,'wood')
  }
  for(const x of [-3.88,-1.05]){
    b(x,3.686,1.107,1.418,.066,.309,stone)
    b(x,5.992,1.107,1.461,.08,.393,slate)
    for(let i=-4;i<=4;i++)b(x+i*.143,4.071,1.23,.024,.735,.027,dark)
    b(x,4.449,1.23,1.212,.039,.065,oak)
    for(const s of [-1,1])b(x+s*.574,4.421,1.128,.031,.041,.217,dark)
  }
  for(let row=0;row<5;row++){
    for(const [x,w] of [[-5.064,1.051],[-2.465,1.734],[.66,2.248]]){
      b(x,3.597+row*.603,1.006,w,.59,.016,row%2?0xc7bfb5:0xcfc8c0,0,'stone')
    }
  }
  for(const x of [-1.658,1.415]){
    const w=x<0?1.292:.803
    for(let row=0;row<8;row++){
      b(x,.256+row*.368,1.016,w,.358,.032,row%3?0xb9afa1:0xb0a593,0,'stone')
    }
  }
  b(-4.012,2.442,1.065,2.98,.111,.192,slate)
  for(let i=0;i<4;i++)b(-4.012,2.574+i*.117,1.014,2.98,.075,.08,0x855d41,0,'wood')
  for(const y of [.485,1.11,1.735,2.36,3.76,4.385,5.01,5.635]){
    b(3.989,y,-5.607,5.695,.014,.017,0x857f76)
  }
  // Rain hoods and louvred service grilles on the kitchen side of the rear wall.
  for(const [x,y] of [[3.22,2.36],[5.58,2.36],[3.22,5.49]]){
    b(x,y,-5.655,1.36,.711,.129,slate)
    for(let i=-3;i<=3;i++)b(x,y+.09*i,-5.747,1.298,.045,.084,0xb09571,0,'wood')
    b(x,y+.418,-5.77,1.549,.058,.355,dark)
    for(const s of [-1,1])b(x+s*.677,y,-5.751,.045,.767,.091,oak)
  }
  for(const y of [2.669,5.909]){
    b(-1.25,y,-5.775,5.026,.062,.35,slate)
    for(let j=-3;j<=3;j++)b(-1.25+j*.604,y-.316,-5.657,.036,.564,.104,oak)
  }
  const low=new T.Mesh(mergeGeometries(canopy),material('leaves'))
  low.name='far foliage'
  far.add(low)
  for(const g of canopy)g.dispose()
  for(const part of root.children){
    const L=part.userData.leaves
    if(!L)continue
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(L.pos,3));g.computeVertexNormals()
    g.setAttribute('color',new T.Float32BufferAttribute(L.col,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(L.pos.length/3*2),2))
    delete part.userData.leaves
    bake(g,'leaves')
    bins.set(part.name+'leaves',{parent:close,geos:[g],kind:'leaves'})
  }
  for(const {parent,geos,kind} of bins.values()){
    const g=mergeGeometries(geos,false)
    if(kind!=='iron')g.deleteAttribute('normal')
    const m=new T.Mesh(g,material(kind))
    if(kind==='light'||kind==='paper'||kind==='rib')m.userData.townShadow={cast:false}
    m.name=kind
    parent.add(m)
    for(let x of geos)x.dispose()
  }
  function door(value){doors.forEach((p,i)=>p.position.z=-3.35+(.80+i*.8)*value)}
  door(0)
  function curtainWidth(open){
    const scale=1-.864*open
    drapes.forEach((part,i)=>{
      part.scale.x=scale
      part.position.x=(1-scale)*(i?7.37:1.85)
    })
  }
  return {door,curtainWidth}
}
