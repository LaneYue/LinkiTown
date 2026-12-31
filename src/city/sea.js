import * as T from 'three'
import {finishes} from '../render/surface.js'
import {WATER_Y, RIVER_Y, CANAL_Z0, CANAL_Z1} from './canal.js'

function ocean(home, west) {
  const uniforms = home?.environment?.uniforms
  const material = new T.ShaderMaterial({
    uniforms: {
      uTime: {value:0},
      uDay: uniforms?.uDay ?? {value:0},
      uWet: uniforms?.uWet ?? {value:1},
      uHorizon: uniforms?.uHorizon ?? {value:new T.Color(0x485470)},
      uSun: uniforms?.uSun ?? {value:new T.Vector3(-.62,.86,.35).normalize()},
      uWaves: uniforms?.uWaves ?? {value:1},
      uShore: {value:new T.Vector3(west, CANAL_Z0, CANAL_Z1)}
    },
    vertexShader:`
      varying vec3 world;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 world;
      uniform vec3 uHorizon,uSun,uShore;
      uniform float uDay,uTime,uWaves,uWet;

      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),s=fract(p);
        s=s*s*(3.-2.*s);
        return mix(mix(hash(i),hash(i+vec2(1,0)),s.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),s.x),s.y);
      }
      void main(){
        vec2 p=world.xz;
        float offshore=uShore.x-p.x;
        float bank=smoothstep(-2.,.5,max(uShore.y-p.y,p.y-uShore.z));
        vec3 view=normalize(cameraPosition-world);
        float range=length(cameraPosition.xz-p);
        float altitude=max(cameraPosition.y-8.,0.);
        float t=uTime*uWaves;
        // World-space ripples. Suppress thin crests at grazing angles.
        float detail=1.-smoothstep(.08,.65,max(fwidth(p.x),fwidth(p.y)));
        float swell=noise(p*vec2(.13,.071)-vec2(.32,.06)*t);
        float r=mix(.5,noise(p*vec2(2.3,.76)+vec2(-.44,.14)*t+swell),.26+.74*detail);
        float chop=mix(.5,noise(p*vec2(8.4,2.1)-vec2(1.8,.41)*t),detail*detail);
        float crest=sin(p.x*1.18-t*1.31+swell*4.6+r*.83)*(1.-.77*smoothstep(0.,88.,altitude));
        vec2 tilt=vec2((r-.5)*.32+crest*.051,(chop-.5)*.24+(swell-.5)*.11)*uWaves*(.3+.7*detail);
        vec3 n=normalize(vec3(tilt.x,1.,tilt.y));
        float glancing=pow(1.-clamp(dot(n,view),0.,1.),3.);
        vec3 deep=mix(vec3(.008,.032,.07),vec3(.012,.154,.275),uDay);
        vec3 shallow=mix(vec3(.017,.089,.121),vec3(.037,.409,.43),uDay);
        vec3 sea=mix(deep,shallow,exp(-offshore*.074)*(.4+.55*swell));
        sea*=.85+.31*swell+.42*tilt.x+.15*crest;
        sea=mix(sea,uHorizon*vec3(.53,.73,.84),glancing*.75);
        vec3 reflected=reflect(-view,n);
        float glint=pow(max(dot(reflected,uSun),0.),97.);
        float spark=pow(max(dot(reflected,normalize(vec3(-1.,.13,.24))),0.),68.);
        sea+=mix(vec3(.28,.43,.84),vec3(1.3,1.1,.72),uDay)*(glint+spark*(.16+.24*chop))*(1.-.66*uWet);
        float edge=offshore+1.1*swell+r*.84+chop*.55;
        float foam=(1.-smoothstep(2.9,4.6,edge))*.75+smoothstep(.77,1.,crest)*(.13+.42*chop)*exp(-.11*offshore);
        sea=mix(sea,mix(vec3(.16,.28,.41),vec3(.76,.89,.95),uDay),clamp(foam*bank*(.5+.5*detail)*(.28+r),0.,.92));
        // Keep shore-level haze unchanged. Above the roofs the horizon recedes with altitude.
        float scale=1.+altitude/50.;
        float haze=smoothstep(52.,205.-uWet*55.,range/scale);
        haze=max(haze,smoothstep(560.,1000.,max(abs(p.x),abs(p.y))));
        gl_FragColor=vec4(mix(sea,uHorizon,haze),1.);
        #include <colorspace_fragment>
      }`
  })
  const sea = new T.Mesh(new T.PlaneGeometry(1024,2048),material)
  sea.name = 'western-sea'
  sea.rotation.x = -Math.PI/2
  sea.position.set(west-512,WATER_Y,0)
  return sea
}

export function addSea(ground, craft, obj, home, west, outer) {
  const water = ocean(home,west)
  ground.add(water)
  const {sin,cos}=Math
  const stone=0x5a6570
  // Cut the seawall at the canal mouth. The varying apron of armour stones stays below the footpath.
  for(const [start,end,top] of [[-outer,-56,4.15],[-56,-46,3.6],[-46,CANAL_Z0,0],[CANAL_Z1,outer,RIVER_Y]]){
    const bottom=WATER_Y-.7
    obj.spanZBox(west-.22,(top+bottom-.14)/2,start,end,.48,top-bottom-.14,stone)
    obj.spanZBox(west-.24,top-.07,start,end,.6,.14,0x9ca4a6)
    // Salt-stained concrete lifts and joints stop at the open mouth of the canal.
    const near=Math.max(-78,start),far=Math.min(74,end)
    if(far<=near)continue
    obj.spanZBox(west-.469,top-.184,near,far,.046,.093,0x36414a)
    obj.spanZBox(west-.474,WATER_Y+.18,near,far,.044,.71,0x31444b)
    const panels=Math.ceil((far-near)/3.2),bay=(far-near)/panels
    for(let i=0;i<panels;i++){
      const z=near+i*bay
      if(i>0){
        obj.box(west-.471,(top+bottom)/2,z,.032,top-bottom-.24,.047,0x333f48)
        obj.box(west-.302,top-.069,z,.495,.149,.037,0x657079)
      }
      if(i%2||top-WATER_Y<2)continue
      const port=z+bay*.52
      obj.cyl(west-.493,top-.733,port,.128,.162,0x404f59,0,0,Math.PI/2)
      obj.cyl(west-.573,top-.733,port,.084,.014,0x162632,0,0,Math.PI/2)
      const stain=.582+.261*cos(port)
      obj.box(west-.465,top-.831-stain/2,port,.023,stain,.118,0x48555a)
    }
    for(let z=Math.max(-105,start)+.72;z<Math.min(end,105)-.52;z+=.87+.18*sin(z*11)){
      const reach=1.8+.38*sin(z*.31)+.77*sin(z*.132)+Math.min(5,Math.max(0,Math.abs(z)-42)*.16)
      for(let j=0;j<2;j++) {
        const x=west-.48-reach*(j ? .88 : .28)
        const r=.81+.29*sin(12.91*z+j*4.1)
        craft.withFrame({x,y:WATER_Y-.13,z:z+j*.31,ry:z*2.73,cellKey:'horizon:shore'},()=>{
          craft.displacedDome(r*1.2,r*(j ? .85 : 1.1),r,6,4,{surface:finishes.stone,
            color:j?0x253240:0x303e4c,phase:2*z,wobble:.47,aoBottom:.26})
        })
      }
    }
  }
  // Two rugged headlands and an offshore islet break up the waterline without blocking the station view.
  for(const [x,z,rise,width] of [[-28,-80,12,27],[-27,87,6,20],[-119,-28,7,19]]){
    for(let i=0;i<15;i++){
      const a=i*2.4, q=i/15
      const u=x-width*.53*q*(1+cos(a)), v=z+width*(sin(a)*.75+cos(a)*.3)*q
      const h=rise*(1-q*.79),w=width*(.47-.269*q)
      craft.withFrame({x:u,y:WATER_Y-.21,z:v,ry:a,cellKey:'horizon:islands'},()=>{
        craft.displacedDome(w,h,w*1.05,9,5,{surface:finishes.stone,color:0x263641,wobble:.39,phase:a})
        craft.withFrame({y:h*.39},()=>craft.displacedDome(w*.86,h*.71,w*.91,9,5,
          {surface:finishes.leaf,color:i%2?0x335d47:0x23504b,wobble:.38,phase:a}))
        for(let j=0;j<7;j++){
          const angle=j*2.4, r=.12*w*(1.3+.41*sin(a+j))
          craft.withFrame({x:.51*w*cos(angle),y:.84*h,z:.58*w*sin(angle)},()=>{
            craft.displacedDome(r,r*1.15,r,6,4,{surface:finishes.leaf,
              color:j%2?0x315545:0x25493f,wobble:.32,phase:angle})
          })
        }
      })
    }
  }
  // White tower and red gallery on the islet.
  const x=-119,z=-28
  obj.cyl(x,6,z,1.24,7.8,0xece5d4)
  obj.cyl(x,8,z,1.26,1.28,0xc04b35)
  obj.cyl(x,9.9,z,1.65,.36,0x364552)
  obj.cyl(x,10.6,z,.83,1.14,0xffda8e)
  obj.cyl(x,11.3,z,1.29,.38,0xa7402d)
  for(const [bx,bz,scale] of [[-70,13,1],[-89,57,.75],[-128,39,.62]]){
    craft.withFrame({x:bx,y:WATER_Y,z:bz,ry:.39*sin(bz),sx:scale,sy:scale,sz:scale,cellKey:'horizon:sails'},()=>{
      craft.withFrame({sx:.93,sz:3.3},()=>craft.lathe([[.62,-.22],[.91,.15],[1,.54],[.81,.56],[0,.54]],12,
        {surface:finishes.paint,color:0xf0e7d2}))
      craft.tube([[0,.42,0],[0,7.6,0]],.055,6,{surface:finishes.iron,color:0x525968})
      for(const sign of [-1,1]){
        craft.grid(4,2,{doubleSided:true,surface:finishes.fabric,color:sign>0?0xebdaba:0xc37252},(u,v,p)=>{
          p.x=.34*sin(u*Math.PI)*(1-v)
          p.y=1.03+v*(sign>0?6.3:4.97)
          p.z=sign*(.13+u*2.65*(1-v))
        })
      }
    })
  }
  return (time,reduced)=>{if(!reduced)water.material.uniforms.uTime.value=time}
}
