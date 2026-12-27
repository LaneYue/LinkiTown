import * as T from 'three'
import {cityBike} from '../../src/tsukimi/bike.js'

const rubber=0x24272a, steel=0xabb4b8, metal=0x737e87, nickel=0xc5cbcc
const green=0xa5c8ae, grip=0x942e29, sides=[-1,1]
const up=new T.Vector3(0,1,0)

export function addForecourt(group){
  const finishes=new Map()
  const cube=new T.BoxGeometry(), ball=new T.IcosahedronGeometry(1,1)
  const wire=new T.CylinderGeometry(1,1,1,4,1,true)
  const pipe=new T.CylinderGeometry(1,1,1,7,1,true)
  const barrel=new T.CylinderGeometry(1,1,1,12)
  function parts(parent){
    function shape(geometry,x,y,z,w,h,d,color,outline,rotation){
      if(!finishes.has(color)){
        const plated=[steel,metal,nickel,0xc4d5ea].includes(color)
        finishes.set(color,new T.MeshStandardMaterial({
          color,metalness:plated?.33:.04,roughness:plated?.35:color===rubber?.82:.51
        }))
      }
      const mesh=new T.Mesh(geometry,finishes.get(color))
      mesh.position.set(x,y,z)
      mesh.scale.set(w,h,d)
      if(rotation?.isQuaternion)mesh.quaternion.copy(rotation)
      else if(rotation)mesh.rotation.set(...rotation)
      parent.add(mesh)
      return mesh
    }
    function rod(x,y,z,X,Y,Z,r,c){
      const dir=new T.Vector3(X-x,Y-y,Z-z)
      const mesh=shape(r<.005?wire:r<.019?pipe:barrel,(x+X)/2,(y+Y)/2,(z+Z)/2,r,dir.length(),r,c)
      mesh.quaternion.setFromUnitVectors(up,dir.normalize())
    }
    const box=(x,y,z,w,h,d,c)=>shape(cube,x,y,z,w,h,d,c)
    const cyl=(x,y,z,r,h,c)=>shape(barrel,x,y,z,r,h,r,c)
    return {shape,rod,box,cyl}
  }

  // cityBike normally rests on a raised pavement. Here the local floor is y=0.
  for(const [x,z,yaw,paint,coffee] of [
    [-10.32,.96,-2.58,0xd6d5ce,0x392e29],
    [-9.17,1.02,-2.29,0xa13933,0x3b312f],
    [-8.04,1.03,-2.13,0x365276,0x332b27]
  ]){
    const bike=new T.Group()
    bike.name='通勤自転車'
    bike.position.set(x,0,z)
    bike.rotation.y=yaw
    group.add(bike)
    const tools=parts(bike)
    cityBike({T,...tools,ball,dark:rubber,steel,metal,coffee,
      local:(_x,_y,_z,_a,draw)=>draw(),shade(){}},0,0,0,paint)
    for(const i of [1,2,4,5,6]){
      const t=i/7,y=.754+t*.242,w=.13+t*.03,d=.155+t*.039
      for(const s of sides){
        tools.rod(.661-w,y,s*d,.661+w,y,s*d,.0023,metal)
        tools.rod(.661+s*w,y,-d,.661+s*w,y,d,.0023,metal)
      }
    }
  }

  // Local +X is the handle end. The chassis and basket narrow towards the nose.
  function trolley(last){
    const cart=new T.Group()
    cart.name='ショッピングカート'
    const {shape,rod,box,cyl}=parts(cart)
    for(const s of sides){
      rod(-.38,.184,s*.122,.291,.137,s*.226,.012,metal)
      const rail=new T.CatmullRomCurve3([
        [.267,.14,.222],[.265,.195,.222],[.133,.375,.22],[.125,.434,.22],
        [.166,.56,.223],[.273,.91,.242],[.301,.974,.241],[.378,1.006,.233]
      ].map(([x,y,z])=>new T.Vector3(x,y,z*s)))
      shape(new T.TubeGeometry(rail,19,.013,8),0,0,0,1,1,1,steel)
      rod(.02,.514,s*.186,.127,.406,s*.22,.0095,steel)
      rod(-.316,.551,s*.141,.147,.5,s*.2,.009,steel)
      rod(.147,.5,s*.2,.174,.56,s*.222,.009,metal)
      rod(.151,.52,s*.221,.175,.59,s*.225,.017,metal)
      for(const [x,y,z] of [[-.36,.184,.125],[.267,.14,.222]]){
        const Z=s*z
        cyl(x,(y+.102)*.5,Z,.019,y-.102,metal)
        cyl(x,.114,Z,.027,.012,nickel)
        for(const t of sides)rod(x,.108,Z+.022*t,x+.026,.053,Z+.022*t,.009,metal)
        rod(x+.026,.053,Z-.018,x+.026,.053,Z+.018,.053,rubber)
        rod(x+.026,.053,Z-.021,x+.026,.053,Z+.021,.032,metal)
        rod(x+.026,.053,Z-.032,x+.026,.053,Z+.032,.011,nickel)
      }
    }
    rod(-.38,.184,-.122,-.38,.184,.122,.012,steel)
    for(let i=1;i<=6;i++){
      const t=i/7,x=-.38+t*.671,y=.184-t*.047,z=.122+t*.104
      rod(x,y,-z,x,y,z,.004,metal)
    }
    for(let i=0;i<=5;i++){
      const t=i/5,r=i===5?.009:i===0?.006:.0031
      const x=-.351-.054*t,y=.55+.324*t,w=.146+.035*t
      const X=.15+.122*t,Y=.5+.422*t,W=.2+.051*t
      rod(x,y,-w,x,y,w,r,steel)
      for(const s of sides)rod(x,y,s*w,X,Y,s*W,r,steel)
    }
    for(let i=0;i<=12;i++){
      const t=i/12,x=-.351+.501*t,y=.55-.05*t,z=.146+.054*t
      for(const s of sides){
        rod(x,y,s*z,-.405+.677*t,.874+.048*t,s*(.181+.07*t),.0032,metal)
      }
      rod(x,y,-z,x,y,z,.0032,metal)
    }
    for(let i=-4;i<=4;i++)rod(-.351,.55,i*.029,-.405,.874,i*.036,.0032,metal)
    rod(.272,.922,-.251,.272,.922,.251,.009,steel)
    // The next nose pushes the hinged back into the basket.
    const x=last?.15:-.124,y=last?.5:.908
    rod(x,y,-.19,x,y,.19,.006,metal)
    for(let i=-4;i<=4;i++)rod(x,y,i*.0475,.272,.922,i*.056,.0035,metal)
    rod(.378,1.006,-.25,.378,1.006,.25,.0185,grip)
    for(const s of sides){
      rod(.378,1.006,s*.221,.378,1.006,s*.25,.021,rubber)
      box(-.405,.872,s*.179,.035,.032,.036,metal)
    }
    box(.394,1.006,0,.007,.017,.12,0xe2ded5)
    return cart
  }
  const nested=trolley(false)
  for(let i=0;i<9;i++){
    const cart=i===8?trolley(true):i?nested.clone():nested
    cart.position.set(-6.34+i*.355,0,.99)
    group.add(cart)
  }

  const {shape,rod,cyl}=parts(group)
  const radius=.145,thickness=.034,y=.76-thickness,z=2.93
  const elbow=new T.TorusGeometry(radius,thickness,12,9,Math.PI/2)
  for(const [left,right] of [[-11.24,-9.1],[-7.88,-5.53],[-3.65,-1.32],[.32,2.62],[8.22,10.57]]){
    rod(left+.089+radius,y,z,right-.089-radius,y,z,thickness,green)
    for(const s of sides){
      const x=s<0?left+.089:right-.089
      shape(elbow,x-s*radius,y-radius,z,1,1,1,green).rotation.z=s<0?Math.PI/2:0
      cyl(x,(y-radius)/2,z,thickness,y-radius,green)
      cyl(x,.004,z,.089,.008,metal)
      cyl(x,.013,z,.083,.012,green)
      cyl(x,.027,z,.044,.022,green)
      for(const t of sides)cyl(x+t*.063,.022,z,.009,.009,steel)
    }
  }
}
