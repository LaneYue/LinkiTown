import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {counterArms} from './arms.js'
import {makeClerk} from './clerk.js'
import {createScene} from '../runtime/world/index.js'

const {damp,clamp}=T.MathUtils
const {sin,cos,PI}=Math

// Paint the cel bands on deformed world-space normals. Both the main camera
// and the mirror in the street see the same warm overhead light.
function storeLight(mat){
  const hair=mat.name==='Fringe'||mat.name==='Hair'
  const eyes=mat.name==='Iris'||mat.name==='Catchlight'
  const face=mat.name==='Face'
  const skin=mat.name==='Neck'||mat.name==='Skin'
  mat.map.anisotropy=4
  mat.customProgramCacheKey=()=>[hair,eyes,face,skin].join('.')
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 wNormal; varying vec3 wView;\n'+shader.vertexShader
      .replace('#include <project_vertex>',`#include <project_vertex>
        wNormal = inverseTransformDirection(transformedNormal,viewMatrix);
        wView = cameraPosition - (modelMatrix * vec4(transformed,1.)).xyz;`)
    shader.fragmentShader='varying vec3 wNormal; varying vec3 wView;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        vec3 N = normalize(wNormal);
        vec3 V = normalize(wView);
        float light = dot(N,vec3(-.38,.70,.60));
        float edge = 1. - smoothstep(.035,.35,abs(dot(N,V)));
        float rim = pow(1.-min(1.,abs(dot(N,V))),3.)*max(0.,N.y+.2);
        vec3 shade = mix(vec3(.64,.60,.70),vec3(1.15,1.07,1.02),smoothstep(.005,.10,light));
        ${eyes?'outgoingLight *= vec3(1.19,1.15,1.13);'
          :face?'outgoingLight *= mix(vec3(.94,.88,.95),vec3(1.14,1.08,1.03),smoothstep(-.48,-.12,light));'
          :hair?`outgoingLight *= shade*vec3(1.27,1.25,1.52);
             outgoingLight += vec3(.078,.063,.084)*rim;
             outgoingLight += vec3(.034,.027,.041)*smoothstep(.91,.97,light);`
          :`outgoingLight *= ${skin?'mix(shade,vec3(1.14,1.03,.99),.36)':'shade*1.09'};
             outgoingLight += .058*rim;
             outgoingLight *= 1.-.30*edge;`}
        #include <opaque_fragment>`)
  }
}

function rig(root,actor){
  const bones=new Map(),faces=[],hair=[],followers=[]
  actor.traverse(o=>{
    if(o.isBone)bones.set(o.name,o)
    if(o.isSkinnedMesh){
      if(!o.material.map)throw Error('千咲贴图未能解码，请检查浏览器的 WebP 支持。')
      o.frustumCulled=false
      storeLight(o.material)
      if(o.morphTargetDictionary)faces.push(o)
    }
  })
  // Fail here, while the loader can still switch to the original clerk.
  for(const key of ['頭','首','上半身2','上半身','両目']){
    if(!bones.has(key))throw Error('千咲模型缺少骨骼 '+key)
  }
  for(const [name,b] of bones){
    const source=b.userData.inherit
    if(source && bones.has(source[0]))followers.push([b,bones.get(source[0]),source[1]])
    if(/^(?:[左右](?:侧发|发[A-D])|缎带[AB])[35]$/.test(name))hair.push(b)
  }
  const head=bones.get('頭'),neck=bones.get('首'),chest=bones.get('上半身2'),torso=bones.get('上半身')
  const eyes=bones.get('両目'),rest=torso.position.y
  const pose=counterArms(root,bones)
  const delta=new T.Vector3()
  let yaw=0,pitch=0,lag=0,open=0,expression=0,scanning=0
  let blinkAt=2.7,start=-100,last=''
  function morph(name,weight){
    for(const face of faces){
      const index=face.morphTargetDictionary[name]
      if(index!==undefined)face.morphTargetInfluences[index]=weight
    }
  }
  return (t,dt,viewer,talking,scan,energy,line,item)=>{
    if(talking && line!==last){start=t;last=line}
    if(!talking)last=''
    const near=viewer && delta.subVectors(viewer,root.position).lengthSq()<19
    const angle=near?clamp(Math.atan2(delta.x,delta.z),-1.02,1.02):.135*sin(t*.49)
    const tilt=near?clamp(-Math.atan2(delta.y-1.55,Math.hypot(delta.x,delta.z)),-.24,.32):.075+.051*sin(.78*t)
    const respond=(line==='intro'||line==='hello'||line==='back'||line==='thanks'||line==='star')
    const nod=respond?Math.sin(PI*clamp((t-start-.13)/1.05,0,1)):0
    scanning=damp(scanning,scan,13,dt)
    yaw=damp(yaw,angle*(1-scanning),6,dt)
    pitch=damp(pitch,tilt*(1-scanning)+.46*scanning+(talking?.024*sin(t*6.9):0)+nod*.155,9,dt)
    const breath=sin(t*2.2)
    torso.position.y=rest+.037*breath
    torso.rotation.set(.006*breath+.055*nod+.046*scanning,yaw*.105,0,'YXZ')
    chest.rotation.set(.01*breath,.105*yaw,.009*sin(t*1.62),'YXZ')
    neck.rotation.set(pitch*.26,.23*yaw,0,'YXZ')
    head.rotation.set(pitch*.63,.43*yaw,.026*cos(t*.89)-.032*nod,'YXZ')
    eyes.rotation.set(.19*pitch,.15*yaw+.045*(angle-yaw),0,'YXZ')
    lag=damp(lag,yaw,3,dt)
    hair.forEach((b,i)=>{
      b.rotation.set(-pitch*.36-.015*breath,.3*(lag-yaw),.016*sin(t*1.7+i*.51)+.043*(lag-yaw),'YXZ')
    })
    pose(t,scan,item)
    for(const [b,source,k] of followers)b.quaternion.identity().slerp(source.quaternion,k)
    if(t>blinkAt+.21)blinkAt=t+2.55+1.4*(.5+.5*sin(t*3.3))
    const blink=sin(PI*clamp((t-blinkAt)/.205,0,1))**1.3
    expression=damp(expression,talking && respond?.91:near?.52:.14,5,dt)
    morph('まばたき',blink)
    morph('笑い目',expression*.36*(1-blink))
    morph('にこり',expression*.56)
    morph('口角上げ',expression*.95)
    morph('上',talking?.115:0)
    open=damp(open,talking?(energy??(.53+.34*sin(t*26))):0,32,dt)
    const round=.5+.5*sin(t*14),wide=.5+.5*cos(t*18)
    morph('あ',open*(.65-.27*round))
    morph('い',open*wide*.25)
    morph('う',open*round*.23)
    morph('え',open*(1-wide)*.29)
    morph('お',open*round*.57)
  }
}

export function makeNightClerk(onFallback){
  const data=document.getElementById('night-clerk')
  if(!data){
    const clerk=makeClerk()
    clerk.name='あかり'
    clerk.root.position.set(1.19,.275,-2.35)
    return clerk
  }
  const owner=createScene('tsukimi:clerk')
  const {root}=owner
  root.position.set(1.19,.275,-2.145)
  root.scale.setScalar(.086)
  let step=()=>{},active=false
  async function load(){
    data.remove()
    const src=atob(data.textContent)
    const bytes=new Uint8Array(src.length)
    for(let i=0;i<src.length;i++)bytes[i]=src.charCodeAt(i)
    const scene=await owner.loadModel('tsukimi:clerk',async()=>{
      const gltf=await new GLTFLoader().parseAsync(bytes.buffer,'')
      return gltf.scene
    })
    if(!scene || owner.closed)return
    step=rig(root,scene)
    active=true
  }
  load().catch(e=>{
    if(owner.closed)return
    console.error('Unable to load the local PMX conversion',e)
    root.clear()
    const backup=makeClerk()
    root.scale.setScalar(1)
    root.position.set(0,0,0)
    backup.root.position.set(1.19,.275,-2.35)
    root.add(backup.root)
    step=backup.update
    onFallback?.('あかり')
  })
  return {root,name:'千 咲',dispose:owner.dispose,get isChisa(){return active},update(...args){step(...args)}}
}
