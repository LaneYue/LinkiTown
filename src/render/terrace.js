import * as T from 'three'
import {sunShadow} from './sun.js'

// Surface tags are per instance, not extra draw calls. Base color is the
// instance pigment, never the legacy vertex brightness multiplied into it.
export const finishes=Object.freeze({
  stone:0,step:1,wood:2,iron:3,leaf:4,flower:5,bulb:6,strip:7,lacquer:8
})

export function terraceMaterial(environment,lanterns,wallMap){
  const material=new T.ShaderMaterial({
    fog:true,clipping:true,
    defines:wallMap?{STONE_WALL:1}:{},
    uniforms:{
      ...T.UniformsUtils.clone(T.UniformsLib.fog),...environment.uniforms,
      lanterns:{value:lanterns},wallMap:{value:wallMap??null}
    },
    vertexShader:`
      #include <common>
      #include <fog_pars_vertex>
      #include <clipping_planes_pars_vertex>
      #ifdef USE_INSTANCING
        attribute float surface;
      #endif
      flat varying float kind;
      varying vec3 pigment,world,norm,localMetres;
      varying vec2 wallUV;
      void main(){
        vec4 point=vec4(position,1.);
        #include <beginnormal_vertex>
        #ifdef USE_INSTANCING
          kind=surface;
          pigment=instanceColor;
          if(kind==4.||kind==5.)objectNormal=mix(objectNormal,normalize(position),.7);
          point=instanceMatrix*point;
          vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
          localMetres=(.5-position)*size;
        #else
          kind=0.;
          pigment=vec3(1.);
          localMetres=vec3(0.);
        #endif
        #include <defaultnormal_vertex>
        norm=inverseTransformDirection(transformedNormal,viewMatrix);
        wallUV=uv;
        world=(modelMatrix*point).xyz;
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
      uniform sampler2D wallMap;
      ${sunShadow}
      flat varying float kind;
      varying vec3 pigment,world,norm,localMetres;
      varying vec2 wallUV;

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
      float broadLight(float nl){
        return .68*max(nl,0.)+.32*smoothstep(-.08,.54,nl);
      }
      void main(){
        #include <clipping_planes_fragment>
        vec3 n=normalize(norm);
        vec3 v=normalize(cameraPosition-world);
        vec3 albedo=pigment;
        #ifdef STONE_WALL
          albedo=texture2D(wallMap,wallUV).rgb;
        #endif
        vec2 p=abs(n.y)>.64?world.xz:vec2(abs(n.x)>.65?world.z:world.x,world.y);
        float grit=grain(p*61.);
        float mottle=grain(p*4.2)*.75+grain(p*19.)*.25;
        float nl=dot(n,uSun);
        float nv=max(dot(n,v),0.);
        float sky=clamp(n.y*.5+.5,0.,1.);
        float wet=uWet*smoothstep(-.1,.85,n.y);
        float rough=.76,edge=0.;
        vec3 emitted=vec3(0.);
        if(kind<=1.){
          // Desaturate the original night stone pigments before relighting.
          float l=dot(albedo,vec3(.2126,.7152,.0722));
          albedo=mix(albedo,l*vec3(1.17,1.04,1.),.68)*2.55;
          albedo*=.74+.37*mottle+.15*grit;
          rough=mix(.81,.29+.15*grit,wet);
          if(kind==1.){
            // Keep slab joints continuous from the tread over the front bevel.
            float tile=world.x*1.24+floor((world.y+localMetres.y)*5.238+.5)*.42;
            float width=clamp(fwidth(tile)*.55,.001,.08);
            float joint=abs(fract(tile+.5)-.5);
            albedo*=.49+.51*smoothstep(.005,.011+width,joint);
            albedo*=.90+.18*hash(vec2(floor(tile+.5),floor((world.y+localMetres.y)*5.24+.5)));
            float lip=n.y>.6?localMetres.z:localMetres.y;
            edge=1.-smoothstep(.002,.019+width,lip);
            if(n.y>.6)albedo*=1.-.27*smoothstep(.54,.733,localMetres.z);
            else albedo*=mix(.48,1.,smoothstep(.01,.18,localMetres.y));
            albedo*=1.+edge*.36;
          }
        }else if(kind==2.||kind==8.){
          rough=kind==2.?.59:.34;
          albedo*=kind==2.?1.85*(.84+.28*grain(p*vec2(4.,68.))):.79;
        }else if(kind==3.){
          rough=.32;
          albedo*=1.64;
        }else if(kind==4.||kind==5.){
          albedo*=mix(.69,1.35,sky)*(.84+.34*mottle);
        }else if(kind==6.){
          emitted=vec3(2.4,1.15,.38)*uLamps;
          albedo*=.44;
        }else if(kind==7.){
          // The recessed step markers stay subordinate to the paper lanterns.
          albedo=vec3(.115,.089,.067);
          emitted=vec3(.34,.146,.044)*uLamps;
        }
        vec3 fill=mix(uBounce,uSkyLight,sky);
        if(kind==1.&&world.x>40.5&&world.x<44.5)
          fill*=mix(.55,1.,smoothstep(0.,.25,min(world.x-40.5,44.5-world.x)));
        float visibility=sunVisibility(world,n,nl);
        vec3 key=uSunColor*broadLight(nl)*visibility;
        fill*=.82+.18*visibility;
        float nh=max(0.,dot(n,normalize(v+uSun)));
        float sheen=pow(1.-nv,4.);
        float shine=pow(nh,mix(128.,6.,rough*rough));
        vec3 gloss=uSunColor*shine*(1.-rough)*.22*max(nl,0.)*visibility;
        gloss+=uSkyLight*(.016+.15*sheen)*(1.-rough);
        if(kind==4.||kind==5.)key+=uSunColor*.18*max(-nl,0.);
        if(kind==3.)gloss+=uSkyLight*(.043+.21*sheen);
        if(kind==1.){
          gloss+=wet*vec3(.034,.091,.20)*(edge*.48+sheen)*(.54+grit);
          albedo*=1.-.22*wet;
        }
        vec3 localLight=vec3(0.);
        if(abs(world.x-42.5)<8.&&world.z> -29.&&world.z< -3.){
          for(int i=0;i<4;i++){
            vec3 l=lanterns[i]-world;
            float d2=dot(l,l);
            float fade=1.-smoothstep(4.,28.,d2);
            l*=inversesqrt(max(d2,.001));
            vec3 lamp=vec3(2.6,1.15,.44)*uLamps*fade/(.5+d2);
            localLight+=lamp*(max(dot(n,l),0.)+.042);
            gloss+=lamp*pow(max(0.,dot(n,normalize(l+v))),38.)*(.022+.24*wet);
          }
        }
        vec3 color=albedo*(fill+key+localLight)+gloss+emitted;
        gl_FragColor=vec4(color,1.);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`
  })
  // Expose the shared texture to the normal scene cleanup.
  if(wallMap)material.map=wallMap
  return material
}
