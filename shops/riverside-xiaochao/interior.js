import * as T from 'three'
import {buildRoomProps} from './room-props.js'

// One eight-cell grayscale material atlas, generated entirely in memory. It works
// in Node too; the scene owns the texture and frees it with the rest of the shop.
// Values are linear-space reflectance, multiplied by the baked vertex lighting.
const FLAT=0, WOOD=1, LIME=2, GLAZE=3, STEEL=4, STONE=5, HIDE=6, GLASS=7
function surfaces(){
  const n=192, width=n*4, pixels=new Uint8Array(width*n*2*4)
  let seed=20283
  const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const fine=Float32Array.from({length:256*256},()=>next()-.5)
  const rand=(x,y)=>fine[(x&255)+(y&255)*256]
  function value(x,y){
    const a=Math.floor(x),b=Math.floor(y)
    x-=a;y-=b;x*=x*(3-2*x);y*=y*(3-2*y)
    return (rand(a,b)*(1-x)+rand(a+1,b)*x)*(1-y)+(rand(a,b+1)*(1-x)+rand(a+1,b+1)*x)*y
  }
  const {sin,cos,min,max,exp}=Math
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const p=x/n,q=y/n,dx=min(x,n-1-x),dy=min(y,n-1-y),edge=min(dx,dy)
    const fleck=rand(x,y),cloud=value(p*15,q*11),coarse=value(p*4,q*4),dust=value(p*85,q*75)
    function put(kind,b){
      const i=4*(x+(kind%4)*n+width*(y+(kind>>2)*n))
      pixels[i]=pixels[i+1]=pixels[i+2]=max(0,min(255,Math.round(b)))
      pixels[i+3]=255
    }
    put(FLAT,255)
    // Quarter-sawn cedar, including a deflection of the growth rings around a knot.
    const knot=exp(-((p-.275)**2*80+(q-.71)**2*92))
    const grain=y+4.5*value(p*3,q*3)+.8*sin(p*14+q*1.4)+.47*cloud+16*knot*(q<.71?-1:1)
    const growth=sin(grain*1.71+.47*sin(grain*.91)+.96*coarse)
    const streak=value(p*5,grain*.9)
    put(WOOD,183+39*streak+10*growth+23*coarse+13*fleck-47*knot-8*(growth<-.94)+19*sin(q*3.14))
    put(LIME,198+26*cloud+10*coarse+19*dust+15*fleck)
    const chip=max(0,5-edge+1.6*cloud)
    const lip=dx<dy?(x<n/2?25:-18):(y<n/2?-32:40)
    const beam=exp(-((p+.3*q-.39+cloud*.018)**2)*74)
    put(GLAZE,194+5*fleck+12*cloud+13*coarse+28*beam-10*p+lip*min(1,chip)-9*chip)
    const reflection=sin(9*p+1.3*q)+.9*sin(16*p+1.47*q+.2)+.55*cos(32*p-2.7*q)
    const brush=rand(1,y)*16+fleck*20+value(p*6,y)*35
    put(STEEL,164+reflection*25+brush+26*q+10*coarse+8*cloud+max(0,2-edge)*21)
    put(STONE,183+29*coarse+23*cloud+21*dust+19*fleck-11*chip+(dy===edge&&y>=n/2?15:0)*(chip>0))
    put(HIDE,178+43*fleck+23*dust+17*cloud+11*coarse+23*sin(p*3.14)*sin(q*3.14))
    put(GLASS,150+46*cos(19*p)+43*sin(23*p)+27*q+17*sin(45*p)+4*fleck)
  }
  // Keep standard MeshBasicMaterial sampling; no renderer hooks or shader patches.
  const map=new T.DataTexture(pixels,width,n*2,T.RGBAFormat)
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

// Small family-operated Hunan kitchen. Local coordinates, metres, +Z faces the street.
// All furniture and lettering are generated here; the host owns input and physics.
export function buildInterior(ctx) {
  const {sin,cos,PI}=Math, tau=2*PI
  const tables=[], seatTargets=[]
  let seed=288719
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const group=(parent,name,x=0,y=0,z=0)=>{
    const o=new T.Group(); o.name=name; parent.add(o);o.position.set(x,y,z);return o
  }
  const room=group(ctx.root,'Hunan • kitchen and dining')
  // The town uses unlit meshes. Bake soft pools of warm light and cooler
  // fluorescent light into vertex colours; batch all the non-moving detail.
  const basic=new T.MeshBasicMaterial({map:surfaces(),vertexColors:true,side:T.DoubleSide})
  const f=ctx.lighting?.finishes
  const finishes=f&&[f.paint,f.wood,f.paint,f.lacquer,f.iron,f.stone,f.fabric,f.lacquer]
  ctx.lighting?.finish?.(basic,'mixed',[[-3.075,2.06,.35,1.32],[-3.075,2.06,-2.25,1.32],[2.56,2.15,-.55,1.42],[3.25,2.38,-3.57,-1.14]])
  const cube=new T.BoxGeometry()
  const disk=new T.CylinderGeometry(.5,.5,1,18)
  const rod=new T.CylinderGeometry(.5,.5,1,8)
  const ball=new T.SphereGeometry(.5,12,8)
  const rim=new T.TorusGeometry(.492,.009,5,24).rotateX(-PI/2)
  const binding=new T.TorusGeometry(.492,.009,3,20).rotateX(-PI/2)
  const dish=new T.CylinderGeometry(.5,.35,1,16)
  const bean=new T.SphereGeometry(.5,7,5)
  // A unit box with true roundovers. Scale radius per axis rather than
  // non-uniformly stretching its corners on an exceptionally thin slab.
  function roundBox(w,h,d,r){
    const g=new T.BoxGeometry(1,1,1,3,3,3)
    const {position:p,normal:n}=g.attributes
    const a=new T.Vector3(),b=new T.Vector3()
    const k=new T.Vector3(Math.min(.49,r/w),Math.min(.49,r/h),Math.min(.49,r/d))
    for(let i=0;i<p.count;i++){
      a.fromBufferAttribute(p,i)
      b.set(Math.abs(a.x)>.49?Math.sign(a.x):0,Math.abs(a.y)>.49?Math.sign(a.y):0,Math.abs(a.z)>.49?Math.sign(a.z):0).normalize()
      p.setXYZ(i,Math.sign(a.x)*(.5-k.x)+b.x*k.x,Math.sign(a.y)*(.5-k.y)+b.y*k.y,Math.sign(a.z)*(.5-k.z)+b.z*k.z)
      n.setXYZ(i,b.x*w,b.y*h,b.z*d)
    }
    // At the small bevel place UVs by position, without pinching the grain.
    const {uv}=g.attributes
    for(let i=0;i<p.count;i++){
      const side=Math.floor(i/16),a=side<2?p.getZ(i):p.getX(i),b=side===2||side===3?p.getZ(i):p.getY(i)
      uv.setXY(i,.5+a,.5+b)
    }
    return g
  }
  const topShape=roundBox(1.96,.046,.94,.016)
  const barShape=roundBox(.685,.062,2.85,.016)
  const seatShape=roundBox(.456,.074,.423,.038)
  const backShape=roundBox(.365,.108,.024,.012)
  const steelShape=roundBox(.518,.691,.05,.009)
  const tile=new T.PlaneGeometry(1,1,2,2)
  const paving=new T.PlaneGeometry(1,1,3,3)
  const plaster=new T.PlaneGeometry(1,1,13,12)
  const spin=(points,s=16)=>new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),s)
  const seatDisc=spin([[0,-.5],[.438,-.5],[.483,-.4],[.5,-.10],[.498,.15],[.47,.38],[.398,.48],[.002,.50]],24)
  const bowlShape=spin([[.01,0],[.312,.02],[.329,.15],[.417,.39],[.474,.70],[.5,.96],[.485,1],[.45,.86],[.31,.39],[.08,.28],[.01,.28]],14)
  const lampShape=spin([[.035,.205],[.066,.198],[.095,.169],[.115,.127],[.242,.055],[.270,.023],[.272,.001],[.264,.001],[.229,.046],[.105,.109],[.055,.175]],24)
  const darkBottle=spin([[.01,.002],[.405,.002],[.48,.021],[.5,.084],[.499,.56],[.473,.603],[.33,.668],[.241,.701],[.2,.871],[.251,.884],[.251,.913],[.02,.913]],12)
  const spare=[topShape,barShape,seatShape,backShape,steelShape,tile,paving,plaster,seatDisc,bowlShape,lampShape,darkBottle,binding]
  const matrix=new T.Matrix4(), nm=new T.Matrix3(), q=new T.Quaternion()
  const pos=new T.Vector3(),scale=new T.Vector3(),v=new T.Vector3(),n=new T.Vector3()
  const euler=new T.Euler(), white=new T.Color(), up=new T.Vector3(0,1,0)
  let xyz=[],rgb=[],uvs=[],idx=[],tags=[], bakeLights=true
  const origin=new T.Vector3()
  const woodTones=new Set([0x80432a,0x562b22,0x91472e,0x9c5434,0x85482e,0xa25331,0xcd844d,0xbc7543])
  const steelTones=new Set([0x98a8a8,0x48565c,0xd6e3db,0xd89c4f])
  function add(geo,x,y,z,w,h,d,c,ax=0,ay=0,az=0,bright=false,kind){
    if(ax?.isQuaternion)q.copy(ax)
    else q.setFromEuler(euler.set(ax,ay,az,'YXZ'))
    matrix.compose(pos.set(x,y,z),q,scale.set(w,h,d))
    nm.getNormalMatrix(matrix)
    const {position,normal,uv}=geo.attributes
    const offset=xyz.length/3
    white.set(c)
    kind??=woodTones.has(c)?WOOD:steelTones.has(c)?STEEL:FLAT
    const gain=kind===FLAT?1:kind===GLASS?1.53:1.33
    const rotateGrain=kind===WOOD&&(d>w||h>w&&h>d)
    const tag=f&&(bright?f.bulb:finishes[kind]+(rotateGrain?16:0))
    const flip=sin(x*9.42+y*13.71+z*2.14)<0
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(matrix)
      n.fromBufferAttribute(normal,i).applyNormalMatrix(nm)
      xyz.push(v.x,v.y,v.z)
      if(tag!=null)tags.push(tag)
      const u=uv.getX(i),t=uv.getY(i)
      const a=rotateGrain?t:u,b=rotateGrain?u:t
      const u0=flip?1-a:a
      if(kind===FLAT)uvs.push(.125,.25)
      else uvs.push(((kind%4)+.004+.992*u0)/4,((kind>>2)+.004+.992*b)/2)
      const f=bright?1:.61+.325*n.y+.096*n.z-.065*n.x+.098*Math.abs(n.x)
      let r=f,g=f,b2=f
      if(bakeLights&&!bright){
        const x0=v.x+origin.x,y0=v.y+origin.y,z0=v.z+origin.z
        const near=Math.min((z0-.35)**2,(z0+2.25)**2)
        const booth=1/(1+1.16*(x0+3.09)**2+1.56*near+1.7*(y0-1.31)**2)
        const window=1/(1+1.20*(x0+4.23)**2+.84*near+1.51*(y0-1.67)**2)
        const bar=1/(1+2.1*(x0-2.52)**2+.66*(z0+.57)**2+1.65*(y0-1.42)**2)
        const pass=1/(1+.58*(x0-3.16)**2+1.2*(z0+3.52)**2+1.22*(y0-1.34)**2)
        const shelf=1/(1+1.1*(z0+5.05)**2+1.55*(y0-1.54)**2+.51*(x0+2.60)**2)
        const warm=booth*1.12+window*.64+bar*.93+shelf*.62
        const cool=1.55*pass+.21/(1+(z0-1.45)**2)
        let ao=.73+.27*Math.min(1,y0*1.4)
        // Baked falloff towards the skirtings and along the ceiling joint.
        ao*=Math.min(1,.51+Math.max(0,3.08-y0)*1.0)
        if(geo===paving){
          ao*=Math.min(1,.53+Math.max(0,Math.min(4.31-Math.abs(x0),z0+5.17))*.68)
          ao*=1-.47/(1+((x0+3.15)*1.18)**4+near**2*13)
          ao*=1-.51/(1+((x0-2.59)*3.0)**4+((z0+.55)*.72)**8)
          ao*=1-.63/(1+((x0-3.23)*.94)**6+((z0+3.38)*2.06)**6)
          ao*=1-.46/(1+((x0-.86)*3.05)**4+((z0+4.075)*3.88)**4)
        }
        if(geo===tile){
          const v1=x0>4.3&&z0>-2.1&&z0<1.1?Math.min(Math.abs(y0-1.05),Math.abs(y0-1.55),Math.abs(y0-2.07)):6
          ao*=Math.min(1,.43+v1*2.4)
          ao*=Math.min(1,.64+Math.max(0,Math.min(y0,2.79-y0))*.96)
        }
        r=ao*f*(.43+1.22*warm+.51*cool)
        g=ao*f*(.44+.75*warm+.64*cool)
        b2=ao*f*(.47+.46*warm+.71*cool)
      }
      rgb.push(white.r*gain*r,white.g*gain*g,white.b*gain*b2)
    }
    const indices=geo.index?.array
    if(indices){for(let i=0;i<indices.length;i++)idx.push(indices[i]+offset)}
    else for(let i=0;i<position.count;i++)idx.push(i+offset)
  }
  function flatVertex(x,y,z,tint,tag=f?.paint){
    xyz.push(x,y,z)
    rgb.push(tint.r,tint.g,tint.b)
    uvs.push(.125,.25)
    if(f)tags.push(tag)
  }
  function flush(parent,name){
    if(f&&(tags.length*3!==xyz.length||idx.some(i=>i<0||i>=tags.length))){
      throw Error(name+' 的顶点、材质编号或索引不匹配')
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
    if(f)geo.setAttribute('aFinish',new T.Uint8BufferAttribute(tags,1))
    geo.setIndex(idx);geo.computeBoundingBox();geo.computeBoundingSphere()
    const obj=new T.Mesh(geo,basic);obj.name=name;parent.add(obj)
    xyz=[];rgb=[];uvs=[];idx=[];tags=[]
    return obj
  }
  const box=(...a)=>add(cube,...a)
  const oval=(...a)=>add(ball,...a)
  const cy=(...a)=>add(disk,...a)
  const line=(x1,y1,z1,x2,y2,z2,d,c)=>{
    const vec=new T.Vector3(x2-x1,y2-y1,z2-z1),len=vec.length()
    add(d<=.013?cube:rod,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,d,len,d,c,new T.Quaternion().setFromUnitVectors(up,vec.normalize()))
  }
  const lamp=(x,y,z,w,h,d,c)=>add(cube,x,y,z,w,h,d,c,0,0,0,true)
  const words=(text,x,y,z,w,h,bg,fg,yaw=0)=>ctx.sign?.(text,x,y,z,w,h,{bg,fg,yaw})
  const iron=0x332b30,oak=0x80432a,edge=0x562b22,red=0xac2921,brass=0xd89c4f
  const steel=0x98a8a8,dim=0x48565c,shine=0xd6e3db,porcelain=0xf8ead2,jade=0x2d6760
  const wood=[0x91472e,0x9c5434,0x85482e,0xa25331]
  const band=new T.CylinderGeometry(.5,.5,1,14,1,true)
  const labelBand=new T.CylinderGeometry(.5,.5,1,12,1,true)
  const tinBand=new T.CylinderGeometry(.5,.5,1,18,1,true)
  const seatBand=new T.CylinderGeometry(.5,.5,1,24,1,true)
  const bowlSide=new T.CylinderGeometry(.5,.315,1,14,1,true)
  const jar=spin([[.01,.005],[.38,.005],[.448,.047],[.49,.31],[.5,.60],[.47,.744],[.33,.899],[.352,.982],[.30,1],[.01,.99]],16)
  spare.push(band,labelBand,tinBand,seatBand,bowlSide,jar)
  function bottle(x,y,z,h,col,cap=red,label=porcelain,face=0){
    const d=h*(.27+.033*sin(x*22+z*15))
    add(darkBottle,x,y,z,d,h,d,col,0,face,0,false,GLASS)
    add(labelBand,x,y+h*.35,z,d*1.029,h*.314,d*1.029,label,0,0,0,false,LIME)
    add(labelBand,x,y+h*.212,z,d*1.042,h*.024,d*1.042,cap)
    add(labelBand,x,y+h*.48,z,d*1.042,h*.012,d*1.042,cap)
    add(rod,x,y+h*.949,z,d*.52,h*.105,d*.52,cap)
    add(labelBand,x,y+h*.883,z,d*.499,h*.029,d*.499,brass)
    const a=face+.22*sin(x+z),c=cos(a),s=sin(a)
    // Abstract brush mark and a scarlet seal, aligned with the label.
    box(x+d*.517*s,y+.348*h,z+d*.517*c,d*.22,.116*h,.002,cap,0,a,.77)
    box(x+d*(.489*s-.211*c),y+.297*h,z+d*(.489*c+.211*s),d*.102,.041*h,.002,0x9e3426,0,a)
    box(x+d*(.49*s+.207*c),y+.354*h,z+d*(.49*c-.207*s),d*.044,.153*h,.002,0x472d24,0,a)
  }
  // Two shared batches: tinted contact shadows and faint diffuser haloes.
  // All coordinates are local, so neither illumination nor decals leak into
  // neighbouring lots, and the scene renderer never has to render a shadow map.
  const shadeBatch={points:[],rgba:[],tri:[]}, glowBatch={points:[],rgba:[],tri:[]}
  function mist(batch,x,y,z,w,h,color,opacity,plane='floor'){
    const {points,rgba,tri}=batch,at=points.length/3,k=12
    white.set(color)
    points.push(x,y,z);rgba.push(white.r,white.g,white.b,opacity)
    for(let j=0;j<3;j++){
      const rad=[.33,.65,1][j],a=[.77,.26,0][j]
      for(let i=0;i<k;i++){
        const u=.5*w*rad*cos(i*tau/k),v=.5*h*rad*sin(i*tau/k)
        points.push(x+(plane==='side'?0:u),y+(plane==='floor'?0:v),z+(plane==='floor'?v:plane==='side'?u:0))
        rgba.push(white.r,white.g,white.b,opacity*a)
        const m=at+1+j*k+i,next=at+1+j*k+(i+1)%k
        if(j===0)tri.push(at,m,next)
        else tri.push(m-k,m,next,next,next-k,m-k)
      }
    }
  }
  const contact=(x,y,z,w,d,a=.5)=>mist(shadeBatch,x,y,z,w,d,0x160d10,a)
  const bloom=(x,y,z,w,d,a=.14,plane='floor',c=0xffb66a)=>mist(glowBatch,x,y,z,w,d,c,a,plane)
  function commitHaze(batch,name,blending){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(batch.points,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(batch.rgba,4))
    geometry.setIndex(batch.tri)
    const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,blending,depthWrite:false})
    m.forceSinglePass=true
    const layer=new T.Mesh(geometry,m);layer.name=name;room.add(layer)
  }
  // False ceiling with shallow powder-coated rails and brass edge channels.
  // The lower kitchen ceiling hides the mechanics of the extract duct.
  for(let j=0;j<11;j++){
    const x=-4+j*.8
    box(x,3.057,-1.858,.793,.049,6.70,0xa18970,0,0,0,false,LIME)
    if(j%3===1)box(x,2.989,-1.858,.075,.098,6.70,edge)
  }
  for(const z of [1.353,-.944,-3.476,-5.082]){
    box(0,2.983,z,8.739,.103,.102,edge)
    box(0,2.925,z,8.736,.016,.082,oak)
  }
  for(const side of [-1,1]){
    box(side*4.251,2.878,-1.81,.238,.206,6.59,edge)
    box(side*4.25,2.776,-1.81,.287,.059,6.59,oak)
    lamp(side*4.169,2.741,-1.81,.032,.018,6.55,side<0?0xffd68b:0xe8ecd9)
    box(side*1.289,2.958,-1.81,.112,.123,6.59,0x4c3830)
    box(side*1.289,2.899,-1.81,.129,.034,6.59,edge)
  }
  for(const z of [.029,-2.133,-4.341]){
    cy(0,2.984,z,.378,.089,.378,0x573929)
    cy(0,2.94,z,.338,.037,.338,brass)
    add(ball,0,2.917,z,.309,.076,.309,0xffe4b7,0,0,0,true)
    bloom(0,3.024,z,2.59,2.19,.32)
    bloom(0,2.886,z,.82,.78,.105)
    bloom(0,.017,z,2.7,2.74,.09)
  }
  box(-2.918,2.897,-5.067,2.912,.238,.203,edge)
  box(-2.92,2.766,-5.014,2.915,.043,.313,oak)
  box(2.949,2.899,-5.067,2.826,.238,.203,dim)
  lamp(-2.921,2.743,-4.913,2.77,.023,.04,0xffdb91)
  box(-.27,.457,-5.13,1.74,.898,.065,edge)
  for(let i=0;i<11;i++)box(-1.055+i*.154,.441,-5.084,.144,.792,.024,wood[i%4])
  box(-.255,.913,-5.09,1.791,.056,.116,oak)
  box(-.255,.094,-5.093,1.791,.106,.106,0x432920)
  // Hand-spun enamel pendant and shallow brass-lined reflector.
  function pendant(x,y,z,s,c){
    const cord=3.033-y-.264*s
    cy(x,3.033-.5*cord,z,.014,cord,.014,0x302427)
    cy(x,3.004,z,.134,.051,.134,0x47312a)
    cy(x,y+.219*s,z,.110*s,.124*s,.110*s,iron)
    cy(x,y+.238*s,z,.115*s,.039*s,.115*s,brass)
    add(lampShape,x,y,z,s,s,s,c,0,0,0,false,GLASS)
    cy(x,y+.006*s,z,.55*s,.019*s,.55*s,brass)
    add(ball,x,y+.006*s,z,.489*s,.139*s,.489*s,0xffe4a7,0,0,0,true)
    add(disk,x,y-.018*s,z,.474*s,.029*s,.474*s,0xffedc1,0,0,0,true)
    // Split bamboo ribs around a rice-paper diffuser on the dining pendants.
    if(x<0){
      const woven=spin([[.251,0],[.291,.086],[.273,.202],[.146,.325],[.072,.337]],24)
      add(woven,x,y-.064,z,1,1,1,0xffc16a,0,0,0,true,LIME)
      for(let j=0;j<24;j++){
        const a=j*tau/24,u=cos(a),v=sin(a)
        line(x+u*.251,y-.064,z+v*.251,x+u*.296,y+.022,z+v*.296,.011,oak)
        line(x+u*.296,y+.022,z+v*.296,x+u*.28,y+.139,z+v*.28,.011,oak)
        line(x+u*.28,y+.139,z+v*.28,x+u*.139,y+.266,z+v*.139,.011,oak)
      }
      for(const [h,d] of [[-.066,.507],[-.039,.539],[.029,.592],[.105,.573],[.135,.56],[.261,.294]])
        add(binding,x,y+h,z,d,1.19,d,edge)
      woven.dispose()
    }
    bloom(x,y-.054*s,z,.961*s,.928*s,.18)
    bloom(x,y-.021*s,z,.731*s,.301*s,.09,'front')
    bloom(x,y-.021*s,z,.731*s,.301*s,.09,'side')
    bloom(x,3.020,z,1.86*s,1.71*s,.16)
  }
  for(const z of [.35,-.55,-1.45])pendant(2.562,2.149,z,.659,0x347069)
  // Dark geometric mosaic with a brass border along the central circulation strip.
  const floor=[0x9c6850,0xa67054,0xab795f,0x986955,0xb67d59]
  const pit=[0x586261,0x636962,0x576261]
  box(0,.005,-1.94,9.26,.01,6.99,0x463735)
  const cw=9.26/23,cd=6.99/17
  for(let i=0;i<23;i++)for(let j=0;j<17;j++){
    const x=(i-11)*cw,z=-1.94+(j-8)*cd,palette=x>1&&z<-.1?pit:floor
    const c=palette[Math.floor(rnd()*palette.length)]
    add(paving,x,.0145,z,cw-.004,cd-.004,1,c,-PI/2,0,0,false,STONE)
    if((i===9||i===13)&&j%2===0)box(x,.015,z,.082,.001,.082,0x58423b,0,PI/4)
  }
  for(const s of [-1,1])box(s*.98,.016,-1.94,.022,.002,6.94,0xdfab71)
  // Low chestnut wainscot, pale lacquer and narrow wall bays.
  add(plaster,-4.349,1.405,-1.938,6.91,2.79,1,0xe1b884,0,PI/2,0,false,LIME)
  box(-4.335,.54,-1.94,.054,1.045,6.93,edge)
  for(let j=0;j<41;j++)box(-4.301,.54,1.421-j*.168,.025,.933,.158,wood[j%4])
  for(const y of [.09,1.01,1.105,2.64])box(-4.266,y,-1.95,.074,.058,6.89,edge)
  for(const z of [-4.9,-3.53,-.935,1.39])box(-4.276,1.41,z,.095,2.75,.115,oak)
  add(plaster,-2.04,1.411,-5.169,5.09,2.791,1,0xc89265,0,0,0,false,LIME)
  // A hand-cut river panorama under the lattice. Each ridge lives just above
  // the warm paper and behind the mortises, in the same static mesh.
  function riverScreen(z){
    const sun=z>0?.613:-.632
    cy(-4.249,2.065,z+sun,.262,.002,.262,0xff7341,0,0,PI/2,true)
    for(let layer=0;layer<3;layer++){
      const tint=new T.Color([0xe69b62,0xbe7245,0x884232][layer])
      const x=-4.247+.002*layer
      for(let i=0;i<=72;i++){
        const t=i/72,u=2.006*t-1.003,p=xyz.length/3
        const h=1.849-.157*layer+.157*sin(7*t+layer+z)+.042*sin(31*t+2*z)+.026*sin(i*1.856)
        flatVertex(x,1.246,z+u,tint)
        flatVertex(x,h,z+u,tint)
        if(i)idx.push(p-2,p-1,p,p-1,p,p+1)
      }
    }
    for(let j=0;j<4;j++){
      const u=z-sun*.855+j*.068,h=2.106-.057*j+.059*cos(j*1.3)
      for(const d of [-1,1])line(-4.24,h,u,-4.24,h+.021,u+d*.045,.008,edge)
    }
  }
  for(const z of [.35,-2.25]){
    // Paper cuts and wood lattice around an unglazed amber inset.
    box(-4.292,1.85,z,.046,1.33,2.13,edge)
    add(plaster,-4.251,1.85,z,2.01,1.23,1,0xffbf68,0,PI/2,0,false,LIME)
    riverScreen(z)
    for(let k=-5;k<=5;k++)box(-4.237,1.85,z+k*.191,.022,1.21,.023,oak)
    for(const y of [1.38,1.48,2.21,2.32])box(-4.226,y,z,.03,.028,2.01,oak)
    box(-4.203,1.85,z,.048,.557,.557,red,PI/4)
    for(const a of [-1,1]){
      box(-4.177,1.85+a*.181,z+a*.181,.006,.008,.513,brass,PI/4)
      box(-4.177,1.85+a*.181,z-a*.181,.006,.513,.008,brass,PI/4)
    }
    words('福',-4.173,1.85,z,.393,.393,'#b6251d','#ffdf87',PI/2)
    for(const s of [-1,1]){
      for(const y of [1.307,2.398])box(-4.228,y,z+s*.611,.029,.014,.706,brass)
      box(-4.217,1.85,z+s*.899,.026,.965,.015,brass)
      box(-4.204,1.843,z+s*1.019,.085,1.285,.029,edge)
    }
    box(-4.18,1.173,z,.224,.042,2.177,oak)
    box(-4.073,1.18,z,.023,.027,2.184,edge)
    bloom(-4.244,1.836,z,2.009,1.213,.49,'side')
    pendant(-3.075,2.062,z,1.07,0xb23526)
  }
  // Framed riverside print, assembled from cut-paper silhouettes: a low sun,
  // layered hills, a skiff and its wake in the strip beside the dining alcove.
  const artZ=-4.136
  box(-4.296,1.872,artZ,.074,.985,.712,edge)
  box(-4.253,1.872,artZ,.018,.939,.663,0xc6995b)
  box(-4.236,1.872,artZ,.022,.914,.635,0xeee2c5)
  add(plaster,-4.221,1.872,artZ,.559,.829,1,0xe0ceab,0,PI/2,0,false,LIME)
  cy(-4.217,2.115,artZ+.111,.152,.008,.152,0xbc4933,0,0,-PI/2)
  for(let layer=0;layer<3;layer++){
    const x=-4.207+layer*.004,tint=new T.Color([0x928d78,0x657468,0x304b45][layer])
    for(let i=0;i<=28;i++){
      const t=i/28,p=xyz.length/3
      const crest=1.953-.071*layer+.079*sin(6*t+1.3*layer)+.022*cos(21*t+layer*3)+rnd()*.015
      flatVertex(x,1.705,artZ+.277-.554*t,tint)
      flatVertex(x,crest,artZ+.277-.554*t,tint)
      if(i)idx.push(p-2,p-1,p,p-1,p,p+1)
    }
  }
  box(-4.2,1.596,artZ,.014,.228,.557,0xb8b59a)
  for(let i=0;i<19;i++)box(-4.188,1.50+.187*rnd(),artZ+.38*(rnd()-.5),.004,.005,.029+.128*rnd(),i%2?0xf1deb0:0x748076)
  box(-4.179,1.606,artZ-.026,.011,.019,.213,0x3f3b31)
  box(-4.174,1.632,artZ-.029,.009,.038,.097,0x545237)
  box(-4.175,1.659,artZ+.054,.009,.133,.007,0x504436,-.1)
  box(-4.17,1.655,artZ+.123,.009,.005,.15,0x542d21,-.52)
  box(-4.212,2.196,artZ-.211,.009,.037,.034,red)
  for(const s of [-1,1]){
    box(-4.228,1.871,artZ+s*.299,.022,.919,.029,0xebdaba)
    box(-4.228,1.871+s*.434,artZ,.022,.047,.613,0xebdaba)
  }
  // Open kitchen glazed tile, alternating tones; ink-blue border.
  box(2.50,1.404,-5.198,4.18,2.765,.042,dim)
  box(4.375,1.404,-1.956,.046,2.765,6.89,dim)
  for(let j=0;j<11;j++){
    const y=.15+j*.247
    const tint=()=>j===7?0x446a67:[0xdfdeca,0xccd5cb,0xd2d8c8,0xd9d9c7][Math.floor(rnd()*4)]
    for(let i=0;i<12;i++)add(tile,.607+i*.341,y,-5.163,.338,.244,1,tint(),0,0,0,false,GLAZE)
    for(let i=0;i<20;i++)add(tile,4.337,y,-5.164+i*.341,.338,.244,1,tint(),0,-PI/2,0,false,GLAZE)
  }
  // Rear heirloom dresser, stacks of blue rim bowls, thermos and jars.
  box(-2.388,.487,-5.095,2.462,.943,.445,edge)
  box(-2.349,.97,-5.082,2.368,.074,.51,oak)
  for(let i=1;i<4;i++){
    const x=-4.013+i*.813
    box(x,.519,-4.864,.783,.781,.036,wood[i])
    box(x,.513,-4.838,.679,.67,.023,oak)
    box(x+.27,.741,-4.803,.041,.115,.039,brass)
  }
  for(const x of [-3.468,-2.83,-2.19])box(x,1.637,-5.166,.078,1.38,.292,edge)
  for(const y of [1.387,1.815,2.263])box(-2.826,y,-5.11,1.389,.055,.34,oak)
  for(let j=0;j<2;j++)for(let i=3;i<9;i++){
    const z=-5.066+rnd()*.044,x=-3.999+i*.205
    if(i===6)continue
    bottle(x,1.415+.428*j,z,.255+.106*rnd(),[0x22463b,0x532f24,0x783227,0x344743][(i+j)%4],i%2?red:brass,i%3?0xffd490:0xebe5c4)
  }
  function stack(x,y,z,n,r=.105){
    // Only the top bowl needs an interior; the nested ones show the rim.
    const tint=x>0?0x326584:0x1e526e
    let p=x
    for(let i=0;i<n;i++){
      const dy=y+i*.029
      p=x+.003*sin(i*5.61+z)
      if(i===n-1)add(bowlShape,p,dy,z,r*2,.076,r*2,porcelain)
      else add(bowlSide,p,dy+.038,z,r*2,.076,r*2,porcelain)
      add(band,p,dy+.072,z,r*2.012,.006,r*2.012,tint)
      if(i===0)add(band,p,dy+.006,z,r*1.358,.011,r*1.358,tint)
    }
    cy(p,y+.023+(n-1)*.029,z,r*.91,.003,r*.91,0xcfbba5)
  }
  for(let i=0;i<4;i++)stack(-3.376+i*.257,1.009,-5.067,5+i%3)
  for(let i=0;i<4;i++){
    const x=-2.35+i*.306
    add(jar,x,1.013,-5.029,.223,.263,.223,[0x55251e,0x6c3627,0x3e2c27,0x633326][i],0,0,0,false,GLASS)
    cy(x,1.27,-5.029,.174,.034,.174,0x372725)
    cy(x,1.302,-5.029,.064,.05,.064,brass)
    box(x,1.157,-4.92,.10,.10,.015,red,0,0,PI/4)
    words(['酱','椒','梅','姜'][i],x,1.157,-4.909,.068,.068,'#ae3020','#ffe7a8')
    contact(x,1.009,-5.029,.351,.321,.52)
  }
  // A brass clock and a taped-to-the-wall tear-off calendar in the gap
  // between the pantry and the host's wall-mounted price board.
  const clockX=-1.777,clockY=2.274
  cy(clockX,clockY,-5.094,.531,.108,.531,iron,PI/2)
  cy(clockX,clockY,-5.036,.493,.022,.493,brass,PI/2)
  cy(clockX,clockY,-5.02,.459,.019,.459,porcelain,PI/2)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    box(clockX+.19*sin(a),clockY+.19*cos(a),-5.002,i%3?.011:.021,i%3?.033:.049,.01,edge,0,0,-a)
  }
  line(clockX,clockY,-4.992,clockX-.089,clockY-.046,-4.992,.021,iron)
  line(clockX,clockY,-4.989,clockX+.119,clockY+.108,-4.989,.01,iron)
  cy(clockX,clockY,-4.979,.03,.014,.03,red,PI/2)
  box(-1.77,1.685,-5.119,.373,.425,.032,0xf2dcac)
  box(-1.77,1.862,-5.094,.377,.079,.035,red)
  words('十二月',-1.77,1.858,-5.072,.291,.061,'#b52522','#ffefc0')
  for(let d=0;d<31;d++){
    const row=Math.floor((d+2)/7),day=(d+2)%7
    box(-1.928+day*.053,1.778-row*.057,-5.099,.024,.024,.007,day===0?red:day===6?jade:0x806345)
  }
  cy(-1.876,1.664,-5.086,.047,.008,.049,red,PI/2)
  // Narrow light channels below the old bar-back shelves, glass door tracks.
  for(const h of [1.387,1.815,2.263]){
    lamp(-2.825,h-.028,-4.994,1.308,.011,.038,0xffcd8c)
    box(-2.827,h+.016,-4.925,1.394,.031,.023,edge)
    bloom(-2.823,h-.11,-5.155,1.297,.60,.22,'front')
  }
  for(const x of [-3.2,-2.387,-1.574]){
    box(x,.157,-4.817,.692,.023,.018,edge)
    box(x,.862,-4.817,.692,.023,.018,edge)
    for(const s of [-1,1])box(x+s*.338,.51,-4.819,.019,.692,.019,edge)
    for(const h of [.276,.711])box(x-.359,h,-4.829,.032,.076,.021,brass)
    cy(x+.27,.747,-4.794,.078,.024,.078,0x69402e,PI/2)
    cy(x+.27,.747,-4.765,.041,.039,.041,brass,PI/2)
  }
  // Each bottle is lit against a warm backing, not the bright plaster wall.
  for(const h of [1.59,2.032]){
    add(plaster,-2.826,h,-5.146,1.313,.41,1,0x885034,0,0,0,false,WOOD)
    bloom(-2.826,h+.11,-5.144,1.314,.57,.31,'front')
  }
  // Rear graphic has no clickable affordance.
  box(-.315,1.382,-5.148,1.401,.807,.032,edge)
  box(-.315,1.382,-5.127,1.324,.753,.017,jade)
  words('精品黑猪肉',-.315,1.556,-5.114,1.154,.286,'#2d6760','#fff1b2')
  words('专业大厨炒',-.315,1.216,-5.114,1.154,.286,'#2d6760','#fff1b2')
  // Glazed pickling crocks, folded red covers, twine and a paper seal.
  const crock=spin([[.093,0],[.109,.022],[.139,.149],[.134,.198],[.082,.24],[.09,.259]],14)
  const cover=spin([[.115,.216],[.094,.244],[.098,.267],[.078,.281],[0,.282]],14)
  spare.push(crock,cover)
  function pickles(y,z,i){
    const x=4.214
    add(crock,x,y,z,1,1,1,i%2?0x6d3825:0x254b44,0,0,0,false,GLASS)
    add(cover,x,y,z,1,1,1,0xcf3626,0,0,0,false,HIDE)
    for(const h of [.239,.247])add(binding,x,y+h,z,.206,.6,.206,0xf9bb66)
    box(x-.139,y+.136,z,.006,.109,.109,red,PI/4)
    box(x-.143,y+.136,z,.004,.043,.043,brass,PI/4)
  }
  // Guest eye-level shelving: matte steel with porcelain and soy/vinegar bottles.
  for(const h of [1.05,1.55,2.07]){
    box(4.314,h,-.528,.435,.055,3.135,dim)
    box(4.097,h+.019,-.528,.024,.058,3.144,shine)
    box(4.092,h+.03,-.528,.024,.031,3.132,jade)
    if(h>1.1)lamp(4.141,h-.035,-.528,.042,.012,3.086,0xffdc98)
    for(const z of [-1.895,-.52,.862])line(4.507,h-.186,z,4.133,h-.031,z,.024,steel)
    for(let j=0;j<9;j++){
      const z=-1.86+j*.332
      if(h>2&&j>=2&&j<=5)pickles(h+.03,z,j)
      else if(h===1.55&&(j===1||j===2||j===7)){
        for(let i=0;i<3+j%2;i++){
          const y=h+.077+i*.093
          cy(4.217,y,z,.272,.092,.272,0xd29552,0,0,0,false,WOOD)
          for(const d of [-1,1])add(tinBand,4.217,y+d*.032,z,.276,.01,.276,0x805031)
          box(4.078,y,z,.008,.047,.023,brass)
        }
      }
      else if(h<1.5||j===6)stack(4.226,h+.03,z,3+j%4)
      else bottle(4.231,h+.03,z,.299+.06*rnd(),j%2?0x3a4d37:0x722e1d,brass,j%3?porcelain:0xbd4033,-PI/2)
    }
  }
  flush(room,'Mosaic • glazed tile • timber screens • pantry')
  // Isolate each top and cushion as a separate raycastable mesh. Geometry
  // of these meshes is centred on its own origin for the host's hover logic.
  function target(name,geo,x,y,z,w,h,d,col){
    if(idx.length)flush(room,'Furniture joinery')
    origin.set(x,y,z)
    add(geo,0,0,0,w,h,d,col,0,0,0,false,geo===topShape||geo===barShape?WOOD:HIDE)
    origin.set(0,0,0)
    const obj=flush(room,name);obj.position.set(x,y,z);return obj
  }
  for(const z of [.35,-2.25]){
    // Wide four-tops stop short of the timber wall. Twin cast iron pedestals
    // leave room for the knees of both diners on a side. A covered cable
    // channel runs from the wall power point to the foot of the shared tablet.
    const x=-3.15
    for(const stem of [x-.466,x+.466]){
      cy(stem,.046,z,.514,.057,.512,iron)
      cy(stem,.088,z,.245,.055,.24,iron)
      cy(stem,.117,z,.18,.014,.179,brass)
      cy(stem,.38,z,.106,.625,.106,iron)
      cy(stem,.637,z,.151,.035,.151,brass)
      cy(stem,.676,z,.309,.055,.307,iron)
    }
    box(x,.654,z,1.227,.054,.077,iron)
    // Bullnose beading and brass-capped laminations. Surface y = 0.770m.
    add(topShape,x,.707,z,1.965,.042,.938,edge)
    for(const s of [-1,1]){
      box(x,.727,z+s*.468,1.935,.006,.009,0xc08856)
      box(x,.754,z+s*.470,1.929,.003,.003,0xe9ba87)
      box(x+s*.98,.728,z,.008,.006,.914,0xc08856)
      box(x+s*.98,.754,z,.004,.003,.906,0xe9ba87)
      for(const a of [-1,1]){
        box(x+a*.955,.719,z+s*.468,.039,.025,.009,brass)
        box(x+a*.979,.719,z+s*.446,.007,.025,.052,brass)
        box(x+a*.954,.72,z+s*.473,.006,.006,.002,edge)
      }
      for(let j=0;j<5;j++){
        const x0=x+(rnd()-.5)*1.799
        box(x0,.715+(.5-rnd())*.012,z+s*.471,.009+.032*rnd(),.004,.003,rnd()>.42?0x9b6041:0xd09760)
      }
    }
    tables.push(target('Lacquer dining table',topShape,x,.747,z,1.96,.046,.94,0xc28455))
    add(steelShape,-4.254,.714,z,.049,.136,.108,dim)
    cy(-4.238,.72,z,.053,.042,.053,iron,0,0,PI/2)
    box(-4.13,.72,z,.184,.027,.031,iron)
    cy(-4.068,.771,z,.047,.002,.047,brass)
    cy(-4.068,.774,z,.035,.006,.035,iron)
    line(-4.068,.776,z,-4.033,.781,z,.009,iron)
    for(const s of [1,-1])for(const x of [-3.46,-2.73]){
      const zz=z+s*.72
      // Indigo cloth sits below the place settings and the interactive dishes.
      add(tile,x,.7704,z+s*.265,.526,.333,1,0x335b58,-PI/2,0,0,false,HIDE)
      for(const side of [-1,1])box(x,.77065,z+s*.265+side*.146,.52,.0003,.006,0xe4b66e)
      for(const a of [-1,1])for(const b of [-1,1])
        line(x+a*.204,.02,zz+b*.195,x+a*.182,.420,zz+b*.171,.043,edge)
      add(seatShape,x,.385,zz,.448,.064,.416,oak)
      for(const a of [-1,1]){
        line(x+a*.181,.336,zz+s*.176,x+a*.188,.843,zz+s*.233,.041,oak)
        line(x+a*.184,.217,zz-.173,x+a*.184,.217,zz+.173,.021,edge)
        box(x+a*.212,.443,zz,.008,.006,.379,0x75221e)
        box(x,.443,zz+a*.204,.382,.006,.008,0x75221e)
        for(const b of [-1,1]){
          cy(x+a*.204,.045,zz+b*.195,.045,.053,.045,0x38272a)
          cy(x+a*.202,.078,zz+b*.192,.044,.012,.044,brass)
        }
      }
      add(backShape,x,.776,zz+s*.218,.413,.153,.047,oak,s*.115)
      for(const b of [-1,1]){
        add(backShape,x,.777,zz+s*.217+b*.023,.365,.108,.021,0xa63025,s*.115,0,0,false,HIDE)
        for(const a of [-1,1])cy(x+a*.146,.777,zz+s*.217+b*.035,.018,.007,.018,brass,PI/2)
      }
      add(backShape,x,.851,zz+s*.23,.437,.032,.062,edge)
      box(x,.546,zz+s*.192,.351,.024,.025,edge)
      for(let j=-3;j<=3;j++){
        const u=x+j*.042
        box(u,.628,zz+s*.201,.014,.158,.022,j%2?oak:edge,s*.115)
        box(u,.588,zz+s*.197,.017,.012,.027,brass)
      }
    }
    flush(room,'Twin pedestal • chairs • tablet power feed')
    for(const s of [1,-1])for(const x of [-3.46,-2.73])
      seatTargets.push(target('Dining cushion',seatShape,x,.445,z+s*.72,.456,.074,.423,0xb63427))
  }
  box(2.629,.431,-.571,.509,.829,2.733,edge)
  for(let j=0;j<29;j++)box(2.36,.454,-1.893+j*.094,.031,.653,.084,wood[j%4])
  box(2.355,.768,-.571,.038,.032,2.733,brass)
  add(barShape,2.564,.87,-.572,.684,.055,2.85,edge)
  for(const z of [-1.68,-.56,.54])line(2.363,.218,z,2.233,.218,z,.029,brass)
  line(2.233,.218,-1.921,2.233,.218,.786,.037,brass)
  // Seasoning sets on a separate narrow raised back riser, not in the food footprint.
  box(2.942,.963,-.579,.189,.201,2.824,oak)
  for(const z of [.35,-.55,-1.45]){
    add(tile,2.48,.9504,z,.413,.572,1,0x335b58,-PI/2,0,0,false,HIDE)
    for(const d of [-1,1])box(2.48,.95065,z+d*.258,.408,.0003,.006,0xe4b66e)
    cy(2,.05,z,.44,.064,.44,iron)
    cy(2,.309,z,.082,.53,.082,dim)
    cy(2,.554,z,.228,.086,.228,iron)
    cy(2,.592,z,.437,.039,.437,brass)
    add(rim,2,.24,z,.358,.998,.358,steel)
    line(1.828,.24,z,2.172,.24,z,.024,steel)
  }
  box(2.228,.887,-.572,.012,.007,2.799,brass)
  box(2.228,.937,-.572,.004,.003,2.793,0xe5b987)
  for(const z of [-1.92,-1.005,-.108,.775]){
    box(2.335,.418,z,.067,.649,.054,edge)
    cy(2.298,.72,z,.024,.015,.024,brass,0,0,PI/2)
  }
  for(const z of [.35,-.55,-1.45]){
    cy(2,.083,z,.322,.027,.322,dim)
    cy(2,.105,z,.159,.057,.159,steel)
    cy(2,.467,z,.102,.164,.102,steel)
    cy(2,.544,z,.114,.024,.114,brass)
    cy(2,.594,z,.443,.011,.443,0x633623)
    add(seatBand,2,.651,z,.441,.006,.441,0x6e201b)
  }
  flush(room,'Counter • foot rail • spun steel stools')
  tables.push(target('Counter slab',barShape,2.57,.919,-.575,.685,.062,2.85,0xc98550))
  for(const z of [.35,-.55,-1.45])seatTargets.push(target('Counter stool',seatDisc,2,.642,z,.439,.091,.439,0xbd3729))
  // Subdivided work line: a deep wash basin with a goose-neck, a cool worktop,
  // and a wok island. All openings are modelled, not drawn on the counter.
  function workbench(x,z,w,d,h) {
    const count=Math.max(1,Math.round(w/.59)),dw=(w-.07)/count
    box(x,h/2,z,w-.034,h-.186,d-.063,dim)
    for(const side of [-1,1]){
      for(const a of [-1,1])cy(x+side*(w/2-.086),.093,z+a*(d/2-.086),.067,.149,.067,iron)
      box(x+side*(w/2-.018),h/2,z,.036,h-.166,d,steel)
    }
    for(let i=0;i<count;i++){
      const p=x+(i-(count-1)/2)*dw
      add(steelShape,p,h*.515,z+d/2-.014,dw-.014,h-.215,.043,steel)
      box(p,h-.221,z+d/2+.009,dw*.522,.035,.012,dim)
      box(p,h-.202,z+d/2+.024,dw*.526,.023,.033,shine)
    }
  }
  workbench(1.612,-4.93,1.076,.742,.876)
  box(1.613,.802,-4.93,1.009,.029,.695,dim)
  cy(1.635,.821,-4.897,.088,.008,.088,iron)
  for(const s of [-1,1]){
    box(1.613,.877,-4.93+s*.335,1.071,.093,.08,shine)
    box(1.613+s*.489,.877,-4.93,.098,.093,.62,steel)
    cy(1.616+s*.135,.951,-5.099,.048,.072,.048,steel)
  }
  for(let i=0;i<7;i++){
    const arc=j=>[1.616,1.104+.102*sin(j*PI/7),-4.993-.11*cos(j*PI/7)]
    line(...arc(i),...arc(i+1),.028,shine)
  }
  cy(1.616,1.013,-5.102,.032,.191,.032,steel)
  cy(1.616,1.078,-4.884,.029,.078,.029,steel)
  bottle(1.118,.925,-5.07,.251,0x3a9689,porcelain)
  box(1.613,1.17,-5.132,1.072,.55,.05,steel)
  workbench(3.379,-4.981,2.259,.663,.91)
  box(3.379,.907,-4.981,2.301,.061,.694,shine)
  box(3.39,1.078,-5.151,2.291,.282,.044,steel)
  box(3.25,.956,-4.96,.752,.039,.423,0xe9c885)
  box(3.244,.994,-4.927,.204,.036,.088,shine,0,.17)
  box(3.422,.993,-4.954,.168,.041,.039,iron,0,.17)
  for(let i=0;i<4;i++)bottle(2.345+i*.116,.938,-5.115,.304+rnd()*.057,[jade,0x502d1c,0x574121,red][i],red)
  // Shallow gastronorm pans with identifiable green onions and red chillies.
  function tray(x,y,z,w,d,food){
    add(steelShape,x,y+.041,z,w,.081,d,steel)
    add(topShape,x,y+.08,z,w+.012,.023,d+.012,shine)
    box(x,y+.091,z,w-.043,.011,d-.039,dim)
    for(let i=0;i<15;i++){
      const px=x+(rnd()-.5)*(w-.12),pz=z+(rnd()-.5)*(d-.12),h=y+.098+rnd()*.013,a=rnd()*2.7
      add(bean,px,h,pz,.097,.039,.027,food[i%food.length],.14,a,.06)
      if(i%3===1)line(px,h,pz,px+.072*cos(a),h+.016,pz-.072*sin(a),.011,0x538549)
    }
  }
  for(const y of [1.412,1.855]){
    box(3.381,y,-5.095,2.283,.037,.407,steel)
    box(3.381,y-.024,-4.901,2.283,.057,.023,dim)
    for(const x of [2.385,4.36])line(x,y-.227,-5.295,x,y-.02,-4.938,.041,steel)
    for(let i=0;i<5;i++){
      const x=2.48+i*.445
      if(y>1.8)stack(x,y+.02,-5.032,3+i%3,.131)
      else tray(x,y+.022,-5.032,.381,.29,[[0x599440,0x80b440],[0xd8321d,0xf45b28],[0xf3d37d,0xffefcf],[0xd4875a,0xc47248],[0x3d9050,0x62ad61]][i])
    }
  }
  for(let i=0;i<3;i++){
    box(4.08,.955+i*.046,-4.922,.614,.053,.352,dim)
    box(4.08,.985+i*.046,-4.922,.623,.014,.366,shine)
  }
  stack(4.089,1.096,-4.92,4,.144)
  // Extraction hood: folded sheet skirt, parallel grease filters, duct run.
  box(3.227,2.731,-3.517,.664,.741,.521,dim)
  for(let j=0;j<5;j++)box(3.227,2.454+j*.088,-3.517,.691,.018,.541,steel)
  box(3.238,2.416,-3.524,1.806,.182,.878,steel)
  box(3.238,2.287,-3.524,2.074,.169,1.112,dim)
  box(3.238,2.267,-3.524,2.099,.105,1.13,steel)
  box(3.238,2.207,-3.524,2.124,.03,1.152,shine)
  box(3.238,2.176,-3.524,1.841,.041,.902,0x233136)
  for(let i=0;i<26;i++){
    const x=2.402+i*.066
    box(x,2.146,-3.496,.036,.066,.677,i%2?steel:dim,0,0,-.328)
  }
  lamp(3.242,2.139,-3.059,1.66,.028,.051,0xe0fffe)
  lamp(3.242,2.139,-3.965,1.66,.028,.051,0xe0fffe)
  for(const x of [1.564,2.159])cy(x,2.86,-4.792,.015,.46,.015,dim)
  box(1.861,2.595,-4.792,.851,.091,.227,dim)
  lamp(1.861,2.544,-4.792,.799,.042,.182,0xe6fff6)
  // Riveted seams, heat discolouration and the enamel control strip.
  box(3.223,2.268,-2.953,2.031,.084,.014,0x758587,0,0,0,false,STEEL)
  box(3.223,2.214,-2.941,2.078,.007,.005,shine)
  box(3.969,2.268,-2.939,.332,.06,.016,iron)
  for(let i=0;i<4;i++){
    const x=3.872+i*.057
    lamp(x,2.266,-2.925,.031,.027,.012,[0xe76329,0xdbb584,0x799c8c,0xb7cfc0][i])
  }
  for(let i=0;i<9;i++)cy(2.291+i*.237,2.292,-2.944,.014,.012,.014,shine,PI/2)
  for(const x of [2.268,2.738,3.207,3.676,4.14])box(x,2.129,-3.5,.013,.018,.704,shine)
  for(const z of [-3.059,-3.965])bloom(3.242,2.115,z,1.96,.563,.21,'front',0xc2ffff)
  // Tied cayenne bunch by the pass. A second hook carries the ladle and strainer.
  box(4.269,2.071,-2.457,.159,.075,.638,edge)
  for(const z of [-2.221,-2.422,-2.684]){
    cy(4.201,2.055,z,.021,.136,.021,brass)
    line(4.206,1.986,z,4.16,1.986,z,.013,brass)
  }
  const driedPepper=spin([[.001,0],[.011,.12],[.022,.54],[.021,.77],[.016,.93],[.006,1]],7)
  spare.push(driedPepper)
  for(let i=0;i<19;i++){
    const a=i*2.398,y=1.929-.014*i,z=-2.22+.036*sin(a)
    const x=4.163+.036*cos(a),d=.106+rnd()*.051
    add(driedPepper,x,y-d,z,1,d,1,[0xc42e1b,0xe34d1f,0x9d2a18][i%3],-.43*sin(a),0,.43*cos(a))
    line(x,y-.016,z,4.169,y+.041,-2.22,.006,0x635728)
  }
  line(4.169,1.677,-2.22,4.169,2.017,-2.22,.01,brass)
  for(const z of [-2.422,-2.684]){
    line(4.176,1.981,z,4.101,1.616,z,.017,steel)
    line(4.176,1.969,z,4.14,1.817,z,.029,oak)
  }
  add(bean,4.093,1.594,-2.422,.075,.135,.121,shine,.06)
  add(rim,4.098,1.58,-2.684,.193,.613,.193,steel,0,0,PI/2)
  for(let k=-3;k<=3;k++){
    const u=k*.023,v=.094*Math.sqrt(1-(u/.094)**2)
    line(4.098,1.58+u,-2.684-v,4.098,1.58+u,-2.684+v,.005,steel)
    line(4.098,1.58-v,-2.684+u,4.098,1.58+v,-2.684+u,.004,steel)
  }
  // Handful of clipped carbon-copy order slips; narrow enough to keep
  // the eye line to the chef clear from the bar's three seats.
  for(const x of [1.75,2.56])cy(x,2.704,-2.728,.017,.791,.017,dim)
  box(2.155,2.317,-2.728,.838,.065,.032,steel)
  box(2.155,2.307,-2.702,.824,.025,.023,iron)
  const inks=[0xb95637,0x254658,0x37453d]
  for(let i=0;i<4;i++){
    const x=1.919+i*.157,h=.171+rnd()*.06
    const tilt=rnd()*.087-.042,c=[0xefd5a3,0xffeedc,0xfcddb9,0xd9e4d1][i]
    box(x,2.303-h/2,-2.681,.115,h,.005,c,0,0,tilt)
    box(x,2.31,-2.672,.044,.049,.019,dim)
    cy(x,2.314,-2.661,.016,.013,.016,shine,PI/2)
    box(x,2.302-h,-2.673,.115,.016,.004,c,-.63,0,tilt)
    for(let j=0;j<5;j++){
      const y=2.255-.02*j
      box(x-.011,y,-2.675,.075-rnd()*.023,.004,.003,j?inks[1]:inks[0],0,0,tilt)
      box(x+.037,y,-2.675,.012,.007,.003,j?inks[2]:inks[0],0,0,tilt)
    }
    box(x,2.15,-2.675,.092,.002,.002,0xa68366)
    cy(x+.026,2.128,-2.672,.02,.004,.02,red,PI/2)
  }
  workbench(3.207,-3.364,2.282,.929,.836)
  box(3.207,.845,-3.364,2.318,.072,.952,steel)
  // Thermostats and folded splash lip are independent of the doors below.
  box(3.207,.803,-2.879,2.295,.101,.038,dim)
  box(3.207,.819,-2.852,2.306,.111,.022,0x6e7978,0,0,0,false,STEEL)
  box(3.207,.876,-2.878,2.297,.014,.043,shine)
  box(3.207,.755,-2.868,2.299,.012,.032,iron)
  for(const x of [2.53,3.21,3.89]){
    cy(x,.814,-2.837,.097,.019,.097,shine,PI/2)
    cy(x,.814,-2.811,.078,.057,.078,iron,PI/2)
    box(x,.828,-2.777,.012,.029,.009,0xf5c78b,0,0,-.064)
    for(let i=-2;i<3;i++){
      const a=i*.553
      box(x+.063*sin(a),.814+.044*cos(a),-2.838,.006,.008,.008,porcelain,0,0,-a)
    }
    box(x-.117,.815,-2.84,.052,.038,.018,iron)
    lamp(x-.117,.817,-2.827,.036,.018,.008,x===3.21?0xff8534:0xcaa77b)
  }
  for(const x of [2.164,2.816,3.568,4.252]){
    for(const h of [.265,.643])cy(x,h,-2.888,.015,.018,.015,dim,PI/2)
  }
  for(let i=0;i<9;i++){
    box(2.059,.444+i*.03,-3.379,.011,.011,.434,0x344046)
    box(2.057,.45+i*.03,-3.379,.014,.005,.433,shine)
  }
  // A washed herringbone tea towel folded over the cabinet handle.
  add(steelShape,2.939,.455,-2.847,.178,.379,.041,0xd4cdc0,-.064,0,.03,false,LIME)
  for(const y of [.296,.314])box(2.94,y,-2.809,.176,.008,.004,0x275660,0,0,.03)
  for(let i=0;i<41;i++){
    const a=tau*rnd(),r=.36+.075*rnd()
    const x=3.192+r*cos(a),z=-3.387+r*sin(a)
    if(z<-3.813)continue
    add(rod,x,.8819,z,.005+rnd()*.012,.001,.006+rnd()*.015,i%4?0x926446:0xb8924f)
  }
  // Nested burner, blackened cast ring, individual gas ports and trivet.
  const X=3.192, Z=-3.387
  cy(X,.913,Z,.684,.084,.684,iron)
  cy(X,.966,Z,.56,.043,.56,dim)
  cy(X,.989,Z,.455,.012,.455,0x251f27)
  for(let j=0;j<8;j++){
    const a=j*PI/4
    box(X+.267*sin(a),.998,Z+.267*cos(a),.042,.077,.117,iron,0,a)
  }
  tray(2.365,.885,-3.281,.393,.31,[0xd92513,0x68a33d,0xf4df8c])
  stack(2.324,.885,-3.646,3,.114)
  // Hollow rice cooker. A low ceramic liner leaves the mound and the
  // individual grains visible when the chef lifts the lid.
  const riceX=3.927,riceZ=-3.582
  add(tinBand,riceX,1.057,riceZ,.438,.348,.438,steel)
  add(tinBand,riceX,1.153,riceZ,.397,.155,.397,0x45474a)
  add(tinBand,riceX,.906,riceZ,.446,.029,.446,dim)
  add(tinBand,riceX,1.187,riceZ,.441,.013,.441,shine)
  add(rim,riceX,1.229,riceZ,.426,1.09,.426,dim)
  for(const s of [-1,1])box(riceX+s*.25,1.186,riceZ,.106,.045,.095,iron)
  cy(riceX,1.166,riceZ,.402,.049,.402,0xe3dbbc)
  oval(riceX,1.193,riceZ,.383,.052,.383,0xfff4dd)
  for(let j=0;j<201;j++){
    const a=2.4*j,t=Math.sqrt(j/201),r=.186*t
    add(bean,riceX+cos(a)*r,1.198+.022*Math.sqrt(1-t*t),riceZ+sin(a)*r,.022,.009,.011,
      j%3?0xfff4de:0xe9dda9,.05*sin(a),a*3,.15*cos(a))
  }
  box(riceX,1.063,riceZ+.212,.192,.084,.024,dim)
  box(riceX,1.069,riceZ+.226,.168,.055,.007,0x192b2d)
  words('保 温',riceX+.021,1.069,riceZ+.232,.117,.047,'#192b2d','#ffdea3')
  lamp(riceX-.058,1.069,riceZ+.232,.017,.009,.004,0xffbb43)
  for(const z of [.35,-2.25]){
    contact(-3.15,.0168,z,2.422,1.662,.62)
    contact(-4.015,.771,z,.213,.343,.48)
    for(const stem of [-3.616,-2.684])contact(stem,.0169,z,.78,.782,.87)
    for(const x of [-3.46,-2.73])for(const s of [-1,1]){
      const p=z+s*.72
      contact(x,.0165,p,.799,.797,.55)
      for(const a of [-1,1])for(const b of [-1,1])
        contact(x+a*.204,.0167,p+b*.195,.177,.154,.71)
    }
    bloom(-3.075,.771,z,1.66,.88,.093)
  }
  for(const z of [.35,-.55,-1.45]){
    contact(2,.0164,z,.826,.826,.76)
    bloom(2.563,.951,z,.651,.89,.074)
  }
  contact(2.626,.0165,-.568,1.18,3.957,.83)
  contact(3.2,.0166,-3.34,3.81,2.002,.86)
  contact(2.878,.0164,-4.889,4.819,1.812,.76)
  contact(-2.786,.0165,-5.04,4.84,1.075,.8)
  contact(.86,.0165,-4.075,1.24,1.019,.79)
  contact(3.198,.882,-3.39,1.04,.912,.85)
  contact(riceX,.883,riceZ,.743,.741,.77)
  contact(2.361,.882,-3.286,.577,.491,.62)
  contact(2.323,.882,-3.637,.412,.399,.61)
  flush(room,'Deep wash • mise en place • hood • wok burner')
  const props=buildRoomProps(ctx,room,{group,box,cy,add,line,flush,lamp,contact,bloom,steelShape,topShape,bean,words})
  commitHaze(shadeBatch,'Footprints • countertop occlusion',T.NormalBlending)
  commitHaze(glowBatch,'Diffuser bloom • reflected warmth',T.AdditiveBlending)
  bakeLights=false
  // Animated family cook. Body, limbs, pan and tools each transform locally;
  // hand positions are solved from the same pivot as the pan.
  // The cook is built in the shop's cel-shaded style. Continuous profiles
  // define the jaw, skull, cloth folds and cuffs; the glasses, rolled collar,
  // apron ties and dish towel remain individual pieces in a single skin batch.
  const cook=group(room,'Chef',X,0,-4.186), shirt=0xffefdc,skin=0xefaf7d,apron=0x253844
  cook.userData.moving=true
  const hair=0x302329, rose=0xbf654c, piping=0x48606a
  function profile(points,s=16){
    const mesh=spin(points,s)
    spare.push(mesh);return mesh
  }
  const shoes=[]
  for(const s of [-1,1]){
    cy(s*.106,.411,0,.177,.727,.167,apron)
    oval(s*.106,.078,.041,.198,.125,.292,iron)
    add(bean,s*.11,.121,-.015,.151,.109,.204,iron)
    shoes.push(flush(cook,'Cotton trousers'))
  }
  const lid=group(room,'Rice cooker • domed lid',riceX,1.236,riceZ)
  lid.userData.moving=true
  cy(0,.003,0,.46,.025,.46,dim)
  cy(0,-.011,0,.406,.008,.406,shine)
  add(dish,0,.036,0,.451,.049,.451,shine,PI)
  add(rim,0,.016,0,.451,.38,.451,shine)
  cy(0,.073,0,.091,.046,.091,iron)
  cy(0,.078,0,.096,.012,.096,dim)
  cy(-.107,.063,0,.032,.034,.032,dim)
  cy(-.107,.084,0,.036,.015,.036,red)
  flush(lid,'Steel lid • thumb rest • red steam valve')
  const torso=group(cook,'Jacket and cap',0,.718,0)
  const jacket=profile([[.01,.23],[.207,.22],[.222,.265],[.213,.454],[.24,.574],[.252,.666],[.206,.731],[.128,.775],[.078,.78],[.01,.776]],20)
  const apronSkirt=profile([[.205,.015],[.232,.019],[.235,.053],[.218,.26],[.223,.301],[.226,.342],[.214,.39]],18)
  add(jacket,0,0,0,1,1,.706,shirt,0,0,0,false,LIME)
  add(apronSkirt,0,0,0,1,1,.784,apron,0,0,0,false,HIDE)
  add(band,0,.396,0,.448,.048,.353,0x162c32)
  add(band,0,.391,0,.45,.007,.356,piping)
  add(steelShape,0,.512,.162,.286,.311,.033,apron,.064,0,0,false,LIME)
  box(.013,.445,.185,.182,.096,.009,0x2c434e,.062)
  box(.013,.487,.193,.181,.009,.004,piping)
  for(const s of [-1,1]){
    line(s*.119,.656,.175,s*.101,.724,.148,.027,apron)
    line(s*.101,.724,.148,s*.073,.776,.078,.027,apron)
    line(s*.132,.663,.158,s*.132,.395,.161,.006,piping)
    cy(s*.117,.646,.191,.019,.013,.019,brass,PI/2)
    for(let j=0;j<3;j++)add(bean,s*.159,.604-j*.078,.117,.019,.019,.019,0xa28a79)
  }
  // A folded gingham towel tucked into the cook's apron.
  add(steelShape,-.128,.32,.192,.094,.224,.027,0xf2e3ce,.077,-.33,-.12,false,LIME)
  for(const y of [.251,.238])box(-.125,y,.217,.086,.006,.005,red,.05,-.32,-.12)
  add(bean,.108,.536,.181,.048,.024,.008,red,0,0,.398)
  line(.114,.543,.184,.126,.553,.184,.005,0x527444)
  cy(0,.77,.017,.152,.16,.139,skin)
  add(band,0,.771,.018,.203,.058,.179,0xede3ce)
  add(band,0,.795,.018,.204,.008,.182,red)
  for(const s of [-1,1])line(s*.09,.756,.076,0,.682,.185,.015,red)
  add(bean,0,.692,.184,.044,.03,.018,0x813331)
  // Profile is intentionally fuller around the cheeks and narrower at the
  // chin. A separate head pivot keeps the cook's gaze on the moving pan.
  flush(torso,'Double-breasted jacket • selvedge apron')
  const head=group(torso,'Cook • turning head',0,.804,.031)
  const face=profile([[.013,.002],[.064,.013],[.097,.037],[.121,.073],[.137,.109],[.143,.142],[.147,.198],[.141,.246],[.125,.281],[.098,.312],[.004,.337]],24)
  const crown=profile([[.132,.217],[.151,.239],[.146,.281],[.141,.308],[.125,.328],[.097,.346],[.052,.354],[.008,.358]],20)
  const wire=new T.TorusGeometry(.044,.0035,5,20);spare.push(wire)
  add(face,0,0,.019,1,1,.963,skin)
  oval(0,.19,-.032,.302,.262,.269,hair)
  // Folded white tenugui with a double navy selvedge and tied tails.
  add(crown,0,.006,-.002,1.048,1,1.059,shirt,0,0,0,false,LIME)
  cy(0,.236,.002,.318,.061,.329,shirt,-.105)
  add(tinBand,0,.218,.002,.322,.009,.333,apron,-.105)
  add(tinBand,0,.232,.002,.322,.004,.333,apron,-.105)
  add(bean,-.019,.27,-.158,.076,.064,.061,shirt)
  add(bean,-.05,.226,-.181,.042,.139,.052,shirt,.341,-.13,-.621)
  add(bean,.007,.208,-.176,.037,.147,.052,shirt,.14,.14,.32)
  for(const s of [-1,1]){
    oval(.14*s,.134,-.001,.039,.072,.045,skin)
    add(bean,.144*s,.135,.018,.019,.049,.012,rose)
    add(bean,.132*s,.182,.041,.031,.096,.072,hair,-.16)
    add(bean,.133*s,.144,.049,.016,.071,.035,0x675557)
    add(bean,.094*s,.11,.12,.043,.019,.013,0xe6976e,.36,.61*s)
    add(bean,.057*s,.188,.146,.065,.014,.011,hair,.05,.334*s,-s*.097)
    add(wire,.057*s,.151,.158,1,.89,1,0x473b32,0,s*.165)
    line(.098*s,.155,.151,.145*s,.154,.028,.006,0x463b36)
    line(.043*s,.181,.162,.063*s,.181,.159,.0028,0xf5e7d0)
    // Short moustache and two corners of a restrained smile.
    add(bean,.022*s,.082,.137,.055,.018,.017,0x4e3530,.18,s*.18,-s*.215)
    line(0,.059,.127,.027*s,.065,.126,.005,0x773936)
  }
  line(-.015,.151,.162,.015,.151,.162,.006,0x564430)
  add(bean,0,.123,.16,.033,.051,.028,0xe79d70)
  add(bean,0,.112,.17,.044,.03,.031,0xdb8e62)
  add(bean,0,.115,.185,.015,.006,.003,0xf4c59f)
  flush(head,'Cook • tied cloth, wire spectacles and moustache')
  const eyes=group(head,'Gaze',0,.146,.151)
  for(const s of [-1,1]){
    add(bean,.055*s,.002,-.003,.034,.015,.009,0xffe3bc,0,.36*s)
    add(bean,.053*s,0,.001,.016,.019,.008,hair,0,.31*s)
    add(bean,.05*s,.004,.005,.005,.005,.003,porcelain)
    line(s*.039,.007,.006,s*.071,.009,-.004,.005,hair)
  }
  flush(eyes,'Eyes')
  const pan=group(room,'Tossing wok',X,1,Z)
  pan.userData.moving=true
  const bowl=new T.LatheGeometry([[.0001,0],[.107,.009],[.184,.034],[.252,.079],[.297,.139],[.314,.179],[.314,.189],[.299,.189],[.285,.151],[.238,.091],[.181,.054],[.102,.022],[.0001,.014]].map(([x,y])=>new T.Vector2(x,y)),28)
  add(bowl,0,0,0,1,1,1,0x403944,0,0,0,false,STEEL)
  add(rim,0,.188,0,.63,.676,.63,steel)
  line(-.244,.165,-.184,-.379,.205,-.26,.057,iron)
  line(-.364,.201,-.249,-.390,.21,-.268,.068,steel)
  line(-.371,.204,-.253,-.596,.265,-.404,.067,0x975034)
  line(.28,.16,.088,.36,.197,.104,.033,iron)
  line(.36,.197,.104,.37,.197,.016,.034,iron)
  line(.37,.197,.016,.296,.161,.007,.033,iron)
  flush(pan,'Seasoned steel wok and wood grip')
  const effects=group(room,'Wok heat, ingredients and steam',X,1,Z)
  effects.userData.moving=true
  const food=group(pan,'Hunan peppers in the pan')
  // A thin swirl of hot oil under irregular pork slices, diagonal chilli
  // sections and garlic. All visible ingredients move in the wok's frame.
  cy(0,.038,0,.262,.009,.262,0x7e3316)
  const slice=new T.SphereGeometry(.5,9,5)
  const sp=slice.attributes.position
  for(let i=0;i<sp.count;i++){
    const x=sp.getX(i),y=sp.getY(i),z=sp.getZ(i)
    sp.setXYZ(i,x,y+.31*sin(8*x+z)+.57*x*x,z*(.83+.25*sin(9*x))+.29*sin(5*x+.5))
  }
  slice.computeVertexNormals();spare.push(slice)
  const chilli=new T.TorusGeometry(.359,.121,4,10)
  spare.push(chilli)
  for(let j=0;j<55;j++){
    const a=j*2.4,r=.181*Math.sqrt(rnd()),x=r*cos(a),z=r*sin(a)
    const y=.069+rnd()*.051+.041*(1-r/.181),d=.09+.038*rnd()
    const pale=[0xda7d36,0xce6028,0xf1a453,0xea7736]
    const green=[0x559327,0x86ac29,0x83bd27,0x538027]
    const c=j%3===0?pale[j%4]:j%3===1?green[j%4]:[0xdd2910,0xf44c1a,0xf9d890,0xbd2913][j%4]
    add(slice,x,y,z,d,.021+rnd()*.014,.041+rnd()*.019,c,.7*sin(a),a,.42*cos(a))
    if(j%3===0)add(slice,x,y+.009,z,d*.85,.01,.018,0xf5af66,.7*sin(a),a,.43*cos(a))
    if(j%3===1)add(bean,x,y+.013,z,.038,.005,.008,0xc6dd60,-.41,a,.27)
  }
  for(let j=0;j<14;j++){
    const t=j*2.4,r=.057+.103*rnd()
    add(chilli,r*cos(t),.141+rnd()*.018,r*sin(t),.043,.029,.07,j%2?0xe13212:0x92bc32,1.5+.52*cos(t),t,0)
    add(bean,r*cos(t)+.012,.148,r*sin(t),.014,.005,.007,0xffde93,.12,t,.12)
  }
  flush(food,'Wok • garlic, chilli rings and glazed pork')
  const toss=[]
  for(let i=0;i<4;i++){
    for(let j=0;j<3;j++){
      const c=[0xe3350f,0x9dc923,0xea7b2f,0x579f20][(i+j)%4]
      add(slice,.049*(j-1),.014*j,.043*cos(j*4),.091,.018,.033,c,.22*j,i*.8,.121)
      add(slice,.049*(j-1),.007+.014*j,.043*cos(j*4),.072,.007,.012,j%2?0xffbb5c:0xffdc8e,.22*j,i*.8,.121)
    }
    add(chilli,.077,.018,.011,.043,.031,.058,i%2?0xfa3914:0x80b829,1.23,.3,.2)
    toss.push(flush(effects,'Tumbling pepper and pork'))
  }
  // Each gas jet curls out around the profile of the pan, rather than through
  // it. The narrow tips and cool blue bases follow the same flicker transform.
  for(let i=0;i<31;i++){
    const a=i*tau/31,h=.105+.070*rnd()
    const shape=[[.222,-.021,.011,0x4157ff],[.238,.011,.024,0x58a8ff],
      [.265,.042,.021,0xffbd57],[.313,h*.51,.018,0xff8a22],
      [.355,h*.76,.013,0xff6217],[.356,h,.0008,0xffb533]]
    const start=xyz.length/3
    for(let j=0;j<shape.length;j++){
      const [r,y,w,c]=shape[j]
      white.set(c)
      for(let k=0;k<5;k++){
        const b=k*tau/5,v=r+w*cos(b),u=w*sin(b)+.008*sin(i+j)
        flatVertex(v*cos(a)-u*sin(a),y,v*sin(a)+u*cos(a),white,f?.bulb)
        if(j){
          const m=start+j*5+k,n=start+j*5+(k+1)%5
          idx.push(m-5,m,n,m-5,n-5,n)
        }
      }
    }
  }
  const fire=flush(effects,'Blue gas jets • licking flames')
  const spoon=group(room,'Long-handled wok spatula')
  spoon.userData.moving=true
  cy(0,.52,0,.019,.907,.019,steel)
  cy(0,.887,0,.037,.33,.037,oak)
  oval(0,.06,0,.104,.19,.03,shine)
  flush(spoon,'Wok spatula')
  const sleeve=profile([[.002,-.17],[.052,-.091],[.083,.074],[.087,.31],[.076,.549],[.084,.622],[.075,.68],[.085,.76],[.081,.81],[.082,.929],[.059,.973],[.023,.98]],12)
  const forearm=profile([[.007,-.15],[.043,-.068],[.057,.169],[.053,.463],[.036,.829],[.037,.989],[.017,1.019]],12)
  const arms=[]
  for(const s of [-1,1]){
    const upper=group(room,'Rolled sleeve')
    upper.userData.moving=true
    add(sleeve,0,0,0,1,1,.961,shirt,0,0,0,false,LIME)
    add(band,0,.84,0,.17,.061,.162,0xdfd1c2)
    add(band,0,.89,0,.169,.051,.163,shirt)
    add(band,0,.932,0,.167,.032,.163,red)
    flush(upper,'Cuffed cotton sleeve')
    const lower=group(room,'Forearm')
    lower.userData.moving=true
    add(forearm,0,0,0,1,1,.981,skin)
    flush(lower,'Tapered forearm')
    const palm=group(room,'Grip')
    palm.userData.moving=true
    if(s<0){
      // Left grip follows the wood handle in the pan's frame.
      add(bean,0,.013,-.013,.109,.083,.095,skin,.22)
      for(let j=0;j<4;j++){
        const px=(j-1.5)*.022
        add(bean,px,.004,.026,.025,.076,.038,skin,.31,0,-.158)
        add(bean,px,-.021,.019,.024,.037,.034,0xe3a172)
      }
      add(bean,.024,.039,.002,.073,.034,.049,skin,.07,-.48)
    }else{
      add(bean,.008,.001,-.01,.097,.102,.073,skin)
      for(let j=0;j<4;j++){
        const py=(1.5-j)*.021
        add(bean,.004,py,.022,.079,.026,.031,skin,.11,.21)
        add(bean,-.026,py,.005,.031,.024,.044,0xe3a172,-.11,-.19)
      }
      add(bean,.027,.021,.023,.035,.078,.037,skin,.13,.097,-.574)
    }
    flush(palm,'Fingers and thumb')
    arms.push({upper,lower,palm,s,shoulder:new T.Vector3(),elbow:new T.Vector3()})
  }
  // Reuse a single translucent radial profile; no per-frame allocation or effects when idle.
  const steam=[]
  const haze=new T.RingGeometry(0,1,12,4)
  const hpos=haze.attributes.position,rgba=[]
  for(let i=0;i<hpos.count;i++){
    const a=1-Math.hypot(hpos.getX(i),hpos.getY(i))
    rgba.push(1,.961,.9,.36*a*a)
  }
  haze.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  const hazeMat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false})
  hazeMat.forceSinglePass=true
  for(let i=0;i<7;i++){
    const puff=new T.Mesh(haze,hazeMat)
    puff.rotation.y=-.63+.35*sin(i)
    effects.add(puff);steam.push(puff)
  }
  const riceSteam=group(room,'Fresh rice steam',riceX,1.21,riceZ)
  riceSteam.userData.moving=true
  for(let i=0;i<5;i++){
    const puff=new T.Mesh(haze,hazeMat)
    puff.rotation.y=-.43+.35*sin(i)
    riceSteam.add(puff)
  }
  for(const geo of [...spare,cube,disk,rod,ball,rim,dish,bean,bowl])geo.dispose()
  const leftHand=new T.Vector3(),rightHand=new T.Vector3(),tip=new T.Vector3(),axis=new T.Vector3()
  const connect=(mesh,from,to)=>{
    axis.subVectors(to,from)
    mesh.position.copy(from)
    mesh.scale.y=axis.length()
    mesh.quaternion.setFromUnitVectors(up,axis.normalize())
  }
  const lrest=new T.Vector3(),rrest=new T.Vector3(),restElbow=new T.Vector3(),parked=new T.Vector3()
  const lidGrip=new T.Quaternion()
  let cookingMix=0
  function update(frame,cooking){
    if(frame.dt!==undefined)props.update(frame)
    const active=!!cooking,t=frame.time||0,dt=frame.dt??1
    // A brief lead-in lets the cook set the lid down before taking the wok.
    // With no orders, glances follow the pass, the cooker and the prep shelf,
    // never the player's position or the movement of their camera.
    cookingMix=T.MathUtils.clamp(cookingMix+(active?1:-1)*dt*2.27,0,1)
    const work=T.MathUtils.smoothstep(cookingMix,.31,1),idle=1-work
    const clock=t%17.6
    const cue=(a,b,c,d)=>idle*T.MathUtils.smoothstep(clock,a,b)*(1-T.MathUtils.smoothstep(clock,c,d))
    const glance=cue(.92,1.44,2.18,2.73),aside=cue(10.02,10.61,11.33,11.88)
    const prep=cue(13.27,13.65,14.06,14.55)
    const step=cue(3.45,4.79,7.55,8.89),turn=cue(3.04,4.43,7.63,8.91)
    const reach=cue(4.18,5.05,7.41,8.22),lift=cue(5.17,5.82,6.72,7.31)*(1-T.MathUtils.smoothstep(cookingMix,0,.31))
    const breath=idle*sin(t*2.3)*.014,look=glance*.91+prep*.59-aside*.74
    const cycle=t*1.07%1,flip=active?work*Math.max(0,sin(PI*(cycle-.15)/.47)):0
    const stir=active?work*sin(t*8.7):0
    pan.position.set(X-.034*flip,1+.102*flip,Z-.078*flip)
    pan.rotation.set(.177*flip,0,.182*flip+.041*stir)
    cook.position.x=X+.367*step
    for(let j=0;j<2;j++){
      const foot=j?cue(3.35,4.22,8.14,8.98):cue(4.14,4.94,7.52,8.30)
      shoes[j].position.set(.367*(foot-step),.092*foot*(idle-foot),0)
    }
    torso.rotation.set(.092+.068*flip+.062*step+.052*lift+breath,-.17+.079*stir+.571*turn-.184*look,.054*stir-.059*step,'YXZ')
    head.rotation.set(.139+.039*flip+.206*idle+.171*lift-.233*Math.abs(look)+.019*sin(1.52*t),
      .22+.045*stir-.162*turn-.706*look+.047*sin(2.45*t),-.054*stir+.048*look,'YXZ')
    eyes.scale.y=1-.94*Math.pow(Math.max(0,sin(2.16*t+.12)),120)
    lid.position.set(riceX+.146*lift,1.236+.165*lift,riceZ-.012*lift)
    lid.rotation.set(-.097*lift,0,-.222*lift)
    riceSteam.visible=lift>.01
    if(riceSteam.visible)for(let i=0;i<riceSteam.children.length;i++){
      const p=riceSteam.children[i],u=(t*.885+i/5)%1,sz=(.092+.085*u)*Math.sin(PI*u)*lift
      p.position.set(-.081+.058*sin(i*3.11+u)-.09*u,.041+.445*u,.067*cos(i*2.61+u)+.06*u)
      p.scale.set(sz,1.61*sz,1)
    }
    leftHand.set(-.508,.243,-.344).applyQuaternion(pan.quaternion).add(pan.position)
    rightHand.set(X+.359+.067*stir,1.367+.052*stir+.101*flip,-3.862+.074*stir)
    tip.set(.117*stir,.092-.042*idle,.087*(active?cos(t*8.7):0)*work).applyQuaternion(pan.quaternion).add(pan.position)
    parked.set(X+.123,1.330,-3.955).lerp(rightHand,work)
    connect(spoon,tip,parked)
    lrest.set(cook.position.x-.256+.094*turn,1.077+.023*look+breath,-3.922+.078*step)
    leftHand.lerp(lrest,idle)
    rrest.set(cook.position.x+.263,1.126-.033*look+breath,-3.912)
    rightHand.lerp(rrest,idle)
    rrest.set(0,.084,0).applyQuaternion(lid.quaternion).add(lid.position)
    rightHand.lerp(rrest,reach)
    rightHand.y+=.41*(idle-reach)*reach
    for(const {upper,lower,palm,s,elbow,shoulder} of arms){
      shoulder.set(s*.188,.681,0).applyQuaternion(torso.quaternion).add(torso.position).add(cook.position)
      elbow.set(X+s*(.404+.05*flip),1.119+.182*flip+.053*stir*s,-4.003+.047*stir*s)
      restElbow.set(cook.position.x+s*.324,1.123+breath,-4.103)
      if(s>0){
        restElbow.x+=.089*reach+.063*lift
        restElbow.y+=.159*reach+.089*lift
        restElbow.z+=.217*reach
      }
      elbow.lerp(restElbow,idle)
      connect(upper,shoulder,elbow)
      const grip=s<0?leftHand:rightHand
      connect(lower,elbow,grip)
      palm.position.copy(grip)
      palm.quaternion.copy(s<0?pan.quaternion:spoon.quaternion)
      if(s<0){palm.rotateY(-.592);palm.rotateZ(-.232)}
      else {lidGrip.copy(lid.quaternion);palm.quaternion.slerp(lidGrip,reach)}
    }
    effects.visible=food.visible=active&&work>.71
    if(!effects.visible)return
    fire.scale.y=.935+.076*sin(36*t)-.153*flip
    fire.rotation.y=.2*stir
    for(let i=0;i<toss.length;i++){
      const f=Math.max(0,Math.min(1,(cycle-.22-i*.032)/.531))
      const o=toss[i],h=4*f*(1-f)
      o.visible=h>.01
      o.position.set(.064*(i-1.5)-.086*sin(tau*f),.103+(.292+.047*i)*h,.124-.21*f)
      o.rotation.set(4.18*f,2*f+i,.85*sin(PI*f))
    }
    for(let i=0;i<steam.length;i++){
      const p=steam[i],u=(t*.82+i/steam.length)%1,sz=(.1+.18*u)*Math.sin(PI*u)
      p.position.set(.12*sin(3.87*i+u*2.3)+.061*u,.133+.74*u,.081*cos(i*4.18+u))
      p.scale.set(sz,1.39*sz,1)
    }
  }
  update({time:0},false)
  return {...props,update,tables,seatTargets}
}
