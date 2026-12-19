import * as T from 'three'
import {film} from './film.js'

// A view may need several draws. Simulation and shop updates belong to the
// caller and happen only once, before the first reflection.
export function createPipeline({renderer,scene,home,street,hdr=false}){
  const {reflection,riverReflection,mirrorY,mirror,city}=home
  const output=film(renderer,{hdr})
  const lastView=new T.Matrix4(),look=new T.Vector3()
  const clipPlane=new T.Plane(new T.Vector3(0,1,0),0)
  const clipPlanes=[clipPlane]
  let lastReflection=-Infinity

  function invalidate(){lastReflection=-Infinity}
  function resize(w,h,pixelRatio){
    renderer.setPixelRatio(Math.min(2,pixelRatio,2070/Math.max(w,h)))
    renderer.setSize(w,h)
    const s=Math.min(1,960/w,720/h)
    reflection.setSize(Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s)))
    riverReflection.setSize(Math.max(1,Math.round(w*s*.6)),Math.max(1,Math.round(h*s*.6)))
    invalidate()
  }
  function renderMirror(view,target,planeY){
    mirror.copy(view)
    mirror.position.y=2*planeY-view.position.y
    view.getWorldDirection(look).add(view.position)
    look.y=2*planeY-look.y
    mirror.lookAt(look)
    clipPlane.constant=-planeY+.02
    renderer.setRenderTarget(target)
    renderer.render(scene,mirror)
  }
  function reflections(view,ms,dt,walking,groundY){
    if(ms-lastReflection<=84&&lastView.equals(view.matrixWorld))return
    const previous=renderer.getRenderTarget()
    const planes=renderer.clippingPlanes
    street.mirrorPass(true)
    try{
      renderer.clippingPlanes=clipPlanes
      if(walking){
        const y=T.MathUtils.clamp(groundY,-3.4,4.2)
        mirrorY.value=lastReflection<0?y:mirrorY.value+(y-mirrorY.value)*Math.min(1,dt*10)
        renderMirror(view,reflection,mirrorY.value)
      }else{
        mirrorY.value=0
        renderMirror(view,reflection,0)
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
    scene.fog.density=walking?.0048:T.MathUtils.lerp(.0042,.0017,T.MathUtils.smoothstep(y,8,62))
    city.material.opacity=T.MathUtils.lerp(.95,.38,T.MathUtils.smoothstep(y,6,48))
    city.visible=city.material.opacity>.01
    city.position.set(view.position.x,-T.MathUtils.smoothstep(y,6,60)*14,view.position.z)
    view.updateMatrixWorld()
    if(!inspecting)reflections(view,ms,dt,walking,groundY)
    const target=walking?aim():null
    output(scene,view,inspecting,flash,inspecting?null:target?.obj)
  }
  function dispose(){
    output.dispose()
    reflection.dispose()
    riverReflection.dispose()
  }
  return {invalidate,resize,render,dispose,hdr:output.hdr}
}
