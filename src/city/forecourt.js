import * as T from 'three'
import {createMeshBuilder} from '../render/mesh-builder.js'
import {addContact} from '../render/moving.js'
import {buildHydrangeaBush,buildOrganicTree,buildGroundcover} from './craft.js'
import {GROUND_PALETTE} from './ground-textures.js'
import {createWetMaterial} from './wet-shader.js'

const half=15.8, back=-27.8, front=16.9
const line=0xb7c3c8, rubber=0x19202b, steel=0x879bab
const sides=[-1,1], bays=[-10.45,-7.4,-4.35,-1.3,1.75,9.75]
const cars=[[-7.4,0x68b4a0,false],[-1.3,0xb54c44,true]]

// One wet surface for the service lane, car park and pedestrian crossing.
function markings(){
  if(typeof document==='undefined')return new T.Texture()
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=1448
  const c=canvas.getContext('2d')
  c.scale(canvas.width/(2*half),canvas.height/(front-back))
  c.translate(half,-back)
  c.fillStyle=GROUND_PALETTE.asphalt
  c.fillRect(-half,back,half*2,front-back)
  c.fillStyle='#384154'
  c.fillRect(-half,back,2*half,-back)
  c.fillStyle='#242c40'
  for(let z=-4;z>back;z-=4)c.fillRect(-half,z,2*half,.041)
  for(let x=-12;x<=12;x+=4)c.fillRect(x,back,.04,-back)
  c.fillRect(-13,-20.6,26,.22)
  c.fillStyle='#677288'
  for(let x=-13;x<13;x+=.12)c.fillRect(x,-20.59,.04,.2)
  // The entrance walk passes between two planted kerbs. Cut joints in offset
  // courses so it reads as a footway even from the far side of the car park.
  c.fillStyle='#242c36'
  c.fillRect(3.91,3.2,3.41,6.98)
  c.save()
  c.beginPath()
  c.rect(3.91,3.2,3.41,6.98)
  c.clip()
  for(let j=0;j<18;j++)for(let i=0;i<7;i++){
    c.fillStyle=['#625446','#575353','#594e45','#555050'][(i+3*j)%4]
    c.fillRect(3.92+(i-(j%2)*.5)*.57,3.21+j*.392,.548,.368)
  }
  c.restore()
  c.fillStyle='#111826'
  c.fillRect(-13.2,10.22,26.4,.16)
  c.fillStyle='#535764'
  for(let i=-139;i<=139;i++)c.fillRect(i*.094,10.24,.045,.124)
  // Worn tyre paths and a narrow repair along the joint with the public road.
  for(const z of [11.7,13.16,14.65,16.04]){
    const band=c.createLinearGradient(0,z-.35,0,z+.35)
    band.addColorStop(0,'#64717f00')
    band.addColorStop(.5,'#64717f1d')
    band.addColorStop(1,'#64717f00')
    c.fillStyle=band
    c.fillRect(-half,z-.35,half*2,.7)
  }
  c.fillStyle='#262d3b'
  c.fillRect(-12.6,13.11,2.12,1.78)
  c.fillRect(-.6,15.44,1.15,.76)
  c.fillStyle='#dce3ea'
  for(const x of [-11.98,-8.93,-5.88,-2.83,.22,3.27,8.22,11.27]){
    c.fillRect(x-.055,3.45,.11,6.65)
    c.fillRect(x-.16,9.99,.32,.11)
  }
  for(let z=10.42;z<front-.43;z+=.87)c.fillRect(4.15,z,2.92,.41)
  for(const side of sides){
    c.fillRect(5.56+side*1.43,3.21,.1,6.91)
    c.fillRect(side*13.8,3.45,.085,7.03)
  }
  // Bay numbers face vehicles arriving from the bend.
  c.fillStyle='#9fa8ac'
  c.textAlign='center'
  c.font='bold .65px Arial,sans-serif'
  for(const [j,x] of bays.entries())c.fillText('0'+(j+1),x,9.55)
  c.fillStyle='#ede9d7'
  c.beginPath()
  c.moveTo(5.615,5.86);c.lineTo(6.28,6.76);c.lineTo(5.78,6.76)
  c.lineTo(5.78,7.82);c.lineTo(5.45,7.82);c.lineTo(5.45,6.76)
  c.lineTo(4.95,6.76);c.closePath();c.fill()
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}

function kei(b,color,van){
  const roof=van?1.84:1.52,nose=van?1.4:1.05,top=van?1.16:.55
  const paint={color,surface:'lacquer'}, trim={color:rubber,surface:'iron'}
  const chrome={surface:'iron',color:line}
  b.bevelBox(0,.315,0,1.37,.21,3.25,trim)
  b.bevelBox(0,.646,0,1.49,.65,3.38,{...paint,bevel:.132,aoBottom:.52})
  // A tapered belt of glass, bounded by the windscreen pillars on each side.
  const rear=van?-1.55:-1.49
  const glass={color:0x344c60,surface:'glass'}
  const height=roof-.94
  b.grid(8,1,{...glass,wrapU:true},(u,v,p)=>{
    const w=.71-.05*v,z=nose+(top-nose)*v,r=rear+.1*v
    const i=Math.round(8*u)
    p.x=[-w+.08,w-.08,w,w,w-.08,-w+.08,-w,-w,-w+.08][i]
    p.y=.94+v*height
    p.z=[z,z,z-.08,r+.08,r,r,r+.08,z-.08,z][i]
    p.ao=.55+.45*v
  })
  b.bevelBox(0,roof,(top+rear+.1)/2,1.39,.135,top-rear-.005,{color:0xe8e3d6,surface:'lacquer'})
  b.bevelBox(0,.647,1.683,.715,.22,.051,trim)
  for(let i=-1;i<=1;i++)b.bevelBox(0,.647+i*.066,1.715,.689,.018,.015,{...chrome,fine:true})
  b.bevelBox(0,.753,-1.702,.29,.07,.039,chrome)
  b.bevelBox(0,.917,-1.608,1.159,.019,.064,trim)
  for(const s of sides){
    b.bevelBox(0,.424,s*1.716,.337,.162,.032,{color:0xe9b548,surface:'paint'})
    function stroke(x,y,w,h){
      b.grid(1,1,{...trim,fine:true},(u,v,p)=>{
        p.x=s*(x+w*(u-.5));p.y=.408+y+h*(v-.5);p.z=s*1.734
      })
    }
    stroke(0,0,.024,.009)
    for(const [i,digit] of (van?[2,4,0,1]:[0,1,0,4]).entries()){
      const x=[-.119,-.055,.043,.105][i]
      for(const k of [1,-1]){
        stroke(x+.016*(digit===2?k:1),.018*k,.01,.042)
        if(digit===4&&k===1 || digit===0)stroke(x-.016,.018*k,.01,.042)
        if(digit===0||digit===2)stroke(x,.036*k,.04,.009)
      }
      if(digit===2||digit===4)stroke(x,0,.04,.009)
    }
  }
  if(van)for(let i=-2;i<=2;i++)b.bevelBox(i*.246,roof+.071,-.133,.058,.022,2.32,chrome)
  for(const s of sides){
    const tip=nose-(nose-top)*.107/height+.009
    b.tube([[s*.266,.955,nose],[s*.27-.18,1.047,tip],[s*.27-.343,1.047,tip]],.012,5,{...trim,fine:true})
    b.tube([[s*.69,.92,nose-.024],[s*.637,roof,top-.021]],.05,7,paint)
    b.tube([[s*.68,.922,rear+.053],[s*.637,roof,rear+.14]],.076,7,paint)
    b.tube([[s*.709,.954,-.2],[s*.655,roof,-.2]],.048,6,trim)
    b.bevelBox(s*.801,.99,nose-.245,.24,.114,.13,paint)
    b.bevelBox(s*.747,.602,-.2,.009,.602,.017,trim)
    b.bevelBox(s*.745,.895,-.151,.02,.033,2.57,chrome)
    b.bevelBox(s*.745,.357,-.014,.037,.046,1.705,trim)
    for(const dz of [-1.1,-.034])b.bevelBox(s*.75,.806,dz,.027,.046,.181,chrome)
    if(van){
      b.bevelBox(s*.534,.699,1.663,.274,.192,.074,chrome)
      b.bevelBox(s*.533,.699,1.697,.231,.145,.048,{color:0xe1e7d6,surface:'glass'})
    }else b.withFrame({x:s*.511,y:.7,z:1.681,rx:Math.PI/2},()=>{
      b.lathe([[.137,-.06],[.132,.031],[.117,.034]],14,chrome)
      b.lathe([[.119,.033],[.101,.053],[0,.06]],14,{color:0xf0e7cf,surface:'glass'})
    })
    b.bevelBox(s*.52,.544,1.692,.124,.043,.039,{color:0xe5a140,surface:'glass'})
    b.bevelBox(s*.571,.693,-1.664,.244,.265,.064,{color:0xd34035,surface:'glass'})
    b.bevelBox(s*.571,.645,-1.7,.19,.062,.014,chrome)
    b.bevelBox(0,.359,s*1.677,1.32,.128,.094,trim)
    for(const axle of sides){
      const arch=[]
      for(let i=0;i<=12;i++)arch.push([s*.746,.27+.325*Math.sin(i*Math.PI/12),axle*1.15+.325*Math.cos(i*Math.PI/12)])
      b.tube(arch,.031,6,trim)
      b.withFrame({x:s*.702,y:.278,z:axle*1.15,rz:-s*Math.PI/2},()=>{
        b.lathe([[.233,-.089],[.273,-.055],[.273,.073],[.245,.109],[.122,.109]],16,trim)
        b.lathe([[.168,.108],[.154,.121],[.054,.126],[.04,.134],[0,.134]],14,chrome)
        for(let j=0;j<6;j++){
          const angle=j*Math.PI/3
          b.bevelBox(.1*Math.sin(angle),.126,.1*Math.cos(angle),.033,.008,.046,{...trim,ry:angle,fine:true})
        }
      })
    }
  }
}

function bicycle(b,color){
  const frame={color,surface:'lacquer'},rim={color:steel,surface:'iron'}
  for(const x of [-.55,.55]){
    b.withFrame({x,y:.335,rx:Math.PI/2},()=>{
      b.lathe([[.292,-.022],[.335,-.022],[.335,.022],[.292,.022],[.292,-.022]],20,{color:rubber,surface:'paint'})
      for(let i=0;i<10;i++){
        const dx=.31*Math.sin(i*Math.PI/10),dz=.31*Math.cos(i*Math.PI/10)
        b.tube([[-dx,0,-dz],[dx,0,dz]],.004,4,{...rim,fine:true})
      }
    })
  }
  b.tube([[-.55,.335,0],[-.23,.65,0],[-.1,.29,0],[-.55,.335,0]],.02,6,frame)
  b.tube([[-.1,.29,0],[.17,.34,0],[.46,.732,0],[.55,.335,0]],.024,6,frame)
  b.tube([[.46,.732,0],[.394,.956,0]],.018,6,rim)
  b.tube([[.25,.956,-.28],[.394,.956,-.13],[.394,.956,.13],[.25,.956,.28]],.019,6,rim)
  b.tube([[-.23,.65,0],[-.275,.846,0]],.021,6,rim)
  b.bevelBox(-.25,.86,0,.25,.074,.167,{color:rubber,surface:'fabric'})
  b.tube([[-.1,.29,0],[-.17,.014,-.15]],.011,5,rim)
  for(const s of sides){
    b.tube([[-.1,.29,0],[-.1,.29,.09*s],[s*.141-.1,.29,s*.092]],.013,5,rim)
    b.bevelBox(s*.141-.1,.29,s*.141,.08,.023,.115,{color:rubber,surface:'iron'})
  }
}

function porch(b,blocks){
  const metal={color:steel,surface:'iron'}
  for(const [x,color] of [[-10.13,0xf0e4ca],[-8.91,0xab4d36]]){
    b.withFrame({x,y:.015,z:1.357,ry:2.08},()=>bicycle(b,color))
    blocks.push([x-.49,.55,x+.49,2.16])
  }
  for(let i=0;i<5;i++){
    b.withFrame({x:-6.34+i*.355,y:.015,z:1.19},()=>{
      for(const s of sides){
        b.tube([[-.37,.14,s*.14],[.25,.14,s*.21],[.12,.47,s*.21],[.35,.99,s*.246]],.018,6,metal)
        for(const x of [-.34,.25]){
          b.tube([[x,.15,s*.18],[x,.062,s*.18]],.02,5,metal)
          b.tube([[x,.068,s*.15],[x,.068,s*.21]],.066,8,{color:rubber,surface:'paint',capTop:true,capBottom:true})
        }
        b.tube([[-.34,.56,s*.142],[.152,.51,s*.203],[.275,.927,s*.243],[-.402,.88,s*.174],[-.34,.56,s*.142]],.012,5,metal)
      }
      b.tube([[-.37,.14,-.14],[-.37,.14,.14]],.013,6,metal)
      b.tube([[-.402,.88,-.174],[-.402,.88,.174]],.012,6,metal)
      b.tube([[.35,.99,-.246],[.35,.99,.246]],.022,6,{color:0xa82f29,surface:'paint'})
      for(let j=0;j<=7;j++){
        const x=-.34+.067*j,z=.141+.009*j
        b.tube([[x-.07,.88,z+.038],[x,.55,z],[x,.55,-z],[x-.07,.88,-z-.038]],.005,4,{...metal,fine:true})
      }
    })
  }
  blocks.push([-6.76,.922,-4.54,1.45])
  for(const [a,d] of [[-11.24,-9.1],[-7.88,-5.53],[-3.65,-1.32],[.32,2.62],[8.22,10.57]]){
    b.tube([[a,.015,2.93],[a,.638,2.93],[a+.1,.74,2.93],[d-.1,.74,2.93],[d,.638,2.93],[d,.015,2.93]],.037,7,
      {color:0x8eac9a,surface:'iron'})
    blocks.push([a-.037,2.893,d+.037,2.967])
  }
}

function entranceBeds(b,blocks){
  // Leave both ends clear for wheelchairs, carts and the shop's side doors.
  for(const side of sides){
    const x=5.615+side*1.99
    for(const z of [5.14,8.24]){
      b.bevelBox(x,.144,z,.57,.278,2.81,{color:0x444953,surface:'stone',bevel:.037,skipBottom:true})
      b.bevelBox(x,.283,z,.45,.028,2.64,{color:0x403829,surface:'paint',bevel:.008})
      blocks.push([x-.285,z-1.405,x+.285,z+1.405])
      for(let i=-2;i<=2;i++){
        const seed=Math.round(52*z+4*i+side)
        if(i===side)buildHydrangeaBush(b,x,.29,z+i*.51,{radius:.44,seed})
        else buildGroundcover(b,x,.27,z+i*.51,.334,seed)
      }
      // Low marker lights face the parking aisle.
      b.bevelBox(x,.45,z+1.19,.189,.38,.18,{color:rubber,surface:'iron',bevel:.018})
      b.bevelBox(x,.576,z+1.19,.196,.074,.188,{color:0xffcf8f,surface:'bulb',bevel:.015})
    }
  }
}

export function createForecourt({ground,objects,home}){
  const base=new T.Mesh(new T.PlaneGeometry(2*half,front-back),createWetMaterial(home,markings(),false))
  base.rotation.x=-Math.PI/2
  base.position.set(0,.005,(front+back)/2)
  ground.add(base)
  const b=createMeshBuilder(objects,home.environment,{cellSize:64,clock:home.clock,wind:home.wind})
  const blocks=[]
  porch(b,blocks)
  entranceBeds(b,blocks)
  for(const x of bays){
    b.bevelBox(x,.077,4.39,1.21,.144,.274,{color:0x7a818d,bevel:.039})
    for(const s of sides)b.bevelBox(x+.422*s,.077,4.522,.24,.065,.02,{color:0xf2bd55,surface:'paint'})
  }
  for(const [x,color,van] of cars){
    addContact(ground,home.environment,2.86,5.46,.011)?.position.set(x,.011,5.97)
    b.withFrame({x,y:.005,z:5.97},()=>kei(b,color,van))
    blocks.push([x-.92,4.22,x+.92,7.72])
  }
  for(const s of sides){
    const x=14.4*s
    // Train the crown inwards, leaving the planter and its collider centred on the verge.
    buildOrganicTree(b,x,.005,9.7,{height:3.79,leanX:-s*.94,planted:true,compact:true,seed:46+s})
    blocks.push([x-.8,8.9,x+.8,10.5])
    for(const z of [1.5,2.77,8.38]){
      buildHydrangeaBush(b,x,.005,z,{radius:.78,planted:true,seed:Math.round(z*12+s)})
      blocks.push([x-.53,z-.53,x+.53,z+.53])
    }
  }
  for(const [x,z] of [[-14.58,4.26],[14.58,4.26],[-9,-23.74]]){
    const y=4.7
    b.tube([[x,0,z],[x,y,z],[x,y,z+.74]],.066,8,{color:steel,surface:'iron'})
    b.bevelBox(x,y,z+.72,.64,.154,.47,{color:rubber,surface:'iron'})
    b.bevelBox(x,y-.09,z+.72,.543,.047,.35,{color:0xffefc8,surface:'bulb'})
    blocks.push([x-.066,z-.066,x+.066,z+.066])
  }
  b.finish()
  return {blocks}
}
