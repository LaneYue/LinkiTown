import {Vector3} from 'three'

// A small reflection is sampled through a blur. Omit individual distant props
// below that footprint in the low preset only. Keep the main view, animated
// skinning, grouped instances and the light sprites entirely independent.
export function compactMirror(renderer,scene,camera){
  const hidden=[],lodReduced=[],center=new Vector3()
  const prior=scene.onBeforeRender
  let height
  function prepare(...args){
    prior?.apply(scene,args)
    const scale=camera.projectionMatrix.elements[5]*height
    scene.traverseVisible(node=>{
      if(!node.isMesh||node.isInstancedMesh||node.isSkinnedMesh||node.children.length||!node.frustumCulled)return
      const lod=node.userData?.townLod
      if(lod&&lod.farCount<lod.fullCount){
        const {start,count}=node.geometry.drawRange
        lodReduced.push([node.geometry,start,count])
        node.geometry.setDrawRange(0,lod.farCount)
        return
      }
      const geometry=node.geometry
      if(geometry.isInstancedBufferGeometry)return
      if(!geometry.boundingSphere)geometry.computeBoundingSphere()
      const sphere=geometry.boundingSphere
      center.copy(sphere.center).applyMatrix4(node.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
      const radius=sphere.radius*node.matrixWorld.getMaxScaleOnAxis()
      const distance=-center.z-radius
      if(distance>6&&radius*scale<distance*3){
        node.visible=false
        hidden.push(node)
      }
    })
  }
  return pixels=>{
    height=pixels
    // Three updates world matrices just before invoking this scene hook.
    scene.onBeforeRender=prepare
    try{
      renderer.render(scene,camera)
    }finally{
      scene.onBeforeRender=prior
      for(const mesh of hidden)mesh.visible=true
      hidden.length=0
      for(const [geo,start,count] of lodReduced)geo.setDrawRange(start,count)
      lodReduced.length=0
    }
  }
}
