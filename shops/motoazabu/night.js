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
  [1.85,5.42,-1.21,2.2,.63],[-2.97,5.76,-4.75,2.32,.62],[4.73,6.92,-.161,2.6,.15]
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
      const t=phase*(.79+.18*Math.cos(x*1.8+y*.807)+.14*Math.sin(y*2.3))
      c.setXYZ(i,t,t*.634,t*.35)
      continue
    }
    if(kind==='glass'){
      c.setXYZ(i,.17+.08*ny,.246+.12*ny,.35+.13*ny)
      continue
    }
    const facing=.064+Math.max(0,ny*.048+nz*.049-nx*.025)
    let warm=0
    for(let j=0;j<sources.length;j++){
      const s=sources[j],a=s[0]-x,b=s[1]-y,d=s[2]-z
      const l=a*a+b*b+d*d,fall=Math.max(0,1-l*s[3])
      if(!fall)continue
      const cosine=(a*nx+b*ny+d*nz)/Math.sqrt(.08+l)
      warm+=s[4]*fall*fall*(.42+.63*(foliage?Math.abs(cosine):Math.max(0,cosine)))
    }
    if(y<3.12&&x>-2.38&&x<7.35&&z<.86&&z> -5.45)warm+=.14
    if(y>3.31&&y<6.33&&x>-5.42&&x<7.22&&z<.84&&z> -5.44)warm+=.13
    if(y<3&&x>12.43&&z<.216&&z> -5.45)warm+=.109
    if(foliage)warm=warm*1.23+.128
    const shade=kind==='metal'?1.29:kind==='iron'?1.22:1
    const f=shade*(.897+.101*ny+.073*nz-.068*nx)
    c.setXYZ(i,c.getX(i)*f*(facing*.79+warm*1.087),c.getY(i)*f*(facing*1.165+warm*.766),c.getZ(i)*f*(facing*2.17+warm*.538))
  }
}

// White-balanced texture modulation. Generated locally, shared by the merged batches.
function grain(kind){
  const N=256,data=new Uint8Array(N*N*4)
  let state=4133
  const random=()=>((state=Math.imul(16807,state)>>>0)/4294967296)-.5
  for(let j=0;j<N;j++){
    const row=random()
    for(let i=0;i<N;i++){
      const k=(j*N+i)*4,t=i*Math.PI/128,v=j*Math.PI/128
      const ripple=Math.sin(v*39+Math.sin(t+Math.cos(v*2))*1.4+.52*Math.sin(t*3+v*11))
      const value=kind==='wood'?217+row*27+17*ripple+random()*28-13*Math.max(0,Math.sin(v*88+3*Math.sin(t))):
        kind==='cloth'?229+11*Math.cos(t*128)*Math.cos(v*128)+random()*26:222+random()*38+9*Math.cos(4*t+Math.sin(v*8))*Math.cos(v*3)
      data[k]=data[k+1]=data[k+2]=Math.min(255,Math.max(0,value))
      data[k+3]=255
    }
  }
  const map=new T.DataTexture(data,N,N)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipMapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

export function makeSurfaces(weather,settings,lighting){
  const cache=new Map()
  return kind=>{
    if(cache.has(kind))return cache.get(kind)
    const transparent=kind==='glass'||kind==='silk'
    const texture=['wood','cloth','stone'].includes(kind)?grain(kind):null
    const m=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,
      map:texture,transparent,depthWrite:!transparent,
      opacity:kind==='glass'?.17:kind==='silk'?.69:1})
    m.forceSinglePass=true
    {
      m.onBeforeCompile=shader=>{
        shader.uniforms.houseDay={get value(){return weather?.daylight??0}}
        shader.uniforms.homeLights={get value(){return settings.living?1:0}}
        shader.uniforms.sleepLight={get value(){return settings.bedside?1:0}}
        shader.uniforms.readLight={get value(){return settings.bowLit?1:0}}
        shader.uniforms.mirrorLight={get value(){return settings.vanity?1:0}}
        shader.vertexShader=`attribute vec3 sunlit;
          uniform float houseDay,homeLights,sleepLight,readLight,mirrorLight;
        `+shader.vertexShader.replace('#include <color_vertex>',`
          #include <color_vertex>
          vec3 p=position;
          float power=1.;
          if(p.y<3.13 && p.z<1. && p.x>-.65 && p.x<7.4)
            power=mix(.255,1.,homeLights);
          if(p.y<3.04 && p.x>12.44 && p.x<18.)
            power=mix(.205,1.,sleepLight);
          if(p.y>3.32 && p.y<6.35 && p.x>2.9 && p.z>-.5 && p.x<7.35)
            power=mix(.485,1.,readLight);
          if(p.y<3.12 && p.x<-.67 && p.x> -2.4 && p.z< -1.84 && p.z> -4.06)
            power=mix(.23,1.,mirrorLight);
          vColor.rgb=mix(vColor.rgb*power,sunlit*mix(power,1.,.8),houseDay);
        `)
      }
      m.customProgramCacheKey=()=>'motoazabu-daylight-v1'
      if(kind==='glass')lighting?.finish?.(m,'glass')
      const type={wood:'wood',cloth:'fabric',rug:'fabric',stone:'stone',solid:'paint',plaster:'paint',
        paint:'paint',metal:'iron',iron:'iron'}[kind]
      if(type){
        lighting?.finish?.(m,type,[[4.56,1.96,-2.99,1.46],[1.734,1.6,.278,.55],[4.4,1.72,-5.06,.52],[4.66,4.43,1.17,.46]])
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
  patch(4.413,.447,-.515,.154,.154)
  patch(6.74,.079,-5.025,1.8,.68)
  for(const s of [-1,1])patch(4.56+s*.322,.818,-2.99+s*.322,.308,.308)
  patch(4.19,.101,-.646,1.31,1.08)
  patch(3.88,.102,.18,4.72,1.18)
  patch(2.05,.076,-2.53,1.72,1.44)
  patch(-3.98,.079,-1.11,2.85,4.88)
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
