import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

// Contact darkening in screen space keeps the movable section free of baked-in ghosts.
export function lighting(renderer,scene){
  if(!renderer.extensions.has('EXT_color_buffer_float'))return camera=>renderer.render(scene,camera)
  const target=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,samples:4,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,
    depthTexture:new T.DepthTexture(1,1)
  })
  // Release the old context's dispose handlers before the next resize.
  renderer.domElement.addEventListener('webglcontextlost',()=>target.dispose())
  const size=new T.Vector2(),range=new T.Vector2()
  const material=new T.ShaderMaterial({
    uniforms:{frame:{value:target.texture},depth:{value:target.depthTexture},pixel:{value:size},range:{value:range}},
    depthWrite:false,depthTest:false,
    vertexShader:'varying vec2 tc;void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 tc;
      uniform sampler2D frame,depth;
      uniform vec2 pixel,range;
      float distanceAt(vec2 p){
        float d=texture2D(depth,p).r;
        return range.x/(1.-d*(1.-range.x/range.y));
      }
      void main(){
        vec3 rgb=textureLod(frame,tc,0.).rgb;
        float z=distanceAt(tc),a=0.;
        if(z<50.){
          float phi=fract(dot(gl_FragCoord.xy,vec2(.75487766,.56984029)))*6.2832;
          vec2 dir=vec2(sin(phi),cos(phi));
          float radius=clamp(.202/(z*pixel.y),6.,47.);
          for(int i=0;i<12;i++){
            float r=1.+radius*float(i+1)/12.;
            vec2 uv=dir*r*pixel;
            float p=z-distanceAt(tc+uv),q=z-distanceAt(tc-uv);
            float s=max(.001,z*pixel.y*r*.71);
            float horizon=p/sqrt(p*p+s*s)+q/sqrt(q*q+s*s);
            a+=max(horizon-.114,0.)/(1.+7.*(p*p+q*q));
            dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
          }
          rgb*=max(.477,1.-.068*a);
        }
        vec3 smallGlow=textureLod(frame,tc,2.4).rgb;
        vec3 largeGlow=textureLod(frame,tc,4.2).rgb;
        rgb+=.141*max(smallGlow-.845,vec3(0.))+.106*max(largeGlow-.464,vec3(0.));
        vec2 d=tc-.5;
        gl_FragColor=vec4(rgb*(1.-.412*dot(d,d)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const pass=new FullScreenQuad(material)
  return camera=>{
    if(camera.isOrthographicCamera){renderer.render(scene,camera);return}
    renderer.getDrawingBufferSize(size)
    target.setSize(size.x,size.y)
    size.set(1/size.x,1/size.y)
    range.set(camera.near,camera.far)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    pass.render(renderer)
  }
}
