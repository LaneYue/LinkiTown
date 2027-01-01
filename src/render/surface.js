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
    #ifdef KEYAKI
      bool tree=true;
    #elif defined(GARDEN)
      bool tree=false;
    #else
      bool tree=plantUV.z>3.5&&plantUV.z<5.5;
    #endif
    vec4 texel=texture2D(foliage,plantUV.xy,tree?-.18:-.25);
    float threshold=tree?mix(.37,.15,smoothstep(20.,56.,1./max(.0001,gl_FragCoord.w))):.40;
    if(texel.a<threshold)discard;
    return mix(vec3(tree?.36:.21),min(texel.rgb/max(tree?.61:.70,texel.a),vec3(1.)),.94);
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
          #ifdef PARAMETRIC
            float a=world.x*.57+world.z*.23+uTime*1.75;
            float gust=.75*sin(a)+.38*sin(a*.73+world.y*.54);
            float flutter=smoothstep(.22,.82,swayWeight)*sin(4.55*uTime+vGrain*18.+world.y*5.);
            world.xz+=sway*(vec2(.091,.033)*gust+vec2(.018,-.013)*flutter);
            world.y+=sway*(.029*flutter-.01*abs(gust));
          #else
            float phase=uTime*(1.7+fract(vGrain*13.7)*.9)+world.x*.45+world.z*.38;
            world.x+=sin(phase)*.055*sway+cos(phase*2.13)*.018*sway;
            world.z+=cos(phase*.87+1.1)*.042*sway;
            world.y-=abs(sin(phase))*.014*sway;
          #endif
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
      #ifdef GARDEN
        uniform vec3 edgeLights[5];
      #endif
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
            // The joints already have geometry. Only perturb the mineral grain.
            bumpH=mottle*.38+grit*.31;
            bumpStrength=.0024;
          #endif
          // Desaturate the original night stone pigments before relighting.
          float l=dot(albedo,vec3(.2126,.7152,.0722));
          albedo=mix(albedo,l*vec3(1.17,1.04,1.),.68)*2.55;
          albedo*=.66+.36*mottle+.16*grit+.16*fleck.g;
          #ifdef STONE_WALL
            albedo=mix(albedo,vec3(1.10,1.025,.945)*l*1.84,.76);
            albedo*=.91+.14*mottle+.08*grit;
            #ifdef CANAL_WALL
              albedo*=mix(vec3(.53,.69,.67),vec3(1.),smoothstep(-3.34,-2.35,world.y));
            #endif
          #endif
          rough=mix(.81,.29+.15*grit,wet);
          #ifndef STONE_WALL
            bumpH=mottle*.55+grit*.25;
            bumpStrength=.005;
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
          #ifdef PARAMETRIC
            vec2 trunk=plantUV.xy;
            vec2 ring=vec2(cos(trunk.x*6.283185),sin(trunk.x*6.283185));
            float cloud=grain(ring*1.97+trunk.y*6.+vGrain);
            float bark=grain(ring*5.7+vec2(cloud*.5,trunk.y*17.));
            float flake=smoothstep(.58,.68,.43*cloud+.57*bark);
            float pores=grain(ring*20.+vec2(trunk.y*8.,cloud*.65));
            albedo*=mix(vec3(.77,.81,.84),vec3(1.19,1.16,1.12),cloud)*(.82+pores*.33);
            albedo=mix(albedo,vec3(.154,.149,.131),.48*flake);
            rough=.94;
            bumpH=.31*pores+.34*bark;
            bumpStrength=.0018;
          #else
            float cracks=grain(p*vec2(52.,5.)+mottle*2.8);
            rough=.88;
            albedo*=.57+.76*cracks+.44*mottle;
            bumpH=cracks*.75+grit*.25;
            bumpStrength=.0021;
          #endif
        }else if(kind==2.||kind==8.){
          rough=kind==2.?.74:.4;
          float fiber=fleck.r;
          albedo*=kind==2.?1.85*(.69+.58*fiber):.79;
          bumpH=kind==2.?fiber*.72+grit*.28:grit;
          bumpStrength=kind==2.?.0034:.002;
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
          albedo*=mix(.64,.99,skyInit)*mix(.83,1.15,profile);
          if(kind==4.)albedo*=mix(vec3(.72,.93,.93),vec3(1.15,1.,.64),skyInit*profile);
          else albedo=mix(albedo,vec3(.76,.59,.89),.24*profile);
          bumpH=leaf*.68+mottle*.32;
          bumpStrength=.008*detail;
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
        float bumpFade=1.-smoothstep(3.,17.,dist);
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
        #if defined(PARAMETRIC) && !defined(GARDEN)
          if(kind==4.&&plantUV.z>3.5&&plantUV.z<5.5){
            float lit=smoothstep(-.25,.67,nl);
            float open=smoothstep(.025,.80,visibility);
            float lightBand=.63*smoothstep(.08,.51,nl)+.37*lit;
            float thin=pow(max(dot(-v,uSun),0.),3.);
            float cutout=step(.5,plantUV.z);
            vec3 ink=mix(albedo,pigment,1.-cutout);
            float h=clamp(.66*vAo+.34*sky,0.,1.);
            vec3 indirect=mix(vec3(.46,.75,.95),vec3(.94,1.13,.93),h);
            vec3 environment=indirectLight(mix(uBounce,uSkyLight,.64),townProbe(world),uDay);
            vec3 lamps=localLight*.43;
            vec3 wash=ink*(environment*indirect*(.48+.88*vAo)+uSunColor*open*(.07+.91*lightBand)*(.45+.55*vAo)+lamps);
            wash+=ink*uSunColor*open*cutout*(vec3(.49,.46,.11)*thin+vec3(.16,.22,.053)*max(-nl,0.));
            wash+=uDay*vec3(.006,.017,.024)*(1.-lightBand*open);
            color=wash+.015*gloss;
          }
          if(kind==4.||kind==12.)color=mix(color,vec3(.48,.66,.81),uDay*.27*smoothstep(10.,33.,dist));
        #endif
        float sunlit=uDay*smoothstep(.13,.84,visibility)*smoothstep(-.32,.72,nl);
        color*=mix(vec3(1.),mix(vec3(.955,1.073,1.162),vec3(1.11,1.065,.915),sunlit),uDay);
        color+=vec3(.008,.015,.030)*(1.-sunlit)*uDay;
        if(kind==4.){
          vec3 tint=mix(vec3(.004,.018,.022),vec3(.09,.068,.00),sunlit);
          color+=tint*uDay*vAo*(.21+.79*sky);
        }
        if(kind==3.||kind==2.)color+=vec3(.02,.026,.034)*uDay*sky;
        color=mix(color,vec3(.51,.68,.8),uDay*.38*smoothstep(8.,32.,dist));
        #ifdef CORNER
          // Retain the convenience store's private interior shading. Outside,
          // blend two independently lit results rather than relighting baked RGB.
          color=mix(original.rgb,color,original.a*mix(.25,.94,uDay));
        #endif
        #if defined(PARAMETRIC) && !defined(KEYAKI)
          #ifdef GARDEN
          if(kind==4.||kind==5.){
          #else
          if(plantUV.z>.5&&(plantUV.z<3.5||plantUV.z>5.5)){
          #endif
            float isFlower=step(4.5,kind);
            float localSky=clamp(dot(n,vec3(0.,1.,0.))*.5+.5,0.,1.);
            float sun=.10+.90*smoothstep(.06,.90,visibility);
            float facing=mix(smoothstep(-.32,.74,nl),.54+.32*nl,isFlower*.6);
            vec3 paint=(plantUV.z<.5?pigment*.87:albedo)*mix(vec3(1.17,1.09,1.04),vec3(.93,.99,1.01),isFlower);
            float ao=clamp(vAo,.22,1.);
            vec3 blue=mix(vec3(.62,.89,.95),vec3(1.10,1.12,.88),ao);
            vec3 ambient=indirectLight(mix(uBounce,uSkyLight,.49+.33*localSky),townProbe(world),uDay);
            vec3 scatter=mix(vec3(.96,1.,.75),vec3(.83,.80,1.),isFlower);
            vec3 direct=uSunColor*(.13+.64*facing)*sun*scatter;
            vec3 reflected=vec3(.18,.28,.075)*sun*max(-nl,0.)*uDay;
            color=paint*(ambient*blue+direct+reflected+localLight*.41)*(.23+.84*ao);
            #ifdef GARDEN
            if(abs(plantUV.z-1.)<.5){
              vec2 st=fract(plantUV.xy*4.);
            #else
            if(abs(plantUV.z-3.)<.5){
              vec2 st=fract(plantUV.xy*vec2(8.,4.));
            #endif
              float d=abs(st.x-.5);
              float lightVein=(1.-smoothstep(.003,.014+fwidth(st.x),d))*(1.-smoothstep(.24,.9,st.y));
              float sheen=pow(max(0.,dot(n,normalize(v+uSun))),10.)*.09;
              color+=uDay*vec3(.082,.091,.027)*lightVein*ao;
              color+=uDay*vec3(.46,.60,.43)*sheen*sun*ao;
              color*=mix(vec3(.78,.89,1.05),vec3(1.11,1.02,.94),smoothstep(.05,.84,st.y));
            }
            #ifdef GARDEN
            if(uLamps>.1){
              vec3 lampTint=vec3(0.);
              for(int i=0;i<5;i++){
                vec3 dp=edgeLights[i]-world;
                float d=dot(dp,dp);
                if(d>1.47)continue;
                float strength=(.28+.72*max(dot(n,normalize(dp)),0.))*exp(-d*3.1);
                lampTint+=vec3(1.,.58,.24)*strength/(.22+d);
              }
              color+=uLamps*lampTint*ao*(.11*paint+vec3(.012));
            }
            #endif
            color+=uDay*vec3(.006,.015,.019)*(.6+.46*ao);
            color=mix(color,vec3(.47,.62,.77),uDay*.3*smoothstep(11.,30.,dist));
          }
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
