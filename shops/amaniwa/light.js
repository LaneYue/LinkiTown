import {seascape} from './evening.js'
import * as T from 'three'

// A small local point-light atlas. Rasterise the fixed joinery once at mount.
// Each light has six perspective faces. No changes to the town renderer or lights.
const N=128
const sources=[
  [-2.55,1.96,-1.43],[-3,2.34,-4.02],[3.42,2.27,-.98],[3.65,2.25,-4],
  [-3.85,4.00,-2.06],[-1.27,4.04,-2.06],[3.23,4.97,-1.24],[-2.84,4.92,-4.13],
  [-1.15,1.95,1.65],[3.44,1.04,1.79],[-.65,.86,-5.4],[.26,1.54,-2.35]
]
function shadows(root,map){
  const atlas=map.image.data
  const pts=[], indices=[]
  function visit(g){
    if(g.userData.moving)return
    if(g.isMesh && !g.material.transparent && g.geometry.attributes.pigment){
      const geo=g.geometry,attr=geo.attributes,v=new T.Vector3()
      // Only vertices referenced by shadow casters enter the six projection passes.
      const remap=new Int32Array(attr.position.count).fill(-1)
      function vertex(i){
        if(remap[i]!==-1)return remap[i]
        remap[i]=pts.length
        v.fromBufferAttribute(attr.position,i).applyMatrix4(g.matrixWorld)
        pts.push(v.x,v.y,v.z)
        return remap[i]
      }
      const ids=geo.index.array
      for(let i=0;i<ids.length;i+=3){
        const type=attr.pigment.getW(ids[i])
        if(type===5||type===10||type===9||type===8)continue
        indices.push(vertex(ids[i]),vertex(ids[i+1]),vertex(ids[i+2]))
      }
    }
    for(const c of g.children)visit(c)
  }
  visit(root)
  const uv=new Float32Array(pts.length),flags=new Uint8Array(pts.length)
  for(let l=0;l<sources.length;l++){
    const o=sources[l]
    for(let f=0;f<6;f++){
      const a=f>>1,b=(a+1)%3,c=(a+2)%3,sign=f%2?-1:1
      for(let i=0;i<pts.length;i+=3){
        const z=sign*(pts[i+a]-o[a]),x=pts[i+b]-o[b],y=pts[i+c]-o[c]
        flags[i]=(z<.025?1:0)|(z>5.5?2:0)|(x>z?4:0)|(x< -z?8:0)|(y>z?16:0)|(y< -z?32:0)
        const inv=1/Math.max(z,.004)
        uv[i]=(x*inv+1)*N*.5
        uv[i+1]=(y*inv+1)*N*.5
        uv[i+2]=inv
      }
      for(let k=0;k<indices.length;k+=3){
        const i=indices[k],j=indices[k+1],m=indices[k+2]
        if(flags[i]&flags[j]&flags[m])continue
        const x=uv[i],y=uv[i+1],u=uv[j],v=uv[j+1],r=uv[m],s=uv[m+1]
        const den=(u-x)*(s-y)-(r-x)*(v-y)
        if(Math.abs(den)<.02)continue
        const left=Math.max(0,Math.floor(Math.min(x,u,r))),right=Math.min(N-1,Math.max(x,u,r))
        const top=Math.max(0,Math.floor(Math.min(y,v,s))),end=Math.min(N-1,Math.max(y,v,s))
        for(let row=top;row<=end;row++)for(let col=left;col<=right;col++){
          const A=((col+.5-x)*(s-y)-(row+.5-y)*(r-x))/den,B=((row+.5-y)*(u-x)-(col+.5-x)*(v-y))/den
          if(A<0||B<0||A+B>1)continue
          const d=1/((1-A-B)*uv[i+2]+A*uv[j+2]+B*uv[m+2])
          const index=(l*N+row)*N*6+f*N+col
          if(d>(l===6?.43:l===4||l===5?.275:.145) && d<atlas[index])atlas[index]=d
        }
      }
    }
  }
  map.needsUpdate=true
}

// The red channel follows growth rings, green contains fibres, blue contains aggregate.
function grain(){
  const n=512,bytes=new Uint8Array(n*n*4),tau=2*Math.PI
  let seed=189
  function noise(){seed=Math.imul(seed,16807)>>>0;return seed/4294967296-.5}
  const lines=Array.from({length:n},noise)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=i*tau/n,y=j*tau/n,h=(j*n+i)*4
    const a=y+.025*Math.sin(x*2+3*y)+.016*Math.sin(7*y+x)+.007*Math.sin(x*3-13*y)
    const f=1-Math.abs(Math.sin(33*a+Math.sin(a*6)*3))
    bytes[h]=155-74*f**6+46*lines[Math.floor((a+tau)*n/tau)%n]+15*Math.sin(9*a+2*Math.sin(3*x+y))+noise()*32
    bytes[h+1]=128+noise()*200
    bytes[h+2]=128+27*Math.sin(x*4+Math.sin(y*5))+21*Math.sin(9*y+Math.sin(17*x))+noise()*146
    bytes[h+3]=255
  }
  const map=new T.DataTexture(bytes,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

export function lighting(weather,host){
  const map=new T.DataTexture(new Float32Array(N*N*6*sources.length).fill(8),N*6,N*sources.length,T.RedFormat,T.FloatType)
  const uniforms={
    daylight:{get value(){return weather?.daylight??0}},
    drizzle:{get value(){return weather?.rain??1}},rainTime:{value:0},
    wetness:{get value(){return weather?.wetness??1}},
    fibers:{value:grain()},depths:{value:map},toShop:{value:new T.Matrix4()},
    desk:{value:1},tv:{value:1},time:{value:0},power:{value:new Float32Array([2,1.45,1.6,1.28,1.23,1.16,1.86,1.36,1,1.15,.8,.45])},
    lamps:{value:sources.map(p=>new T.Vector3(...p))}
  }
  function material(transparent){
    const options={
      fog:false,clipping:false,
      uniforms,transparent,depthWrite:!transparent,side:T.DoubleSide,
      vertexShader:`
        attribute vec4 pigment;
        flat varying vec4 tint;
        varying vec3 world, norm;
        varying vec2 grainUV;
        void main(){
          tint=pigment; grainUV=uv;
          norm=normalize(mat3(modelMatrix)*normal);
          world=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader:`
        ${host?.chunks?.fragmentPars??''}
        uniform sampler2D fibers,depths;
        uniform mat4 toShop;
        uniform vec3 lamps[12];
        uniform float time,tv,desk,power[12];
        uniform float daylight,drizzle,wetness,rainTime;
        flat varying vec4 tint;
        varying vec3 world,norm;
        varying vec2 grainUV;
        ${seascape}
        float contact(vec2 p,vec2 at,vec2 size,float r){
          vec2 d=max(abs(p-at)-size,0.);
          return 1.-.68*exp(-dot(d,d)/(r*r));
        }
        float shadow(int id,vec3 q,float cosine){
          vec3 f=abs(q);float tile=0.;
          if(f.z>max(f.x,f.y)){q=q.zxy;tile=4.;}
          else if(f.y>f.x){q=q.yzx;tile=2.;}
          if(q.x<0.)tile+=1.;
          float d=abs(q.x);
          vec2 uv=clamp((.5*q.yz/d+.5)*128.,vec2(1.),vec2(126.9));
          vec2 st=fract(uv-.5);
          ivec2 at=ivec2(uv-.5)+ivec2(tile,float(id))*128;
          vec4 samples=vec4(texelFetch(depths,at,0).r,texelFetch(depths,at+ivec2(1,0),0).r,
            texelFetch(depths,at+ivec2(0,1),0).r,texelFetch(depths,at+ivec2(1,1),0).r);
          vec4 ss=smoothstep(vec4(-.035),vec4(.012),samples-d+(.012+.025*(1.-cosine))*d+.018);
          return mix(mix(ss.x,ss.y,st.x),mix(ss.z,ss.w,st.x),st.y);
        }
        vec3 bulb(int id,vec3 p,vec3 n,vec3 v,float gloss,float shine){
          vec3 q=lamps[id]-p;
          float d2=dot(q,q);
          float c=dot(n,normalize(q));
          if(d2>26.||c<-.28||power[id]<.01)return vec3(0.);
          float vis=shadow(id,-q,c);
          float spec=pow(max(dot(n,normalize(normalize(q)+v)),0.),gloss);
          float diff=max(c,0.)*vis+.075;
          float dist=power[id]/(.47+d2);
          if(id==0)dist*=.27+.73*smoothstep(-.15,.8,normalize(q).y);
          vec3 tone=id==11?vec3(.18,.98,1.28):id==10?vec3(.95,1.,.51):vec3(1.48,.89,.49);
          return (tint.rgb*diff+shine*vis*spec)*dist*tone;
        }
        void main(){
          // The lights and the depth atlas are in shop space, even for rotated lots.
          vec3 p=(toShop*vec4(world,1.)).xyz;
          vec3 n=normalize(mat3(toShop)*norm)*(gl_FrontFacing?1.:-1.);
          vec3 v=normalize(mat3(toShop)*(cameraPosition-world));
          int t=int(tint.a+.0001);
          float a=1.-fract(tint.a);
          vec3 grain=texture2D(fibers,grainUV).rgb;
          float factor=1.,gloss=38.,shine=.035;
          vec3 pores=texture2D(fibers,grainUV*vec2(.44,.61)).rgb-.5;
          if(t==1){factor=.23+grain.r*1.26+(grain.g-.5)*.16+pores.r*.46;shine=.092;gloss=58.;}
          if(t==2||t==7){factor=.84+grain.b*.32+pores.b*.28;shine=t==7?.11:.009;}
          if(t==3){shine=.45;gloss=83.;}
          if(t==4||t==6){
            vec2 weave=grainUV*vec2(913.,1100.);
            vec2 threads=sin(weave)*exp(-.35*fwidth(weave));
            factor=.8+.34*grain.g+.14*pores.b+.105*(threads.x+threads.y);
            if(t==6)factor+=.082*sin(grainUV.y*277.)*exp(-.3*fwidth(grainUV.y*277.));
            shine=.012;
          }
          float level=step(2.86,p.y);
          float y=p.y-level*2.81;
          float outSide=max(max(abs(p.x)-4.83,p.z-1.14),-5.25-p.z);
          float ext=smoothstep(-.13,.15,outSide);
          float ao=.54+.46*smoothstep(.0,.32,min(abs(2.76-y),abs(y-.14)));
          ao*=.63+.37*smoothstep(.0,.36,abs(outSide));
          vec3 base=mix(vec3(.168,.13,.111),vec3(.23,.321,.55),ext);
          vec3 color=tint.rgb*base*(.76+.37*n.y)*mix(ao,1.,ext);
          // Keep the warm point lights independent from cool window fill.
          float windowFill=max(smoothstep(-3.4,1.1,p.z),1.-smoothstep(-5.3,-2.4,p.z));
          color+=daylight*tint.rgb*vec3(.83,.95,1.15)*mix(.078+.50*windowFill,.83,ext)
            *(.66+.34*n.y)*mix(ao,1.,ext);
          #ifdef TOWN_LIGHTING
            vec3 nw=normalize(norm)*(gl_FrontFacing?1.:-1.);
            float nl=max(0.,dot(nw,uSun));
            float vis=townShadowVisibility(world,nw,nl);
            #ifndef TOWN_SHADOWS
              vis*=ext;
            #endif
            color+=tint.rgb*uSunColor*nl*vis*daylight*.62;
          #endif
          if(level<.5){
            color+=bulb(0,p,n,v,gloss,shine)+bulb(1,p,n,v,gloss,shine)+bulb(2,p,n,v,gloss,shine)+bulb(3,p,n,v,gloss,shine);
            if(p.z>-2.)color+=bulb(8,p,n,v,gloss,shine)+bulb(9,p,n,v,gloss,shine);
            if(p.z< -.43)color+=bulb(10,p,n,v,gloss,shine);
            color+=bulb(11,p,n,v,gloss,shine);
          }else{
            color+=bulb(4,p,n,v,gloss,shine)+bulb(5,p,n,v,gloss,shine)+bulb(6,p,n,v,gloss,shine)+bulb(7,p,n,v,gloss,shine);
          }
          if(y<.26&&outSide<0.){
            vec2 b=p.xz;
            float occ=1.;
            if(level<.5){
              occ*=contact(b,vec2(-2.55,-1.43),vec2(.79,.52),.55);
              occ*=contact(b,vec2(-2.96,-4.88),vec2(1.51,.34),.33);
              occ*=contact(b,vec2(4.23,-.97),vec2(.36,1.13),.31);
              occ*=contact(b,vec2(3.07,-.94),vec2(.19,.18),.25);
              occ*=contact(b,vec2(.46,-2.35),vec2(.26,.78),.19);
              occ*=contact(b,vec2(4.08,-4.59),vec2(.63,.54),.21);
              occ*=contact(b,vec2(2.625,-4.646),vec2(.165,.175),.24);
            }else{
              occ*=contact(b,vec2(-2.55,-1.43),vec2(1.,1.1),.41);
              occ*=contact(b,vec2(3.179,-.942),vec2(.28,.28),.38);
              occ*=contact(b,vec2(4.43,-.96),vec2(.26,1.45),.2);
            }
            color*=mix(occ,1.,smoothstep(.198,.26,y));
          }
          if(level<.5 && y>.88&&y<.91 && p.x< -1.55&&p.z> -1.96&&p.z< -.91){
            color*=contact(p.xz,vec2(-2.55,-1.43),vec2(.055),.106);
            color*=contact(p.xz,vec2(-1.987,-1.29),vec2(.131),.067);
          }
          if(level<.5 && y>1.03&&y<1.07 && p.z< -4.45) color+=vec3(.21,.12,.042)*exp(-6.*abs(p.z+5.1));
          // Narrow pools from the stair lights follow the real step spacing.
          if(p.x>.71&&p.x<2.06&&p.z<.03&&p.z> -5.28){
            float k=clamp(floor((-p.z-.3025)/.855+.5),0.,4.);
            vec3 stepD=(p-vec3(1.91,.51671+k*.60214,-.3025-k*.855))*vec3(1.5,2.9,2.3);
            float wall=clamp(floor((-p.z-.864)/1.687+.5),0.,2.);
            vec3 pool=(p-vec3(1.83,1.982+1.199*wall,-.864-wall*1.687))*vec3(1.1,1.15,1.6);
            vec3 landing=(p-vec3(1.364,4.357,-5.127))*vec3(1.2,1.29,1.33);
            color+=tint.rgb*vec3(1.,.58,.26)*(
              1.78*exp(-1.08*dot(stepD,stepD))+.99*exp(-2.3*dot(pool,pool))+
              .82*exp(-1.43*dot(landing,landing)));
          }
          // Reflected glazing in the oiled timber and a soft, cool edge on linen.
          vec3 reflected=reflect(-v,n);
          if(t==1&&outSide<.01&&n.y>.5){
            vec2 hit=vec2(p.x,y)+reflected.xy*(1.096-p.z)/max(.04,reflected.z);
            vec2 win=abs(vec2(abs(hit.x)-2.97,hit.y-1.53));
            float pane=(1.-smoothstep(1.01,1.33,win.x))*(1.-smoothstep(.57,.92,win.y));
            float rail=smoothstep(.02,.16,abs(mod(win.x+.281,.562)-.281));
            color+=vec3(.42,.59,.86)*pane*(.36+.64*rail)*daylight*(.044+.16*pow(1.-abs(dot(v,n)),3.));
          }
          if(t==4||t==6)color+=vec3(.049,.039,.027)*pow(1.-clamp(abs(dot(n,v)),0.,1.),2.3);
          color*=factor;
          if(t==5||t==10)color=tint.rgb*(t==5?5.6:1.52+.1*grain.g+.29*sin(p.x*2.5)+.22*sin(p.y*3.));
          if(t==8){
            float ripple=.5+.5*sin(31.*p.x+sin(p.z*37.+time)+time);
            color+=tint.rgb*(.31+ripple*.12)+vec3(.23,.42,.55)*pow(1.-abs(dot(v,n)),3.);
          }
          if(p.x< -1.5&&p.z< -3.65&&p.y>3.68){
            vec3 q=(p-vec3(-3.288,4.201,-4.835))*vec3(1.,1.3,1.16);
            color+=desk*tint.rgb*vec3(.58,.38,.18)*exp(-2.4*dot(q,q));
          }
          if(p.x>0.&&p.x<.724&&p.z< -1.54&&p.z> -3.17&&p.y>3.)
            color+=tint.rgb*vec3(.45,.31,.19);
          if(t==11){
            vec2 st=clamp(vec2((-p.z-1.389)/1.376,(p.y-1.353)/.774)+.5,0.,1.);
            vec3 panel=vec3(.012,.017,.025)+vec3(.041)*pow(1.-abs(dot(n,v)),2.);
            if(tv>.01)panel=mix(panel,coast(st,time+11.),tv);
            color=panel;
          }else if(p.x>2.04&&p.x<4.76&&p.y<2.65&&p.z> -2.64&&p.z<.39){
            vec3 screen=(p-vec3(2.19,1.37,-1.39))*vec3(.69,1.18,1.04);
            color+=vec3(.2,.21,.26)*tint.rgb*tv*exp(-dot(screen,screen)*.69);
          }
          if(p.x>.15&&p.x<.72&&p.y>1.06&&p.y<1.717&&abs(p.z+2.35)<.799){
            vec2 ca=p.zy*vec2(9.,7.)+p.x;
            vec2 a=ca+sin(ca.yx*1.51+time*.54)*.51;
            float wave=sin(3.6*a.x+time*.78)+sin(3.2*a.y-time*.55)+sin(1.7*(a.x+a.y));
            float fleck=pow(max(0.,1.-abs(wave)*.91),5.);
            color+=tint.rgb*vec3(.23,.53,.62)*(.55+.31*sin(a.x-.62*a.y)+fleck*.74);
            if(t==12)color=tint.rgb*(.84+.46*n.y+fleck*.21)+vec3(.016,.008,.003);
            if(t==8&&n.y<.1)color+=vec3(.16,.49,.46)*fleck*.16;
          }
          // Beads moving down the outer panes, in local metres.
          if(t==8&&abs(n.z)>.94&&(abs(p.z-1.096)<.014||abs(p.z+5.26)<.015)){
            vec2 lane=vec2(p.x*39.,p.y*2.85);
            float jitter=fract(sin(floor(lane.x)*56.711)*534.21);
            float dy=fract(lane.y+rainTime*(.061+.52*jitter)+jitter*9.);
            float dx=fract(lane.x)-.5+.14*sin(p.y*16.+jitter*11.);
            float drop=1.-smoothstep(.09,.21,length(vec2(dx,dy*12.-.22)));
            float trail=(1.-smoothstep(.01,.087,abs(dx)))*(1.-smoothstep(.01,.78,dy));
            float strength=max(drizzle,.32*wetness);
            a+=strength*(.48*drop+.19*trail);
            color+=vec3(.47,.78,.91)*(1.4*drop+.42*trail)*strength;
          }
          if(t==9)color+=tint.rgb*.16;
          color=color*(1.+.18*color)/(1.+.82*color);
          gl_FragColor=vec4(color,a);
          #include <colorspace_fragment>
        }`
    }
    const m=host?.createShaderMaterial?.(options)??new T.ShaderMaterial(options)
    // Also expose textures to the town's standard disposal traversal.
    m.map=uniforms.fibers.value
    m.lightMap=map
    return m
  }
  return {uniforms,material,bake:root=>shadows(root,map)}
}
