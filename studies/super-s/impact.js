import * as T from 'three'
import {parts,seeded} from './parts.js'
import {panel} from './facade.js'

function doorFinish(height,rubber){
  const width=192,data=new Uint8ClampedArray(width*height*4),rand=seeded(height)
  for(let y=0;y<height;y++){
    const v=(y+.5)/height
    const scuff=rubber&&rand()<.12 ? (rand()-.25)*52 : 0
    for(let x=0;x<width;x++){
      const u=(x+.5)/width,grain=rand()+rand()-1
      let tone
      if(rubber){
        const wear=Math.max(0,1-Math.hypot((u-.47)*1.9,(v-.52)*2.6))
        tone=217+grain*32+wear*(15+scuff)
      }else{
        // Distances in metres from the leaf edges, bumper and window seals.
        const a=Math.abs(u-.5)*.726,b=v*1.98
        const gap=Math.min(.363-a,b,1.98-b,Math.max(a-.31,Math.abs(b-.45)-.412),
          Math.max(a-.259,Math.abs(b-1.58)-.299))
        tone=245+grain*14-68*Math.exp(-Math.max(0,gap)/.013)
      }
      const i=(y*width+x)*4
      data[i]=data[i+1]=data[i+2]=tone;data[i+3]=255
    }
  }
  const map=new T.DataTexture(data,width,height)
  map.colorSpace=T.SRGBColorSpace
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}

export function addImpact(group){
  const {box,mat,rod,mesh}=parts(group),slab=panel(group)
  const wall=0x7b655b,seal=0x302e30,frame=0x534d4a,deck=.8585
  const steel=mat(0xb8b6ad,{roughness:.38,metalness:.32})
  const glass=mat(0xae9f90,{roughness:.25,emissive:0xf1d4b7,emissiveIntensity:.064})
  // Both openings sit in the short returns of the recessed dock.
  for(const [x,z,w,low,high] of [[-3.48,-.855,1.55,deck,2.93],[3.48,-.87,.43,1.90,2.62]]){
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

  // The reveal is 40 mm deep. Keep both leaves and their hardware behind the wall at X = -3.35.
  const face=-3.405,leaf=face-.025
  const jamb=mat(0x635e58,{roughness:.38,metalness:.32})
  const enamel=mat(0xa09b91,{roughness:.49,metalness:.12,map:doorFinish(512,false)})
  const rubber=mat(0x403f42,{roughness:.94,map:doorFinish(256,true)})
  slab(-3.50,2.895,-.855,.22,.07,1.55,jamb)
  box(-3.50,deck+.00375,-.855,.22,.0075,1.55,steel)
  box(leaf,2.855,-.855,.05,.01,1.47,seal)
  box(leaf,.868,-.855,.05,.004,1.47,seal)
  box(leaf-.003,1.86,-.855,.044,1.98,.01,seal)
  for(const s of [-1,1]){
    slab(-3.50,1.863,-.855+s*.755,.22,1.994,.04,jamb)
    box(leaf,1.86,-.855+s*.733,.05,1.98,.004,seal)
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
  const surround=rounded(.518,.598,.044)
  surround.holes.push(rounded(.438,.518,.03))
  const gasket=extrude(surround,.01),bumper=extrude(rounded(.62,.824,.023),.016)
  const {position,uv}=bumper.attributes
  for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)/.624,.5+position.getY(i)/.828)
  for(const s of [-1,1]){
    const z=-.855+s*.368,hinge=z+s*.367
    function skin(y,dz,h,w){
      const {position,uv}=slab(leaf,y,z+dz,.05,h,w,enamel,.14).geometry.attributes
      for(let i=0;i<position.count;i++){
        uv.setXY(i,.5-s*(dz+position.getZ(i))/.726,(y+position.getY(i)-.87)/1.98)
      }
    }
    skin(1.522,0,1.304,.726)
    skin(2.788,0,.124,.726)
    for(const k of [-1,1])skin(2.45,k*.298,.552,.13)
    mesh(gasket,face+.002,2.45,z,seal,[0,Math.PI/2,0])
    box(face-.006,2.45,z,.012,.552,.466,glass)
    for(const y of [2.35,2.55]){
      rod([face+.03,y,z-.269],[face+.03,y,z+.269],.0075,steel)
      for(const k of [-1,1])box(face+.02,y,z+k*.279,.04,.025,.02,steel)
    }
    mesh(bumper,face+.002,1.32,z,rubber,[0,Math.PI/2,0])
    for(const y of [.936,1.703])for(const k of [-1,1]){
      rod([face+.02,y,z+k*.282],[face+.023,y,z+k*.282],.005,steel,8)
    }
    for(const y of [1.034,1.884,2.677]){
      box(face+.013,y,hinge-s*.028,.026,.105,.034,steel)
      rod([face+.026,y-.067,hinge],[face+.026,y+.067,hinge],.011,steel)
    }
  }
}
