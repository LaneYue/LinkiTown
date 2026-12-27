import * as T from 'three'
import {parts} from './parts.js'
import {panel} from './facade.js'

export function addImpact(group){
  const {box,mat,rod,mesh}=parts(group),slab=panel(group)
  const wall=0x7b655b,seal=0x302e30,frame=0x534d4a,deck=.8585
  const steel=mat(0xb8b6ad,{roughness:.38,metalness:.32})
  const glass=mat(0xae9f90,{roughness:.25,emissive:0xf1d4b7,emissiveIntensity:.18})
  // Both openings sit in the short returns of the recessed dock.
  for(const [x,z,w,low,high] of [[-3.48,-.855,1.55,deck,2.79],[3.48,-.87,.43,1.90,2.62]]){
    slab(x,low/2,-.855,.26,low,1.61,wall)
    slab(x,(high+3.27)/2,-.855,.26,3.27-high,1.61,wall)
    for(const [a,b] of [[-1.66,z-w/2],[z+w/2,-.05]]){
      slab(x,(high+low)/2,(a+b)/2,.26,high-low,b-a,wall)
    }
  }
  for(const s of [-1,1]){
    box(3.45,2.26,-.87+s*.202,.276,.72,.026,frame)
    box(3.45,2.26+s*.345,-.87,.276,.03,.378,frame)
  }
  box(3.335,2.26,-.87,.014,.66,.378,glass)
  box(3.32,1.904,-.87,.108,.018,.458,steel)

  box(-3.45,2.755,-.855,.308,.07,1.55,frame)
  box(-3.45,deck+.004,-.855,.313,.008,1.55,steel)
  box(-3.342,2.715,-.855,.052,.01,1.47,seal)
  for(const s of [-1,1]){
    box(-3.45,1.79,-.855+s*.755,.308,1.86,.04,frame)
    box(-3.342,1.79,-.855+s*.734,.055,1.84,.002,seal)
  }

  function rounded(w,h,r){
    const p=new T.Shape(),a=w/2,b=h/2
    p.moveTo(-a+r,-b)
    p.lineTo(a-r,-b);p.quadraticCurveTo(a,-b,a,-b+r)
    p.lineTo(a,b-r);p.quadraticCurveTo(a,b,a-r,b)
    p.lineTo(-a+r,b);p.quadraticCurveTo(-a,b,-a,b-r)
    p.lineTo(-a,-b+r);p.quadraticCurveTo(-a,-b,-a+r,-b)
    return p
  }
  const extrude=(shape,depth)=>new T.ExtrudeGeometry(shape,{depth,curveSegments:4,bevelThickness:.002,bevelSize:.002,bevelSegments:1})
  const surround=rounded(.512,.572,.048)
  surround.holes.push(rounded(.456,.516,.031))
  const gasket=extrude(surround,.055),bumper=extrude(rounded(.62,.824,.023),.02)
  for(const s of [-1,1]){
    const z=-.855+s*.37,hinge=z+s*.365
    slab(-3.342,1.471,z,.06,1.202,.726,0x98938a,.14)
    slab(-3.342,2.675,z,.06,.07,.726,0x98938a)
    for(const k of [-1,1])box(-3.342,2.356,z+k*.309,.06,.568,.108,0x98938a)
    box(-3.342,1.79,z-s*.365,.052,1.84,.01,seal)
    mesh(gasket,-3.36,2.356,z,seal,[0,Math.PI/2,0])
    box(-3.321,2.356,z,.012,.535,.472,glass)
    for(const y of [2.26,2.452]){
      rod([-3.277,y,z-.261],[-3.277,y,z+.261],.01,steel)
      for(const k of [-1,1])box(-3.294,y,z+k*.258,.046,.033,.018,steel)
    }
    mesh(bumper,-3.313,1.32,z,0x333235,[0,Math.PI/2,0])
    for(const y of [.936,1.703])for(const k of [-1,1]){
      rod([-3.291,y,z+k*.282],[-3.288,y,z+k*.282],.005,steel,8)
    }
    for(const y of [1.034,1.884,2.549]){
      box(-3.299,y,hinge-s*.039,.025,.132,.085,steel)
      rod([-3.28,y-.083,hinge],[-3.28,y+.083,hinge],.018,steel)
    }
  }
}
