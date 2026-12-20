import {Vector3} from 'three'
import {invalidateSunMap,sunLayer} from './sun.js'

const size=new Vector3()

// The depth override has no alpha or skinning information from the original
// shader. Never turn a cutout, a light decal or a moving leaf into a solid wall.
function casts(mesh,flags){
  const m=mesh.material
  if(flags?.cast===false||mesh.isSkinnedMesh||mesh.morphTargetInfluences||
    Array.isArray(m)||!m.visible||m.transparent||!m.depthWrite||m.alphaTest>0||
    m.alphaMap||m.emissiveMap||(m.emissive?.getHex()&&m.emissiveIntensity>0))return false
  if(flags?.cast||mesh.castShadow)return true
  // Legacy shops have no declarations. Keep the shell and railings, not menus,
  // textured labels, food or other small props. Evaluate dimensions in metres.
  if(mesh.geometry.type==='PlaneGeometry')return false
  const g=mesh.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  g.boundingBox.getSize(size).multiply(mesh.scale)
  // A textured wall (including a custom shader's fibre map) is still solid.
  if(m.map&&Math.min(Math.abs(size.x),Math.abs(size.y),Math.abs(size.z))<.001)return false
  return Math.max(Math.abs(size.x),Math.abs(size.y),Math.abs(size.z))>=.75
}

// A building's owner refreshes after rebuilding geometry or moving the plot.
// No per-frame traversal, material replacement or ownership of shop resources.
export function registerBuilding(root,environment){
  if(!environment?.shadows)return
  const managed=new Map()
  function release(mesh){
    const previous=managed.get(mesh)
    if(!previous)return
    mesh.castShadow=previous.cast
    mesh.receiveShadow=previous.receive
    if(previous.layer)mesh.layers.enable(sunLayer)
    else mesh.layers.disable(sunLayer)
    managed.delete(mesh)
  }
  function visit(node,moving=false){
    const flags=node.userData.townShadow
    moving||=!!(node.userData.moving||flags?.dynamic)
    if(node.isMesh){
      const mat=node.material.userData?.townMaterial
      const cast=!moving&&!mat?.dynamic&&casts(node,flags??(mat&&{cast:mat.castShadow}))
      managed.set(node,{cast:node.castShadow,receive:node.receiveShadow,layer:node.layers.isEnabled(sunLayer)})
      node.castShadow=cast
      node.receiveShadow=flags?.receive??mat?.receiveShadow??node.receiveShadow
      if(cast)node.layers.enable(sunLayer)
      else node.layers.disable(sunLayer)
    }
    for(const child of node.children)visit(child,moving)
  }
  function added({child}){
    visit(child)
    invalidateSunMap(environment)
  }
  function removed({child}){
    child.traverse(release)
    invalidateSunMap(environment)
  }
  function reset(){
    managed.forEach((_,mesh)=>release(mesh))
    invalidateSunMap(environment)
  }
  function refresh(){
    reset()
    visit(root)
  }
  refresh()
  // Borrowed models are attached directly to the shop root after mount.
  root.addEventListener('childadded',added)
  root.addEventListener('childremoved',removed)
  return {refresh,dispose(){
    root.removeEventListener('childadded',added)
    root.removeEventListener('childremoved',removed)
    reset()
  }}
}
