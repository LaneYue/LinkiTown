// R4 — G 450 d cabin, right hand drive. Factory Nut Brown / Black 214
// leather with individually sculpted cushions, backs, and head restraints.
// Original geometric upholstery, no photo/texture downloads. All units m;
// car local +Z forward, +X left, Y=0 at ground.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const V=(a)=>new T.Vector3(...a)
const box=(x,y,z,w,h,d,b=0)=> (b?new RoundedBoxGeometry(w,h,d,1,Math.min(b,w*.45,h*.45,d*.45)):new T.BoxGeometry(w,h,d)).translate(x,y,z)
function rod(a,b,r,segments=6){
  const p=V(a),q=V(b),d=q.clone().sub(p),g=new T.CylinderGeometry(r,r,d.length(),segments,1)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()))
  return g.translate(...p.add(q).multiplyScalar(.5).toArray())
}
function ringY(x,y,z,r,t,n=32){
  return new T.TorusGeometry(r,t,5,n).rotateX(-Math.PI/2).translate(x,y,z)
}
function loft(rows){
  const v=[],ii=[],n=rows[0].length
  for(const row of rows)for(const p of row)v.push(...p)
  // Each circular profile traverses clockwise when viewed from the terminal axis.
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){
    const a=i*n+j,b=i*n+(j+1)%n,c=(i+1)*n+(j+1)%n,d=(i+1)*n+j
    ii.push(a,b,c,a,c,d)
  }
  for(let i=1;i<n-1;i++){
    ii.push(0,i+1,i)
    const end=(rows.length-1)*n
    ii.push(end,end+i,end+i+1)
  }
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ii);g.computeVertexNormals()
  return g
}
const polar=(n,f)=>Array.from({length:n},(_,i)=>f(i*Math.PI*2/n))
const pow=(x,p)=>Math.sign(x)*Math.abs(x)**p
const interp=(rows,t)=>{
  for(let i=1;i<rows.length;i++)if(t<=rows[i][0]){
    const q=rows[i-1],p=rows[i],f=(t-q[0])/(p[0]-q[0])
    return q.map((v,k)=>v+(p[k]-v)*f)
  }
  return rows.at(-1)
}
function line(batch,k,points,r=.00145,n=5){
  for(let i=1;i<points.length;i++)batch.add(k,rod(points[i-1],points[i],r,n))
}
function makeBatch(m,root,name,p=[0,0,0]){
  const group=new T.Group();group.name=name;group.position.fromArray(p);root.add(group)
  const bins=new Map()
  return {group,add(k,g){
    const mat=m[k]||m.black
    if(g.index){const a=g.toNonIndexed();g.dispose();g=a}
    for(const key of Object.keys(g.attributes)){if(key!=='position'&&key!=='normal')g.deleteAttribute(key)}
    g.clearGroups();g.translate(-p[0],-p[1],-p[2])
    if(!bins.has(mat))bins.set(mat,[])
    bins.get(mat).push(g)
  },finish(){
    const result=[]
    for(const [mat,arr] of bins){
      const geom=arr.length===1?arr[0]:mergeGeometries(arr,false)
      if(arr.length>1)for(const g of arr)g.dispose()
      const mesh=new T.Mesh(geom,mat);mesh.name=name+'-surface-'+result.length
      group.add(mesh);result.push(mesh)
    }
    return result
  }}
}
// Continuous leather contours come from varying ellipse sections, rather than
// building the seat as a cube. Cushion profile rows called by stitching too.
function cushionShape(x,z,y,w,d,near){
  const rows=[[-1,.57,.034,.021],[-.91,.86,.050,.045],[-.68,.99,.061,.058],[-.14,1,.058,.059],[.38,.98,.062,.057],[.75,.92,.068,.043],[.94,.70,.052,.030],[1,.32,.025,.012]]
  const profile=near?rows:rows.filter((_,i)=>[0,1,3,5,7].includes(i))
  const geometry=loft(profile.map(([q,s,upper,lower])=>polar(near?24:12,a=>{
    // ring normal points +Z; +X then +Y (CCW viewed from +Z).
    return[x+w*.5*s*pow(Math.cos(a),.65),y+(Math.sin(a)>=0?upper:lower)*pow(Math.sin(a),.72),z+d*.5*q]
  })))
  // upper surface of the actual superellipse for seam projection.
  const surface=(u,v)=>{
    const [,rx,h]=interp(rows,v),sx=Math.max(0,1-Math.abs(u)**(2/.65)),sin=Math.sqrt(sx)
    return[x+w*.5*rx*u,y+h*Math.pow(sin,.72)+.0015,z+d*.5*v]
  }
  return {geometry,surface}
}
function seatBack(x,zc,base,h,w,near){
  // y from lumbar to shoulder, Z moves rearward as back rises.
  const rows=[[0,.74,.006,.035,.030],[.07,.92,-.015,.043,.035],[.23,1,-.040,.065,.047],[.45,.93,-.085,.069,.045],[.70,.91,-.120,.061,.048],[.87,.99,-.142,.053,.040],[.96,.80,-.150,.041,.033],[1,.56,-.149,.024,.017]]
  const profile=near?rows:rows.filter((_,i)=>[0,1,3,5,7].includes(i))
  // Circle profile in XZ oriented outward when loft progresses +Y.
  const geometry=loft(profile.map(([t,s,off,front,rear])=>polar(near?24:12,a=>[
    x+w*.5*s*pow(Math.cos(a),.72),base+h*t,zc+off+(Math.sin(a)>=0?rear:front)*pow(-Math.sin(a),.73)
  ])))
  const surface=(u,v)=>{
    const [,s,off,front]=interp(rows,v),zz=front*Math.pow(Math.sqrt(Math.max(0,1-Math.abs(u)**(2/.72))),.73)
    return[x+w*.5*s*u,base+h*v,zc+off+zz+.0015]
  }
  return {geometry,surface}
}
function sewnChannel(batch,surface,u0,u1,v0,v1,near){
  const steps=near?12:6,points=[]
  for(let i=0;i<=steps;i++){const t=i/steps;points.push(surface(u0+(u1-u0)*t,v0+(v1-v0)*t))}
  // Soft same-color pebbled welt rather than black pipe/bar. A shaped
  // radius tapers to the leather at both ends; no dark squared-off endcaps.
  for(let i=1;i<points.length;i++){
    const strength=Math.sin(Math.PI*(i-.5)/steps)**.45
    batch.add('leather',rod(points[i-1],points[i],.0075*strength,near?10:6))
  }
}
function seat(root,m,name,x,z,cushY,front,near,mid){
  const w=front?.43:.405,d=front?.47:.445
  const batch=makeBatch(m,root,'cabin-seat-'+name),headrests=makeBatch(m,batch.group,'headrest-'+name,[x,cushY+(front?.720:.630),z-(front?.30:.31)])
  batch.add('leatherDark',box(x,cushY-.085,z,w*.98,.121,d*.91,.037))
  batch.add('seatbelt',box(x,cushY-.132,z,w*.77,.045,d*.81,.011))
  batch.add('plastic',box(x,cushY-.154,z,w*.70,.026,d*.62,.009))
  for(const side of [-1,1]){
    batch.add('metal',box(x+side*w*.32,cushY-.168,z,.026,.020,d*.84,.004))
    // Seat cushion bolsters form long curved raised lobes at each side.
    const coords=[[-.92,.36,-.004],[-.67,.85,.013],[-.25,1,.027],[.35,.94,.022],[.81,.63,.004],[.98,.28,-.004]]
    const geometry=loft(coords.map(([v,s,h])=>polar(near?18:10,a=>[x+side*(w*.337+w*.025*v)+s*.055*pow(Math.cos(a),.78),cushY+.005+h+s*.045*pow(Math.sin(a),.82),z+d*.47*v])))
    batch.add('leather',geometry)
  }
  const cushion=cushionShape(x,z,cushY,w*.77,d*.94,near)
  const mesh=new T.Mesh(cushion.geometry,m.leather)
  mesh.name='vehicle-seat-'+name;mesh.userData.vehicleSeat=name;batch.group.add(mesh)
  const base=cushY+.005,h=front?.584:.505,zc=z-(front?.205:.210)
  // Brown front face, matching upholstery back and deep plastic back shell.
  const back=seatBack(x,zc,base,h,w*.82,near)
  batch.add('leather',back.geometry)
  const backShell=seatBack(x,zc-.018,base-.008,h*.98,w*.96,near)
  batch.add('leatherDark',backShell.geometry)
  // A broad brown center pad protrudes slightly in front of the dark shell.
  const core=seatBack(x,zc+.024,base+.008,h*.95,w*.69,near)
  batch.add('leather',core.geometry)
  for(const side of [-1,1]){
    const wall=[[0,.30,.002,.011],[.10,.78,-.012,.030],[.32,1,-.048,.051],[.55,.96,-.093,.048],[.78,.78,-.132,.039],[.95,.42,-.147,.017],[1,.15,-.151,.005]]
    batch.add('leather',loft(wall.map(([v,s,dz,f])=>polar(near?16:10,a=>[
      x+side*(w*.34+Math.sin(Math.PI*v)*.013)+s*.052*pow(Math.cos(a),.78),base+h*v,zc+dz+.024+s*f*pow(-Math.sin(a),.72)
    ]))))
  }
  // Three restrained cushion channels extending fore-aft, and three
  // horizontal rounded raised bars across the seat's lumbar/shoulder panel.
  for(const u of [-.41,0,.41])sewnChannel(batch,cushion.surface,u,u,-.57,.58,near)
  for(const v of [.23,.44,.66])sewnChannel(batch,core.surface,-.68,.68,v,v,near)
  if(near)for(const sign of [-1,1])for(const u of [.819,.875]){
    line(batch,'stitch',Array.from({length:11},(_,i)=>cushion.surface(sign*u,-.86+i*.166)),.00115)
    line(batch,'stitch',Array.from({length:11},(_,i)=>core.surface(sign*u,.05+i*.088)),.00115)
  }
  if(front&&mid){
    // Rear molded shell with an upholstered document pocket, mounted above feet.
    batch.add('leatherDark',box(x,base+.156,zc-.112,.32,.205,.033,.016))
    batch.add('plastic',box(x,base+.256,zc-.112,.314,.013,.036,.006))
    if(near)for(let i=0;i<7;i++)batch.add('stitch',box(x-.124+i*.041,base+.241,zc-.131,.022,.0016,.002))
  }
  const hy=cushY+(front?.720:.630),hz=z-(front?.30:.31)
  // Continuous pillow-like headrest with an inset soft rear cover.
  // No separate front cube/plate: the rounded crown is in the upholstery.
  const pillow=[[-.101,.39,.34],[-.088,.73,.68],[-.058,.96,.94],[.003,1,1],[.063,.94,.92],[.090,.73,.65],[.099,.40,.35]]
  const pillowRows=near?pillow:pillow.filter((_,i)=>[0,1,3,5,6].includes(i))
  headrests.add('leather',loft(pillowRows.map(([dy,w,d])=>polar(near?24:14,a=>[
    x+.126*w*pow(Math.cos(a),.75),hy+dy,hz+.080*d*pow(-Math.sin(a),.78)
  ]))))
  headrests.add('leatherDark',box(x,hy+.002,hz-.058,.213,.164,.031,.015))
  for(const side of [-1,1]){
    batch.add('plastic',box(x+side*.067,base+h-.003,zc-.143,.038,.017,.047,.009))
    headrests.add('trimSilver',rod([x+side*.067,base+h-.003,hz-.025],[x+side*.067,hy-.080,hz-.025],.008,near?10:6))
  }
  if(near){
    for(const sign of [-1,1])line(headrests,'stitch',Array.from({length:9},(_,i)=>{
      const dy=-.077+i*.01925,[,w,d]=interp(pillow,dy),u=.73
      return [x+sign*.126*w*u,hy+dy,hz+.080*d*Math.pow(Math.sqrt(1-u**(2/.75)),.78)+.0011]
    }),.0011,5)
    headrests.add('plastic',box(x+.126,hy,hz,.005,.034,.035,.009))
  }
  batch.finish();headrests.finish()
  headrests.group.userData.adjustAxis='y'
  return {mesh,headrest:headrests.group}
}
function beltRibbons(batch,m,x,z,front,near,key){
  const side=Math.sign(x)
  // Shoulder guide on B/C pillar; unused belt rests against pillar, never
  // across the empty cockpit or in front of the playable seat camera.
  const z0=z-(front?.255:.305),xe=side*.696
  batch.add('plastic',box(xe,1.414,z0,.035,.093,.060,.012))
  batch.add('seatbelt',box(xe-side*.014,1.413,z0,.011,.052,.045,.006))
  const top=[xe-side*.014,1.395,z0+.008],bot=[xe-side*.019,.675,z0-.046]
  // Flat woven webbing ribbon (not a rope) laid against the pillar.
  const vertices=[...top.map(v=>v),...top.map((v,i)=>v+(i===2?.031:0)),...bot.map(v=>v),...bot.map((v,i)=>v+(i===2?.031:0))]
  const web=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  web.setIndex(side===1?[0,1,3,0,3,2]:[0,3,1,0,2,3]);web.computeVertexNormals();batch.add('seatbelt',web)
  batch.add('seatbelt',box(xe-side*.021,1.067,z0-.010,.010,.040,.038,.004))
  batch.add('trimSilver',box(xe-side*.029,1.055,z0-.010,.008,.032,.028,.005))
  const bx=front?side*.195:side*.18,bz=z-.114,by=front?.797:.789
  batch.add('seatbelt',rod([bx,.615,bz-.045],[bx,by-.013,bz],.015,7))
  batch.add('plastic',box(bx,by,bz,.030,.055,.043,.008))
  // Actual colored buckle release is its own hit mesh. It is not another
  // invisible proxy near the chair, and shares the fitted buckle geometry.
  const name=key==='frontPassenger'?'front-passenger':key==='rearLeft'?'rear-left':key==='rearRight'?'rear-right':key
  const release=new T.Mesh(box(bx,by+.027,bz,.022,.006,.026,.003),m.redLight)
  release.name='vehicle-seat-release-'+name;release.userData.vehicleExit=key
  batch.group.add(release)
  if(near)batch.add('black',box(bx,by+.030,bz-.012,.019,.003,.004,.001))
  return release
}
function cupDeck(batch,near){
  // Genuine W465 has a steering-column selector, not a floor-mounted
  // gear lever; these are the touch controller and twin cup wells.
  const z=.478,rs=.061,xc=.077
  const s=new T.Shape();s.moveTo(-.155,-.137);s.lineTo(.155,-.137);s.lineTo(.165,.136);s.lineTo(-.165,.136);s.closePath()
  for(const x of [-xc,xc]){const h=new T.Path();h.absarc(x,0,rs,0,Math.PI*2,true);s.holes.push(h)}
  const g=new T.ExtrudeGeometry(s,{depth:.009,steps:1,bevelEnabled:false,curveSegments:near?13:7}).rotateX(-Math.PI/2).translate(0,.856,z)
  batch.add('woodDark',g)
  for(const x of [-xc,xc]){
    // Ring and a visibly recessed well. Open top, black floor, no cap at rim.
    batch.add('trimSilver',ringY(x,.865,z,rs+.002,.003,near?28:12))
    const g=new T.CylinderGeometry(rs-.002,rs-.013,.039,near?26:14,1,true)
    g.scale(-1,1,1);g.translate(x,.837,z);batch.add('plastic',g)
    batch.add('rubber',new T.CylinderGeometry(rs-.012,rs-.012,.004,near?24:12).translate(x,.816,z))
    if(near)for(let i=0;i<4;i++){const a=i*Math.PI/2;batch.add('rubber',box(x+(rs-.010)*Math.cos(a),.846,z+(rs-.010)*Math.sin(a),.011,.010,.010,.003))}
  }
}
function cabinConsole(root,m,near){
  const b=makeBatch(m,root,'G450d-center-console')
  b.add('plastic',box(0,.688,.032,.335,.275,1.19,.047))
  b.add('leatherDark',box(0,.802,-.123,.365,.101,.907,.035))
  for(const sign of [-1,1])b.add('leatherDark',box(sign*.169,.812,.489,.030,.086,.302,.012))
  b.add('leatherDark',box(0,.812,.621,.306,.086,.032,.013))
  b.add('woodDark',box(0,.850,.127,.335,.020,.366,.006))
  // Cup wells need a clear recess: terminate the cap before their footprint.
  cupDeck(b,near)
  b.add('trimSilver',box(0,.868,.142,.234,.012,.235,.019))
  b.add('black',box(0,.877,.142,.199,.016,.219,.017))
  b.add('screenDim',box(0,.889,.149,.133,.009,.118,.013))
  for(const sign of [-1,1])for(let i=0;i<4;i++){
    const z=.056+i*.043
    b.add('plastic',box(sign*.083,.891,z,.029,.010,.031,.003))
    b.add('trimSilver',box(sign*.083,.897,z,.013,.002,.002,.001))
  }
  // The leather split-lid armrest is upholstered and pinched at the seam.
  for(const sign of [-1,1]){
    b.add('leather',box(sign*.079,.870,-.205,.154,.072,.362,.031))
    if(near)line(b,'stitch',[[sign*.016,.906,-.354],[sign*.016,.907,-.205],[sign*.016,.904,-.050]],.0014)
  }
  b.add('leatherDark',box(0,.836,-.477,.314,.071,.170,.024))
  b.add('trimSilver',box(0,.809,-.579,.235,.104,.016,.012))
  b.add('plastic',box(0,.809,-.590,.214,.084,.010,.009)) // rear HVAC louvers
  for(let j=0;j<4;j++)b.add('trimSilver',box(0,.777+j*.021,-.597,.184,.005,.006,.001))
  b.add('black',box(0,.727,-.584,.125,.036,.028,.010))
  b.add('trimSilver',box(-.027,.727,-.600,.016,.005,.004,.001))
  b.add('trimSilver',box(.027,.727,-.600,.016,.005,.004,.001))
  // Long perimeter rails and non-obtrusive ambient light.
  for(const side of [-1,1]){
    b.add('trimSilver',box(side*.174,.850,.243,.009,.009,.748,.003))
    b.add('ambient',box(side*.180,.837,.16,.004,.006,.77,.001))
  }
  const meshes=b.finish()
  return meshes.filter(v=>v.material===m.ambient)
}
export function buildCabin(root,m,detail='near'){
  const near=detail==='near',far=detail==='far',seatRig=new T.Group()
  seatRig.name='G450d-cabin';root.add(seatRig)
  const seats={},anchors={},headrests={},exitTargets={},entryTargets={},ambient=[]
  if(far){
    const b=makeBatch(m,seatRig,'cabin-far-silhouette')
    b.add('carpet',box(0,.557,-.40,1.40,.040,2.5))
    for(const x of [-.43,.43]){
      b.add('leatherDark',box(x,1.02,.00,.40,.62,.155,.029))
      b.add('leatherDark',box(x,1.01,-1.23,.39,.58,.20,.029))
      b.add('leatherDark',box(x,1.40,-.08,.20,.17,.16,.026))
    }
    b.finish()
    return {root:seatRig,seats,anchors,headrests,exitTargets,entryTargets,ambient}
  }
  const floor=makeBatch(m,seatRig,'G450d-cabin-floor')
  floor.add('carpet',box(0,.522,-.364,1.48,.036,2.84,.011))
  floor.add('carpet',box(0,.549,-1.647,1.26,.041,.54,.024))
  // Cloth-bound floor mats in separate driver/passenger footwells.
  for(const sign of [-1,1]){
    floor.add('carpet',box(sign*.419,.549,.657,.428,.014,.70,.025))
    floor.add('leatherDark',box(sign*.419,.557,.657,.403,.007,.676,.021))
    floor.add('rubber',box(sign*.419,.562,.657,.380,.005,.638,.020))
    floor.add('carpet',box(sign*.413,.556,-.462,.454,.018,.520,.019))
    floor.add('rubber',box(sign*.413,.568,-.462,.432,.006,.498,.023))
    if(near)for(let j=0;j<7;j++)floor.add('leatherDark',box(sign*.419,.566,.40+j*.065,.335,.002,.0025))
    floor.add('leatherDark',box(sign*.697,.670,-1.380,.130,.254,.710,.039))
  }
  // The dashboard owns the pedal pair. Only the left footrest belongs here.
  floor.add('plastic',box(.620,.599,.915,.094,.035,.19,.014))
  floor.finish()
  // Explicit, independent seat assembly clickable at actual cushion; each
  // seat camera enters from the correct side of the car.
  for(const [key,name,x,z,y,forward] of [
    ['driver','driver',.43,.250,.690,true],
    ['frontPassenger','front-passenger',-.43,.250,.690,true],
    ['rearLeft','rear-left',.43,-.940,.720,false],
    ['rearRight','rear-right',-.43,-.940,.720,false]
  ]){
    const s=seat(seatRig,m,name,x,z,y,forward,near,true)
    headrests[key]=s.headrest
    // Sculpted reachable outer cushion side trim. The real B/C pillars can
    // obscure the cushion's center from a safe exterior foot position. A
    // separate actual upholstered seat component offers an honest pick at
    // the outer/front edge instead of bypassing the host's visibility check.
    const sign=Math.sign(x),trim=new T.Mesh(box(x+sign*.219,y+.020,forward?.390:-.795,.058,.150,.302,.022),m.leather)
    trim.name='vehicle-seat-entry-'+name;seatRig.add(trim)
    seats[key]=s.mesh;entryTargets[key]=trim
    // All seat cushion ray intersections report the single visible trim
    // target instead of registering two separately highlighted controls.
    const cast=trim.raycast
    trim.raycast=function(ray,hits){
      cast.call(this,ray,hits)
      const begin=hits.length;s.mesh.raycast(ray,hits)
      for(let i=begin;i<hits.length;i++)hits[i].object=this
    }
    anchors[key]={
      eye:[x,forward?1.44:1.40,forward?.35:-.72],
      look:[x,forward?1.37:1.35,forward?2.20:.75],
      entry:[Math.sign(x)*1.10,.57,forward?.46:-.61]
    }
  }
  const fittings=makeBatch(m,seatRig,'G450d-cabin-fittings')
  for(const [key,x,z,fr] of [
    ['driver',.696,.25,true],['frontPassenger',-.696,.25,true],
    ['rearLeft',.696,-.94,false],['rearRight',-.696,-.94,false]
  ])exitTargets[key]=beltRibbons(fittings,m,x,z,fr,near,key)
  // Three-space rear bench with central fold-down armrest stowed upright.
  fittings.add('leatherDark',box(0,.723,-.940,.410,.129,.451,.028))
  fittings.add('leatherDark',box(0,.786,-.932,.350,.040,.391,.020))
  fittings.add('leatherDark',box(0,1.020,-1.244,.374,.433,.145,.035))
  fittings.add('leatherDark',box(0,1.023,-1.169,.291,.358,.031,.023))
  fittings.add('leather',box(0,1.026,-1.154,.258,.311,.020,.009))
  fittings.add('plastic',box(0,1.168,-1.142,.058,.011,.006,.003))
  fittings.add('leather',box(0,1.345,-1.335,.211,.142,.127,.036))
  for(const side of [-1,1])fittings.add('trimSilver',rod([side*.051,1.242,-1.34],[side*.051,1.294,-1.34],.007,8))
  fittings.add('seatbelt',box(.110,1.198,-1.310,.030,.222,.008,.003))
  // Roof lining dark Alcantara, shallow side rolls and clean lower edge,
  // under R3's original roof at 1.874m. Lining cannot obstruct windows.
  fittings.add('headliner',box(0,1.865,-.566,1.506,.029,2.745,.020))
  for(const sign of [-1,1]){
    fittings.add('headliner',box(sign*.744,1.841,-.565,.060,.067,2.68,.025))
    for(const z of [.250,-.91]){
      fittings.add('plastic',box(sign*.721,1.797,z-.105,.029,.034,.054,.012))
      fittings.add('plastic',box(sign*.721,1.797,z+.105,.029,.034,.054,.012))
      line(fittings,'headliner',[[sign*.710,1.793,z-.104],[sign*.675,1.770,z-.075],[sign*.670,1.764,z+.075],[sign*.710,1.793,z+.104]],.016,8)
    }
    const vx=sign*.397
    fittings.add('headliner',box(vx,1.840,.674,.542,.023,.24,.016))
    fittings.add('plastic',box(vx,1.828,.640,.155,.012,.099,.013))
  }
  // Overhead console and two individually modelled warm reading lights.
  fittings.add('plastic',box(0,1.839,.594,.223,.051,.198,.022))
  fittings.add('woodDark',box(0,1.811,.594,.184,.009,.163,.015))
  for(const sign of [-1,1]){
    fittings.add('trimSilver',box(sign*.057,1.806,.568,.069,.006,.058,.010))
    fittings.add('ambient',box(sign*.057,1.802,.568,.057,.006,.046,.010))
    fittings.add('plastic',box(sign*.050,1.803,.634,.031,.007,.019,.003))
  }
  fittings.add('plastic',box(0,1.838,-.956,.170,.035,.11,.017))
  fittings.add('trimSilver',box(0,1.817,-.956,.121,.009,.055,.007))
  // Rearview mirror mount and actual reflective darkened inner-facing panel.
  fittings.add('plastic',rod([0,1.813,.771],[0,1.743,.787],.019,9))
  fittings.add('black',box(0,1.721,.792,.248,.078,.040,.018))
  fittings.add('glass',box(0,1.721,.770,.228,.062,.009,.012))
  fittings.add('trimSilver',box(0,1.668,.785,.019,.024,.013,.005))
  // Cargo back screen and textured luggage area; no visible black void.
  fittings.add('carpet',box(0,.595,-1.631,1.32,.067,.54,.017))
  fittings.add('leatherDark',box(0,.775,-1.900,1.26,.284,.08,.025))
  ambient.push(...fittings.finish().filter(v=>v.material===m.ambient))
  ambient.push(...cabinConsole(seatRig,m,near))
  return {root:seatRig,seats,anchors,headrests,exitTargets,entryTargets,ambient}
}
