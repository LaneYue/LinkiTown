import * as T from 'three'
import {finishes} from './surface.js'
import {sunShadow} from './sun.js'
import {surfaceTile} from './surface-detail.js'
import {paneGLSL} from './glazing.js'

// Existing baked RGB carries the shop's lighting design. Add local, filtered
// material relief and view-dependent light without disturbing its labels.
const fragment=`
  uniform sampler2D finishMap;
  uniform mat4 shopFrame;
  uniform vec4 roomLights[4];
  uniform vec3 uSun,uSunColor;
  uniform float uDay;
  varying vec3 detailWorld;
  #ifdef SMOOTH_FINISH
    varying vec3 finishNormal;
  #endif
  flat varying float detailKind;
  ${sunShadow}
  vec3 lightFinish(vec3 color){
    vec3 p=(detailWorld-shopFrame[3].xyz)*mat3(shopFrame);
    vec3 dX=dFdx(p),dY=dFdy(p);
    vec3 normal=cross(dX,dY);
    float area=max(length(normal),1.e-10);
    vec3 n=normal/area;
    #ifdef SMOOTH_FINISH
      n=normalize(finishNormal*mat3(shopFrame))*(gl_FrontFacing?1.:-1.);
    #endif
    vec3 ray=(cameraPosition-detailWorld)*mat3(shopFrame);
    float dist=length(ray);
    vec3 view=ray/max(dist,.001);
    float kind=mod(detailKind,16.);
    bool wood=kind==2.;
    bool metal=kind==3.;
    bool cloth=kind==11.;
    bool glazed=kind==8.;
    float proximity=1.-smoothstep(12.,26.,dist);
    vec2 coord=abs(n.y)>.62?p.xz:vec2(abs(n.x)>.68?p.z:p.x,p.y);
    if(wood&&detailKind>=16.)coord=coord.yx;
    #ifdef USE_MAP
      // Follow the artist's veneer UVs around vertical rails and end faces.
      if(wood&&detailKind<16.)coord=vMapUv;
    #endif
    // The second, coarser sample breaks up repeats without adding screen noise.
    vec4 broad=texture2D(finishMap,coord*.263);
    vec2 grainUV=coord*(wood?vec2(.48,1.15):metal?vec2(.56,3.1):vec2(.86));
    vec4 grain=texture2D(finishMap,grainUV+broad.a*(wood?.025:.004))-.5;
    float cloud=broad.a-.5;
    float rough=.84, tint=.17*grain.g+.073*cloud, relief=.0009*grain.g;
    if(wood){
      rough=.45-.15*grain.r+.096*cloud;
      tint=grain.r*.61+cloud*.16;
      #ifdef USE_MAP
        tint*=.68;
      #endif
      relief=.00115*grain.r;
    }else if(metal){
      tint=.27*grain.r+.075*grain.b+.10*cloud;
      rough=.29+.11*grain.r;
      relief=.00041*grain.r;
    }else if(cloth){
      vec2 w=coord*vec2(880.,940.);
      vec2 weave=cos(w)*exp(-.31*fwidth(w));
      tint=.33*grain.b+.24*grain.g+.12*(weave.x+weave.y);
      relief=.0012*grain.b;
    }else if(glazed){
      tint=.16*grain.g+.069*cloud;
      rough=.24+.16*grain.g;
      relief=.00041*grain.g;
    }else if(kind==0.){
      tint=grain.g*.54+cloud*.19+.14*grain.b;
      relief=.0024*grain.g;
      rough=.67+.24*cloud;
    }
    vec3 geometricNormal=n;
    vec3 slope=(cross(dY,n)*dFdx(relief)+cross(n,dX)*dFdy(relief))/area;
    n=normalize(n-clamp(slope,vec3(-.32),vec3(.32))*proximity);
    if(kind==6.||kind==7.||proximity<=0.)return color;
    vec3 albedo=color*(1.+tint);
    float facing=clamp(dot(n,view),0.,1.);
    vec3 refl=reflect(-view,n);
    float rim=pow(1.-facing,4.);
    float gloss=metal?.29:cloth?.012:glazed?.077:wood?.047:.025;
    vec3 illumination=vec3(.58,.59,.67);
    vec3 shine=vec3(0.);
    float front=exp(-.31*abs(p.z-1.1));
    float ambient=.38+.62*max(n.y*.68+.32,0.);
    illumination+=vec3(.64,.78,1.)*(.14+front*.76)*uDay*(.42+.58*max(n.z,0.));
    // A broad window reflection and a narrower strip of reflected ceiling light.
    float stripe=exp(-abs(refl.y-.45)*mix(28.,5.,rough));
    float sky=smoothstep(-.32,.58,refl.y);
    float aperture=smoothstep(.02,.72,refl.z);
    shine+=mix(vec3(.11,.16,.29),vec3(.54,.68,.86),uDay)*
      (sky*.33+aperture*(.43+stripe*1.7))*(gloss+rim*.19)*(1.-rough*.76);
    if(metal||glazed){
      vec2 hit=p.xy+refl.xy*(1.2-p.z)/max(.035,refl.z);
      vec2 frame=smoothstep(vec2(3.9,1.41),vec2(4.2,1.65),abs(hit-vec2(0.,1.48)));
      float panes=smoothstep(.012,.095,abs(fract(hit.x*.84+.5)-.5));
      float window=(1.-frame.x)*(1.-frame.y)*panes*aperture;
      vec3 reflected=mix(vec3(.19,.28,.46),vec3(.94,1.,1.1),uDay);
      shine+=reflected*window*(metal?.31:.093)+vec3(1.,.85,.63)*stripe*sky*(metal?.25:.044);
    }
    for(int i=0;i<4;i++){
      vec3 L=roomLights[i].xyz-p;
      float d2=dot(L,L);
      float watts=roomLights[i].w;
      vec3 light=L*inversesqrt(max(.001,d2));
      vec3 tone=watts>0.?vec3(1.42,.91,.55):vec3(.78,.97,1.15);
      float cone=.23+.77*smoothstep(.05,.9,light.y);
      float atten=abs(watts)*cone/(.54+d2);
      float nl=max(dot(n,light),0.);
      illumination+=tone*atten*(.067+nl*.71);
      float h=max(dot(refl,light),0.);
      float spread=max(.025,rough*rough*.53+.052/(.2+d2));
      shine+=tone*atten*nl*(gloss+.15*rim)*spread/pow(1.-h+spread,2.);
    }
    #ifdef TOWN_SHADOWS
      vec3 N=mat3(shopFrame)*geometricNormal;
      float nl=max(0.,dot(mat3(shopFrame)*n,uSun));
      float sun=sunVisibility(detailWorld,N,dot(N,uSun))*nl*uDay;
      illumination+=uSunColor*sun*.37;
      shine+=uSunColor*sun*gloss*pow(max(0.,dot(mat3(shopFrame)*refl,uSun)),mix(105.,9.,rough));
    #endif
    illumination*=.73+.27*ambient;
    float brightness=max(color.r,max(color.g,color.b));
    float power=smoothstep(.004,.072,brightness);
    vec3 result=albedo*min(illumination,vec3(2.35))+shine*power*(metal?mix(vec3(.34),clamp(color*2.,0.,1.),.66):vec3(1.));
    return mix(color,result,proximity*(1.-smoothstep(.88,1.6,brightness)));
  }
`

export function finishBaked(material,kind,lights,root,host,crossGrain=false){
  if(!material?.isMeshBasicMaterial)throw Error('烘焙材质需要 MeshBasicMaterial')
  if(!Array.isArray(lights)||lights.length>4||lights.some(p=>!Array.isArray(p)||p.length!==4||!p.every(Number.isFinite))){
    throw Error('请提供至多四盏灯的铺位坐标和强度')
  }
  const mixed=kind==='mixed'
  const smooth=kind==='iron'||kind==='lacquer'
  const glass=kind==='glass'
  if(!mixed&&!Object.hasOwn(finishes,kind))throw Error('未知表面 '+kind)
  const lamps=Array.from({length:4},(_,i)=>new T.Vector4(...(lights[i]??[0,0,0,0])))
  const original=material.onBeforeCompile
  const key=material.customProgramCacheKey()
  const frame=new T.Matrix4()
  material.onBeforeCompile=function(shader,renderer){
    original.call(this,shader,renderer)
    Object.assign(shader.uniforms,host.uniforms,{
      finishMap:{value:glass?null:surfaceTile(this)},
      shopFrame:{get value(){return frame.copy(root.matrixWorld)}},
      roomLights:{value:lamps}
    })
    shader.vertexShader=`
      varying vec3 detailWorld;
      ${glass?'varying vec3 panePoint;':''}
      ${smooth?'varying vec3 finishNormal;':''}
      flat varying float detailKind;
      ${mixed?'attribute float aFinish;':''}
    `+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 detailLocal=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        detailLocal=instanceMatrix*detailLocal;
      #endif
      detailWorld=(modelMatrix*detailLocal).xyz;
      ${glass?'panePoint=detailLocal.xyz;':''}
      ${smooth?'finishNormal=inverseTransformDirection(normalMatrix*normal,viewMatrix);':''}
      detailKind=${mixed?'aFinish':(finishes[kind]+(crossGrain?16:0))+'.'};
    `)
    if(glass){
      shader.fragmentShader=`
        varying vec3 detailWorld,panePoint;
        uniform float uDay,uWet,uPrecipitation;
        ${paneGLSL}
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 face=normalize(cross(dFdx(detailWorld),dFdy(detailWorld)));
        vec4 layer=windowLayer(vec2(panePoint.x+panePoint.z,panePoint.y),face,
          normalize(cameraPosition-detailWorld),uDay,uWet,uPrecipitation);
        outgoingLight=mix(outgoingLight,layer.rgb,.68);
        diffuseColor.a=min(.76,diffuseColor.a+layer.a);
        #include <opaque_fragment>
      `)
      return
    }
    shader.fragmentShader=(host.shadowActive?'#define TOWN_SHADOWS\n':'')+(smooth?'#define SMOOTH_FINISH\n':'')+
      shader.fragmentShader.replace('#include <uv_pars_fragment>','#include <uv_pars_fragment>\n'+fragment)
        .replace('#include <opaque_fragment>',`
        outgoingLight=lightFinish(outgoingLight);
        #include <opaque_fragment>
      `)
  }
  material.customProgramCacheKey=()=>key+'-detail-'+kind+'-'+host.shadowActive+'-'+crossGrain
  return material
}
