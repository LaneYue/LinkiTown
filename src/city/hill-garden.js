import {finishes} from '../render/surface.js'
import {buildOrganicTree,buildGroundcover,buildHydrangeaBush} from './craft.js'

const {PI,sin,cos}=Math
const steel={color:0x34414a,surface:finishes.iron,bevel:.012}
const timber={color:0x714538,surface:finishes.wood,bevel:.014}

// Local +Z is the seated view. The hill deck and the pocket parks share a frame.
export function cedarSeat(b){
  for(const x of [-.93,.93]){
    b.bevelBox(x,.225,0,.088,.40,.39,steel)
    b.bevelBox(x,.032,0,.16,.064,.55,steel)
    b.bevelBox(x,.605,-.25,.07,.65,.06,{...steel,rx:-.15})
    b.tube([[x,.4,.205],[x,.60,.205],[x,.66,.15],[x,.66,-.215]],.029,6,steel)
  }
  b.bevelBox(0,.36,0,2.14,.07,.12,steel)
  for(let i=0;i<4;i++)b.bevelBox(0,.435,.197-i*.13,2.34,.073,.117,timber)
  for(let i=0;i<3;i++)b.bevelBox(0,.61+i*.135,-.198-i*.021,2.34,.118,.06,{...timber,rx:-.15})
}

// A clipped stone rim, dark soil and mixed underplanting keep tree roots off the timber.
export function hillsideBed(b,x,y,z,w,d,height,leanX,seed){
  b.withFrame({x,y,z,anchorCell:true},()=>{
    const ring=[[-1,1],[-.62,1],[.62,1],[1,1],[1,-1],[.62,-1],[-.62,-1],[-1,-1],[-1,1]]
    const profile=[[.06,0,.48],[.02,.22,.76],[0,.245,.92],[0,.32,1],[.155,.32,.98],[.16,.26,.58]]
    b.grid(8,5,{color:0x414851,surface:finishes.stone,wrapU:true},(u,v,o)=>{
      const i=Math.round(u*8),[sx,sz]=ring[i],[inset,up,ao]=profile[Math.round(v*5)]
      o.x=sx*(w/2-inset)
      o.z=sz*(d/2-inset-(Math.abs(sx)===1 ? .38 : 0))
      o.y=up;o.ao=ao
    })
    b.grid(8,1,{color:0x3c3727,surface:finishes.paint,wrapU:true},(u,v,o)=>{
      const [sx,sz]=ring[Math.round(u*8)]
      o.x=sx*(1-v)*(w/2-.15)
      o.z=sz*(1-v)*(d/2-.15-(Math.abs(sx)===1 ? .38 : 0))
      o.y=.27
    })
    buildOrganicTree(b,0,.268,-.2,{seed,height,leanX,trunkRadius:.18,compact:true})
    for(let j=0;j<5;j++){
      const x0=sin(j*2.55+seed)*w*.21,z0=(j-2)*(d-.95)*.205
      if(j===3)buildHydrangeaBush(b,x0,.275,z0,{seed:seed+11,radius:.59})
      else if(j%2===0)buildGroundcover(b,x0,.276,z0,.47+.06*cos(j+seed),seed+j)
      else b.withFrame({x:x0,y:.286,z:z0},()=>b.displacedDome(.46,.32,.39,7,3,{
        color:0x334735,surface:finishes.stone,wobble:.23,phase:seed
      }))
    }
  })
}

// Small coin-operated binoculars aimed over the valley, beside the clear central sightline.
export function lookoutScope(b,x,y,z){
  b.withFrame({x,y,z,ry:-.43},()=>{
    b.lathe([[.255,0,.45],[.25,.06],[.16,.115],[.117,.26],[.087,1.08],[.145,1.11],[.14,1.18]],12,steel)
    b.bevelBox(0,1.16,0,.42,.14,.16,steel)
    for(const s of [-1,1])b.bevelBox(s*.18,1.29,0,.066,.31,.159,steel)
    b.withFrame({y:1.39,rx:.13},()=>{
      b.bevelBox(0,0,0,.306,.258,.32,{color:0x578a7e,surface:finishes.iron,bevel:.053})
      b.bevelBox(0,.054,-.169,.064,.022,.022,{...steel,bevel:.004})
      for(const s of [-1,1]){
        b.withFrame({x:s*.074,rx:PI/2},()=>{
          b.lathe([[.043,-.257],[.05,-.242],[.038,-.21],[.04,-.12]],10,steel)
          b.lathe([[.061,.14],[.072,.219],[.07,.249],[.055,.249],[.054,.227]],12,steel)
          b.lathe([[0,-.244],[.043,-.244],[.052,.231],[0,.231]],10,{color:0x175164,surface:finishes.glass})
        })
        b.tube([[s*.128,0,.076],[s*.237,0,.076],[s*.236,-.025,-.183]],.021,6,steel)
      }
    })
  })
}
