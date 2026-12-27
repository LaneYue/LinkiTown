import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

// A mipmapped HDR frame provides a small lens halo and a broad, low-energy one.
// Glass never writes depth, so the occlusion term follows the shelves behind it.
export function lens(renderer,scene,camera){
  if(!renderer.extensions.has('EXT_color_buffer_float'))return ()=>renderer.render(scene,camera)
  const target=new T.WebGLRenderTarget(1,1,{
    samples:4,type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,
    depthTexture:new T.DepthTexture(1,1)
  })
  const size=new T.Vector2()
  const mat=new T.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{view:{value:target.texture},surface:{value:target.depthTexture},pixel:{value:size},night:{value:1},yard:{value:0},focus:{value:1}},
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 st;
      uniform sampler2D view,surface;
      uniform vec2 pixel;
      uniform float night, yard, focus;
      float eye(vec2 p){
        float z=texture2D(surface,p).r;
        return .055/(1.-z*(1.-.055/195.));
      }
      void main(){
        vec3 rgb=textureLod(view,st,0.).rgb;
        float z=eye(st),ao=0.;
        if(z<58.){
          float a=fract(dot(gl_FragCoord.xy,vec2(.75487766,.56984029)))*6.283;
          vec2 u=vec2(cos(a),sin(a));
          float radius=min(32.,435./max(z,.1));
          for(int i=0;i<12;i++){
            float r=1.+radius*float(i+1)/12.;
            vec2 delta=pixel*u*r;
            float da=z-eye(st+delta),db=z-eye(st-delta);
            float w=z*r*pixel.y*.45;
            float h=da/sqrt(da*da+w*w)+db/sqrt(db*db+w*w);
            ao+=max(h-.17,0.)/(1.+1.6*(da*da+db*db));
            u=mat2(-.73737,.67549,-.67549,-.73737)*u;
          }
        }
        rgb*=max(.53,1.-ao*.058);
        vec3 sm=textureLod(view,st,2.2).rgb;
        if(yard>0.){
          // The fence is in front of the focal plane. Keep close-ups sharp when orbiting a prop.
          float nearDepth=min(3.8,.48*focus);
          vec2 shift=pixel*4.;
          float around=min(min(eye(st+vec2(shift.x,0.)),eye(st-vec2(shift.x,0.))),
                           min(eye(st+vec2(0.,shift.y)),eye(st-vec2(0.,shift.y))));
          float nearBlur=1.-smoothstep(.54*nearDepth,nearDepth,min(z,around));
          // A single coarse mip produces periodic dots on the thin diagonal wires.
          if(nearBlur>0.){
            vec2 d=pixel*2.15;
            vec3 blur=textureLod(view,st,1.95).rgb*2.;
            blur+=textureLod(view,st+d,1.95).rgb+textureLod(view,st-d,1.95).rgb;
            blur+=textureLod(view,st+vec2(d.x,-d.y),1.95).rgb+textureLod(view,st+vec2(-d.x,d.y),1.95).rgb;
            rgb=mix(rgb,blur/6.,yard*nearBlur);
          }
          rgb=mix(rgb,sm,yard*.89*smoothstep(15.,26.,z));
          rgb=mix(rgb,mix(vec3(.69,.77,.84),vec3(.007,.012,.025),night),yard*.84*smoothstep(15.,46.,z));
        }
        vec3 mid=textureLod(view,st,4.8).rgb;
        vec3 wide=textureLod(view,st,6.4).rgb;
        rgb+=(max(sm-.61,vec3(0.))*.10+max(mid-.34,vec3(0.))*.16+max(wide-.19,vec3(0.))*.17)*(.2+.8*night);
        // Keep the lamp housing readable and the blue vending display below clipping.
        if(yard*night>0.){
          vec3 soft=textureLod(view,st,3.5).rgb;
          vec3 haze=max(soft-.69,vec3(0.))*.07+max(mid-.30,vec3(0.))*.11+max(wide-.15,vec3(0.))*.21;
          rgb+=yard*night*haze/(1.+2.*rgb);
          float grey=dot(rgb,vec3(.2126,.7152,.0722));
          rgb=mix(rgb,vec3(grey),.10*yard*night);
        }
        vec2 d=st-.5;
        rgb*=1.-dot(d,d)*.48;
        vec3 excess=max(rgb-.82,vec3(0.));
        rgb=min(rgb,vec3(.82))+.18*(1.-exp(-excess/.18));
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`
  })
  const pass=new FullScreenQuad(mat)
  return (night,yard,focus)=>{
    renderer.getDrawingBufferSize(size)
    target.setSize(size.x,size.y)
    size.set(1/size.x,1/size.y)
    mat.uniforms.night.value=night?1:0
    mat.uniforms.yard.value=yard
    mat.uniforms.focus.value=focus
    renderer.setRenderTarget(target);renderer.render(scene,camera)
    renderer.setRenderTarget(null);pass.render(renderer)
  }
}
