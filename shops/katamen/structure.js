import {signage,listeningWall} from './signage.js'
import {FACADE, INNER_PLANE, OUTER_PLANE} from './entrance-audio.js'
import * as THREE from 'three'

const PI = Math.PI
const mix = (a,b,t) => a+(b-a)*t
const saturate = x => Math.max(0,Math.min(1,x))
const smooth = x => x*x*(3-2*x)
const palette = {
  concreteInside: 0xe6dacb, concreteOutside: 0xbbc3cf, polished: 0xd3c8b8,
  ceiling: 0x272a30, cap: 0x313640, steel: 0x565f68, rawSteel: 0xa2aab1,
  glassEdge: 0x869fa9, ink: 0x1c232d, sill: 0x747c83,
  curb: 0x9ca0a9, neutralWhite: 0xf7f2e9, moduleWhite: 0xffedce
}

// Repeatable noise over a small baked tile, not a downloaded bitmap.  The
// stipple and very fine pores stay fixed in world space rather than flickering.
function grainTexture(seed, floor) {
  const size=256, data=new Uint8Array(size*size*4)
  const hash=(x,y,n)=>{
    const h=Math.imul(((x%n+n)%n)+seed, 0x45d9f3b)^Math.imul(((y%n+n)%n)+7,0x119de1f3)
    return ((Math.imul(h^(h>>>15),0x2c1b3c6d)^ (h>>>12))>>>0)/4294967295
  }
  const sample=(x,y,p)=>{
    const a=x*p,b=y*p,i=Math.floor(a),j=Math.floor(b)
    const u=smooth(a-i),v=smooth(b-j)
    return mix(mix(hash(i,j,p),hash(i+1,j,p),u),mix(hash(i,j+1,p),hash(i+1,j+1,p),u),v)
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size,o=4*(y*size+x)
    const tiny=hash(x,y,size), spot=sample(u,v,101), mist=sample(u,v,8)
    const darkPore=tiny>.982 && spot>.52 ? (floor?9:18) : 0
    const t=Math.min(255,Math.round((floor?238:242)+(sample(u,v,3)-.5)*13+(sample(u,v,38)-.5)*11+
      (mist-.5)*(floor?12:6)+(tiny-.5)*(floor?9:6)-darkPore))
    data[o]=t;data[o+1]=t;data[o+2]=Math.min(t+1,255);data[o+3]=255
  }
  const tex=new THREE.DataTexture(data,size,size,THREE.RGBAFormat)
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping
  tex.colorSpace=THREE.SRGBColorSpace
  tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter
  tex.magFilter=THREE.LinearFilter;tex.anisotropy=4;tex.needsUpdate=true
  return tex
}
function glassTexture() {
  const w=128,h=256,px=new Uint8Array(w*h*4)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=i/w,v=j/h,k=(j*w+i)*4
    const band=(offset,width)=>Math.exp(-Math.pow((u+v*.17-offset)/width,2))
    const edge=Math.exp(-Math.min(u,1-u)*34)+Math.exp(-Math.min(v,1-v)*58)
    const streak=Math.sin(415*(u+v*.026)+Math.sin(u*89))
    const rain=streak>.94 ? 4*Math.max(0,Math.sin(v*11+u*51)) : 0
    px[k]=167;px[k+1]=193;px[k+2]=215
    px[k+3]=Math.min(100,9+22*band(.35,.041)+10*band(.49,.063)+26*edge+rain)
  }
  const tex=new THREE.DataTexture(px,w,h,THREE.RGBAFormat)
  tex.colorSpace=THREE.SRGBColorSpace
  tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter
  tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true
  return tex
}

export function structure(ctx) {
  const shell=new THREE.Group()
  shell.name='katamen concrete pavilion'
  ctx.root.add(shell)
  const boxUnit=new THREE.BoxGeometry(1,1,1)
  const panelUnit=new THREE.PlaneGeometry(1,1,12,12)
  const washUnit=new THREE.PlaneGeometry(1,1,56,48)
  const cylinderUnit=new THREE.CylinderGeometry(1,1,1,40,7)
  const tubeUnit=new THREE.CylinderGeometry(1,1,1,12)
  const allSources=[boxUnit,panelUnit,washUnit,cylinderUnit,tubeUnit]
  const q=new THREE.Quaternion(), e=new THREE.Euler(), p=new THREE.Vector3()
  const n=new THREE.Vector3(), temp=new THREE.Color()
  const physical = (x,y,z,w,h,d,blocksSight=true)=>{
    if(typeof ctx.cuboid==='function')ctx.cuboid(x,y,z,w,h,d,{blocksSight})
    else ctx.block(x,z,w,d)
  }
  const litActive=Boolean(ctx.material&&ctx.lighting?.active)
  const material=(params={})=>new THREE.MeshBasicMaterial({vertexColors:true,...params})
  const concreteMap=grainTexture(26,false)
  const opaque=material()
  const concrete=material({map:concreteMap})
  const floor=material({map:grainTexture(31,true)})
  const extConcrete=litActive
    ?ctx.material({surface:'stone',map:concreteMap,colorSpace:'srgb',color:0xffffff,vertexColors:true,roughness:.80,castShadow:true,receiveShadow:true})
    :concrete
  const extMetal=litActive
    ?ctx.material({surface:'metal',color:0xffffff,vertexColors:true,roughness:.34,metalness:.72,castShadow:true,receiveShadow:true})
    :opaque
  const glazed=litActive
    ?ctx.material({surface:'glass',map:glassTexture(),colorSpace:'srgb',opacity:.88,transparent:true,depthWrite:false,side:THREE.DoubleSide,castShadow:false,receiveShadow:false})
    :material({map:glassTexture(),transparent:true,opacity:.88,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true})
  glazed.forceSinglePass=true
  const bright=litActive
    ?ctx.material({surface:'emissive',color:0xffffff,vertexColors:true,emissive:0xffffff,emissiveIntensity:1,castShadow:false,receiveShadow:false})
    :material({toneMapped:false})
  const beamMat=material({transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true})

  // Bake the pavilion's own light, so e.g. the pale table reflections do not
  // recolor the street. A couple of hundred small trim pieces cost one draw.
  function batch(mat,{unlitAlbedo=false,shadow=null}={}) {
    const pos=[],nor=[],uv=[],col=[],ix=[]
    function add(g,x,y,z,w,h,d,c,rx=0,ry=0,rz=0,opts={}) {
      const {position,normal,uv:source}=g.attributes
      const start=pos.length/3, [uScale,vScale]=opts.tiles??[1,1]
      q.setFromEuler(e.set(rx,ry,rz,'XYZ'));temp.set(c)
      for(let i=0;i<position.count;i++){
        p.set(position.getX(i)*w,position.getY(i)*h,position.getZ(i)*d).applyQuaternion(q)
        p.x+=x;p.y+=y;p.z+=z
        n.fromBufferAttribute(normal,i).applyQuaternion(q).normalize()
        const l=unlitAlbedo?1:(opts.light ? opts.light(p,n) : .70+.26*Math.max(0,n.y)+.052*n.x+.05*n.z)
        pos.push(p.x,p.y,p.z)
        nor.push(n.x,n.y,n.z)
        uv.push(source.getX(i)*uScale+(opts.u??.002),source.getY(i)*vScale+(opts.v??.003))
        col.push(temp.r*l,temp.g*l,temp.b*l)
      }
      for(const i of g.index.array)ix.push(start+i)
    }
    const box=(x,y,z,w,h,d,c,opts)=>add(boxUnit,x,y,z,w,h,d,c,0,0,0,opts)
    const pane=(x,y,z,w,h,c,rx=0,ry=0,opts)=>add(opts?.wash?washUnit:panelUnit,x,y,z,w,h,1,c,rx,ry,0,opts)
    const cyl=(x,y,z,r,h,c,rx=0,rz=0,opts)=>add(cylinderUnit,x,y,z,r,h,r,c,rx,0,rz,opts)
    const pipe=(x,y,z,r,h,c,rx=0,rz=0,opts)=>add(tubeUnit,x,y,z,r,h,r,c,rx,0,rz,opts)
    function finish(name,parent=shell,order=0){
      if(!pos.length)return null
      const g=new THREE.BufferGeometry()
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
      g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3))
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
      g.setAttribute('color',new THREE.Float32BufferAttribute(col,3))
      g.setIndex(ix);g.computeBoundingSphere()
      const model=new THREE.Mesh(g,mat)
      model.name=name;model.renderOrder=order
      parent.add(model)
      if(shadow&&ctx.lighting)ctx.lighting.markShadow(model,shadow)
      return model
    }
    return {add,box,pane,cyl,pipe,finish}
  }
  const Solid=batch(opaque), Cast=batch(concrete), Floor=batch(floor)
  const ExtCast=batch(extConcrete,{unlitAlbedo:litActive,shadow:{cast:true,receive:true,dynamic:false}})
  const ExtMetal=batch(extMetal,{unlitAlbedo:litActive,shadow:{cast:true,receive:true,dynamic:false}})
  const Glass=batch(glazed,{unlitAlbedo:litActive,shadow:{cast:false,receive:false,dynamic:false}})
  const Light=batch(bright,{unlitAlbedo:litActive,shadow:{cast:false,receive:false,dynamic:false}})
  const basic={light:()=>1}
  const exterior=(p,n)=>.56+Math.max(0,n.y)*.24+Math.max(0,n.z)*.12+.044*n.x
  const wallLight=(p,n)=>{
    const pool = 1/(1+.14*(p.z+2.13)**2+.09*p.x*p.x)
    // Six warm cones widen below the track. Keep the concrete dark at the skirting.
    const height = saturate((2.77-p.y)/2.77)
    const dz = p.z-1.111
    const nearest = dz - Math.round(dz/1.146)*1.146
    const cone = Math.exp(-((nearest/(.18+.46*height))**2)-((p.y-2.10)**2)/.65)
    const wash = Math.abs(n.x)>.9 && p.z<1.65 ? .58*cone : 0
    return (.29+.24*pool+wash)*(.64+.36*smooth(saturate(p.y/.55)))
  }
  const floorLight=p=>{
    const lit = .31*Math.exp(-.10*p.x*p.x-.15*(p.z+2.15)**2)
    const doors = .065*Math.exp(-1.6*p.x*p.x-.7*(p.z-1.55)**2)
    const edge = smooth(saturate((3.6-Math.abs(p.x))/.78))
    const aisle = Math.exp(-3*(Math.abs(p.x)-2.48)**2)
    return (.39+lit+doors+.15*aisle)*(.63+.37*edge)
  }
  // One polished slab from the rear wall to the exterior glass, including the
  // sound-lock. One UV field and one baked light field cross both door lines.
  const seamZ=2.228, slabBack=-5.76, slabLength=seamZ-slabBack, slabZ=(seamZ+slabBack)/2
  Floor.pane(0,.009,slabZ,7.198,slabLength,palette.polished,-PI/2,0,{tiles:[4.7,5.49],light:floorLight,wash:true})
  for(let i=-6;i<=6;i++){
    const x=i*.554
    Floor.pane(x,.010,2.36,.548,.266,palette.curb,-PI/2,0,{tiles:[.39,.19],u:(i+6)*.07,light:()=>.82})
  }
  for(let x=-3.33;x<=3.34;x+=.554)Solid.box(x,.009,2.36,.005,.005,.266,0x464d54)
  for(const z of [-4.14,-2.91,-1.68,-.45,.78,2.01])Solid.box(0,.009,z,7.18,.001,.003,0x99958c)
  for(const x of [-2.35,0,2.35])Solid.box(x,.009,slabZ,.003,.001,slabLength,0x99958c)
  for(const x of [-2.95,2.95]){
    Solid.box(x,.017,2.401,.70,.009,.101,0x4d5966)
    for(let i=-11;i<=11;i++)Solid.box(x+i*.028,.023,2.401,.009,.004,.091,0x272f39)
  }

  // Solid concrete outside, subdivided, light-baked faces just inside.
  const backZ=-5.844,sideX=3.686,frontZ=FACADE
  for(const s of [-1,1]){
    ExtCast.box(s*sideX,1.595,-1.788,.171,3.18,8.077,palette.concreteOutside,{tiles:[4,2],light:exterior})
    Cast.pane(s*3.598,1.575,-1.788,7.942,3.15,palette.concreteInside,0,-s*PI/2,{tiles:[5,2.1],light:wallLight,wash:true})
    physical(s*sideX,1.59,-1.78,.171,3.18,8.10)
    Solid.box(s*3.584,.052,-1.76,.035,.096,7.84,0x747878)
    for(const z of [-3.95,-1.79,.37])Solid.box(s*3.597,1.59,z,.006,3.15,.004,0x8a8d8a)
    // Subtle tie cones on fair-faced concrete, aligned with the actual form.
    for(const z of [-4.10,-2.25,-.37])
      for(const yy of [.37,1.85,2.59])
        Solid.add(tubeUnit,s*3.594,yy,z,.010,.003,.010,0x999c98,0,0,-s*PI/2)
  }
  ExtCast.box(0,1.59,backZ,7.542,3.18,.168,palette.concreteOutside,{tiles:[5,2.2],light:exterior})
  Cast.pane(0,1.575,-5.756,7.198,3.15,palette.concreteInside,0,0,{tiles:[4.7,2.2],light:wallLight,wash:true})
  physical(0,1.59,backZ,7.542,3.18,.168)
  Solid.box(0,.052,-5.733,7.18,.096,.044,0x747878)
  for(const x of [-2.40,0,2.40])Solid.box(x,1.59,-5.755,.005,3.15,.007,0x9a9d98)

  // Roof and front lintel align with the 2.61 m glazing head.
  ExtMetal.box(0,3.234,-1.77,7.527,.189,8.304,palette.cap)
  Solid.box(0,3.119,-1.767,7.210,.062,7.974,palette.ceiling)
  ExtCast.box(0,2.879,2.168,7.543,.535,.28,palette.concreteOutside,{tiles:[5,.35],light:exterior})
  Cast.pane(0,2.869,2.026,7.199,.513,palette.concreteInside,0,PI,{tiles:[5,.35],light:wallLight,wash:true})
  physical(0,2.89,2.169,7.53,.52,.27)
  // As the legal façade is close to the plot line, the steel brow overhangs
  // by a short amount rather than overhanging the public movement lane.
  ExtMetal.box(0,3.022,2.337,7.71,.095,.305,palette.ink)
  ExtMetal.box(0,3.065,2.452,7.72,.019,.079,palette.steel)
  ExtMetal.box(0,2.979,2.445,7.705,.025,.09,0x222932)
  ExtMetal.box(0,3.341,2.244,7.507,.033,.216,palette.cap)
  for(const x of [-3.48,3.48]){
    ExtCast.box(x,1.31,frontZ,.43,2.62,.254,palette.concreteOutside,{tiles:[.33,1.9],light:exterior})
    physical(x,1.31,frontZ,.43,2.62,.254)
    ExtMetal.box(x,.070,frontZ+.043,.429,.13,.22,0x929da5)
  }
  for(const x of [-.986,.986]){
    ExtCast.box(x,1.31,frontZ,.162,2.62,.251,palette.concreteOutside,{tiles:[.18,1.95],light:exterior})
    physical(x,1.31,frontZ,.163,2.62,.251)
    ExtMetal.box(x,.062,frontZ+.043,.164,.114,.219,0x89949e)
  }

  // Fixed display glass also blocks interaction rays from the street.
  for(const s of [-1,1]){
    const z=2.213,mid=s*2.168,w=2.205,gap=.04
    ExtMetal.box(mid,.039,z,w,.073,.071,palette.ink)
    ExtMetal.box(mid,2.571,z,w,.073,.071,palette.ink)
    for(const x of [s*1.068,mid,s*3.268])ExtMetal.box(x,1.306,z,.037,2.608,.078,palette.ink)
    for(const x of [mid-s*w*.25,mid+s*w*.25])
      Glass.pane(x,1.303,z+.009,w*.5-gap,2.467,0xffffff,0,0,basic)
    for(const y of [.075,2.535])ExtMetal.box(mid,y,z+.04,w-.045,.010,.007,palette.glassEdge)
    physical(mid,1.3,z,w,2.6,.061)
  }
  // The vestibule uses minimal clear side glazing and another pair of slim,
  // automatic sliders. No physical central gate: the host reserves this
  // approach strip for walking. The independent sensor opens early enough to
  // keep the visual leaves ahead of a normally walking or running avatar.
  for(const s of [-1,1]){
    const x=s*1.00,start=INNER_PLANE+.070,end=FACADE,z=(start+end)/2,d=end-start
    // Side glass is captured in the glazing channels (the previous top
    // edge stopped 9 mm below its channel, visible against the lightbox).
    Glass.pane(x,1.294,z,d-.022,2.479,0xf1faff,0,s*PI/2,basic)
    for(const y of [.043,2.547])Solid.box(x,y,z,.041,.047,d,palette.steel)
    for(const zz of [start+.010,2.168])Solid.box(x,1.294,zz,.048,2.586,.041,palette.ink)
    physical(x,1.30,z,.052,2.60,d)
  }
  // The inner opening has no wall wings or fixed panes in its own plane.
  // Hang the same two moving leaves from a shallow metal rail. The narrow
  // end seals align with the existing perpendicular vestibule mullions.
  const outerSpan=1.814, innerSpan=1.974, inner=INNER_PLANE, innerHeight=2.508
  const track=batch(opaque), trackY=innerHeight+.032
  track.box(0,trackY,inner,4.098,.067,.068,palette.ink)
  track.box(0,trackY-.030,inner+.026,4.065,.012,.017,palette.steel)
  for(const side of [-1,1]){
    track.box(side*1.006,1.281,inner+.040,.035,2.56,.082,palette.ink)
    for(const x of [side*.87,side*1.88]){
      track.box(x,2.822,inner,.018,.493,.019,palette.ink)
      track.box(x,3.068,inner,.057,.022,.051,palette.ink)
    }
  }
  track.finish('Open inner entry rail and narrow jambs')
  function slidingDoor(name,z,outer){
    const span=outer?outerSpan:innerSpan, height=outer?2.558:innerHeight, leaves=[]
    if(outer)Solid.box(0,height+.014,z,2.055,.064,.156,palette.ink)
    Solid.box(0,.0093,z,span+.008,.0018,.028,palette.steel)
    for(const s of [-1,1]){
      const parent=new THREE.Group()
      parent.name=name+(s<0?' / left slider':' / right slider')
      parent.userData.moving=true
      const width=span*.5, center=s*width*.5
      parent.position.set(center,0,z)
      shell.add(parent)
      const trim=batch(extMetal,{unlitAlbedo:litActive,shadow:{cast:false,receive:true,dynamic:true}})
      const pane=batch(glazed,{unlitAlbedo:litActive,shadow:{cast:false,receive:false,dynamic:true}})
      for(const x of [-width*.5+.011,width*.5-.011])trim.box(x,height*.5,0,.025,height,.041,palette.ink)
      for(const y of [.026,height-.026])trim.box(0,y,0,width,.046,.042,palette.ink)
      pane.pane(0,height*.5,.002,width-.032,height-.083,0xf1f9ff,0,0,basic)
      // Slim finger plates distinguish both moving leaves from the side glazing.
      trim.box(-s*(width*.5-.065),1.085,outer?.031:.012,.018,.338,outer?.029:.010,palette.rawSteel)
      trim.box(-s*(width*.5-.067),1.084,-.030,.017,.338,.028,palette.rawSteel)
      for(const y of [.93,1.24])
        trim.box(-s*(width*.5-.066),y,outer?.002:-.007,.024,.022,outer?.068:.047,palette.steel)
      trim.finish(name+' dark anodized sash',parent);pane.finish(name+' ultraclear pane',parent,2)
      leaves.push({parent,center,s})
    }
    return {z,leaves,travel:outer?.928:1.012,value:0,fraction:0,hold:0}
  }
  const outerDoor=slidingDoor('Outer rain door',OUTER_PLANE,true)
  const innerDoor=slidingDoor('Inner acoustic door',inner,false)
  const doors=[outerDoor,innerDoor]

  signage(Solid,Light,boxUnit,basic,palette)
  listeningWall(Solid,Light)

  // Fair-face column is kept just clear of the three-tiers of sleeves.
  const columnLight=(p,n)=>{
    const main=.72+.22*Math.max(0,n.x)+.045*Math.max(0,n.z)
    return main*(1-.45*smooth(saturate((p.y-2.46)/.57)))+.034*saturate(p.y)
  }
  Cast.cyl(-3.104,1.569,-2.586,.362,3.138,palette.concreteInside,0,0,{tiles:[2.5,2.2],light:columnLight})
  physical(-3.104,1.57,-2.586,.718,3.14,.718)
  Solid.cyl(-3.104,.026,-2.586,.365,.046,0x92918b)

  // Exposed charcoal beams, three panel joints (2 × 3), and paired track lines.
  for(const z of [1.540,.744,-4.341,-5.337])Solid.box(0,3.010,z,7.193,.226,.182,palette.ceiling)
  for(const x of [-2.924,2.924]){
    Solid.box(x,3.016,-1.760,.073,.062,7.20,palette.steel)
    Solid.box(x,2.979,-1.760,.061,.016,7.199,0x636774)
    for(let i=0;i<6;i++){
      const z=1.111-i*1.146,m=Math.sign(x)
      Solid.box(x,2.960,z,.074,.050,.079,palette.steel)
      Solid.pipe(x,2.926,z,.024,.062,palette.ink)
      Solid.pipe(x-m*.018,2.842,z,.050,.144,palette.neutralWhite,0,-m*.21)
      Light.pipe(x-m*.036,2.770,z,.037,.009,0xfff4e6,0,-m*.21,basic)
    }
  }
  for(const x of [-1.43,1.43])
    for(const z of [-3.82,-.50])Solid.pipe(x,3.096,z,.016,.086,palette.steel)
  Solid.box(0,2.944,-2.160,3.102,.173,3.717,palette.ink)
  Solid.box(0,2.858,-2.160,3.084,.039,3.699,0x30343a)
  for(let x=0;x<2;x++)for(let z=0;z<3;z++){
    Light.box((x-.5)*1.529,2.839,-2.160+(z-1)*1.226,1.522,.021,1.218,palette.moduleWhite,basic)
  }
  for(const x of [-1.551,1.551])Solid.box(x,2.839,-2.160,.021,.031,3.719,0x676a6e)
  for(const z of [-4.016,-.304])Solid.box(0,2.839,z,3.099,.031,.020,0x676a6e)
  for(const x of [-2.80,2.80])Solid.pipe(x,2.985,2.032,.041,.037,0x3b4247)

  // Porch reflection strips: a hint of rainy sheen, only inside the plot.
  const wetTexture=new THREE.DataTexture(new Uint8Array([
    208,218,231,0, 208,218,231,20, 208,218,231,34, 208,218,231,0
  ]),1,4,THREE.RGBAFormat)
  wetTexture.colorSpace=THREE.SRGBColorSpace
  wetTexture.magFilter=THREE.LinearFilter;wetTexture.needsUpdate=true
  beamMat.map=wetTexture
  const Shine=batch(beamMat)
  for(const [x,w,c] of [[-2.20,2.06,0xa2bbd4],[.0,1.71,0xc6cbd8],[2.20,2.06,0xb3c1d4]])
    Shine.pane(x,.016,2.368,w,.247,c,-PI/2,0,basic)
  Solid.finish('Pavilion frames and detail')
  Cast.finish('Fair-faced terrazzo concrete')
  ExtCast.finish('Exterior fair-faced concrete')
  ExtMetal.finish('Exterior steel brow and frames')
  Floor.finish('Sound-lock and polished floor')
  Light.finish('Soft-grid luminaires and fixed letters')
  Glass.finish('Thin neutral storefront glazing',shell,2)
  Shine.finish('Wet doorstep highlights',shell,1)
  allSources.forEach(g=>g.dispose())

  function tick({dt,player}){
    const frame=Number.isFinite(dt)?Math.min(.2,Math.max(0,dt)):0
    for(const d of doors){
      const distance=player?player.z-d.z:Infinity
      const along=player && Math.abs(player.x)<1.27
      const near=along && Math.abs(distance)<1.04
      // Renew the hold while the threshold is occupied; pause briefly before closing.
      if(near)d.hold=.62
      else d.hold=Math.max(0,d.hold-frame)
      const open=near || d.hold>0
      d.value=saturate(d.value+frame*(open?4.7:-2.1))
      d.fraction=smooth(d.value)
      for(const {parent,center,s} of d.leaves)parent.position.x=center+s*d.travel*d.fraction
    }
  }
  tick.opening=()=>({outer:outerDoor.fraction,inner:innerDoor.fraction})
  return tick
}
