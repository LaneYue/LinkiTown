// R3 • original G 450 d exterior, Japanese 1.930 m non-AMG body.
// Local car coordinates: x left/right, ground y=0, +z nose. Do not scale the
// model to fit; the garage is prepared around its conservative R2 envelope.
import * as T from 'three'
import {buildBody} from './vehicle-body.js'
import {buildFascia} from './vehicle-fascia.js'
import {buildWheels} from './vehicle-wheels.js'
import {buildCabin} from './vehicle-cabin.js'
import {buildDashboard} from './vehicle-dashboard.js'
import {createVehicleInteractions} from './vehicle-interactions.js'
import {GARAGE as G,VEHICLE as V} from './garage-space.js'

export const G450D=Object.freeze({
  bodyWidth:1.930,mirrorWidth:2.187,maxLength:4.90,referenceLength:4.873,
  referenceHeight:1.980,wheelbase:2.89,wheelTrack:1.638,tireWidth:.265,tireRadius:.3876,rimRadius:.2286,
  frontAxle:1.56,rearAxle:-1.33,doorHinges:[.99,.04],
  near:0,mid:7.8,far:18
})
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
const gauss=(x,w)=>Math.exp(-((x/w)**2))
const sq=x=>x*x
// Hand-authored equirectangular micro-environment. It represents large warm
// rectangular garage LEDs, cool street aperture and diffuse ceiling/walls,
// not a captured photograph. The reflection direction really samples this
// panorama on each fragment; no extra camera or second renderer.
export function makeVehicleEnvironment(){
  const w=256,h=128,data=new Uint8Array(w*h*4)
  for(let iy=0;iy<h;iy++)for(let ix=0;ix<w;ix++){
    const lon=((ix+.5)/w-.5)*Math.PI*2,lat=((iy+.5)/h-.5)*Math.PI
    const x=Math.cos(lat)*Math.cos(lon),y=Math.sin(lat),z=Math.cos(lat)*Math.sin(lon)
    const ceiling=clamp((y+.04)/.8),ground=clamp((-y+.01)/.82)
    const aperture=clamp((z-.08)*2.2)*(1-clamp((Math.abs(y)-.32)*2.5))
    const led=(gauss(x-.31,.052)+gauss(x+.31,.052))*clamp((y-.18)*2.8)*gauss(z,.78)
    const lintel=gauss(y-.19,.035)*clamp((z-.16)*2.5)
    const frame=gauss(x-.76,.035)*clamp((z-.18)*2.9)*gauss(y,.62)
    const wall=.014+.014*ceiling+.012*ground+.018*sq(Math.abs(x))
    const sideWall=gauss(y-.23,.16)*clamp((Math.abs(x)-.24)*1.4)
    const brightEdge=gauss(y-.43,.07)*clamp((Math.abs(x)-.08)*1.6)
    const c=[wall+.06*aperture+.89*led+.34*lintel+.16*frame+.095*sideWall+.27*brightEdge,
      wall+.09*aperture+.72*led+.23*lintel+.18*frame+.075*sideWall+.22*brightEdge,
      wall+.14*aperture+.51*led+.10*lintel+.19*frame+.052*sideWall+.15*brightEdge]
    const p=(iy*w+ix)*4
    for(let k=0;k<3;k++)data[p+k]=Math.round(clamp(c[k])*255)
    data[p+3]=255
  }
  const map=new T.DataTexture(data,w,h,T.RGBAFormat,T.UnsignedByteType)
  map.name='G450d original procedural garage reflection panorama (linear)'
  map.colorSpace=T.NoColorSpace;map.wrapS=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.generateMipmaps=true;map.needsUpdate=true
  return map
}
const RENDER_VERTEX=`
varying vec3 vVehicleWorld,vVehicleWorldNormal;
`
const RENDER_FRAGMENT=`
uniform sampler2D vehicleEnvironment;
uniform mat4 vehicleInverse;
uniform vec4 vehicleSurface;
uniform vec4 vehicleIllumination;
varying vec3 vVehicleWorld,vVehicleWorldNormal;
vec2 vehicleReflectionUV(vec3 d){
  d=normalize(d);
  return vec2(atan(d.z,d.x)/6.28318530718+.5,asin(clamp(d.y,-1.,1.))/3.14159265359+.5);
}
vec3 vehicleReflect(vec3 direction,float blur){
  vec3 central=texture2D(vehicleEnvironment,vehicleReflectionUV(direction)).rgb;
  if(blur<.025)return central;
  vec2 uv=vehicleReflectionUV(direction);
  vec2 stepUV=vec2(blur*.040,blur*.053);
  vec3 secondary=(texture2D(vehicleEnvironment,uv+vec2(stepUV.x,stepUV.y)).rgb+
    texture2D(vehicleEnvironment,uv+vec2(-stepUV.x,stepUV.y)).rgb+
    texture2D(vehicleEnvironment,uv+vec2(stepUV.x,-stepUV.y)).rgb+
    texture2D(vehicleEnvironment,uv-stepUV).rgb)*.25;
  return mix(central,secondary,clamp(blur*1.16,0.,1.));
}
vec3 vehicleFinish(vec3 base){
  vec3 n=normalize(vVehicleWorldNormal)*(gl_FrontFacing?1.:-1.);
  vec3 v=normalize(cameraPosition-vVehicleWorld);
  vec3 normalLocal=normalize(mat3(vehicleInverse)*n);
  vec3 refl=normalize(mat3(vehicleInverse)*reflect(-v,n));
  vec3 pos=(vehicleInverse*vec4(vVehicleWorld,1.)).xyz;
  float facing=clamp(dot(n,v),0.,1.);
  float fresnel=pow(1.-facing,3.4);
  float rough=vehicleSurface.x,amount=vehicleSurface.y,materialType=vehicleSurface.z;
  float lamp=vehicleIllumination.x,wet=vehicleIllumination.y,day=vehicleIllumination.z,cabin=vehicleIllumination.w;
  vec3 ambient=vec3(.38,.42,.47)+vec3(.45,.42,.38)*lamp+vec3(.16,.22,.31)*day;
  float vertical=.72+.28*(normalLocal.y*.5+.5);
  vec3 direct=vec3(0.);
  for(int i=0;i<3;i++){
    vec3 delta=vec3(i==0?-1.05:i==1?1.02:0.,2.88,i==0?1.25:i==1?-.92:0.)-pos;
    vec3 l=normalize(delta);
    float nd=max(dot(normalLocal,l),0.);
    direct+=vec3(.29,.22,.15)*nd*lamp/(.72+dot(delta,delta)*.22);
  }
  float frontLight=max(normalLocal.z,0.)*(.13+.15*wet);
  ambient=(ambient+direct+vec3(.17,.25,.38)*frontLight)*vertical;
  // Matte rubber/plastic have much less broad reflection than metallic
  // finishes. Black clearcoat keeps its engraved body folds visible.
  float reflAmount=amount*(.45+fresnel*.90)*(1.+wet*.12);
  vec3 env=vehicleReflect(refl,rough)*reflAmount*(.55+.45*lamp);
  vec3 color=base*ambient+env;
  // The dark metallic paint is not polished black plastic. A restrained
  // fine flake modulates the existing clearcoat only when spatially resolved;
  // no random temporal sparkle, no additional sampling or reflection camera.
  if(materialType<.5&&rough<.20){
    float samples=length(fwidth(pos*125.));
    float visible=1.-smoothstep(.35,1.1,samples);
    float flake=sin(dot(pos,vec3(276.,191.,347.))+sin(pos.x*141.)*1.3);
    color+=env*visible*.035*flake;
  }

  if(materialType>1.5 && materialType<2.5)color=mix(base*.48,base*.66+env,1.);
  if(materialType>2.5&&materialType<3.5)color=base*(.85+.11*lamp)+env*.40;
  if(materialType>3.5){
    vec3 roofDelta=vec3(0.,1.83,-.35)-pos;
    float nd=max(dot(normalLocal,normalize(roofDelta)),0.);
    float fill=(.11+.58*nd)/(1.+dot(roofDelta,roofDelta)*.65);
    // Keep the dark footwells and underside of bolsters shaded even with
    // the dome lamp on; the three exterior reflection strips must not
    // wash brown leather or satin trim out into unlit white.
    float upward=clamp(normalLocal.y*.5+.5,0.,1.);
    float enclosure=clamp((pos.y-.62)/.65,.18,1.);
    vec3 inside=vec3(.34,.36,.38)+vec3(.28,.24,.20)*lamp*enclosure+
      vec3(1.,.71,.46)*fill*cabin*1.16+
      vec3(.11,.081,.050)*cabin;
    inside*=.66+.34*upward;
    float diffuseDetail=1.;
    float fine=1.-smoothstep(.22,1.2,length(fwidth(pos*108.)));
    if(materialType<4.5) {
      // Shallow, irregular embossed hide, procedurally authored in car space.
      float pore=sin(dot(pos,vec3(378.,137.,247.))+sin(pos.z*231.)*1.9);
      float creases=sin(dot(pos,vec3(173.,319.,83.))+sin(pos.x*113.)*2.1);
      diffuseDetail+=fine*(pore*.036+creases*.024);
    } else if(materialType>5.5 && materialType<6.5) {
      // Long satin walnut grain, not a colored plastic rectangle.
      float grain=sin(pos.z*51.+3.*sin(pos.x*13.)+1.7*sin(pos.y*43.));
      diffuseDetail+=grain*.055+sin(pos.z*109.+sin(pos.x*11.)*6.)*.026;
    } else if(materialType>6.5 && materialType<7.5) {
      diffuseDetail+=fine*.065*sin(pos.x*281.)*sin(pos.z*367.+pos.y*327.);
    }
    color=base*inside*diffuseDetail+env*(materialType>4.5&&materialType<5.5?.32:.30);
  }
  return color;
}`
// All parts use a real view-dependent map, even on town's legacy basic
// lighting path. Only public weather/daylight and local garage occupancy
// feed its shading uniforms; transparent layers never write depth.
export function makeVehicleMaterials(ctx,root){
  const environment=makeVehicleEnvironment(),inv=new T.Matrix4(),illumination=new T.Vector4(1,.7,0,.45)
  const mats={},specs={
    paint:[0x202328,.142,.65,0,1,'lacquer'], // obsidian black metallic
    glass:[0x26343d,.14,.40,2,.34,null],
    glassRear:[0x192630,.13,.42,2,.46,null],
    glassEdge:[0x1a1c20,.66,.09,0,1,'paint'],
    rubber:[0x242526,.92,.025,0,1,'paint'],
    black:[0x16191b,.65,.067,0,1,'paint'],
    plastic:[0x33383a,.64,.12,0,1,'paint'],
    interior:[0x14191c,.88,.018,0,1,'paint'],
    chrome:[0xa3adb4,.12,1.18,1,1,'iron'],
    metal:[0x858c91,.36,.64,1,1,'iron'],
    brushed:[0x62696e,.43,.42,1,1,'iron'],
    brakeSteel:[0x4b5054,.65,.18,1,1,'iron'],
    caliper:[0x7c858b,.49,.36,1,1,'iron'],
    lampOff:[0x293339,.25,.35,2,1,null],
    lensClear:[0xabb7be,.05,.56,2,.18,null],
    plate:[0xe2e5d9,.78,.07,3,1,'paint'],
    plateInk:[0x17382a,.80,.05,3,1,null],
    ink:[0x18352a,.80,.05,3,1,null],
    white:[0xe0e0d8,.55,.11,3,1,null],
    coolLight:[0xd8ecff,.10,.36,3,1,null],
    redLight:[0xa5232b,.18,.31,3,1,null],
    amberLight:[0xe39c32,.20,.29,3,1,null],
    exteriorWhite:[0x56636f,.10,.36,3,1,null],
    exteriorRed:[0x4c1418,.18,.31,3,1,null],
    leather:[0x755039,.76,.036,4,1,'leather'],
    leatherDark:[0x28282a,.79,.045,4,1,'leather'],
    stitch:[0xa08774,.87,.018,8,1,null],
    trimSilver:[0x95999a,.45,.38,5,1,'metal'],
    carpet:[0x252626,.95,.015,7,1,'fabric'],
    headliner:[0x373635,.90,.025,7,1,'fabric'],
    seatbelt:[0x343434,.86,.024,7,1,'fabric'],
    woodDark:[0x6a4832,.58,.08,6,1,'wood'],
    ambient:[0x573522,.18,.17,3,1,null],
    screen:[0x63b9f4,.17,.28,3,1,null],
    screenDim:[0x245776,.19,.23,3,1,null]
  }
  for(const [key,[color,rough,amount,type,opacity,finish]] of Object.entries(specs)){
    const m=new T.MeshBasicMaterial({color,opacity,transparent:opacity<1,depthWrite:opacity===1,
      side:(key==='glass'||key==='glassRear'||key==='lensClear')?T.DoubleSide:T.FrontSide})
    m.name='G450d '+key;m.userData.vehicleSurface={roughness:rough,reflectivity:amount,materialType:type}
    if(m.transparent)m.forceSinglePass=true
    // Do not stack the town finishBaked GLSL patch on top of this custom
    // material: the real rain renderer exposed a WebGL compile failure for
    // metallic/lacquer surfaces in that combination. Read the host lighting
    // and weather through its public snapshot, then compose one material.
    m.userData.vehicleSurface.finishFamily=finish
    const baseCompile=m.onBeforeCompile,baseCache=m.customProgramCacheKey()
    m.onBeforeCompile=function(shader,renderer){
      baseCompile.call(this,shader,renderer)
      shader.uniforms.vehicleEnvironment={value:environment}
      shader.uniforms.vehicleInverse={get value(){return inv.copy(root.matrixWorld).invert()}}
      shader.uniforms.vehicleSurface={value:new T.Vector4(rough,amount,type,0)}
      shader.uniforms.vehicleIllumination={value:illumination}
      shader.vertexShader=RENDER_VERTEX+'\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 vehiclePoint=vec4(transformed,1.);
        vec3 vehicleNormal=normal;
        #ifdef USE_INSTANCING
          vehiclePoint=instanceMatrix*vehiclePoint;
          mat3 vI=mat3(instanceMatrix);
          vehicleNormal/=vec3(dot(vI[0],vI[0]),dot(vI[1],vI[1]),dot(vI[2],vI[2]));
          vehicleNormal=vI*vehicleNormal;
        #endif
        vVehicleWorld=(modelMatrix*vehiclePoint).xyz;
        vVehicleWorldNormal=normalize(inverseTransformDirection(normalMatrix*vehicleNormal,viewMatrix));`)
      shader.fragmentShader=RENDER_FRAGMENT+'\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=vehicleFinish(outgoingLight);
        #include <opaque_fragment>`)
    }
    m.customProgramCacheKey=()=>baseCache+'-g450d-original-reflection-interior-r10'
    mats[key]=m
  }
  const update=(power,wet,day=ctx?.weather?.daylight??ctx?.lighting?.daylight??0,cabin=.45)=>illumination.set(clamp(power),clamp(wet),clamp(day),clamp(cabin))
  ctx?.onDispose?.(()=>environment.dispose())
  return {mats,environment,update}
}

function shadowTexture(){
  const s=64,data=new Uint8Array(s*s*4)
  for(let i=0;i<s;i++)for(let j=0;j<s;j++){
    const r2=sq((j+.5-s/2)/(s/2))+sq((i+.5-s/2)/(s/2))
    const a=clamp((Math.exp(-4.5*r2)-Math.exp(-4.5))/(1-Math.exp(-4.5)))
    const p=(i*s+j)*4;data[p]=data[p+1]=data[p+2]=5;data[p+3]=Math.round(a*255)
  }
  const map=new T.DataTexture(data,s,s);map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true
  return map
}
function contactShadows(root,ctx){
  const map=shadowTexture()
  const shadow=(name,x,z,w,l,alpha,y)=>{
    const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:alpha,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
    const o=new T.Mesh(new T.PlaneGeometry(w,l),mat)
    o.name=name;o.rotation.x=-Math.PI/2;o.position.set(x,y,z);o.renderOrder=1
    root.add(o);ctx?.lighting?.markShadow?.(o,{cast:false,receive:false})
  }
  shadow('vehicle-underbody-contact',0,0,2.4,5.25,.64,.007)
  for(const x of [-G450D.wheelTrack/2,G450D.wheelTrack/2])for(const z of [G450D.frontAxle,G450D.rearAxle])shadow('tire-ground-contact',x,z,.46,.62,.90,.011)
  ctx?.onDispose?.(()=>map.dispose())
}
// Independent near/mid/far scene groups are built once. THREE.LOD selects
// them from the actual camera distance; no scale trick or duplicate render.
export function buildVehicleVisual({ctx=null,parent=null,position=[0,0,0],only=null,shadows=true}={}){
  const root=new T.Group();root.name='motoazabu-g450d';root.position.set(...position)
  parent?.add(root)
  const {mats,environment,update}=makeVehicleMaterials(ctx,root)
  const lod=new T.LOD();lod.name='g450d-three-detail-levels';root.add(lod)
  const parts={}
  for(const [detail,distance] of [['near',G450D.near],['mid',G450D.mid],['far',G450D.far]]){
    if(only&&detail!==only)continue
    const group=new T.Group();group.name='g450d-'+detail
    parts[detail]={group,body:buildBody(group,mats,detail),fascia:buildFascia(group,{...mats,coolLight:mats.exteriorWhite,redLight:mats.exteriorRed},detail),wheels:buildWheels(group,mats,detail),dashboard:buildDashboard(group,mats,detail),cabin:buildCabin(group,mats,detail)}
    group.userData.detail=detail;group.visible=only?true:detail==='near'
    lod.addLevel(group,only?0:distance,.12)
    // Each independent level and R4 movable part is excluded from a static
    // baked sun-map duplicate; direct ground contact is separately modelled.
    ctx?.lighting?.markShadow?.(group,{cast:false,receive:true,dynamic:true})
  }
  if(shadows)contactShadows(root,ctx)
  root.userData.vehicleModel='Mercedes-Benz G 450 d · Obsidian Black'
  root.userData.r4DriverAnchor=parts.near?.cabin?.anchors?.driver?.eye??[.43,1.44,.28]
  root.userData.r4PassengerAnchor=parts.near?.cabin?.anchors?.frontPassenger?.eye??[-.43,1.44,.28]
  return {root,lod,parts,materials:mats,environment,update}
}

export function createG450d(ctx,parent){
  const vehicle=buildVehicleVisual({ctx,parent,position:[V.x,G.floor,V.z]})
  const interactions=createVehicleInteractions(ctx,vehicle)
  return {...vehicle,interactions,
    update(power,wet,player,dt,resting,view,silent){
      interactions.update({player,dt,resting,view,silent})
      vehicle.update(power,wet,ctx.weather?.daylight??ctx.lighting?.daylight??0,(interactions.cabinLights||interactions.running)?1:.10)
    },
    get headlights(){return interactions.headlights},
    get cabinLights(){return interactions.cabinLights},
    get seated(){return interactions.seated}
  }
}
