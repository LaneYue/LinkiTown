import * as T from 'three'
import {sunShadow} from '../render/sun.js'
import {probeGLSL} from '../render/probes.js'
import {surfaceTile} from '../render/surface-detail.js'

// World-space wet asphalt & sidewalk shader shared across Lot 0, shop lots,
// vacant strips, and unified street fabric. Puddle noise, asphalt grain, and
// water ripples sample vWorldPos.xz so surfaces stitch seamlessly across all
// 16m lot borders and intersections, and hook cleanly into scene.fog.
export const wetShader = {
  fog: true,
  vertexShader: `
    varying vec2 v;
    varying vec4 clip;
    varying vec3 vWorldPos;
    #ifdef PAVING
      varying vec3 vPavingNormal;
    #endif
    #ifdef STONE_SLABS
      attribute vec4 course;
      varying vec4 vCourse;
      varying vec3 vRock;
    #endif
    #include <fog_pars_vertex>
    void main(){
      v = uv;
      #ifdef PAVING
        vPavingNormal=mat3(modelMatrix)*normal;
      #endif
      #ifdef STONE_SLABS
        vCourse=course;
        vRock=normal;
      #endif
      vec4 worldPos = modelMatrix * vec4(position, 1.);
      vWorldPos = worldPos.xyz;
      vec4 mvPosition = viewMatrix * worldPos;
      clip = projectionMatrix * mvPosition;
      gl_Position = clip;
      #include <fog_vertex>
    }`,
  fragmentShader: `
    varying vec2 v;
    varying vec4 clip;
    varying vec3 vWorldPos;
    uniform sampler2D paint, mirror, aggregate;
    #ifdef PAVING
      varying vec3 vPavingNormal;
    #endif
    uniform float t, walk, mirrorY;
    uniform float sloped, crowned;
    #ifdef STONE_SLABS
      varying vec4 vCourse;
      varying vec3 vRock;
      uniform vec3 edgeLights[5], laneNormal;
      uniform float uLamps;
    #endif
    #include <fog_pars_fragment>
    #ifdef TOWN_LIGHTING
      uniform vec3 uSkyLight, uSunColor, uSun;
      uniform float uDay, uWet, uPrecipitation;
      ${sunShadow}
      ${probeGLSL}
    #endif
    float hash(vec2 p){
      vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p){
      vec2 f = fract(p), i = floor(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
    }
    void main(){
      vec2 p = vWorldPos.xz;
      #ifdef STONE_SLABS
        float nearDetail=1.-smoothstep(4.,17.,distance(cameraPosition,vWorldPos));
        float relief=.23+.77*nearDetail;
        vec3 tint=mix(vec3(.045,.052,.059),vec3(.062,.056,.048),mix(.5,vCourse.b,.5+.5*nearDetail));
        vec4 texel=vec4(tint*mix(1.,vCourse.x,.53+.47*nearDetail),1.);
      #else
        vec4 texel = texture2D(paint, v);
      #endif
      vec3 base = texel.rgb;
      // Shared world-space aggregate keeps worn paint and adjacent road
      // overlays in register. Only dry material is visible through the finish.
      vec3 coarse=texture2D(aggregate,p*.135).gba-.5;
      vec3 grit=texture2D(aggregate,p*.78+coarse.z*.015).gba-.5;
      vec3 chips=texture2D(aggregate,p*.32+vec2(.31,.63)).gba-.5;
      float footprint=max(length(dFdx(p)),length(dFdy(p)));
      float detail=1.-smoothstep(.016,.088,footprint);
      float bitumen=(1.-walk)*(1.-sloped);
      float wear=smoothstep(.18,.53,max(base.r,max(base.g,base.b)));
      float fracture=coarse.z+.08*grit.x+.14*chips.z;
      float hairline=(1.-smoothstep(.003,.009+min(.024,fwidth(fracture)),abs(fracture)))
                    *smoothstep(.035,.24,coarse.x)*detail*bitumen;
      float body=dot(grit,vec3(.64,.53,.19))+dot(chips,vec3(.52,.30,.18))+.37*coarse.x;
      float pigment=clamp(1.+body*mix(.59,1.08,bitumen)-.46*hairline,.32,1.62);
      float chip=smoothstep(.13,.37,-chips.x-.51*grit.y)*wear;
      vec3 eye=normalize(cameraPosition-vWorldPos);
      float grazing=pow(1.-min(1.,abs(eye.y)),3.);
      vec3 rgb;
      #ifdef TOWN_LIGHTING
        #ifdef STONE_SLABS
          vec3 slope=laneNormal;
          vec3 n=normalize(mix(slope,vRock,relief));
          float sun=sunVisibility(vWorldPos,slope,dot(slope,uSun));
          vec2 probe=townProbe(vWorldPos);
          vec3 sky=indirectLight(uSkyLight,probe,uDay);
          vec3 skylight=sky*vec3(.84,.89,.94);
          float light=max(dot(n,uSun),0.);
          vec3 dry=base*(skylight + uSunColor*(.75*light+.13)*sun)*1.62;
          float broken=coarse.z*.51+chips.z*.72+grit.y*.24;
          dry+=vec3(.015,.016,.019)*uDay;
          dry*=clamp(.98+broken*.26+body*.32,.68,1.21);
          float rim=smoothstep(.5,.67,vCourse.w)*(1.-smoothstep(.8,.99,vCourse.w));
          dry+=vec3(.106,.086,.064)*uDay*rim*sun*nearDetail*smoothstep(.30,.97,light);
          float ao=mix(1.,vCourse.y,relief);
          dry=mix(dry,dry*vec3(1.16,1.10,.97)+vec3(.018,.013,.01),sun*uDay);
          dry*=ao;
          dry+=vec3(.007,.012,.020)*uDay*(1.-sun);
          dry=mix(dry,vec3(.48,.62,.78),uDay*.19*smoothstep(8.,23.,distance(cameraPosition,vWorldPos)));
        #else
          // Existing pavement is painted for a dark street. Keep the markings
          // readable while lifting the stone pigment in daylight.
          float luma=dot(base,vec3(.2126,.7152,.0722));
          vec3 up=vec3(0.,1.,0.);
          float sun=sunVisibility(vWorldPos,up,uSun.y);
          vec2 probe=townProbe(vWorldPos);
          vec3 sky=indirectLight(uSkyLight,probe,uDay);
          #ifdef PAVING
          float near=1.-smoothstep(4.,23.,length(cameraPosition-vWorldPos));
          vec3 n=normalize(mix(up,vPavingNormal,.87*near));
          float facing=max(dot(n,uSun),0.);
          vec3 stone=mix(base,vec3(luma)*vec3(1.16,1.06,.96),.72*uDay);
          vec3 illumination=sky*vec3(.87,.92,.98)+uSunColor*sun*(.76*facing+.13);
          vec3 dry=stone*illumination*1.61;
          dry=mix(dry,base,smoothstep(.14,.73,luma));
          dry*=clamp(1.+body*.36+chips.z*.18,.71,1.25);
          dry+=uDay*vec3(.011,.015,.022)*(.6+.4*n.y);
          dry+=sun*uDay*vec3(.13,.104,.075)*max(0.,facing-uSun.y);
          dry=mix(dry,vec3(.46,.62,.77),uDay*.18*smoothstep(11.,32.,length(cameraPosition-vWorldPos)));
          #else
          vec3 stone=mix(base,vec3(luma)*vec3(1.13,1.01,.96),uDay*.87);
          vec3 light=(sky*(.83+.17*sun)+uSunColor*.65*sun)*mix(1.52,1.94,walk);
          vec3 dry=stone*mix(light,vec3(1.),smoothstep(.12,.77,luma));
          dry+=vec3(.034,.036,.041)*uDay;
          // Keep the lane markings bright and the coarse aggregate quiet in the distance.
          dry*=mix(1.,pigment,.52+.48*detail)*(1.-.51*chip);
          dry*=mix(vec3(1.),mix(vec3(.83,.95,1.14),vec3(1.06,1.015,.93),sun),uDay*(1.-wear)*.8);
          dry+=vec3(.011,.017,.025)*uDay*(1.-sun);
          #endif
        #endif
        rgb=dry;
        if(uWet>0.){
        float rain=uPrecipitation;
      #else
        float rain=.8;
        base*=pigment*(1.-.51*chip);
      #endif
      float macro = noise(p*.28)*.51+noise(p*1.28)*.16+.165+.42*coarse.z+.14*chips.z-.14*grit.x;
      // Runoff leaves a broken film on the crown and pools at the kerbs.
      macro+=crowned*(.18*smoothstep(.09,.33,abs(v.y-.5))-.12);
      #ifdef STONE_SLABS
        float pool=clamp(.12+.4*smoothstep(.44,.69,macro)+.25*(1.-vCourse.w),0.,.72);
      #elif defined(PAVING)
        float pool=clamp(.06+.72*smoothstep(.39,.62,macro)+.45*(1.-vPavingNormal.y),0.,1.);
      #else
        float pool=mix(smoothstep(.39,.59,macro),.11,sloped);
      #endif
      float grain=grit.y+.5;
      float wav=noise(p*vec2(13.,47.)+t*.35)-.5;
      vec2 uv = clip.xy / clip.w * .5 + .5;
      uv.y = 1. - uv.y;
      // The thin film follows the stone. Deeper puddles smooth the aggregate
      // but the drop fronts still bend reflected light until the rain stops.
      vec2 ripple=(grit.xy*.77+chips.yx*.39)*vec2(.029,.079)*(1.-pool*.91);
      vec2 cells=p*1.86;
      float id=hash(floor(cells));
      vec2 offset=fract(cells)-.5-.21*(vec2(id,fract(id*71.))-.5);
      float age=fract(t*(1.18+.56*id)+id*8.);
      float d=length(offset)-.36*age;
      float ring=sin(d*102.)*exp(-abs(d)*44.)*(1.-age)*detail;
      ripple+=rain*(vec2(wav*.007,(noise(p*vec2(5.,47.)-t*.18)-.5)*.023+wav*.011)+offset*ring*.12*pool);
      uv+=ripple*(.13+.87*detail);
      vec3 lamp = vec3(0.);
      for(int i=-3;i<4;i++){
        float a=float(i);
        vec2 tap=vec2(sin(2.4*a)*.0036,a*.011)*(1.-.86*pool);
        lamp+=texture2D(mirror,uv+tap).rgb*((4.-abs(a))/16.);
      }
      #ifdef STONE_SLABS
        // The rising path never sees the flat street mirror. Let the compiler skip its taps.
        const float tierFade=0.;
      #else
        float tierFade = (1. - smoothstep(.35, .95, abs(vWorldPos.y - mirrorY))) * (1. - sloped);
      #endif
      vec3 fallbackGloss = base * .16 + vec3(.024, .042, .078) * (.45 + .55 * pool);
      vec3 refl = mix(fallbackGloss, lamp, tierFade);
      float gloss = mix(.21,.82,pool)*mix(1.,.58,walk)*(.71+.75*grazing)*(1.-.36*wear);
      #ifdef TOWN_LIGHTING
        vec3 damp=dry*(.81+.16*grain-.29*pool);
        #ifdef STONE_SLABS
          float sheen=(.46+.54*pool)*ao;
        #else
          float sheen=.52+.48*pool;
        #endif
        refl=mix(indirectLight(fallbackGloss,probe,uDay),lamp,tierFade);
        rgb=mix(dry,damp+gloss*refl*sheen+vec3(.004,.013,.043)*pool,uWet);
        }
      #else
        rgb = base * (.86 + .065 * grain - .36 * pool) + gloss * refl + vec3(.006, .016, .032) * pool;
      #endif
      #if defined(STONE_SLABS) && defined(TOWN_LIGHTING)
        if(uLamps>.12){
          vec3 rimN=normalize(n+uWet*(.055*vec3(grit.x,0.,grit.y)+.028*vec3(chips.y,0.,chips.x)));
          float glow=0.;
          for(int lampId=0;lampId<5;lampId++){
            vec3 lampDelta=edgeLights[lampId]-vWorldPos;
            float r2=dot(lampDelta,lampDelta);
            if(r2>14.)continue;
            vec3 l=normalize(lampDelta);
            float ndl=max(dot(l,rimN),0.);
            float shine=pow(max(dot(normalize(l+eye),rimN),0.),52.);
            float spec=shine*(.09+.34*uWet)*smoothstep(.03,.18,ndl);
            glow+=(.092*ndl+.17*spec)/(r2+.33);
          }
          rgb+=vec3(1.,.51,.20)*glow*uLamps*ao;
        }
      #endif
      gl_FragColor = vec4(rgb, texel.a);
      #include <fog_fragment>
      #include <colorspace_fragment>
    }`
}

export function createWetMaterial(home, map, isWalk, options = {}) {
  const {sloped = false, crowned = false, slabs, apron, ...matOptions} = options
  const base = home?.wetShader ?? wetShader
  const fogUniforms = base.fog ? T.UniformsUtils.clone(T.UniformsLib.fog) : {}
  const material = new T.ShaderMaterial({
    ...base,
    defines:home.environment?{TOWN_LIGHTING:1,TOWN_SHADOWS:home.environment.shadows,TOWN_PROBES:!!home.environment.probes}:{},
    uniforms: {
      ...fogUniforms,
      ...home.environment?.uniforms,
      paint: {value: map},
      mirror: {value: home.reflection.texture},
      t: home.clock,
      walk: {value: isWalk ? 1 : 0},
      mirrorY: home?.mirrorY ?? {value: 0},
      sloped: {value: sloped ? 1 : 0},
      crowned: {value: crowned ? 1 : 0}
    },
    ...matOptions
  })
  if(slabs){
    material.defines.STONE_SLABS=1
    material.uniforms.laneNormal={value:slabs.normal}
    material.uniforms.edgeLights={value:slabs.lights}
  }else if(apron||map?.userData?.masonry)material.defines.PAVING=1
  material.uniforms.aggregate={value:surfaceTile(material)}
  if (map) material.addEventListener('dispose', () => map.dispose())
  return material
}
