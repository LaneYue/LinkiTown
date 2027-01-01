import * as T from 'three'

// The existing distant window texture is used only in a thin horizontal band.
// The dome follows the active view, including the reflected camera.
export function skyDome(environment,windows){
  const material=new T.ShaderMaterial({
    uniforms:{...environment.uniforms,windows:{value:windows}},
    depthWrite:false,side:T.BackSide,
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader:`
      uniform sampler2D windows;
      uniform vec3 uZenith,uHorizon,uSun;
      uniform float uDay,uWet;
      varying vec3 direction;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),s=fract(p);
        s=s*s*(3.-2.*s);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),s.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),s.x),s.y);
      }
      void main(){
        vec3 ray=normalize(direction);
        float elevation=max(ray.y,0.);
        float h=pow(clamp(elevation*1.25,0.,1.),.62);
        vec3 sky=mix(uHorizon,uZenith,h);
        float facing=max(0.,dot(ray,uSun));
        vec2 p=ray.xz*1.45/(elevation+.11)+vec2(9.2,3.);
        p+=.36*vec2(noise(p*2.),noise(p*3.+.5));
        float field=noise(p)*.46+noise(p*2.12)*.27+noise(p*4.4)*.14+noise(p*9.7)*.08+noise(p*25.)*.05;
        float cloud=smoothstep(.51,.78,field)*smoothstep(.01,.14,elevation);
        vec3 cloudLight=mix(uHorizon*1.21,vec3(1.17,1.12,1.08),uDay);
        sky=mix(sky,cloudLight,cloud*mix(.43,.92,uDay));
        sky+=mix(vec3(.10,.13,.25),vec3(1.,.82,.56),uDay)
          *(pow(facing,11.)*.36+pow(facing,180.)*.74+smoothstep(.9994,.9998,facing)*1.4)*(1.-uWet*.9);
        float azimuth=atan(ray.x,ray.z)/6.2831853;
        vec3 city=texture2D(windows,vec2(fract(azimuth),.49+ray.y*.48)).rgb;
        float skyline=(1.-smoothstep(.055,.245,elevation))*(1.-uDay);
        // Fade at the cylindrical seam and keep the western sea horizon clear.
        skyline*=smoothstep(0.,.045,abs(azimuth))*smoothstep(-.6,-.2,ray.x);
        sky=mix(sky,city,skyline*mix(.54,.33,uWet));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  })
  const dome=new T.Mesh(new T.SphereGeometry(1,40,24),material)
  dome.frustumCulled=false
  dome.renderOrder=-3
  return dome
}
