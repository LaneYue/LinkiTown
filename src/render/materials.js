import * as T from 'three'
import {sunShadow} from './sun.js'
import {paneGLSL} from './glazing.js'
import {surfaceTile} from './surface-detail.js'
import {finishes,townLightingEvalGLSL} from './surface.js'
import {createReadOnlyHostUniforms,applyShadowFlags} from './shop-lighting.js'

// Eight canonical public building material categories (P1-3) + matte architectural paint.
export const MATERIAL_CATEGORIES=Object.freeze([
  'stone','wood','lacquer','metal','glass','fabric','foliage','emissive'
])

const PRESET_DEFS={
  stone:{
    label:'石材',finishId:finishes.stone,
    roughness:.82,metalness:0,emissiveIntensity:0,opacity:1,transparent:false,depthWrite:true,
    wetResponse:.72,translucency:0,grain:1,
    nprSpecular:false,nprThreshold:.22,nprSoftness:.12,
    castShadow:true,receiveShadow:true
  },
  wood:{
    label:'木材',finishId:finishes.wood,
    roughness:.58,metalness:0,emissiveIntensity:0,opacity:1,transparent:false,depthWrite:true,
    wetResponse:.28,translucency:0,grain:2,
    nprSpecular:false,nprThreshold:.20,nprSoftness:.12,
    castShadow:true,receiveShadow:true
  },
  lacquer:{
    label:'漆面 / 釉面',finishId:finishes.lacquer,
    roughness:.22,metalness:0,emissiveIntensity:0,opacity:1,transparent:false,depthWrite:true,
    wetResponse:.18,translucency:0,grain:0,
    nprSpecular:true,nprThreshold:.17,nprSoftness:.09,
    castShadow:true,receiveShadow:true
  },
  metal:{
    label:'金属',finishId:finishes.iron,
    roughness:.25,metalness:.88,emissiveIntensity:0,opacity:1,transparent:false,depthWrite:true,
    wetResponse:.22,translucency:0,grain:3,
    nprSpecular:true,nprThreshold:.20,nprSoftness:.11,
    castShadow:true,receiveShadow:true
  },
  glass:{
    label:'玻璃',finishId:finishes.glass,
    roughness:.08,metalness:0,emissiveIntensity:0,opacity:.32,transparent:true,depthWrite:false,
    wetResponse:.48,translucency:0,grain:0,
    nprSpecular:false,nprThreshold:.22,nprSoftness:.10,
    castShadow:false,receiveShadow:false
  },
  fabric:{
    label:'布料',finishId:finishes.fabric,
    roughness:.88,metalness:0,emissiveIntensity:0,opacity:1,transparent:false,depthWrite:true,
    wetResponse:.12,translucency:.06,grain:4,
    nprSpecular:false,nprThreshold:.24,nprSoftness:.14,
    castShadow:true,receiveShadow:true
  },
  foliage:{
    label:'植被',finishId:finishes.leaf,
    roughness:.68,metalness:0,emissiveIntensity:0,opacity:1,transparent:false,depthWrite:true,
    wetResponse:.35,translucency:.24,grain:5,
    nprSpecular:false,nprThreshold:.22,nprSoftness:.12,
    castShadow:true,receiveShadow:true
  },
  emissive:{
    label:'发光面',finishId:finishes.bulb,
    roughness:.45,metalness:0,emissiveIntensity:1,opacity:1,transparent:false,depthWrite:true,
    wetResponse:0,translucency:0,grain:0,
    nprSpecular:false,nprThreshold:.22,nprSoftness:.12,
    castShadow:false,receiveShadow:false
  },
  paint:{
    label:'粉墙 / 涂装',finishId:finishes.paint,
    roughness:.66,metalness:0,emissiveIntensity:0,opacity:1,transparent:false,depthWrite:true,
    wetResponse:.24,translucency:0,grain:1,
    nprSpecular:false,nprThreshold:.22,nprSoftness:.12,
    castShadow:true,receiveShadow:true
  }
}

export const MATERIAL_PRESETS=Object.freeze(
  Object.fromEntries(Object.entries(PRESET_DEFS).map(([k,v])=>[k,Object.freeze({...v})]))
)

const ALIASES={
  stone:'stone',step:'stone',concrete:'stone',
  wood:'wood',timber:'wood',oak:'wood',
  lacquer:'lacquer',glaze:'lacquer',ceramic:'lacquer',
  metal:'metal',iron:'metal',steel:'metal',brass:'metal',chrome:'metal',
  glass:'glass',pane:'glass',
  fabric:'fabric',cloth:'fabric',canvas:'fabric',
  foliage:'foliage',leaf:'foliage',flower:'foliage',plant:'foliage',
  emissive:'emissive',bulb:'emissive',strip:'emissive',sign:'emissive',lightbox:'emissive',
  paint:'paint',plaster:'paint'
}

const FINISH_ID_TO_PRESET=Object.freeze({
  [finishes.stone]:'stone',
  [finishes.step]:'stone',
  [finishes.wood]:'wood',
  [finishes.iron]:'metal',
  [finishes.leaf]:'foliage',
  [finishes.flower]:'foliage',
  [finishes.bulb]:'emissive',
  [finishes.strip]:'emissive',
  [finishes.lacquer]:'lacquer',
  [finishes.paint]:'paint',
  [finishes.glass]:'glass',
  [finishes.fabric]:'fabric'
})

const clamp01=v=>Math.max(0,Math.min(1,v))

export function normalizeSurfaceName(surface='paint'){
  if(typeof surface==='number'&&Object.hasOwn(FINISH_ID_TO_PRESET,surface))return FINISH_ID_TO_PRESET[surface]
  if(typeof surface==='string'){
    const key=surface.trim().toLowerCase()
    if(Object.hasOwn(ALIASES,key))return ALIASES[key]
  }
  throw Error('不支持的材质类型: '+String(surface))
}

export function resolveFinishId(surface='paint'){
  if(typeof surface==='number'&&Object.hasOwn(FINISH_ID_TO_PRESET,surface))return surface
  return MATERIAL_PRESETS[normalizeSurfaceName(surface)].finishId
}

export function applyTextureColorSpace(texture,colorSpace='srgb'){
  if(!texture?.isTexture)return texture
  const target=colorSpace==='linear'?T.NoColorSpace:T.SRGBColorSpace
  if(texture.colorSpace!==target){
    texture.colorSpace=target
    texture.needsUpdate=true
  }
  return texture
}

export function resolveMaterialOptions(options={}){
  if(!options||typeof options!=='object')throw Error('材质选项必须是对象')
  const surface=normalizeSurfaceName(options.surface??'paint')
  const preset=MATERIAL_PRESETS[surface]
  const colorSpace=options.colorSpace??'srgb'
  if(colorSpace!=='srgb'&&colorSpace!=='linear')throw Error('colorSpace 仅支持 srgb 或 linear')
  const opacity=options.opacity??preset.opacity
  if(!Number.isFinite(opacity)||opacity<0||opacity>1)throw Error('opacity 须在 0 至 1 之间')
  const alphaTest=options.alphaTest??0
  if(!Number.isFinite(alphaTest)||alphaTest<0||alphaTest>1)throw Error('alphaTest 须在 0 至 1 之间')
  const roughness=options.roughness??preset.roughness
  if(!Number.isFinite(roughness)||roughness<0||roughness>1)throw Error('roughness 须在 0 至 1 之间')
  const metalness=options.metalness??preset.metalness
  if(!Number.isFinite(metalness)||metalness<0||metalness>1)throw Error('metalness 须在 0 至 1 之间')
  const emissiveIntensity=options.emissiveIntensity??preset.emissiveIntensity
  if(!Number.isFinite(emissiveIntensity)||emissiveIntensity<0)throw Error('emissiveIntensity 须为非负数')
  const wetResponse=options.wetResponse??preset.wetResponse
  if(!Number.isFinite(wetResponse)||wetResponse<0||wetResponse>1)throw Error('wetResponse 须在 0 至 1 之间')
  const translucency=options.translucency??preset.translucency
  if(!Number.isFinite(translucency)||translucency<0||translucency>1)throw Error('translucency 须在 0 至 1 之间')

  const nprOption=options.nprSpecular
  let nprEnabled=preset.nprSpecular
  let nprThreshold=preset.nprThreshold
  let nprSoftness=preset.nprSoftness
  if(typeof nprOption==='boolean'){
    nprEnabled=nprOption
  }else if(nprOption&&typeof nprOption==='object'){
    if(typeof nprOption.enabled==='boolean')nprEnabled=nprOption.enabled
    else nprEnabled=true
    if(Number.isFinite(nprOption.threshold))nprThreshold=clamp01(nprOption.threshold)
    if(Number.isFinite(nprOption.softness))nprSoftness=Math.max(.02,Math.min(.4,nprOption.softness))
  }

  const transparent=options.transparent??(preset.transparent||opacity<1)
  const depthWrite=options.depthWrite??(transparent?false:preset.depthWrite)
  const side=options.side??(options.doubleSided||surface==='glass'||surface==='foliage'?T.DoubleSide:T.FrontSide)
  const dynamic=Boolean(options.dynamic)
  const castShadow=options.castShadow??(transparent||dynamic?false:preset.castShadow)
  const receiveShadow=options.receiveShadow??preset.receiveShadow
  const color=new T.Color(options.color??0xffffff)
  const hasExplicitEmissive=options.emissive!==undefined
  const emissive=new T.Color(hasExplicitEmissive?options.emissive:(surface==='emissive'?color:0x000000))
  const map=options.map??null
  const emissiveMap=options.emissiveMap??null
  if(map)applyTextureColorSpace(map,colorSpace)
  if(emissiveMap)applyTextureColorSpace(emissiveMap,colorSpace)

  return {
    surface,preset,color,colorSpace,map,emissive,emissiveIntensity,emissiveMap,
    roughness:Math.max(.04,roughness),metalness,opacity,transparent,alphaTest,depthWrite,side,
    vertexColors:Boolean(options.vertexColors),
    wetResponse,translucency,grain:options.grain===false?0:(options.grain??preset.grain),
    nprEnabled,nprMix:nprEnabled?1:0,nprThreshold,nprSoftness,
    castShadow:Boolean(castShadow)&&!transparent&&!dynamic,
    receiveShadow:Boolean(receiveShadow),
    dynamic,
    fog:options.fog??true,
    clipping:options.clipping??true
  }
}

const GRAIN_GLSL=`
  uniform sampler2D aggregate;
  vec3 applySurfaceGrain(vec3 albedo,vec2 p,float grainMode,vec4 grain){
    vec4 g=grain-.5;
    if(grainMode>.5&&grainMode<1.5){
      return albedo*(1.+.35*g.g+.12*g.a+.12*g.b);
    }
    if(grainMode>1.5&&grainMode<2.5){
      return albedo*(.99+.58*g.r+.11*g.a);
    }
    if(grainMode>2.5&&grainMode<3.5){
      return albedo*(1.+.23*g.r+.065*g.b);
    }
    if(grainMode>3.5&&grainMode<4.5){
      vec2 weave=sin(p*560.)*exp(-fwidth(p)*165.);
      return albedo*(1.+.14*weave.x*weave.y+.28*g.b+.16*g.g);
    }
    if(grainMode>4.5)return albedo*(.82+.34*smoothstep(.18,.78,grain.g*.7+.3*grain.a));
    return albedo;
  }
`

export function createBuildingMaterial(environment,options={}){
  const spec=resolveMaterialOptions(options)

  // Classic / legacy host fallback: no experimental environment active.
  if(!environment?.uniforms){
    const fallback=new T.MeshBasicMaterial({
      color:spec.color,
      map:spec.map,
      opacity:spec.opacity,
      transparent:spec.transparent,
      alphaTest:spec.alphaTest,
      depthWrite:spec.depthWrite,
      side:spec.side,
      vertexColors:spec.vertexColors,
      fog:spec.fog
    })
    fallback.userData.townMaterial=Object.freeze({
      surface:spec.surface,lit:false,
      castShadow:spec.castShadow,receiveShadow:spec.receiveShadow,dynamic:spec.dynamic,
      roughness:spec.roughness,metalness:spec.metalness,nprSpecular:spec.nprEnabled
    })
    return fallback
  }

  const {uniforms:hostUniforms,shadowActive}=createReadOnlyHostUniforms(environment,{receiveShadow:spec.receiveShadow})
  const defines={TOWN_LIGHTING:1}
  if(shadowActive)defines.TOWN_SHADOWS=1
  if(spec.map)defines.USE_ALBEDO_MAP=1
  if(spec.emissiveMap)defines.USE_EMISSIVE_MAP=1
  if(spec.vertexColors)defines.USE_ALBEDO_VCOLOR=1
  if(spec.alphaTest>0)defines.USE_ALPHA_TEST=1
  if(spec.surface==='glass')defines.TOWN_GLASS=1
  if(spec.surface==='emissive')defines.TOWN_EMISSIVE=1

  const material=new T.ShaderMaterial({
    fog:spec.fog,
    clipping:spec.clipping,
    transparent:spec.transparent,
    depthWrite:spec.depthWrite,
    side:spec.side,
    defines,
    uniforms:{
      ...(spec.fog?T.UniformsUtils.clone(T.UniformsLib.fog):{}),
      ...hostUniforms,
      uBaseColor:{value:spec.color},
      uMap:{value:spec.map},
      uEmissive:{value:spec.emissive},
      uEmissiveMap:{value:spec.emissiveMap},
      uEmissiveIntensity:{value:spec.emissiveIntensity},
      uRoughness:{value:spec.roughness},
      uMetalness:{value:spec.metalness},
      uOpacity:{value:spec.opacity},
      uAlphaTest:{value:spec.alphaTest},
      uWetResponse:{value:spec.wetResponse},
      uTranslucency:{value:spec.translucency},
      uGrainMode:{value:spec.grain},
      uReceiveShadow:{value:spec.receiveShadow?1:0},
      uNprParams:{value:new T.Vector3(spec.nprMix,spec.nprThreshold,spec.nprSoftness)}
    },
    vertexShader:`
      #include <common>
      #include <fog_pars_vertex>
      #include <clipping_planes_pars_vertex>
      #ifdef USE_ALBEDO_VCOLOR
        attribute vec3 color;
        varying vec3 vColor;
      #endif
      varying vec3 vWorldPos,vNormalWS;
      varying vec2 vUv;
      #ifdef TOWN_GLASS
        varying vec2 pane;
      #endif
      void main(){
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        vNormalWS=normalize(inverseTransformDirection(transformedNormal,viewMatrix));
        vec4 point=vec4(position,1.);
        #ifdef USE_INSTANCING
          point=instanceMatrix*point;
        #endif
        vWorldPos=(modelMatrix*point).xyz;
        vUv=uv;
        #ifdef TOWN_GLASS
          pane=vec2(position.x+position.z,position.y);
        #endif
        #ifdef USE_ALBEDO_VCOLOR
          vColor=color;
        #endif
        vec4 mvPosition=viewMatrix*vec4(vWorldPos,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        #include <clipping_planes_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      #include <clipping_planes_pars_fragment>
      uniform vec3 uSun,uSunColor,uSkyLight,uBounce;
      uniform float uDay,uLamps,uWet,uPrecipitation,uTownLighting,uNprSpecular;
      uniform vec3 uBaseColor,uEmissive,uNprParams;
      uniform float uEmissiveIntensity,uRoughness,uMetalness,uOpacity,uAlphaTest;
      uniform float uWetResponse,uTranslucency,uGrainMode,uReceiveShadow;
      #ifdef USE_ALBEDO_MAP
        uniform sampler2D uMap;
      #endif
      #ifdef USE_EMISSIVE_MAP
        uniform sampler2D uEmissiveMap;
      #endif
      #ifdef USE_ALBEDO_VCOLOR
        varying vec3 vColor;
      #endif
      varying vec3 vWorldPos,vNormalWS;
      varying vec2 vUv;
      #ifdef TOWN_GLASS
        varying vec2 pane;
        ${paneGLSL}
      #endif
      ${sunShadow}
      ${townLightingEvalGLSL}
      ${GRAIN_GLSL}
      void main(){
        #include <clipping_planes_fragment>
        vec3 n=normalize(vNormalWS)*(gl_FrontFacing?1.:-1.);
        vec3 v=normalize(cameraPosition-vWorldPos);
        vec3 albedo=uBaseColor;
        float alpha=uOpacity;
        #ifdef USE_ALBEDO_MAP
          vec4 texel=texture2D(uMap,vUv);
          albedo*=texel.rgb;
          alpha*=texel.a;
        #endif
        #ifdef USE_ALBEDO_VCOLOR
          albedo*=vColor;
        #endif
        #ifdef USE_ALPHA_TEST
          if(alpha<uAlphaTest)discard;
        #endif
        vec2 gp=abs(n.y)>.64?vWorldPos.xz:vec2(abs(n.x)>.65?vWorldPos.z:vWorldPos.x,vWorldPos.y);
        vec4 grain=texture2D(aggregate,gp*.79);
        float wet=uWet*uWetResponse*smoothstep(-.1,.85,n.y);
        float rough=clamp(mix(uRoughness,min(uRoughness,.24+.12*grain.g),wet),.04,1.);
        #ifndef USE_ALBEDO_MAP
          albedo=applySurfaceGrain(albedo,gp,uGrainMode,grain);
        #endif
        #ifdef TOWN_GLASS
          float nv=max(dot(n,v),0.);
          float fres=pow(1.-nv,3.5);
          float horizon=smoothstep(-.22,.44,reflect(-v,n).y);
          vec3 envRefl=mix(uBounce,uSkyLight,horizon);
          float shine=specular(n,v,uSun,rough,.06);
          vec3 specCol=uSunColor*(shine/(1.+2.5*shine))*max(dot(n,uSun),0.);
          vec3 color=albedo*(envRefl*.45)+envRefl*(.22+.65*fres)+specCol;
          alpha=clamp(alpha+fres*.52+uWet*uWetResponse*.10,0.,1.);
          vec4 layer=windowLayer(pane,n,v,uDay,uWet,uPrecipitation);
          color=mix(color,layer.rgb,.53);
          alpha=min(1.,alpha+layer.a*uOpacity);
        #elif defined(TOWN_EMISSIVE)
          // Keep lightbox & sign graphics crisp and legible across day and rain presets.
          vec3 litBase=townEvaluateLighting(albedo,vWorldPos,n,v,rough,uMetalness,0.,0.,uNprParams.y,uNprParams.z,0.);
          vec3 emit=uEmissive*uEmissiveIntensity;
          #ifdef USE_ALBEDO_MAP
            emit=albedo*uEmissiveIntensity;
          #endif
          #ifdef USE_EMISSIVE_MAP
            emit=texture2D(uEmissiveMap,vUv).rgb*uEmissive*uEmissiveIntensity;
          #endif
          vec3 color=litBase*.16+emit;
        #else
          vec3 color=townEvaluateLighting(
            albedo*(1.-.18*wet),vWorldPos,n,v,rough,uMetalness,
            uReceiveShadow,uNprParams.x,uNprParams.y,uNprParams.z,uTranslucency
          );
          if(uEmissiveIntensity>.0001){
            vec3 emit=uEmissive*uEmissiveIntensity;
            #ifdef USE_EMISSIVE_MAP
              emit*=texture2D(uEmissiveMap,vUv).rgb;
            #endif
            color+=emit;
          }
        #endif
        gl_FragColor=vec4(color,alpha);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`
  })

  // Expose shop-owned textures on material properties for standard disposeTree cleanup.
  // Never expose host shadow depth texture here.
  material.uniforms.aggregate={value:surfaceTile(material)}
  if(spec.map)material.map=spec.map
  if(spec.emissiveMap)material.emissiveMap=spec.emissiveMap
  material.userData.townMaterial=Object.freeze({
    surface:spec.surface,lit:true,
    castShadow:spec.castShadow,receiveShadow:spec.receiveShadow,dynamic:spec.dynamic,
    roughness:spec.roughness,metalness:spec.metalness,nprSpecular:spec.nprEnabled
  })
  return material
}

// Instanced multi-material building shader sharing one draw call across all opaque
// categories (stone, wood, lacquer, metal, fabric, foliage, emissive, paint) with
// true linear instanceColor and zero legacy terrain pigment distortion.
export function createBuildingBatchedMaterial(environment,{receiveShadow=true,transparent=false,opacity=1,side=T.FrontSide}={}){
  if(!environment?.uniforms){
    return new T.MeshBasicMaterial({vertexColors:true,transparent,opacity,depthWrite:!transparent,side})
  }
  const {uniforms:hostUniforms,shadowActive}=createReadOnlyHostUniforms(environment,{receiveShadow})
  const defines={TOWN_LIGHTING:1}
  if(shadowActive)defines.TOWN_SHADOWS=1
  const material=new T.ShaderMaterial({
    fog:true,
    clipping:true,
    transparent,
    depthWrite:!transparent,
    side,
    defines,
    uniforms:{
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      ...hostUniforms,
      uReceiveShadow:{value:receiveShadow?1:0},
      uOpacity:{value:opacity}
    },
    vertexShader:`
      #include <common>
      #include <fog_pars_vertex>
      #include <clipping_planes_pars_vertex>
      #ifdef USE_INSTANCING
        attribute float surface;
      #endif
      flat varying float vKind;
      varying vec3 vPigment,vWorldPos,vNormalWS;
      varying vec2 pane;
      void main(){
        #include <beginnormal_vertex>
        vec4 point=vec4(position,1.);
        #ifdef USE_INSTANCING
          vKind=surface;
          vPigment=instanceColor;
          if(vKind==4.||vKind==5.)objectNormal=mix(objectNormal,normalize(position),.65);
          point=instanceMatrix*point;
        #else
          vKind=9.;
          vPigment=vec3(1.);
        #endif
        #include <defaultnormal_vertex>
        vNormalWS=normalize(inverseTransformDirection(transformedNormal,viewMatrix));
        vWorldPos=(modelMatrix*point).xyz;
        pane=vec2(point.x+point.z,point.y);
        vec4 mvPosition=viewMatrix*vec4(vWorldPos,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        #include <clipping_planes_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      #include <clipping_planes_pars_fragment>
      uniform vec3 uSun,uSunColor,uSkyLight,uBounce;
      uniform float uDay,uLamps,uWet,uPrecipitation,uTownLighting,uNprSpecular;
      uniform float uReceiveShadow,uOpacity;
      flat varying float vKind;
      varying vec3 vPigment,vWorldPos,vNormalWS;
      varying vec2 pane;
      ${paneGLSL}
      ${sunShadow}
      ${townLightingEvalGLSL}
      ${GRAIN_GLSL}
      void main(){
        #include <clipping_planes_fragment>
        vec3 n=normalize(vNormalWS)*(gl_FrontFacing?1.:-1.);
        vec3 v=normalize(cameraPosition-vWorldPos);
        vec3 albedo=vPigment;
        float alpha=uOpacity;
        float rough=.66,metal=0.,wetResp=.24,trans=0.,grainMode=1.;
        float nprMix=0.,nprThresh=.20,nprSoft=.11;
        bool isGlass=false,isEmissive=false;
        if(vKind<=1.){rough=.82;wetResp=.72;grainMode=1.;}
        else if(vKind==2.){rough=.58;wetResp=.28;grainMode=2.;}
        else if(vKind==3.){rough=.25;metal=.88;wetResp=.22;grainMode=3.;nprMix=1.;nprThresh=.20;nprSoft=.11;}
        else if(vKind==4.||vKind==5.){rough=.68;wetResp=.35;trans=.24;grainMode=5.;}
        else if(vKind==6.||vKind==7.){rough=.45;wetResp=0.;grainMode=0.;isEmissive=true;}
        else if(vKind==8.){rough=.22;wetResp=.18;grainMode=0.;nprMix=1.;nprThresh=.17;nprSoft=.09;}
        else if(vKind==10.){rough=.08;wetResp=.48;grainMode=0.;isGlass=true;}
        else if(vKind==11.){rough=.88;wetResp=.12;trans=.06;grainMode=4.;}
        vec2 gp=abs(n.y)>.64?vWorldPos.xz:vec2(abs(n.x)>.65?vWorldPos.z:vWorldPos.x,vWorldPos.y);
        vec4 grain=texture2D(aggregate,gp*.79);
        float wet=uWet*wetResp*smoothstep(-.1,.85,n.y);
        rough=clamp(mix(rough,min(rough,.24+.12*grain.g),wet),.04,1.);
        albedo=applySurfaceGrain(albedo,gp,grainMode,grain);
        vec3 color;
        if(isGlass){
          float nv=max(dot(n,v),0.);
          float fres=pow(1.-nv,3.5);
          float horizon=smoothstep(-.22,.44,reflect(-v,n).y);
          vec3 envRefl=mix(uBounce,uSkyLight,horizon);
          float shine=specular(n,v,uSun,rough,.06);
          color=albedo*(envRefl*.45)+envRefl*(.22+.65*fres)+uSunColor*(shine/(1.+2.5*shine))*max(dot(n,uSun),0.);
          alpha=clamp(min(alpha,.32)+fres*.52+uWet*wetResp*.10,0.,1.);
          vec4 layer=windowLayer(pane,n,v,uDay,uWet,uPrecipitation);
          color=mix(color,layer.rgb,.53);
          alpha=min(1.,alpha+layer.a*uOpacity);
        }else if(isEmissive){
          color=townEvaluateLighting(albedo,vWorldPos,n,v,rough,0.,0.,0.,nprThresh,nprSoft,0.)*.16+albedo;
        }else{
          color=townEvaluateLighting(albedo*(1.-.18*wet),vWorldPos,n,v,rough,metal,uReceiveShadow,nprMix,nprThresh,nprSoft,trans);
        }
        gl_FragColor=vec4(color,alpha);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`
  })
  material.uniforms.aggregate={value:surfaceTile(material)}
  return material
}

export {applyShadowFlags}
