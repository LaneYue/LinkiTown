import * as T from 'three'
import {lens} from './optics.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {inflateSync} from 'three/addons/libs/fflate.module.js'
import {batch} from './batch.js'
import {addNeighbors} from './neighbors.js'
import {paint} from './parts.js'
import {yardPoint,dockX,lampRows,fixtures,lampHeight} from './service.js'
import {checkoutPoint} from './interior.js'

const views={
  machine:[yardPoint(-4.98,1.19,3.22),yardPoint(-3.87,1.00,.68),46],
  ash:[yardPoint(-2.48,1.36,1.33),yardPoint(-2.944,.756,.736),33],
  crates:[yardPoint(-.97,.75,1.62),yardPoint(-1.865,.20,.24),34],
  warehouse:[yardPoint(-.78,1.96,.60),yardPoint(-3.385,1.8,-.80),47],
  hero:[checkoutPoint(2.241,1.681,2.5),checkoutPoint(0.117,1.258,0.435),62],
  customer:[checkoutPoint(1.849,1.547,-1.201),checkoutPoint(0.081,1.07,-0.033),45],
  staff:[checkoutPoint(-1.947,1.637,0.538),checkoutPoint(-0.011,1.031,0.058),51],
  register:[checkoutPoint(-0.894,1.606,0.575),checkoutPoint(-0.047,1.193,0.338),37.4],
  pay:[checkoutPoint(1.19,1.612,-0.498),checkoutPoint(0.296,1.151,0.103),48],
  basket:[checkoutPoint(0.306,1.91,-0.701),checkoutPoint(0.05,0.963,-0.932),36],
  return:[checkoutPoint(1.16,0.815,2.49),checkoutPoint(0.05,0.71,0.896),53],
  floor:[checkoutPoint(4.62,1.697,2.35),checkoutPoint(-0.91,1.539,-0.44),50],
  solo:[checkoutPoint(3.9,2.04,3.46),checkoutPoint(0.08,1.275,0.15),40],
  front:[[15.66,2.51,28.7],[1.56,3.57,-.5],26.38],
  door:[[9.45,1.64,9.2],[3.25,1.6,0],37],
  air:[[24,17.8,21],[0,2.2,-6.7],40],
  rear:[yardPoint(4.15,1.29,4.775),yardPoint(-3.87,1.27,1.02),25.6],
  overview:[[-5.55,4.5,-30.6],[3.77,2.15,-15.85],32.5],
  match:[yardPoint(0,1.04,13.5),yardPoint(0,1.04,0),20.4],
  side:[yardPoint(2.8,.9,2.205),yardPoint(-3.81,1.255,1.665),26],
  cutaway:[yardPoint(-1.25,10.45,6.3),yardPoint(-1.25,0,.045),40],
  inside:[[5.4,1.63,-.42],[-1.2,1.39,-8.72],61],
}
function sky(){
  return new T.Mesh(new T.SphereGeometry(125,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{day:{value:0}},
    vertexShader:`varying vec3 eye;
      void main(){eye=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 eye;
      uniform float day;
      float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(eye);float h=max(d.y,0.);
        vec3 blue=mix(vec3(.013,.033,.110),vec3(.002,.005,.023),smoothstep(.0,.49,h));
        vec3 daySky=mix(vec3(.73,.845,.968),vec3(.115,.388,.807),smoothstep(0.,.78,h));
        vec2 pos=(d.xz/(.05+h))*1.6;
        float f=noise(pos)*.52+noise(pos*2.8)*.27+noise(pos*6.)*.14+noise(pos*13.)*.07;
        vec2 q=vec2(atan(d.x,d.z),asin(d.y))*139.;
        float stars=pow(hash(floor(q)),54.)*(1.-smoothstep(.02,.15,length(fract(q)-.5)))*smoothstep(.01,.24,h);
        float fog=smoothstep(.53,.82,f)*smoothstep(.0,.28,h);
        vec3 col=mix(blue+stars*.226,daySky,day);
        gl_FragColor=vec4(mix(col,mix(vec3(.027,.052,.121),vec3(.97),day),.8*fog),1.);
        #include <colorspace_fragment>
      }`
  }))
}

// Store a neutral GLB. In the preview, diffuse falloff from the porch and
// display lights is evaluated once per vertex when the time of day changes.
const sq=x=>x*x
function tint(section,day){
  section.traverse(o=>{
    if(!o.isMesh)return
    const g=o.geometry,p=g.attributes.position,n=g.attributes.normal
    const colors=g.attributes.color
    if(!o.base){
      o.base=colors
      o.lit=new T.BufferAttribute(new Float32Array(3*p.count),3)
      // Upload night colors even for daylight shadow casters. The single-pass
      // fallback can reuse their geometry upload on the next camera draw.
      g.setAttribute('nightColor',o.lit)
    }
    if(day){
      g.setAttribute('color',o.base)
      return
    }
    const zone=section.name,sky=zone==='Surroundings',store=zone==='Shop'||zone==='Checkout02'
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i),nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i)
      const sun=.72+.25*ny+.14*nz-.54*nx
      let r=.239*sun,g=.3*sun,b=.51*sun
      if(zone==='Street'){
        o.lit.setXYZ(i,r,g,b)
        continue
      }else if(sky){
        r*=.24;g*=.31;b*=.39
      }else if(store){
        const key=.93+ny*.075+.10*Math.sin(x*.83)*Math.cos(z*1.32)
        r=key*1.01;g=key*1.025;b=key*1.07
      }else if(y>5.23&&z>1.5){
        if(nz>.5||zone==='Logo'){
          const h=y-5.32
          let v=0
          for(const s of [1.37,4.72,8.08]){
            v+=Math.exp(-sq((x-s)/(.41+.487*h))-sq((h-.66)/.74))
          }
          const bounce=.055*Math.cos((x+5)*.28)+.054*(h-1)
          r=.425+1.14*v+bounce;g=.505+1.27*v+bounce;b=.622+1.46*v+bounce
          if(zone==='Logo'&&nz>.8){r+=.31;g+=.195;b+=.135}
        }
      }else if(z>-.24&&y<3.59){
        const dist=Math.max(0,Math.abs(x)-11.55)
        const reach=Math.exp(-sq(dist/1.24)-sq(Math.max(z-2.2,0)/2.07))
        const nearest=x-1.04-2.083*Math.round((x-1.04)/2.083)
        const onSoffit=ny<-.5&&y>3.26
        const k=Math.exp(-(sq(nearest)+sq(z-1.51))/(.12+sq((3.58-y)*.47)))
        let v=reach*(.19+k*.68+ny*.145)
        if(onSoffit)v=reach*(.474+.77*k)
        const glass=Math.max(0,Math.min(1,Math.min(x+8.1,10.56-x)))
        const spill=Math.exp(-sq(z/3.61))*glass*Math.max(.1,.605-.4*nz+.36*ny)
        v+=spill*.65
        r+=v*.98;g+=v*.747;b+=v*.45
      }else if(z< -13.62&&y<3.92){
        const dx=x-dockX,dz=-z-15.5
        const shade=Math.exp(-sq(Math.max(0,Math.abs(dx)-5.1)/1.55)-sq(Math.max(0,dz-2.85)/1.97))
        const bay=Math.max(0,Math.min(1,-dz*1.15))
        const spill=Math.exp(-sq((dx-3.86)/1.01)-sq((dz-1.02)/1.1)-sq((y-1.15)/1.56))
        // Light reflected off the steel roof reaches the wall above the dark toe of the dock.
        let distance=Infinity
        for(const row of lampRows)distance=Math.min(distance,Math.abs(dx+row))
        const nearTube=Math.exp(-sq(distance/.74))
        const wall=.225+.51*Math.exp(-sq((y-1.91)/.89))
        const overhead=.47+.22*nearTube+.20*Math.exp(-sq((y-2.7)/.95))
        const roof=zone==='Canopy' ? T.MathUtils.smoothstep(y,3.30,3.53) : 0
        const v=shade*(bay*wall+(1-bay)*(overhead+roof*.69))*(.90-.12*nx)
        const ground=y<-.1&&ny>.9
        const apron=Math.exp(-sq((dz-2.38)/.83))
        const bounce=ground ? .066+.15*Math.exp(-sq((dz-1.3)/1.6))
          : .17+(.83+.62*apron)*T.MathUtils.smoothstep(y,.33,1.72)
            +1.01*Math.exp(-sq(dz/.25)-sq((y-.46)/.37))
            +.20*Math.exp(-sq((dz-.39)/.25)-sq((y-.1)/.24))
        const falloff=ground ? .23+.28*Math.exp(-sq((dz-1.7)/2.75)) : 1
        const recess=T.MathUtils.smoothstep(-dz,.02,.38)*T.MathUtils.smoothstep(Math.abs(dx),1.87,3.35)
        const light=v*(bounce*(1-.58*recess)+bay*.19*Math.exp(-sq((y-1.05)/.38)))
        r=r*(1-.56*shade)*falloff+light*.96+spill*.15
        g=g*(1-.61*shade)*falloff+light*(1.03+.18*bay)+spill*.23
        b=b*(1-.74*shade)*falloff+light*(1.04+.10*bay)+spill*.39
        if(zone==='Building'&&dz>11.7){r*=1.18;g*=.84;b*=.70}
        if(zone==='Building'&&Math.abs(dz)<.25){r*=.80;g*=.71;b*=.67}
      }else if(Math.abs(x)>11.41){
        const v=(Math.exp(-sq((z+4.9)/1.4))+Math.exp(-sq((z+11.98)/1.4)))*Math.exp(-sq((y-2.2)/1.5)-sq((Math.abs(x)-11.45)/1.3))
        r+=v*.58;g+=v*.63;b+=v*.73
      }
      o.lit.setXYZ(i,r*o.base.getX(i),g*o.base.getY(i),b*o.base.getZ(i))
    }
    g.setAttribute('color',o.lit)
  })
}

// The silver tray and door hardware reflect the bright canopy and dim concrete below it.
function canopyReflection(){
  const map=paint(256,128,(c,w,h)=>{
    const gradient=c.createLinearGradient(0,0,0,h)
    for(const [t,color] of [[0,'#bfc9d3'],[.34,'#343844'],[.51,'#171924'],[1,'#65605b']]){
      gradient.addColorStop(t,color)
    }
    c.fillStyle=gradient;c.fillRect(0,0,w,h)
    c.fillStyle='#f8fff7'
    for(let x=8;x<w;x+=64)for(const d of [-3,3])c.fillRect(x,29+d,48,4)
  })
  map.mapping=T.EquirectangularReflectionMapping
  return map
}

function haloScene(){
  const glow=paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    for(const [r,a] of [[0,1],[.16,.6],[.35,.21],[.67,.045],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const group=new T.Group()
  function light(x,y,z,w,h,color,opacity){
    const s=new T.Sprite(new T.SpriteMaterial({map:glow,color,opacity,blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
    s.scale.set(w,h,1);s.position.set(x,y,z);group.add(s)
  }
  for(let i=-5;i<=5;i++)light(i*2.083+1.04,3.455,1.54,1.8,1.2,0xffdaa0,.38)
  for(const x of [1.37,4.72,8.08])light(x,5.95,2.22,2.3,2.97,0xb3d9ff,.258)
  for(const x of [-4.3,1.3,5.6,8.7])light(x,2,.17,7,4.6,0xffe2b9,.092)
  light(...yardPoint(-3.866,1.33,.96),1.80,1.43,0xbccfff,.08)
  for(const x of lampRows)for(const [z,length] of fixtures){
    light(...yardPoint(x,lampHeight-.04,z),1.48,1.46,0xfffcf7,.23*length)
  }
  return group
}

export async function start(){
  try{
    const canvas=document.createElement('canvas')
    canvas.setAttribute('aria-label','スーパーS 可旋转三维建筑模型')
    const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true})
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFSoftShadowMap
    renderer.shadowMap.autoUpdate=false
    document.body.prepend(canvas)
    const bytes=Uint8Array.from(atob(document.querySelector('#asset').textContent),c=>c.charCodeAt(0))
    const {scene:model}=await new GLTFLoader().parseAsync(inflateSync(bytes).buffer,'')
    // glTF samplers do not preserve anisotropy on the grazing-angle concrete.
    const yard=model.getObjectByName('Lot').children.find(o=>o.material.name==='Yard').material
    yard.map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
    if(renderer.extensions.has('EXT_color_buffer_float')){
      const reflection=canopyReflection()
      for(const {material} of model.getObjectByName('Loading').children){
        if(material.metalness<.2)continue
        material.envMap=reflection
        material.envMapIntensity=.86
      }
    }
    const camera=new T.PerspectiveCamera(36,1,.055,195),scene=new T.Scene(),controls=new OrbitControls(camera,canvas)
    const backdrop=sky(),town=batch('Surroundings',addNeighbors)
    const street=batch('Street',g=>{
      const asphalt=model.getObjectByName('Lot').children.find(o=>o.material.name==='Asphalt').material.map.clone()
      asphalt.repeat.setScalar(260/7)
      const floor=new T.Mesh(new T.PlaneGeometry(260,260),new T.MeshStandardMaterial({map:asphalt,roughness:.91}))
      floor.rotation.x=-Math.PI/2;floor.position.y=-.134;g.add(floor)
    })
    const glow=haloScene(),ambient=new T.HemisphereLight(0xfffdfa,0xe4e1e7,2.6),sun=new T.DirectionalLight(0xfff4e2,1.82)
    sun.position.set(-15,23,12)
    sun.target.position.set(0,0,-5);sun.castShadow=true
    Object.assign(sun.shadow.camera,{left:-23,right:23,bottom:-23,top:23,near:.3,far:70})
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.024;sun.shadow.bias=-.00012
    model.traverse(o=>{if(o.isMesh){o.castShadow=!o.material.transparent;o.receiveShadow=true}})
    scene.add(model,glow,ambient,sun,sun.target,street,town,backdrop)
    const sections=[...model.children[0].children,town,street]
    const canopy=model.getObjectByName('Canopy')
    const preset=location.hash.slice(1)
    let view=Object.hasOwn(views,preset)?preset:'rear',day=null,queued=false,isolated=false
    const isolate=document.querySelector('#isolate')
    isolate.onclick=()=>{
      isolated=!isolated
      isolate.setAttribute('aria-pressed',String(isolated))
      update()
    }
    const render=lens(renderer,scene,camera)
    renderer.info.autoReset=false
    function draw(){
      queued=false
      backdrop.position.copy(camera.position)
      const {x,z}=camera.position
      town.visible=view!=='solo'&&!isolated&&!(z< -32||Math.abs(x)>15.8&&z<13)
      renderer.info.reset()
      const distance=camera.position.distanceTo(controls.target)
      const close=1-T.MathUtils.smoothstep(distance,14,19)
      const focus=T.MathUtils.smoothstep(-z,14,16)*T.MathUtils.smoothstep(x,-1,3)
      render(!day,canopy.visible?close*focus:0,distance)
    }
    function update(){
      if(!queued){queued=true;requestAnimationFrame(draw)}
    }
    canvas.addEventListener('webglcontextrestored',()=>{
      // Three restores the shadow settings, but the cached depth map was lost.
      renderer.shadowMap.needsUpdate=day
      update()
    })
    function lighting(isDay){
      if(isDay===day)return
      day=isDay
      glow.visible=!day&&canopy.visible
      for(const section of sections)tint(section,day)
      backdrop.material.uniforms.day.value=day?1:0
      sun.intensity=day?2.04:.76
      sun.castShadow=day
      renderer.shadowMap.needsUpdate=day
      ambient.intensity=day?2.14:2.64
      scene.fog=new T.Fog(day?0xc7ddf2:0x16243d,day?38:35,day?105:84)
      for(const b of document.querySelectorAll('[data-light]'))b.setAttribute('aria-pressed',String((b.dataset.light==='day')===day))
      update()
    }
    controls.maxPolarAngle=Math.PI*.519
    controls.minDistance=.5
    controls.maxDistance=60
    controls.addEventListener('change',update)
    function fitProjection(){
      const fov=views[view][2]
      camera.clearViewOffset()
      camera.aspect=innerWidth/innerHeight
      const scale=Math.max(1,1.73/camera.aspect)
      camera.fov=Math.min(113,2*Math.atan(Math.tan(fov*Math.PI/360)*scale)*180/Math.PI)
      if(view==='match'){
        const px=innerHeight/(953*scale)
        camera.setViewOffset(innerWidth,innerHeight,61*px,-138*px,innerWidth,innerHeight)
      }
      camera.updateProjectionMatrix()
      document.querySelector('nav [aria-pressed="true"]')?.scrollIntoView({block:'nearest',inline:'nearest'})
      update()
    }
    function frame(id){
      view=id
      const [pos,target]=views[id]
      controls.target.set(...target)
      camera.position.set(...pos)
      const solo=id==='solo'
      for(const part of model.children[0].children)part.visible=!solo||part.name==='Checkout02'
      backdrop.visible=street.visible=!solo
      scene.background=solo?new T.Color(0x273646):null
      isolate.disabled=solo
      canopy.visible=!solo&&id!=='cutaway'
      glow.visible=!day&&canopy.visible
      if(day)renderer.shadowMap.needsUpdate=true
      for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===view))
      fitProjection()
      controls.update()
    }
    function sizeCanvas(){
      renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(3600000/(innerWidth*innerHeight))))
      renderer.setSize(innerWidth,innerHeight)
    }
    for(const b of document.querySelectorAll('[data-light]'))b.onclick=()=>lighting(b.dataset.light==='day')
    for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>frame(b.dataset.view)
    addEventListener('resize',()=>{sizeCanvas();fitProjection()})
    sizeCanvas();lighting(false);frame(view);draw()
    document.querySelector('p').remove()
    window.studio={camera:()=>camera.position.toArray(),target:()=>controls.target.toArray(),capture(id){
      lighting(id==='day'||id==='side'||id==='cutaway');frame(id==='day'?'front':id);draw()
      return {png:canvas.toDataURL().split(',')[1],tris:renderer.info.render.triangles,calls:renderer.info.render.calls}
    }}
  }catch(e){
    document.querySelector('p').className='error'
    document.querySelector('p').textContent='模型载入失败，请使用支持 WebGL 2 的浏览器。'
    console.error(e.message)
  }
}
