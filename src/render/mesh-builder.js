import * as T from 'three'
import {botanicalFragment,finishes,surfaceMaterial} from './surface.js'
import {botanicalMap,plantRegion} from './botanical.js'
import {resolveFinishId} from './materials.js'
import {sunLayer,invalidateSunMap} from './sun.js'

const {PI,abs,atan2,cos,hypot,max,min,sin,sqrt}=Math
const TAU=PI*2

const tmpColor=new T.Color()
const tmpVec=new T.Vector3()
const tmpMat=new T.Matrix4()
const tmpPos=new T.Vector3()
const tmpQuat=new T.Quaternion()
const tmpScale=new T.Vector3()
const tmpEuler=new T.Euler()

export function parametricClassicMaterial({clock,wind,legacy=[1.2,.42,.92,.64]}={}){
  return new T.ShaderMaterial({
    fog:true,
    clipping:true,
    uniforms:{
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      uTime:clock??{value:0},
      uWind:wind??{value:1},
      uLegacy:{value:new T.Vector4(legacy[0],legacy[1],legacy[2],legacy[3])}
    },
    vertexShader:`
      #include <common>
      #include <fog_pars_vertex>
      #include <clipping_planes_pars_vertex>
      attribute vec3 aColor;
      attribute float aSurface;
      attribute vec4 aMeta;
      varying vec3 plantUV;
      uniform float uTime,uWind;
      uniform vec4 uLegacy;
      varying vec3 vColor;
      varying float vKind;
      void main(){
        vec3 n=normalize(mat3(modelMatrix)*normal);
        vec3 world=(modelMatrix*vec4(position,1.)).xyz;
        float sway=aMeta.z*uWind;
        if(sway>.001){
          float phase=uTime*(1.7+fract(aMeta.y*13.7)*.9)+world.x*.45+world.z*.38;
          world.x+=sin(phase)*.055*sway+cos(phase*2.13)*.018*sway;
          world.z+=cos(phase*.87+1.1)*.042*sway;
          world.y-=abs(sin(phase))*.014*sway;
        }
        float shade=n.y>.55?uLegacy.x:n.y<-.55?uLegacy.y:n.z>.4?uLegacy.z:uLegacy.w;
        float ao=clamp(aMeta.x,.3,1.);
        plantUV=vec3(uv,aMeta.w);
        if(aMeta.w>0.)shade=.79+.36*n.y+.13*n.z;
        if(aSurface==12.)shade=.51+.25*n.y+.17*n.x-.08*n.z;
        vKind=aSurface;
        vColor=aSurface==6.||aSurface==7.?aColor:aColor*shade*ao;
        if(aSurface==4.)vColor*=vec3(.28,.42,.71);
        vec4 mvPosition=viewMatrix*vec4(world,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        #include <clipping_planes_vertex>
      }`,
    fragmentShader:`
      ${botanicalFragment}
      #include <fog_pars_fragment>
      #include <clipping_planes_pars_fragment>
      varying vec3 vColor;
      void main(){
        #include <clipping_planes_fragment>
        gl_FragColor=vec4(vColor*plantTint(),1.);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`
  })
}

function createCellAccumulator(){
  return {
    pos:[],
    norm:[],
    color:[],
    surface:[],
    meta:[],
    uv:[],
    proxy:[],
    far:[],
    canopy:[],
    fine:[]
  }
}

export function createMeshBuilder(parent,environment,{
  cellSize=24,
  farDist=28,
  tags=null,
  lanterns=null,
  casts=true,
  includeUv=false,
  foliageMap=botanicalMap,
  clock=null,
  wind=null,
  legacy=[1.2,.42,.92,.64],
  seed=1337
}={}){
  const cells=new Map()
  let hasPlants=false
  const stack=[new T.Matrix4()]
  const cellKeyStack=[null]
  let rng=seed|0
  const nextRand=()=>(((rng=(Math.imul(rng,1664525)+1013904223)|0)>>>0)/4294967296)

  function currentMatrix(){
    return stack[stack.length-1]
  }

  function cellKeyAt(x,z){
    return Math.floor(x/cellSize+.5)+','+Math.floor(z/cellSize+.5)
  }

  function push(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1,cellKey=undefined){
    tmpEuler.set(rx,ry,rz,'XYZ')
    tmpQuat.setFromEuler(tmpEuler)
    tmpPos.set(x,y,z)
    tmpScale.set(sx,sy,sz)
    tmpMat.compose(tmpPos,tmpQuat,tmpScale)
    const next=currentMatrix().clone().multiply(tmpMat)
    stack.push(next)
    let inherited=cellKeyStack[cellKeyStack.length-1]
    if(cellKey===true){
      tmpVec.set(0,0,0).applyMatrix4(next)
      inherited=cellKeyAt(tmpVec.x,tmpVec.z)
    }else if(typeof cellKey==='string'){
      inherited=cellKey
    }
    cellKeyStack.push(inherited)
  }

  function pop(){
    if(stack.length>1){
      stack.pop()
      cellKeyStack.pop()
    }
  }

  function withFrame(opts,fn){
    const {x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1,cellKey,anchorCell}=opts||{}
    push(x,y,z,rx,ry,rz,sx,sy,sz,cellKey??(anchorCell?true:undefined))
    try{
      fn()
    }finally{
      pop()
    }
  }

  function resolveSurface(surface,color){
    if(typeof surface==='number')return surface
    if(typeof surface==='string'){
      return Object.hasOwn(finishes,surface)?finishes[surface]:resolveFinishId(surface)
    }
    if(tags&&typeof color==='number'&&tags.has(color))return tags.get(color)
    return finishes.stone
  }

  function resolveColor(color,out){
    if(Array.isArray(color)){
      out[0]=color[0];out[1]=color[1];out[2]=color[2]
      return
    }
    tmpColor.setHex(typeof color==='number'?color:0x8899aa)
    out[0]=tmpColor.r;out[1]=tmpColor.g;out[2]=tmpColor.b
  }

  function getCell(key){
    let c=cells.get(key)
    if(!c){
      c=createCellAccumulator()
      cells.set(key,c)
    }
    return c
  }

  // Core parametric emitter: evaluates (uSegs+1) x (vSegs+1) grid, transforms by
  // active frame, accumulates area-weighted normals (with seam welding for wraps),
  // and appends triangles into the spatial cell's distance-ordered index buckets.
  function grid(uSegs,vSegs,opts,fn){
    const nu=max(1,Math.round(uSegs))
    const nv=max(1,Math.round(vSegs))
    const cols=nu+1,rows=nv+1
    const vCount=cols*rows
    const baseRgb=[1,1,1]
    resolveColor(opts?.color,baseRgb)
    const surfaceId=resolveSurface(opts?.surface,opts?.color)
    const baseAo=opts?.ao??1
    const baseMotion=opts?.motion??0
    const grainSeed=opts?.grain??nextRand()
    const botanical=opts?.botanical??0
    // Sun and reflection passes use the supporting solid shapes, never the rectangular cards.
    const fine=Boolean(opts?.fine||botanical)
    const flip=Boolean(opts?.flip)
    const doubleSided=Boolean(opts?.doubleSided)
    const wrapU=Boolean(opts?.wrapU)
    const wrapV=Boolean(opts?.wrapV)

    const mat=currentMatrix()
    const mirrored=mat.determinant()<0
    const effectiveFlip=mirrored?!flip:flip

    const px=new Float32Array(vCount)
    const py=new Float32Array(vCount)
    const pz=new Float32Array(vCount)
    const nx=new Float32Array(vCount)
    const ny=new Float32Array(vCount)
    const nz=new Float32Array(vCount)
    const cr=new Float32Array(vCount)
    const cg=new Float32Array(vCount)
    const cb=new Float32Array(vCount)
    const aoArr=new Float32Array(vCount)
    const motArr=new Float32Array(vCount)
    const textured=includeUv||botanical||surfaceId===finishes.bark
    const region=botanical&&foliageMap===botanicalMap?plantRegion(botanical,grainSeed,opts.tile):null
    const uArr=textured?new Float32Array(vCount):null
    const vArr=textured?new Float32Array(vCount):null

    const pt={x:0,y:0,z:0,ao:1,motion:baseMotion,color:null,u:0,v:0}
    const colTmp=[0,0,0]
    let sumX=0,sumZ=0

    for(let j=0;j<rows;j++){
      const v=j/nv
      for(let i=0;i<cols;i++){
        const u=i/nu
        pt.x=0;pt.y=0;pt.z=0
        pt.ao=1
        pt.motion=baseMotion
        pt.color=null
        pt.u=u;pt.v=v
        fn(u,v,pt)
        tmpVec.set(pt.x,pt.y,pt.z).applyMatrix4(mat)
        const idx=j*cols+i
        px[idx]=tmpVec.x
        py[idx]=tmpVec.y
        pz[idx]=tmpVec.z
        sumX+=tmpVec.x
        sumZ+=tmpVec.z
        if(pt.color!=null){
          resolveColor(pt.color,colTmp)
          cr[idx]=colTmp[0];cg[idx]=colTmp[1];cb[idx]=colTmp[2]
        }else{
          cr[idx]=baseRgb[0];cg[idx]=baseRgb[1];cb[idx]=baseRgb[2]
        }
        aoArr[idx]=T.MathUtils.clamp(baseAo*pt.ao,.25,1)
        motArr[idx]=T.MathUtils.clamp(pt.motion,0,1)
        if(uArr){
          uArr[idx]=region?region[0]+pt.u*region[2]:pt.u
          vArr[idx]=region?region[1]+pt.v*region[3]:pt.v
        }
      }
    }

    const triIndices=[]
    for(let j=0;j<nv;j++){
      for(let i=0;i<nu;i++){
        const a=j*cols+i
        const b=a+1
        const c=b+cols
        const d=a+cols
        if(effectiveFlip){
          triIndices.push(a,c,b,a,d,c)
        }else{
          triIndices.push(a,b,c,a,c,d)
        }
      }
    }

    // Area-weighted face normal accumulation (robust at poles and arbitrary deformations)
    for(let t=0;t<triIndices.length;t+=3){
      const ia=triIndices[t],ib=triIndices[t+1],ic=triIndices[t+2]
      const e1x=px[ib]-px[ia],e1y=py[ib]-py[ia],e1z=pz[ib]-pz[ia]
      const e2x=px[ic]-px[ia],e2y=py[ic]-py[ia],e2z=pz[ic]-pz[ia]
      const fnx=e1y*e2z-e1z*e2y
      const fny=e1z*e2x-e1x*e2z
      const fnz=e1x*e2y-e1y*e2x
      nx[ia]+=fnx;ny[ia]+=fny;nz[ia]+=fnz
      nx[ib]+=fnx;ny[ib]+=fny;nz[ib]+=fnz
      nx[ic]+=fnx;ny[ic]+=fny;nz[ic]+=fnz
    }

    if(wrapU){
      for(let j=0;j<rows;j++){
        const a=j*cols,b=j*cols+nu
        const sx=nx[a]+nx[b],sy=ny[a]+ny[b],sz=nz[a]+nz[b]
        nx[a]=nx[b]=sx;ny[a]=ny[b]=sy;nz[a]=nz[b]=sz
      }
    }
    if(wrapV){
      for(let i=0;i<cols;i++){
        const a=i,b=nv*cols+i
        const sx=nx[a]+nx[b],sy=ny[a]+ny[b],sz=nz[a]+nz[b]
        nx[a]=nx[b]=sx;ny[a]=ny[b]=sy;nz[a]=nz[b]=sz
      }
    }

    for(let i=0;i<vCount;i++){
      const len=hypot(nx[i],ny[i],nz[i])
      if(len>1e-8){
        nx[i]/=len;ny[i]/=len;nz[i]/=len
      }else{
        nx[i]=0;ny[i]=1;nz[i]=0
      }
    }

    const cx=sumX/vCount,cz=sumZ/vCount
    const key=opts?.cellKey??cellKeyStack[cellKeyStack.length-1]??cellKeyAt(cx,cz)
    const cell=getCell(key)
    if(botanical)hasPlants=true
    if(textured){
      if(!cell.uv.length)cell.uv=new Array(cell.pos.length/3*2).fill(0)
    }
    const bucket=opts?.proxy?cell.proxy:botanical&&opts.canopy?cell.canopy:fine?cell.fine:cell.far

    // Shade curved sprays as part of the crown, including the reverse side of each card.
    if(opts?.cluster){
      const center=new T.Vector3(...opts.cluster).applyMatrix4(mat)
      for(let i=0;i<vCount;i++){
        tmpVec.set(px[i]-center.x,(py[i]-center.y)*1.35,pz[i]-center.z).normalize()
        const dot=tmpVec.x*nx[i]+tmpVec.y*ny[i]+tmpVec.z*nz[i]
        const w=dot<0?-.16:.16
        tmpVec.set(tmpVec.x+w*nx[i],tmpVec.y+w*ny[i]+.36,tmpVec.z+w*nz[i]).normalize()
        nx[i]=tmpVec.x;ny[i]=tmpVec.y;nz[i]=tmpVec.z
        aoArr[i]*=.83+.17*tmpVec.y
      }
    }
    const emitPass=invert=>{
      const baseIndex=cell.pos.length/3
      const s=invert&&!opts?.cluster?-1:1
      for(let i=0;i<vCount;i++){
        cell.pos.push(px[i],py[i],pz[i])
        cell.norm.push(nx[i]*s,ny[i]*s,nz[i]*s)
        cell.color.push(cr[i],cg[i],cb[i])
        cell.surface.push(surfaceId)
        cell.meta.push(aoArr[i],grainSeed,motArr[i],botanical)
        if(uArr||cell.uv.length)cell.uv.push(uArr?.[i]??0,vArr?.[i]??0)
      }
      if(!invert){
        for(let t=0;t<triIndices.length;t++){
          bucket.push(baseIndex+triIndices[t])
        }
      }else{
        for(let t=0;t<triIndices.length;t+=3){
          bucket.push(baseIndex+triIndices[t],baseIndex+triIndices[t+2],baseIndex+triIndices[t+1])
        }
      }
    }

    emitPass(false)
    if(doubleSided)emitPass(true)
  }

  // Chamfered/beveled box with optional bottom-to-top AO gradient.
  function bevelBox(x,y,z,w,h,d,opts={}){
    const b=min(opts.bevel??min(w,h,d)*.08,w*.28,h*.28,d*.28)
    const hw=w/2,hh=h/2,hd=d/2
    const iw=hw-b,ih=hh-b,id=hd-b
    const aoBottom=opts.aoBottom??.82
    const aoTop=opts.aoTop??1
    const baseOpts={...opts,grain:opts.grain??nextRand()}

    withFrame({x,y,z,rx:opts.rx??0,ry:opts.ry??0,rz:opts.rz??0},()=>{
      // 4-band vertical profile: bottom inset -> lower shoulder -> upper shoulder -> top inset
      const yLevels=[-hh,-ih,ih,hh]
      const insetFlags=[true,false,false,true]
      const aoLevels=[aoBottom,aoBottom+(aoTop-aoBottom)*.28,aoBottom+(aoTop-aoBottom)*.86,aoTop]

      const outerRing=[
        [-iw,hd],[iw,hd],[hw,id],[hw,-id],
        [iw,-hd],[-iw,-hd],[-hw,-id],[-hw,id],
        [-iw,hd]
      ]
      const capRing=[
        [-iw,id],[iw,id],[iw,id],[iw,-id],
        [iw,-id],[-iw,-id],[-iw,-id],[-iw,id],
        [-iw,id]
      ]
      // Smooth beveled perimeter wrap around 8 chamfer segments x 3 height bands
      grid(8,3,{...baseOpts,wrapU:true},(u,v,o)=>{
        const seg=Math.round(u*8)
        const band=Math.round(v*3)
        const pt=insetFlags[band]?capRing[seg]:outerRing[seg]
        o.x=pt[0]
        o.y=yLevels[band]
        o.z=pt[1]
        o.ao=aoLevels[band]
      })
      // Top cap (+Y): u in [-iw,iw], v in [+id,-id] -> du=(+1,0,0), dv=(0,0,-1) => normal +Y
      grid(1,1,baseOpts,(u,v,o)=>{
        o.x=(u*2-1)*iw
        o.y=hh
        o.z=(1-v*2)*id
        o.ao=aoTop
      })
      // Bottom cap (-Y)
      if(!opts.skipBottom){
        grid(1,1,baseOpts,(u,v,o)=>{
          o.x=(u*2-1)*iw
          o.y=-hh
          o.z=(v*2-1)*id
          o.ao=aoBottom
        })
      }
    })
  }

  // Revolved solid around local Y. profile = [[radius, y, ao?, motion?], ...] (bottom to top)
  function lathe(profile,radialSegs=12,opts={}){
    if(!profile||profile.length<2)return
    const n=profile.length
    const baseOpts={...opts,grain:opts.grain??nextRand(),wrapU:true}
    grid(radialSegs,n-1,baseOpts,(u,v,o)=>{
      const idx=Math.round(v*(n-1))
      const row=profile[idx]
      const r=max(0,row[0])
      const a=u*TAU
      o.x=sin(a)*r
      o.y=row[1]
      o.z=cos(a)*r
      o.ao=row[2]??1
      if(row[3]!=null)o.motion=row[3]
    })
    if(opts.capTop&&profile[n-1][0]>1e-4){
      const topR=profile[n-1][0],topY=profile[n-1][1],topAo=profile[n-1][2]??1
      grid(radialSegs,1,{...baseOpts,wrapU:true},(u,v,o)=>{
        const r=topR*(1-v),a=u*TAU
        o.x=sin(a)*r;o.y=topY;o.z=cos(a)*r;o.ao=topAo
      })
    }
    if(opts.capBottom&&profile[0][0]>1e-4){
      const botR=profile[0][0],botY=profile[0][1],botAo=profile[0][2]??.8
      grid(radialSegs,1,{...baseOpts,wrapU:true,flip:true},(u,v,o)=>{
        const r=botR*(1-v),a=u*TAU
        o.x=sin(a)*r;o.y=botY;o.z=cos(a)*r;o.ao=botAo
      })
    }
  }

  // Parallel-transport swept tube along 3D polyline points = [[x,y,z], ...].
  function tube(points,radii,radialSegs=8,opts={}){
    const n=points.length
    if(n<2)return
    const Tvec=new Array(n)
    const Nvec=new Array(n)
    const Bvec=new Array(n)

    for(let i=0;i<n;i++){
      const p0=points[max(0,i-1)]
      const p1=points[min(n-1,i+1)]
      const tx=p1[0]-p0[0],ty=p1[1]-p0[1],tz=p1[2]-p0[2]
      const len=hypot(tx,ty,tz)||1
      Tvec[i]=[tx/len,ty/len,tz/len]
    }

    // Initial normal perpendicular to T0
    const t0=Tvec[0]
    let refX=0,refY=0,refZ=1
    if(abs(t0[2])>.9){refX=1;refZ=0}
    // B0 = T0 x ref, N0 = B0 x T0 -> (N, B, T) right-handed: N x B = T
    let bx=t0[1]*refZ-t0[2]*refY
    let by=t0[2]*refX-t0[0]*refZ
    let bz=t0[0]*refY-t0[1]*refX
    let bl=hypot(bx,by,bz)||1
    bx/=bl;by/=bl;bz/=bl
    let nx0=by*t0[2]-bz*t0[1]
    let ny0=bz*t0[0]-bx*t0[2]
    let nz0=bx*t0[1]-by*t0[0]
    Nvec[0]=[nx0,ny0,nz0]
    Bvec[0]=[bx,by,bz]

    for(let i=1;i<n;i++){
      const prevN=Nvec[i-1]
      const ti=Tvec[i]
      // Project previous normal orthogonal to ti (parallel transport)
      const dotNT=prevN[0]*ti[0]+prevN[1]*ti[1]+prevN[2]*ti[2]
      let pnx=prevN[0]-dotNT*ti[0]
      let pny=prevN[1]-dotNT*ti[1]
      let pnz=prevN[2]-dotNT*ti[2]
      let nl=hypot(pnx,pny,pnz)
      if(nl<1e-6){
        pnx=1;pny=0;pnz=0
        nl=1
      }
      pnx/=nl;pny/=nl;pnz/=nl
      // Bi = Ti x Ni => Ni x Bi = Ti
      const pbx=ti[1]*pnz-ti[2]*pny
      const pby=ti[2]*pnx-ti[0]*pnz
      const pbz=ti[0]*pny-ti[1]*pnx
      Nvec[i]=[pnx,pny,pnz]
      Bvec[i]=[pbx,pby,pbz]
    }

    const rAt=i=>Array.isArray(radii)?radii[min(i,radii.length-1)]:radii
    const aoAt=i=>Array.isArray(opts.aoProfile)?opts.aoProfile[min(i,opts.aoProfile.length-1)]:1
    const motAt=i=>Array.isArray(opts.motionProfile)?opts.motionProfile[min(i,opts.motionProfile.length-1)]:(opts.motion??0)
    const flare=opts.ribAmp??0
    const ribFreq=opts.ribFreq??5
    const baseOpts={...opts,grain:opts.grain??nextRand(),wrapU:true}

    grid(radialSegs,n-1,baseOpts,(u,v,o)=>{
      const i=Math.round(v*(n-1))
      const p=points[i],N=Nvec[i],B=Bvec[i]
      const a=u*TAU
      const rib=flare?1+flare*(1-v*.75)*sin(a*ribFreq+v*1.4):1
      const r=rAt(i)*rib
      const ca=cos(a),sa=sin(a)
      o.x=p[0]+r*(ca*N[0]+sa*B[0])
      o.y=p[1]+r*(ca*N[1]+sa*B[1])
      o.z=p[2]+r*(ca*N[2]+sa*B[2])
      o.ao=aoAt(i)
      o.motion=motAt(i)
    })

    if(opts.capTop){
      const i=n-1,p=points[i],N=Nvec[i],B=Bvec[i],r0=rAt(i)
      grid(radialSegs,1,{...baseOpts,wrapU:true},(u,v,o)=>{
        const r=r0*(1-v),a=u*TAU,ca=cos(a),sa=sin(a)
        o.x=p[0]+r*(ca*N[0]+sa*B[0])
        o.y=p[1]+r*(ca*N[1]+sa*B[1])
        o.z=p[2]+r*(ca*N[2]+sa*B[2])
        o.ao=aoAt(i);o.motion=motAt(i)
      })
    }
    if(opts.capBottom){
      const i=0,p=points[0],N=Nvec[0],B=Bvec[0],r0=rAt(0)
      grid(radialSegs,1,{...baseOpts,wrapU:true,flip:true},(u,v,o)=>{
        const r=r0*(1-v),a=u*TAU,ca=cos(a),sa=sin(a)
        o.x=p[0]+r*(ca*N[0]+sa*B[0])
        o.y=p[1]+r*(ca*N[1]+sa*B[1])
        o.z=p[2]+r*(ca*N[2]+sa*B[2])
        o.ao=aoAt(0);o.motion=motAt(0)
      })
    }
  }

  // Organic displaced dome/ellipsoid for foliage cushions, hydrangea blooms, boulders.
  function displacedDome(rx,ry,rz,uSegs=10,vSegs=6,opts={},displace=null){
    const phase=opts.phase??nextRand()*TAU
    const wobble=opts.wobble??.14
    const aoBottom=opts.aoBottom??.58
    const aoTop=opts.aoTop??1
    const motBase=opts.motion??0
    const baseOpts={...opts,grain:opts.grain??nextRand(),wrapU:true}

    grid(uSegs,vSegs,baseOpts,(u,v,o)=>{
      // v in [0..1] from south pole (-PI/2) to north pole (+PI/2)
      const phi=(v-.5)*PI
      const theta=u*TAU
      const cp=cos(phi),sp=sin(phi)
      const st=sin(theta),ct=cos(theta)
      let scale=1
      if(wobble>0){
        scale+=wobble*(
          .55*sin(theta*3+phase)*cp+
          .30*cos(theta*5-phi*2.2+phase*1.7)*cp+
          .15*sin(phi*4+phase*.8)
        )
      }
      if(displace)scale*=displace(u,v,theta,phi)
      o.x=st*cp*rx*scale
      o.y=sp*ry*scale
      o.z=ct*cp*rz*scale
      o.ao=T.MathUtils.lerp(aoBottom,aoTop,T.MathUtils.smoothstep(v,.05,.85))
      o.motion=motBase*(.35+.65*v)
    })
  }

  // Curved arched vault / curved beam (extruded along X, arching along Z or X).
  function arch(opts){
    const {
      span=6,width=3,thickness=.24,lift=.6,segs=14,
      axis='z',aoBottom=.72,aoTop=1,capEnds=true,...rest
    }=opts
    const halfSpan=span/2,halfW=width/2
    const profileAt=opts.profileAt??(t=>{
      const s=sin(t*PI)
      return [t*span-halfSpan,lift*s]
    })
    const baseOpts={...rest,grain:rest.grain??nextRand()}
    // Emit top, underside, and two side faces of the continuous arch ribbon
    const emitSide=(yOff,aoVal,flipSide)=>{
      grid(1,segs,{...baseOpts,flip:flipSide},(u,v,o)=>{
        const [aPos,yPos]=profileAt(v)
        const across=(u*2-1)*halfW
        if(axis==='z'){
          o.x=across;o.y=yPos+yOff;o.z=aPos
        }else{
          o.x=aPos;o.y=yPos+yOff;o.z=across
        }
        o.ao=aoVal
      })
    }
    // Top face & bottom face
    emitSide(thickness/2,aoTop,axis==='z')
    emitSide(-thickness/2,aoBottom,axis!=='z')
    // Left & right side cheeks
    for(const side of [-1,1]){
      grid(1,segs,{...baseOpts,flip:axis==='z'?(side<0):(side>0)},(u,v,o)=>{
        const [aPos,yPos]=profileAt(v)
        const dy=(u-.5)*thickness
        if(axis==='z'){
          o.x=side*halfW;o.y=yPos+dy;o.z=aPos
        }else{
          o.x=aPos;o.y=yPos+dy;o.z=side*halfW
        }
        o.ao=T.MathUtils.lerp(aoBottom,aoTop,u)
      })
    }
    // End caps closing t = 0 and t = 1 cross-sections (essential for suspended beams like torii kasagi)
    if(capEnds){
      for(const endT of [0,1]){
        const [aPos,yPos]=profileAt(endT)
        grid(1,1,{...baseOpts,flip:axis==='z'?(endT===0):(endT===1)},(u,v,o)=>{
          const across=(u*2-1)*halfW
          const dy=(v-.5)*thickness
          if(axis==='z'){
            o.x=across;o.y=yPos+dy;o.z=aPos
          }else{
            o.x=aPos;o.y=yPos+dy;o.z=across
          }
          o.ao=T.MathUtils.lerp(aoBottom,aoTop,v)
        })
      }
    }
  }

  function finish(){
    if(!cells.size){
      return {meshes:[],stats:{cells:0,vertices:0,triangles:0,farTriangles:0,fineTriangles:0}}
    }
    const material=environment
      ?surfaceMaterial(environment,{lanterns,parametric:true})
      :parametricClassicMaterial({clock,wind,legacy})
    material.foliage=hasPlants?foliageMap():null
    material.uniforms.foliage={value:material.foliage}

    const meshes=[]
    let totalVerts=0,totalFar=0,totalFine=0

    for(const [cellKey,cell] of cells){
      const vertCount=cell.pos.length/3
      if(!vertCount)continue
      const proxyCount=cell.proxy.length
      const farCount=proxyCount+cell.far.length
      const canopyCount=farCount+cell.canopy.length
      const fineCount=cell.canopy.length+cell.fine.length
      const fullCount=farCount+fineCount
      if(!fullCount)continue

      const IndexArray=vertCount<65536?Uint16Array:Uint32Array
      const indices=new IndexArray(fullCount)
      indices.set(cell.proxy)
      indices.set(cell.far,proxyCount)
      indices.set(cell.canopy,farCount)
      indices.set(cell.fine,canopyCount)

      const geometry=new T.BufferGeometry()
      const posAttr=new T.BufferAttribute(new Float32Array(cell.pos),3)
      const normAttr=new T.BufferAttribute(new Float32Array(cell.norm),3)
      const colAttr=new T.BufferAttribute(new Float32Array(cell.color),3)
      const surfAttr=new T.BufferAttribute(new Float32Array(cell.surface),1)
      const metaAttr=new T.BufferAttribute(new Float32Array(cell.meta),4)
      const idxAttr=new T.BufferAttribute(indices,1)

      geometry.setAttribute('position',posAttr)
      geometry.setAttribute('normal',normAttr)
      geometry.setAttribute('aColor',colAttr)
      geometry.setAttribute('aSurface',surfAttr)
      geometry.setAttribute('aMeta',metaAttr)
      if(cell.uv.length){
        geometry.setAttribute('uv',new T.BufferAttribute(new Float32Array(cell.uv),2))
      }
      geometry.setIndex(idxAttr)
      geometry.computeBoundingBox()
      geometry.computeBoundingSphere()

      const mesh=new T.Mesh(geometry,material)
      mesh.name='parametric:'+cellKey
      const localBox=geometry.boundingBox.clone()
      const worldBox=localBox.clone()
      const lod={proxyCount,farCount,canopyCount,fullCount,farDist,box:localBox,worldBox,cellKey}
      mesh.userData.townLod=lod

      if(fineCount>0){
        mesh.onBeforeRender=(renderer,_scene,camera,geo)=>{
          const isMirror=Boolean(camera?.userData?.isMirror||renderer?.clippingPlanes?.length)
          if(isMirror||camera?.isOrthographicCamera){
            geo.setDrawRange(0,lod.farCount)
            return
          }
          // Keep solid crown proxies for shadows/mirrors, skip them behind cutout leaves.
          const start=lod.proxyCount??0
          if(!camera?.position){
            geo.setDrawRange(start,lod.fullCount-start)
            return
          }
          worldBox.copy(localBox)
          if(!mesh.matrixWorld.equals(identityMatrix))worldBox.applyMatrix4(mesh.matrixWorld)
          const limit=camera.userData?.lowQuality?farDist*.72:farDist
          const dist=worldBox.distanceToPoint(camera.position)
          // Keep the main leaf silhouette beyond the range of individual twigs.
          if(dist<=limit*2.6){
            geo.setDrawRange(start,(dist<=limit?lod.fullCount:lod.canopyCount)-start)
          }else if(lod.farVisible){
            geo.setDrawRange(start,lod.farVisible)
          }else geo.setDrawRange(0,lod.farCount)
        }
      }

      if(environment&&casts){
        mesh.layers.enable(sunLayer)
        invalidateSunMap(environment)
      }

      parent.add(mesh)
      meshes.push(mesh)
      totalVerts+=vertCount
      totalFar+=farCount/3
      totalFine+=fineCount/3
    }

    cells.clear()
    return {
      meshes,
      stats:{
        cells:meshes.length,
        vertices:totalVerts,
        triangles:totalFar+totalFine,
        farTriangles:totalFar,
        fineTriangles:totalFine
      }
    }
  }

  return {
    push,pop,withFrame,
    grid,bevelBox,lathe,tube,displacedDome,arch,
    finish
  }
}

const identityMatrix=new T.Matrix4()

// Reusable beveled unit-box BufferGeometry for stair treads (1x1x1 centered at origin,
// chamfered top-front +Z/+Y lip + soft side edges so InstancedMesh steps catch rain highlights).
export function createBeveledStepGeometry({bevelZ=.065,bevelY=.08,bevelX=.018}={}){
  const b=createMeshBuilder(new T.Group(),null,{cellSize:100,includeUv:true})
  const bx=bevelX,by=bevelY,bz=bevelZ
  // Build custom chamfered tread prism: flat bottom (-0.5), gentle crowned top (+0.5),
  // chamfered front nosing at +Z/+Y where players and rain light hit directly.
  // Extrude 2D YZ profile along X with subtle end bevels.
  const prof=[
    [-.5,-.5],
    [.5,-.5],
    [.5,.5-by],
    [.5-bz*.42,.5-by*.28],
    [.5-bz,.5],
    [-.5+bz*.35,.5],
    [-.5,.5-by*.35],
    [-.5,-.5]
  ]
  const xStops=[-.5,-.5+bx,.5-bx,.5]
  const xScale=[.975,1,1,.975]
  // Side wrap along X (u = profile around YZ, v = X from -0.5 to +0.5)
  // Check normal: du along profile (counter-clockwise in ZY? Wait: +Z to +Y -> cross +X gives outward!)
  b.grid(prof.length-1,xStops.length-1,{wrapU:true,flip:true},(u,v,o)=>{
    const pi=Math.round(u*(prof.length-1))
    const xi=Math.round(v*(xStops.length-1))
    const sc=xScale[xi]
    o.x=xStops[xi]
    o.z=prof[pi][0]*sc
    o.y=prof[pi][1]*sc
  })
  // Left & right end caps at x = -0.5 and x = +0.5
  for(const side of [-1,1]){
    b.grid(prof.length-1,1,{wrapU:true,flip:side>0},(u,v,o)=>{
      const pi=Math.round(u*(prof.length-1))
      const r=(1-v)*.975
      o.x=side*.5
      o.z=prof[pi][0]*r
      o.y=prof[pi][1]*r
    })
  }
  const {meshes}=b.finish()
  const src=meshes[0].geometry
  // Return a clean BufferGeometry with standard position, normal, uv only (for InstancedMesh compatibility)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',src.getAttribute('position').clone())
  geo.setAttribute('normal',src.getAttribute('normal').clone())
  geo.setAttribute('uv',src.getAttribute('uv').clone())
  geo.setIndex(src.getIndex().clone())
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  src.dispose()
  meshes[0].material.dispose()
  return geo
}

// Reusable chamfered curb-stone unit geometry (1x1x1 centered at origin, beveled top edges).
export function createBeveledCurbGeometry({bevel=.12}={}){
  const b=createMeshBuilder(new T.Group(),null,{cellSize:100,includeUv:true})
  b.bevelBox(0,0,0,1,1,1,{bevel,skipBottom:true})
  const {meshes}=b.finish()
  const src=meshes[0].geometry
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',src.getAttribute('position').clone())
  geo.setAttribute('normal',src.getAttribute('normal').clone())
  geo.setAttribute('uv',src.getAttribute('uv').clone())
  geo.setIndex(src.getIndex().clone())
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  src.dispose()
  meshes[0].material.dispose()
  return geo
}
