import * as T from 'three'
import {sunShadow} from './sun.js'
import {probeGLSL} from './probes.js'
import {surfaceTile} from './surface-detail.js'

// Surface tags are per instance, not extra draw calls. Base color is the
// instance pigment, never the legacy vertex brightness multiplied into it.
export const finishes=Object.freeze({
  stone:0,step:1,wood:2,iron:3,leaf:4,flower:5,bulb:6,strip:7,lacquer:8,paint:9,glass:10,fabric:11,bark:12
})

// Fine foliage shares a single cutout atlas. Discarding clear texels keeps normal depth sorting.
export const botanicalFragment=`
  varying vec3 plantUV;
  uniform sampler2D foliage;
  vec3 plantTint(){
    if(plantUV.z<.5)return vec3(1.);
    vec2 st=vec2((plantUV.x+plantUV.z-1.)*.2,plantUV.y);
    vec4 texel=texture2D(foliage,st,-.35);
    if(texel.a<.32)discard;
    vec3 tone=texel.rgb/max(texel.a,.66);
    if(abs(plantUV.z-2.)<.5)return 1.55*tone*tone;
    return tone*vec3(.97,1.11,1.2);
  }
`

export const broadLightGLSL=`
  float broadLight(float nl){
    return .68*max(nl,0.)+.32*smoothstep(-.08,.54,nl);
  }
`

// Isotropic GGX with height-correlated masking and Schlick Fresnel.
// The broad diffuse lobe and the brightness cap remain art-directed.
export const specularGLSL=`
  float specular(vec3 n,vec3 v,vec3 l,float rough,float f0){
    float nl=dot(n,l);
    if(nl<=0.)return 0.;
    vec3 h=normalize(v+l);
    float nv=max(.001,dot(n,v));
    float nh=clamp(dot(n,h),0.,1.);
    float a2=rough*rough*rough*rough;
    float d=nh*nh*(a2-1.)+1.;
    float distribution=a2/(3.141593*d*d);
    float masking=.5/max(.0001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
    float fresnel=f0+(1.-f0)*pow(1.-clamp(dot(v,h),0.,1.),5.);
    return nl*distribution*masking*fresnel;
  }
`

// Derivative-softened 2-tier NPR specular shaper (P3-1).
// Keeps the lower smoothstep bound strictly positive so zero-specular diffuse
// surfaces never wash out, and anti-aliases band edges via fwidth(s) to avoid
// popping, shimmer, and harsh plastic contours while rotating the camera.
export const nprSpecularGLSL=`
  float shapeSpecular(float shine,float rough,float nprMix,float threshold,float softness){
    float continuous=shine/(1.+3.*shine);
    if(nprMix<=.001)return continuous;
    float s=shine/(1.+2.5*shine);
    float t1=max(.045,threshold*.55);
    float w1=min(t1*.62,max(softness*.55+rough*.06,clamp(fwidth(s)*1.25,.012,.06)));
    float w2=min(threshold*.52,max(softness*.42+rough*.05,clamp(fwidth(s)*1.25,.010,.05)));
    float shoulder=smoothstep(t1-w1,t1+w1,s)*.10;
    float core=smoothstep(threshold-w2,threshold+w2,s)*.28;
    float banded=(shoulder+core)*smoothstep(.0,.035,s);
    return mix(continuous,banded,clamp(nprMix,0.,1.));
  }
`

export const townLightingEvalGLSL=`
  ${broadLightGLSL}
  ${specularGLSL}
  ${nprSpecularGLSL}
  vec3 townEvaluateLighting(
    vec3 albedo,vec3 positionWS,vec3 normalWS,vec3 viewWS,
    float rough,float metal,float receiveShadow,
    float nprMix,float nprThreshold,float nprSoftness,
    float translucency
  ){
    float r=clamp(rough,.04,1.);
    float m=clamp(metal,0.,1.);
    float nl=dot(normalWS,uSun);
    float nv=max(dot(normalWS,viewWS),0.);
    float sky=clamp(normalWS.y*.5+.5,0.,1.);
    float visibility=receiveShadow>.5?sunVisibility(positionWS,normalWS,nl):1.;
    vec3 fill=mix(uBounce,uSkyLight,sky)*(.82+.18*visibility);
    vec3 key=uSunColor*broadLight(nl)*visibility;
    if(translucency>.001)key+=uSunColor*(translucency*max(-nl,0.));
    vec3 diffuseAlbedo=albedo*(1.-m*.88);
    float f0=mix(.04,.22,m);
    float shine=specular(normalWS,viewWS,uSun,r,f0);
    float specEnergy=shapeSpecular(shine,r,nprMix*uNprSpecular,nprThreshold,nprSoftness);
    vec3 specTint=mix(vec3(1.),albedo,m);
    vec3 gloss=uSunColor*specTint*specEnergy*visibility;
    float sheen=pow(1.-nv,4.);
    float horizon=smoothstep(-.28,.48,reflect(-viewWS,normalWS).y);
    vec3 envTint=mix(vec3(1.),albedo,m);
    float envStrength=(mix(.016,.065,m)+mix(.13,.22,m)*sheen)*(1.-r*.88);
    gloss+=mix(uBounce,uSkyLight,horizon)*envTint*envStrength;
    return diffuseAlbedo*(fill+key)+gloss;
  }
`

export function surfaceMaterial(environment,{lanterns,wallMap,corner=false,canal=false,parametric=false}={}){
  const defines={}
  if(environment.shadows)defines.TOWN_SHADOWS=1
  if(environment.probes)defines.TOWN_PROBES=1
  if(corner)defines.CORNER=1
  if(canal)defines.CANAL_WALL=1
  if(wallMap)defines.STONE_WALL=1
  if(lanterns)defines.LANTERNS=1
  if(parametric)defines.PARAMETRIC=1
  const material=new T.ShaderMaterial({
    fog:true,clipping:true,
    defines,
    uniforms:{
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      uTime:{value:0},uWind:{value:1},
      ...environment.uniforms,
      lanterns:{value:lanterns},wallMap:{value:wallMap??null}
    },
    vertexShader:`
      #include <common>
      #include <fog_pars_vertex>
      #include <clipping_planes_pars_vertex>
      uniform float uTime,uWind;
      #ifdef USE_INSTANCING
        attribute float surface;
      #elif defined(PARAMETRIC)
        attribute vec3 aColor;
        attribute float aSurface;
        attribute vec4 aMeta;
        varying vec3 plantUV;
      #endif
      #ifdef CORNER
        attribute vec4 unlit;
        attribute vec3 color;
        varying vec4 original;
      #endif
      flat varying float kind;
      varying vec3 pigment,world,norm,stepCoord;
      #ifdef STONE_WALL
        varying vec2 wallUV;
      #endif
      varying float vAo,vGrain;
      void main(){
        vec4 point=vec4(position,1.);
        #include <beginnormal_vertex>
        vAo=1.;
        vGrain=0.;
        float swayWeight=0.;
        #ifdef USE_INSTANCING
          kind=surface;
          pigment=instanceColor;
          if(kind==4.||kind==5.){
            vec3 cluster=normalize(position+vec3(0.,.12,0.));
            objectNormal=mix(objectNormal,cluster,kind==4.?.72:.88);
          }
          point=instanceMatrix*point;
          vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
          // X counts whole slabs across the step, YZ measure depth below the lip in metres.
          stepCoord=(.5-position)*vec3(max(1.,floor(size.x/.8+.5)),size.yz);
        #elif defined(PARAMETRIC)
          kind=aSurface;
          pigment=aColor;
          vAo=clamp(aMeta.x,.25,1.);
          vGrain=aMeta.y;
          swayWeight=aMeta.z;
          plantUV=vec3(uv,aMeta.w);
          stepCoord=vec3(0.);
        #elif defined(CORNER)
          kind=9.;
          pigment=unlit.rgb;
          original=vec4(color,unlit.a);
          stepCoord=vec3(0.);
        #else
          kind=0.;
          pigment=vec3(1.);
          stepCoord=vec3(0.);
        #endif
        #include <defaultnormal_vertex>
        norm=inverseTransformDirection(transformedNormal,viewMatrix);
        #ifdef STONE_WALL
          wallUV=uv;
        #endif
        world=(modelMatrix*point).xyz;
        if(swayWeight>.001&&uWind>.001){
          float sway=swayWeight*uWind;
          float phase=uTime*(1.7+fract(vGrain*13.7)*.9)+world.x*.45+world.z*.38;
          world.x+=sin(phase)*.055*sway+cos(phase*2.13)*.018*sway;
          world.z+=cos(phase*.87+1.1)*.042*sway;
          world.y-=abs(sin(phase))*.014*sway;
        }
        vec4 mvPosition=viewMatrix*vec4(world,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        #include <clipping_planes_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      #include <clipping_planes_pars_fragment>
      uniform vec3 uSun,uSunColor,uSkyLight,uBounce,lanterns[4];
      uniform float uDay,uLamps,uWet;
      uniform sampler2D wallMap,aggregate;
      #ifdef PARAMETRIC
        ${botanicalFragment}
      #endif
      #ifdef CORNER
        varying vec4 original;
      #endif
      ${sunShadow}
      ${probeGLSL}
      flat varying float kind;
      varying vec3 pigment,world,norm,stepCoord;
      #ifdef STONE_WALL
        varying vec2 wallUV;
      #endif
      varying float vAo,vGrain;

      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float grain(vec2 p){
        vec2 i=floor(p),s=fract(p);
        s=s*s*(3.-2.*s);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),s.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),s.x),s.y);
      }
      // Mikkelsen screen-space derivative micro-bump (zero normal maps or tangents).
      vec3 bumpNormal(vec3 n,vec3 pos,float h,float strength){
        if(strength<=.0004)return n;
        vec3 dpdx=dFdx(pos);
        vec3 dpdy=dFdy(pos);
        float dhdx=dFdx(h);
        float dhdy=dFdy(h);
        vec3 r1=cross(dpdy,n);
        vec3 r2=cross(n,dpdx);
        float det=dot(dpdx,r1);
        if(abs(det)<1.e-10)return n;
        vec3 surfGrad=sign(det)*(dhdx*r1+dhdy*r2);
        vec3 offset=strength*surfGrad;
        float maxOff=abs(det)*.85;
        float offLen=length(offset);
        if(offLen>maxOff)offset*=maxOff/offLen;
        return normalize(abs(det)*n-offset);
      }
      ${broadLightGLSL}
      ${specularGLSL}
      void main(){
        #include <clipping_planes_fragment>
        vec3 n=normalize(norm);
        vec3 toCam=cameraPosition-world;
        float dist=length(toCam);
        vec3 v=toCam/max(dist,.0001);
        vec3 albedo=pigment;
        #ifdef PARAMETRIC
          albedo*=plantTint();
        #endif
        #ifdef STONE_WALL
          albedo=texture2D(wallMap,wallUV).rgb;
        #endif
        vec2 p=(abs(n.y)>.64?world.xz:vec2(abs(n.x)>.65?world.z:world.x,world.y))+vec2(vGrain*19.3,vGrain*31.7);
        vec4 fleck=texture2D(aggregate,p*.74);
        float grit=mix(fleck.g,fleck.b,.48);
        float mottle=mix(fleck.a,grain(p*3.6),.42);
        float wet=uWet*smoothstep(-.1,.85,n.y);
        float rough=.76,edge=0.,bumpH=0.,bumpStrength=0.;
        vec3 emitted=vec3(0.);
        if(kind<=1.){
          #ifdef STONE_WALL
            bumpH=dot(albedo,vec3(.3,.5,.2))*.75+grit*.25;
            bumpStrength=.016;
          #endif
          // Desaturate the original night stone pigments before relighting.
          float l=dot(albedo,vec3(.2126,.7152,.0722));
          albedo=mix(albedo,l*vec3(1.17,1.04,1.),.68)*2.55;
          albedo*=.66+.36*mottle+.16*grit+.16*fleck.g;
          rough=mix(.81,.29+.15*grit,wet);
          #ifndef STONE_WALL
            bumpH=mottle*.55+grit*.25;
            bumpStrength=.009;
          #endif
          if(kind==1.){
            // Keep slab joints continuous from the tread over the front bevel.
            float row=floor((world.y+stepCoord.y)*(22./4.2)+.5);
            #ifdef USE_INSTANCING
              float tile=stepCoord.x+.5*mod(row+1.,2.);
            #else
              float tile=world.x*1.25;
            #endif
            float width=clamp(fwidth(tile)*.55,.001,.08);
            float joint=abs(fract(tile+.5)-.5);
            float seam=smoothstep(.005,.011+width,joint);
            albedo*=.49+.51*seam;
            albedo*=.90+.18*hash(vec2(floor(tile),row));
            float lip=n.y>.6?stepCoord.z:stepCoord.y;
            edge=1.-smoothstep(.002,.019+width,lip);
            if(n.y>.6)albedo*=1.-.27*smoothstep(.54,.733,stepCoord.z);
            else albedo*=mix(.48,1.,smoothstep(.01,.18,stepCoord.y));
            albedo*=1.+edge*.36;
            bumpH=mix(bumpH-.45,bumpH,seam);
            bumpStrength=.012;
          }
        }else if(kind==12.){
          float cracks=grain(p*vec2(52.,5.)+mottle*2.8);
          rough=.88;
          albedo*=.57+.76*cracks+.44*mottle;
          bumpH=cracks*.75+grit*.25;
          bumpStrength=.006;
        }else if(kind==2.||kind==8.){
          rough=kind==2.?.59:.34;
          float fiber=fleck.r;
          albedo*=kind==2.?1.85*(.69+.58*fiber):.79;
          bumpH=kind==2.?fiber*.72+grit*.28:grit;
          bumpStrength=kind==2.?.018:.004;
        }else if(kind==3.){
          rough=.24+.15*fleck.r;
          albedo*=1.64*(.87+.26*fleck.r);
          bumpH=fleck.r;
          bumpStrength=.004;
        #ifdef PARAMETRIC
        }else if(plantUV.z>.5){
          // Let the painted veins and florets carry the detail instead of repeating world noise.
          albedo*=kind==4.?vec3(.71,.82,.83):vec3(1.03,.97,1.);
          rough=.85;
        #endif
        }else if(kind==4.||kind==5.){
          vec3 weight=n*n;
          float leaf=dot(weight,vec3(grain(world.zy*24.+vGrain*7.),grain(world.xz*20.+vGrain*11.),grain(world.xy*22.+vGrain*13.)));
          float detail=1.-smoothstep(.018,.085,max(length(dFdx(world)),length(dFdy(world))));
          float profile=mix(.52,smoothstep(.18,.74,leaf*.72+.28*mottle),detail);
          float skyInit=clamp(n.y*.5+.5,0.,1.);
          albedo*=mix(.64,.99,skyInit)*mix(.73,1.25,profile);
          if(kind==4.)albedo*=mix(vec3(.72,.93,.93),vec3(1.38,1.,.43),skyInit*profile);
          else albedo=mix(albedo,vec3(.76,.59,.89),.24*profile);
          bumpH=leaf*.68+mottle*.32;
          bumpStrength=.022*detail;
        }else if(kind==6.){
          emitted=vec3(2.4,1.15,.38)*uLamps;
          albedo*=.44;
        }else if(kind==7.){
          // The recessed step markers stay subordinate to the paper lanterns.
          albedo=vec3(.115,.089,.067);
          emitted=vec3(.34,.146,.044)*uLamps;
        }else{
          albedo*=mix(1.63,.68,uDay)*(.86+.20*fleck.g+.08*fleck.b);
          bumpH=fleck.g;
          bumpStrength=.0018;
        }
        float bumpFade=1.-smoothstep(18.,38.,dist);
        // Offset the shadow lookup along the surface, never the fine relief.
        float visibility=sunVisibility(world,n,dot(n,uSun));
        n=bumpNormal(n,world,bumpH,bumpStrength*bumpFade);
        float nl=dot(n,uSun);
        float nv=max(dot(n,v),0.);
        float sky=clamp(n.y*.5+.5,0.,1.);
        vec3 fill=indirectLight(mix(uBounce,uSkyLight,sky),townProbe(world),uDay)*vAo;
        if(kind==1.&&world.x>40.5&&world.x<44.5)
          fill*=mix(.55,1.,smoothstep(0.,.25,min(world.x-40.5,44.5-world.x)));
        vec3 key=uSunColor*broadLight(nl)*visibility;
        fill*=.82+.18*visibility;
        float sheen=pow(1.-nv,4.);
        float shine=specular(n,v,uSun,rough,kind==3.?.20:.04);
        vec3 gloss=uSunColor*(shine/(1.+3.*shine))*visibility;
        float horizon=smoothstep(-.28,.48,reflect(-v,n).y);
        gloss+=mix(uBounce,uSkyLight,horizon)*(.016+.15*sheen)*(1.-rough);
        if(kind==4.||kind==5.){
          float through=max(-nl,0.);
          if(through>0.){
            // Advance along uSun past self-canopy depth so backlit foliage isn't self-occluded
            // while remaining properly shadowed by buildings and walls along the same ray.
            float light=sunVisibility(world+uSun*(kind==4.?1.8:.65),uSun,1.);
            key+=uSunColor*(kind==4.?vec3(.14,.21,.082):vec3(.29,.19,.25))*light*through;
          }
        }
        if(kind==3.)gloss+=mix(uBounce,uSkyLight,horizon)*(.039+.14*sheen);
        if(kind==1.){
          gloss+=wet*vec3(.034,.091,.20)*(edge*.48+sheen)*(.54+grit);
          albedo*=1.-.22*wet;
        }
        gloss*=.45+.55*vAo;
        vec3 localLight=vec3(0.);
        #ifdef LANTERNS
        if(abs(world.x-42.5)<8.&&world.z> -29.&&world.z< -3.){
          for(int i=0;i<4;i++){
            vec3 l=lanterns[i]-world;
            float d2=dot(l,l);
            float fade=1.-smoothstep(4.,28.,d2);
            l*=inversesqrt(max(d2,.001));
            vec3 lamp=vec3(2.6,1.15,.44)*uLamps*fade/(.5+d2);
            localLight+=lamp*(max(dot(n,l),0.)+.042);
            gloss+=lamp*min(.26,specular(n,v,l,rough,.04))*(.6+wet)*(.45+.55*vAo);
          }
        }
        #endif
        #ifdef CANAL_WALL
          float distanceX=(fract(world.x*.25)-.5)*4.;
          vec2 strip=vec2(max(abs(distanceX)-.74,0.),world.y+3.05);
          localLight+=vec3(2.,.84,.26)*uLamps*exp(-3.7*length(strip));
          fill*=mix(.56,1.,smoothstep(-3.42,-2.97,world.y));
        #endif
        localLight*=.35+.65*vAo;
        vec3 color=albedo*(fill+key+localLight)+gloss+emitted;
        #ifdef CORNER
          // Retain the convenience store's private interior shading. Outside,
          // blend two independently lit results rather than relighting baked RGB.
          color=mix(original.rgb,color,original.a*mix(.25,.94,uDay));
        #endif
        gl_FragColor=vec4(color,1.);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`
  })
  // Expose the shared texture to the normal scene cleanup.
  if(wallMap)material.map=wallMap
  material.uniforms.aggregate={value:surfaceTile(material)}
  return material
}
