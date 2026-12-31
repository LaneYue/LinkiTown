import {Color} from 'three'
import {finishes} from '../render/surface.js'

const {PI,abs,cos,hypot,max,min,sin}=Math
const TAU=PI*2

function makePrng(seed){
  let s=((seed|0)*7919+104729)|0
  return ()=>(((s=(Math.imul(s,1664525)+1013904223)|0)>>>0)/4294967296)
}

const DEFAULT_FOLIAGE=[0x1c4a55,0x245b5e,0x276e64,0x397b68,0x224c4f]
const DEFAULT_HYDRANGEA=[0x6278e8,0x8b6de0,0x55a4e6,0x7c8cf2,0x9c7be6]
const DEFAULT_WILLOW=[0x1c5659,0x246b62,0x2f7d68,0x3b8c6e]

function leafBlade(b,[x,y,z],angle,reach,rise,width,color,grain,motion){
  const dx=cos(angle),dz=sin(angle)
  b.grid(1,motion?2:1,{botanical:3,color,surface:finishes.leaf,doubleSided:true,grain},(u,v,o)=>{
    const side=(u-.5)*width*2.65
    o.x=x+dx*reach*v-dz*side
    o.y=y+rise*v+v*(1-v)*rise*1.9+side*.16
    o.z=z+dz*reach*v+dx*side
    o.ao=.64+.36*v
    o.motion=motion*v
  })
}

// Low, overlapping azalea clusters with darker foliage under the new shoots.
export function buildGroundcover(b,x,y,z,r,seed){
  const rand=makePrng(seed)
  for(let i=0;i<4;i++){
    const a=TAU*(i+rand()*.41)/4,h=r*(.23+rand()*.36)
    const px=x+r*.52*cos(a),pz=z+r*.40*sin(a)
    const color=[0x456633,0x385937,0x546d36,0x2b5439][i]
    b.withFrame({x:px,y:y+h*.34,z:pz,ry:a},()=>{
      b.displacedDome(.61*r,h,.54*r,8,4,{color,surface:finishes.leaf,wobble:.31,aoBottom:.3})
      for(let j=0;j<7;j++){
        const dir=TAU*rand(),dx=cos(dir),dz=sin(dir),tip=r*(.22+.18*rand())
        b.grid(2,3,{color,surface:finishes.leaf,doubleSided:true,fine:true},(u,v,p)=>{
          const side=(u-.5)*r*.19*sin(PI*v),reach=r*(.22+.36*v)
          p.x=dx*reach-dz*side;p.z=dz*reach+dx*side
          p.y=h*.61+tip*v+r*.15*sin(PI*v)-Math.abs(side)*.58
          p.ao=.68+.32*v;p.motion=.16*v
        })
      }
    })
  }
}

function woodFinish(barkColor,rand){
  const color=new Color(barkColor).lerp(new Color(0x54452b),.74)
  return {color:color.toArray(),surface:finishes.bark,grain:rand()}
}

function treeBed(b,seed){
  const rand=makePrng(seed)
  b.lathe([[.78,-.04,.6],[.8,.1,.93],[.76,.14],[.68,.14],[.67,.075,.6]],14,{
    color:0x686d7d,surface:finishes.stone
  })
  b.lathe([[.68,.077],[.22,.13]],14,{color:0x42342c,surface:finishes.stone})
  for(let i=0;i<10;i++){
    const a=i*2.4+rand()*.25
    const r=.31+rand()*.24
    const root=[r*cos(a),.09,r*sin(a)]
    const grain=rand()
    for(let j=0;j<6;j++){
      leafBlade(b,root,a+j*2.4,.08+rand()*.12,.1+rand()*.23,.028+rand()*.024,
        j%2?0x396753:0x619255,grain,.015)
    }
    const d=.87+rand()*.42
    leafBlade(b,[d*cos(a),.028,d*sin(a)],a+grain*TAU,.12,.009,.036,
      i%3?0x85683b:0x54603c,grain,0)
  }
}

function leafTone(colors,rand){
  const base=new Color(colors[Math.floor(rand()*colors.length)])
  const green=new Color().setHSL(.218+rand()*.106,.3+rand()*.12,.345+rand()*.115).convertSRGBToLinear()
  return base.lerp(green,.72).toArray()
}

// A small shaded heart keeps the crown visible when the cutout sprays drop out of the shadow pass.
function crown(b,[x,y,z],radius,height,angle,colors,rand,compact,wood){
  b.withFrame({x,y:y+height*.31,z,ry:angle,rz:(rand()-.5)*.38},()=>{
    b.displacedDome(radius*.6,height*.56,radius*.54,compact?6:8,compact?3:4,{
      color:leafTone(colors,rand),surface:finishes.leaf,
      phase:angle,wobble:.26,aoBottom:.38,aoTop:.74,motion:.28
    })
  })
  const main=compact?4:7
  const count=compact?6:14
  for(let i=0;i<count;i++){
    const outer=i>=main
    const a=angle+i*2.4+rand()*.56
    const dx=cos(a),dz=sin(a)
    const upright=i<2
    const reach=radius*(upright?.22+rand()*.26:.82+rand()*.44)
    const rise=height*(upright?1.42+rand()*.39:outer?-.83-rand()*.88:.69+rand()*.66)
    const width=radius*(outer?.91+rand()*.46:1.12+rand()*.39)
    const tilt=(rand()-.5)*.82
    const grain=rand()
    if(!compact&&i>=2&&i<5){
      b.tube([[x,y,z],[x+dx*reach*.63,y+height*.23+rise*.5,z+dz*reach*.63]],
        [radius*.037,radius*.006],3,{...wood,grain,motionProfile:[.18,.4],fine:true})
    }
    b.grid(2,outer&&!compact?2:1,{
      botanical:4,canopy:!outer,color:leafTone(colors,rand),surface:finishes.leaf,grain,doubleSided:true
    },(u,v,o)=>{
      const side=(u-.5)*width
      const arch=4*v*(1-v)
      const out=reach*(v+(outer?.33:.16)*arch)-side*side*.25/radius
      o.x=x+dx*out-dz*side
      o.z=z+dz*out+dx*side
      o.y=y+height*(outer?.47+arch*.15:arch*.29)+rise*v+tilt*side-abs(side)*.34
      o.ao=.58+.42*v
      o.motion=.18+.44*v
    })
    if(outer&&!compact&&i%2===1){
      b.grid(1,2,{botanical:4,color:colors[i%colors.length],surface:finishes.leaf,grain,doubleSided:true},(u,v,o)=>{
        const side=(u-.5)*radius*.62
        const out=reach*(.58+v*.29)
        o.x=x+dx*out-dz*side
        o.z=z+dz*out+dx*side
        o.y=y+height*(.21-v*(.89+grain*.63))+side*tilt
        o.ao=.63+.26*v
        o.motion=.37+.35*v
      })
    }
  }
}

export function buildOrganicTree(b,x,y,z,{
  height=4.2,
  seed=1,
  trunkRadius=.145,
  barkColor=0x4f3641,
  foliageColors=DEFAULT_FOLIAGE,
  compact=false,
  planted=false,
  leanX=0,
  leanZ=0,
  wallZ=Infinity
}={}){
  const rand=makePrng(seed)
  const h=height,r=trunkRadius
  const bendX=leanX+(rand()-.5)*.22,bendZ=Math.min(leanZ+(rand()-.5)*.22,wallZ-.52)
  const offset=rand()*TAU
  const wood=woodFinish(barkColor,rand)

  // Only shorten the clusters growing toward a wall in this tree's local +Z.
  function grow(at,width,rise,angle){
    const depth=(wallZ-at[2])/(1.5*width)
    if(depth>=1)return crown(b,at,width,rise,angle,foliageColors,rand,compact,wood)
    b.withFrame({z:at[2],sz:depth},()=>{
      crown(b,[at[0],at[1],0],width,rise,angle,foliageColors,rand,compact,wood)
    })
  }

  b.withFrame({x,y,z,anchorCell:true},()=>{
    if(planted)treeBed(b,seed)
    const tip=[bendX,h*.79,bendZ]
    const trunk=[
      [0,-.06,0],
      [-cos(offset)*r*.36,h*.08,-sin(offset)*r*.36],
      [bendX*.19,h*.21,bendZ*.21],
      [bendX*.48+cos(offset)*r*.84,h*.33,bendZ*.48+sin(offset)*r*.84],
      [bendX*.65+cos(offset)*r*.47,h*.42,bendZ*.65+sin(offset)*r*.47],
      [bendX*.82,h*.53,bendZ*.82],
      [bendX-sin(offset)*r*.68,h*.67,bendZ+cos(offset)*r*.68],
      tip
    ]
    b.tube(trunk,[r*1.72,r*1.14,r*.97,r*.84,r*.72,r*.61,r*.37,r*.14],compact?5:8,{
      ...wood,ribAmp:.15,ribFreq:4,
      aoProfile:[.53,.71,.81,.87,.91,.94,.85,.77],motionProfile:[0,.01,.02,.04,.06,.08,.12,.18]
    })
    grow(tip,h*.24,h*.163,offset)

    // Fork at the actual elbow of each bough. Branch tips stay inside their crowns at both LODs.
    const count=compact?2:3
    for(let i=0;i<count;i++){
      const a=offset+i*TAU/count+(rand()-.5)*.48
      const reach=h*(.18+rand()*.063)
      const start=trunk[i+3]
      const elbow=[start[0]+cos(a+.23)*reach*.52,start[1]+h*.13,start[2]+sin(a+.23)*reach*.52]
      const end=[bendX+cos(a)*reach,h*(.59+i*.081+rand()*.052),bendZ+sin(a)*reach]
      const fork=[elbow[0]+cos(a-.88)*reach*.75,end[1]-h*.09,elbow[2]+sin(a-.88)*reach*.75]
      elbow[2]=Math.min(elbow[2],wallZ-.26)
      end[2]=Math.min(end[2],wallZ-.69)
      fork[2]=Math.min(fork[2],wallZ-.53)
      b.tube([start,elbow,end],[r*.61,r*.39,r*.15],compact?3:5,{
        ...wood,aoProfile:[.7,.88,.8],motionProfile:[.05,.11,.23]
      })
      b.tube([elbow,fork],[r*.32,r*.12],compact?3:4,{...wood,motionProfile:[.11,.23]})
      grow(end,h*(.21+rand()*.04),h*.15,a)
      grow(fork,h*(.15+rand()*.04),h*.106,a-.88)
    }
  })
}

export function buildWeepingWillow(b,x,y,z,{
  leanZ=0,
  seed=1,
  barkColor=0x4b3b3c,
  planterColor=0x3b4557,
  foliageColors=DEFAULT_WILLOW
}={}){
  const rand=makePrng(seed)
  b.withFrame({x,y,z,anchorCell:true},()=>{
    b.lathe([
      [.48,0,.64],
      [.46,.28,.88],
      [.49,.31,.98],
      [.47,.34,1],
      [.36,.34,.82],
      [.34,.22,.56]
    ],10,{color:planterColor,surface:finishes.stone})

    const lx=(rand()-.5)*.28,lz=leanZ*.82,offset=rand()*TAU
    const fork=[lx,2.42,lz],top=[lx+.13,3.31,lz+.08]
    const wood=woodFinish(barkColor,rand)
    b.tube([
      [0,.18,0],
      [lx*.25-.08,.92,lz*.18],
      [lx*.62+.13,1.82,lz*.52],
      fork,top
    ],[.21,.15,.12,.09,.046],7,{
      ...wood,ribAmp:.14,ribFreq:5,
      aoProfile:[.6,.78,.88,.92,.8],motionProfile:[0,.02,.07,.14,.24]
    })
    crown(b,top,.98,.57,offset,foliageColors,rand,false,wood)
    for(let i=0;i<4;i++){
      const a=offset+i*PI*.5+rand()*.32
      const reach=.79+rand()*.24
      const end=[lx+cos(a)*reach,2.91+rand()*.29,lz+sin(a)*reach+leanZ*.18]
      const elbow=[lx+cos(a-.24)*.49,end[1]+.16,lz+sin(a-.24)*.49]
      b.tube([fork,elbow,end],[.071,.048,.022],4,{...wood,motionProfile:[.14,.2,.26]})
      crown(b,end,.87,.46,a,foliageColors,rand,false,wood)

      // Retain two slender stems per bough in water reflections.
      for(let j=0;j<8;j++){
        const angle=a+(j-3.5)*.42+rand()*.37
        const dx=cos(angle),dz=sin(angle),grain=rand()
        const length=1.12+rand()*1.51
        const width=length*(.147+rand()*.084)
        const reach=.39+rand()*.63
        const turn=rand()*PI
        if(j===2||j===5){
          b.tube([end,[end[0]+dx*reach*.93,end[1]-length*.41,end[2]+dz*reach*.93],
            [end[0]+dx*reach,end[1]-length*.85+.11,end[2]+dz*reach]],
            [.015,.009,.003],3,{color:foliageColors[0],surface:finishes.leaf,grain,motionProfile:[.2,.4,.8]})
        }
        b.grid(1,5,{
          botanical:5,canopy:j%3===1,color:leafTone(foliageColors,rand),surface:finishes.leaf,
          grain,doubleSided:true,fine:true
        },(u,v,o)=>{
          const out=reach*sin(.19+v*PI*.58)+.08*sin(v*8+grain*TAU)
          const twist=angle+turn+.84*v
          const side=(u-.5)*width
          o.x=end[0]+dx*out-sin(twist)*side
          o.y=end[1]+.11-length*v
          o.z=end[2]+dz*out+cos(twist)*side
          o.ao=.58+.42*v
          o.motion=.2+.8*v*v
        })
      }
    }
  })
}

// Round flower heads have a solid core for shadows and small, curved sprays for close views.
function hydrangeaHead(b,rand,color){
  const grain=rand()
  const flower={surface:finishes.flower,color,grain,motion:.24}
  b.displacedDome(.65,.62,.65,5,2,{...flower,phase:grain*TAU,wobble:.12,aoTop:.64})
  for(let i=0;i<5;i++){
    const top=i===4,azimuth=i*PI/2+grain*TAU
    const tilt=top?PI/2:.17+rand()*.28
    const dx=sin(azimuth),dz=cos(azimuth)
    b.grid(3,3,{...flower,botanical:2},(u,v,o)=>{
      const x=(u-.5)*1.85,y=(v-.5)*1.82
      const depth=(top?1:.93)-.54*(x*x+y*y)
      const out=depth*cos(tilt)-y*sin(tilt)
      o.x=dx*out+dz*x
      o.z=dz*out-dx*x
      o.y=depth*sin(tilt)+y*cos(tilt)
      o.ao=top?1:.62+.36*v
    })
  }
}

export function buildHydrangeaBush(b,x,y,z,{
  radius=.68,
  seed=1,
  planted=false,
  foliageColors=DEFAULT_FOLIAGE,
  flowerColors=DEFAULT_HYDRANGEA
}={}){
  const rand=makePrng(seed)
  const phase=rand()*TAU
  b.withFrame({x,y,z,ry:phase,sx:radius,sy:radius,sz:radius,anchorCell:true},()=>{
    if(planted)b.lathe([[.62,-.08,.58],[.67,.13,.86],[.6,.15,1],[.56,.1,.6]],12,{
      color:0x54545d,surface:finishes.stone
    })
    b.withFrame({y:.23},()=>b.displacedDome(.5,.29,.5,7,3,{
      color:0x183a38,surface:finishes.leaf,wobble:.2,phase,aoBottom:.42,motion:.12
    }))
    const count=5+seed%3
    for(let i=0;i<count;i++){
      const a=i*TAU/(count-1)+rand()*.24
      const d=i===0 ? .10 : .34+rand()*.26
      const h=i===0 ? .80 : .4+rand()*.27
      const s=.18+rand()*.108
      b.withFrame({x:d*sin(a),y:h,z:d*cos(a),ry:a},()=>{
        b.tube([[0,-.46,-d*.54],[0,.1,0]],[.022,.014],3,{color:foliageColors[0],surface:finishes.leaf})
        b.withFrame({y:.13,sx:s,sy:s,sz:s,rx:i===0?0:.45},()=>{
          hydrangeaHead(b,rand,flowerColors[(seed+i)%flowerColors.length])
        })
      })
    }
    // Stagger two rings, leaving gaps in the outline rather than a single mound.
    for(let i=0;i<22;i++){
      const a=i*2.4+rand()*.38
      const outer=i%2
      const length=outer ? .77+rand()*.28 : .42+rand()*.3
      const width=.76+rand()*.42
      const rise=outer ? -.19+rand()*.26 : .41+rand()*.28
      const roll=(rand()-.5)*.62
      b.grid(2,2,{
        botanical:1,surface:finishes.leaf,color:leafTone(foliageColors,rand),doubleSided:true
      },(u,v,o)=>{
        const side=(u-.5)*width
        const reach=.08+length*v-.22*side*side
        o.x=cos(a)*reach-sin(a)*side
        o.z=sin(a)*reach+cos(a)*side
        o.y=.22+rise*v+.16*sin(v*PI)+roll*side-.15*abs(side)
        o.motion=.06+.37*v
        o.ao=.57+.43*v
      })
    }
  })
}

// Nodal bamboo stalk (竹) with subtle culm rings + arched wind-swaying bamboo leaf sprays.
export function buildBambooCulm(b,x,y,z,{
  height=4.4,
  seed=1,
  stalkColor=0x2f6c50,
  foliageColors=DEFAULT_FOLIAGE
}={}){
  const rand=makePrng(seed)
  const bendX=(rand()-.5)*.42
  const bendZ=(rand()-.5)*.42
  const segs=6
  const pts=[],radii=[],aos=[],mots=[]
  for(let i=0;i<=segs;i++){
    const t=i/segs
    const arch=t*t
    pts.push([bendX*arch,t*height,bendZ*arch])
    // Slight node bulge every segment
    radii.push((.068-.032*t)*(i>0&&i<segs?1.08:1))
    aos.push(.62+.38*t)
    mots.push(.42*t*t)
  }
  b.withFrame({x,y,z,anchorCell:true},()=>{
    b.tube(pts,radii,6,{
      color:stalkColor,
      surface:finishes.leaf,
      aoProfile:aos,
      motionProfile:mots,
      capTop:true
    })
    // 3 arched lance leaf fans near top (fine LOD)
    for(let k=0;k<3;k++){
      const t=.64+k*.15
      const a=k*2.15+rand()*.8
      const ox=bendX*t*t,oy=t*height,oz=bendZ*t*t
      const len=.62+rand()*.28
      const width=.18+rand()*.06
      const col=foliageColors[(k+seed)%foliageColors.length]
      b.grid(2,3,{
        color:col,
        surface:finishes.leaf,
        doubleSided:true,
        fine:true
      },(u,v,o)=>{
        const along=v*len
        const droop=-v*v*.26*len+.12*sin(v*PI)*len
        const w=sin(v*PI)*width*(u-.5)*2
        const ca=cos(a),sa=sin(a)
        o.x=ox+ca*along-sa*w
        o.y=oy+droop
        o.z=oz+sa*along+ca*w
        o.ao=.72+.28*v
        o.motion=.35+.55*v
      })
    }
  })
}

// Traditional carved Japanese stone tōrō lantern (石灯笼) with lathe shaft,
// lotus platform, firebox, curved sweeping eaves roof (kasa), and hōju finial.
export function buildStoneLantern(b,x,y,z,{
  scale=1,
  stoneDark=0x262e3f,
  stoneMid=0x3b4557,
  stoneLight=0x536076,
  bulbColor=0xffda8e
}={}){
  b.withFrame({x,y,z,sx:scale,sy:scale,sz:scale,anchorCell:true},()=>{
    // Beveled octagonal foundation plinth (kiso)
    b.lathe([
      [.40,0,.58],
      [.38,.18,.82],
      [.32,.24,.96],
      [.20,.26,.88]
    ],8,{color:stoneDark,surface:finishes.stone})

    // Tapered carved pillar (sao) with central decorative collar (fushi)
    b.lathe([
      [.17,.24,.76],
      [.14,.48,.88],
      [.165,.54,.96],
      [.14,.60,.88],
      [.135,.96,.92],
      [.18,1.08,.86]
    ],10,{color:stoneMid,surface:finishes.stone})

    // Flared lotus platform (chūdai)
    b.lathe([
      [.18,1.08,.76],
      [.29,1.16,.90],
      [.33,1.24,1],
      [.26,1.26,.90]
    ],6,{color:stoneLight,surface:finishes.stone,capTop:true})

    // Carved stone firebox (hibukuro): 4 beveled corner mullions + warm glowing core
    for(const sx of [-.14,.14]){
      for(const sz of [-.14,.14]){
        b.bevelBox(sx,1.44,sz,.07,.34,.07,{
          color:stoneDark,surface:finishes.stone,bevel:.014,aoBottom:.74,aoTop:.94,fine:true
        })
      }
    }
    b.bevelBox(0,1.44,0,.22,.26,.22,{
      color:bulbColor,surface:finishes.bulb,bevel:.025,aoBottom:1,aoTop:1
    })

    // Sweeping curved 4-sided eave roof (kasa) with gently upturned corners
    b.grid(8,3,{color:stoneMid,surface:finishes.stone,wrapU:true},(u,v,o)=>{
      const a=u*TAU+PI/4
      const corner=1/max(abs(cos(a)),abs(sin(a)))
      const rBase=.44*corner
      const r=rBase*(1-v*.72)
      const upturn=(1-v)*(1-v)*.055*(corner-1)
      o.x=sin(a)*r
      o.y=1.62+v*.24+upturn
      o.z=cos(a)*r
      o.ao=.72+.28*v
    })
    // Roof underside (dark overhang AO)
    b.grid(8,1,{color:stoneDark,surface:finishes.stone,wrapU:true,flip:true},(u,v,o)=>{
      const a=u*TAU+PI/4
      const corner=1/max(abs(cos(a)),abs(sin(a)))
      const r=(.44*(1-v)+.18*v)*corner
      o.x=sin(a)*r;o.y=1.62;o.z=cos(a)*r;o.ao=.52
    })

    // Lotus-bud finial (hōju) on top
    b.lathe([
      [.13,1.84,.88],
      [.15,1.89,.96],
      [.10,1.95,.98],
      [.06,2.02,1],
      [0,2.08,1]
    ],8,{color:stoneLight,surface:finishes.stone,fine:true})
  })
}

// Sculpted Kamakura / Inari Vermilion Torii Gate (鳥居) with lathe stone bases,
// inward-canting tapered pillars, mortised nuki beam, and sweeping upturned kasagi lintel.
export function buildToriiGate(b,x,y,z,{
  halfSpan=2.15,
  pillarH=3.75,
  vermilion=0xd44638,
  ink=0x182541,
  gold=0xe8bc66
}={}){
  b.withFrame({x,y,z,anchorCell:true},()=>{
    for(const s of [-1,1]){
      const px=s*halfSpan
      const cant=-s*.09 // subtle authentic inward lean (korobi)
      // Carved stone kamebara plinth (lathe)
      b.withFrame({x:px,y:0,z:0},()=>{
        b.lathe([
          [.29,-.04,.55],
          [.27,.22,.82],
          [.24,.38,.94],
          [.20,.46,.88]
        ],12,{color:ink,surface:finishes.stone,capTop:true})
      })
      // Tapered inward-canting vermilion pillar
      b.tube([
        [px,.38,0],
        [px+cant*.35,pillarH*.38,0],
        [px+cant*.72,pillarH*.72,0],
        [px+cant,pillarH+.10,0]
      ],[.175,.162,.150,.138],12,{
        color:vermilion,
        surface:finishes.lacquer,
        aoProfile:[.74,.92,.96,.84],
        capTop:true
      })
      // Dark top collar ring (daiwa)
      b.withFrame({x:px+cant,y:pillarH-.06,z:0},()=>{
        b.lathe([
          [.155,0,.74],
          [.195,.05,.92],
          [.195,.12,.94],
          [.155,.16,.80]
        ],12,{color:ink,surface:finishes.lacquer,fine:true})
      })
      // Beveled kusabi wedges clamping the nuki beam
      b.bevelBox(px+cant*.82,pillarH-.62,0,.34,.30,.28,{
        color:ink,surface:finishes.lacquer,bevel:.025,aoBottom:.74,aoTop:.94,fine:true
      })
    }

    // Lower mortised nuki tie beam
    b.bevelBox(0,pillarH-.62,0,halfSpan*2+.92,.23,.21,{
      color:vermilion,surface:finishes.lacquer,bevel:.026,aoBottom:.78,aoTop:.98
    })

    // Framed central gakuzuka shrine tablet
    b.bevelBox(0,pillarH-.28,0,.40,.56,.18,{
      color:ink,surface:finishes.lacquer,bevel:.022,aoBottom:.8,aoTop:.96
    })
    b.bevelBox(0,pillarH-.28,0,.28,.42,.21,{
      color:gold,surface:finishes.iron,bevel:.014,aoBottom:.92,aoTop:1,fine:true
    })

    // Sweeping upturned double-layer kasagi & dark cap lintel (continuous curved profile)
    const spanW=halfSpan*2+1.65
    const halfW=spanW/2
    const kasagiY=t=>{
      const nx=t*2-1
      const tip=Math.pow(abs(nx),3.2)*.26
      return [nx*halfW,pillarH+.10+tip]
    }
    b.arch({
      axis:'x',
      span:spanW,
      width:.34,
      thickness:.24,
      segs:14,
      profileAt:kasagiY,
      color:vermilion,
      surface:finishes.lacquer,
      aoBottom:.68,
      aoTop:.98
    })
    // Dark copper/lacquer upper cap hugging the kasagi curve
    const capSpan=spanW+.24
    const capHalf=capSpan/2
    b.arch({
      axis:'x',
      span:capSpan,
      width:.42,
      thickness:.11,
      segs:14,
      profileAt:t=>{
        const nx=t*2-1
        const tip=Math.pow(abs(nx),3.2)*.28
        return [nx*capHalf,pillarH+.27+tip]
      },
      color:ink,
      surface:finishes.lacquer,
      aoBottom:.78,
      aoTop:1
    })
  })
}

// Carved Kamakura stone water basin (つくばい) + bamboo water spout (筧)
export function buildTsukubaiBasin(b,x,y,z,{
  stoneDark=0x262e3f,
  waterColor=0x265475,
  bambooGreen=0x2f6c50,
  bambooBright=0x42865f
}={}){
  b.withFrame({x,y,z,anchorCell:true},()=>{
    // Carved rounded stone boulder basin (lathe with recessed inner rim)
    b.lathe([
      [.44,0,.55],
      [.58,.24,.82],
      [.60,.52,.94],
      [.54,.74,1],
      [.44,.78,.95],
      [.41,.70,.72]
    ],12,{color:stoneDark,surface:finishes.stone})
    // Still water surface inside basin
    b.lathe([
      [.42,.73,.92],
      [0,.73,1]
    ],12,{color:waterColor,surface:finishes.lacquer})
    // Bamboo upright + spout
    b.tube([[0,0,-.62],[0,.55,-.62],[0,1.22,-.60]],[.058,.055,.052],7,{
      color:bambooGreen,surface:finishes.leaf,aoProfile:[.64,.88,.96],capTop:true
    })
    b.tube([[0,1.12,-.58],[0,1.06,-.24],[0,1.00,.02]],[.042,.040,.036],6,{
      color:bambooBright,surface:finishes.leaf,aoProfile:[.82,.94,1],capTop:true,fine:true
    })
  })
}

// Continuous undulating Tsukimi Mountain (月见山) horizon ridge mesh replacing rigid domes.
export function buildTsukimiMountains(b,{
  hillY=4.2,
  minX=-235,
  maxX=245,
  nearZ=-64,
  farZ=-215,
  uSegs=52,
  vSegs=14
}={}){
  const spanX=maxX-minX
  const spanZ=nearZ-farZ // positive depth going north
  const heightAt=(x,z)=>{
    const depth=max(0,nearZ-z)
    const t=min(1,depth/spanZ)
    // Smooth foot rise starting at nearZ -> twin ridges -> soft outer fade near farZ
    const foot=t*t*(3-2*t)
    const ridge1=sin(x*.023+.4)*5.5+cos(x*.047-1.1)*3.2+sin(x*.091+z*.035)*2.1
    const ridge2=sin((x+24)*.017-z*.028)*7.2+cos(x*.036+z*.022)*4.4
    const peakEnv=sin(min(1,t*1.12)*PI*.88)
    const valleyDip=1-.18*Math.exp(-((x-18)*(x-18))/(95*95))
    return hillY-.35+foot*(14.5+ridge1+ridge2*t)*peakEnv*valleyDip+max(0,ridge1*.25)*t
  }

  // Palette ramp from dark forest foot to misty blue-indigo ridge crests
  const footCol=[0x13/255,0x22/255,0x3b/255].map(c=>Math.pow(c,2.2))
  const midCol=[0x17/255,0x2c/255,0x45/255].map(c=>Math.pow(c,2.2))
  const crestCol=[0x1b/255,0x34/255,0x4f/255].map(c=>Math.pow(c,2.2))

  // u goes minX -> maxX (+X), v goes nearZ -> farZ (-Z) => du x dv = (+X) x (-Z) = +Y (UPWARD!)
  b.grid(uSegs,vSegs,{
    surface:finishes.leaf,
    cellKey:'horizon:mountains',
    grain:.37
  },(u,v,o)=>{
    const x=minX+u*spanX
    const z=nearZ-v*spanZ
    const y=heightAt(x,z)
    const elevT=min(1,max(0,(y-hillY)/26))
    const col=[0,0,0]
    for(let k=0;k<3;k++){
      const a=elevT<.5?footCol[k]+(midCol[k]-footCol[k])*(elevT*2):midCol[k]+(crestCol[k]-midCol[k])*((elevT-.5)*2)
      col[k]=a
    }
    o.x=x;o.y=y;o.z=z
    o.color=col
    o.ao=.68+.32*elevT
  })

  return {heightAt}
}
