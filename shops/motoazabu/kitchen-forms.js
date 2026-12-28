// R6 · reusable original tableware, pantry packaging and batchable fittings.
// Real surfaces (not giant hidden target volumes) are the starting point for
// forgiving picking. Cold stock has one identity in inventory, not per pose.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const WHITE=0xe8e2d2, INK=0x39433c, BRASS=0xb59a66, OAK=0xa37b55
export const colors={WHITE,INK,BRASS,OAK}
export function kitchenForms(ctx){
  // Encode each part's linear base tint in its vertices, so every rigid
  // assembly batches by finish, not by the dozens of food/trim colours.
  const mats=new Map()
  function mat(s='paint'){
    const k=s
    if(!mats.has(k)){
      // Vertex-baked material works in both the room AND the separate unlit
      // first-person pass. Emissive levels remain local to a tiny lamp/lens.
      const m=new T.MeshBasicMaterial({color:0xffffff,vertexColors:true});m.userData.kitchenSurface=s
      mats.set(k,m)
    }
    return mats.get(k)
  }
  function mesh(parent,g,c,x,y,z,kind='paint'){
    const n=g.attributes.normal,pos=g.attributes.position,colors=[],base=new T.Color(c)
    for(let i=0;i<pos.count;i++){
      const ny=n.getY(i),nx=n.getX(i),nz=n.getZ(i),a=pos.getX(i),b=pos.getY(i),d=pos.getZ(i)
      let f=.69+.22*Math.max(0,ny)+.09*Math.max(0,-nx)+.08*Math.max(0,nz)
      if(kind==='metal')f+=.19*Math.pow(Math.max(0,.55*nx+.55*ny+.62*nz),9)
      if(kind==='ceramic'||kind==='glass')f+=.14*Math.pow(Math.max(0,-.45*nx+.62*ny+.62*nz),13)
      if(kind==='wood')f+=.027*Math.sin(a*67.2+d*8.2+.9*Math.sin(18*b+11*d))
      if(kind==='emissive')f=1.16
      colors.push(base.r*f,base.g*f,base.b*f)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    const o=new T.Mesh(g,mat(kind));o.position.set(x,y,z);parent.add(o);return o
  }
  const group=(p,x=0,y=0,z=0,name='')=>{const g=new T.Group();g.position.set(x,y,z);g.name=name;p?.add(g);return g}
  function box(p,x,y,z,w,h,d,c,k='paint',rad=0){
    return mesh(p,rad?new RoundedBoxGeometry(w,h,d,1,Math.min(rad,w/2,h/2,d/2)):new T.BoxGeometry(w,h,d),c,x,y,z,k)
  }
  function cylinder(p,x,y,z,top,bottom,h,c,k='paint',n=16){
    return mesh(p,new T.CylinderGeometry(top,bottom,h,n),c,x,y,z,k)
  }
  const lathe=(p,x,y,z,points,c,k='ceramic',n=28)=>mesh(p,new T.LatheGeometry(points.map(([r,h])=>new T.Vector2(r,h)),n),c,x,y,z,k)
  const tube=(p,points,r,c,k='metal',n=12)=>mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v))),n,r,6,false),c,0,0,0,k)
  function oval(p,x,y,z,w,h,d,c,k='paint'){
    return mesh(p,new T.SphereGeometry(1,12,8).scale(w,h,d),c,x,y,z,k)
  }
  // Independent assembly per hinge, food item or station; don't flatten
  // down to the root or moving handles would detach from their fronts.
  function pack(p){
    const bins=new Map()
    for(const o of p.children.slice()){
      if(!o.isMesh||o.userData.keep||o.name)continue
      o.updateMatrix()
      const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrix)
      if(!bins.has(o.material))bins.set(o.material,[])
      bins.get(o.material).push(g);p.remove(o);o.geometry.dispose()
    }
    for(const [m,all] of bins){
      const g=mergeGeometries(all,false);g.computeBoundingSphere()
      p.add(new T.Mesh(g,m));for(const part of all)part.dispose()
    }
    return p
  }
  // Native geometry + a small, local tolerance along the SAME object.
  // No registration of group children or crate-sized floating action proxy.
  function pick(m,name,callback,pad=[.025,.035,.025],allow=()=>true,range=2.55){
    m.name='r6-'+name;m.userData.keep=true
    m.geometry.computeBoundingBox()
    const b=m.geometry.boundingBox.clone().expandByVector(new T.Vector3(...pad)),raw=m.raycast
    const inverse=new T.Matrix4(),r=new T.Ray(),point=new T.Vector3()
    m.raycast=function(raycaster,hits){
      if(!allow())return
      raw.call(this,raycaster,hits)
      r.copy(raycaster.ray).applyMatrix4(inverse.copy(this.matrixWorld).invert())
      if(!r.intersectBox(b,point))return
      point.applyMatrix4(this.matrixWorld);const distance=raycaster.ray.origin.distanceTo(point)
      if(distance>=raycaster.near&&distance<=raycaster.far)hits.push({object:this,point:point.clone(),distance})
    }
    ctx.interact(m,()=>{if(allow())callback()},range);return m
  }
  function cup(p){
    const g=group(p),body=lathe(g,0,0,0,[[0,.004],[.032,.004],[.035,.01],[.044,.017],[.053,.079],[.055,.097],[.054,.102],[.050,.103],[.048,.097],[.041,.027],[.034,.019],[0,.019]],WHITE)
    tube(g,[[.049,.081,0],[.075,.088,0],[.088,.064,0],[.083,.038,0],[.054,.027,0]],.0068,WHITE,'ceramic')
    lathe(g,0,0,0,[[.047,.043],[.049,.046],[.049,.048]],0x727d6e)
    const liquid=cylinder(g,0,.084,0,.049,.049,.0025,0xffffff,'ceramic',28)
    // Independent color per vessel: black coffee never recolors the saucer.
    liquid.material=liquid.material.clone();liquid.name='coffee-surface'
    const foam=lathe(g,0,0,0,[[.028,0],[.048,.0002]],0xe9d4ad,'ceramic',24);foam.name='latte-crema'
    const milkTint=new T.Color(0xc4a077)
    const set=(amount,ratio=0)=>{
      const f=Math.max(0,Math.min(1,amount))
      liquid.visible=f>.001;liquid.position.y=.021+f*.069;liquid.scale.x=liquid.scale.z=.77+.23*f
      liquid.material.color.setHex(0x472820).lerp(milkTint,ratio)
      foam.visible=f>.01&&ratio>.55;foam.position.y=liquid.position.y+.0017;foam.scale.x=foam.scale.z=.76+.24*f
    }
    set(0);return {g,body,set}
  }
  // Original tiny 3x5 lettering, merged with the carton geometry. Neutral
  // packaging remains legible offline without font requests or tiny UI signs.
  const glyph={M:['101','111','111','101','101'],I:['111','010','010','010','111'],L:['100','100','100','100','111'],K:['101','110','100','110','101']}
  function milkPrint(g){
    const pixel=.0038
    for(const [j,ch] of [...'MILK'].entries())for(const [row,bits] of glyph[ch].entries()){
      for(let i=0;i<3;i++)if(bits[i]==='1')box(g,-.0278+j*pixel*4+i*pixel,.113-row*pixel,.0498,pixel*.89,pixel*.89,.0009,0xf0e8cd)
    }
  }
  function finishWorld(groups,settings){
    const copies=new Map(),localLights=[[3.48,1.74,-5.11,.62],[5.00,1.74,-5.11,.50],[4.56,1.96,-2.99,1.10]]
    const kinds={wood:'wood',metal:'iron',ceramic:'lacquer',glass:'lacquer',shelfGlass:'lacquer',fabric:'fabric',paint:'paint'}
    for(const g of groups)g.traverse(o=>{
      const original=o.material,kind=original?.userData?.kitchenSurface
      if(!o.isMesh||!kind||kind==='emissive')return
      if(!copies.has(original)){
        const m=original.clone()
        // Keep hand pass independent; this tint belongs to the actual room.
        m.onBeforeCompile=shader=>{
          shader.uniforms.kitchenPractical={get value(){return settings?.living===false ? .47+.44*(ctx.weather?.daylight??0) : 1}}
          shader.vertexShader='uniform float kitchenPractical;\n'+shader.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\n vColor.rgb *= kitchenPractical;')
        }
        m.customProgramCacheKey=()=>'motoazabu-kitchen-local-v1'
        if(kinds[kind])ctx.lighting?.finish?.(m,kinds[kind],localLights)
        if(kind==='shelfGlass'){m.transparent=true;m.opacity=.54;m.depthWrite=false}
        copies.set(original,m)
      }
      o.material=copies.get(original)
    })
  }
  function product(p,kind){
    const g=group(p)
    let body
    if(kind==='milk'){
      body=box(g,0,.106,0,.101,.21,.092,0xf1e9cf,'paint',.006)
      const end=new T.Shape();end.moveTo(-.050,.208);end.lineTo(0,.244);end.lineTo(.050,.208);end.closePath()
      mesh(g,new T.ExtrudeGeometry(end,{depth:.089,bevelEnabled:false,steps:1}),WHITE,0,0,-.0445)
      for(const s of [-1,1]){
        const flap=box(g,s*.024,.224,0,.058,.010,.090,WHITE);flap.rotation.z=-s*.53
      }
      box(g,0,.245,0,.012,.023,.088,0xb9d1bd)
      box(g,0,.103,.047,.092,.064,.0025,0x637f73)
      milkPrint(g)
      for(const sign of [-1,1])box(g,sign*.049,.09,-.001,.002,.066,.083,0x91a793)
      for(let j=0;j<3;j++)box(g,-.014,.075-j*.006,.049,.040-j*.007,.002,.001,0xf1e9cc)
      box(g,0,.058,.048,.065,.004,.002,0x8a9f83)
    }else if(kind==='food'){
      body=box(g,0,.029,0,.175,.053,.09,0xc4b78e,'paint',.009)
      for(const x of [-.055,0,.055])oval(g,x,.052,0,.026,.035,.026,0xe1caa1)
      box(g,-.024,.060,.0,.029,.009,.093,0xa37355)
    }else{
      const water=kind==='water',c=water?0x93acac:0xc38344
      body=lathe(g,0,0,0,[[0,.005],[.032,.002],[.043,.016],[.044,.149],[.042,.18],[.023,.202],[.023,.225],[0,.225]],c,'glass',18)
      cylinder(g,0,.225,0,.027,.027,.025,water?0x759381:INK,'paint')
      cylinder(g,0,.094,0,.045,.045,.063,water?0xdae1cd:0xf1dab0)
      if(water){for(const y of [.036,.045,.151,.160])lathe(g,0,0,0,[[.0436,y],[.045,y+.002],[.0437,y+.004]],0xabbabd,'glass',18)}
      else {oval(g,0,.094,.044,.015,.014,.002,0xd78c41);oval(g,.005,.109,.044,.006,.003,.002,0x63825c)}
    }
    return {g,body}
  }
  return {group,mesh,box,cylinder,lathe,tube,oval,pack,pick,cup,product,finishWorld}
}
