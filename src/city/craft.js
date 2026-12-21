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

// Organic tree with root-flared curved trunk, forked boughs, layered canopy cushions,
// and outer foliage tufts placed in the `fine` LOD bucket with rain-breeze motion.
export function buildOrganicTree(b,x,y,z,{
  height=4.2,
  seed=1,
  trunkRadius=.145,
  barkColor=0x4f3641,
  foliageColors=DEFAULT_FOLIAGE,
  compact=false,
  leanX=0,
  leanZ=0
}={}){
  const rand=makePrng(seed)
  const h=height
  const r0=trunkRadius
  const bendX=leanX+(rand()-.5)*.22
  const bendZ=leanZ+(rand()-.5)*.22
  const crownBase=h*.54
  const trunkTop=h*.76

  b.withFrame({x,y,z,anchorCell:true},()=>{
    // Flared gently-curved trunk
    const trunkPts=[
      [0,-.06,0],
      [bendX*.16,h*.14,bendZ*.16],
      [bendX*.48,h*.36,bendZ*.48],
      [bendX*.82,crownBase,bendZ*.82],
      [bendX,trunkTop,bendZ]
    ]
    const trunkRadii=[r0*1.58,r0*1.12,r0*.92,r0*.76,r0*.52]
    b.tube(trunkPts,trunkRadii,compact?6:8,{
      color:barkColor,
      surface:finishes.wood,
      ribAmp:.11,
      ribFreq:5,
      aoProfile:[.58,.76,.88,.94,.86],
      motionProfile:[0,.01,.04,.08,.12],
      capTop:true
    })

    // Primary forked ascending boughs
    const limbCount=compact?2:3
    const limbOffset=rand()*TAU
    for(let i=0;i<limbCount;i++){
      const a=limbOffset+(i/limbCount)*TAU+(rand()-.5)*.45
      const reach=h*(.20+rand()*.09)
      const startY=crownBase*(.86+rand()*.16)
      const endY=h*(.76+rand()*.14)
      const lx=cos(a)*reach,lz=sin(a)*reach
      b.tube([
        [bendX*.72,startY,bendZ*.72],
        [bendX*.85+lx*.55,(startY+endY)*.54,bendZ*.85+lz*.55],
        [bendX+lx,endY,bendZ+lz]
      ],[r0*.52,r0*.34,r0*.16],5,{
        color:barkColor,
        surface:finishes.wood,
        aoProfile:[.74,.84,.88],
        motionProfile:[.06,.14,.26],
        capTop:true
      })
    }

    // Core layered canopy cushions (far LOD)
    const coreCount=compact?3:5
    const spread=h*(compact?.24:.28)
    for(let i=0;i<coreCount;i++){
      const isCrown=i===0
      const a=i*2.39996+rand()*.5
      const dist=isCrown?0:spread*(.48+rand()*.44)
      const cx=bendX+cos(a)*dist
      const cz=bendZ+sin(a)*dist
      const cy=isCrown?h*.89:h*(.72+rand()*.18)-dist*.18
      const rx=(isCrown?h*.25:h*.21)*(.88+rand()*.24)
      const ry=rx*(.72+rand()*.24)
      const rz=rx*(.88+rand()*.24)
      b.withFrame({x:cx,y:cy,z:cz,ry:a},()=>{
        b.displacedDome(rx,ry,rz,compact?7:9,compact?4:5,{
          color:foliageColors[(i+seed)%foliageColors.length],
          surface:finishes.leaf,
          wobble:.17,
          phase:rand()*TAU,
          aoBottom:.52,
          aoTop:1,
          motion:.28+rand()*.18,
          fine:false
        })
      })
    }

    // Outer organic leaf tufts (fine LOD — dropped at distance & in mirrors)
    const tuftCount=compact?4:8
    for(let i=0;i<tuftCount;i++){
      const a=i*2.39996+1.1+rand()*.4
      const dist=spread*(.78+rand()*.42)
      const tx=bendX+cos(a)*dist
      const tz=bendZ+sin(a)*dist
      const ty=h*(.66+rand()*.26)-dist*.14
      const s=h*(.11+rand()*.06)
      b.withFrame({x:tx,y:ty,z:tz,rx:(rand()-.5)*.4,ry:a,rz:(rand()-.5)*.4},()=>{
        b.displacedDome(s*1.15,s*.72,s,6,3,{
          color:foliageColors[(i+seed+2)%foliageColors.length],
          surface:finishes.leaf,
          wobble:.20,
          phase:rand()*TAU,
          aoBottom:.62,
          aoTop:1,
          motion:.48+rand()*.34,
          fine:true
        })
      })
    }
  })
}

// Weeping willow with carved stone planter collar, leaning gnarled trunk,
// soft canopy crown, and animated hanging frond ribbons over the water.
export function buildWeepingWillow(b,x,y,z,{
  leanZ=0,
  seed=1,
  barkColor=0x4b3b3c,
  planterColor=0x3b4557,
  foliageColors=DEFAULT_WILLOW
}={}){
  const rand=makePrng(seed)

  b.withFrame({x,y,z,anchorCell:true},()=>{
    // Beveled stone planter collar (lathe)
    b.lathe([
      [.48,0,.64],
      [.46,.28,.88],
      [.49,.31,.98],
      [.47,.34,1],
      [.36,.34,.82],
      [.34,.22,.56]
    ],10,{
      color:planterColor,
      surface:finishes.stone
    })

    // Leaning gnarled trunk
    const lx=leanZ===0?(rand()-.5)*.28:(rand()-.5)*.18
    const lz=leanZ*.82
    b.tube([
      [0,.18,0],
      [lx*.25,.92,lz*.18],
      [lx*.62,1.82,lz*.52],
      [lx,2.78,lz]
    ],[.19,.15,.12,.09],7,{
      color:barkColor,
      surface:finishes.wood,
      ribAmp:.14,
      ribFreq:5,
      aoProfile:[.60,.78,.88,.92],
      motionProfile:[0,.02,.07,.14],
      capTop:true
    })

    const crownX=lx,crownY=3.02,crownZ=lz
    // 3 arched main willow boughs
    for(let i=0;i<3;i++){
      const a=(i/3)*TAU+rand()*.5
      const rx=cos(a)*.85,rz=sin(a)*.85+leanZ*.35
      b.tube([
        [crownX,2.55,crownZ],
        [crownX+rx*.55,3.08,crownZ+rz*.55],
        [crownX+rx,2.92,crownZ+rz]
      ],[.075,.052,.03],5,{
        color:barkColor,
        surface:finishes.wood,
        aoProfile:[.74,.86,.9],
        motionProfile:[.12,.22,.32],
        capTop:true
      })
    }

    // Soft upper willow crown cushions (far LOD)
    for(let i=0;i<5;i++){
      const a=(i/5)*TAU+rand()*.4
      const r=i===0?0:.52+rand()*.45
      const cx=crownX+cos(a)*r
      const cz=crownZ+sin(a)*r
      const cy=crownY+(i===0?.32:(rand()-.35)*.38)
      const sr=.56+rand()*.24
      b.withFrame({x:cx,y:cy,z:cz,ry:a},()=>{
        b.displacedDome(sr*1.12,sr*.62,sr*1.12,8,4,{
          color:foliageColors[(i+seed)%foliageColors.length],
          surface:finishes.leaf,
          wobble:.16,
          phase:rand()*TAU,
          aoBottom:.54,
          aoTop:1,
          motion:.26+rand()*.16,
          fine:false
        })
      })
    }

    // Graceful curved drooping willow fronds (fine LOD, double-sided ribbons with strong tip sway)
    const frondCount=16
    for(let i=0;i<frondCount;i++){
      const a=(i/frondCount)*TAU+rand()*.28
      const r=.48+rand()*.96
      const fx=crownX+cos(a)*r
      const fz=crownZ+sin(a)*r
      const fy=crownY+.18+(rand()-.4)*.36
      const len=1.55+rand()*1.18
      const outDrape=.18+rand()*.24
      const w=.055+rand()*.03
      const col=foliageColors[(i+seed+1)%foliageColors.length]
      const gSeed=rand()
      b.grid(2,5,{
        color:col,
        surface:finishes.leaf,
        doubleSided:true,
        fine:true,
        grain:gSeed
      },(u,v,o)=>{
        // v: 0 at crown attachment -> 1 at hanging tip; gentle V-creased willow spray
        const archOut=sin(v*PI*.68)*outDrape
        const halfW=w*sin(min(1,v*.92+.08)*PI*.88)*(1-v*.58)
        const across=(u-.5)*2*halfW
        const fold=abs(u-.5)*w*.45
        const sx=-sin(a),sz=cos(a)
        o.x=fx+cos(a)*(archOut+fold)+sx*across
        o.y=fy-v*len
        o.z=fz+sin(a)*(archOut+fold)+sz*across
        o.ao=.64+.36*(1-v*.45)
        o.motion=.16+.82*v*v
      })
    }
  })
}

// Organic Kamakura hydrangea bush (紫阳花) with sculpted leafy cushion & multi-lobe blooms.
export function buildHydrangeaBush(b,x,y,z,{
  radius=.68,
  seed=1,
  foliageColors=DEFAULT_FOLIAGE,
  flowerColors=DEFAULT_HYDRANGEA
}={}){
  const rand=makePrng(seed)

  b.withFrame({x,y,z,anchorCell:true},()=>{
    // Sculpted leafy mound cushions (far LOD)
    for(let i=0;i<3;i++){
      const a=(i/3)*TAU+rand()*.6
      const r=i===0?0:radius*(.28+rand()*.24)
      const rx=radius*(i===0?.78:.56)
      const ry=radius*(i===0?.52:.42)
      b.withFrame({x:cos(a)*r,y:ry*.68,z:sin(a)*r,ry:a},()=>{
        b.displacedDome(rx,ry,rx*(.9+rand()*.2),7,4,{
          color:foliageColors[(i+seed)%foliageColors.length],
          surface:finishes.leaf,
          wobble:.18,
          phase:rand()*TAU,
          aoBottom:.48,
          aoTop:.98,
          motion:.14+rand()*.12,
          fine:false
        })
      })
    }

    // Vibrant Kamakura hydrangea blossom heads (top 3 in far LOD, outer 4 in fine LOD)
    const blooms=7
    for(let i=0;i<blooms;i++){
      const a=(i/blooms)*TAU+rand()*.5
      const r=radius*(.18+rand()*.56)
      const by=radius*(.46+rand()*.36)
      const bs=.15+rand()*.09
      b.withFrame({x:cos(a)*r,y:by,z:sin(a)*r,ry:a},()=>{
        b.displacedDome(bs*1.08,bs*.86,bs*1.08,6,3,{
          color:flowerColors[(i+seed)%flowerColors.length],
          surface:finishes.flower,
          wobble:.22,
          phase:rand()*TAU,
          aoBottom:.68,
          aoTop:1,
          motion:.24+rand()*.22,
          fine:i>=3
        })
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
