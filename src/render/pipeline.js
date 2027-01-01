import * as T from 'three'
import {film} from './film.js'
import {createSunMap} from './sun.js'
import {compactMirror} from './mirror-lod.js'

// A view may need several draws. Simulation and shop updates belong to the
// caller and happen only once, before the first reflection.
export function createPipeline({renderer,scene,home,street,hdr=false,classicContact=false}){
  const {reflection,riverReflection,mirrorY,mirror,city,environment}=home
  const output=film(renderer,{hdr,environment,classicContact})
  const sun=environment?.shadows&&output.hdr?createSunMap(renderer,scene,environment.uniforms):null
  const lowMirror=environment&&!output.hdr?compactMirror(renderer,scene,mirror):null
  const lastView=new T.Matrix4(),look=new T.Vector3()
  const clipPlane=new T.Plane(new T.Vector3(0,1,0),0)
  const clipPlanes=[clipPlane]
  let lastReflection=-Infinity,lastPreset

  function invalidate(){lastReflection=-Infinity}
  function onContextRestored(){
    invalidate()
    sun?.invalidate()
  }
  const dom=renderer.domElement
  dom?.addEventListener?.('webglcontextrestored',onContextRestored)
  function resize(w,h,pixelRatio){
    renderer.setPixelRatio(Math.min(lowMirror?1.4:2,pixelRatio,(lowMirror?1280:2070)/Math.max(w,h)))
    renderer.setSize(w,h)
    const s=lowMirror?Math.min(1,576/w,384/h):Math.min(1,960/w,720/h)
    reflection.setSize(Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s)))
    riverReflection.setSize(Math.max(1,Math.round(w*s*.6)),Math.max(1,Math.round(h*s*.6)))
    invalidate()
  }
  function renderMirror(view,target,planeY){
    mirror.copy(view)
    mirror.userData.isMirror=true
    mirror.userData.lowQuality=Boolean(lowMirror)
    mirror.position.y=2*planeY-view.position.y
    view.getWorldDirection(look).add(view.position)
    look.y=2*planeY-look.y
    mirror.lookAt(look)
    clipPlane.constant=-planeY+.02
    renderer.setRenderTarget(target)
    if(lowMirror)lowMirror(target.height)
    else renderer.render(scene,mirror)
  }
  function reflections(view,ms,dt,walking,groundY){
    if(ms-lastReflection<=84&&lastView.equals(view.matrixWorld))return
    const previous=renderer.getRenderTarget()
    const planes=renderer.clippingPlanes
    const dry=environment?.uniforms.uWet.value===0
    street.mirrorPass(true)
    try{
      renderer.clippingPlanes=clipPlanes
      if(walking){
        let y=T.MathUtils.clamp(groundY,-3.4,4.2)
        // One walking mirror. Near the banks and on the bridges slide it
        // down to the actual water level, letting pavement fade to sky gloss.
        if(environment){
          const bank=1-T.MathUtils.smoothstep(Math.abs(view.position.z-29.1),4.5,8)
          const low=T.MathUtils.smoothstep(-y,1.25,2.35)
          y=T.MathUtils.lerp(y,-3.4,Math.max(bank,low))
        }
        mirrorY.value=lastReflection<0?y:mirrorY.value+(y-mirrorY.value)*Math.min(1,dt*10)
        // In dry weather the only remaining consumer is the canal. Its
        // material already fades out the walking mirror above the waterfront.
        if(!dry||mirrorY.value< -1)renderMirror(view,reflection,dry?-3.4:mirrorY.value)
      }else{
        mirrorY.value=0
        if(!dry)renderMirror(view,reflection,0)
        renderMirror(view,riverReflection,-3.4)
      }
      street.setReflectionMode({walking,mirrorY:mirrorY.value})
      lastView.copy(view.matrixWorld)
      lastReflection=ms
    }finally{
      renderer.clippingPlanes=planes
      street.mirrorPass(false)
      renderer.setRenderTarget(previous)
    }
  }
  function render({view,ms,dt,walking,groundY,inspecting,flash,aim}){
    const {y}=view.position
    if(environment){
      if(lastPreset!==environment.id){
        invalidate()
        lastPreset=environment.id
      }
      const {fog,density}=environment.profile
      scene.fog.color.setHex(fog)
      // The portrait overview is farther from the same streets than the wide view.
      const aerialDensity=.22/Math.max(100,y)
      // Fixed study cameras can be high above the town while using the
      // walking pipeline. Preserve the full weather at eye and terrace level.
      const heightFade=walking?T.MathUtils.smoothstep(y,15,58):T.MathUtils.smoothstep(y,7,58)
      scene.fog.density=T.MathUtils.lerp(density,aerialDensity,heightFade)
    }else{
      scene.fog.density=walking?.0048:T.MathUtils.lerp(.0042,.0017,T.MathUtils.smoothstep(y,8,62))
      city.material.opacity=T.MathUtils.lerp(.95,.38,T.MathUtils.smoothstep(y,6,48))
      city.visible=city.material.opacity>.01
      city.position.set(view.position.x,-T.MathUtils.smoothstep(y,6,60)*14,view.position.z)
    }
    view.userData.lowQuality=Boolean(lowMirror)
    view.updateMatrixWorld()
    sun?.bake()
    // Inspection can reuse a wet reflection, but never one from a previous preset.
    if(!inspecting||(lastReflection===-Infinity&&environment?.uniforms.uWet.value>0)){
      reflections(view,ms,dt,walking,groundY)
    }
    const target=walking?aim():null
    output(scene,view,inspecting,flash,inspecting?null:target?.obj)
  }
  function dispose(){
    dom?.removeEventListener?.('webglcontextrestored',onContextRestored)
    output.dispose()
    sun?.dispose()
    if(environment?.dispose)environment.dispose()
    else environment?.probes?.dispose()
    city.geometry.dispose()
    if(environment)city.material.uniforms.windows.value.dispose()
    else city.material.map?.dispose()
    city.material.dispose()
    reflection.dispose()
    riverReflection.dispose()
  }
  return {invalidate,resize,render,dispose,hdr:output.hdr}
}
