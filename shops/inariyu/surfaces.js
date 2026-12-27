import * as T from 'three'

// Tiled growth rings, stone aggregate and a smooth two-channel noise field.
function fibers(){
  const n=256,data=new Uint8Array(n*n*4)
  let k=297318
  const noise=()=>((k=Math.imul(k,1664525)+1013904223>>>0)/4294967296)
  const lines=Array.from({length:n},noise),s=Math.sin
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i*Math.PI*2/n,v=j*Math.PI*2/n,offset=(i+n*j)*4
    const a=v+.031*s(u+v*2)+.009*s(u*2+9*v)+.006*s(4*u+21*v)
    const grain=.5+.5*s(42*a+1.62*s(a*6)+.3*s(5*u+v*44))
    data[offset]=128+41*lines[Math.floor(n*(1+a/(2*Math.PI)))%n]-79*grain**3+17*s(9*a)+noise()*28
    data[offset+1]=noise()*255
    data[offset+2]=125+39*s(u*3+s(v*4))+28*s(7*v+s(9*u))+20*s(13*u-8*v)+12*s(21*u+17*v)+noise()*12
    data[offset+3]=128+36*s(u*4+v*7)+27*s(11*v+3*s(4*u))+15*s(v*16+u*23)+noise()*9
  }
  const map=new T.DataTexture(data,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

// Ground-level occlusion, rasterized once at 32 texels per metre. Both the
// custom floor shader and the furnishings share these contact shadows.
function contact(){
  const w=384,h=272,texels=new Uint8Array(w*h).fill(255)
  const map=new T.DataTexture(texels,w,h,T.RedFormat)
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  function shadow(x,z,a,b,spread,amount){
    const cx=(x+6)*32,cy=(z+6)*32,rx=a*16,ry=b*16,r=spread*32
    for(let j=Math.max(0,Math.floor(cy-ry-2*r));j<Math.min(h,cy+ry+2*r);j++){
      const dy=Math.max(0,Math.abs(j+.5-cy)-ry)
      for(let i=Math.max(0,Math.floor(cx-rx-2*r));i<Math.min(w,cx+rx+2*r);i++){
        const dx=Math.max(0,Math.abs(i+.5-cx)-rx)
        texels[i+j*w]*=1-amount*Math.exp(-(dx*dx+dy*dy)/(r*r))
      }
    }
  }
  return {map,shadow}
}

const vertexShader=`
  attribute vec4 tint;
  uniform vec3 origin;
  uniform mat3 toShop;
  varying vec3 p,norm,eye;
  varying vec2 st;
  flat varying vec4 pigment;
  void main(){
    vec4 wp=modelMatrix*vec4(position,1.);
    p=toShop*(wp.xyz-origin);
    norm=toShop*mat3(modelMatrix)*normal;
    eye=toShop*(cameraPosition-wp.xyz);
    pigment=tint;
    st=uv;
    gl_Position=projectionMatrix*viewMatrix*wp;
  }`
const shader=`
  uniform sampler2D atlas,grain,contact;
  uniform vec3 origin;
  uniform mat3 toShop;
  uniform float time;
  varying vec3 p,norm,eye;
  varying vec2 st;
  flat varying vec4 pigment;

  float sq(float a){return a*a;}
  const vec3 warmed=vec3(1.49,.82,.409),day=vec3(.69,1.06,1.24);
  vec3 n,v,base;
  float gloss,shine;
  vec3 bulb(vec3 at,vec3 tint,float watt){
    vec3 ray=at-p;
    float d=dot(ray,ray);
    vec3 l=ray*inversesqrt(max(d,.0001));
    float lambert=max(0.,dot(n,l));
    float spec=pow(max(0.,dot(n,normalize(v+l))),gloss);
    return tint*(base*(lambert+.048)+spec*shine)*watt/(.45+d);
  }
  float grid(vec2 pos,float thickness){
    vec2 a=abs(fract(pos-.5)-.5);
    vec2 d=max(fwidth(pos),vec2(.0001));
    vec2 lines=1.-smoothstep(vec2(thickness)-d*.5,thickness+d*.5,a);
    lines*=1.-smoothstep(.22,.92,d);
    return max(lines.x,lines.y);
  }
  float glints(vec2 a){
    vec2 uv=a*.24;
    vec2 b=texture2D(grain,uv+vec2(time*.052,time*.018)).ba;
    vec2 c=texture2D(grain,uv.yx*1.27-vec2(0.,time*.05)).ba;
    return pow(max(0.,1.-abs(b.x+b.y-c.x-c.y)*3.9),5.);
  }
  void main(){
    int m=int(pigment.a+.1);
    n=normalize(norm)*(gl_FrontFacing?1.:-1.);
    v=normalize(eye);
    base=pigment.rgb;
    vec3 a=abs(n);
    vec2 coord=a.y>.66?p.xz:a.z>a.x?p.xy:p.zy;
    vec4 tex=texture2D(grain,m==1||m==14?st:coord*.9);
    vec4 weather=texture2D(grain,coord*vec2(.43,.61));
    vec3 q=vec3(abs(p.x),p.y,p.z);
    float noise=tex.g-.5;
    gloss=48.;shine=.032;
    if(m==1||m==14){
      base*=.29+tex.r*1.28+.17*noise+.12*(weather.b-.5);
      if(m==14)base*=.96+.09*sin(st.y*700.)*exp(-.3*fwidth(st.y*700.));
      shine=.084;
    }else if(m==2){
      base*=.67+.56*tex.b+.44*noise+.14*weather.a;
      shine=.014;
    }else if(m==3){
      shine=1.55;gloss=79.;
      vec3 r=reflect(-v,n);
      base*=.28+.48*abs(r.y)+.45*smoothstep(.22,.35,r.y);
      base+=smoothstep(.95,1.,abs(sin(7.*r.y+r.z)))*.39;
    }else if(m==5){
      shine=.29;gloss=81.;
    }else if(m==6||m==7){
      base*=.9+.16*tex.b+.2*noise;
      shine=m==6?.012:.088;
    }else if(m==8){
      base*=.69+.4*tex.a+.22*noise;
      gloss=92.;shine=.43;
    }else if(m>=9&&m<=11){
      vec2 uv=coord*(m==9?6.25:m==10?19.:3.6);
      if(m==11)uv*=vec2(.63,1.);
      float seam=grid(uv,m==10?.033:.012);
      float cell=fract(sin(dot(floor(uv),vec2(14.186,52.31)))*1372.33);
      float body=.81+.29*cell+.13*noise+.12*(weather.a-.45);
      base*=(1.-seam*.64)*body;
      if(m==10)base*=.68+.63*cell;
      // Rounded glaze edges drop into matte grout. Fade the bevel at distance.
      vec2 f=fract(uv)-.5;
      vec2 fall=sign(f)*smoothstep(.41,.495,abs(f));
      vec2 tilt=(.18*fall+.058*(tex.ba-.5))*(1.-smoothstep(.07,.42,fwidth(uv)));
      vec3 slope=a.y>.66?vec3(tilt.x,0.,tilt.y):a.z>a.x?vec3(tilt,0.):vec3(0.,tilt.yx);
      n=normalize(n+slope);
      shine=mix(.52,.026,seam);gloss=68.+31.*cell;
      base*=1.+.16*(fall.y-fall.x)*(1.-seam);
    }else if(m==15||m==16){
      base=texture2D(atlas,st).rgb;
      base*=.964+noise*.086;
      shine=.019;
    }
    bool bath=p.z< -1.87 && q.x<5.69 && p.z> -5.814 && p.y<5.26;
    bool front=p.z>1.40||(q.x>4.59&&p.z> -1.89)||q.x>5.67||p.z< -5.82;
    bool openAir=p.y>3.48&&(!bath||m==8);
    float count=1.-smoothstep(.0,.23,p.y-.105);
    float contactAO=texture2D(contact,(p.xz+6.)/vec2(12.,8.5)).r;
    float occlusion=mix(1.,.12+.88*contactAO,count);
    float rim=pow(max(1.-abs(dot(v,n)),0.),3.);
    vec3 sun=normalize(vec3(-.4,.78,.51));
    vec3 col;
    if(openAir||front){
      col=base*(vec3(.151,.184,.352)*(.97+.38*n.y)+max(dot(sun,n),0.)*vec3(.28,.379,.59));
      #ifdef TOWN_LIGHTING
        vec3 nw=n*toShop,world=origin+p*toShop;
        float nl=dot(nw,uSun);
        vec3 sky=mix(uBounce,uSkyLight,n.y*.5+.5);
        vec3 key=uSunColor*max(nl,0.)*townShadowVisibility(world,nw,nl);
        col=mix(col,base*(sky*.81+.71*key),uDay);
        if(m==8||m==3||m==11){
          float shineSky=smoothstep(-.18,.61,reflect(-v,n).y);
          col+=sky*(.025+.245*rim)*shineSky*(.46+.54*uWet);
        }
      #endif
      if(p.z>.38){
        vec3 side=vec3(sign(p.x),1.,1.);
        col+=bulb(vec3(1.41,1.91,2.06)*side,warmed,1.04);
        col+=bulb(vec3(0.,2.63,2.25),warmed,.87);
        col+=bulb(vec3(3.28,1.7,1.91)*side,warmed,1.32);
        col+=bulb(vec3(4.97,.7,1.69)*side,vec3(1.42,.57,.21),.62);
        col+=bulb(vec3(0.,3.37,2.23),warmed,.64);
        col+=base*vec3(.42,.23,.095)*exp(-sq(p.x*.72)-sq((p.y-1.)*.7));
      }
      if(p.z< -5.902){
        float x=clamp(floor((p.x+3.68)/3.46+.5),0.,2.)*3.46-3.68;
        col+=bulb(vec3(x,2.364,-6.29),warmed,.72);
        col+=base*vec3(.35,.15,.055)*exp(-sq((p.x-x)*.77)-sq((p.y-1.68)*.91));
      }
      if(q.x>4.52&&p.z<1.48&&p.z> -1.91)
        col+=bulb(vec3(sign(p.x)*5.,1.22,-.35),warmed,1.17);
      vec3 spec=normalize(sun+v);
      if(m==8||m==3||m==11)col+=vec3(.42,.55,.88)*pow(max(0.,dot(spec,n)),72.);
      if(m==8)col+=vec3(.1,.16,.28)*rim;
      if(p.z>1.38&&p.z<1.81&&p.y<3.31){
        float eave=1.-.46*exp(-abs(p.y-3.27)*5.);
        float wall=1.-.42*exp(-abs(p.y-1.55)*6.)*step(2.25,q.x);
        col*=eave*wall;
      }
    }else if(bath){
      float signX=sign(p.x);
      float edge=min(min(q.x-.06,5.65-q.x),min(p.z+5.79,-1.86-p.z));
      float ao=.56+.44*smoothstep(0.,.34,abs(edge));
      col=base*vec3(.25,.423,.548)*(.91+.17*n.y)*ao;
      col+=bulb(vec3(signX*2.82,3.89,-3.68),vec3(.9,1.06,1.23),3.21);
      col+=bulb(vec3(signX*1.06,2.08,-4.63),vec3(1.17,.94,.64),1.63);
      col+=bulb(vec3(signX*4.93,2.55,-4.28),vec3(1.32,1.01,.75),1.74);
      col+=bulb(vec3(signX*3.1,2.32,-2.05),vec3(1.3,.65,.28),1.02);
      if(m>=9&&m<=11){
        vec3 r=reflect(-v,n);
        vec2 ceiling=p.xz+r.xz*(3.89-p.y)/max(.045,r.y);
        vec2 frame=abs(ceiling-vec2(signX*2.82,-3.68));
        float panel=(1.-smoothstep(.13,.61,frame.y))*(1.-smoothstep(.54,1.18,frame.x));
        col+=vec3(.67,.92,1.04)*shine*(panel*.52+rim*.29)*smoothstep(.03,.28,r.y);
        col*=.74+.26*smoothstep(0.,.19,abs(p.y-.098)+.32*a.y);
      }
      if(p.y<1.48){
        vec2 uv=p.xz+(n.z!=0.?vec2(0.,p.y):vec2(p.y,0.));
        float bounce=(1.-smoothstep(.43,1.48,p.y))*smoothstep(3.79,4.52,-p.z);
        col+=base*vec3(.07,.39,.42)*bounce*(.41+glints(uv)*.84);
        if(a.y>.8&&p.y<.18){
          vec3 refl=reflect(-v,n);
          float stripe=smoothstep(.94,1.,sin(6.*refl.x+2.*tex.a+refl.y*5.));
          col+=vec3(.5,.81,.88)*(.06+.47*rim)*stripe;
        }
      }
      if(m==15&&p.z< -5.65&&p.y>1.21)col=base*(.8+.24*ao+.19*sin(q.x*1.12));
      if(m==13){
        vec3 refl=reflect(-v,n);
        vec2 at=(p.xy+refl.xy*abs((p.z+5.7)/min(-.02,refl.z)));
        vec2 uv=(at-vec2(signX*2.86,2.42))/vec2(5.5,2.37)+.5;
        vec3 room=vec3(.38,.57,.61)+.27*refl.y;
        if(refl.z<0.&&max(abs(uv.x-.5),abs(uv.y-.5))<.5)
          room=mix(room,texture2D(atlas,vec2((step(0.,p.x)+uv.x)*.5,.793+uv.y*.206)).rgb,.6);
        float edge=min(min(st.x,st.y),min(1.-st.x,1.-st.y));
        col=mix(room,vec3(.84,.95,.91),.18*tex.a+.26*(1.-smoothstep(.0,.12,edge)));
        col+=.12*smoothstep(.91,.98,sin(refl.z*4.+refl.y*8.));
      }
    }else{
      col=base*vec3(.32,.229,.168)*(.86+.22*n.y);
      col+=bulb(vec3(0.,2.32,.76),warmed,2.05);
      col+=bulb(vec3(sign(p.x)*3.37,2.48,-.02),warmed,2.71);
      col+=bulb(vec3(sign(p.x)*2.83,2.44,-1.84),day,1.09);
      col+=bulb(vec3(sign(p.x)*4.48,1.38,.97),vec3(1.22,.57,.27),.73);
      if(q.x<2.06&&p.z>-.4)col+=base*vec3(.17,.082,.04);
      if(p.y<.165&&m==1)col+=vec3(.28,.136,.07)*rim;
    }
    col*=occlusion;
    if(m==7)col+=base*(.14+.16*rim);
    if(m==4)col=base*(1.58+.41*max(0.,dot(n,v))+.1*noise);
    if(m==16)col=base*(1.25+.12*tex.b);
    if(m==12){
      col=base*(1.13+.15*tex.b+.17*noise+.23*sin(4.*p.y)+.17*cos(3.*(p.x+p.z)));
      col+=rim*vec3(.27,.26,.24);
    }
    col=col*(1.+.225*col)/(1.+.838*col);
    if(bath)col=mix(col,vec3(.61,.85,.92),.037*smoothstep(2.,6.,length(eye)));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`

export function surfaces(paint,host){
  const {map,shadow}=contact()
  const params={toShop:{value:new T.Matrix3()},origin:{value:new T.Vector3()},time:{value:0},grain:{value:fibers()},
    contact:{value:map},atlas:{value:paint.map}}
  const options={uniforms:params,vertexShader,fragmentShader:(host?.chunks?.fragmentPars??'')+shader,
    side:T.DoubleSide,fog:false,clipping:false}
  const matter=host?.createShaderMaterial?.(options)??new T.ShaderMaterial(options)
  const glow=new T.ShaderMaterial({uniforms:params,vertexShader,
    fragmentShader:`
      varying vec2 st;
      flat varying vec4 pigment;
      void main(){
        float t=length(st-.5)*2.;
        gl_FragColor=vec4(pigment.rgb,pow(max(1.-t,0.),2.8));
        #include <colorspace_fragment>
      }`,
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  function update(time,root){
    params.time.value=time
    // Streets may rotate plots by quarter turns. Keep lighting and the
    // reflected room in local metres throughout the day and night passes.
    root.getWorldPosition(params.origin.value)
    params.toShop.value.setFromMatrix4(root.matrixWorld).transpose()
  }
  function dispose(){
    for(const tex of [params.grain.value,map,paint.map])tex.dispose()
  }
  return {shadow,update,params,matter,glow,dispose}
}
