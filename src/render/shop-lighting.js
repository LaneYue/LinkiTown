import * as T from 'three'
import {sunLayer,sunShadow,invalidateSunMap} from './sun.js'
import {finishes,townLightingEvalGLSL} from './surface.js'
import {finishBaked} from './baked-surface.js'
import {floorShadow} from './floor-shadow.js'

const nprByEnvironment=new WeakMap()
const fallbackSun=new T.Vector3(-.62,.86,.35).normalize()
const fallbackSunColor=new T.Vector3(.11,.20,.41)
const fallbackSky=new T.Vector3(.16,.28,.53)
const fallbackBounce=new T.Vector3(.071,.099,.178)
const fallbackMatrix=new T.Matrix4()

export const HOST_UNIFORM_KEYS=Object.freeze([
  'uSun','uSunColor','uSkyLight','uBounce',
  'uDay','uLamps','uWet','uPrecipitation',
  'uTownLighting','uNprSpecular',
  'uSunDepth','uSunMatrix','uShadowTexel','uCast'
])

export function getNprSpecularUniform(environment){
  if(!environment||typeof environment!=='object')return {value:1}
  let entry=nprByEnvironment.get(environment)
  if(!entry){
    entry={value:1}
    nprByEnvironment.set(environment,entry)
  }
  return entry
}

export function setNprSpecularEnabled(environment,enabled){
  if(!environment||typeof environment!=='object')return
  getNprSpecularUniform(environment).value=enabled?1:0
}

function readOnlyUniform(getter){
  return Object.freeze(Object.defineProperty({},'value',{enumerable:true,get:getter}))
}

// Wrap shared host uniforms behind copy-on-read proxies so shops never hold
// mutable references to host Vector3/Matrix4 instances or shadow textures.
export function createReadOnlyHostUniforms(environment,{receiveShadow=true}={}){
  const active=Boolean(environment?.uniforms)
  const u=environment?.uniforms
  const npr=getNprSpecularUniform(environment)
  const sun=new T.Vector3(),sunColor=new T.Vector3(),skyLight=new T.Vector3(),bounce=new T.Vector3()
  const sunMatrix=new T.Matrix4()
  const shadowActive=Boolean(active&&environment.shadows&&receiveShadow!==false)
  const uniforms={
    uSun:readOnlyUniform(()=>sun.copy(active?u.uSun.value:fallbackSun)),
    uSunColor:readOnlyUniform(()=>sunColor.copy(active?u.uSunColor.value:fallbackSunColor)),
    uSkyLight:readOnlyUniform(()=>skyLight.copy(active?u.uSkyLight.value:fallbackSky)),
    uBounce:readOnlyUniform(()=>bounce.copy(active?u.uBounce.value:fallbackBounce)),
    uDay:readOnlyUniform(()=>active?u.uDay.value:0),
    uLamps:readOnlyUniform(()=>active?u.uLamps.value:1),
    uWet:readOnlyUniform(()=>active?u.uWet.value:1),
    uPrecipitation:readOnlyUniform(()=>active?u.uPrecipitation.value:.64),
    uTownLighting:readOnlyUniform(()=>active?1:0),
    uNprSpecular:readOnlyUniform(()=>npr.value)
  }
  if(shadowActive){
    uniforms.uSunDepth=readOnlyUniform(()=>u.uSunDepth.value)
    uniforms.uSunMatrix=readOnlyUniform(()=>sunMatrix.copy(u.uSunMatrix.value??fallbackMatrix))
    uniforms.uShadowTexel=readOnlyUniform(()=>u.uShadowTexel.value)
    uniforms.uCast=readOnlyUniform(()=>u.uCast.value)
  }
  return {uniforms,shadowActive,active}
}

export function applyShadowFlags(object,{cast=true,receive=true,dynamic=false}={},environment){
  if(!object?.isObject3D)return object
  const canCast=Boolean(cast)&&!dynamic
  const canReceive=Boolean(receive)
  const record=Object.freeze({cast:canCast,receive:canReceive,dynamic:Boolean(dynamic)})
  let changed=false
  const apply=node=>{
    if(!node.isMesh&&!node.isInstancedMesh)return
    const transparent=Boolean(node.material?.transparent)
    const meshCast=canCast&&!transparent
    node.castShadow=meshCast
    node.receiveShadow=canReceive
    node.userData.townShadow=meshCast===canCast?record:Object.freeze({cast:false,receive:canReceive,dynamic:Boolean(dynamic)})
    const wantLayer=Boolean(environment?.shadows&&meshCast)
    const hadLayer=node.layers.isEnabled(sunLayer)
    if(wantLayer)node.layers.enable(sunLayer)
    else node.layers.disable(sunLayer)
    if(wantLayer!==hadLayer)changed=true
  }
  if(object.isMesh||object.isInstancedMesh)apply(object)
  else object.traverse(apply)
  if(changed)invalidateSunMap(environment)
  return object
}

export const SHOP_LIGHTING_CHUNKS=Object.freeze({
  vertexPars:`
    #include <common>
    #include <fog_pars_vertex>
    #include <clipping_planes_pars_vertex>
    varying vec3 vTownWorldPos;
    varying vec3 vTownWorldNormal;
  `,
  vertexWorld:`
    #include <beginnormal_vertex>
    #include <defaultnormal_vertex>
    vTownWorldNormal=normalize(inverseTransformDirection(transformedNormal,viewMatrix));
    vec4 townLocalPoint=vec4(position,1.);
    #ifdef USE_INSTANCING
      townLocalPoint=instanceMatrix*townLocalPoint;
    #endif
    vTownWorldPos=(modelMatrix*townLocalPoint).xyz;
  `,
  vertexTail:`
    vec4 mvPosition=viewMatrix*vec4(vTownWorldPos,1.);
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    #include <clipping_planes_vertex>
  `,
  fragmentPars:`
    #include <fog_pars_fragment>
    #include <clipping_planes_pars_fragment>
    uniform vec3 uSun,uSunColor,uSkyLight,uBounce;
    uniform float uDay,uLamps,uWet,uPrecipitation,uTownLighting,uNprSpecular;
    varying vec3 vTownWorldPos;
    varying vec3 vTownWorldNormal;
    ${sunShadow}
    ${townLightingEvalGLSL}
    float townShadowVisibility(vec3 positionWS,vec3 normalWS,float nl){
      return sunVisibility(positionWS,normalWS,nl);
    }
    vec3 townAmbientFill(vec3 normalWS,float visibility){
      float sky=clamp(normalWS.y*.5+.5,0.,1.);
      return mix(uBounce,uSkyLight,sky)*(.82+.18*visibility);
    }
    vec3 townDirectSun(vec3 normalWS,float visibility){
      return uSunColor*broadLight(dot(normalWS,uSun))*visibility;
    }
    vec3 townEvaluateSurface(vec3 albedo,vec3 positionWS,vec3 normalWS,vec3 viewWS,float rough,float metal,float receiveShadow,float nprMix){
      return townEvaluateLighting(albedo,positionWS,normalWS,viewWS,rough,metal,receiveShadow,nprMix,.18,.10,0.);
    }
  `,
  fragmentTail:`
    #include <fog_fragment>
    #include <colorspace_fragment>
  `
})

export function createShopLighting(environment,root=new T.Group()){
  const active=Boolean(environment?.uniforms)
  const u=environment?.uniforms
  const npr=getNprSpecularUniform(environment)
  const tuple=vec=>Object.freeze([vec.x,vec.y,vec.z])

  function createShaderMaterial(options={}){
    if(!options||typeof options!=='object')throw Error('createShaderMaterial 需要传入着色器配置对象')
    const {
      uniforms:shopUniforms={},
      defines:shopDefines={},
      receiveShadow=true,
      fog=true,
      clipping=true,
      vertexShader,
      fragmentShader,
      ...rest
    }=options
    if(typeof vertexShader!=='string'||typeof fragmentShader!=='string'){
      throw Error('createShaderMaterial 必须提供 vertexShader 与 fragmentShader')
    }
    const {uniforms:hostUniforms,shadowActive}=createReadOnlyHostUniforms(environment,{receiveShadow})
    const mergedUniforms={
      ...(fog?T.UniformsUtils.clone(T.UniformsLib.fog):{}),
      ...shopUniforms,
      ...hostUniforms
    }
    const mergedDefines={...shopDefines}
    if(shadowActive)mergedDefines.TOWN_SHADOWS=1
    else delete mergedDefines.TOWN_SHADOWS
    if(active)mergedDefines.TOWN_LIGHTING=1
    else delete mergedDefines.TOWN_LIGHTING
    return new T.ShaderMaterial({
      ...rest,
      fog,
      clipping,
      defines:mergedDefines,
      uniforms:mergedUniforms,
      vertexShader,
      fragmentShader
    })
  }

  function markShadow(object,options={}){
    const {cast=true,receive=true,dynamic=false}=options
    return applyShadowFlags(object,{cast,receive,dynamic},environment)
  }

  return Object.freeze({
    get active(){return active},
    get shadows(){return Boolean(active&&environment.shadows)},
    get preset(){return active?environment.id:'classic'},
    get daylight(){return active?u.uDay.value:0},
    get rain(){return active?u.uPrecipitation.value:.64},
    get wetness(){return active?u.uWet.value:1},
    get lamps(){return active?u.uLamps.value:1},
    get shadowEnabled(){return Boolean(active&&environment.shadows&&u.uCast.value>0)},
    get nprSpecular(){return npr.value>0},
    get sunDirection(){return tuple(active?u.uSun.value:fallbackSun)},
    get sunColor(){return tuple(active?u.uSunColor.value:fallbackSunColor)},
    get skyLight(){return tuple(active?u.uSkyLight.value:fallbackSky)},
    get groundBounce(){return tuple(active?u.uBounce.value:fallbackBounce)},
    finishes,
    floorShadow(y,bounds){return floorShadow(root,y,bounds)},
    finish(material,kind,lights=[],crossGrain=false){
      return finishBaked(material,kind,lights,root,createReadOnlyHostUniforms(environment),crossGrain)
    },
    chunks:SHOP_LIGHTING_CHUNKS,
    createShaderMaterial,
    markShadow
  })
}
