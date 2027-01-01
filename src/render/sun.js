import * as T from 'three'

// Only opt-in static world meshes. Train, avatars and shop doors are not baked.
export const sunLayer=1

const shadowVersions=new WeakMap()

// Bump the static shadow cache version whenever shadow casters mount, unmount
// or toggle sunLayer membership, without adding non-uniform keys to uniforms.
export function invalidateSunMap(target){
  const uniforms=target?.uniforms??target
  if(!uniforms||typeof uniforms!=='object')return 0
  const next=(shadowVersions.get(uniforms)??0)+1
  shadowVersions.set(uniforms,next)
  return next
}

export function createSunMap(renderer,scene,uniforms){
  const size=2048
  const camera=new T.OrthographicCamera(-53,53,53,-53,.1,164)
  camera.layers.set(sunLayer)
  const center=new T.Vector3(22,2,1),extent=new T.Vector3()
  const region=new T.Box3(),part=new T.Box3()
  const depth=new T.DepthTexture(size,size,T.UnsignedIntType)
  depth.compareFunction=T.LessEqualCompare
  depth.minFilter=depth.magFilter=T.LinearFilter
  const map=new T.WebGLRenderTarget(size,size,{depthTexture:depth})
  // Offset caster depth with its slope to avoid self-shadow bands on long stone walls.
  const material=new T.MeshDepthMaterial({
    side:T.DoubleSide,colorWrite:false,polygonOffset:true,polygonOffsetFactor:.95,polygonOffsetUnits:1
  })
  const last=new T.Vector3()
  let lastVersion=-1
  function invalidate(){lastVersion=-1}
  function bake(){
    const direction=uniforms.uSun.value
    const version=shadowVersions.get(uniforms)??0
    if(!uniforms.uCast.value||(direction.equals(last)&&version===lastVersion))return
    camera.position.copy(center).addScaledVector(direction,82)
    camera.lookAt(center)
    camera.updateMatrixWorld()
    // Fit the walkable district and its extensions, not the distant track
    // running out to ±130 m. Only inspect the scene on a cache miss.
    // Freeze THREE.LOD at near level 0 so the distant orthographic sun camera
    // never swaps architectural interior/exterior batches out of the shadow map.
    const previous=renderer.getRenderTarget(),override=scene.overrideMaterial
    const lods=[]
    try{
      scene.traverse(node=>{
        if(!node.isLOD)return
        lods.push({lod:node,autoUpdate:node.autoUpdate,vis:node.levels.map(l=>l.object.visible)})
        node.autoUpdate=false
        for(let i=0;i<node.levels.length;i++)node.levels[i].object.visible=i===0
      })
      scene.updateMatrixWorld()
      region.min.set(-24,-5,-56)
      region.max.set(56,17,56)
      scene.traverseVisible(node=>{
        if(!node.isMesh||!node.castShadow||!node.layers.test(camera.layers))return
        const shape=node.isInstancedMesh?node:node.geometry
        if(!shape.boundingBox)shape.computeBoundingBox()
        region.union(part.copy(shape.boundingBox).applyMatrix4(node.matrixWorld))
      })
      region.applyMatrix4(camera.matrixWorldInverse)
      region.getSize(extent).multiplyScalar(.05)
      region.expandByVector(extent)
      camera.left=region.min.x
      camera.right=region.max.x
      camera.bottom=region.min.y
      camera.top=region.max.y
      const back=Math.max(0,region.max.z+1)
      camera.position.addScaledVector(direction,back)
      camera.updateMatrixWorld()
      camera.far=back-region.min.z
      camera.updateProjectionMatrix()
      scene.overrideMaterial=material
      renderer.setRenderTarget(map)
      renderer.render(scene,camera)
      uniforms.uSunMatrix.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      uniforms.uSunDepth.value=depth
      uniforms.uShadowTexel.value=1/size
      last.copy(direction)
      lastVersion=version
    }finally{
      for(const {lod,autoUpdate,vis} of lods){
        lod.autoUpdate=autoUpdate
        for(let i=0;i<lod.levels.length;i++)lod.levels[i].object.visible=vis[i]
      }
      scene.overrideMaterial=override
      renderer.setRenderTarget(previous)
    }
  }
  function dispose(){
    uniforms.uSunDepth.value=null
    uniforms.uShadowTexel.value=0
    map.dispose()
    material.dispose()
  }
  return {bake,invalidate,dispose}
}

// Fixed light-space projection prevents camera-dependent swimming on the steps.
// Four hardware-filtered comparisons soften the boundary without blurring albedo.
export const sunShadow=`
  #ifdef TOWN_SHADOWS
  uniform highp sampler2DShadow uSunDepth;
  uniform mat4 uSunMatrix;
  uniform float uShadowTexel,uCast;
  float sunVisibility(vec3 positionWS,vec3 n,float nl){
    if(uShadowTexel==0.||uCast==0.||nl<=0.)return 1.;
    vec3 coord=(uSunMatrix*vec4(positionWS+n*.028,1.)).xyz*.5+.5;
    float bound=max(abs(coord.x-.5),abs(coord.y-.5));
    if(bound>.499||coord.z<=0.||coord.z>=1.)return 1.;
    coord.z-=.00010+.0005*(1.-nl);
    vec2 d=uShadowTexel*vec2(.73,.29);
    float visibility=texture(uSunDepth,coord+vec3(d,0.))
      +texture(uSunDepth,coord-vec3(d,0.))
      +texture(uSunDepth,coord+vec3(d.y,-d.x,0.))
      +texture(uSunDepth,coord-vec3(d.y,-d.x,0.));
    return mix(visibility*.25,1.,smoothstep(.46,.499,bound));
  }
  #else
  float sunVisibility(vec3 positionWS,vec3 n,float nl){return 1.;}
  #endif
`
