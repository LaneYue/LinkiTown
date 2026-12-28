import * as T from 'three'

// Local light pools, evaluated once during construction. They never add lights to the town.
const sources=[
  [20.61,2.45,-1.83,3.8,.79],[18.72,1.59,-.65,2.31,.58],[-1.6,2.14,-3.03,2.29,.91],[-1.76,1.44,-2.13,1.43,.54],[-1.16,4.95,-.55,2.4,.42],
  [0,2.28,.43,2.67,.58],[-1.47,1.82,1.38,1.24,.81],[1.47,1.82,1.38,1.24,.81],
  [-3.9,2.13,-.7,2.58,.29],[4.56,1.85,-2.99,2.8,.93],[4.49,1.64,-5.04,1.28,.83],
  [3.1,1.64,-5,1.29,.72],[5.86,1.64,-5,1.29,.72],[2,2.96,-1.3,3.96,.73],
  [1.74,1.47,.25,1.65,.47],[5.3,1.83,.42,2.89,.51],[6.96,2.42,-2.64,2.62,.34],
  [10.1,.86,-.59,2.86,.99],[10.47,2.81,.2,2.38,.58],[9.9,2.58,-4.43,3.83,.68],
  [13.55,1.12,-2.05,1.99,.92],[16.19,1.12,-2.05,1.99,.92],[15.3,2.42,-1.5,3.44,.48],
  [16.21,2.37,-4.43,3.25,.41],[19.64,1.93,-4.76,3.33,.69],[19.34,2.3,-.48,2.4,.47],
  [13.24,.52,1.4,2.32,.66],[16.46,.48,1.4,2.23,.64],[20.88,.52,1.36,2.31,.63],
  [-1.85,2.86,-4.86,3.77,.57],[.81,4.86,-3.88,3.27,.64],[-3.78,5.42,-.52,3.72,.72],
  [-1.22,5.19,-1.04,2.2,.51],[5.35,5.5,-3.91,3.05,.71],[5.39,5.41,.78,3.4,.78],
  [1.85,5.42,-1.21,2.2,.63],[-2.97,5.76,-4.75,2.32,.62],[4.73,6.92,-.161,2.6,.15],
  [-3.61,4.21,-2.12,1.56,.45],[-2.74,4.48,.48,1.32,.44],
  [5.67,4.08,-1.74,1.63,.32],[5.84,4.48,-3.48,2.12,.41]
].map(([x,y,z,r,p])=>[x,y,z,1/(r*r),p])

export function bake(g,kind){
  const {position:p,normal:n,color:c}=g.attributes
  // Keep daylight separate from artificial light. The renderer can switch
  // conditions without rebuilding geometry or allocating per-frame colors.
  const sun=new T.BufferAttribute(new Uint8Array(p.count*3),3,true)
  g.setAttribute('sunlit',sun)
  const lamp=kind==='light'||kind==='paper'||kind==='rib'
  const foliage=kind==='leaves'
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i)
    const key=Math.max(0,-.62*nx+.86*ny+.35*nz)
    const exterior=y>=6.46||z>=.855||x< -5.4||x>21.2||z< -5.42
    const opening=Math.max(0,1-Math.abs(z-.82)*.217)
    const direct=exterior?.74+.61*key:.52+.26*key+.23*opening
    const gain=kind==='silk'?.58+.42*Math.abs(nz):lamp?1:direct
    sun.setXYZ(i,Math.min(1,c.getX(i)*gain),Math.min(1,c.getY(i)*gain),Math.min(1,c.getZ(i)*gain*1.055))
    if(lamp){
      const amount=kind==='light'?1.78:kind==='rib'?.88:1.26+ny*.187
      c.setXYZ(i,amount,amount*.692,amount*.318)
      continue
    }
    if(kind==='silk'){
      const phase=.61+.39*Math.abs(nz)
      const t=phase*(.69+.11*Math.cos(x*1.8+y*.807)+.095*Math.sin(y*2.3))
      c.setXYZ(i,t,t*.756,t*.503)
      continue
    }
    if(kind==='glass'||kind==='interiorGlass'){
      if(kind==='interiorGlass')c.setXYZ(i,.27+.055*ny,.31+.065*ny,.30+.065*ny)
      else c.setXYZ(i,.17+.08*ny,.246+.12*ny,.35+.13*ny)
      continue
    }
    const facing=.073+Math.max(0,ny*.052+nz*.047-nx*.024)
    let warm=0
    for(let j=0;j<sources.length;j++){
      const s=sources[j],a=s[0]-x,b=s[1]-y,d=s[2]-z
      const l=a*a+b*b+d*d,fall=Math.max(0,1-l*s[3])
      if(!fall)continue
      const cosine=(a*nx+b*ny+d*nz)/Math.sqrt(.08+l)
      warm+=s[4]*fall*fall*(.42+.63*(foliage?Math.abs(cosine):Math.max(0,cosine)))
    }
    if(y<3.12&&x>-2.38&&x<7.35&&z<.86&&z> -5.45)warm+=.14
    if(y>3.31&&y<6.33&&x>-5.42&&x<7.22&&z<.84&&z> -5.44)warm+=.14
    if(y<3&&x>12.43&&z<.216&&z> -5.45)warm+=.109
    if(foliage)warm=warm*1.23+.128
    const shade=kind==='metal'?1.25:kind==='iron'?1.20:kind==='ceramic'?1.07:1
    const f=shade*(.897+.101*ny+.073*nz-.068*nx)
    c.setXYZ(i,c.getX(i)*f*(facing*.88+warm*1.045),c.getY(i)*f*(facing*1.12+warm*.790),c.getZ(i)*f*(facing*1.99+warm*.579))
  }
}

// Material modulation tiles are original, linear, seam-safe with mip maps.
// A single texture is shared by all sections of one house, instead of each
// furniture group allocating another copy. In wood, U is long grain, V is
// transversal (house.shape supplies physical veneer UVs). No bitmap fetches.
const tilesByOwner=new WeakMap()
function makeTile(kind){
 const N=['wood','cloth','stone'].includes(kind)?256:128,data=new Uint8Array(N*N*4),TAU=Math.PI*2
 let state=7373
 const random=()=>((state=Math.imul(16807,state)>>>0)/4294967296)-.5
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const u=i/N,v=j/N,U=u*TAU,V=v*TAU,k=(j*N+i)*4,noise=random()
   const cloud=Math.sin(U*2+Math.cos(V*3))*Math.cos(V*2+.7*Math.sin(U*3))
   let value=231, red=0,blue=0
   if(kind==='wood'){
     const bend=.43*Math.sin(U)+.24*Math.sin(U*3+V*2)+.13*Math.sin(U*7-V*4)
     const ring=Math.sin(V*19+bend)+.36*Math.sin(V*41+bend*1.7)+.17*Math.sin(V*83+bend*2.9)
     const pores=Math.pow(Math.max(0,Math.sin(V*109+bend*3.7)),7)
     value=230+ring*8.4+cloud*5+noise*13-pores*7;red=1.7;blue=-1.3
   }else if(kind==='cloth'||kind==='rug'){
     const f=kind==='rug'?43:91, weave=Math.cos(U*f)*Math.cos(V*f),yarn=Math.sin(U*38)*Math.sin(V*39)
     value=232+weave*(kind==='rug'?10:7)+yarn*4+cloud*4+noise*12
   }else if(kind==='stone'){
     const strata=Math.sin(U*7+.8*Math.cos(V*4))*.5+.5*Math.cos(V*9+Math.sin(U*3))
     value=225+cloud*10+strata*7+noise*21-17*Math.pow(Math.max(0,Math.sin(U*31)*Math.cos(V*29)),8)
   }else if(kind==='plaster'){
     value=240+cloud*4+Math.sin(U*17+V*13)*2+noise*7
   }else if(kind==='ceramic'){
     value=244+cloud*4+Math.sin(V*11+Math.cos(U*7))*2+noise*5
   }else if(kind==='metal'){
     value=235+Math.sin(V*41+Math.sin(U*2))*.8+cloud*2+noise*4
   }
   data[k]=Math.max(0,Math.min(255,Math.round(value+red)))
   data[k+1]=Math.max(0,Math.min(255,Math.round(value)))
   data[k+2]=Math.max(0,Math.min(255,Math.round(value+blue)))
   data[k+3]=255
 }
 const map=new T.DataTexture(data,N,N);map.name='motoazabu-'+kind+'-linear-finish'
 map.colorSpace=T.NoColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true
 return map
}
export function finishTile(owner,kind){
 let tiles=tilesByOwner.get(owner);if(!tiles){tiles=new Map();tilesByOwner.set(owner,tiles)}
 if(!tiles.has(kind))tiles.set(kind,makeTile(kind))
 return tiles.get(kind)
}

export function makeSurfaces(weather,settings,lighting){
  const cache=new Map()
  return kind=>{
    if(cache.has(kind))return cache.get(kind)
    const transparent=kind==='glass'||kind==='interiorGlass'||kind==='silk'
    const texture=['wood','cloth','rug','stone','plaster','ceramic'].includes(kind)?finishTile(settings,kind):null
    const m=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,
      map:texture,transparent,depthWrite:!transparent,
      opacity:kind==='glass'?.105:kind==='interiorGlass'?.095:kind==='silk'?.65:1})
    m.forceSinglePass=true
    {
      m.onBeforeCompile=shader=>{
        shader.uniforms.houseDay={get value(){return weather?.daylight??0}}
        shader.uniforms.homeLights={get value(){return settings.living?1:0}}
        shader.uniforms.sleepLight={get value(){return settings.bedside===false?0:1}}
        shader.uniforms.sleepRight={get value(){return settings.masterRightLit===false?0:1}}
        shader.uniforms.westLamp={get value(){return settings.westBedLit===false?0:1}}
        shader.uniforms.bayLamp={get value(){return settings.bayBedLit===false?0:1}}
        shader.uniforms.deskLamp={get value(){return settings.westDeskLit===false?0:1}}
        shader.uniforms.readLight={get value(){return settings.bowLit?1:0}}
        shader.uniforms.mirrorLight={get value(){return settings.vanity?1:0}}
        shader.uniforms.mainMirror={get value(){return settings.mainVanity===false?0:1}}
        shader.uniforms.upperMirror={get value(){return settings.upperVanity===false?0:1}}
        shader.vertexShader=`attribute vec3 sunlit;
          uniform float houseDay,homeLights,sleepLight,sleepRight,westLamp,bayLamp,deskLamp,readLight,mirrorLight,mainMirror,upperMirror;
        `+shader.vertexShader.replace('#include <color_vertex>',`
          #include <color_vertex>
          vec3 p=position;
          float power=1.;
          if(p.y<3.13 && p.z<1. && p.x>-.65 && p.x<7.4)
            power=mix(.255,1.,homeLights);
          if(p.y<3.04 && p.x>12.44 && p.x<18.)
            power=mix(.31,1.,mix(sleepLight,sleepRight,smoothstep(13.47,16.31,p.x)));
          if(p.y>3.31 && p.y<6.35 && p.x< -2.21 && p.z> -2.61)
            power=mix(.44,1.,mix(westLamp,deskLamp,smoothstep(-1.91,.48,p.z)));
          if(p.y>3.31 && p.y<6.35 && p.x>4.62 && p.z> -2.16 && p.z<-.50)
            power=mix(.45,1.,bayLamp);
          if(p.y>3.32 && p.y<6.35 && p.x>2.9 && p.z>-.5 && p.x<7.35)
            power=mix(.485,1.,readLight);
          if(p.y<3.12 && p.x<-.67 && p.x> -2.4 && p.z< -1.84 && p.z> -4.06)
            power=mix(.23,1.,mirrorLight);
          if(p.y<3.12 && p.x>18.0 && p.x<21.26 && p.z< -2.45)
            power=mix(.47,1.,mainMirror);
          if(p.y>3.30 && p.y<6.36 && p.x> -2.20 && p.x<.04 && p.z> -2.64 && p.z<.86)
            power=mix(.47,1.,upperMirror);
          vColor.rgb=mix(vColor.rgb*power,sunlit*mix(power,1.,.8),houseDay);
        `)
        // Indoor shower screens are not external weather panes. Retain a
        // gentle viewing-angle highlight without the host's external rain map.
        if(kind==='interiorGlass'){
          shader.vertexShader='varying vec3 vIndoorPaneN,vIndoorPaneV;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vIndoorPaneN=normalize(normalMatrix*normal);vIndoorPaneV=-mvPosition.xyz;')
          shader.fragmentShader='varying vec3 vIndoorPaneN,vIndoorPaneV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`float grazing=pow(1.-abs(dot(normalize(vIndoorPaneN),normalize(vIndoorPaneV))),3.1);\n outgoingLight=mix(outgoingLight,vec3(.39,.44,.42),grazing*.30);diffuseColor.a=min(.24,diffuseColor.a+grazing*.11);\n #include <opaque_fragment>`)
        }
      }
      m.customProgramCacheKey=()=>'motoazabu-daylight-room-v3-'+kind
      if(kind==='glass')lighting?.finish?.(m,'glass')
      const type={wood:'wood',cloth:'fabric',rug:'fabric',stone:'stone',solid:'paint',plaster:'paint',
        paint:'paint',metal:'iron',iron:'iron',ceramic:'lacquer'}[kind]
      if(type){
        lighting?.finish?.(m,type,[[4.56,1.96,-2.99,1.36],[1.734,1.6,.278,.48],[4.4,1.72,-5.06,.52],[5.84,4.48,-3.48,.48]])
      }
    }
    cache.set(kind,m)
    return m
  }
}

// Soft contact shadows placed just above the relevant finish floor.
export function contacts(root){
  const positions=[],uv=[]
  function patch(x,y,z,w,d){
    for(const [u,v] of [[0,0],[0,1],[1,0],[0,1],[1,1],[1,0]]){
      positions.push(x+(u-.5)*w,y,z+(v-.5)*d)
      uv.push(u,v)
    }
  }
  patch(4.56,.079,-2.99,2.59,2.39)
  patch(4.56,.813,-2.99,.36,.36)
  patch(4.329,.813,-2.792,.373,.36)
  patch(4.10,.447,-.565,.207,.207)
  // Soft near contact under the three editions, trays and real lamp bases.
  for(const [x,z] of [[4.29,-.84],[4.43,-.613],[4.025,-.805]])patch(x,.447,z,.176,.196)
  patch(6.403,.568,.307,.43,.40)
  patch(13.55,.083,-2.146,.62,.62);patch(16.19,.083,-2.146,.62,.62)
  patch(-3.48,3.306,-2.15,.55,.57);patch(5.03,3.306,-1.925,.54,.56)
  patch(-3.69,3.306,.529,2.54,.63)
  patch(5.84,3.305,-3.44,1.03,1.02)
  patch(5.075,3.305,-3.44,.64,.65);patch(6.614,3.305,-3.44,.64,.65)
  patch(6.74,.079,-5.025,1.8,.68)
  for(const s of [-1,1])patch(4.56+s*.322,.818,-2.99+s*.322,.308,.308)
  patch(4.19,.101,-.646,1.31,1.08)
  patch(3.88,.102,.18,4.72,1.18)
  patch(2.05,.076,-2.53,1.72,1.44)
  // R3 has per-wheel and undercarriage shadows in vehicle.js.
  patch(14.87,.123,-1.42,3.5,3.15)
  patch(6.22,3.304,-.99,2.83,3.28)
  patch(-4.48,3.304,-1.35,2.59,3.04)
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2+Math.PI/4
    patch(4.56+Math.cos(a)*.938,.077,-2.99+Math.sin(a)*.938,.98,.94)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const data=new Uint8Array(64*64*4)
  for(let k=0;k<4096;k++){
    const x=(k%64-31.5)/32,z=(Math.floor(k/64)-31.5)/32
    data[4*k+3]=Math.floor(138*Math.pow(Math.max(0,1-x*x-z*z),2))
  }
  const map=new T.DataTexture(data,64,64)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  root.add(new T.Mesh(g,new T.MeshBasicMaterial({transparent:true,map,depthWrite:false})))
}
