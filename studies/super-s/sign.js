import * as T from 'three'
import {parts,paint} from './parts.js'

// Outlines in local metres. The two letter returns and the inset face are solid.
function lettering(){
  function path(ops){
    const s=new T.Shape()
    for(const [op,...p] of ops)s[op](...p)
    return s
  }
  const M='moveTo',L='lineTo',Q='quadraticCurveTo',B='bezierCurveTo'
  const bar=path([[M,.03,.53],[L,1.28,.53],[L,1.28,.76],[L,.03,.76],[L,.03,.53]])
  const su=path([[M,.16,1.18],[L,1.08,1.18],[L,1.17,1.1],[Q,1.07,.79,.87,.56],[Q,1.13,.35,1.36,.12],[L,1.18,-.042],[Q,.98,.2,.72,.39],[Q,.47,.14,.14,-.02],[L,0,.16],[Q,.63,.47,.86,.97],[L,.16,.97],[L,.16,1.18]])
  const ha1=path([[M,.365,1.11],[L,.595,1.06],[Q,.5,.396,.18,.025],[L,-.03,.167],[Q,.284,.51,.365,1.11]])
  const ha2=path([[M,.752,1.04],[L,.958,1.129],[Q,1.265,.695,1.42,.187],[L,1.186,.071],[Q,1.052,.62,.752,1.04]])
  const maru=new T.Shape()
  maru.absarc(1.25,1.245,.175,0,Math.PI*2,false)
  const hole=new T.Path()
  hole.absarc(1.25,1.245,.08,0,Math.PI*2,true)
  maru.holes.push(hole)
  const S=path([[M,1.125,1.2],[B,.938,1.31,.78,1.36,.55,1.349],[B,.215,1.337,.012,1.155,.012,.935],[B,.012,.716,.178,.604,.48,.513],[B,.77,.421,.86,.39,.86,.303],[B,.86,.137,.426,.111,.121,.315],[L,.002,.09],[B,.38,-.157,1.172,-.15,1.172,.323],[B,1.172,.566,.997,.664,.687,.76],[B,.425,.834,.328,.874,.328,.955],[B,.328,1.116,.682,1.145,1.016,.976],[L,1.125,1.2]])
  return [[su,1.36],[bar,3.04],[ha1,4.67],[ha2,4.67],[maru,4.67],[bar,6.4],[S,8.08]]
}

export function addSign(parent){
  const {box,mesh,mat}=parts(parent)
  const casing=mat(0x612837,{roughness:.47,metalness:.18})
  const edge=mat(0xfff9ee,{roughness:.48})
  const red=mat(0xc42b3c,{roughness:.38,emissive:0x520418,emissiveIntensity:.29})
  for(const [shape,x] of lettering()){
    for(const [d,b,z,m] of [[.102,.036,1.91,casing],[.026,.034,2.022,edge],[.014,.003,2.09,red]]){
      const geo=new T.ExtrudeGeometry(shape,{curveSegments:12,depth:d,bevelThickness:b,bevelSize:b,bevelSegments:3})
      const letter=mesh(geo,x,5.88,z,m)
      letter.scale.x=1.05
    }
  }
  const hours=paint(512,438,(c,w,h)=>{
    c.fillStyle='#ad2433';c.fillRect(0,0,w,h)
    c.strokeStyle='#fff2de';c.lineWidth=7;c.strokeRect(6,6,w-12,h-12)
    c.fillStyle='#fff9ed';c.textAlign='center';c.textBaseline='middle'
    c.font='900 148px "Yu Gothic","Microsoft YaHei",sans-serif'
    c.fillText('24時間',256,121,455)
    c.font='900 184px "Yu Gothic","Microsoft YaHei",sans-serif'
    c.fillText('営 業',256,320,447)
  })
  box(.09,6.485,1.988,1.76,1.5,.165,casing)
  mesh(new T.PlaneGeometry(1.76,1.5),.09,6.485,2.080,mat(0xffffff,{map:hours,emissiveMap:hours,emissive:0xffffff,emissiveIntensity:.43}))
  const lamp=mat(0xf6faff,{emissive:0xd7eaff,emissiveIntensity:4})
  for(const x of [1.37,4.72,8.08]){
    box(x,5.33,2.625,.29,.06,.19,0x424e60)
    box(x,5.4,2.625,.117,.137,.103,0x283247)
    box(x,5.49,2.62,.286,.101,.19,0x20293b,[.49,0,0])
    box(x,5.525,2.58,.246,.071,.168,lamp,[.49,0,0])
    for(const d of [-1,1])box(x+d*.15,5.455,2.616,.018,.143,.044,0x475266)
  }
}
