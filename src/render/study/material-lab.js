import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {MATERIAL_CATEGORIES,createBuildingMaterial} from '../materials.js'
import {createShopLighting,applyShadowFlags} from '../shop-lighting.js'
import {invalidateSunMap} from '../sun.js'
import {createBatches} from '../instances.js'

const LAB_ORIGIN=Object.freeze([48,.16,0])

function lightboxTexture(text,bg='#16414b',fg='#fff0cc'){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=512;c.height=192
  const g=c.getContext('2d')
  g.fillStyle=bg
  g.fillRect(0,0,c.width,c.height)
  g.strokeStyle='rgba(255,240,204,0.45)'
  g.lineWidth=6
  g.strokeRect(8,8,c.width-16,c.height-16)
  g.fillStyle=fg
  g.textAlign='center'
  g.textBaseline='middle'
  g.font='bold 56px "Yu Gothic","Microsoft YaHei",sans-serif'
  g.fillText(text,c.width/2,c.height/2,c.width*.88)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

// Study-only verification stage (tree-shaken out of build:town & build:split).
// Mounts at vacant slot main-n3 (48, 0.16, 0) when materialLab / nprSpec views are active.
export function createMaterialLab(scene,environment){
  const root=new T.Group()
  root.name='Study / Direction B Material & NPR Lab'
  root.position.set(...LAB_ORIGIN)
  root.visible=false
  scene.add(root)

  const lighting=createShopLighting(environment)
  const sampleColor=0xa4a9b2
  const matCount={unbatchedMeshes:0,batchedMeshes:0,batchedInstances:0}

  // 1) P0-2 + P0-3 Side-by-side Public Wall vs Custom Shader Wall + shadow eave + 4-material kit
  const parityGroup=new T.Group()
  parityGroup.name='Parity Rig'
  parityGroup.position.set(0,0,-2.6)
  root.add(parityGroup)

  const pubWallMat=createBuildingMaterial(environment,{
    surface:'stone',color:sampleColor,grain:false,roughness:.82,metalness:0
  })
  const pubWall=new T.Mesh(new T.BoxGeometry(1.4,2.2,.24),pubWallMat)
  pubWall.name='Public Material Wall'
  pubWall.position.set(-.72,1.1,0)
  parityGroup.add(pubWall)
  applyShadowFlags(pubWall,{cast:true,receive:true},environment)

  const customWallMat=lighting.createShaderMaterial({
    receiveShadow:true,
    uniforms:{uTint:{value:new T.Color(sampleColor)}},
    vertexShader:`
      ${lighting.chunks.vertexPars}
      void main(){
        ${lighting.chunks.vertexWorld}
        ${lighting.chunks.vertexTail}
      }`,
    fragmentShader:`
      ${lighting.chunks.fragmentPars}
      uniform vec3 uTint;
      void main(){
        #include <clipping_planes_fragment>
        vec3 n=normalize(vTownWorldNormal)*(gl_FrontFacing?1.:-1.);
        vec3 v=normalize(cameraPosition-vTownWorldPos);
        float wet=uWet*.72*smoothstep(-.1,.85,n.y);
        float rough=clamp(mix(.82,.24,wet),.04,1.);
        vec3 col=townEvaluateSurface(uTint*(1.-.18*wet),vTownWorldPos,n,v,rough,0.,1.,0.);
        gl_FragColor=vec4(col,1.);
        ${lighting.chunks.fragmentTail}
      }`
  })
  const customWall=new T.Mesh(new T.BoxGeometry(1.4,2.2,.24),customWallMat)
  customWall.name='Custom Shader Wall'
  customWall.position.set(.72,1.1,0)
  parityGroup.add(customWall)
  lighting.markShadow(customWall,{cast:true,receive:true})

  // Shared horizontal wood eave casting an identical shadow line across both walls
  const eave=new T.Mesh(
    new T.BoxGeometry(3.2,.14,.85),
    createBuildingMaterial(environment,{surface:'wood',color:0x8a5b38})
  )
  eave.position.set(0,2.27,.30)
  parityGroup.add(eave)
  applyShadowFlags(eave,{cast:true,receive:true},environment)

  // Metal rail & readable emissive lightbox beside the wall pair
  const rail=new T.Mesh(
    new T.BoxGeometry(1.1,.95,.08),
    createBuildingMaterial(environment,{surface:'metal',color:0x77808b,roughness:.24,metalness:.9})
  )
  rail.position.set(-2.3,.48,.2)
  parityGroup.add(rail)
  applyShadowFlags(rail,{cast:true,receive:true},environment)

  const boxTex=lightboxTexture('月見坂 · LIGHTBOX')
  const lightbox=new T.Mesh(
    new T.BoxGeometry(1.3,.54,.14),
    createBuildingMaterial(environment,{surface:'emissive',color:0xffffff,map:boxTex,colorSpace:'srgb',emissiveIntensity:.92})
  )
  lightbox.position.set(2.35,1.2,.2)
  parityGroup.add(lightbox)
  applyShadowFlags(lightbox,{cast:false,receive:false},environment)

  // 2) P1-3 Eight Canonical Material Presets (unbatched display row + instanced batched row)
  const paletteColors={
    stone:0x969aa1,wood:0x94613b,lacquer:0x852922,metal:0xb8965d,
    glass:0xa9ccd8,fabric:0x4b636b,foliage:0x3f6e49,emissive:0xffd896
  }
  const sphereGeo=new T.SphereGeometry(.26,24,18)
  const plinthGeo=new T.BoxGeometry(.44,.42,.44)
  MATERIAL_CATEGORIES.forEach((cat,i)=>{
    const x=-3.15+i*.90
    const mat=createBuildingMaterial(environment,{surface:cat,color:paletteColors[cat]})
    const orb=new T.Mesh(sphereGeo,mat)
    orb.position.set(x,.74,-.5)
    orb.name='Preset Orb · '+cat
    root.add(orb)
    applyShadowFlags(orb,{cast:cat!=='glass'&&cat!=='emissive',receive:cat!=='glass'&&cat!=='emissive'},environment)
    matCount.unbatchedMeshes++
  })

  // Second row: instanced multi-material batch (7 opaque categories -> 1 draw call!)
  const batchGroup=new T.Group()
  batchGroup.name='Instanced Multi-Material Batch'
  root.add(batchGroup)
  const batcher=createBatches(batchGroup,environment,{building:true,casts:true,receives:true})
  const addPlinth=batcher.add(plinthGeo)
  const opaqueCats=MATERIAL_CATEGORIES.filter(c=>c!=='glass')
  opaqueCats.forEach((cat,i)=>{
    addPlinth(-2.7+i*.90,.21,.55,.44,.42,.44,paletteColors[cat],0,0,0,cat)
  })
  const batched=batcher.finish()
  matCount.batchedMeshes=batched.length
  matCount.batchedInstances=opaqueCats.length

  // 3) P3-1 NPR Specular Calibration Stage (glazed cup, glossy lacquer box, metallic rim + matte ref)
  const nprStage=new T.Group()
  nprStage.name='NPR Specular Calibration Stage'
  nprStage.position.set(0,0,1.55)
  root.add(nprStage)

  const table=new T.Mesh(
    new T.BoxGeometry(2.1,.78,.82),
    createBuildingMaterial(environment,{surface:'wood',color:0x6d472d,nprSpecular:false})
  )
  table.position.set(0,.39,0)
  nprStage.add(table)
  applyShadowFlags(table,{cast:true,receive:true},environment)

  // Glazed ceramic cup (LatheGeometry, lacquer preset, nprSpecular: true)
  const cupProfile=[[0,0],[.055,0],[.062,.015],[.082,.075],[.088,.145],[.082,.148],[.074,.075],[.054,.018],[0,.018]]
  const cupGeo=new T.LatheGeometry(cupProfile.map(([r,h])=>new T.Vector2(r,h)),32)
  const cup=new T.Mesh(
    cupGeo,
    createBuildingMaterial(environment,{surface:'lacquer',color:0xd8d1c2,roughness:.20,nprSpecular:true})
  )
  cup.name='Glazed Ceramic Cup'
  cup.position.set(-.58,.78,0)
  nprStage.add(cup)
  applyShadowFlags(cup,{cast:true,receive:true},environment)

  // Glossy vermilion lacquer box (RoundedBoxGeometry, nprSpecular: true)
  const lacquerBox=new T.Mesh(
    new RoundedBoxGeometry(.26,.16,.22,3,.024),
    createBuildingMaterial(environment,{surface:'lacquer',color:0x86231c,roughness:.22,nprSpecular:true})
  )
  lacquerBox.name='Glossy Lacquer Box'
  lacquerBox.position.set(-.05,.86,0)
  nprStage.add(lacquerBox)
  applyShadowFlags(lacquerBox,{cast:true,receive:true},environment)

  // Brushed brass torus + steel cylinder edge (metal preset, nprSpecular: true)
  const metalRim=new T.Mesh(
    new T.TorusGeometry(.095,.026,18,36),
    createBuildingMaterial(environment,{surface:'metal',color:0xc9a362,roughness:.24,metalness:.90,nprSpecular:true})
  )
  metalRim.name='Brass Metal Rim'
  metalRim.position.set(.44,.88,0)
  metalRim.rotation.x=Math.PI*.32
  nprStage.add(metalRim)
  applyShadowFlags(metalRim,{cast:true,receive:true},environment)

  // Matte fabric reference orb (nprSpecular: false) to verify zero plastic spill
  const fabricRef=new T.Mesh(
    new T.SphereGeometry(.085,20,16),
    createBuildingMaterial(environment,{surface:'fabric',color:0x4b5f66,nprSpecular:false})
  )
  fabricRef.name='Matte Fabric Reference'
  fabricRef.position.set(.82,.865,0)
  nprStage.add(fabricRef)
  applyShadowFlags(fabricRef,{cast:true,receive:true},environment)

  function setActive(enabled){
    const next=Boolean(enabled)
    if(root.visible!==next){
      root.visible=next
      invalidateSunMap(environment)
    }
  }

  function setParityPose({yaw=0,elevation=0}={}){
    root.position.set(LAB_ORIGIN[0],elevation+.16,LAB_ORIGIN[2])
    parityGroup.rotation.y=yaw
    root.updateMatrixWorld(true)
    invalidateSunMap(environment)
  }

  return {
    root,parityGroup,pubWall,customWall,nprStage,
    metrics:Object.freeze(matCount),
    setActive,setParityPose
  }
}
