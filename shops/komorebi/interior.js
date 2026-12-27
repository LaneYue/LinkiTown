import * as T from 'three'
import {tastingNotes} from './tablet.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Shop-local metres, no external assets or global lights. The street renders the
// same geometry in its wet pavement pass. Bake the shape data once, not per frame.
const WOOD=1, UPRIGHT=2, END=3, HIDE=4, METAL=5, GLAZE=6, SHINE=7, FELT=8, EMIT=9, OPAL=10, LEAF=11
const H=Math.PI/2, UPPER=3.06, STREET=.012

function finishMap(){
  // Four repeatable height/colour channels: quarter sawn oak, upholstery,
  // variation at larger scales and the small grooves on spun metal.
  const n=512, bytes=new Uint8Array(n*n*4)
  let seed=737
  const next=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const noise=Float32Array.from({length:n*n},()=>next()-.5)
  const rnd=(a,b)=>noise[(a&(n-1))+(b&(n-1))*n]
  const {cos,sin,floor,PI}=Math
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=i*2*PI/n,y=j*2*PI/n, offset=4*(i+j*n)
    const cloud=sin(3*x-2*y)+cos(6*y+.4*sin(x))+cos(y+2*x)
    const curl=sin(11*y+sin(x*3))*.45+sin(y*2+x)*.8+cloud*.3
    const line=y*28+curl*1.5+1.8*sin(x+sin(y*4))
    bytes[offset]=T.MathUtils.clamp(158+35*rnd(floor(i/55),j)+23*sin(line)+11*cos(line*3)+
      26*rnd(i>>4,j)+21*rnd(i,j)+10*cloud-42*Math.max(0,sin(line*2)-.62),0,255)
    bytes[offset+1]=160+82*rnd(i,j)+27*rnd(i>>1,j>>1)+14*cloud
    bytes[offset+2]=140+24*cloud+26*rnd(i,j)
    bytes[offset+3]=165+31*rnd(1,j)+22*rnd(i,j)
  }
  const map=new T.DataTexture(bytes,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.anisotropy=4;map.needsUpdate=true
  return map
}

function finish(ctx){
  const grain=finishMap()
  ctx.onDispose?.(()=>grain.dispose())
  const chunks=ctx.lighting?.chunks
  const vertexShader=chunks?`
      ${chunks.vertexPars}
      attribute vec4 tint;
      varying vec4 paint;
      varying vec3 p, ns, v;
      void main(){
        p=position;
        ns=normal;
        paint=tint;
        ${chunks.vertexWorld}
        v=(cameraPosition-vTownWorldPos)*mat3(modelMatrix);
        ${chunks.vertexTail}
      }`:`
      attribute vec4 tint;
      varying vec4 paint;
      varying vec3 p, ns, v;
      void main(){
        p=position;
        ns=normal;
        paint=tint;
        vec4 world=modelMatrix*vec4(position,1.);
        v=(cameraPosition-world.xyz)*mat3(modelMatrix);
        gl_Position=projectionMatrix*viewMatrix*world;
      }`
  const fragmentShader=`
      ${chunks?chunks.fragmentPars:''}
      uniform sampler2D grain;
      uniform float daylight;
      varying vec3 p,ns,v;
      varying vec4 paint;
      float pool(vec2 r){return 1./(1.+dot(r,r));}
      float line(float d,float w){return 1./(1.+d*d*w);}
      float stride(float x,float sep){return mod(x+.5*sep,sep)-.5*sep;}
      void main(){
        ${chunks?'#include <clipping_planes_fragment>':''}
        vec3 n=normalize(ns), view=normalize(v);
        ${chunks?'vec3 Nw=normalize(vTownWorldNormal)*(gl_FrontFacing?1.:-1.); vec3 Vw=normalize(cameraPosition-vTownWorldPos);':''}
        float upstairs=step(3.02,p.y);
        float height=p.y-3.06*upstairs;
        float k=paint.a;
        vec3 albedo=paint.rgb;
        float fres=1.-clamp(dot(view,n),0.,1.);
        vec3 r=reflect(-view,n);
        vec2 plank=vec2(p.x+p.z*abs(n.x),p.z*abs(n.y)+p.y*(1.-abs(n.y)));
        if(k>1.5&&k<2.5)plank=vec2(p.y,p.x+p.z*abs(n.x));
        if(k>2.5&&k<3.5)plank=vec2(p.z,p.x*abs(n.y)+p.y*(1.-abs(n.y)));
        vec4 map=texture2D(grain,plank*vec2(.62,1.24));
        // A grazing highlight should break along the cut of the wood.
        float micro=mix(map.r,map.g,step(3.5,k));
        float polishDepth=k<.5?0.:k<3.5?.00074:k<4.5?.00054:k<6.5?.00023:.00043;
        vec3 dpdx=dFdx(p),dpdy=dFdy(p);
        vec3 grad=cross(dpdy,n)*dFdx(micro)+cross(n,dpdx)*dFdy(micro);
        vec3 offset=grad*polishDepth/max(length(cross(dpdx,dpdy)),1.e-8);
        n=normalize(n-clamp(offset,vec3(-.19),vec3(.19)));
        r=reflect(-view,n);
        float bar=pool(vec2(stride(p.x+4.56,.88)*4.05,(p.z+.43)*2.25));
        float tables=pool(vec2(stride(p.x-2.76,1.68)*2.4,(p.z+.56)*2.12));
        float upper=pool(vec2(stride(p.x+4.45,1.38)*2.3,(p.z+.25)*2.0));
        float soft=pool(vec2((p.x-3.48)*1.2,(p.z+4.67)*1.6));
        float work=line(p.z+2.4,7.)*smoothstep(.4,1.5,height);
        float shelves=line(p.z+2.18,7.)*(line(p.y-1.24,7.)+line(p.y-2.50,10.));
        float light=mix(p.x<0.?bar*1.18+work*.9:tables+.96*soft+.76*shelves,
            p.x<.69?upper*.85:line(p.z-.6,1.85)*.48,upstairs);
        // The counter sees a thin row of ceiling downlights, the banquette
        // picks up broader reflections of the two warm opal pendants.
        vec2 q=p.xz+r.xz*(2.57-height)/max(.06,r.y);
        float bulb=pool(vec2(stride(q.x+4.56,.88)*8.,(q.y+.45)*9.))*step(.12,r.y);
        float lamp=pool(vec2(stride(q.x+4.45,1.38)*2.4,(q.y+.25)*2.4))*step(.12,r.y);
        float shade=.57+.35*n.y+.115*n.z-.067*n.x;
        shade*=.57+.43*smoothstep(0.,.84,height);
        vec3 illumination=vec3(.35,.31,.307)+vec3(1.,.731,.457)*light*1.32;
        #ifdef TOWN_LIGHTING
          float nlW=dot(Nw,uSun);
          float visW=townShadowVisibility(vTownWorldPos,Nw,nlW);
          bool onTerrace=upstairs>.5&&p.x>.86;
          if(onTerrace){
            float lantern=pool(vec2((p.x-3.09)*2.2,(p.z+2.78)*2.2))*line(height-.64,2.9);
            illumination=townAmbientFill(Nw,visW)+uSunColor*broadLight(nlW)*visW+vec3(2.65,1.36,.45)*lantern*mix(.35,1.,uLamps);
          }else{
            float winOpen=max(smoothstep(-4.3,1.3,p.z)*.52,step(.25,p.x)*(1.-smoothstep(-5.4,-4.1,p.z))*.48);
            illumination+=(townAmbientFill(Nw,visW)*.55+uSunColor*broadLight(nlW)*visW*.35)*winOpen*uDay;
          }
        #else
          illumination+=daylight*vec3(.65,.78,.94)*smoothstep(-4.3,1.3,p.z);
        #endif
        float under=pool(vec2((p.y-1.99)*5.,(p.z+2.87)*8.));
        illumination+=vec3(.88,.68,.40)*under;
        float base=pool(vec2((height-.80)*7.,(p.z+.25)*6.));
        illumination+=vec3(1.,.68,.28)*base*(1.-upstairs)*.78;
        #ifndef TOWN_LIGHTING
          if(upstairs>.5 && p.x>.86){
            float lantern=pool(vec2((p.x-3.09)*2.2,(p.z+2.78)*2.2))*line(height-.64,2.9);
            illumination+=vec3(.207,.289,.39)+vec3(2.65,1.36,.45)*lantern;
          }
        #endif
        if(upstairs>.5&&p.x < -4.68)illumination+=vec3(1.,.63,.31)*pool(vec2((p.z+1.47)*1.8,(height-1.18)*1.9));
        if(p.x < -4.91)illumination+=vec3(.84,.65,.39)*pool(vec2((height-1.44)*1.7,(p.z+.86)*1.27));
        float edgeAO=1.-.28*line(height-2.826,950.);
        if(p.x<-.92&&upstairs<.5&&height>2.7){
          float bars=min(abs(stride(p.x+5.314,.609)),abs(stride(p.z-.078,.595)));
          edgeAO*=1.-.49*line(bars,280.);
        }
        shade*=edgeAO;
        illumination+=vec3(.045,.095,.13)*smoothstep(-1.,1.,p.z);
        vec3 col=albedo*shade*illumination;
        float polish=smoothstep(.6,1.,r.y)*(.36+.64*line(stride(r.x+.16,.74),65.));
        if(k>.5&&k<3.5){
          col*=.22+map.r*1.26;
          col+=vec3(.088,.056,.035)*polish*(.09+fres);
          col+=vec3(.99,.68,.39)*polish*(.033+.08*fres)*(.35+map.r);
          col+=vec3(.024,.016,.008)*fres*fres;
        }else if(k>3.5&&k<4.5){
          vec4 hide=texture2D(grain,plank*5.);
          col*=.41+.85*hide.g+.14*(map.b-.5);
          float seam=.42+.58*smoothstep(.408,.46,height);
          col*=.76+.23*seam;
          float ripple=.02*hide.b+.08*hide.g;
          float sheen=line(r.y-.53+ripple,125.)+line(r.y+.23-ripple,150.)*.46;
          col+=vec3(.15,.17,.15)*(.012+fres*fres*.67+polish*.28+sheen*.29)*(.45+hide.g);
          col+=vec3(.17,.118,.070)*lamp*.45;
        }else if(k>4.5&&k<5.5){
          float strip=line(abs(r.y+.08)-.53,240.)+.52*line(r.y-.2,310.);
          float glint=line(r.x+.59,205.)+line(r.z-.78,170.);
          vec3 chrome=mix(vec3(.065,.054,.05),vec3(.29,.27,.25),smoothstep(-.3,.7,r.y));
          col=albedo*(chrome+.65*strip+glint*vec3(.59,.44,.33)+.13*fres)*(.62+map.a*.58);
          col*=.55+.45*smoothstep(.0,.28,height);
          #ifdef TOWN_LIGHTING
            float shineM=specular(Nw,Vw,uSun,.26,.22);
            float specM=shapeSpecular(shineM,.26,uNprSpecular,.20,.11);
            col+=uSunColor*albedo*specM*townShadowVisibility(vTownWorldPos,Nw,dot(Nw,uSun))*(onTerrace?.85:.32*uDay);
          #endif
        }else if(k>5.5&&k<6.5){
          col+=vec3(.31,.25,.17)*(polish+fres*.39);
          #ifdef TOWN_LIGHTING
            float shineG=specular(Nw,Vw,uSun,.20,.04);
            float specG=shapeSpecular(shineG,.20,uNprSpecular,.17,.09);
            col+=uSunColor*specG*townShadowVisibility(vTownWorldPos,Nw,dot(Nw,uSun))*(onTerrace?.9:.35*uDay);
          #endif
        }else if(k>6.5&&k<7.5){
          col*=.036+1.52*map.r;
          col+=vec3(.94,.60,.34)*polish*(.066+.11*fres)*(.4+map.r);
          col+=vec3(.09,.092,.099)*fres*fres;
          col+=vec3(1.,.78,.49)*mix(.75*bulb,.28*lamp,upstairs)*(.55+map.r);
          col+=vec3(.092,.073,.06)*line(stride(r.x+.15,.65),470.)*smoothstep(.14,.54,r.y);
        }else if(k>7.5&&k<8.5){
          col*=.42+map.g*.89;
          // Dense dyed duck cloth on the low chairs: quiet weave and a cool
          // rolled rim, not the glossy reflectance of the upstairs leather.
          if(upstairs>.5 && p.x>1.4 && p.z< -1.72){
            vec4 weave=texture2D(grain,plank*vec2(3.8,5.));
            col*=.70+.50*weave.g;
            col+=vec3(.035,.041,.056)*pow(fres,2.6)*(.57+.55*weave.b);
          }
        }else if(k>8.5&&k<9.5){col=albedo;}
        else if(k>9.5&&k<10.5){
          col=mix(vec3(1.,.85,.64),vec3(.99,.51,.18),clamp(.52*fres+.45*n.y,0.,1.));
        }else if(k>10.5&&k<11.5){
          col=albedo*(.62+.29*abs(n.y)+.21*map.b);
          col+=vec3(.12,.119,.074)*(.41*polish+.31*fres*fres);
          #ifdef TOWN_LIGHTING
            if(onTerrace)col=townEvaluateLighting(albedo,vTownWorldPos,Nw,Vw,.66,0.,1.,0.,.22,.12,.24);
          #endif
        }
        if(k>.5&&k<8.5){
          // Reflection of the street-facing mullions in lacquered tables.
          vec2 hit=vec2(p.x,height)+r.xy*(.96-p.z)/max(.04,r.z);
          float glass=(1.-smoothstep(4.72,5.56,abs(hit.x)))*(1.-smoothstep(.72,1.23,abs(hit.y-1.6)));
          float rail=smoothstep(.012,.116,abs(stride(hit.x+.06,1.38)));
          float viewWindow=smoothstep(.045,.45,r.z)*glass*(.29+.71*rail);
          float clearcoat=k>6.5&&k<7.5?.111:k>4.5&&k<5.5?.25:.039;
          col+=mix(vec3(.14,.23,.38),vec3(.68,.84,1.),daylight)*viewWindow*(clearcoat+.24*fres*fres);
        }
        gl_FragColor=vec4(col,1.);
        ${chunks?chunks.fragmentTail:'#include <colorspace_fragment>'}
      }`
  const uniforms={grain:{value:grain},daylight:{get value(){return ctx.weather?.daylight??0}}}
  return ctx.lighting
    ?ctx.lighting.createShaderMaterial({uniforms,side:T.DoubleSide,vertexShader,fragmentShader})
    :new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader,fragmentShader})
}

function workshop(ctx){
  const material=finish(ctx)
  const unit=new T.BoxGeometry(),round=new T.CylinderGeometry(.5,.5,1,18)
  const tube=new T.CylinderGeometry(.5,.5,1,8),ball=new T.SphereGeometry(.5,12,8)
  const thread=new T.CylinderGeometry(.5,.5,1,5,1,true),stud=new T.IcosahedronGeometry(.5,0)
  const v=new T.Vector3(),nn=new T.Vector3(),scale=new T.Vector3(),position=new T.Vector3()
  const m=new T.Matrix4(),normals=new T.Matrix3(),tint=new T.Color(),quat=new T.Quaternion()
  const upward=new T.Vector3(0,1,0),angles=new T.Euler()
  const buffer=()=>({points:[],perp:[],rgba:[],index:[]})
  const fixtures=buffer(),forms=new Map()
  let chunk=fixtures
  function add(geometry,x,y,z,w,h,d,c,kind=0,rx=0,ry=0,rz=0){
    if(rx?.isQuaternion)quat.copy(rx)
    else quat.setFromEuler(angles.set(rx,ry,rz,'YXZ'))
    m.compose(position.set(x,y,z),quat,scale.set(w,h,d))
    normals.getNormalMatrix(m)
    tint.set(c)
    const {points,perp,rgba,index}=chunk,n=points.length/3
    const {position:p,normal}=geometry.attributes
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(m)
      nn.fromBufferAttribute(normal,i).applyNormalMatrix(normals)
      points.push(v.x,v.y,v.z);perp.push(nn.x,nn.y,nn.z)
      rgba.push(tint.r,tint.g,tint.b,kind)
    }
    if(geometry.index)for(const j of geometry.index.array)index.push(n+j)
    else for(let j=0;j<p.count;j++)index.push(n+j)
  }
  function flush(name,batch){
    const geometry=new T.BufferGeometry()
    const attr=(key,array,stride)=>geometry.setAttribute(key,new T.Float32BufferAttribute(array,stride))
    attr('position',batch.points,3);attr('normal',batch.perp,3);attr('tint',batch.rgba,4)
    geometry.setIndex(batch.index)
    const mesh=new T.Mesh(geometry,material);mesh.name=name
    ctx.root.add(mesh)
    ctx.lighting?.markShadow(mesh,{cast:false,receive:true,dynamic:false})
    return mesh
  }
  function separate(name,fn){
    const prev=chunk;chunk=buffer()
    fn()
    const mesh=flush(name,chunk)
    chunk=prev;return mesh
  }
  const box=(...a)=>add(unit,...a),disc=(...a)=>add(round,...a),orb=(...a)=>add(a[3]<.024&&a[4]<.024&&a[5]<.024?stud:ball,...a)
  const bevel=(x,y,z,w,h,d,r,c,k,rx=0,ry=0,rz=0)=>{
    const key=[w,h,d,r].join('/')
    if(!forms.has(key))forms.set(key,new RoundedBoxGeometry(w,h,d,r>=.045?2:1,r))
    add(forms.get(key),x,y,z,1,1,1,c,k,rx,ry,rz)
  }
  const rod=(x1,y1,z1,x2,y2,z2,d,c,k=METAL)=>{
    const delta=new T.Vector3(x2-x1,y2-y1,z2-z1)
    const length=delta.length()
    add(d<.014?thread:tube,(x1+x2)*.5,(y1+y2)*.5,(z1+z2)*.5,d,length,d,c,k,
      new T.Quaternion().setFromUnitVectors(upward,delta.normalize()))
  }
  const ring=(x,y,z,r,wire,c,k,rx=H,ry=0)=>{
    const shape=new T.TorusGeometry(r,wire,5,22)
    add(shape,x,y,z,1,1,1,c,k,rx,ry);shape.dispose()
  }
  const profile=(x,y,z,path,c,k=0,segments=18)=>{
    const shape=new T.LatheGeometry(path.map(([r,h])=>new T.Vector2(r,h)),segments)
    add(shape,x,y,z,1,1,1,c,k);shape.dispose()
  }
  // Bent plywood with nine actual bore holes, shared by the eleven chairs.
  const board=new T.Shape(),half=.23,r=.027
  board.moveTo(-half+r,-.097)
  board.lineTo(half-r,-.097);board.quadraticCurveTo(half,-.097,half,-.07)
  board.lineTo(half,.07);board.quadraticCurveTo(half,.097,half-r,.097)
  board.lineTo(-half+r,.097);board.quadraticCurveTo(-half,.097,-half,.07)
  board.lineTo(-half,-.07);board.quadraticCurveTo(-half,-.097,-half+r,-.097)
  for(let n=-1;n<=1;n++)for(let j=-1;j<=1;j++){
    const hole=new T.Path()
    hole.absarc(n*.084,j*.052,.011,0,Math.PI*2,true)
    board.holes.push(hole)
  }
  const ply=new T.ExtrudeGeometry(board,{depth:.023,bevelEnabled:false,curveSegments:4})
  const pos=ply.getAttribute('position')
  for(let i=0;i<pos.count;i++)pos.setZ(i,pos.getZ(i)-.0115-.69*pos.getX(i)**2)
  ply.computeVertexNormals()
  const back=(x,y,z,c,dir)=>add(ply,x,y,z,1,1,1,c,WOOD,.208,dir<0?Math.PI:0)
  // Folded blades; their midrib is raised and the tips hang below the stem.
  const blade=new T.BufferGeometry()
  blade.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, -.44,.10,.26,0,.21,.26,.44,.10,.26,-.5,.065,.58,0,.16,.58,.5,.065,.58,
    -.273,-.11,.86,0,-.07,.86,.273,-.11,.86,0,-.21,1
  ],3))
  blade.setIndex([0,1,2,0,2,3,1,4,5,1,5,2,2,5,6,2,6,3,4,7,8,4,8,5,5,8,9,5,9,6,7,10,8,8,10,9])
  blade.computeVertexNormals()
  const leaf=(x,y,z,w,len,c,yaw,pitch)=>add(blade,x,y,z,w,len,len,c,LEAF,pitch,yaw)
  // Parametric strips follow bent seating, tensioned canvas and stitched edges.
  // The surfaces share the room batch; no extra render passes or draw calls.
  function surface(columns,rows,at,c,k){
    const base=chunk.points.length/3
    tint.set(c)
    const a=new T.Vector3(),b=new T.Vector3(),n=new T.Vector3()
    for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
      const u=i/columns,v=j/rows,delta=.0004
      const p=at(u,v)
      a.fromArray(at(Math.min(1,u+delta),v)).sub(nn.fromArray(at(Math.max(0,u-delta),v)))
      b.fromArray(at(u,Math.min(1,v+delta))).sub(nn.fromArray(at(u,Math.max(0,v-delta))))
      n.crossVectors(a,b).normalize()
      chunk.points.push(...p);chunk.perp.push(n.x,n.y,n.z)
      chunk.rgba.push(tint.r,tint.g,tint.b,k)
      if(i<columns&&j<rows){
        const l=base+j*(columns+1)+i,t=l+columns+1
        chunk.index.push(l,l+1,t,l+1,t+1,t)
      }
    }
  }
  const parts={box,disc,orb,bevel,rod,ring,profile,separate,back,leaf,surface}
  return {...parts,finish(){
    flush('Sonder · joinery, ceramic & lighting',fixtures)
    for(const g of [unit,round,tube,ball,thread,stud,ply,blade,...forms.values()])g.dispose()
  }}
}

// One transparent batch for all soft contact shadows and shallow glows; no
// postprocessing, offscreen buffers or scene-level lights.
function decals(ctx){
  const xyz=[],tex=[],tint=[],index=[]
  function patch(x,y,z,w,h,c,opacity,rx=-H,ry=0){
    const offset=xyz.length/3,tone=new T.Color(c)
    const angle=new T.Euler(rx,ry,0,'YXZ')
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const p=new T.Vector3(a*w/2,b*h/2,0).applyEuler(angle)
      xyz.push(p.x+x,p.y+y,p.z+z)
      tex.push(a,b);tint.push(tone.r,tone.g,tone.b,opacity)
    }
    index.push(offset,offset+1,offset+2,offset,offset+2,offset+3)
  }
  const shadow=(x,y,z,w,h=.6,alpha=.55)=>patch(x,y+.003,z,w,h,0x170e08,alpha)
  const glow=(x,y,z,w,h,alpha=.35,ax=0,ay=0)=>patch(x,y,z,w,h,0xffba62,alpha,ax,ay)
  return {shadow,glow,finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
    geo.setAttribute('tint',new T.Float32BufferAttribute(tint,4));geo.setIndex(index)
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      vertexShader:`attribute vec4 tint;
        varying vec4 hue; varying vec2 u;
        void main(){hue=tint;u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec4 hue;varying vec2 u;
        void main(){
          float f=max(0.,1.-dot(u,u));
          gl_FragColor=vec4(hue.rgb,hue.a*f*f);
          #include <colorspace_fragment>
        }`
    })
    const accents=new T.Mesh(geo,material)
    accents.name='Sonder · ambient occlusion and soft tungsten spill'
    ctx.root.add(accents)
  }}
}

const WALNUT=0x985633,HONEY=0xc58753,OAK=0xb77a4d,COCOA=0x603c2c,DARK=0x342a29,
  BRASS=0xf5bc70,STEEL=0xdad9cf,PINE=0x174837,STITCH=0x633a25,BONE=0xeee4d2,
  SHADE=0x32403d,IVORY=0xffe2ae

// A single in-memory textured print for each sign or dial.
function print(ctx,name,x,y,z,w,h,painter){
  let map
  if(typeof document!=='undefined'){
    const card=document.createElement('canvas')
    const width=card.width=w<.5?512:1536,height=card.height=Math.round(width*h/w)
    painter(card.getContext('2d'),width,height)
    map=new T.CanvasTexture(card);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  }
  const mat=new T.MeshBasicMaterial(map?{map}:{color:BONE})
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat)
  mesh.position.set(x,y,z);mesh.name=name;ctx.root.add(mesh)
  return mesh
}

function radioDial(g,w,h){
  g.scale(w/1536,w/1536);h*=1536/w;w=1536
  g.fillStyle='#332b22';g.fillRect(0,0,w,h)
  const light=g.createLinearGradient(w*.5,0,w*.5,h)
  light.addColorStop(0,'#ecb552');light.addColorStop(.65,'#ffe3aa');light.addColorStop(1,'#dfa659')
  g.fillStyle=light;g.fillRect(10,10,w-20,h-20)
  g.fillStyle='#563316';g.textAlign='center';g.textBaseline='middle'
  g.font='bold 116px Georgia,serif';g.fillText('J A Z Z   •   F M',w*.5,h*.28)
  for(let i=0;i<=64;i++){
    const x=71+i*(w-142)/64
    g.fillRect(x,h*.49,4,i%8?28:60)
    if(i%8===0){g.font='bold 51px sans-serif';g.fillText(String(88+i/4),x,h*.78)}
  }
  g.fillStyle='#bd5025';g.fillRect(w*.64,h*.43,8,h*.46)
}

export function buildInterior(ctx){
  const shop=workshop(ctx),fx=decals(ctx)
  const {box,bevel,disc,rod,orb,ring,profile,separate,back,leaf,surface}=shop
  const {glow,shadow}=fx
  const solid=(x,y,z,w,h,d,blocksSight=false)=>ctx.cuboid?.(x,y,z,w,h,d,{blocksSight})
  const seats=[]
  const {cos,sin,PI}=Math
  const counter=[-1.38,1.005,-.92],display=[-1.38,1.005,-1.68]

  function downlight(x,top,z,length){
    const y=top-length
    disc(x,top-.019,z,.091,.037,.091,DARK)
    if(length>.2)disc(x,y+length*.5,z,.012,length-.02,.012,0x312322)
    disc(x,y+.06,z,.075,.128,.075,0x463930,METAL)
    disc(x,y+.008,z,.077,.012,.077,BRASS,METAL)
    disc(x,y-.005,z,.061,.012,.061,0xffe4b8,EMIT)
    glow(x,y-.01,z+.035,.33,.28,.135)
  }
  function globe(x,y,z,size){
    disc(x,y+.009,z,.16,.018,.16,BRASS,METAL)
    disc(x,y+size*.31,z,.038,size*.6,.038,BRASS,METAL)
    orb(x,y+size*.94,z,size,size,size,0xffe4ae,OPAL)
    glow(x,y+size*.94,z+.07,size*2.4,size*2.3,.18)
    glow(x+.07,y+size*.94,z,size*2.4,size*2.3,.18,0,H)
  }
  function pendant(x,top,z,y,r){
    disc(x,top-.021,z,.118,.041,.118,COCOA,METAL)
    rod(x,top-.032,z,x,y+.62*r,z,.009,0x332825,0)
    disc(x,y+.61*r,z,.069,.109,.069,BRASS,METAL)
    profile(x,y,z,[[.032,.74*r],[r*.24,.664*r],[.41*r,.517*r],[.573*r,.345*r],
      [.578*r,.301*r],[.527*r,.301*r],[.305*r,.41*r]],0xd49649,METAL,24)
    orb(x,y,z,r,r,r,IVORY,OPAL)
    ring(x,y+.30*r,z,r*.532,.005,0xf3b968,METAL)
    glow(x,y,z+r*.28,r*2.45,r*2.45,.17)
    glow(x+r*.28,y,z,r*2.45,r*2.45,.17,0,H)
  }

  function rubberTree(x,y,z,h,count=19){
    profile(x,y,z,[[0,0],[.103,.009],[.131,.032],[.153,.259],
      [.153,.284],[.14,.289],[.135,.251]].map(([w,t])=>[w*h,t*h]),0xdfccb5,GLAZE)
    disc(x,y+.265*h,z,.278*h,.021*h,.278*h,0x533421,FELT)
    shadow(x,y,z,h*.615,.592*h,.72)
    for(let i=0;i<count;i++){
      const a=i*2.40, t=i/count
      const px=x+.120*h*sin(a)*(1.-t*.29),pz=z+.120*h*cos(a)*(1.-t*.29)
      const py=y+h*(.41+t*.44)
      rod(x,y+.261*h,z,px,py,pz,.008*h,0x776e42,0)
      leaf(px,py,pz,(.117+.029*cos(a))*h,(.147+.043*sin(3*a))*h,
        [0x385c40,0x2c523c,0x607644,0x477255][i%4],a,-t*.63+.28*cos(2*a))
    }
  }
  function trailing(x,y,z,n){
    for(let side=0;side<2;side++){
      let a=x,b=y
      for(let i=0;i<n-side*3;i++){
        const ax=x+.062*sin(.63*i+side*4),by=b-.055
        rod(a,b,z,ax,by,z,.0036,0x536239,0)
        leaf(ax,by,z,.052,.079,side?0x466740:0x657548,(i%2?1.2:-1.2),.62)
        a=ax;b=by
      }
    }
  }
  function vinyl(x,y,z,r,cover,ink,turn=0){
    box(x,y,z,r,r,.022,cover,FELT,0,turn)
    const point=(u,v,d)=>[x+u*cos(turn)+d*sin(turn),y+v,z-u*sin(turn)+d*cos(turn)]
    disc(...point(0,.007,.013),r*.74,.007,r*.74,ink,0,H,turn)
    disc(...point(0,.007,.017),r*.25,.008,r*.25,BONE,FELT,H,turn)
    box(...point(0,-r*.405,.013),r*.64,.007,.007,BONE,FELT,0,turn)
  }

  function sprig(x,y,z,h=.34){
    const scale=h/.34
    const p=[[.001,0],[.039,0],[.051,.030],[.048,.095],[.019,.13],[.018,.17],[.013,.17],[.012,.14]]
    profile(x,y,z,p.map(([a,b])=>[a*scale,b*scale]),0xdec5a7,GLAZE)
    for(let i=0;i<5;i++){
      const a=i*2.17,L=(i%2?.08:.043)*scale
      const xt=x+cos(a)*L,zt=z+sin(a)*L,b=y+h*(.81+.09*sin(a))
      rod(x,y+h*.41,z,xt,b,zt,.0035*scale,0x645339,0)
      orb(xt,b,zt,.039*scale,.115*scale,.013*scale,i%2?0x7b9155:0x526c44,0,.7,a,.42)
      if(i%3===1)orb(xt,b+.046*scale,zt,.034*scale,.041*scale,.034*scale,0xe4b362)
    }
    shadow(x,y,z,.22*scale,.17*scale,.47)
  }

  function setSeat(id,mesh,x,y,z,table,tableMesh){
    // Eye looks just past the glass, also framing trees when the seat faces out.
    const [a,b,c]=table,look=[a,b+.11,c]
    const seat={id,x,y,z,eye:[x,y,z],look,table,mesh,tableMesh}
    seats.push(seat)
  }

  function chair(id,x,base,z,high,direction,table,tableMesh){
    const h=high?.735:.462
    const mesh=separate('Sonder · '+id,()=>{
      const dz=t=>z+t*direction
      const y=base+h
      for(const s of [-1,1]){
        const a=x+.19*s
        for(const side of [-1,1]){
          rod(x+s*.212,base+.023,dz(side*.208),a,y-.05,dz(side*.15),.023,STEEL)
          disc(x+s*.212,base+.019,dz(side*.208),.029,.034,.029,DARK)
        }
        rod(a,y-.049,dz(-.18),a,y-.049,dz(.16),.023,STEEL)
        rod(a,y-.05,dz(.16),a,y+.321,dz(.252),.021,STEEL)
        if(high)rod(a,base+.222,dz(-.202),a,base+.222,dz(.197),.017,STEEL)
      }
      if(high)rod(x-.193,base+.222,dz(-.202),x+.193,base+.222,dz(-.202),.021,STEEL)
      bevel(x,y-.019,z,.464,.047,.421,.021,high?0xad6941:HONEY,WOOD)
      back(x,y+.244,dz(.266),high?0xac633a:HONEY,direction)
      for(const a of [-1,1]){
        for(const b of [-1,1]){
          rod(x+a*.187,y+.244+b*.052,dz(.213+.012*b),x+a*.187,y+.244+b*.052,dz(.257+.011*b),.014,BRASS)
        }
      }
    })
    shadow(x,base,z,.88,.84,.57)
    solid(x,base+h*.5,z,.433,h,.424)
    setSeat(id,mesh,x,base+h+.727,z,table,tableMesh)
  }

  function cafeTable(name,x,base,z,top,r=.363){
    shadow(x,base,z,.95,.91,.67)
    solid(x,base+(top-base)/2,z,2*r-.04,top-base,2*r-.04)
    return separate('Sonder · '+name,()=>{
      const label=base>1?0x9a6340:0xa4623a
      profile(x,base,z,[[.001,0],[.215,0],[.224,.019],[.213,.032],[.107,.064],
        [.049,.08],[.035,.094],[.033,top-base-.08],[.125,top-base-.05]],STEEL,METAL,28)
      profile(x,top,z,[[.001,-.049],[r-.017,-.049],[r,-.035],[r,-.010],[r-.009,0],[0,0]],label,SHINE,42)
      ring(x,top-.035,z,r-.001,.003,BRASS,METAL)
      ring(x,top-.002,z,r-.035,.004,COCOA,WOOD)
      ring(x,base+.102,z,.034,.005,BRASS,METAL)
    })
  }

  // Individually upholstered so that interaction silhouettes never spill into
  // the next person's chair. Deep leather folds and piping have physical depth.
  function couch(id,x,base,z,w,face,table,tableMesh){
    const dz=t=>z+t*face
    const mesh=separate('Sonder · '+id,()=>{
      bevel(x,base+.191,z,w-.034,.178,.62,.024,0x995e3c,WOOD)
      bevel(x,base+.341,z,w-.014,.164,.656,.064,PINE,HIDE)
      // Individually padded channels terminate behind the lumbar roll and share the seat hit mesh.
      const count=Math.round(w/.19),pitch=(w-.014)/count
      bevel(x,base+.632,dz(.314),w-.014,.593,.103,.041,0x12382e,HIDE,.085*face)
      for(let i=0;i<count;i++){
        const cx=x+(i-(count-1)/2)*pitch
        bevel(cx,base+.737,dz(.24),pitch-.004,.371,.148,.044,PINE,HIDE,.085*face)
      }
      bevel(x,base+.516,dz(.166),w-.033,.169,.113,.048,0x1d4e40,HIDE)
      // Contrasting piping is deliberately broken at each cushion joint.
      rod(x-w/2+.044,base+.337,dz(-.331),x+w/2-.044,base+.337,dz(-.331),.008,STITCH,HIDE)
      rod(x-w/2+.05,base+.897,dz(.181),x+w/2-.05,base+.897,dz(.181),.008,STITCH,HIDE)
      for(const s of [-1,1])for(const a of [-1,1])
        disc(x+s*(w*.5-.101),base+.066,dz(a*.22),.037,.132,.037,0x9c9385,METAL)
    })
    shadow(x,base,z,w*1.47,.91,.63)
    solid(x,base+.303,z,w-.03,.605,.655)
    setSeat(id,mesh,x,base+1.16,z,table,tableMesh)
  }
  function bolster(x,y,z){
    disc(x,y,z,.207,.516,.207,0xb98851,FELT,H)
    for(const s of [-1,1]){
      ring(x,y,z+.256*s,.103,.006,0x76573c,HIDE,0)
      for(const d of [.146,.185])disc(x,y,z+d*s,.21,.018,.21,0xe6d6ad,FELT,H)
      disc(x,y,z+.259*s,.034,.009,.034,0x73543c,FELT,H)
    }
  }

  // The L bar: a real recessed foot space, fluted oak, narrow brass inlay,
  // round-over walnut edge, and a completely clear return for service.
  box(-3.19,.474,-.495,4.16,.90,.475,0x71412a,WOOD)
  box(-1.38,.474,-1.44,.565,.90,1.30,0x71412a,END)
  box(-3.19,.081,-.50,4.12,.105,.447,DARK)
  for(let j=0;j<60;j++)box(-5.225+j*.069,.52,-.247,.054,.765,.024,j%3===0?HONEY:OAK,UPRIGHT)
  for(let j=0;j<21;j++)box(-1.086,.52,-.785-j*.065,.023,.765,.05,j%4===0?HONEY:OAK,UPRIGHT)
  box(-3.19,.131,-.251,4.145,.033,.042,STEEL,METAL)
  box(-1.083,.131,-1.435,.029,.033,1.35,STEEL,METAL)
  bevel(-3.176,.96,-.45,4.31,.09,.66,.02,WALNUT,SHINE)
  bevel(-1.38,.96,-1.50,.72,.09,1.44,.02,WALNUT,END)
  box(-3.175,.925,-.116,4.273,.014,.008,BRASS,METAL)
  box(-1.017,.925,-1.50,.008,.014,1.415,BRASS,METAL)
  box(-3.18,.895,-.244,4.16,.009,.026,0xffd497,EMIT)
  rod(-5.136,.285,-.037,-1.26,.285,-.037,.033,BRASS)
  for(const x of [-5.12,-3.85,-2.55,-1.29])rod(x,.13,-.25,x,.285,-.037,.022,BRASS)
  solid(-3.176,.50,-.45,4.287,1,.65)
  solid(-1.38,.50,-1.50,.705,1,1.44)
  shadow(-3.17,STREET,-.4,5.49,1.5,.53)
  shadow(-1.345,STREET,-1.51,1.48,2.32,.5)
  for(const [i,x] of [-4.56,-3.68,-2.8,-1.92].entries()){
    chair('bar-'+(i+1),x,STREET,.224,true,1,[x,1.005,-.45])
    downlight(x,2.732,-.45,.154)
  }
  // At the blind end of the counter: a pair of framed graphic prints,
  // stacked saucers and red-veined leaves, all outside the four tray footprints.
  rubberTree(-5.142,1.005,-.502,.683)
  for(let i=0;i<4;i++){
    disc(-4.914,1.017+i*.017,-.353,.196,.016,.196,i===3?PINE:BONE,GLAZE)
    ring(-4.914,1.025+i*.017,-.353,.088,.003,BRASS,METAL)
  }
  for(const x of [-4.12,-3.24,-2.36]){
    shadow(x,1.005,-.689,.202,.147,.41)
    box(x,1.008,-.693,.144,.005,.096,0xbc8861,FELT,0,.08)
    box(x,1.012,-.692,.137,.003,.091,BONE,FELT,0,.08)
    box(x-.019,1.014,-.684,.061,.002,.005,DARK,0,0,.08)
    disc(x+.03,1.015,-.708,.033,.002,.033,PINE,FELT)
  }
  for(const [i,z] of [-.556,-1.39].entries()){
    box(-5.38,1.779,z,.054,.964,.692,DARK,WOOD)
    box(-5.348,1.779,z,.012,.925,.652,BONE,FELT)
    box(-5.337,1.779,z,.014,.828,.551,i?0x355341:0xbd7546,FELT)
    disc(-5.324,1.872,z,.416,.015,.416,i?0xe39544:0xf7d996,FELT,H,H)
    disc(-5.314,1.895,z+.053,.31,.014,.31,i?0x744236:0x7a3720,FELT,H,H)
    if(i){
      box(-5.307,1.707,z-.022,.018,.287,.013,0xf6d2a6,FELT)
      box(-5.305,1.564,z-.022,.012,.012,.157,0xf6d2a6,FELT)
      box(-5.299,1.884,z,.017,.027,.332,0xf6d2a6,FELT)
    }else{
      box(-5.305,1.71,z,.017,.182,.339,0x2a4c45,FELT)
      ring(-5.294,1.733,z+.172,.052,.014,0x28443b,FELT,0,H)
      box(-5.293,1.597,z,.021,.016,.411,0xd4b07e,FELT)
    }
    box(-5.314,1.47,z,.011,.013,.37,BONE,FELT)
    glow(-5.295,2.058,z,.72,.79,.107,0,H)
  }
  // Working counter and coffee service. All brewing equipment is another local module.
  box(-3.455,.47,-2.53,3.45,.92,.71,OAK,WOOD)
  bevel(-3.455,.91,-2.525,3.45,.06,.73,.014,STEEL,METAL)
  box(-3.455,1.39,-2.948,3.53,2.768,.092,0x664334,WOOD)
  solid(-3.455,.47,-2.525,3.43,.94,.713)
  solid(-3.455,1.41,-2.948,3.53,2.78,.089,true)
  for(let j=0;j<5;j++){
    box(-4.85+j*.693,.488,-2.16,.66,.749,.017,0xba7944,UPRIGHT)
    rod(-4.95+j*.693,.78,-2.132,-4.73+j*.693,.78,-2.132,.018,STEEL)
  }
  box(-3.455,2.077,-2.709,3.459,.046,.38,HONEY,WOOD)
  box(-3.455,2.044,-2.559,3.268,.012,.017,IVORY,EMIT)
  glow(-3.46,1.968,-2.891,4.05,.73,.39)
  for(let i=0;i<19;i++){
    const x=-5.055+i*.175,col=[0xe0d4be,0xd5ac86,0x53645a,0xe7ddd1][i%4]
    if(i<13){
      profile(x,2.1,-2.676,[[0,.008],[.038,.008],[.048,.067],[.047,.093],[.042,.093],[.035,.02],[0,.02]],col,GLAZE,14)
      ring(x+.046,2.15,-2.676,.025,.005,col,GLAZE,0)
      if(i%3===0)disc(x,2.106,-2.676,.136,.011,.136,BONE,GLAZE)
    }else{
      disc(x,2.205,-2.705,.128,.21,.128,col,GLAZE)
      disc(x,2.316,-2.705,.132,.018,.132,BRASS,METAL)
      box(x,2.204,-2.641,.069,.066,.004,0xdfc9a4,FELT)
      box(x,2.203,-2.637,.052,.007,.003,COCOA)
    }
  }
  // A task strip is inset behind the valance. Little hooks, a second row
  // of cups, and dark brackets visually tie the oak shelf to its back panel.
  for(const x of [-5.084,-3.652,-1.845]){
    box(x,1.957,-2.889,.025,.25,.028,BRASS,METAL)
    rod(x,1.893,-2.868,x,2.043,-2.657,.015,BRASS)
  }
  for(const x of [-4.85,-4.658,-4.466,-4.274,-4.082]){
    ring(x,2.023,-2.63,.028,.005,BRASS,METAL,0)
    ring(x,1.983,-2.63,.026,.005,BONE,GLAZE,0,H)
    disc(x,1.912,-2.63,.083,.123,.083,BONE,GLAZE)
    ring(x,1.858,-2.63,.042,.004,PINE,GLAZE)
  }
  rubberTree(-2.954,2.1,-2.694,.369,11)
  trailing(-3.018,2.125,-2.488,8)
  // Directional coffered oak ceiling, not a hanging false floor.
  box(-3.19,2.852,-1.411,4.37,.041,3.02,0x9b663f,WOOD)
  for(let i=0;i<=7;i++)box(-5.314+i*.609,2.786,-1.418,.055,.109,3.04,OAK,END)
  for(let i=0;i<=5;i++)box(-3.19,2.78,.078-i*.595,4.35,.120,.051,OAK,WOOD)
  for(const x of [-4.56,-3.68,-2.8])downlight(x,2.723,-1.70,.117)
  for(const z of [-.01,-1.52,-2.72])downlight(-.14,2.875,z,.124)

  // Small east salon: two pairs of curved plywood chairs. The reverse side
  // of the tasting wall separates a quiet nook without closing the path north.
  box(3.675,1.409,-2.335,3.435,2.796,.111,0xd7b999,FELT)
  solid(3.675,1.409,-2.335,3.435,2.796,.111,true)
  box(3.67,.51,-2.254,3.423,.965,.066,0x996649,WOOD)
  box(3.67,.174,-2.214,3.425,.154,.028,COCOA,WOOD)
  for(const x of [1.976,5.34])box(x,1.412,-2.269,.064,2.802,.059,OAK,UPRIGHT)
  for(const [i,x] of [2.76,4.44].entries()){
    const table=cafeTable('Salon table '+(i+1),x,STREET,-.56,.75,.369)
    chair('salon-'+(2*i+1),x,STREET,.134,false,1,[x,.75,-.56],table)
    chair('salon-'+(2*i+2),x,STREET,-1.254,false,-1,[x,.75,-.56],table)
    pendant(x,2.877,-.56,2.063,.268)
    disc(x,.773, -.322,.092,.044,.092,0x9f6c43,GLAZE)
    disc(x,.801, -.322,.086,.024,.086,0xffebcd,EMIT)
    orb(x,.832, -.322,.028,.047,.028,0xffcc7a,EMIT)
    glow(x,.835,-.307,.274,.272,.22)
  }
  // A read-only printed wall menu, laid out from the same catalogue as the tablet.
  box(3.658,1.943,-2.253,3.009,1.209,.061,COCOA,WOOD)
  print(ctx,'Sonder · tasting cards',3.658,1.943,-2.218,2.966,1.16,tastingNotes)
  bevel(3.68,1.027,-2.142,3.395,.055,.313,.016,WALNUT,SHINE)
  box(3.67,1.069,-2.23,3.26,.016,.034,IVORY,EMIT)
  box(3.67,2.57,-2.202,3.15,.06,.168,OAK,WOOD)
  box(3.67,2.538,-2.176,3.12,.014,.016,IVORY,EMIT)
  glow(3.68,1.137,-2.24,4.225,.628,.37)
  glow(3.68,2.539,-2.178,3.409,.25,.11)
  sprig(4.967,1.055,-2.128,.388)
  // An old wood radio with an inset brass tuning dial and a perforated grille.
  const speaker=separate('Sonder · jazz radio',()=>{
    bevel(2.398,1.206,-2.121,.623,.302,.22,.022,0x76422c,WOOD)
    bevel(2.398,1.206,-2.013,.594,.278,.023,.009,0x3b332b,FELT)
    for(let i=0;i<14;i++)box(2.138+i*.018,1.208,-1.995,.006,.231,.011,0x9d7953,WOOD)
    for(const x of [2.448,2.605]){
      disc(x,1.156,-1.98,.077,.044,.077,DARK,METAL,H)
      disc(x,1.156,-1.954,.065,.012,.065,BRASS,METAL,H)
      rod(x,1.159,-1.946,x+.008,1.181,-1.946,.006,DARK,0)
    }
  })
  print(ctx,'Sonder · frequency scale',2.524,1.26,-1.995,.251,.086,radioDial)
  glow(2.524,1.26,-1.989,.354,.158,.12)
  for(let i=0;i<3;i++){
    const y=1.066+i*.026
    box(3.072,y,-2.124,.31,.023,.202,i===1?0x597461:0xc69d64,FELT)
    box(3.072,y,-2.019,.292,.016,.007,0xf7e1c8,FELT)
  }
  // A pair of tiny hand-thrown stoneware figurines.
  for(const [x,k] of [[3.897,0x4b3b34],[4.074,0xd49b54]]){
    orb(x,1.115,-2.123,.108,.123,.09,k,GLAZE)
    orb(x,1.187,-2.11,.097,.09,.081,k,GLAZE)
    for(const s of [-1,1]){
      orb(x+s*.029,1.22,-2.11,.025,.051,.021,k,GLAZE,0,0,-s*.39)
      orb(x+s*.018,1.189,-2.069,.009,.012,.008,0xf7c258,EMIT)
    }
  }
  // A pair of sleeves and trailing greenery on the side return.
  box(5.336,1.488,-.663,.146,.05,1.676,0x684231,WOOD)
  box(5.336,1.504,-.663,.142,.009,1.628,BRASS,METAL)
  for(const [i,z] of [-1.12,-.64].entries())
    vinyl(5.354,1.732,z,.438,i?0xb36849:0x435246,i?0x553a2e:0xd19454,-H)
  rubberTree(5.291,1.513,-.09,.51,12)
  trailing(5.239,1.598,-.063,10)
  glow(5.396,1.84,-.682,2.37,1.68,.44,0,-H)
  // A self-service station framed between the two recessed leather seats.
  box(3.676,.717,-5.586,3.415,1.409,.105,HONEY,WOOD)
  box(3.47,.472,-5.224,.759,.918,.564,0xaf774b,UPRIGHT)
  box(3.47,.493,-4.948,.63,.658,.019,COCOA,WOOD)
  box(3.47,.421,-4.899,.672,.035,.172,HONEY,WOOD)
  box(3.47,.927,-5.223,.78,.063,.669,HONEY,WOOD)
  box(3.47,1.527,-5.509,.771,1.17,.079,0xc58550,UPRIGHT)
  solid(3.47,.457,-5.226,.751,.905,.613)
  for(let j=0;j<10;j++)for(let k=0;k<6;k++){
    disc(3.161+k*.124,1.008+j*.112,-5.466,.014,.008,.014,COCOA,0,H)
  }
  for(let i=0;i<5;i++){
    box(3.279,.178+i*.03,-4.958,.19,.026,.133,i%2?OAK:0x6f8c73,WOOD)
    disc(3.584,.451+i*.022,-4.995,.105,.018,.105,BONE,GLAZE)
  }
  box(3.389,1.882,-5.428,.304,.216,.027,COCOA,WOOD,.014,0,-.123)
  box(3.389,1.882,-5.406,.263,.178,.011,BONE,FELT,.014,0,-.123)
  box(3.389,1.882,-5.395,.207,.138,.01,0x6b7663,FELT,.014,0,-.123)
  // The two dispensers, cup stacks and pours are built by the self-service module.
  for(const [i,x] of [2.52,4.42].entries()){
    const top=cafeTable('Courtyard table '+(i+1),x,STREET,-4.38,.71,.365)
    couch('nook-'+(i+1),x,STREET,-5.195,i===0?1.08:1.112,-1,[x,.71,-4.38],top)
    bolster(x+(i===0?-.403:.403),.543,-5.163)
  }
  // Pegboard, cotton tote and the self-service shelf below the skylight.
  box(3.47,2.275,-5.509,.771,.331,.079,0xc58550,UPRIGHT)
  for(let j=0;j<3;j++)for(let k=0;k<6;k++)
    disc(3.161+k*.124,2.127+j*.112,-5.466,.014,.008,.014,COCOA,0,H)
  rod(3.681,2.235,-5.481,3.681,2.235,-5.387,.021,BRASS)
  for(const s of [-1,1]){
    rod(3.681+s*.007,2.235,-5.38,3.691+s*.089,1.989,-5.36,.021,BONE,FELT)
    rod(3.681+s*.007,2.235,-5.39,3.691+s*.089,1.989,-5.435,.016,BONE,FELT)
  }
  bevel(3.692,1.838,-5.406,.239,.348,.092,.025,0xe3d0b4,FELT,0,-.017,-.051)
  box(3.691,1.975,-5.353,.232,.015,.012,0xc6b094,FELT,0,-.017,-.051)
  disc(3.689,1.842,-5.349,.089,.011,.089,0x37584a,FELT,H)
  leaf(3.678,1.819,-5.338,.028,.046,BONE,.76,-1.06)
  box(3.693,1.774,-5.348,.081,.011,.011,0x724631,FELT,0,-.017,-.051)
  rubberTree(3.164,.96,-5.316,.412,12)
  trailing(3.153,2.187,-5.343,10)
  box(3.199,2.105,-5.396,.236,.033,.197,COCOA,WOOD)
  rubberTree(3.204,2.128,-5.416,.286,8)
  for(const [i,x] of [2.52,4.42].entries()){
    box(x,1.837,-5.558,.932,.558,.071,0x54382b,WOOD)
    box(x,1.837,-5.491,.695,.378,.049,i?0xaf784d:0xb58b62,WOOD)
    box(x,1.827,-5.46,.659,.008,.012,BRASS,METAL)
    box(x,1.423,-5.527,.842,.026,.133,HONEY,WOOD)
    box(x,2.154,-5.491,.688,.019,.119,0x694531,WOOD)
    box(x,2.136,-5.445,.629,.012,.011,IVORY,EMIT)
    glow(x,2.032,-5.447,1.03,.677,.38)
  }
  box(2.698,1.438,-5.492,.257,.025,.188,COCOA,WOOD)
  sprig(2.695,1.452,-5.49,.336)
  for(let j=0;j<3;j++)box(4.426+j*.101,1.515,-5.476,.073,.16,.074,j===1?PINE:BONE,GLAZE)
  // The window seat rounds the west corner just like a single upholstered
  // banquette. A custom radius seat and two rolls continue into the return.
  for(const [i,x] of [-4.23,-3.07,-1.69,-.31].entries()){
    const top=cafeTable('Window table '+(i+1),x,UPPER,-.25,3.77,.364)
    couch('window-'+(i+1),x,UPPER,.48,i===0?.94:1.38,1,[x,3.77,-.25],top)
    if(i%2===0)pendant(x,5.943,-.25,5.033,.322)
    else downlight(x,5.943,-.25,.121)
    if(!i){
      const cx=-4.70,cz=.14,westX=cx-.34
      function curve(section,shade,finish){
        const last=section.length-1
        for(let j=0;j<last;j++){
          const [r0,h0]=section[j],[r1,h1]=section[j+1]
          surface(18,1,(u,v)=>{
            const a=H*u,r=r0+(r1-r0)*v
            return [cx-r*sin(a),UPPER+h0+v*(h1-h0),cz+r*cos(a)]
          },shade,finish)
        }
      }
      const corner=separate('Sonder · window-5',()=>{
        // Slatted oak toe and a leather cushion wrapping through ninety degrees.
        curve([[.03,.102],[.03,.28],[.65,.28],[.65,.102],[.03,.102]],OAK,WOOD)
        curve([[.013,.30],[.016,.379],[.034,.408],[.071,.423],[.604,.423],
          [.646,.409],[.669,.376],[.669,.31],[.614,.259],[.063,.259],[.013,.30]],PINE,HIDE)
        curve([[.50,.359],[.482,.456],[.511,.855],[.523,.896],[.555,.925],
          [.662,.925],[.712,.887],[.709,.366]],PINE,HIDE)
        curve([[.484,.421],[.451,.458],[.449,.545],[.467,.582],[.519,.60],
          [.539,.573],[.551,.43]],0x1d4e40,HIDE)
        curve([[.011,.337],[.009,.346]],STITCH,HIDE)
        curve([[.52,.88],[.522,.887]],STITCH,HIDE)
        for(const a of [.012,H-.012]){
          const x=cx-.547*sin(a),z=cz+.547*cos(a)
          bevel(x,3.719,z,.07,.539,.104,.028,0x194436,HIDE,.085,-a)
        }
        for(const a of [.26,1.27])
          disc(cx-.515*sin(a),3.126,cz+.515*cos(a),.037,.132,.037,STEEL,METAL)
        const z=-.537
        bevel(westX,3.251,z,.62,.178,1.347,.024,0x995e3c,END)
        bevel(westX,3.401,z,.656,.164,1.354,.064,PINE,HIDE)
        bevel(westX-.275,3.692,z,.181,.593,1.354,.061,PINE,HIDE,0,0,.085)
        bevel(westX-.166,3.576,z,.113,.169,1.339,.048,0x1d4e40,HIDE)
        for(const q of [-1,1])for(const p of [-1,1])
          disc(westX+p*.22,3.126,z+q*.543,.037,.132,.037,0x9c9385,METAL)
        rod(westX+.331,3.397,-1.177,westX+.331,3.397,.136,.008,STITCH,HIDE)
        rod(westX-.178,3.938,-1.167,westX-.178,3.938,.14,.007,STITCH,HIDE)
        disc(westX,3.591,-1.078,.21,.507,.21,0x1a493b,HIDE,0,0,H)
        for(const s of [-1,1])ring(westX+.245*s,3.591,-1.078,.103,.006,0x122f2d,HIDE,0,H)
      })
      shadow(westX,UPPER,-.34,1.01,2.92,.69)
      solid(westX,3.363,-.235,.657,.605,1.935)
      setSeat('window-5',corner,westX,4.22,-.50,[x,3.77,-.25],top)
    }
  }
  bolster(.213,3.591,.43)
  // An opal lamp and a matching self-serve bar on the west return. Leave a
  // clear landing even while the cup is moving under the spout.
  box(-5.125,3.494,-1.955,.525,.868,1.247,0x966035,UPRIGHT)
  solid(-5.118,3.505,-1.955,.567,.89,1.29)
  for(let i=0;i<2;i++)box(-4.858,3.339+.353*i,-1.955,.023,.299,1.176,COCOA,WOOD)
  for(let i=0;i<14;i++){
    const h=.212+.052*sin(i*3.25)
    box(-4.828,3.205+h*.5,-2.484+i*.054,.105,h,.048,[0xaa654b,BONE,0x576d55,0xc69a64][i%4],FELT)
    box(-4.771,3.255,-2.484+i*.054,.006,.009,.031,BONE,FELT)
  }
  bevel(-5.119,3.928,-1.955,.58,.046,1.30,.013,HONEY,END)
  globe(-5.154,3.952,-1.491,.29)
  for(let j=0;j<7;j++)box(-5.26+.95*j,5.886,-1.76,.092,.127,5.06,OAK,END)
  for(const z of [-2.7,-1.86])for(const x of [-3.6,-.84])downlight(x,5.936,z,.087)
  box(-5.38,4.802,-1.875,.055,.952,2.047,COCOA,WOOD)
  box(-5.338,4.802,-1.875,.032,.854,1.959,0xdfc9a7,FELT)
  for(const [i,col] of [0xa16c43,0x42523f,0xbb8e5c,0x855132,0x406056].entries()){
    const z=-1.143-i*.363
    box(-5.315,4.789,z,.016,.692,.345,col,FELT)
    disc(-5.299,4.77+.153*sin(i*1.7),z,.232,.014,.232,i%2?0xf6ca78:0x472f2c,FELT,H,H)
    box(-5.286,4.531,z,.017,.015,.213,BONE,FELT)
  }
  glow(-5.379,4.329,-1.527,1.79,1.994,.56,0,H)
  glow(-5.249,4.39,-1.54,1.018,.825,.21,0,H)
  for(let i=0;i<3;i++){
    const z=-1.605-i*.293
    box(-4.826,3.614,z,.105,.023,.265,i%2?0x3e664d:0x935636,FELT)
    box(-4.771,3.614,z,.012,.011,.241,BONE,FELT)
  }
  // Split aircon over the stair void; recessed vanes, a drain run, and one
  // subdued green pilot. Lowest point is 2.28 m above finished upper floor.
  {
    const x=-1.286,y=5.551,z=-4.123
    bevel(x,y,z,1.274,.397,.246,.047,0xe3e0d5,GLAZE)
    bevel(x,y+.045,z+.074,1.26,.281,.136,.037,0xfff9ee,GLAZE)
    box(x,y-.113,z+.116,1.136,.081,.012,0x506065)
    for(const dy of [-.134,-.113,-.092])
      box(x,y+dy,z+.131,1.105,.008,.039,0xc3c4b8,METAL,.21)
    for(let i=0;i<=12;i++)box(x-.54+i*.09,y-.113,z+.118,.007,.066,.029,0xb8bbb6)
    bevel(x,y-.172,z+.154,1.164,.018,.088,.008,0xe0dfd5,GLAZE,.41)
    for(let i=0;i<3;i++)box(x-.055+.045*i,y+.006,z+.143,.037,.01,.003,0x928e85,METAL)
    disc(x+.522,y-.034,z+.144,.014,.007,.014,0xa4f0ac,EMIT,H)
    rod(x+.629,y+.016,z-.072,x+.992,y+.016,z-.072,.047,0xd8cbbb,0)
    rod(x+.992,y+.016,z-.072,x+1.071,y-.056,z-.072,.047,0xd8cbbb,0)
    rod(x+1.071,y-.056,z-.072,x+1.071,y-.056,-4.26,.047,0xd8cbbb,0)
    box(x+.876,y+.016,z-.085,.025,.058,.086,0xaea79b,METAL)
  }
  for(const [i,x] of [-3.56,-2.84,-2.12].entries()){
    box(x,4.753,-4.223,.622,.718,.05,COCOA,WOOD)
    vinyl(x,4.757,-4.171,.569,[0xcf9457,0x385248,0x8a5036][i],[0x55413b,0xd7ac7b,0x563c27][i])
    box(x,5.147,-4.166,.526,.026,.141,HONEY,WOOD)
    box(x,5.123,-4.102,.489,.02,.016,IVORY,EMIT)
    glow(x,4.994,-4.123,.687,.79,.26)
  }
  // Folded linen at the end seats, outside the place settings.
  for(const x of [-4.23,-.31]){
    box(x+.248,3.777,-.237,.099,.011,.141,0xdabca4,FELT,0,.073)
    box(x+.247,3.784,-.212,.103,.006,.019,0x6d8a76,FELT,0,.073)
  }
  // Terrace: a real dimensional counter below the metal cap rail.
  bevel(3.312,4.045,.685,4.156,.07,.415,.015,HONEY,SHINE)
  bevel(5.19,4.045,-.904,.4,.07,2.75,.015,HONEY,END)
  solid(3.312,4.024,.685,4.15,.106,.408)
  solid(5.19,4.024,-.904,.392,.106,2.74)
  for(const x of [1.372,2.886,4.046,5.244]){
    rod(x,3.064,.817,x,4.017,.817,.035,STEEL)
    rod(x,3.798,.817,x,4.017,.503,.024,STEEL)
  }
  for(const z of [-.533,-2.176]){
    rod(5.339,3.064,z,5.339,4.017,z,.035,STEEL)
    rod(5.339,3.798,z,5.01,4.017,z,.024,STEEL)
  }
  for(const [i,x] of [2.15,3.4,4.65].entries()){
    chair('terrace-'+(i+1),x,UPPER,-.03,true,-1,[x,4.08,.672])
  }
  sprig(1.476,4.08,.704,.375)
  rubberTree(5.163,4.08,-.544,1.056,21)
  rubberTree(5.20,4.08,-1.061,.579,13)
  box(3.272,4.005,.52,4.011,.009,.014,0xf4c583,EMIT)
  box(5.014,4.005,-.883,.016,.012,2.657,0xf4c583,EMIT)

  // The terrace stays open at the front. Four low sling chairs face each
  // other across two white field boxes; the aisle continues past the door.
  const campX=3.09,campZ=-2.78,deck=UPPER,top=deck+.459
  const canvas=0x242937,webbing=0x191e26,ash=0xc18a5f,frame=0xbf8658,crate=0xf8f4e8
  const table=separate('Sonder · folding crate low table',()=>{
    // Fluted moulded panels with recessed handle slots beneath each lip.
    for(const s of [-1,1]){
      const z=campZ+.39*s
      box(campX,deck+.19,z,.716,.333,.748,0xd1d5ca)
      for(const side of [-1,1]){
        const x=campX+side*.366
        box(x,deck+.225,z,.018,.368,.775,crate)
        for(let i=-6;i<=6;i++){
          const h=Math.abs(i)<3?.211:.304
          box(x+side*.012,deck+.059+.5*h,z+i*.054,.021,h,.017,0xf9f7ef)
        }
        for(const dz of [-.371,.371])box(x,deck+.23,z+dz,.052,.38,.032,0xfffbeb)
        bevel(x+side*.014,deck+.323,z,.012,.07,.203,.006,0x464a4b)
        box(x+side*.018,deck+.364,z,.014,.014,.225,BONE)
        const b=z+side*.375
        box(campX,deck+.213,b,.728,.367,.016,crate)
        for(let j=-5;j<=5;j++)
          box(campX+j*.056,deck+.19,b+.011*side,.021,.272,.016,0xecebe3)
      }
      for(const [h,d] of [[.027,.045],[.074,.012],[.385,.012],[.41,.035]])
        box(campX,deck+h,z,.793,d,.774,crate)
      bevel(campX,deck+.443,z,.771,.032,.771,.009,0xb77b52,SHINE)
      for(const side of [-1,1])for(const j of [-1,1])
        disc(campX+side*.355,top+.001,z+j*.348,.012,.003,.012,0x8d7258,METAL)
    }
  })
  solid(campX,deck+.226,campZ,.773,.455,1.53)
  shadow(campX,deck,campZ,1.41,2.30,.78)

  function sling(id,x,z,angle,place){
    const cs=cos(angle),sn=sin(angle)
    const at=(a,h,b)=>[x+cs*a+sn*b,deck+h,z-sn*a+cs*b]
    const line=(a,b,r,c,k=METAL)=>rod(...at(...a),...at(...b),r,c,k)
    function strip(fn,n,d,c,k){
      let start=fn(0)
      for(let j=1;j<=n;j++){
        const end=fn(j/n)
        rod(...start,...end,d,c,k);start=end
      }
    }
    const seat=(u,v)=>at(
      (u-.5)*(.478-.025*(1-v)),.385+.02*v-.048*sin(u*PI)*(.64+.36*sin(v*PI))-.015*sin(v*PI),
      .197-v*.423)
    const backrest=(u,v)=>at((.5-u)*(.462+.031*v),
      .402+v*.453-.033*Math.sin(u*PI)*(.35+.65*v),
      .184+.134*v+sin(PI*u)*(.036+.008*sin(v*PI))+.007*sin(PI*u*3)*sin(v*PI))
    const mesh=separate('Sonder · '+id,()=>{
      surface(10,6,seat,canvas,FELT)
      surface(12,7,backrest,canvas,FELT)
      strip(u=>backrest(u,.97),8,.0024,0x8a7568,FELT)
      for(const edge of [0,1]){
        strip(u=>seat(u,edge),8,.011,webbing,FELT)
        strip(u=>backrest(u,edge),10,.012,webbing,FELT)
        strip(v=>seat(edge,v),3,.013,webbing,FELT)
        strip(v=>backrest(edge,v),5,.013,webbing,FELT)
      }
      for(const side of [-1,1]){
        const a=side*.242,b=side*.266
        // The front strut and rear brace hinge at the brass pin. Overlapping
        // members occupy separate planes, with dark rubber shoes on the deck.
        line([a,.024,-.279],[a,.61,.253],.025,frame)
        line([b,.024,.256],[b,.559,-.214],.025,frame)
        line([a,.400,-.221],[b,.405,-.111],.017,0x97674a)
        line([a,.387,.173],[b,.329,.005],.017,0x97674a)
        line([a,.375,.17],[a,.887,.333],.028,ash,UPRIGHT)
        line([b,.568,-.242],[b,.589,.246],.026,frame)
        line([a,.400,-.224],[a-side*.056,.400,-.224],.029,webbing,FELT)
        line([a,.323,-.007],[b+side*.017,.323,-.007],.038,0x453939)
        line([a,.323,-.007],[b+side*.022,.323,-.007],.022,BRASS)
        for(const t of [-1,1]){
          const off=t<0?-.278:.253
          line([a,.019,off],[b,.019,off],.038,DARK)
          const q=t<0?-.195:.212
          line([a,.574,q],[b+side*.02,.574,q],.02,BRASS)
        }
        bevel(...at(b,.598,-.007),.064,.026,.487,.011,0xd7a578,END,-.041,angle)
        for(const q of [-.186,.185]){
          disc(...at(b,.612+q*.041,q),.013,.004,.013,BRASS,METAL)
        }
        const [gx,,gz]=at(a,0,.19)
        shadow(gx,deck,gz,.26,.22,.58)
        const [fx0,,fz0]=at(b,0,-.261)
        shadow(fx0,deck,fz0,.27,.20,.55)
        for(const t of [.22,.49,.77]){
          const [px,py,pz]=backrest(side===1?.048:.952,t)
          orb(px,py,pz,.013,.013,.014,BRASS,METAL)
        }
      }
      for(const [h,b,c] of [[.029,-.276,frame],[.029,.256,frame],[.392,.18,ash],[.402,-.224,ash],[.856,.315,ash]])
        line([-.248,h,b],[.248,h,b],h>.7?.027:.022,c,h>.7?WOOD:METAL)
      for(const off of [-.194,.184])
        box(...at(off,.846,.315),.056,.073,.034,webbing,FELT,.28,angle)
      // A folded leather maker's tab, offset on the canvas, with two rivets.
      box(...at(.122,.756,.305),.087,.032,.014,0xb97643,WOOD,.23,angle)
      for(const dx of [-.032,.032])orb(...at(.122+dx,.756,.295),.006,.006,.006,BRASS,METAL)
    })
    shadow(x,deck,z,1.04,.97,.54)
    solid(x,deck+.24,z,.592,.477,.55)
    setSeat(id,mesh,x,deck+1.077,z,place,table)
  }
  for(const [i,side] of [-1,1].entries())for(const [j,row] of [1,-1].entries()){
    const x=campX+.935*side,z=campZ+.40*row
    sling('camp-'+(i*2+j+1),x,z,side*(H-.074*row),[campX+side*.149,top,campZ+.395*row])
  }
  // One storm lamp between the four independent serving spots. A porcelain
  // cap and brass handle enclose a warm paper mantle, shielded by wire ribs.
  {
    const x=campX,z=campZ,y=top
    shadow(x,y,z,.48,.48,.63)
    profile(x,y,z,[[0,0],[.089,0],[.094,.015],[.088,.034],[.061,.051],
      [.058,.07],[0,.07]],0x425349,GLAZE)
    profile(x,y,z,[[.043,.062],[.064,.079],[.068,.111],[.056,.183],
      [.048,.197],[0,.197]],IVORY,OPAL)
    profile(x,y,z,[[.036,.184],[.074,.186],[.078,.195],[.053,.207],
      [.047,.222],[.045,.241],[.027,.25],[0,.251]],0x3e473e,GLAZE)
    for(const [h,r] of [[.048,.065],[.093,.068],[.156,.064],[.188,.062],[.237,.046]])
      ring(x,y+h,z,r,.003,0xeab974,METAL)
    for(let j=0;j<6;j++){
      const a=2*PI*j/6
      rod(x+.072*cos(a),y+.079,z+.072*sin(a),x+.062*cos(a),y+.19,z+.062*sin(a),.0045,0x604934)
    }
    for(const s of [-1,1]){
      rod(x+s*.072,y+.032,z,x+s*.103,y+.109,z,.012,0x4a5348)
      rod(x+s*.103,y+.109,z,x+s*.088,y+.231,z,.012,0x4a5348)
      rod(x+s*.088,y+.231,z,x+s*.039,y+.239,z,.012,0x4a5348)
    }
    for(let j=0;j<12;j++){
      const a=j*PI/12,b=a+PI/12
      rod(x+.088*cos(a),y+.224+.111*sin(a),z,x+.088*cos(b),y+.224+.111*sin(b),z,.006,BRASS)
    }
    glow(x,y+.12,z+.07,.49,.52,.18)
    glow(x+.07,y+.12,z,.49,.52,.16,0,H)
    glow(x,y+.005,z,.816,.693,.16,-H,0)
    // Keep the four serving footprints clear. A green enamel camp mug with a
    // folding handle and a tiny field guide live on the joint between crates.
    const ox=x-.207,oz=z+.007
    shadow(ox,y,oz,.199,.197,.59)
    profile(ox,y,oz,[[0,.001],[.041,.001],[.049,.011],[.059,.081],
      [.057,.085],[.053,.083],[.046,.022],[.038,.009],[0,.009]],0x335348,GLAZE)
    ring(ox,y+.082,oz,.057,.0035,0xffeacb,GLAZE)
    disc(ox,y+.045,oz,.095,.001,.095,0x5b3525,GLAZE)
    for(const s of [-1,1]){
      rod(ox-.05,y+.063,oz+.019*s,ox-.10,y+.062,oz+.014*s,.0045,STEEL)
      rod(ox-.10,y+.062,oz+.014*s,ox-.11,y+.061,oz,.0045,STEEL)
    }
    const bx=x+.223
    shadow(bx,y,z,.36,.30,.57)
    box(bx,y+.006,z,.155,.011,.122,0x883c27,FELT,0,.092)
    box(bx,y+.015,z,.151,.009,.118,0xf7e4bc,FELT,0,.092)
    box(bx,y+.023,z,.152,.008,.126,0x3f5d54,FELT,0,-.061)
    box(bx+.049,y+.021,z+.049,.012,.002,.072,0xd58948,FELT,0,-.061)
    disc(bx+.014,y+.028,z+.012,.049,.002,.049,0xf2b465,FELT)
    for(let i=0;i<3;i++)
      box(bx-.028,y+.028,z-.021-.008*i,.076-i*.014,.002,.003,0xf3ddae,FELT,0,-.061)
  }
  // A small wind-sheltering grove. Folding each blade about its rib keeps the
  // foliage legible against the skylight without image cutouts or alpha sort.
  function traveler(x,z,h){
    const p=deck
    profile(x,p,z,[[.001,0],[.182,.008],[.193,.044],[.219,.384],[.222,.414],
      [.196,.418],[.19,.388]],0xd0c4a9,GLAZE)
    ring(x,p+.40,z,.213,.009,0x956d4b,METAL)
    disc(x,p+.39,z,.392,.017,.392,0x45392e,FELT)
    for(let i=0;i<10;i++){
      const a=i*2.4,t=i/9,len=h*(.31+.14*sin(a+1.9)**2)
      const xx=x+.144*sin(a),zz=z+.143*cos(a)
      const yy=p+h*(.35+.38*t)
      rod(x,p+.39,z,xx,yy,zz,.015,0x56723c,0)
      const f=(u,v)=>{
        const w=.146*sin(PI*v)**.66,radial=v*len*(.69-.38*t)-.022*Math.abs(2*u-1)
        return [xx+cos(a)*(u-.5)*2*w+sin(a)*radial,
          yy+v*len*(.82+.34*t)-.19*v*v-.046*Math.abs(2*u-1)*sin(PI*v),
          zz-sin(a)*(u-.5)*2*w+cos(a)*radial]
      }
      surface(4,8,f,[0x385938,0x4f713b,0x577442,0x405d37,0x6e8c45][i%5],LEAF)
      for(let j=0;j<4;j++)rod(...f(.5,j/4),...f(.5,(j+1)/4),.005,0x839752,LEAF)
    }
    shadow(x,p,z,.94,.84,.76)
    solid(x,p+.33,z,.414,.66,.41)
  }
  traveler(1.405,-3.69,1.65)
  rubberTree(1.308,deck,-2.965,1.018,17)
  rubberTree(2.06,deck,-3.991,.77,17)
  rubberTree(4.88,deck,-3.87,1.157,21)
  solid(1.308,deck+.174,-2.965,.292,.348,.292)
  solid(2.06,deck+.138,-3.991,.233,.276,.233)
  solid(4.88,deck+.179,-3.87,.319,.357,.319)
  shop.finish();fx.finish()
  return {seats,targets:seats.map(s=>s.mesh),counter,display,speaker}
}
