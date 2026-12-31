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
    #include <fog_pars_vertex>
    void main(){
      v = uv;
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
    uniform float t, walk, mirrorY;
    uniform float sloped, crowned;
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
      vec4 texel = texture2D(paint, v);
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
        // Existing pavement is painted for a dark street. Keep the markings
        // readable while lifting the stone pigment in daylight.
        float luma=dot(base,vec3(.2126,.7152,.0722));
        vec3 stone=mix(base,vec3(luma)*vec3(1.13,1.01,.96),uDay*.87);
        float sun=sunVisibility(vWorldPos,vec3(0.,1.,0.),uSun.y);
        vec2 probe=townProbe(vWorldPos);
        vec3 sky=indirectLight(uSkyLight,probe,uDay);
        vec3 light=(sky*(.83+.17*sun)+uSunColor*.65*sun)*mix(1.52,1.94,walk);
        vec3 dry=stone*mix(light,vec3(1.),smoothstep(.12,.77,luma));
        dry+=vec3(.034,.036,.041)*uDay;
        dry*=pigment*(1.-.51*chip);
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
      float pool=mix(smoothstep(.39,.59,macro),.11,sloped);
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
      float tierFade = (1. - smoothstep(.35, .95, abs(vWorldPos.y - mirrorY))) * (1. - sloped);
      vec3 fallbackGloss = base * .16 + vec3(.024, .042, .078) * (.45 + .55 * pool);
      vec3 refl = mix(fallbackGloss, lamp, tierFade);
      float gloss = mix(.21,.82,pool)*mix(1.,.58,walk)*(.71+.75*grazing)*(1.-.36*wear);
      #ifdef TOWN_LIGHTING
        vec3 damp=dry*(.81+.16*grain-.29*pool);
        float sheen=.52+.48*pool;
        refl=mix(indirectLight(fallbackGloss,probe,uDay),lamp,tierFade);
        rgb=mix(dry,damp+gloss*refl*sheen+vec3(.004,.013,.043)*pool,uWet);
        }
      #else
        rgb = base * (.86 + .065 * grain - .36 * pool) + gloss * refl + vec3(.006, .016, .032) * pool;
      #endif
      gl_FragColor = vec4(rgb, texel.a);
      #include <fog_fragment>
      #include <colorspace_fragment>
    }`
}

export function createWetMaterial(home, map, isWalk, options = {}) {
  const {sloped = false, crowned = false, ...matOptions} = options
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
  material.uniforms.aggregate={value:surfaceTile(material)}
  if (map) material.addEventListener('dispose', () => map.dispose())
  return material
}
