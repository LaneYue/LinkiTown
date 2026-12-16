import * as T from 'three'

// No second camera or renderer. Intersect the reflected ray with the actual
// mural plane. The refracted ray hits either a submerged wall or the tile bed.
const vertexShader=`
  uniform vec3 origin;
  uniform mat3 toShop;
  varying vec3 pt,eye;
  varying vec2 st;
  void main(){
    vec4 wp=modelMatrix*vec4(position,1.);
    pt=toShop*(wp.xyz-origin);
    eye=toShop*(cameraPosition-wp.xyz);
    st=uv;
    gl_Position=projectionMatrix*viewMatrix*wp;
  }`
const fragmentShader=`
  varying vec2 st;
  varying vec3 pt,eye;
  uniform float time,disturb,depth;
  uniform sampler2D grain,atlas;
  uniform vec2 center,size;
  uniform vec3 dye;
  float wave(vec2 p,float t){
    vec2 q=texture2D(grain,p*.32+vec2(.04*t,-.014*t)).ba;
    vec2 k=texture2D(grain,p.yx*.52+vec2(.031*t,.036*t)).ab;
    return q.x+k.y+.12*sin((p.x+p.y)*12.+t*3.6);
  }
  vec3 room(vec3 r){
    vec3 c=mix(vec3(.18,.44,.52),vec3(.95,.879,.66),max(0.,r.y));
    if(r.z<-.001){
      vec3 it=pt+r*(-5.725-pt.z)/r.z;
      vec2 uv=vec2((it.x-sign(pt.x)*2.858)/5.46,(it.y-2.426)/2.306)+.5;
      if(all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){
        vec2 tex=vec2((step(0.,pt.x)+uv.x)*.5,.793+uv.y*.206);
        c=texture2D(atlas,tex).rgb;
      }else if(it.y<1.27)c=vec3(.14,.36,.397);
      for(int i=0;i<2;i++){
        vec2 lamp=vec2(sign(pt.x)*(.51+float(i)*4.69),2.331);
        vec2 dif=(it.xy-lamp)*vec2(1.,.51);
        c+=vec3(3.1,2.5,1.77)*exp(-dot(dif,dif)*11.);
      }
    }
    if(r.y>.04){
      vec3 roof=pt+r*(4.34-pt.y)/r.y;
      vec2 uv=roof.xz;
      float bright=step(abs(uv.x),1.65)*step(abs(uv.y+3.75),1.86);
      c+=vec3(1.04,1.24,1.27)*bright*smoothstep(.04,.15,fract(uv.y*1.9));
    }
    return c;
  }
  void main(){
    vec3 v=normalize(eye);
    vec2 p=pt.xz,local=p-center;
    float t=time;
    vec2 noise=texture2D(grain,p*.63+vec2(-.013*t,.024*t)).ba;
    vec2 rip=texture2D(grain,p.yx*.37+vec2(t*.028,-t*.021)).ab-.5;
    vec2 dir=local-vec2(0.,.21);
    float radius=length(dir);
    float impact=disturb*sin(47.*radius-8.*t)*exp(-radius*1.8);
    vec2 slope=.195*rip+.127*(noise-.5)+.036*vec2(sin(p.x*26.+t*2.3),cos(p.y*22.+t));
    slope+=.15*impact*dir/(radius+.01);
    vec3 n=normalize(vec3(slope.x,1.,slope.y));
    vec3 r=reflect(-v,n);
    vec3 through=refract(-v,n,.748);
    vec2 uv=through.xz/max(.02,-through.y);
    vec2 rim=size*.5-abs(local);
    vec2 reach=(size*.5-sign(uv)*local)/max(abs(uv),vec2(.001));
    float h=min(depth,min(reach.x,reach.y));
    vec2 hit=local+uv*h;
    if(h<depth){
      if(reach.x<reach.y)hit.x+=sign(uv.x)*(depth-h);
      else hit.y+=sign(uv.y)*(depth-h);
    }
    vec2 cell=hit*8.;
    vec2 line=abs(fract(cell+.5)-.5)/max(fwidth(cell),vec2(.026));
    float seam=.68+.32*smoothstep(.0,1.18,min(line.x,line.y));
    float fade=exp(-h*.93);
    float caustics=pow(max(.0,1.-abs(wave(hit,t)-wave(hit*1.16,t*.72))*3.7),4.);
    vec3 color=dye*(.58+fade*.67+.57*caustics+.16*noise.y)*mix(1.,seam,depth);
    color+=vec3(.21,.65,.68)*caustics*.32;
    float edge=min(rim.x,rim.y);
    color*=.58+.42*smoothstep(0.,.16,edge);
    float fresnel=.18+.69*pow(max(0.,1.-dot(n,v)),2.65);
    color=mix(color,room(r),fresnel);
    float streak=pow(max(0.,dot(r,normalize(vec3(.25,.69,-.6)))),68.);
    color+=vec3(1.,.87,.56)*streak+.025*(1.-smoothstep(0.,.035,edge));
    color+=vec3(.36,.89,.94)*max(0.,impact);
    if(depth<.34){
      float foam=smoothstep(.46,.89,noise.y+.22*rip.y);
      color+=vec3(.34,.39,.36)*foam;
    }
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }`

export function bathWater(s,g,x,y,z,w,d,color,depth,enter){
  const disturb={value:0}
  const mat=new T.ShaderMaterial({
    uniforms:{...s.light.params,center:{value:new T.Vector2(x,z)},size:{value:new T.Vector2(w,d)},
      depth:{value:depth},dye:{value:new T.Color(color)},disturb},
    vertexShader,fragmentShader
  })
  const surface=new T.Mesh(new T.PlaneGeometry(w,d),mat)
  surface.rotation.x=-Math.PI/2
  surface.position.set(x,y,z)
  surface.name=enter.name
  g.add(surface)
  s.ctx.interact(surface,()=>{if(enter.use())disturb.value=1.8},2.68)
  s.tick(({dt})=>{disturb.value*=Math.exp(-.86*dt)})
}

export function vapour(s,g,x,y,z,w,h,density){
  const material=new T.ShaderMaterial({
    uniforms:{...s.light.params,density:{value:density}},
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader,fragmentShader:`
      uniform sampler2D grain;
      uniform float time,density;
      varying vec2 st;
      varying vec3 pt,eye;
      void main(){
        vec2 a=vec2(pt.x+.11*pt.z,pt.y-.174*time);
        vec2 swirl=texture2D(grain,a*.135+vec2(time*.012,0.)).ba-.5;
        vec2 cloud=texture2D(grain,a*vec2(.42,.23)+swirl*.38).ba;
        float puff=smoothstep(.62,1.43,cloud.x+cloud.y);
        float f=sin(3.14159*st.x)*smoothstep(.0,.17,st.y)*(1.-smoothstep(.104,1.,st.y));
        float fade=smoothstep(.23,.78,length(eye));
        gl_FragColor=vec4(.83,.95,1.,density*puff*f*fade);
        #include <colorspace_fragment>
      }`
  })
  const mist=new T.Mesh(new T.PlaneGeometry(w,h),material)
  mist.position.set(x,y+h/2,z)
  g.add(mist)
}

// Droplets share one geometry and a clock. The moving streams end over the
// slotted drain. The pour only runs while the visitor occupies this stool.
export function spray(s,group,on){
  const g=s.unit(group)
  const streams=[]
  for(let i=0;i<8;i++){
    const u=(i-3.5)*.009,z=.403+Math.cos(i*3)*.036
    const stream=s.unit(g,u,1.638,z)
    s.rod(stream,[0,0,0],[u*.62,-.934,.235],.0021,0x8ec4ca,5)
    streams.push(stream)
  }
  const drops=s.unit(g)
  for(let i=0;i<55;i++){
    const f=s.random()
    s.ball(drops,(s.random()-.5)*.149,1.35-f*.98,.49+.31*f+s.random()*.094,.0031,.012,.0031,0xb1e3eb,5)
  }
  s.tick(({time})=>{
    g.visible=on()
    if(!g.visible)return
    for(let i=0;i<8;i++)streams[i].scale.y=.89+.135*Math.cos(i*9+time*26)
    drops.position.y=-.12*(time*6%1)
  })
}
