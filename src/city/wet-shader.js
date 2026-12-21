import * as T from 'three'
import {sunShadow} from '../render/sun.js'
import {probeGLSL} from '../render/probes.js'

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
    uniform sampler2D paint, mirror;
    uniform float t, walk, mirrorY;
    uniform float sloped;
    #include <fog_pars_fragment>
    #ifdef TOWN_LIGHTING
      uniform vec3 uSkyLight, uSunColor, uSun;
      uniform float uDay, uWet, uPrecipitation;
      ${sunShadow}
      ${probeGLSL}
    #endif
    float hash(vec2 p){return fract(52.982 * fract(dot(p, vec2(.06711056, .00583715))));}
    float noise(vec2 p){
      vec2 f = fract(p), i = floor(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
    }
    void main(){
      vec2 p = vWorldPos.xz;
      vec4 texel = texture2D(paint, v);
      vec3 base = texel.rgb;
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
        dry+=vec3(.044,.046,.054)*uDay;
        rgb=dry;
        if(uWet>0.){
      #endif
      float macro = noise(p * .22) * .56 + noise(p * .62) * .28 + noise(p * 1.75) * .16;
      float pool = mix(smoothstep(.38, .62, macro), .14, sloped);
      float grain = hash(floor(p * 153.));
      float wav = noise(p * vec2(10., 65.) + t * .35) - .5;
      vec2 uv = clip.xy / clip.w * .5 + .5;
      uv.y = 1. - uv.y;
      vec2 ripple = vec2(wav * .010, (noise(p * vec2(5., 47.) - t * .18) - .5) * .062 + wav * .042);
      #ifdef TOWN_LIGHTING
        // Residual puddles mirror the scene but settle once rain stops.
        vec2 settled=vec2(noise(p*vec2(11.,42.)),noise(p*vec2(8.,36.)))-.5;
        ripple=mix(settled*.006,ripple,uPrecipitation);
      #endif
      uv += ripple * (1.05 - .78 * pool);
      vec3 lamp = vec3(0.);
      for(int i = -3; i < 4; i++) lamp += texture2D(mirror, uv + vec2(0., float(i) * (.010 - .0065 * pool))).rgb / 7.;
      float tierFade = (1. - smoothstep(.35, .95, abs(vWorldPos.y - mirrorY))) * (1. - sloped);
      vec3 fallbackGloss = base * .16 + vec3(.024, .042, .078) * (.45 + .55 * pool);
      vec3 refl = mix(fallbackGloss, lamp, tierFade);
      float gloss = mix(.22, .88, pool) * mix(1., .52, walk);
      #ifdef TOWN_LIGHTING
        vec3 damp=dry*(.78+.085*grain-.19*pool);
        float sheen=.30+.70*pool;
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
  const {sloped = false, ...matOptions} = options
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
      sloped: {value: sloped ? 1 : 0}
    },
    ...matOptions
  })
  if (map) material.addEventListener('dispose', () => map.dispose())
  return material
}
