import {BEDS,sleepDetails} from './sleep-details.js'
import {wetRooms} from './wet.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {bake,makeSurfaces} from './night.js'

// The floor, rails and openings register their solids at the point of construction.
// The courtyard sliding threshold is mounted independently in courtyard-door.js.
export function house(ctx,settings) {
  const {root}=ctx
  const material=makeSurfaces(ctx.weather,settings,ctx.lighting)
  const metalBatch=ctx.lighting?.finish?'iron':'solid'

  const wall=0xc6c0ba, trim=0xf4efe6, dark=0x312f2d, glass=0x91a6b0, cream=0xf5eddb, stone=0xa29b90, floor=0xd9b386, oak=0xac794e, linen=0xe5d9c4, slate=0x544e48, gold=0xffc689,brass=0xc09863,steel=0xaba9a1,soil=0x4a4536
  let seed=54321
  const rnd=()=>((seed=Math.imul(16807,seed)>>>0)/4294967296), pick=a=>a[Math.floor(rnd()*a.length)]
  const drapes=[]
  const bins=new Map()
  let furniture=''
  const porcelain=new T.MeshBasicMaterial({color:0xbcb9b0,side:T.DoubleSide})
  const tissue=new T.MeshBasicMaterial({color:0xd5cebe,side:T.DoubleSide})
  // The moving parts reuse the very same finish as the stationary fixture.
  porcelain.name='wc-glaze';tissue.name='wc-paper'
  // Shade after applying the hinge transform. Match the seat, cistern and
  // cover even as the lid turns, independent of the kitchen lighting pass.
  for(const m of [porcelain,tissue]){
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying float fixtureLight;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vec3 fn=normalize(mat3(modelMatrix)*normal); fixtureLight=.86+.13*abs(fn.y)+.045*fn.x;')
      shader.fragmentShader='varying float fixtureLight;\n'+shader.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\n diffuseColor.rgb*=fixtureLight;')
    }
    m.customProgramCacheKey=()=>'motoazabu-fixture-v1'
  }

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
  let detail=false,layer,suppress=false
  function level(i){layer=new T.Group();layer.name='L'+i;root.add(layer)}
  const V=(a,b,c)=>new T.Vector3(a,b,c),v=a=>new T.Vector3(...a)
  function family(c){return c===oak||c===floor?'wood':c===slate||c===dark?'iron':c===stone?'stone':c===brass||c===steel?'metal':c===glass?'glass':'plaster'}
  const color=new T.Color()
  function shape(g,x,y,z,c,r=0,kind='matte'){
    // R5 modular fixtures replace these old visual batches. Preserve the
    // original seeded UV draws and geometry outside the revised zone.
    if(suppress){rnd();rnd();g.dispose();return}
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
    const parent=drapes.includes(layer)?layer:detail||kind==='rib'?close:fixed
    const group=kind==='light'||kind==='paper'||kind==='rib'?'light':
      kind==='glass'||kind==='interiorGlass'||kind==='silk'||kind==='wood'||kind==='stone'||kind==='ceramic'||kind==='plaster'?kind:
      kind==='cloth'||kind==='rug'?kind:
      kind==='metal'||kind==='iron'?metalBatch:'solid'
    bake(g,kind)
    const finish=c===0xd5d1c7&&kind==='ceramic'?'wc-glaze':kind==='roll'?'wc-paper':furniture?'cloth':group
    const key=parent.name+'_'+finish+'_'+furniture
    if(!bins.has(key))bins.set(key,{parent,geos:[],kind:finish,furniture})
    bins.get(key).geos.push(g.index?g.toNonIndexed():g)
  }
  const b=(x,y,z,w,h,d,c,r=0,k)=>shape(new T.BoxGeometry(w,h,d,Math.ceil(w/.60),Math.ceil(h/.58),Math.ceil(d/.60)),x,y,z,c,r,k)
  function round(x,y,z,w,h,d,rad,c,kind,ry=0,rx=0,rz=0,seg=1){
    let g=new RoundedBoxGeometry(w,h,d,seg,rad)
    if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz)
    shape(g,x,y,z,c,ry,kind)
  }
  function hit(x,y,z,w,h,d,clear=false){
    if(suppress)return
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
  function grid(nx,ny,fn,c,k,up=false){
    let p=[],ix=[]
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      p.push(...fn(i/nx,j/ny))
      if(i<nx&&j<ny){let u=i+j*(nx+1)
        if(up)ix.push(u,u+1+nx,u+1,u+1,u+1+nx,u+2+nx)
        else ix.push(u,u+1,u+1+nx,u+1,u+2+nx,u+1+nx)
      }
    }
    let g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals()
    shape(g,0,0,0,c,0,k)
  }
  function curtain(a,e,z,y,Y){
    grid(190,4,(u,t)=>[a+u*(e-a),y+t*(Y-y)+.011*Math.cos(u*183)*(1-t),z+.051*Math.sin(u*244+.47*Math.sin(u*29)+.68*t)+.022*Math.cos(u*75+t)],0xf3eddd,'silk')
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
    if(y>3){
      hit(x,y+.22,z,w,.44,.61,true)
      round(x,y+.166,z,w,.095,.60,.036,oak,'wood')
      for(const side of [-1,1]){
        for(const end of [-1,1])cyl(x+side*.68,y+.062,z+end*.22,.031,.124,oak)
        cloth(x+side*.398,y+.314,z,.784,.218,.61,0xacb7a8,0,0,0,.087,.003)
        cloth(x+side*.398,y+.622,z-.214,.792,.46,.158,0xd6cdbb,0,-.1,0,.073,.003)
      }
      cushion(x-.557,y+.58,z,.35,0xb99266,-.1,-.18)
      return
    }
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
    furniture='whole-bed-'+BEDS.find(spec=>spec.x===x).id
    hit(x,Y+.22,z,w+.075,.44,2.08,true)
    round(x,Y+.165,z,w+.082,.155,2.09,.027,oak,'wood')
    round(x,Y+.325,z,w,.217,2.04,.064,cream,'cloth')
    for(let j of (w<1.5?[0]:[-1,1]))cloth(x+j*w*.228,Y+.505,z-.694,w<1.5?.73:w*.435,.163,.507,0xf3eddf,j*.038,-.085,.015*j,.083,.008)
    const W=w+.036
    grid(30,17,(u,v)=>{
      const q=u*2-1,t=v*1.49-.414
      let dr=Math.pow(Math.abs(q),16),end=v**24
      return [x+q*(W*.5+.06)-q*dr*.036,Y+.506+.061*Math.exp(-v*11)-dr*.206-end*.214+.009*Math.cos(t*17+q*5)+.013*Math.sin(q*17+t*3.3)+.014*Math.sin(31*q+Math.sin(t*3)*2)*(.12+Math.abs(q)),z+t-.041*end+.019*Math.sin(q*7)]
    },0xf4f0e7,'cloth',true)
    grid(24,6,(u,v)=>{let q=u*2-1,d=Math.abs(q)**15;return [x+q*(W/2+.068)-q*d*.022,Y+.562-d*.301+.014*Math.sin(q*19+v)+.007*Math.cos(v*8+q*7),z+.364+v*.443+.017*Math.sin(q*5)]},BEDS.find(spec=>spec.x===x)?.runner??0x969c87,'rug',true)
    furniture=''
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

  // R2 garage shell, shutter, calibration volume and concrete floor are
  // independent of the original residential structure (garage.js).
  rect(-5.6,-5.6,7.4,1,0,.06,floor)
  rear(.06,3.12)
  rect(-5.6,-5.46,-5.46,-4.12,.06,3.12)
  // Keep the guest WC's west wall, jog the front half within old shoe-bench
  // space, remove the redundant first back wall and obsolete front lintel.
  for(let i=0;i<2;i++)rnd()
  rect(-2.51,-4.04,-2.37,-1.82,.06,3.12)
  for(let i=0;i<2;i++)rnd()
  rect(-1.80,.86,-1,1,.06,3.12)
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
  // 15 obsolete garage fittings/floor strips and 66 old car pieces:
  // keep their 162 UV random draws to preserve the original decoration
  // sequence outside the rebuilt garage. R3 now has a measured envelope.
  for(let i=0;i<162;i++)rnd()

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
  wetRooms({T,b,round,cyl,beam,shape,tube,hit,lamp,hide:fn=>{suppress=true;try{fn()}finally{suppress=false}}})
  suppress=true;solid(-1.525,.306,-.45,.45,.49,2.14,oak);suppress=false
  for(let k=0;k<23;k++)b(-1.765,1.75,-1.69+k*.108,.062,2.38,.049,oak)
  suppress=true;plant(-1.46,.56,-1.19,.176);suppress=false
  solid(.257,.51,-4.079,2.16,.90,.086,trim)
  b(.257,.988,-4.079,2.17,.075,.108,oak)
  // Keep the framed print inside the narrow entry wall between the slats and WC.
  b(-1.295,1.505,-1.786,.762,.96,.056,oak)
  b(-1.295,1.505,-1.751,.697,.89,.022,0xb8b39a)
  oval(-1.36,1.65,-1.728,.207,.207,.015,0xcc7646)
  // Millwork and kitchen: 2 real recessed bowls, swan necks and fluted door fronts.
  function kitchen(){
    // Solid for feet, not an invisible wall across open refrigerator shelves.
    // Exposed appliance cheeks/lid have separate LOS solids in kitchen.js.
    hit(4.43,.55,-5.09,3.48,.95,.735,true)
    const L=2.69,H=6.172
    b(4.43,.122,-5.095,3.34,.126,.57,0x695b4c)
    b(5.287,.564,-5.14,1.710,.769,.565,0x826e5b)
    // All under-counter fronts are built with the same ceramic finish in joinery.
    for(let i=0;i<30;i++)rnd()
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
    round(3.157,1.034,-5.046,.778,.019,.459,.008,0x282a29,'ceramic')
    for(let x of [2.988,3.326])shape(new T.TorusGeometry(.142,.002,4,40).rotateX(Math.PI/2),x,1.045,-5.055,0x6d6761)
    // R6 replaces the fixed kettle with the moving, pouring kettle.
    // Consume the former three surface offsets to preserve unrelated seeded decoration.
    for(let i=0;i<6;i++)rnd()
    for(let i=0;i<3;i++){
      let x=4.045+i*.125,h=.134+i*.041
      cyl(x,1.0225+h/2,-5.223,.052,h,i===1?0x575745:cream,'ceramic')
      cyl(x,1.0345+h,-5.223,.055,.024,oak,'wood')
    }
    round(5.88,1.26,-5.325,.283,.474,.032,.015,oak,'wood',.05,-.132)
    cyl(5.961,1.092,-5.052,.068,.139,0xded8c4,'ceramic')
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
        const tint=new T.Color(0xc9aa85).multiplyScalar(.895+rnd()*.175)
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
  hit(6.403,.312,.307,.671,.469,.67,true)
  hit(1.734,.844,.278,.219,1.524,.219,true)
  round(3.97,.086,-.655,4.65,.022,2.58,.01,0xe1d7c1,'rug')
  for(const i of [-1,1]){
    for(let j=0;j<3;j++)b(3.97+i*(2.185+j*.025),.098,-.655,.009,.001,2.54,0xb0a48e)
    for(let j=0;j<94;j++)b(3.97+i*2.348,.088,-1.90+j*.027,.071,.004,.009,0xd1c6a8,.14-rnd()*.28)
  }
  suppress=true;seat(3.88,.216,.082,3.48);suppress=false
  lathe(4.19,.096,-.646,[[0,0],[.203,0],[.210,.026],[.192,.218],[.156,.255],[.24,.282],[0,.29]],0x413b36,'wood')
  lathe(4.19,.096,-.646,[[0,.275],[.404,.275],[.45,.298],[.45,.341],[.428,.35],[0,.35]],0x936045,'wood',54)

  suppress=true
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
  suppress=false
  cyl(6.403,.305,.307,.261,.447,oak,'wood')
  cyl(6.403,.545,.307,.412,.038,floor,'wood',42)
  plant(6.313,.564,.32,.126)
  for(const z of [-5.405,.802])b(3.681,.137,z,7.31,.127,.036,trim)

  detail=false
  // Preserve the seeded decoration/tree sequence after removing the old
  // courtyard door: its 28 boxes each consumed two UV random samples.
  for(let i=0;i<56;i++)rnd()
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
  for(let i=1;i<64;i++) b(12.49+.14*i,1.565,.514,.072,1.87,.165,oak,.25)
  for(let y of [.66,2.54,2.98])b(16.9,y,.52,9.06,.086,.19,dark)
  rect(18,-5.46,18.12,-3.72,.06,3.02,trim);rect(18,-2.58,18.12,.26,.06,3.02,trim)
  rect(18.12,-5.46,21.26,.26,.06,.08,0xbab4ae)
  detail=true
  solid(19.69,.52,-5.025,2.9,.88,.75,linen)

  rect(18.12,-2.42,19.13,-2.32,.06,3.02,trim);rect(20.22,-2.42,21.26,-2.32,.08,3.02,trim)
  // R7: hollow storage with real hanging garments replaces the opaque block.
  hit(14.91,1.38,-5.09,2.62,2.62,.64,true)

  // A quiet suite. The return screen conceals the bed from the end of the gallery.
  solid(14.85,1.27,-2.66,3.34,2.42,.125,oak)
  for(let k=0;k<27;k++)b(13.24+k*.124,1.30,-2.58,.043,2.37,.043,0xd5a87a)
  b(14.85,.097,-1.116,3.31,.044,2.72,0xcabea9)
  bed(14.87,-1.478,.11,2.03)
  for(const x of [13.55,16.19]){
    hit(x,.318,-2.146,.49,.46,.54,true)
  }
  solid(17.51,.45,-.85,.60,.74,1.89,oak)
  plant(17.52,.85,-.35,.14)
  hit(10.71,1.01,-.796,.406,1.93,.378)
  hit(11.60,1.55,-3.31,.33,3.02,.32)
  hit(16.92,.256,1.12,8.97,.44,.77,true)
  detail=false
  // A courtyard occupied every day, with a covered return path.
  rect(7.40,-3.77,12.4,1.56,0,.036,0x87896b)
  rect(7.4,-3.77,9.64,1.3235,.036,.06,oak)
  // R9 owns the planks, stepping stones and playable bench. Preserve 40 UV draws.
  for(let i=0;i<40;i++)rnd()
  // Return the screen to both unequal facade depths. Posts join the cap
  // and stone sill, with the open batten rhythm continuing round the corner.
  // Turn inside the public signpost footprint (x=7.25, z=1.42).
  solid(7.495,.472,1.065,.30,.868,.13,stone)
  b(7.495,1.452,1.065,.30,.055,.13,oak)
  for(const x of [7.38,7.48,7.58])b(x,1.165,1.065,.044,.519,.098,oak)
  for(const [x,start] of [[7.57,1.13],[12.46,.40]]){
    const d=1.47-start,z=start+d/2
    solid(x,.472,z,.15,.868,d,stone)
    b(x,1.452,z,.15,.055,d,oak)
    for(const end of [start+.04,1.395])b(x,1.165,end,.14,.519,.074,oak)
    const count=Math.round((d-.115)/.109)
    for(let k=1;k<count;k++)b(x,1.165,start+.04+k*(d-.115)/count,.098,.519,.039,oak,.22)
  }
  solid(10.015,.471,1.395,4.74,.87,.143,stone)
  for(let j=0;j<43;j++)b(7.698+j*.109,1.165,1.39,.039,.519,.098,oak,.22)
  b(10.015,1.452,1.395,4.74,.055,.15,oak)
  for(let i=0;i<36;i++)rnd() // R9 individual rain-chain cups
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
  // Removed original tree, equal-scattered rocks and all courtyard shrubs.
  for(let i=0;i<27681;i++)rnd()
  b(16.92,.066,1.12,9.02,.126,1.01,soil)
  for(let i=0;i<26;i++){
    const x=12.76+.332*i,z=1.024+rnd()*.24
    rock(x,.135,z,.32,.166,.28,0x757261)
    clump(x,z,.76+rnd()*.62,i%3===1)
  }
  for(let i=0;i<2075;i++)rnd() // R9 leaves and ground cover
  detail=false
  for(const [x,z] of [[7.91,1.21],[10.13,.07],[9.89,-3.31],[12.05,1.14],[16.4,1.52],[20.96,1.43]]){
    if(x<12.4){for(let i=0;i<6;i++)rnd();continue} // R9 courtyard lamps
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
      // L-shaped public gallery. Keep sightlines open above the handrail.
      function balustrade(x,z,len,side=false){
        const piece=(y,h,depth,c,k)=>b(x,y,z,side?depth:len,h,side?len:depth,c,0,k)
        piece(3.837,1.00,.018,0xb7caca,'interiorGlass')
        piece(3.334,.058,.062,dark,'iron')
        piece(4.349,.025,.045,dark,'iron')
        piece(4.391,.06,.072,oak,'wood')
        for(const t of [-.492,0,.492])b(x+(side?0:t*len),3.84,z+(side?t*len:0),.026,1.05,.026,dark,0,'iron')
        hit(x,3.86,z,side?.072:len,1.12,side?len:.072,true)
      }
      balustrade(1.86,-2.55,2.92)
      balustrade(1.09,.43,1.38)
      balustrade(.40,-1.06,2.98,true)
      balustrade(3.32,-1.06,2.98,true)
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
  rect(7.4,-5.66,12.25,-3.26,3.02,3.23,slate)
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
  arc(4.95,1.90,.025,glass,36,"glass",-.048) // R7 twin drapes follow this arc.
  for(let y of [4.02,5.91])arc(y,.086,.127,dark)
  arc(6.185,.485,.19,wall)
  rear(3.3,6.36)

  // West bedroom and a compact bath. North-east washitsu is set behind the bow room.
  rect(-5.60,-5.46,-5.46,.86,3.30,6.36)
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
  bed(-4.48,-1.454,3.3,1.44)
  solid(-3.69,3.7,.529,2.5,.76,.56,floor)
  b(-4.1,4.121,.46,.51,.066,.31,0x637d73)
  // R7 reading shelf and independent lamps.
  rect(-2.07,-2.58,.04,.86,3.3,3.324,stone)
  solid(-.45,3.39,.051,.89,.132,1.38,0x695847)
  for(let k=0;k<10;k++)b(-.846+k*.088,3.461,.051,.083,.01,1.378,0xba996e,0,'wood')
  b(-.96,4.38,.148,.035,2.11,1.39,glass,0,'interiorGlass');hit(-.96,4.38,.148,.035,2.11,1.39,true)
  b(-1.04,4.83,.759,1.55,2.11,.036,cream,0,'interiorGlass')
  detail=false
  for(let i=0;i<2;i++)rnd() // retired rear wall return
  // The whole screen stacks at the rear. The partition ends at its last hinge.
  for(let i=0;i<12;i++)rnd()
  rect(4.19,-2.29,7.26,-2.17,3.30,6.36,trim)
  detail=true
  for(let i=0;i<2;i++)rnd()
  // The tea inlay shares the hall elevation.
  for(let i=0;i<12;i++)rnd()
  furniture='whole-alcove'
  hit(5.45,3.602,-4.995,2.32,.60,.842,true)
  for(const s of [-1,1])for(const t of [-1,1])
    round(5.45+s*.96,3.38,-4.995+t*.29,.077,.156,.077,.009,0x785338,'wood')
  round(5.45,3.527,-4.995,2.19,.155,.755,.044,0x785338,'wood')
  cloth(5.45,3.635,-5,2.32,.163,.825,0x647a73,0,0,0,.072,.003)
  for(const s of [-1,1]){
    const x=5.45+s*.487
    cloth(x,3.782,-4.919,.961,.211,.660,0x82978c,0,0,0,.085,.004)
    cloth(x,4.048,-5.258,.976,.614,.237,0x758c82,0,-.134,0,.115,.004)
    cloth(5.45+s*1.073,3.874,-5.006,.188,.434,.8,0x687f75,0,0,0,.086,.003)
    cushion(5.45+s*.739,4.055,-4.995,.388,s<0?0xc1a379:0xddd1b8,s*.19,-.22)
  }
  furniture=''
  cyl(5.84,3.665,-3.44,.438,.072,oak);cyl(5.84,3.466,-3.44,.148,.328,slate)
  hit(5.84,3.502,-3.44,.73,.4,.73,true)
  // R7 places two independent zabuton and their actual seat targets here.
  for(let i=0;i<6;i++)rnd() // removed projecting battens
  // A thickened edge to the void gives the upstairs passage light. Paper pendants hang in the opening.
for(let [x,z,y,r] of [[1.26,-1.75,4.55,.386],[2.021,-.58,3.70,.457],[2.78,-1.74,5.31,.28]])globe(x,y,z,r,1.08,6.36)

  detail=false
  // Bedroom entrance turns off the end of the overlook. Its pocket slides
  // toward the headboard wall so the pull clears the window seat approach.
  rect(4.48,-2.17,4.60,-1.58,3.30,6.36,trim)
  rect(4.48,-.48,4.60,.48,3.30,6.36,trim)
  rect(4.48,-1.58,4.60,-.48,5.66,6.36,trim)
  // Enclose only the private return: low oak sill, reeded screen to
  // standing eye level and a clear transom. No wall over the gallery rail.
  const screenX=3.185
  b(screenX,3.674,.47,2.59,.748,.08,0xbc9671,0,'wood')
  b(screenX,4.05,.47,2.59,.048,.103,oak,0,'wood')
  b(screenX,4.814,.47,2.59,1.48,.022,0xded9c9,0,'silk')
  b(screenX,5.969,.47,2.59,.782,.018,glass,0,'interiorGlass')
  for(let j=0;j<=4;j++)b(1.91+.6375*j,5.21,.47,.037,2.30,.077,oak,0,'wood')
  for(let j=0;j<4;j++)for(let k=1;k<=5;k++)b(1.91+.6375*j+k*.10625,4.81,.47,.012,1.48,.043,0xb39875,0,'wood')
  for(const y of [5.564,6.337])b(screenX,y,.47,2.59,.046,.076,oak,0,'wood')
  hit(screenX,4.83,.47,2.59,3.06,.08)
  rect(1.78,.43,1.89,1,3.30,6.36,trim)
  detail=true
  bed(6.22,-1.004,3.3,1.76)
  b(6.2,3.969,-2.104,2.056,1.21,.109,oak)
  b(6.21,4.421,-2.036,1.985,.036,.039,0xb6936e,0,'wood')
  furniture='whole-bow'
  seat(4.53,1.495,3.30,1.61,[4.66,4.53,2.36])
  furniture=''
  // R7 floor lamp and compact wardrobe keep the window/bed aisle clear.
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
  for(let i=0;i<66;i++)rnd() // R9 staggered weatherproof pavers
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
  // R9 canopy now protects the real stair opening; 8 UV draws preserved.
  for(let i=0;i<8;i++)rnd()
  solid(6.51,6.95,-4.82,1.17,.82,.65,trim)
  for(let i=0;i<3;i++)b(6.13+i*.37,6.95,-4.48,.285,.45,.05,slate)
  // R9 two individual outdoor seats, pots and table.
  for(let i=0;i<835;i++)rnd()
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
  suppress=true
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
  suppress=false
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
  // The sliding tracks own the jambs. Only bridge the space above the track.
  for(let j=0;j<8;j++)rnd()
  b(-.757,2.775,-3.09,.11,.69,1.0,trim)
  for(const x of [-3.025,-1.11])b(x,5.998,-2.64,1.09,.724,.12,trim)
  // Pale recessed bedroom ceiling, hanging artwork and night reading.
  b(16.916,2.995,-2.606,8.808,.045,5.669,0xf1eadf)
  b(9.867,2.994,-4.691,4.969,.045,1.548,0xcea57d,0,'wood')
  for(let i=0;i<25;i++)b(7.522+i*.198,2.963,-4.699,.011,.016,1.51,oak)
  for(let i of [-1,1]){
    let x=14.87+i*1.32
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
  sleepDetails({b,beam,cyl,round,grid,lathe,tube})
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
  suppress=true
  b(4.326,.491,-.784,.163,.01,.117,0x854f38,-.215,'cloth')
  cup(4.413,.446,-.515,.048,0x76857c)
  suppress=false

  detail=false
  level(4)
  // Front portal and trim. The road, passers-by, reflections and street furniture belong to the town.
  for(const sign of [-1,1])hit(sign*.928,1.36,.99,.144,2.61,.11)
  hit(0,.05,1.27,2.374,.10,.75,true)
  hit(.017,.05,1.829,2.417,.10,.365,true)
  // Recessed bronze portal. A continuous fascia replaces the glass strips.
  for(const side of [-1,1]){
    b(side*.933,1.343,1.014,.134,2.486,.092,0x402e25,0,'wood')
    b(side*.858,1.343,1.039,.014,2.486,.035,0xb38a54,0,'metal')
  }
  b(0,2.543,1.012,1.73,.142,.092,0x402e25,0,'wood')
  b(0,2.464,1.037,1.73,.014,.034,0xb38a54,0,'metal')
  for(let j=0;j<10;j++)rnd()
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
  for(let x of [-.987])curtain(x-.535,x+.526,.798,3.806,5.85)
  // Miscellaneous service details, porch stoop, mail slot and drain grids
  b(0,.05,1.27,2.374,.10,.75,0x938878,0,'stone')
  b(.017,.082,1.829,2.417,.036,.365,0xab9f8f,0,'stone')
  b(-1.56,1.285,1.044,.365,.544,.084,0x433e38)
  b(-1.566,1.471,1.09,.298,.028,.03,0x191a1a)
  b(-1.57,1.378,1.097,.207,.094,.018,brass)
  for(let i=0;i<4;i++)b(-1.629+i*.038,1.38,1.109,.024,.049,.009,dark)
  for(let j=0;j<12;j++)b(-1.684+j*.022,1.135,1.095,.012,.142,.016,dark)
  for(let x of [-5.563,7.364]){
    cyl(x,x<0?4.78:3.217,1.071,.052,x<0?3.18:6.346,0x989089,'iron')
    for(let j=0;j<4;j++){
      if(x<0&&j<2){rnd();rnd();continue}
      cyl(x,.352+1.686*j,1.071,.064,.052,0x605b57,'iron')
    }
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
  for(let i=0;i<48;i++)rnd() // R9 reduced palmate-leaf LOD, not solid crown blobs.
  for(let i=0;i<18;i++)crown(12.75+.48*i,.26,1.12,.47,.32,.382,0x57703d)
  // Seven mullions and both end jambs stay structural with either curtain position.
  for(let i=-4;i<=4;i++){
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
  for(const x of [-1.406,1.415]){
    const w=x<0?.788:.803
    for(let row=0;row<8;row++){
      b(x,.256+row*.368,1.016,w,.358,.032,row%3?0xb9afa1:0xb0a593,0,'stone')
    }
  }
  // The obsolete five decorative garage lintel bands are now a real roller box.
  for(let i=0;i<10;i++)rnd()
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
  for(const {parent,geos,kind,furniture} of bins.values()){
    const g=mergeGeometries(geos,false)
    if(!kind.startsWith('wc-')&&kind!=='iron'&&kind!=='ceramic'&&kind!=='interiorGlass')g.deleteAttribute('normal')
    const m=new T.Mesh(g,kind==='wc-glaze'?porcelain:kind==='wc-paper'?tissue:material(kind))
    if(kind==='light'||kind==='paper'||kind==='rib')m.userData.townShadow={cast:false}
    m.name=furniture||kind
    parent.add(m)
    for(let x of geos)x.dispose()
  }
  function curtainWidth(open){
    const scale=1-.864*open
    drapes.forEach((part,i)=>{
      part.scale.x=scale
      part.position.x=(1-scale)*(i?7.37:1.85)
    })
  }
  return {curtainWidth}
}
