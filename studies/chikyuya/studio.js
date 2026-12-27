import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {inflateSync} from 'three/addons/libs/fflate.module.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {upstairs,toStair,downstairs} from './route.js'
import {lighting} from './light.js'
import views from './views.json'

const V=(...p)=>new T.Vector3(...p)
async function unpack(id){
  const tag=document.getElementById(id)
  const raw=atob(tag.textContent),bytes=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  const {scene}=await new GLTFLoader().parseAsync(inflateSync(bytes).buffer,'')
  return scene
}
const route=[...upstairs.slice(0,-2),...toStair,...downstairs].map(p=>V(...p))
const walk=new T.CurvePath()
for(let i=1;i<route.length;i++)walk.add(new T.LineCurve3(route[i-1],route[i]))
const cutPlane=new T.Plane(V(1,0,0),2.151)
function caps(){
  const root=new T.Group()
  function solid(y0,y1,z0,z1,color){
    const obj=new T.Mesh(new T.BoxGeometry(.032,y1-y0,z1-z0),new T.MeshBasicMaterial({color}))
    obj.position.set(-2.128,(y0+y1)/2,(z0+z1)/2)
    root.add(obj)
  }
  solid(-6.655,-.241,4.65,12.5,0x8f7962)
  solid(-6.655,-6.068,-11.78,-4.65,0x8f7962)
  solid(-6.655,-3.661,-4.65,4.65,0x91918a)
  for(const h of [-3.42,0,3.625])solid(h-.237,h,-4.65,4.65,0xa96b42)
  solid(-3.42,-.26,4.43,4.65,0xba8b6c)
  return root
}
const hides=['Roof','Ceiling','Attic','Hillside','Footings','Roundabout','GardenSteps','Gate','GableTrim','Trees','Garden']
export async function openStudio(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.toneMapping=T.AgXToneMapping
  const [house,scenery]=await Promise.all([unpack('house'),unpack('distant')])
  const scene=new T.Scene(),cut=caps()
  scene.add(house,scenery,cut)
  const root=house.getObjectByName('Chikyuya')
  const ambient=new T.HemisphereLight(0xfff9ed,0xf4d6bc,1.65)
  const sun=new T.DirectionalLight(0xffe3bd,3.07)
  Object.assign(sun.shadow.camera,{left:-14,right:14,bottom:-13,top:15,near:.5,far:73})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.018;sun.shadow.bias=-.00018
  sun.castShadow=true
  scene.add(sun,ambient,sun.target)
  const lights=[]
  for(const [x,y,z,intensity,range] of [[-.83,2.51,1.72,7.84,4.6],[-.59,2.025,-2.73,5.48,3.54],
    [-2.089,-1.219,-.57,7.13,4.31],[1.176,-1.279,2.009,6.62,4.2],[1.218,2.43,5.167,1.55,2],[2.42,2.194,-5.08,2.9,3],[-.23,-1.34,-5.045,3.4,3]]){
    const o=new T.PointLight(0xffcb87,intensity,range,1.54)
    o.position.set(x,y,z);scene.add(o);lights.push(o)
  }
  root.traverse(o=>{
    if(!o.isMesh)return
    o.receiveShadow=true
    o.castShadow=!o.material.transparent
    if(o.material.metalness>.3)o.material.metalness=.24
    if(o.material.map)o.material.map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
  })
  const perspective=new T.PerspectiveCamera(45,1,.026,345)
  const ortho=new T.OrthographicCamera(-15,15,10,-10,.02,150)
  let camera=perspective,key='front',room=false,tour=false,orbit=null,yaw=0,pitch=0,zoom=1
  const render=lighting(renderer,scene)
  let pending=false
  function draw(){
    pending=false
    if(canvas.hidden||renderer.getContext().isContextLost())return
    // Keep the distant backdrop outside the orbit, so it cannot hide the building.
    scenery.visible=room
    render(camera)
  }
  function request(){
    if(!pending){pending=true;requestAnimationFrame(draw)}
  }
  canvas.addEventListener('webglcontextrestored',()=>{
    // Three restores the settings, but the cached shadow map was lost.
    renderer.shadowMap.needsUpdate=true
    request()
  })
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.6,Math.sqrt(2960000/(w*h))))
    renderer.setSize(w,h,false)
    const aspect=w/h
    if(camera.isOrthographicCamera){
      const half=['section','side'].includes(key)?15.3:11.43,scale=Math.max(.841,aspect/1.6)
      camera.left=-half*scale;camera.right=half*scale;camera.top=half*scale/aspect;camera.bottom=-camera.top
    }else{
      camera.aspect=aspect
      const fov=tour?68:views[key][3]
      const factor=Math.max(1,1.6/aspect)
      camera.fov=T.MathUtils.clamp(360/Math.PI*Math.atan(Math.tan(Math.PI*fov/360)*factor/zoom),14,room?98:119)
    }
    camera.updateProjectionMatrix()
    request()
  }
  function environment(night,bare){
    const sliced=key==='section'&&!tour,plan=(key==='plan'||key==='lower')&&!tour
    const hidden=new Set(plan?hides:[])
    if(bare||sliced){hidden.add('Trees');hidden.add('Garden')}
    if(plan){
      for(const name of key==='lower'?['UpperBalcony','ShopFloor','ShopWalls','AntiqueShop','Parlour','Porch']:
        ['MusicRoom','Luthier','LowerBalcony'])hidden.add(name)
    }
    for(const obj of root.children)obj.visible=!hidden.has(obj.name)
    cut.visible=sliced
    renderer.clippingPlanes=sliced?[cutPlane]:[]
    scene.background=new T.Color(plan||sliced?0xe9e6de:night?0x344764:0xc5deed)
    scene.fog=new T.FogExp2(night?0x424458:0xc2dae6,.0092)
    ambient.intensity=night?.508:plan||sliced?2.032:room?.957:1.628
    ambient.color.set(night?0xb3caff:0xfff9ef)
    ambient.groundColor.set(night?0xb69289:0xedd9be)
    sun.color.set(night?0x9fbbfc:0xffe9ca)
    sun.intensity=night?.71:plan||sliced?1.48:2.983
    sun.position.set(...(sliced?[-14,11,4]:['slope','rear','veranda','deck','site'].includes(key)?[-14,22,-16]:[14,21,16]))
    renderer.shadowMap.needsUpdate=true
    renderer.toneMappingExposure=night?1.14:1.048
    for(let i=0;i<lights.length;i++)lights[i].visible=i<4||night
    request()
  }
  function face(){
    camera.rotation.set(pitch,yaw,0,'YXZ')
    request()
  }
  function pointAt(p){
    const v=p.clone().sub(camera.position)
    yaw=Math.atan2(-v.x,-v.z)
    pitch=Math.atan2(v.y,Math.hypot(v.x,v.z))
    face()
  }
  function visit(value){
    const t=value/1000,foot=walk.getPoint(t)
    camera.position.copy(foot);camera.position.y+=1.532
    const delta=walk.getPoint(Math.min(t+.034,1)).sub(walk.getPoint(Math.max(0,t-.013)))
    delta.normalize()
    const aim=foot.clone().addScaledVector(delta,1.74)
    aim.y+=1.342
    if(t<.123)aim.x-=.546
    if(t>.13&&t<.259)aim.lerp(V(-1.1,1.129,.693),.75*Math.sin(Math.PI*(t-.13)/.129))
    if(foot.y< -3.41&&foot.z<1.527&&foot.z> -2.267)aim.lerp(V(-3.216,-2.109,-.156),.519)
    pointAt(aim)
    return foot.y
  }
  function frame(id,walkMode,night,bare){
    key=id;tour=walkMode;zoom=1
    room=tour||!['front','face','slope','rear','side','site','section','plan','lower'].includes(key)
    camera=!tour&&['plan','section','lower','side'].includes(key)?ortho:perspective
    const [,pos,target]=views[key]
    camera.zoom=1;camera.position.set(...pos)
    if(orbit){orbit.dispose();orbit=null}
    if(room){
      if(!tour)pointAt(V(...target))
    }else{
      orbit=new OrbitControls(camera,canvas)
      orbit.target.set(...target)
      orbit.minDistance=1.2;orbit.maxDistance=70
      orbit.minZoom=.55;orbit.maxZoom=9
      orbit.maxPolarAngle=Math.PI*.581
      orbit.addEventListener('change',request)
      orbit.update()
    }
    environment(night,bare)
    resize()
  }
  let drag=null
  canvas.addEventListener('pointerdown',e=>{
    if(!room)return
    drag=e;canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',e=>{
    if(!room||!drag||e.pointerId!==drag.pointerId)return
    yaw+=(e.clientX-drag.clientX)*.004/zoom
    pitch=T.MathUtils.clamp(pitch+(e.clientY-drag.clientY)*.004/zoom,-1.538,1.538)
    drag=e
    face()
  })
  canvas.addEventListener('lostpointercapture',()=>{drag=null})
  canvas.addEventListener('wheel',e=>{
    if(!room)return
    e.preventDefault()
    zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.00119),.63,4.25)
    resize()
  },{passive:false})
  new ResizeObserver(resize).observe(canvas)
  return {frame,visit,environment}
}
