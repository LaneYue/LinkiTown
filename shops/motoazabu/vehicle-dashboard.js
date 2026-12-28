// R4 W465 G450 d • left-hand-drive cabin, metres in vehicle-local coordinates.
// Facing +Z as a passenger; X<0 is the passenger seat. All UI graphics
// are original vectors in scene geometry (no file, canvas, DOM or web dependency).
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const PI=Math.PI,TAU=2*PI
const V=(x,y,z)=>new T.Vector3(x,y,z)
const groups=(parent,name,x=0,y=0,z=0)=>{const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g}
const facing=(parent,name,x,y,z,tilt=0)=>{const g=groups(parent,name,x,y,z);g.rotation.order='YXZ';g.rotation.set(-tilt,PI,0);return g}
// A rounded control moulding; radii never exceed 1/2 of the narrow section.
function rb(w,h,d,r=.004,n=2){if(Math.min(w,h,d)<.008)return new T.BoxGeometry(w,h,d);return new RoundedBoxGeometry(w,h,d,n,Math.min(r,Math.min(w,h,d)/2-.0001))}
function disc(r,d,n=28){return new T.CylinderGeometry(r,r,d,n).rotateX(PI/2)}
function beam(a,b,t,d){
  const g=new T.BoxGeometry(Math.hypot(b[0]-a[0],b[1]-a[1]),t,d)
  return g.rotateZ(Math.atan2(b[1]-a[1],b[0]-a[0])).translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2)
}
function tube(points,r,n=8){
  const p=points.map(p=>V(...p));return new T.TubeGeometry(new T.CatmullRomCurve3(p),Math.max(6,3*p.length),r,n,false)
}
function sector(r,t,start,length,n=40){const g=new T.RingGeometry(r-t/2,r+t/2,n,1,start,length);return g}
// One material batch per independent assembly. Display contents may be
// switched off without removing the glass, screen backing or dashboard.
function writer(root,quality=2){
  const bins=new Map()
  const add=(m,g,name)=>{if(!m){g.dispose();return}if(g.index){const o=g.toNonIndexed();g.dispose();g=o}g.clearGroups();let a=bins.get(m);if(!a)bins.set(m,a={geos:[],labels:new Set()});a.geos.push(g);a.labels.add(name)}
  const at=(m,g,name,x=0,y=0,z=0)=>add(m,g.translate(x,y,z),name)
  const box=(m,name,x,y,z,w,h,d,r=.004,n=quality)=>at(m,rb(w,h,d,r,n),name,x,y,z)
  const plate=(m,name,x,y,z,w,h)=>at(m,new T.PlaneGeometry(w,h),name,x,y,z)
  const line=(m,name,x,y,z,X,Y,w,d=.001)=>add(m,beam([x,y,z],[X,Y,z],w,d),name)
  const flush=()=>{for(const [m,{geos,labels}] of bins){const geometry=mergeGeometries(geos,false),mesh=new T.Mesh(geometry,m);mesh.name=[...labels][0];mesh.userData.parts=[...labels];root.add(mesh);for(const g of geos)g.dispose()}bins.clear()}
  return {add,at,box,plate,line,flush}
}
// Thin, readable LED-style dot typography, drawn from authored 5x7 glyphs.
const font={
  '0':['01110','10001','10011','10101','11001','10001','01110'],
  '1':['00100','01100','00100','00100','00100','00100','01110'],
  '2':['01110','10001','00001','00010','00100','01000','11111'],
  '3':['11110','00001','00001','01110','00001','00001','11110'],
  '4':['00010','00110','01010','10010','11111','00010','00010'],
  '5':['11111','10000','10000','11110','00001','00001','11110'],
  '6':['01110','10000','10000','11110','10001','10001','01110'],
  '7':['11111','00001','00010','00100','01000','01000','01000'],
  '8':['01110','10001','10001','01110','10001','10001','01110'],
  '9':['01110','10001','10001','01111','00001','00001','01110'],
  A:['01110','10001','10001','11111','10001','10001','10001'],
  B:['11110','10001','10001','11110','10001','10001','11110'],
  C:['01111','10000','10000','10000','10000','10000','01111'],
  D:['11110','10001','10001','10001','10001','10001','11110'],
  E:['11111','10000','10000','11110','10000','10000','11111'],
  F:['11111','10000','10000','11110','10000','10000','10000'],
  G:['01111','10000','10000','10111','10001','10001','01111'],
  H:['10001','10001','10001','11111','10001','10001','10001'],
  I:['01110','00100','00100','00100','00100','00100','01110'],
  K:['10001','10010','10100','11000','10100','10010','10001'],
  L:['10000','10000','10000','10000','10000','10000','11111'],
  M:['10001','11011','10101','10101','10001','10001','10001'],
  N:['10001','11001','10101','10011','10001','10001','10001'],
  O:['01110','10001','10001','10001','10001','10001','01110'],
  P:['11110','10001','10001','11110','10000','10000','10000'],
  R:['11110','10001','10001','11110','10100','10010','10001'],
  S:['01111','10000','10000','01110','00001','00001','11110'],
  T:['11111','00100','00100','00100','00100','00100','00100'],
  U:['10001','10001','10001','10001','10001','10001','01110'],
  V:['10001','10001','10001','10001','01010','01010','00100'],
  W:['10001','10001','10001','10101','10101','11011','10001'],
  X:['10001','10001','01010','00100','01010','10001','10001'],
  Y:['10001','10001','01010','00100','00100','00100','00100'],
  ':':['00000','00100','00100','00000','00100','00100','00000'],
  '.':['00000','00000','00000','00000','00000','00100','00100'],
  '/':['00001','00001','00010','00100','01000','10000','10000'],
  '+':['00000','00100','00100','11111','00100','00100','00000'],
  '-':['00000','00000','00000','11111','00000','00000','00000']
}
function text(w,m,str,x,y,z,height,{align='center'}={}){
  const p=height/7,step=p*6,off=align==='left'?0:-(str.length*step-p)*.5
  const pos=[],uv=[]
  const quad=(X,Y)=>{const a=p*.48;for(const [xx,yy] of [[X-a,Y-a],[X+a,Y-a],[X+a,Y+a],[X-a,Y-a],[X+a,Y+a],[X-a,Y+a]]){pos.push(xx,yy,z);uv.push(0,0)}}
  for(const [i,ch] of [...str.toUpperCase()].entries())for(const [j,row] of (font[ch]||[]).entries()){
    // join adjacent pixels into continuous face strokes instead of separate dots
    for(let k=0;k<5;k++)if(row[k]==='1')quad(x+off+i*step+k*p,y+(3-j)*p)
  }
  if(!pos.length)return
  const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();w.add(m,g,'screen-vector-typography')
}
function sectionSurface(rows){
  const pos=rows.flat(2),ix=[],cols=rows[0].length
  for(let j=0;j<rows.length-1;j++)for(let k=0;k<cols-1;k++){
    const a=j*cols+k,b=a+cols,c=b+1,d=a+1;ix.push(a,c,b,a,d,c)
  }
  const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(pos,3));const uv=[];for(let i=0;i<pos.length;i+=3)uv.push(pos[i]*2,pos[i+1]*2)
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g
}
function star(w,m,r,z){
  w.at(m,new T.TorusGeometry(r,.0019,6,32),'steering-star-rim',0,0,z)
  for(let i=0;i<3;i++){
    const a=TAU*i/3;w.add(m,beam([0,0,z],[r*.88*Math.sin(a),r*.88*Math.cos(a),z],.0035,.0016),'steering-star-spokes')
  }
}
export function buildDashboard(root,m,detail='near'){
  const close=detail==='near',middle=detail!=='far'
  const write=g=>writer(g,close?2:1)
  const M={...m,bright:m.white||m.coolLight||m.trimSilver,dim:m.screenDim||m.metal,ui:m.screen||m.coolLight||m.trimSilver,acc:m.woodDark||m.leather,metal:m.trimSilver||m.metal}
  const assembly=groups(root,'left-hand-drive-dashboard'),fixed=write(assembly)
  const ambient=groups(assembly,'dashboard-ambient-lines'),A=write(ambient)
  if(!middle){
    fixed.box(M.leatherDark,'distant-dashboard-silhouette',0,1.095,.909,1.44,.306,.32,.018,1)
    fixed.box(M.black,'distant-display-shadow',.266,1.188,.738,.63,.11,.006,0)
    const sw=facing(assembly,'distant-steering-wheel',.427,1.135,.665,.245),W=write(sw)
    W.at(M.leatherDark,new T.TorusGeometry(.171,.0175,6,24),'black-steering-wheel-rim',0,0,0)
    W.at(M.black,disc(.066,.026,12),'distant-steering-wheel-hub');W.flush()
    fixed.flush()
    return {instrument:groups(assembly,'instrument-powered-content'),centerScreen:groups(assembly,'center-mbux-powered-content'),ambient,controls:{},steering:sw}
  }
  // Upper dashboard palm rest: deep grain/leather curved top, taper at the doors.
  const xs=[-.742,-.712,-.654,-.565,-.42,-.20,0,.22,.42,.565,.654,.712,.742]
  const shape=xs.map((x,i)=>{
    const d=Math.pow(Math.abs(x)/.742,6),h=1.266-.027*d,za=.785+.070*d
    return [[x,1.019+.012*d,za],[x,1.094,za-.016],[x,1.174,za-.016],[x,h-.031,za-.002],[x,h,za+.065],[x,h-.007,1.038],[x,h-.034,1.09]]
  })
  // Row ordering generates outward normals (upper deck +Y, rear fascia -Z).
  fixed.add(M.leatherDark,sectionSurface(shape),'sculpted-upper-leather-dash')
  fixed.box(M.leatherDark,'dashboard-lower-moulding',0,1.055,.902,1.46,.201,.286,.048)
  fixed.box(M.leatherDark,'driver-knee-panel',.442,.948,.909,.532,.132,.245,.023)
  fixed.box(M.leatherDark,'passenger-glovebox-cover',-.445,.980,.887,.53,.153,.226,.020)
  fixed.box(M.black,'glovebox-seam',-.448,.987,.769,.489,.102,.006,.012)
  fixed.box(M.leather,'glovebox-leather-face',-.448,.987,.762,.475,.092,.018,.011)
  fixed.box(M.metal,'glovebox-recessed-latch',-.446,1.019,.749,.073,.015,.008,.003)
  // Broad, continuous satin accent rail; restrained cognac/bronze below the gloss fascia.
  fixed.box(M.acc,'dash-brown-trim-band',0,1.075,.770,1.374,.072,.025,.008)
  fixed.box(M.metal,'dashboard-satin-border',0,1.113,.755,1.408,.015,.009,.003)
  fixed.box(M.black,'trim-shadow-gap',0,1.037,.755,1.317,.009,.008,.002)
  if(middle){
    A.box(M.ambient,'dash-underside-ambient-line',0,1.044,.750,1.302,.005,.005,.001)
    for(const s of [-1,1]){
      fixed.add(M.stitch,tube([[s*.735,1.221,.849],[s*.66,1.239,.827],[s*.56,1.242,.817],[s*.30,1.242,.811],[0,1.242,.813]],.0011,5),'top-dashboard-stitched-line')
    }
    if(close)for(let k=-25;k<=25;k++)fixed.box(M.stitch,'glovebox-seam-pick',k*.024,1.033,.750,.009,.0012,.0012,0)
  }
  // Four physical turbine vents: individually raised blades in recessed wells.
  for(const [i,x,y,z] of [[0,-.655,1.095,.745],[1,-.107,1.017,.713],[2,.107,1.017,.713],[3,.655,1.095,.745]]){
    const g=facing(assembly,'round-turbine-air-vent-'+(i+1),x,y,z,i===1||i===2?.11:0),w=write(g)
    w.box(M.metal,'turbine-brushed-surround',0,0,-.005,.140,.139,.023,.021)
    w.at(M.black,disc(.061,.015),'vent-recess-and-shadow',0,0,.011)
    w.at(M.metal,new T.TorusGeometry(.057,.0045,6,close?40:20),'vent-machined-rim',0,0,.021)
    w.at(M.rubber,new T.TorusGeometry(.049,.0033,6,close?40:20),'vent-inner-seal',0,0,.022)
    for(let j=0;j<(close?11:7);j++){
      const a=j*TAU/(close?11:7);const v=rb(.030,.0045,.007,.0015,1).translate(.030,0,.019).rotateZ(a+.18)
      w.add(j%2===0?M.metal:M.plastic,v,'individual-turbine-fan-blade')
    }
    w.at(M.black,disc(.014,.010,16),'vent-center-black-hub',0,0,.023)
    w.at(M.metal,disc(.008,.004,16),'vent-direction-knob',0,0,.030)
    if(middle){const ag=facing(ambient,'vent-ambient-ring-'+i,x,y,z,i===1||i===2?.11:0),aw=write(ag);aw.at(M.ambient,new T.TorusGeometry(.052,.0013,5,28),'vent-night-light-edge',0,0,.025);aw.flush()}
    w.flush()
  }
  // Horizontal safety grab handle is characteristic of the G's passenger dash.
  const hand=facing(assembly,'passenger-safety-grab-handle',-.423,1.146,.757)
  const H=write(hand)
  for(const s of [-1,1])H.box(M.metal,'grab-handle-fitted-base',s*.155,0,-.006,.050,.055,.046,.010)
  H.add(M.leatherDark,tube([[-.151,0,.013],[-.15,0,.044],[-.121,0,.061],[.121,0,.061],[.15,0,.044],[.151,0,.013]],.019,close?10:6),'sculpted-passenger-grab-bar')
  H.add(M.metal,tube([[-.143,-.012,.015],[-.142,-.012,.039],[-.115,-.012,.05],[.115,-.012,.05],[.142,-.012,.039],[.143,-.012,.015]],.0035,5),'grab-bar-fine-metal-edge')
  H.flush()
  // Physical hood and two separate black screens, not one glowing billboard.
  // Top of enclosure remains below the windscreen belt (1.267m).
  fixed.box(M.leatherDark,'paired-screen-hood',.266,1.194,.827,.643,.152,.121,.019)
  const instrument=groups(assembly,'instrument-powered-content')
  const centerScreen=groups(assembly,'center-mbux-powered-content')
  function screenGeometry(cx,powered,name,w=.286,h=.119){
    const g=facing(assembly,name,cx,1.194,.752,.16),s=write(g)
    s.box(M.black,'display-glossy-surround',0,0,0,w+.025,h+.019,.016,.005)
    s.box(M.black,'display-dark-glass-face',0,0,.010,w,h,.004,.002)
    s.flush()
    // the contents share the same plane and are independently switchable.
    const gg=facing(powered,name+'-pixels',cx,1.194,.752,.16)
    return {g:gg,w:write(gg),z:.014}
  }
  const i=screenGeometry(.427,instrument,'driver-instrument-screen',.291,.123)
  const c=screenGeometry(.102,centerScreen,'center-touchscreen',.302,.123)
  if(close){
    const B=i.w,z=i.z
    // Parked instrument: two gauges with distinct ticks, zero speed, no engine revs.
    B.plate(M.dim,'instrument-navy-background',0,0,z,.279,.112)
    B.plate(M.black,'instrument-center-status-field',0,-.010,z+.00045,.080,.074)
    for(const [j,x] of [-.083,.083].entries()){
      const cy=-.004,r=.045
      B.at(M.black,disc(r,.0015,32),'instrument-dial-dark-face',x,cy,z+.0014)
      B.at(M.ui,sector(r,.0021,-PI*.26,PI*1.52,close?44:24),'illuminated-instrument-gauge-arc',x,cy,z+.0025)
      for(let k=0;k<=10;k++){
        const a=PI*.75-PI*1.50*k/10,outer=r-.003,inner=r-(k%2===0?.011:.006)
        B.line(M.bright,'instrument-dial-tick',x+Math.sin(a)*outer,cy+Math.cos(a)*outer,z+.003,x+Math.sin(a)*inner,cy+Math.cos(a)*inner,k%2===0?.0018:.001)
      }
      const a=-PI*.75;B.line(M.ambient,'instrument-parked-needle',x,cy,z+.0036,x+Math.sin(a)*.034,cy+Math.cos(a)*.034,.0017)
      text(B,M.bright,'0',x,cy+.001,z+.0048,.020)
      text(B,M.bright,j===0?'KM/H':'RPM',x,cy-.024,z+.0048,.0065)
    }
    text(B,M.bright,'P',0,.014,z+.005,.024)
    text(B,M.bright,'18.5 C',0,-.013,z+.005,.008)
    text(B,M.dim,'G 450 D',0,-.032,z+.005,.0062)
    text(B,M.bright,'21:08',-.111,.044,z+.004,.008)
    text(B,M.bright,'PARK',.105,.044,z+.005,.007)
    B.flush()
    const C=c.w,zz=c.z
    C.plate(M.dim,'mbux-original-dark-blue-background',0,0,zz,.289,.113)
    C.plate(M.black,'mbux-navigation-bg',-.044,-.003,zz+.001,.193,.090)
    // Original schematic town map with several orthogonal streets, not a downloaded map.
    const paths=[[[-.124,-.036],[-.10,-.015],[-.066,-.015],[-.066,.011],[-.018,.011],[-.002,.027],[.037,.027]], [[-.124,.021],[-.09,.006],[-.09,-.036]],[[-.045,-.045],[-.045,-.028],[.012,-.028],[.020,-.042]], [[-.13,.038],[-.046,.038],[-.028,.017],[-.029,-.01]]]
    for(let j=0;j<paths.length;j++){let path=paths[j];for(let k=0;k<path.length-1;k++)C.line(j===0?M.ui:M.metal,'mbux-map-road',...path[k],zz+.002,...path[k+1],j===0?.004:.0018,.0004)}
    C.at(M.bright,new T.CircleGeometry(.0035,12),'map-current-location',-.016,.012,zz+.0026)
    C.plate(M.black,'current-drive-mode-tile',.097,.014,zz+.001,.082,.052)
    text(C,M.bright,'PARK',.097,.017,zz+.003,.010)
    text(C,M.bright,'G450D',.097,.002,zz+.003,.0075)
    C.plate(M.black,'parked-comfort-tile',.097,-.027,zz+.001,.082,.024)
    text(C,M.bright,'22.0 C',.097,-.026,zz+.003,.009)
    text(C,M.bright,'NAVIGATION',-.04,.046,zz+.0032,.0068)
    text(C,M.bright,'MBUX',.097,.046,zz+.0032,.0068)
    text(C,M.bright,'HOME',-.107,-.047,zz+.003,.0058)
    text(C,M.bright,'MEDIA',-.047,-.047,zz+.003,.0058)
    text(C,M.bright,'CAR',.020,-.047,zz+.003,.0058)
    C.flush()
  }else{
    i.w.plate(M.ui,'simplified-park-instrument',0,0,i.z,.24,.087);i.w.flush()
    c.w.plate(M.dim,'simplified-touchscreen',0,0,c.z,.265,.087);c.w.flush()
  }
  // Center stack ends at z=.64, aligned to the separate transmission console.
  const stack=facing(assembly,'center-hvac-controls',0,.924,.687,.30),SW=write(stack)
  fixed.box(M.leatherDark,'center-stack-moulded-body',0,.958,.805,.386,.249,.214,.026)
  SW.box(M.black,'center-climate-recess',0,0,-.010,.350,.076,.021,.009)
  SW.box(M.metal,'center-climate-machined-edge',0,.036,-.001,.354,.009,.010,.002)
  for(const [i,label] of ['AUTO','-','+','A/C','FAN','-','+','SYNC'].entries()){
    const x=(i-3.5)*.042
    SW.box(M.metal,'individual-hvac-key',x,.003,.008,.035,.019,.014,.004)
    SW.box(M.black,'hvac-backlit-key-face',x,.003,.016,.030,.014,.002,.001)
    if(close)text(SW,M.bright,label,x,.003,.018, label.length>2?.004:.006)
  }
  if(close){
    text(SW,M.bright,'22.0',-.126,.025,.015,.007);text(SW,M.bright,'22.0',.126,.025,.015,.007)
    for(let j=0;j<3;j++)SW.box(M.ui,'fan-level-indicator',-.012+j*.012,-.021,.007,.008,.002,.002,0)
  }
  SW.flush()
  const lock=facing(assembly,'three-differential-switches',0,1.016,.704,.10),L=write(lock)
  L.box(M.metal,'three-traction-switches-plate',0,0,-.003,.064,.100,.018,.007)
  for(let k=0;k<3;k++){
    const y=.029-.029*k
    L.box(M.black,'individual-lock-switch',0,y,.009,.047,.019,.016,.003)
    if(close){L.line(M.bright,'lock-switch-axle-icon',-.013,y,.019,.013,y,.0017);L.line(M.bright,'lock-switch-axle-icon',-.007,y-.004,.019,-.007,y+.004,.0017);L.line(M.bright,'lock-switch-axle-icon',.007,y-.004,.019,.007,y+.004,.0017);L.box(M.dim,'traction-status-led',.017,y+.006,.017,.006,.002,.002,0)}
  }
  L.flush()
  // Steering wheel faces the driver; the top tilts away by 14 degrees.
  const steering=facing(assembly,'lhd-leather-steering-wheel',.427,1.135,.665,.245),W=write(steering)
  const r=.171,torus=new T.TorusGeometry(r,.0175,close?12:8,close?64:40)
  const attr=torus.attributes.position
  for(let j=0;j<attr.count;j++){const y=attr.getY(j);if(y<-.151){attr.setY(j,-.151+(y+.151)*.32)}}
  torus.computeVertexNormals()
  W.at(M.leatherDark,torus,'black-nappa-steering-wheel-rim',0,0,0)
  if(close){
    for(let j=0;j<122;j++){
      const a=(j+.5)*TAU/122
      let y=r*Math.sin(a);if(y<-.151)y=-.151+(y+.151)*.32
      W.add(M.stitch,rb(.006,.0011,.0012,0).rotateZ(a+PI/2).translate(r*Math.cos(a),y,.0173),'wheel-rim-double-stitch')
    }
  }
  // Grained horn pad and the chrome star formed independently.
  W.at(M.leatherDark,disc(.071,.045,close?40:24),'steering-airbag-hub',0,0,.019)
  W.at(M.metal,new T.TorusGeometry(.066,.002,6,32),'steering-horn-rim',0,0,.044)
  star(W,M.metal,.039,.0455)
  for(const s of [-1,1]){
    const v1=beam([s*.057,.015,-.001],[s*.158,.035,0],.025,.025);W.add(M.metal,v1,'double-spoke-upper-satin-frame')
    const v2=beam([s*.06,-.017,-.002],[s*.158,-.025,-.001],.019,.022);W.add(M.metal,v2,'double-spoke-lower-satin-frame')
    W.box(M.black,'wheel-touch-sensor-panel',s*.110,.020,.016,.067,.035,.013,.004)
    W.box(M.black,'wheel-control-panel-lower-pad',s*.116,-.020,.012,.055,.018,.008,.003)
    W.box(M.metal,'steering-capacitive-thumb-switch',s*.108,.017,.024,.016,.016,.003,.002)
    if(close){
      for(let k=0;k<2;k++)W.box(M.dim,'wheel-haptic-button-icon',s*(.143-k*.014),.027,.025,.007,.003,.002,0)
      text(W,M.bright,s<0?'SET':'VOL',s*.116,-.020,.018,.0058)
    }
    W.add(M.metal,beam([s*.020,-.052,0],[s*.043,-.145,-.001],.015,.018),'twin-bottom-metal-spoke')
    W.add(M.black,beam([s*.02,-.05,-.003],[s*.036,-.14,-.004],.007,.014),'steering-bottom-spoke-dark-inlay')
    // Paddles behind wheel are satin on both sides and have distinct stalks.
    W.add(M.metal,rb(.018,.082,.006,.004,1).rotateZ(s*.12).translate(s*.125,.059,-.024),'steering-wheel-paddle')
    W.add(M.black,beam([s*.055,.002,-.065],[s*.176,.057,-.071],.016,.016),'column-control-stalk')
    W.box(M.black,'stalk-end-switch',s*.176,.057,-.071,.027,.019,.023,.003)
    if(s>0&&middle)text(W,M.bright,'P',s*.176,.057,-.058,.006) // LHD gear selector on the driver-right stalk.
  }
  W.at(M.black,disc(.046,.110,18),'steering-column-rear-tube',0,0,-.075)
  W.flush()
  // Separate real clickable light knob on the outboard driver's lower panel.
  const knobPanel=facing(assembly,'driver-headlight-controls',.683,.942,.777,.10),K=write(knobPanel)
  K.box(M.black,'light-switch-recess',0,0,-.001,.112,.064,.018,.008)
  K.at(M.metal,new T.TorusGeometry(.026,.0025,6,28),'light-switch-chrome-bezel',-.011,0,.014)
  K.at(M.black,disc(.023,.005,24),'light-switch-fixed-ring',-.011,0,.012)
  if(middle)text(K,M.bright,'AUTO',.026,.020,.015,.005)
  K.flush()
  const lightSwitch=new T.Mesh(disc(.019,.018,close?32:20),M.plastic)
  lightSwitch.name='vehicle-light-switch';lightSwitch.position.set(-.011,0,.024);knobPanel.add(lightSwitch)
  const key=new T.Mesh(rb(.016,.003,.008,.0005,1),M.metal);key.name='headlight-control-marker';key.position.set(.000,.008,.010);lightSwitch.add(key)
  lightSwitch.userData.role='headlight-control'
  // Nearby separate interior lighting switch, with its own physical face.
  const cabinLight=new T.Mesh(rb(.025,.020,.014,.003,1),M.plastic)
  cabinLight.name='vehicle-cabin-light-switch';cabinLight.position.set(.034,-.010,.016);knobPanel.add(cabinLight)
  cabinLight.userData.role='cabin-light-control'
  const icon=write(cabinLight)
  icon.at(M.bright,sector(.005,.0011,0,PI,10),'cabin-lamp-symbol',0,.001,.008)
  icon.line(M.bright,'cabin-lamp-symbol',-.005,.001,.008,.005,.001,.0010)
  for(let k=-1;k<=1;k++)icon.line(M.bright,'cabin-lamp-symbol',k*.003,-.002,.008,k*.004,-.005,.0010)
  icon.flush()
  const ignition=facing(assembly,'ignition-panel',.159,1.09,.629,.28)
  const starter=new T.Mesh(disc(.039,.014,32),new T.MeshBasicMaterial({color:0x932b21}))
  starter.name='vehicle-engine-start';ignition.add(starter)
  const badge=write(starter)
  badge.at(M.metal,new T.TorusGeometry(.039,.003,6,32),'starter-trim',0,0,.006)
  text(badge,M.bright,'START',0,.008,.008,.011)
  text(badge,M.bright,'STOP',0,-.009,.008,.011)
  badge.flush()
  // Pedals are on the left-hand footwell, below the left steering column.
  if(middle){
    const pedal=facing(assembly,'driver-pedal-controls',.425,.640,.924,.42),P=write(pedal)
    P.box(M.black,'brake-lever',-.060,-.024,-.015,.015,.085,.008,.003)
    P.box(M.metal,'brake-pedal-plate',-.060,0,.005,.057,.060,.013,.004)
    P.box(M.metal,'accelerator-pedal-plate',.056,-.013,.000,.026,.093,.009,.003)
    for(let j=0;j<5;j++){
      P.box(M.rubber,'pedal-grip',-.060,-.022+j*.011,.013,.043,.003,.002,0)
      P.box(M.rubber,'pedal-grip',.056,-.042+j*.015,.006,.021,.004,.002,0)
    }
    P.flush()
  }
  A.flush();fixed.flush()
  return {instrument,centerScreen,ambient,controls:{starter,headlight:lightSwitch,headlightKnob:lightSwitch,cabinLight},steering}
}
