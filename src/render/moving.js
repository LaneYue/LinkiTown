import * as T from 'three'
import {sunShadow} from './sun.js'
import {probeGLSL} from './probes.js'

// Dynamic parts read the same world-space irradiance and static visibility as
// buildings. A low-end program does not declare or bind a depth sampler.
export function movingMaterial(environment){
  if(!environment)return new T.MeshBasicMaterial({vertexColors:true})
  const u=environment.uniforms
  const {uSun,uSunColor,uSkyLight,uBounce,uDay}=u
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.fog),uSun,uSunColor,uSkyLight,uBounce,uDay}
  if(environment.shadows){
    const {uCast,uSunDepth,uSunMatrix,uShadowTexel}=u
    Object.assign(uniforms,{uCast,uSunDepth,uSunMatrix,uShadowTexel})
  }
  if(environment.probes){
    const {uProbeGrid,uProbeArea,uIndirect}=u
    Object.assign(uniforms,{uProbeGrid,uProbeArea,uIndirect})
  }
  return new T.ShaderMaterial({
    name:'town-moving',
    uniforms,defines:environment.shadows?{TOWN_SHADOWS:1,TOWN_PROBES:!!environment.probes}:{},
    vertexColors:true,fog:true,clipping:true,
    vertexShader:`
      #include <common>
      #include <fog_pars_vertex>
      #include <clipping_planes_pars_vertex>
      varying vec3 pigment,world,norm;
      void main(){
        pigment=color;
        norm=inverseTransformDirection(normalMatrix*normal,viewMatrix);
        world=(modelMatrix*vec4(position,1.)).xyz;
        vec4 mvPosition=viewMatrix*vec4(world,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        #include <clipping_planes_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      #include <clipping_planes_pars_fragment>
      varying vec3 pigment,world,norm;
      uniform vec3 uSun,uSunColor,uSkyLight,uBounce;
      uniform float uDay;
      ${sunShadow}
      ${probeGLSL}
      void main(){
        #include <clipping_planes_fragment>
        vec3 n=normalize(norm);
        float nl=dot(n,uSun);
        float visibility=sunVisibility(world,n,nl);
        vec3 ambient=mix(uBounce,uSkyLight,n.y*.5+.5);
        ambient=indirectLight(ambient,townProbe(world),uDay);
        vec3 key=uSunColor*(.46*max(nl,0.)+.19*smoothstep(-.08,.42,nl))*visibility;
        // Retain a soft local fill from the street lamps at night.
        vec3 fill=mix(vec3(.49,.39,.32),vec3(.045),uDay);
        gl_FragColor=vec4(pigment*(ambient+fill+key),1.);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`
  })
}

// The receiver moves with its parent. One feathered footprint on the known
// ground plane avoids a second shadow map and is never part of picking.
export function addContact(parent,environment,width,length,height){
  if(!environment)return
  const contact=new T.Mesh(new T.PlaneGeometry(width,length),new T.ShaderMaterial({
    name:'ground-contact',
    uniforms:{uContact:environment.uniforms.uContact},
    transparent:true,depthWrite:false,clipping:true,
    vertexShader:`
      #include <clipping_planes_pars_vertex>
      varying vec2 p;
      void main(){
        p=uv*2.-1.;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader:`
      #include <clipping_planes_pars_fragment>
      varying vec2 p;
      uniform float uContact;
      void main(){
        #include <clipping_planes_fragment>
        vec2 fade=1.-smoothstep(vec2(.32),vec2(1.),abs(p));
        gl_FragColor=vec4(.006,.008,.015,.49*uContact*fade.x*fade.y);
      }`
  }))
  contact.name='ground-contact'
  contact.rotation.x=-Math.PI/2
  contact.position.y=height
  contact.raycast=()=>{}
  parent.add(contact)
  return contact
}
