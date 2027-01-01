import * as T from 'three'
import {canopyMap,generator} from '../render/foliage-atlas.js'
import {createMeshBuilder} from '../render/mesh-builder.js'

const {cos,sin,PI}=Math
const TAU=PI*2
const move=(p,a,d,h)=>[p[0]+cos(a)*d,p[1]+h,p[2]+sin(a)*d]
const mix=(p,q,k)=>p.map((v,j)=>v+(q[j]-v)*k)
// Mixed street batches draw a smaller solid heart beneath double-sided sprays.
// The dedicated grove separates those hearts for mirror and sun passes.
export function buildKeyaki(b,x,y,z,h,seed,{compact=false,leanX=0,leanZ=0,trunkRadius=h*.029,barkColor,foliageColors}={},clusters=null){
  const rand=generator(77641+seed*73471),angle=rand()*TAU,r=trunkRadius,skew=.33+rand()*.38
  const bark=[0x685745,0x635345,0x615244,0x6e5d4c][Math.abs(Math.floor(seed))%4]
  const wood={surface:'bark',grain:rand(),color:bark,ribFreq:5,ribAmp:.087}
  const leaves=[]
  const bud=(point,azimuth,span,dir)=>leaves.push({point,azimuth,span,dir})
  b.withFrame({x,y,z,anchorCell:true},()=>{
    // First living forks start above head height on the street side.
    const axis=[-.011,.016,.081,.196,.324,.39,.47,.554,.696,.859]
    const girth=[1.68,1.32,1.02,.93,.84,.71,.59,.46,.31,.074]
    const trunk=axis.map((f,i)=>move([leanX*f,h*f,leanZ*f],angle+.51,h*skew*f*f*.178+(i>1?.43*r*sin(i*1.36):0),0))
    b.tube(trunk,girth.map(a=>r*a),compact?5:8,{...wood,ribAmp:.176,aoProfile:[.26,.48,.77,.94,1,.93,.9,.84,.76,.67],
      motionProfile:[0,0,0,0,.005,.014,.026,.044,.094,.18]})
    if(!compact)for(let i=0;i<5;i++){
      const a=angle+i*TAU/5+rand()*.29,reach=r*(1.63+rand()*1.42)
      b.tube([[0,r*.94,0],move([0,r*.15,0],a,reach*.51,0),move([0,-r*.27,0],a-.25,reach,0)],
        [r*.75,r*.46,r*.096],4,{...wood,aoProfile:[.77,.51,.25],fine:true})
    }
    bud(trunk[9],angle+.6,h*.199,0)
    for(let i=0;i<(compact?3:5);i++){
      const az=angle+i*2.39996+(rand()-.5)*.34
      const base=trunk[[4,5,6,6,7][i]]
      const span=h*(.252+rand()*.107-.01*i)
      const tip=move([trunk[8][0],h*(.59+i*.043+.064*rand()),trunk[8][2]],az,span,0)
      const joint=move(mix(base,tip,.24),az+1.5,h*.012,h*.044)
      const fork=move(mix(base,tip,.54),az-1.52,h*.012,h*.022)
      const high=move(mix(fork,tip,.57),az+.78,h*.026,-.024*h)
      const scale=r*(.508-.035*i)
      b.tube([base,joint,fork,high,tip],[scale,scale*.76,scale*.50,scale*.27,scale*.084],compact?3:4,
        {...wood,aoProfile:[.76,.87,.92,.81,.71],motionProfile:[.008,.045,.12,.16,.21]})
      const alt=az+(i%2===0?.78:-.81)
      const side=move([leanX*.74,h*(.625+.173*rand()),leanZ*.74],alt,h*(.184+rand()*.13),0)
      const elbow=move(mix(joint,side,.54),alt+.8,h*.016,-h*.022)
      b.tube([joint,elbow,side],[scale*.62,scale*.38,scale*.112],3,{...wood,motionProfile:[.045,.10,.21]})
      bud(tip,az,h*(.152+rand()*.039),1)
      bud(side,alt,h*(.147+rand()*.028),.5)
      if(!compact&&i===1)bud(fork,az+.49,h*.117,1)
    }
    for(const {point:p,azimuth:a,span:R,dir} of leaves){
      const C=move(p,a,R*.13,R*(.19-.065*dir))
      const tall=R*(.66+.15*rand())
      const id=clusters?.length??rand()
      const shade=rand()
      const inner=[0x284f3f,0x2e5945,0x314f40,0x355b3b][Math.floor(4*shade)]
      clusters?.push({center:new T.Vector3(x+C[0],y+C[1],z+C[2]),r:R,t:tall,
        tree:new T.Vector3(x+trunk[8][0],y+h*.64,z+trunk[8][2]),phase:rand()})
      b.withFrame({x:C[0],y:C[1],z:C[2],ry:a,rz:.04+.29*rand()},()=>{
        const size=.87
        b.displacedDome(size*R,tall*size,.93*size*R,compact?3:5,clusters?3:2,
          {surface:'leaf',color:inner,proxy:true,aoBottom:.44,aoTop:.81,grain:id,phase:a,wobble:.32,motion:.20})
      })
      const spur=move(p,a-.22,.23*R,tall*.39)
      if(!compact)for(let j=0;j<3;j++){
        const az=a+[.14,-1.16,1.14][j]+.18*sin(id)
        const d=R*(.31+.242*rand())
        const start=j===1?spur:p
        const tip=move(start,az,d,tall*(.25+.34*rand()))
        const elbow=move(mix(start,tip,.53),az+1.8,R*.088,-R*.046)
        if(!j)b.tube([p,spur,move(spur,az,.16*R,tall*.17),move(spur,az+.32,d*.52,tall*.48)],
          [R*.037,R*.026,R*.015,R*.0035],3,{...wood,fine:true,motionProfile:[.2,.27,.33,.4]})
        else b.tube([start,elbow,tip],[R*.023,R*.011,R*.0035],3,{...wood,fine:true,motionProfile:[j===1?.27:.2,.32,.42]})
      }
      for(let j=0;j<(compact?9:17);j++){
        const core=j<(compact?4:5), outer=j>(compact?5:11), az=a+j*2.39996+rand()*.54
        const main=j===0||j===1, under=j===7
        const span=R*(main?.76:under?1.9:core?.94:outer?.76:.97)*(.88+rand()*.29)
        const w=R*(main?2.01:under?1.96:core?1.37:outer?.81:1.16)*(.84+.27*rand())
        const rise=rand()
        const dy=tall*(main?1.63+rise*.34:under?.08:core?.39+rise*.81:outer?-.53-rise*.57:-.65+.91*rise)
        const tilt=(rand()-.5)*(main?.33:.59)
        const anchor=main||under?move(p,az,-span*.47,under?-tall*.16:-tall*.58):
          move(C,az,core?-.13*R:outer?.374*R:.083*R,core?-.11*tall:outer?.16*tall:.06*tall)
        const chip=(core||under?0:2)+Math.floor(rand()*2),tone=rand()
        const color=new T.Color(core?0x497b45:outer?0x386844:0x437445)
        color.lerp(new T.Color(tone>.54?0x698743:0x21635b),.22+.3*shade)
        if(foliageColors)color.lerp(new T.Color(foliageColors[j%foliageColors.length]),.12)
        const segments=clusters?(outer?1:2):(!compact&&main?2:1)
        b.grid(clusters&&core?2:1,segments,{surface:'leaf',botanical:4,color:color.toArray(),
          canopy:core||j===7||j===8||j===11,grain:clusters?id+(main||under?.25:0):id,
          doubleSided:!clusters,tile:chip,cluster:clusters?null:C},(u,v,q)=>{
          const side=(u-.5)*w
          const step=(v+.08*sin(PI*v))*span
          q.x=anchor[0]+cos(az)*step-sin(az)*side
          q.z=anchor[2]+sin(az)*step+cos(az)*side
          q.y=anchor[1]+dy*v+tall*.19*sin(v*PI)+side*tilt-(main?.16:.22)*side*side/R
          q.ao=.56+.38*v+(core?.056:0)
          if(clusters){q.u=((chip%2)+u)*.5;q.v=(Math.floor(chip/2)+v)*.5}
          q.motion=.16+.68*v*v
        })
      }
    }
  })
}

export function grove(parent,environment){
  const b=createMeshBuilder(parent,environment,{cellSize:16,farDist:27,includeUv:true,foliageMap:canopyMap})
  const clusters=[]
  const tree=(x,y,z,h,seed)=>buildKeyaki(b,x,y,z,h,seed,{},clusters)
  function finish(){
    const result=b.finish()
    if(!result.meshes.length)return result
    for(const mesh of result.meshes){
      const distanceLeaves=shapeNormals(mesh.geometry,clusters)
      const dropped=separateProxy(mesh,distanceLeaves)
      result.stats.triangles-=dropped/3
      result.stats.farTriangles-=dropped/3
    }
    const material=result.meshes[0].material
    material.defines.KEYAKI=1
    material.side=T.DoubleSide
    return result
  }
  return {tree,finish}
}
function shapeNormals(g,clusters){
  const {position,normal,aSurface,aMeta}=g.attributes
  const distant=new Uint8Array(position.count)
  const p=new T.Vector3(),mass=new T.Vector3(),card=new T.Vector3(),tree=new T.Vector3()
  for(let i=0;i<position.count;i++){
    if(aSurface.getX(i)!==4)continue
    const id=aMeta.getY(i),c=clusters[Math.floor(id)]
    if(id%1)distant[i]=1
    p.fromBufferAttribute(position,i)
    mass.subVectors(p,c.center)
    mass.y*=c.r/c.t
    mass.normalize()
    tree.subVectors(p,c.tree).normalize()
    card.fromBufferAttribute(normal,i)
    if(card.dot(mass)<0)card.negate()
    mass.multiplyScalar(.68).addScaledVector(tree,.34).addScaledVector(card,.18)
    mass.y+=.26
    mass.normalize()
    normal.setXYZ(i,mass.x,mass.y,mass.z)
    const ao=T.MathUtils.clamp(.74+tree.y*.26+mass.y*.15,.45,1.)
    aMeta.setX(i,aMeta.getX(i)*ao)
    aMeta.setY(i,c.phase)
  }
  return distant
}
// The shadow and far-camera envelope is never drawn over the fine sprays.
function separateProxy(mesh,distant){
  const g=mesh.geometry,t=mesh.userData.townLod
  const idx=g.index.array,far=idx.slice(0,t.farCount),k=g.attributes.aSurface
  const proxy=[],wood=[]
  const p=g.attributes.position,A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3()
  for(let j=0;j<far.length;j+=3){
    const a=far[j],b=far[j+1],c=far[j+2]
    if(k.getX(a)===4){
      A.fromBufferAttribute(p,a); B.fromBufferAttribute(p,b); C.fromBufferAttribute(p,c)
      if(A.sub(B).cross(C.sub(B)).lengthSq()>1e-14)proxy.push(a,b,c)
    }else wood.push(a,b,c)
  }
  const raw=t.farCount,drop=raw-proxy.length-wood.length
  const list=new idx.constructor(idx.length-drop)
  list.set(proxy);list.set(wood,proxy.length)
  const canopy=idx.subarray(raw,t.canopyCount)
  const coarse=canopy.filter(i=>distant[i])
  list.set(coarse,raw-drop)
  list.set(canopy.filter(i=>!distant[i]),raw-drop+coarse.length)
  list.set(idx.subarray(t.canopyCount),t.canopyCount-drop)
  t.farVisible=wood.length+coarse.length
  g.setIndex(new T.BufferAttribute(list,1))
  t.proxyCount=proxy.length
  t.fullCount-=drop;t.farCount-=drop;t.canopyCount-=drop
  return drop
}
