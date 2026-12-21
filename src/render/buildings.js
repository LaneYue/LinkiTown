import {Vector3} from 'three'
import {invalidateSunMap,sunLayer} from './sun.js'

const size=new Vector3(),worldScale=new Vector3()

function updateAncestorsAndSubtree(node){
  const chain=[]
  for(let p=node.parent;p;p=p.parent)chain.push(p)
  for(let i=chain.length-1;i>=0;i--)chain[i].updateMatrixWorld(false)
  node.updateMatrixWorld(true)
}

// The depth override has no alpha or skinning information from the original
// shader. Never turn a cutout, a light decal or a moving leaf into a solid wall.
function casts(mesh,flags,originalCast){
  const m=mesh.material
  if(flags?.cast===false||mesh.isSkinnedMesh||mesh.morphTargetInfluences||
    Array.isArray(m)||!m.visible||m.transparent||!m.depthWrite||m.alphaTest>0||
    m.alphaMap||m.emissiveMap||(m.emissive?.getHex()&&m.emissiveIntensity>0))return false
  if(flags?.cast||originalCast)return true
  // Legacy shops have no declarations. Keep the shell and railings, not menus,
  // textured labels, food or other small props. Evaluate dimensions in metres.
  if(mesh.geometry.type==='PlaneGeometry')return false
  const g=mesh.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  mesh.getWorldScale(worldScale)
  g.boundingBox.getSize(size).multiply(worldScale)
  // A textured wall (including a custom shader's fibre map) is still solid.
  if(m.map&&Math.min(Math.abs(size.x),Math.abs(size.y),Math.abs(size.z))<.001)return false
  return Math.max(Math.abs(size.x),Math.abs(size.y),Math.abs(size.z))>=.75
}

// A building's owner refreshes after rebuilding geometry or moving the plot.
// No per-frame traversal, material replacement or ownership of shop resources.
export function registerBuilding(root,environment){
  if(!environment?.shadows)return
  const managed=new Map()
  function isMoving(node){
    for(let cur=node;cur;cur=cur.parent){
      if(cur.userData.moving||cur.userData.townShadow?.dynamic)return true
      if(cur===root)break
    }
    return false
  }
  function release(mesh){
    const previous=managed.get(mesh)
    if(!previous)return false
    const hadLayer=mesh.layers.isEnabled(sunLayer)
    mesh.castShadow=previous.cast
    mesh.receiveShadow=previous.receive
    if(previous.layer)mesh.layers.enable(sunLayer)
    else mesh.layers.disable(sunLayer)
    managed.delete(mesh)
    return hadLayer!==previous.layer
  }
  function visit(node,moving=false){
    const flags=node.userData.townShadow
    moving||=!!(node.userData.moving||flags?.dynamic)
    let changed=false
    if(node.isMesh){
      const existing=managed.get(node)
      const hadLayer=node.layers.isEnabled(sunLayer)
      if(!existing){
        managed.set(node,{cast:node.castShadow,receive:node.receiveShadow,layer:hadLayer})
      }
      const originalCast=existing?existing.cast:node.castShadow
      const originalReceive=existing?existing.receive:node.receiveShadow
      const mat=node.material.userData?.townMaterial
      const cast=!moving&&!mat?.dynamic&&casts(node,flags??(mat&&{cast:mat.castShadow}),originalCast)
      node.castShadow=cast
      node.receiveShadow=flags?.receive??mat?.receiveShadow??originalReceive
      if(cast)node.layers.enable(sunLayer)
      else node.layers.disable(sunLayer)
      if(hadLayer!==cast)changed=true
    }
    for(const child of node.children){
      if(visit(child,moving))changed=true
    }
    return changed
  }
  function clear(){
    let changed=false,hadCaster=false
    managed.forEach((_,mesh)=>{
      if(mesh.layers.isEnabled(sunLayer))hadCaster=true
      if(release(mesh))changed=true
    })
    return {changed,hadCaster}
  }
  function added({child}){
    updateAncestorsAndSubtree(child)
    if(visit(child,isMoving(root)))invalidateSunMap(environment)
  }
  function removed({child}){
    let changed=false
    child.traverse(node=>{if(release(node))changed=true})
    if(changed)invalidateSunMap(environment)
  }
  function refresh(){
    const {changed:cleared,hadCaster}=clear()
    updateAncestorsAndSubtree(root)
    const visited=visit(root)
    let hasCaster=hadCaster
    if(!hasCaster){
      for(const mesh of managed.keys()){
        if(mesh.layers.isEnabled(sunLayer)){hasCaster=true;break}
      }
    }
    if(cleared||visited||hasCaster)invalidateSunMap(environment)
  }
  refresh()
  // Borrowed models are attached directly to the shop root after mount.
  root.addEventListener('childadded',added)
  root.addEventListener('childremoved',removed)
  return {refresh,dispose(){
    root.removeEventListener('childadded',added)
    root.removeEventListener('childremoved',removed)
    const {changed}=clear()
    if(changed)invalidateSunMap(environment)
  }}
}
