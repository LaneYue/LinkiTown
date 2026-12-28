// G 450 d · R3. Coordinates are metres relative to the parked vehicle,
// X across the track, Y above the concrete, Z forward. The wheel prototype
// looks out along +X. The four wheel groups share geometry buffers.
// RN2, 7.5J×18 ET43: 265/60 R18 → Ø0.7752m, bead radius 0.2286m.
// Standard G 450 d front and rear tracks are 1.638m. No external assets.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const TAU=Math.PI*2, wheelY=.3876, wheelZ=[1.56,-1.33], halfTrack=.819
const V3=(x,y,z)=>new T.Vector3(x,y,z)
const box=(x,y,z,w,h,d)=>new T.BoxGeometry(w,h,d).translate(x,y,z)
const wheelCyl=(radius,thick,axial,n=32)=>new T.CylinderGeometry(radius,radius,thick,n,1).rotateZ(-Math.PI/2).translate(axial,0,0)
const polar=(x,r,a)=>[x,r*Math.cos(a),r*Math.sin(a)]
function cylinderBetween(a,b,r,n=8){
  const a3=V3(...a),b3=V3(...b),v=b3.clone().sub(a3)
  const g=new T.CylinderGeometry(r,r,v.length(),n,1)
  return g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V3(0,1,0),v.normalize())).translate(...a3.add(b3).multiplyScalar(.5).toArray())
}
function geom(verts,indices){
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(verts.flat(),3))
  g.setIndex(indices);g.computeVertexNormals();return g
}
// A material batch per functional wheel group: the tread, ten spokes, nuts,
// vents and trim never translate to hundreds of draw calls. Spinning wheel
// and stationary caliper remain separate; no animation loop or host hooks.
function collector(){
  const parts=new Map()
  return {
    add(mat,g){if(!parts.has(mat))parts.set(mat,[]);parts.get(mat).push(g)},
    flush(parent,name){
      let i=0
      for(const [mat,geos] of parts){
        const arr=geos.map(g=>{
          let v=g
          if(g.index){v=g.toNonIndexed();g.dispose()}
          for(const key of Object.keys(v.attributes))if(key!=='position'&&key!=='normal')v.deleteAttribute(key)
          if(!v.attributes.normal)v.computeVertexNormals()
          return v
        })
        const merged=arr.length===1?arr[0]:mergeGeometries(arr,false)
        if(arr.length>1)for(const g of arr)g.dispose()
        const mesh=new T.Mesh(merged,mat)
        mesh.name=name+'-'+(++i)
        parent.add(mesh)
      }
    }
  }
}
function lathe(profile,n){
  return new T.LatheGeometry(profile.map(([x,r])=>new T.Vector2(r,x)),n).rotateZ(-Math.PI/2)
}
function ring(x,r,t,n=48,d=.0015){
  return lathe([[x-d,r-t],[x-d,r+t],[x+d,r+t],[x+d,r-t],[x-d,r-t]],n)
}
// A set of radial quads with winding chosen from an outward-facing +X
// front view. Each parametric cross-section bends both in-plane and axially.
function ribbon(stations,a,side,left,right,offset,depth){
  const verts=[],idx=[]
  for(const [r,da,w,x] of stations){
    const ang=a+side*da
    for(const d of [depth,0])for(const edge of [left,right]){
      const t=edge(w),px=polar(x+offset-d,r,ang)
      verts.push([px[0],px[1]-t*Math.sin(ang),px[2]+t*Math.cos(ang)])
    }
  }
  const quad=(i,j,k,l)=>idx.push(i,j,k,i,k,l)
  for(let k=0;k<stations.length-1;k++){
    const i=k*4,j=i+4
    quad(i+2,j+2,j+3,i+3);quad(i+1,j+1,j,i);quad(i,j,j+2,i+2);quad(i+3,j+3,j+1,i+1)
  }
  const i=4*(stations.length-1)
  quad(0,2,3,1);quad(i,i+1,i+3,i+2)
  return geom(verts,idx)
}
// Four broad rain grooves and skewed, staggered tread shoulders; near-only.
// Flat-top land surfaces sit just above the casing. Narrow black channels
// reveal the lower casing instead of relying on noisy texture or sprites.
function tread(n=36){
  const verts=[],idx=[],bands=[[-.110,-.078],[-.071,-.041],[-.035,-.002],[.003,.038],[.044,.072],[.079,.110]]
  for(let k=0;k<n;k++)for(let j=0;j<bands.length;j++){
    const [x1,x2]=bands[j],hand=x1<0?-1:1,bias=(j%2)*.36
    const a=(k+bias)*TAU/n,arc=TAU/n*.87,q=TAU/n*.16*hand
    // Follow the rounded casing right out onto each shoulder; a constant
    // tread radius here leaves a visible air gap at the outermost lugs.
    const crown=x=>.3876-.014*Math.max(0,(Math.abs(x)-.068)/.049)**2
    const first=verts.length
    for(const lift of [0,-.010]){
      const r1=crown(x1)+lift,r2=crown(x2)+lift
      verts.push(polar(x1,r1,a),polar(x1,r1,a+arc),polar(x2,r2,a+arc+q),polar(x2,r2,a+q))
    }
    for(const [a,b,c,d] of [[0,1,2,3],[4,0,3,7],[3,2,6,7],[1,5,6,2],[4,5,1,0]]){
      idx.push(first+a,first+b,first+c,first+a,first+c,first+d)
    }
  }
  return geom(verts,idx)
}
// Small embossed size mark on the sidewall, deliberately local geometry.
// The arc tangent is the reading direction, the radial is the letter height.
function stamp(){
  const glyph={
    '0':[[0,0,0,1],[0,1,.6,1],[.6,1,.6,0],[.6,0,0,0]],
    '2':[[0,1,.6,1],[.6,1,.6,.5],[.6,.5,0,.5],[0,.5,0,0],[0,0,.6,0]],
    '5':[[.6,1,0,1],[0,1,0,.5],[0,.5,.6,.5],[.6,.5,.6,0],[.6,0,0,0]],
    '6':[[.6,1,0,1],[0,1,0,0],[0,0,.6,0],[.6,0,.6,.5],[.6,.5,0,.5]],
    '1':[[.02,.82,.28,1],[.28,1,.28,0]],
    '8':[[0,0,0,1],[0,1,.6,1],[.6,1,.6,0],[.6,0,0,0],[0,.5,.6,.5]],'/':[[0,0,.6,1]],
    'R':[[0,0,0,1],[0,1,.58,1],[.58,1,.58,.55],[.58,.55,0,.55],[.20,.55,.64,0]]
  }
  const bits=[],indices=[],chars='265/60 R18',unit=.020,tracking=.91,rad=.302
  for(let i=0;i<chars.length;i++)for(const [x1,y1,x2,y2] of glyph[chars[i]]||[]){
    const ca=-(i-(chars.length-1)*.5)*tracking*unit/rad+.23
    const pos=(x,y)=>polar(.1333,rad+(y-.5)*unit,ca-x*unit/rad)
    const p=pos(x1,y1),q=pos(x2,y2)
    const dy=q[1]-p[1],dz=q[2]-p[2],s=.00078/(Math.hypot(dy,dz)||1),i0=bits.length
    bits.push([p[0],p[1]+dz*s,p[2]-dy*s],[q[0],q[1]+dz*s,q[2]-dy*s],[q[0],q[1]-dz*s,q[2]+dy*s],[p[0],p[1]-dz*s,p[2]+dy*s])
    indices.push(i0,i0+1,i0+2,i0,i0+2,i0+3)
  }
  return geom(bits,indices)
}
function wheelTemplate(m,detail){
  const near=detail==='near',far=detail==='far',n=far?16:near?48:28,brakeSteel=m.brakeSteel||m.metal
  const spin=new T.Group(),fixed=new T.Group(),s=collector(),brakes=collector()
  spin.name='wheel-spin-hub';fixed.name='brake-caliper-stationary'
  // Profile: inner bead → inner sidewall → grooved tread → outer bead.
  const outer=far?
    [[-.096,.222],[-.1325,.303],[-.111,.365],[-.081,.3876],[.081,.3876],[.111,.365],[.1325,.303],[.096,.222]]:
    !near?[[-.098,.222],[-.124,.260],[-.1325,.303],[-.123,.354],[-.100,.382],[-.070,.3876],[.070,.3876],[.100,.382],[.123,.354],[.1325,.303],[.124,.260],[.098,.222]]:
    [[-.098,.222],[-.119,.245],[-.129,.271],[-.1325,.304],[-.1305,.331],[-.124,.351],[-.115,.366],[-.104,.376],[-.083,.381],
      [-.079,.381],[-.077,.377],[-.074,.377],[-.072,.382],[-.041,.3825],[-.039,.378],[-.037,.378],[-.035,.3825],
      [.035,.3825],[.037,.378],[.039,.378],[.041,.3825],[.072,.382],[.074,.377],[.077,.377],[.079,.381],[.083,.381],
      [.104,.376],[.115,.366],[.124,.351],[.1305,.331],[.1325,.304],[.129,.271],[.119,.245],[.098,.222]]
  s.add(m.rubber,lathe([...outer,[.095,.218],[-.095,.218],outer[0]],n))
  if(near){
    s.add(m.rubber,tread(36))
    s.add(m.rubber,ring(.1286,.340,.0012,n,.0007))
    s.add(m.plastic,ring(.1325,.304,.0006,n,.0005))
    s.add(m.plastic,stamp())
  }
  if(far){
    s.add(m.black,wheelCyl(.226,.022,.077,16))
    const v=[],ii=[]
    for(let k=0;k<5;k++){
      const a=k*TAU/5,base=v.length
      v.push(polar(.107,.047,a-.38),polar(.101,.225,a-.125),polar(.101,.225,a+.125),polar(.107,.047,a+.38))
      ii.push(base,base+1,base+2,base,base+2,base+3)
    }
    s.add(m.metal,geom(v,ii))
    s.add(m.metal,ring(.103,.225,.0025,16,.0012))
    s.add(m.metal,wheelCyl(.061,.008,.109,10))
    s.flush(spin,'wheel-map-batch')
    return {spin,fixed}
  }
  // RN2 (A4654012800): five broad, nearly straight machined silver faces,
  // black channels at either side and a second slim silver edge. Unlike the
  // AMG ten-spoke options these do NOT taper into ten skeletal spokes.
  s.add(m.black,lathe([[-.098,.222],[-.096,.2286],[.098,.2286],[.106,.225],[.106,.215],[.093,.209],[-.091,.210],[-.098,.222]],n))
  s.add(m.chrome,ring(.106,.225,.0026,n,.0014))
  const rib=[[.048,0,.022,.111],[.081,0,.0225,.109],[.139,0,.027,.104],[.179,0,.030,.100],[.222,0,.033,.101]]
  const stations=near?rib:[rib[0],rib[2],rib[4]]
  for(let k=0;k<5;k++){
    const a=k*TAU/5
    s.add(m.black,ribbon(stations,a,1,w=>-w,w=>w,0,.026))
    s.add(m.metal,ribbon(stations,a,1,w=>-w*.58,w=>w*.58,.0014,.0015))
    for(const side of [-1,1]){
      // Tip of the channel flares into the outer bevel at the rim.
      s.add(m.chrome,ribbon(stations,a,1,w=>side<0?-w:w*.90,w=>side<0?-w*.90:w,.0013,.0014))
    }
    const v=[],ii=[],span=TAU/5,steps=near?8:4
    for(let j=0;j<=steps;j++){
      const t=j/steps,theta=a+.15+t*(span-.30),inner=.189-.025*Math.sin(t*Math.PI)
      v.push(polar(.089,inner,theta),polar(.102,.223,theta))
      if(j<steps){const i=j*2;ii.push(i,i+1,i+3,i,i+3,i+2)}
    }
    s.add(m.black,geom(v,ii))
  }
  // Hubs, five recessed wheel bolts on a 130 mm pitch circle, star and rim.
  s.add(m.metal,wheelCyl(.078,.030,.099,n/2))
  s.add(m.chrome,wheelCyl(.0385,.006,.116,n/2))
  s.add(m.metal,wheelCyl(.0358,.002,.120,n/2))
  for(let k=0;k<3;k++){
    const a=k*TAU/3
    s.add(m.chrome,geom([polar(.125,0,a),polar(.121,.009,a-.75),polar(.121,.033,a),polar(.121,.009,a+.75)],[0,1,2,0,2,3]))
  }
  for(let k=0;k<5;k++){
    const [,y,z]=polar(0,.065,k*TAU/5)
    s.add(m.black,wheelCyl(.0132,.004,.1145,near?16:10).translate(0,y,z))
    s.add(brakeSteel,wheelCyl(.0082,.003,.117,6).translate(0,y,z))
  }
  if(!far){
    // Rotor face is behind the casting. Scored rings, outer cooling slots
    // and mounted two-piece caliper remain visible in the negative spoke spaces.
    s.add(brakeSteel,lathe([[.035,.057],[.035,.183],[.051,.183],[.054,.178],[.054,.095],[.060,.087],[.060,.057],[.035,.057]],n))
    s.add(m.black,ring(.0549,.104,.0014,n,.0004))
    if(near){
      for(const r of [.129,.179])s.add(m.black,ring(.0549,r,.00050,n,.00025))
      for(let j=0;j<18;j++){
        const a=TAU*j/18
        // Short oblique slit, not a giant drilled racing rotor.
        s.add(m.black,geom([polar(.0551,.144,a),polar(.0551,.168,a+.067),polar(.0551,.168,a+.079),polar(.0551,.144,a+.011)],[0,1,2,0,2,3]))
      }
      // Black valve stem with bright base at the bead near seven o'clock.
      const a=3.62
      s.add(m.rubber,cylinderBetween(polar(.105,.217,a),polar(.126,.200,a),.0033,7))
      s.add(m.chrome,cylinderBetween(polar(.106,.216,a),polar(.111,.213,a),.005,7))
    }
    const cc=.059,cy=.034,cz=-.157
    const cal=geom([[cc-.028,cy-.077,cz+.006],[cc-.028,cy-.066,cz-.030],[cc-.028,cy+.054,cz-.035],[cc-.028,cy+.079,cz+.003],
      [cc+.021,cy-.077,cz+.006],[cc+.025,cy-.063,cz-.030],[cc+.025,cy+.055,cz-.035],[cc+.019,cy+.079,cz+.003]],
      [0,2,1,0,3,2,4,5,6,4,6,7,0,5,4,0,1,5,1,6,5,1,2,6,2,7,6,2,3,7,3,4,7,3,0,4])
    brakes.add(m.caliper||m.metal,cal)
    if(near){
      for(const yy of [-.027,.041])brakes.add(m.black,box(.084,cy+yy,cz-.010,.003,.009,.041))
      brakes.add(m.chrome,box(.085,cy+.006,cz-.002,.002,.042,.005))
    }
  }
  s.flush(spin,'wheel-material-batch');brakes.flush(fixed,'brake-hardware-batch')
  return {spin,fixed}
}
function chassisAndSteps(parent,m,detail){
  const s=collector(),near=detail==='near',far=detail==='far',stepMetal=m.brakeSteel||m.metal
  for(const hand of [-1,1]){
    // Tapered raised non-slip step + five separate long rubber ribs. Step
    // length ends just between wheel arches; no blocking the front/rear doors.
    const xb=hand*.882
    s.add(m.black,box(xb,.429,.087,.157,.045,1.965))
    s.add(stepMetal,box(xb,.452,.087,.152,.011,1.95))
    s.add(stepMetal,box(hand*.959,.437,.087,.008,.020,1.928))
    if(!far){
      for(let i=0;i<5;i++)s.add(m.rubber,box(hand*(.829+i*.025),.460,.087,.010,.007,1.896))
      for(const z of [-.87,1.04])s.add(m.black,box(xb,.440,z,.157,.045,.045))
      for(const z of [-.63,.66])s.add(m.black,cylinderBetween([hand*.42,.34,z],[xb,.415,z],.028,8))
    }
    s.add(m.black,box(hand*.440,.355,-.03,.092,.145,3.93))
    if(!far)for(const z of [-1.1,-.22,.88])s.add(m.black,box(hand*.435,.345,z,.128,.019,.105))
  }
  // Ladder frame, transfer case, differentials and visible mechanical underside.
  for(const z of [-1.63,-.63,.40,1.44])s.add(m.black,box(0,.356,z,.87,.08,.088))
  s.add(far?m.black:m.plastic,box(0,.414,.05,1.35,.17,3.79))
  if(!far){
    const belly=geom([[-.417,.283,.62],[.417,.283,.62],[.392,.274,1.51],[.287,.342,1.89],[-.287,.342,1.89],[-.392,.274,1.51]],
      [0,1,2,0,2,5,5,2,3,5,3,4])
    s.add(m.metal,belly)
    s.add(m.black,cylinderBetween([-.66,.370,-1.33],[.66,.370,-1.33],.046,14))
    const d=new T.SphereGeometry(.128,14,8).scale(1,.82,1.25).translate(.07,.346,-1.32)
    s.add(m.black,d)
    s.add(m.black,cylinderBetween([.07,.372,-1.21],[.04,.391,.92],.042,12))
    if(near){
      for(const hand of [-1,1]){
        for(const z of [1.29,1.76])s.add(m.black,cylinderBetween([hand*.38,.33,z],[hand*.735,.31,1.56],.021,8))
        s.add(m.black,cylinderBetween([hand*.34,.34,-.52],[hand*.65,.32,-1.35],.028,8))
      }
      // G 450 d diesel exhaust stays tucked along the frame: not a G63 side outlet.
      for(const [a,b] of [[[.29,.337,1.04],[.34,.325,-.21]],[[.34,.325,-.21],[.23,.330,-.73]],[[.23,.330,-.73],[.32,.370,-1.49]],[[.32,.370,-1.49],[.41,.325,-1.96]]])
        s.add(m.metal,cylinderBetween(a,b,.027,8))
      s.add(m.metal,new T.CylinderGeometry(.095,.095,.36,12).rotateX(Math.PI/2).scale(1,.66,1).translate(.27,.339,-.79))
      for(const h of [-1,1])for(const z of [.72,1.42])s.add(m.black,new T.CylinderGeometry(.012,.012,.005,6).translate(h*.33,.279,z))
    }
  }
  const g=new T.Group();g.name='ladder-chassis-steps-and-underbody';s.flush(g,'undercarriage-batch');parent.add(g)
}
// Four spin pivots with a separate fixed brake carrier each. Returned only
// as named attachment points for a later approved stage; R3 does not drive.
export function buildWheels(root,m,detail='near'){
  const prototype=wheelTemplate(m,detail),pivots=[]
  for(const [axle,z] of wheelZ.entries())for(const hand of [-1,1]){
    const g=new T.Group();g.name='wheel-'+(axle?'rear':'front')+'-'+(hand>0?'left':'right')
    g.position.set(hand*halfTrack,wheelY,z)
    if(hand<0)g.rotation.y=Math.PI
    const spin=prototype.spin.clone(),fixed=prototype.fixed.clone()
    spin.name=g.name+'-spin';spin.userData.axis='x'
    // Keep calipers on corresponding axle side in vehicle coordinates after mirroring.
    if((hand<0)!==Boolean(axle))fixed.rotation.x=Math.PI
    g.add(spin,fixed);root.add(g);pivots.push(spin)
  }
  chassisAndSteps(root,m,detail)
  return pivots
}
