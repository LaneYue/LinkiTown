// W465 G 450 d, metres: +Z nose, Y=0 at the tyre contact plane.
// The four-louvre combustion grille is intentionally NOT the G63 vertical grille.
// Original profiles and optical assemblies; no model, image, font or DOM dependency.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const TAU=Math.PI*2,PI=Math.PI
const V=(x,y,z)=>new T.Vector3(x,y,z)
function group(parent,name){
  const g=new T.Group();g.name=name;parent.add(g);return g
}
// XY rounded outline, counterclockwise when viewed from +Z.
function outline(w,h,r,n){
  r=Math.max(.00001,Math.min(r,w*.498,h*.498))
  const pts=[]
  for(let i=0;i<4;i++)for(let j=0;j<=n;j++){
    const a=(i+j/n)*PI/2
    pts.push([(i===0||i===3?1:-1)*(w/2-r)+r*Math.cos(a),
      (i<2?1:-1)*(h/2-r)+r*Math.sin(a)])
  }
  return pts
}
function meshGeo(pos,ix){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  // Add common UV for host finishes and deterministic merging with Three primitives.
  const uv=[]
  for(let i=0;i<pos.length;i+=3)uv.push(pos[i]*2+pos[i+2],pos[i+1]*2)
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g
}
// Smooth curved corner, crisp machined bevel; a genuinely open ring when rim>0.
function panel(w,h,depth,r,bevel,steps,rim=0){
  // Millimetre grille webs do not need a bevelled 24-sided footprint.
  // Keep the proper squircle and barrel curvature only where it survives a pixel.
  if(!rim&&Math.min(w,h)<=.015&&r<=.005)return new T.BoxGeometry(w,h,depth)
  if(Math.min(w,h)<=.050){steps=Math.min(2,steps);if(depth<=.009)bevel=0}
  const b=Math.min(bevel,depth*.42,Math.min(w,h)*.08),pos=[],ix=[]
  const rings= b>1e-6?[[w-2*b,h-2*b,-depth/2],[w,h,-depth/2+b],[w,h,depth/2-b],[w-2*b,h-2*b,depth/2]]:[[w,h,-depth/2],[w,h,depth/2]]
  const N=4*(steps+1)
  function addRing(ww,hh,z,rad){const start=pos.length/3;for(const [x,y] of outline(ww,hh,rad,steps))pos.push(x,y,z);return start}
  function quad(a,b,c,d){ix.push(a,b,c,a,c,d)}
  const starts=rings.map(([ww,hh,z])=>addRing(ww,hh,z,r-(w-ww)/2))
  for(let j=1;j<starts.length;j++)for(let i=0;i<N;i++){
    const k=(i+1)%N;quad(starts[j-1]+i,starts[j-1]+k,starts[j]+k,starts[j]+i)
  }
  const back=starts[0],front=starts[starts.length-1]
  if(rim>0){
    const iw=w-2*rim,ih=h-2*rim,ir=Math.max(.0001,r-rim)
    const ib=addRing(iw,ih,-depth/2,ir),it=addRing(iw,ih,depth/2,ir)
    for(let i=0;i<N;i++){const k=(i+1)%N
      quad(front+i,front+k,it+k,it+i);quad(back+k,back+i,ib+i,ib+k);quad(it+i,it+k,ib+k,ib+i)
    }
  }else{
    const a=pos.length/3;pos.push(0,0,-depth/2,0,0,depth/2)
    for(let i=0;i<N;i++){const k=(i+1)%N;ix.push(a,back+k,back+i,a+1,front+i,front+k)}
  }
  return meshGeo(pos,ix)
}
function latheZ(profile,n){
  // profile travels from back centre, outward, up the wall, then to front centre.
  const pos=[],ix=[]
  for(const [r,z] of profile)for(let i=0;i<n;i++){const a=TAU*i/n;pos.push(r*Math.cos(a),r*Math.sin(a),z)}
  for(let k=1;k<profile.length;k++)for(let i=0;i<n;i++){
    const j=(i+1)%n,a=(k-1)*n+i,b=(k-1)*n+j,c=k*n+j,d=k*n+i;ix.push(a,b,c,a,c,d)
  }
  return meshGeo(pos,ix)
}
// Full-depth bumper extrusion; its ends sweep around the front / rear quarters
// and the lower wall turns in under the overhang rather than forming a square box.
function bumper(sign){
  const pos=[],ix=[],stations=[-.963,-.935,-.86,-.70,-.58,-.48,-.33,-.21,0,.21,.33,.48,.58,.70,.86,.935,.963]
  for(const x of stations){
    const outer=Math.abs(x),s=Math.pow(outer/.963,5)
    // A pressed-in central recess exposes the plate and the charge-air mesh.
    // Maintain the wrap-around shoulders instead of drawing fittings inside a flat face.
    const recess=sign>0?.031*(1-T.MathUtils.smoothstep(outer,.48,.70)):.032*(1-T.MathUtils.smoothstep(outer,.21,.39))
    const tip=(sign>0?2.45-.16*s:2.17-.13*s)-recess
    const low=(sign>0?.435:.45)+.08*s,hi=sign>0?.777:.711
    // The outboard returns end outside the front wheel opening. The deep
    // central mounting beam can reach 1.92m, but not its visible wing tips.
    // Upper return follows the higher part of the arch, preserving the joint.
    const wing=sign>0?T.MathUtils.smoothstep(outer,.43,.55):0
    const backBottom=sign>0?T.MathUtils.lerp(1.92,2.105,wing):1.88
    const backTop=sign>0?T.MathUtils.lerp(1.92,2.038,wing):1.88
    const cross=[[low+.038,backBottom],[low+.005,tip-.105],[low+.013,tip-.041],[low+.064,tip-.006],
      [hi-.08,tip],[hi-.028,tip-.011],[hi,tip-.053],[hi-.014,backTop]]
    for(const [y,z] of cross)pos.push(x,y,z*sign)
  }
  const span=8,n=stations.length
  for(let j=0;j<n-1;j++)for(let k=0;k<span;k++){
    const a=j*span+k,b=(j+1)*span+k,c=(j+1)*span+(k+1)%span,d=j*span+(k+1)%span
    if(sign>0)ix.push(a,b,c,a,c,d);else ix.push(a,c,b,a,d,c)
  }
  // End caps must face out of the shell rather than become back-facing
  // from the wheel camera (all mirrored rear faces keep opposite winding).
  for(let k=1;k<span-1;k++){if(sign>0)ix.push(0,k,k+1,(n-1)*span,(n-1)*span+k+1,(n-1)*span+k)
    else ix.push(0,k+1,k,(n-1)*span,(n-1)*span+k,(n-1)*span+k+1)}
  return meshGeo(pos,ix)
}
function triangleFace(points,depth){
  const shape=new T.Shape();shape.moveTo(...points[0]);for(const p of points.slice(1))shape.lineTo(...p);shape.closePath()
  const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:1,steps:1});g.translate(0,0,-depth/2);return g
}
function lineXY(x1,y1,x2,y2,z,h,depth){
  const len=Math.hypot(x2-x1,y2-y1)
  return new T.BoxGeometry(len,h,depth).rotateZ(Math.atan2(y2-y1,x2-x1)).translate((x1+x2)/2,(y1+y2)/2,z)
}
// Each moving assembly has its own material batches, not one draw per bolt.
function writer(target){
  const packets=new Map()
  return {
    add(mat,g,label){
      if(!mat)throw new Error('vehicle fascia missing material: '+label)
      let a=packets.get(mat);if(!a)packets.set(mat,a={geos:[],parts:new Set()})
      if(g.index){const o=g.toNonIndexed();g.dispose();g=o}
      a.geos.push(g);a.parts.add(label)
    },
    flush(){
      for(const [mat,{geos,parts}] of packets){
        const geometry=mergeGeometries(geos,false);const mesh=new T.Mesh(geometry,mat)
        mesh.name=[...parts][0];mesh.userData.parts=[...parts];target.add(mesh)
        for(const g of geos)g.dispose()
      }
      packets.clear()
    }
  }
}
const STROKES=[[-.42,.82,.42,.82],[.46,.78,.46,.08],[.46,-.08,.46,-.78],[-.42,-.82,.42,-.82],[-.46,-.08,-.46,-.78],[-.46,.78,-.46,.08],[-.42,0,.42,0]]
const DIGITS={'0':[0,1,2,3,4,5],'7':[0,1,2],'4':[5,6,1,2],'5':[0,5,6,2,3],'3':[0,1,6,2,3]}
const glyph={
  '月':[[-.4,-.75,-.32,.75],[-.32,.75,.37,.75],[.37,.75,.37,-.75],[.37,-.75,.16,-.62],[-.28,.26,.33,.26],[-.29,-.21,.33,-.21]],
  '見':[[-.35,.75,.35,.75],[-.35,.75,-.35,-.13],[.35,.75,.35,-.13],[-.35,.50,.35,.50],[-.35,.20,.35,.20],[-.35,-.13,.35,-.13],[-.16,-.16,-.36,-.65],[.1,-.16,.1,-.65],[.1,-.65,.43,-.65]],
  'つ':[[-.53,.20,.19,.32],[.19,.32,.43,.15],[.43,.15,.35,-.17],[.35,-.17,-.2,-.43]],
  '-':[[-.4,0,.4,0]]
}
function makePlate(b,m,x,y,z,side,close){
  // Japanese private vehicle plate proportions (330×165mm). Fictional local serial.
  const digits=(ch,dx,dy,scale,wt)=>{
    const seg=glyph[ch]||DIGITS[ch]?.map(i=>STROKES[i])||[]
    for(const [x1,y1,x2,y2] of seg){
      const g=lineXY(dx+x1*scale,dy+y1*scale,dx+x2*scale,dy+y2*scale,.0102,wt,.0016)
      if(side<0)g.rotateY(PI);b.add(m.ink,g.translate(x,y,z),'plate-stroked-registration')
    }
  }
  const shift=(g,dist=0)=>{if(side<0)g.rotateY(PI);return g.translate(x,y,z+dist*side)}
  b.add(m.rubber,shift(panel(.343,.177,.012,.012,.002,2)),'number-plate-rubber-seat')
  b.add(m.plate,shift(panel(.330,.165,.005,.009,.001,2),.006),'japanese-number-plate')
  if(!close)return
  for(const s of [-1,1])b.add(m.chrome,shift(new T.CylinderGeometry(.006,.006,.003,8).rotateX(PI/2).translate(s*.113,.048,.009)),'plate-bolts')
  // Main registration line, and smaller local code「月見 300 / つ 07-45」.
  for(const [i,c] of [...'07-45'].entries())digits(c,-.078+i*.047,-.029,.0355,c==='-'?.005:.0064)
  digits('つ',-.132,-.024,.025,.0035)
  for(const [i,c] of [...'月見300'].entries())digits(c,-.052+i*.026,.051,.0147,.0023)
}
function star(b,m,x,y,z,r,side,detail){
  const seg=detail==='near'?40:detail==='mid'?28:16,turn=g=>side<0?g.rotateY(PI):g
  const place=(g,d=0)=>turn(g).translate(x,y,z+side*d)
  b.add(m.black,place(new T.CylinderGeometry(r*.94,r*.94,.006,seg).rotateX(PI/2)),'star-inset-dark-centre')
  b.add(m.chrome,place(new T.TorusGeometry(r*.96,r*.039,detail==='near'?6:4,seg),.004),'star-fine-polished-rim')
  // Three independent bevel-like ridges in one material batch.
  for(let i=0;i<3;i++){
    const a=i*TAU/3
    const wingA=triangleFace([[0,0],[-r*.103,-r*.041],[0,r*.878]],.0025).rotateZ(a)
    const wingB=triangleFace([[0,0],[0,r*.878],[r*.103,-r*.041]],.0025).rotateZ(a)
    b.add(m.chrome,place(wingA,.007),'star-raised-spokes')
    b.add(m.metal,place(wingB,.0073),'star-spoke-shadow-face')
  }
}
function lensedCap(radius,zBase,sag,n){
  const prof=[[radius,zBase],[radius*.88,zBase+sag*.34],[radius*.61,zBase+sag*.72],[radius*.28,zBase+sag*.93],[0,zBase+sag]]
  return latheZ(prof,n)
}
const optMat=()=>new T.MeshBasicMaterial({color:0xa3c4d4,transparent:true,opacity:.14,depthWrite:false})
const inkMat=()=>new T.MeshBasicMaterial({color:0x174139})
export function buildFascia(root,m,detail='near'){
  const close=detail==='near',middle=detail!=='far',steps=close?5:middle?3:1,n=close?40:middle?28:16
  const M={...m,ink:m.plateInk||inkMat(),lens:m.lensClear||optMat()}
  const body=group(root,'front-and-rear-fascia')
  const F=writer(body),lights=[],headlights=[],tailLights=[]
  const part=(b,mat,label,g,x=0,y=0,z=0)=>b.add(mat,g.translate(x,y,z),label)
  const p=(b,mat,label,x,y,z,w,h,d,rad=.014,bv=.003)=>part(b,mat,label,panel(w,h,d,rad,bv,steps),x,y,z)
  const ring=(b,mat,label,x,y,z,w,h,d,rad,rim,bv=.0015)=>part(b,mat,label,panel(w,h,d,rad,bv,steps,rim),x,y,z)
  const disk=(b,mat,label,x,y,z,r,d,seg=n)=>part(b,mat,label,new T.CylinderGeometry(r,r,d,seg).rotateX(PI/2),x,y,z)
  const torus=(b,mat,label,x,y,z,r,t,seg=n)=>part(b,mat,label,new T.TorusGeometry(r,t,close?6:4,seg),x,y,z)

  // Separate panels around the headlights, and the genuine open radiator bezel.
  // Recess depth reads black behind the four proud, crowned louvres.
  p(F,M.black,'radiator-dark-core',0,1.035,2.275,1.095,.395,.079,.053)
  ring(F,M.paint,'radiator-painted-moulding',0,1.035,2.326,1.115,.429,.046,.060,.027,.004)
  ring(F,M.glassEdge,'radiator-inner-return',0,1.035,2.332,1.062,.375,.024,.040,.012)
  for(let i=0;i<4;i++){
    const y=.915+.08*i
    p(F,M.plastic,'four-horizontal-louvres',0,y,2.327,1.036,.039,.046,.014,.004)
    if(middle)p(F,M.metal,'louvre-crowned-lit-edges',0,y+.010,2.350,1.019,.007,.005,.003,.0009)
  }
  if(close){
    for(let i=-12;i<=12;i++)p(F,M.plastic,'radiator-deep-screen-ribs',i*.040,.995,2.316,.004,.273,.004,.001,.0004)
    for(let j=0;j<10;j++)p(F,M.black,'radiator-cooling-fins',0,.882+.031*j,2.311,1.011,.006,.002,.001,.0003)
  }
  star(F,M,0,1.037,2.358,.137,1,detail)
  // One aluminium inlay on the programme's black front number plate carrier.
  F.add(M.plastic,bumper(1),'front-swept-bumper-shell')
  if(middle){
    for(const s of [-1,1]){
      p(F,M.black,'front-corner-intakes',s*.728,.608,2.407,.262,.154,.019,.038)
      ring(F,M.rubber,'front-intake-bead',s*.728,.608,2.419,.279,.174,.012,.045,.012)
      if(close){
        // Squircle lattice, different from a G63's deep triangular scoops.
        for(let j=0;j<3;j++)for(let i=0;i<5;i++)ring(F,M.plastic,'squircle-intake-mesh',s*.728+(i-2)*.043,.608+(j-1)*.039,2.422,.035,.029,.005,.007,.0035,.0005)
      }else for(let j=0;j<3;j++)p(F,M.plastic,'intake-horizontal-web',s*.728,.574+.032*j,2.422,.235,.006,.003,.001,.0004)
    }
    p(F,M.black,'lower-radiator-mouth',0,.553,2.435,.916,.145,.014,.026)
    for(let j=0;j<(close?4:2);j++)p(F,M.plastic,'intercooler-horizontal-bars',0,.505+j*(close?.029:.067),2.444,.886,.009,.005,.004,.001)
    if(close)for(let i=-9;i<=9;i++)p(F,M.plastic,'intercooler-vertical-web',i*.044,.553,2.444,.005,.123,.005,.001,.0005)
    p(F,M.glassEdge,'lower-grille-inset-return',0,.472,2.431,.957,.016,.019,.007,.002)
    p(F,M.metal,'subtle-skid-plate-lip',0,.463,2.382,.91,.038,.022,.017)
    for(const s of [-1,1]){
      const lens=group(root,'fender-indicator-'+(s>0?'left':'right'));lights.push(lens)
      const w=writer(lens)
      p(w,M.rubber,'turn-signal-base',s*.766,1.265,1.958,.164,.025,.163,.012)
      p(w,M.glassEdge,'fender-top-prismatic-unit',s*.766,1.293,1.954,.138,.045,.143,.016)
      p(w,M.amberLight,'amber-side-reflector',s*.766,1.294,2.025,.100,.018,.006,.005)
      if(close)for(let i=0;i<5;i++)p(w,M.metal,'indicator-prism-ribs',s*.766+(i-2)*.020,1.305,2.024,.002,.015,.005,.001,.0004)
      w.flush()
    }
  }else{
    p(F,M.black,'lower-radiator-mouth',0,.55,2.439,.91,.135,.012,.020)
    for(const s of [-1,1])p(F,M.black,'front-corner-intakes',s*.724,.609,2.416,.252,.141,.010,.028)
  }
  makePlate(F,M,0,.686,2.435,1,close)
  for(const s of [-1,1]){
    const x=s*.731,y=1.044
    p(F,M.paint,'front-wing-lamp-face',x,1.034,2.295,.365,.433,.087,.053,.009)
    const shell=group(root,'headlight-'+(s>0?'left':'right'));lights.push(shell);headlights.push(shell)
    const B=middle?writer(shell):F
    disk(B,M.black,'round-headlamp-surround',x,y,2.342,.162,.030)
    torus(B,M.metal,'round-headlamp-trim',x,y,2.353,.153,.008)
    disk(B,M.glassEdge,'headlamp-smoked-reflector',x,y,2.352,.141,.018)
    torus(B,M.coolLight,'daytime-running-light-ring',x,y,2.368,.140,.0075)
    if(middle){
      // Twin projector lens and faceted, non-flat optical bowl.
      p(B,M.black,'floating-projector-carriage',x,y,2.364,.223,.119,.012,.036,.002)
      ring(B,M.chrome,'projector-optical-sleeve',x,y,2.372,.125,.091,.012,.022,.008)
      p(B,M.coolLight,'projector-lens-centre',x,y+.002,2.378,.067,.058,.010,.018,.003)
      for(let i=0;i<4;i++){
        const dx=(i-1.5)*.042
        p(B,M.metal,'individual-led-reflector-facets',x+dx,y+.092-Math.abs(dx)*.12,2.361,.021,.029,.006,.008,.001)
      }
      if(close){
        for(const d of [-1,1])for(let i=0;i<4;i++)p(B,M.metal,'optical-prism-flutes',x+d*(.06+i*.017),y-.065,2.362,.005,.030,.007,.001,.0004)
        part(B,M.lens,'front-clear-domed-cover',lensedCap(.146,0,.016,n),x,y,2.370)
      }
    }
    if(close)for(const xxx of [s*.508,s*.867]){
      const zz=2.435-(Math.abs(xxx)>.8?.091:0)
      torus(F,M.black,'park-sensor-gasket',xxx,.708,zz,.012,.002,12)
      disk(F,M.paint,'park-distance-sensor',xxx,.708,zz,.010,.004,12)
    }
    if(middle)B.flush()
  }

  // Rear quarter caps, taillights and bumper stay fixed when the tailgate later opens.
  F.add(M.plastic,bumper(-1),'rear-swept-bumper')
  p(F,M.paint,'rear-roof-header',0,1.881,-1.996,1.568,.103,.072,.026,.005)
  for(const s of [-1,1])p(F,M.paint,'rear-d-post-return',s*.773,1.341,-1.983,.151,.955,.092,.026,.005)
  for(const s of [-1,1]){
    p(F,M.paint,'rear-quarter-lamp-seat',s*.803,.778,-2.016,.233,.317,.113,.035,.008)
    const l=group(root,'rear-combination-lamp-'+(s>0?'left':'right'));lights.push(l);tailLights.push(l)
    const B=middle?writer(l):F
    p(B,M.black,'rear-lamp-moulded-seal',s*.782,.754,-2.081,.252,.108,.023,.020)
    p(B,M.glassEdge,'rear-lamp-smoked-base',s*.782,.754,-2.093,.232,.092,.008,.017)
    ring(B,M.redLight,'rear-lamp-outline',s*.782,.754,-2.100,.218,.080,.011,.015,.009)
    if(middle){
      p(B,M.redLight,'red-taillamp-segment',s*.782,.744,-2.106,.170,.014,.004,.004,.0005)
      p(B,M.plate,'clear-reverse-segment',s*.854,.768,-2.105,.038,.016,.002,.004,.0004)
      p(F,M.redLight,'bumper-passive-reflector',s*.738,.562,-2.126,.154,.021,.009,.006,.001)
    }
    if(middle)B.flush()
  }
  makePlate(F,M,0,.578,-2.158,-1,close)
  if(middle){
    p(F,M.rubber,'bumper-top-tread',0,.712,-2.139,1.157,.019,.074,.008,.002)
    if(close)for(let k=-7;k<=7;k++)p(F,M.plastic,'tread-grip-grooves',k*.064,.723,-2.133,.014,.005,.055,.002,.0008)
    // The diesel exhaust is under the rear corner, not G63's prominent side tips.
    const exhaust=latheZ([[.040,-.043],[.044,-.041],[.044,.051],[.037,.054],[.034,.044]],close?20:12)
    part(F,M.metal,'subdued-diesel-exhaust-outlet',exhaust.rotateX(.20),-.632,.345,-1.995)
    disk(F,M.black,'exhaust-inner-shadow',-.632,.349,-2.029,.034,.005,12)
  }
  F.flush()

  // Right-hand hinge seen from behind (−X in car-local coordinates).
  // Keep all door glass, wiper, handle and spare centred on a true vertical pivot.
  const tailgate=group(root,'tailgate-hinge-pivot')
  tailgate.position.set(-.684,.870,-2.045)
  tailgate.userData.hingeAxis=[0,1,0];tailgate.userData.openDirection=1
  const carrier=group(tailgate,'tailgate-rigid-assembly');carrier.position.copy(tailgate.position).multiplyScalar(-1)
  const B=writer(carrier)
  // Stamped lower door, inset rear window, shoulders and rear window above spare.
  p(B,M.paint,'tailgate-lower-stamped-skin',0,.995,-2.023,1.398,.605,.077,.035,.009)
  ring(B,M.paint,'tailgate-painted-window-frame',0,1.551,-2.015,1.415,.613,.075,.045,.047,.006)
  ring(B,M.glassEdge,'heated-window-encapsulated-seal',0,1.554,-2.041,1.337,.537,.028,.031,.014,.003)
  p(B,(M.glassRear||M.glass),'tailgate-rear-tinted-window',0,1.552,-2.055,1.311,.509,.009,.030,.002)
  if(middle){
    for(const y of [.844,1.195]){
      p(B,M.black,'tailgate-hinge-pin-boss',-.685,y,-2.073,.056,.084,.041,.014)
      p(B,M.paint,'rear-exposed-hinge-strap',-.641,y,-2.084,.095,.052,.013,.008,.002)
    }
    p(B,M.rubber,'tailgate-release-seal',.604,1.028,-2.069,.126,.057,.018,.017)
    // Real tailgate latch must remain a separate visible target for R4.
    const pull=new T.Mesh(panel(.112,.026,.024,.008,.003,steps),M.black)
    pull.name='vehicle-tailgate-handle';pull.position.set(.605,1.035,-2.084);carrier.add(pull)
    if(close){
      for(let i=0;i<7;i++)p(B,M.plastic,'rear-glass-heater-traces',0,1.353+i*.057,-2.061,1.22,.0012,.0012,.0005,.0002)
      B.add(M.black,lineXY(-.55,1.320,.14,1.359,-2.072,.011,.008),'rear-window-wiper')
      disk(B,M.plastic,'wiper-pivot',-.54,1.319,-2.072,.017,.014,14)
    }
    p(B,M.redLight,'high-mounted-stop-light',0,1.849,-2.055,.326,.027,.012,.008)
  }
  if(middle){
    // Body-colour outer skin unchanged; the new interior cargo door card
    // and inner release follow the very same tailgate hinge and spare.
    p(B,M.leatherDark||M.black,'tailgate-inner-moulded-card',0,.982,-1.970,1.30,.535,.037,.035)
    p(B,M.leather||M.plastic,'tailgate-inner-padded-brown-insert',0,1.105,-1.944,1.168,.192,.018,.028)
    p(B,M.black,'tailgate-inner-grab-recess',.51,1.02,-1.928,.21,.069,.018,.014)
    for(const x of [.43,.59])p(B,M.trimSilver||M.metal,'tailgate-inner-draw-bar-bracket',x,1.02,-1.902,.025,.045,.060,.008)
    const innerPull=new T.Mesh(panel(.19,.035,.030,.010,.005,steps),(M.trimSilver||M.metal))
    innerPull.name='vehicle-tailgate-inner-handle';innerPull.position.set(.51,1.02,-1.867);carrier.add(innerPull)
    p(B,M.black,'tailgate-inner-pocket',0,.802,-1.933,.87,.09,.028,.012)
  }
  // Spare assembly: separate sidewall drum, stainless band, painted dished face,
  // retaining latch and small badge. Its plate reference remains the rear bumper.
  const sx=.035,sy=1.113,cz=-2.225,seg=close?64:middle?40:20
  const tire=latheZ([[0,-.184],[.34,-.184],[.378,-.171],[.397,-.150],[.407,-.105],[.407,.096],[.394,.140],[.365,.164],[0,.164]],seg)
  part(B,M.rubber,'tailgate-spare-tyre-sidewall',tire,sx,sy,cz)
  // 197U colour-keyed rigid cover: broad cylindrical flank is body colour;
  // only a narrow rolled stainless retaining band and the lip catch direct light.
  const jacket=latheZ([[.394,-.163],[.403,-.148],[.413,-.128],[.413,.119],[.405,.138],[.395,.143]],seg)
  part(B,M.paint,'spare-colour-keyed-outer-jacket',jacket,sx,sy,cz)
  const strip=latheZ([[.406,-.148],[.4125,-.141],[.415,-.127],[.414,-.111]],seg)
  part(B,M.metal,'spare-brushed-stainless-band',strip,sx,sy,cz)
  torus(B,M.chrome,'spare-case-polished-lip',sx,sy,cz-.152,.399,.005,seg)
  const face=latheZ([[0,-.214],[.19,-.213],[.313,-.208],[.373,-.187],[.394,-.167],[.399,-.151]],seg)
  part(B,M.paint,'spare-formed-obsidian-cover',face,sx,sy,cz)
  if(middle){
    torus(B,M.black,'spare-inner-seat',sx,sy,-2.417,.347,.003,seg)
    star(B,M,sx,sy,-2.439,.077,-1,detail)
    p(B,M.black,'spare-band-latch',sx-.396,sy-.10,cz,.029,.087,.078,.009,.002)
  }
  B.flush()
  return {tailgate,lights,headlights,tailLights,tailHandle:carrier.getObjectByName('vehicle-tailgate-handle')??null,tailInnerHandle:carrier.getObjectByName('vehicle-tailgate-inner-handle')??null}
}
