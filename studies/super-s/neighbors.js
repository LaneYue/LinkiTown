import * as T from 'three'
import {parts,seeded} from './parts.js'

// Scenery for the preview only. Leave the area behind the dock clear for the camera.
export function addNeighbors(group){
  const {box,rod,mat,mesh}=parts(group),rand=seeded(8127)
  const roof=0x303a4f,edge=0x242837,frame=0x353741,glass=0x364154
  const warm=mat(0xd1ab83,{emissive:0xffc883,emissiveIntensity:.82})
  const dim=mat(0x8a827c,{emissive:0xfac291,emissiveIntensity:.29})
  const walls=[0x827871,0x77797e,0x6c6367,0x8b8a80,0x676f73]
  function house(x,z,angle,stories){
    const h=new T.Group()
    h.position.set(x,-.12,z)
    h.rotation.y=angle
    group.add(h)
    const {box,mesh}=parts(h)
    const wall=walls[Math.floor(rand()*walls.length)]
    const y=stories*2.84+.27,w=6.3+rand()*.9,d=5.9+rand()*.85
    box(0,y/2,0,w,y,d,wall)
    box(0,.17,0,w+.08,.34,d+.07,0x64656a)
    // Ridge caps and slightly overlapping courses on both slopes.
    const a=.32+rand()*.1,r=w*.5*Math.tan(a)
    const gable=new T.Shape()
    gable.moveTo(-w/2,0);gable.lineTo(w/2,0);gable.lineTo(0,r);gable.closePath()
    mesh(new T.ExtrudeGeometry(gable,{bevelEnabled:false,depth:d}),0,y,-d/2,wall)
    box(0,y+r+.09,0,.2,.21,d+1.19,edge)
    const length=(w/2+.46)/Math.cos(a)
    for(const side of [-1,1]){
      const rot=[0,0,-a*side]
      box(side*length/2*Math.cos(a),y+r-length/2*Math.sin(a),0,length,.15,d+1,edge,rot)
      for(let k=0;k<11;k++){
        const dist=(k+.5)*length/11
        box(side*dist*Math.cos(a),y+r+.104-dist*Math.sin(a),0,length/11+.03,.069,d+.97,roof,[0,0,-side*(a-.108)])
      }
    }
    function windowAt(px,py,side,width,lit){
      const glassMat=lit?(rand()<.5?dim:warm):glass
      const panel=(ox,oy,depth,sw,sh,sd,col)=>{
        if(!side)box(px+ox,py+oy,d/2+depth,sw,sh,sd,col)
        else box(side*(w/2+depth),py+oy,px+ox,sd,sh,sw,col)
      }
      panel(0,0,.035,width,1.34,.089,frame)
      panel(0,0,.079,width-.124,1.213,.035,glassMat)
      panel(0,0,.10,.046,1.25,.047,frame)
      panel(0,.71,.132,width+.24,.073,.34,edge)
      panel(0,-.67,.09,width+.10,.054,.19,frame)
    }
    for(let f=0;f<stories;f++){
      const py=1.88+f*2.84
      const side=x>0?-1:1
      windowAt(-1.65,py,0,1.73,f===stories-1)
      if(f)windowAt(1.57,py,0,2.05,false)
      windowAt(1.12,py,side,1.81,f===0&&rand()<.56)
      windowAt(-1.31,py,-side,1.3,false)
    }
    box(1.48,1.32,d/2+.04,1.22,2.28,.12,frame)
    box(1.48,1.30,d/2+.109,1.08,2.16,.036,0x635248)
    box(1.48,2.56,d/2+.41,2.45,.118,1.14,edge)
    box(1.48,.123,d/2+.34,1.74,.245,.82,0x6b6f73)
    for(const side of [-1,1]){
      box(side*(w/2+.32),y-.16,0,.14,.14,d+.94,frame)
      box(side*(w/2+.048),y/2,d/2-.18,.105,y,.104,frame)
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<4;i++)house(side*(20.8+rand()+(side>0&&i>1?36:0)),2.5-i*9.5,-side*Math.PI/2,i%3===0?1:2)
  }
  for(const x of [-26,-17,-8,1,10,19,28])house(x,-40-rand()*3,0,x===10?1:2)
  for(const [x,z,levels] of [[-32,-19,4],[68,-21,4],[-22,-59,5],[-3,-61,4],[20,-60,4]]){
    box(x,levels*1.49-.12,z,15.2,levels*2.98,8,0x545561)
    box(x-3,levels*2.98+.52,z,4.2,1.64,4,0x414b58)
    for(let i=0;i<levels;i++){
      box(x,i*2.98+.27,z+4.24,15.68,.68,.90,0x626670)
      for(let j=-3;j<=3;j++)box(x+2.1*j,1.58+i*2.98,z+4.018,1.46,1.59,.08,rand()<.13?dim:glass)
    }
  }

  const foliage=[0x203d34,0x365141,0x273e42,0x2d493a]
  const leaf=new T.IcosahedronGeometry(1,0)
  function tree(x,z,height){
    rod([x,-.12,z],[x+.16,height*.77,z-.09],.105,0x383034,6)
    for(let j=0;j<15;j++){
      const t=j*2.4,r=(.05+rand()*.19)*height
      const b=mesh(leaf,x+Math.cos(t)*r,height*(.50+rand()*.42),z+Math.sin(t)*r,foliage[j%4],[t,t*.7,0])
      b.scale.setScalar((.14+rand()*.14)*height)
    }
  }
  for(const side of [-1,1])for(let i=0;i<7;i++)tree(side*(15.91+rand()*.75+(side>0&&i>=3?29:0)),4-i*5.4,2.3+rand()*2.9)
  for(const x of [-21,-13,-5,6,14,23])tree(x,-35.6,2.2+rand()*3.8)

  const cable=0x161923,slate=0x515764
  function pole(x,z,h){
    rod([x,-.12,z],[x,h,z],.109,frame,8)
    for(const dh of [.38,1.92,2.51]){
      box(x,h-dh,z,1.73,.086,.1,edge)
      for(const u of [-.72,0,.72])box(x+u,h-dh+.112,z,.105,.206,.11,0x515365)
    }
    box(x+.24,h-3.17,z,.34,.81,.39,slate)
    return new T.Vector3(x,h,z)
  }
  function span(p,q){
    const mid=p.clone().lerp(q,.5)
    for(const [u,v] of [[-.72,.16],[0,.16],[.72,.16],[-.72,1.7],[.72,2.29]]){
      const wire=new T.QuadraticBezierCurve3(p,mid.clone().add(new T.Vector3(0,-1.6,0)),q)
      mesh(new T.TubeGeometry(wire,10,.016,3,false),u,-v,0,cable)
    }
  }
  const near=pole(-16.35,-2.5,9.18),far=pole(-16.5,-33.4,10.8)
  const right=pole(16.72,-33.4,10.97)
  span(near,far);span(near,pole(-16.2,19,8.95));span(far,right)
  span(right,pole(16.5,6.5,9.4))
  span(pole(31,-22,6.27),pole(39,-9,6.88))
}
