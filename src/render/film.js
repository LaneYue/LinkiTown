import * as T from 'three'
import {depthEffects} from './depth.js'

// Low quality and the study's original reference use RGBA8 + MSAA.
// RGBA16F can support fewer samples than the default framebuffer.
export function filmTarget(renderer,hdr){
  const options={samples:4,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}
  if(hdr&&renderer.extensions.has('EXT_color_buffer_float')){
    const gl=renderer.getContext()
    const counts=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)
    options.samples=Math.max(0,...counts.filter(n=>n<=4))
    options.type=T.HalfFloatType
    options.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
  }
  return new T.WebGLRenderTarget(1,1,options)
}

export function film(renderer,{hdr=false,environment,classicContact=false}={}){
  const target=filmTarget(renderer,hdr)
  const highRange=target.texture.type===T.HalfFloatType
  // The classic reference retains its RGBA8 colour buffer. Resolve the depth it
  // already renders so furniture also makes contact with the floor at night.
  if(classicContact&&!target.depthTexture)target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
  const depth=classicContact||highRange&&environment
  const size=new T.Vector2(),eye=new T.Camera()
  // Indoors the frame is opaque. Mark just the visible part of one package
  // in its alpha channel after the shelf has written depth. Keep RGB intact.
  const mark=new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.OneFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.ZeroFactor
  })
  const mask=new T.Group()
  mask.renderOrder=100
  const mat=new T.ShaderMaterial({
    defines:{TOWN_HDR:highRange,TOWN_STYLE:!!environment},
    uniforms:{picture:{value:target.texture},focus:{value:0},flash:{value:0},outline:{value:0},
      uContact:{value:1},...environment?.uniforms,sceneDepth:{value:target.depthTexture},invProjection:{value:null},eyeWorld:{value:null}},
    vertexShader:'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D picture;
      uniform float focus,flash,outline;
      uniform mat4 invProjection,eyeWorld;
      uniform vec3 uHorizon;
      #ifdef TOWN_STYLE
        uniform float uWet,uDay,uEV,uGrade,uBloom;
        vec3 grade(vec3 color){
          float l=dot(color,vec3(.2126,.7152,.0722));
          float highlights=smoothstep(.18,.85,l);
          vec3 dark=mix(vec3(.92,.987,1.10),vec3(.965,1.,1.055),uDay);
          vec3 sunlit=mix(vec3(1.035,1.,.957),vec3(1.04,1.005,.955),uDay);
          vec3 shaped=color*mix(dark,sunlit,highlights);
          shaped+=vec3(.002,.004,.009)*(1.-highlights)*(.38+.62*uWet);
          // Preserve white labels and the separation of emissive colors.
          return mix(color,shaped,uGrade*(1.-smoothstep(.75,1.1,l)));
        }
      #endif
      varying vec2 v;
      ${depth?depthEffects:''}
      void main(){
        vec4 a=textureLod(picture,v,focus*2.75);
        ${depth&&environment?'if(uFocusMetres>0.&&focus==0.&&outline==0.)a.rgb=focusAt(v,a.rgb);':''}
        vec4 b=textureLod(picture,v,3.);
        vec4 c=textureLod(picture,v,5.);
        vec3 glow=max(b.rgb-.49,0.)*.14+max(c.rgb-.25,0.)*.18;
        #ifdef TOWN_STYLE
          // Fade distant terrain into the sky before its outer edge, also without a depth texture.
          vec3 eye=eyeWorld[3].xyz;
          if(eye.y>9.){
            vec3 ray=mat3(eyeWorld)*(invProjection*vec4(v*2.-1.,0.,1.)).xyz;
            if(ray.y<0.){
              vec2 ground=eye.xz-ray.xz*(eye.y/ray.y);
              float haze=smoothstep(9.,24.,eye.y)*smoothstep(126.,228.,length(ground));
              a.rgb=mix(a.rgb,uHorizon,haze);
            }
          }
          float exposure=exp2(uEV-.12*uDay);
          a.rgb*=exposure;
          vec3 nearBloom=max(b.rgb*exposure-.36,0.);
          vec3 farBloom=max(c.rgb*exposure-.23,0.);
          glow=(smoothstep(0.,.29,nearBloom)*nearBloom*.116+
                smoothstep(0.,.21,farBloom)*farBloom*.137);
          // Limit the halo fed by HDR emitters and keep small print on white
          // cards from filling with light from the neighbouring card.
          float paper=smoothstep(.35,.76,min(b.r,min(b.g,b.b))*exposure);
          glow*=uBloom*(1.-.68*paper)/(1.+2.1*max(glow.r,max(glow.g,glow.b)));
        #endif
        vec2 p=v-.5;
        vec3 color=a.rgb*(1.-.43*dot(p,p));
        ${depth?'if(focus==0.)color=applyDepth(color,v);':''}
        #if defined(TOWN_HDR) || defined(TOWN_STYLE)
          color+=glow*vec3(1.,.85,.71)*(1.-min(a.rgb,vec3(1.))*.6)+flash*vec3(.23,.39,.56)*(.24+a.rgb);
          #ifdef TOWN_STYLE
            color=grade(color);
          #endif
          // Roll off highlights once, in linear light, before the UI outline.
          float peak=max(max(color.r,color.g),color.b);
          #ifdef TOWN_STYLE
            if(peak>.68)color*=(.68+.32*(1.-exp(-3.125*(peak-.68))))/peak;
          #else
            if(peak>.74)color*=(.74+.26*(1.-exp(-3.84615*(peak-.74))))/peak;
          #endif
        #else
          color+=glow*vec3(1.,.85,.71)*(1.-a.rgb*.6)+flash*vec3(.23,.39,.56)*(.24+a.rgb);
        #endif
        float alpha=clamp(a.a+dot(glow,vec3(.23))+flash*.3,0.,1.);
        if(outline>0.){
          alpha=1.;
          if(b.a<.999){
            // A warm light rim and a dark outer keyline, readable against
            // both the bright shelf boards and the dark drink labels.
            float edge=1.-textureLod(picture,v,outline).a;
            float light=1.-textureLod(picture,v,outline-1.12).a;
            vec3 rim=mix(vec3(.008,.043,.062),vec3(1.,.84,.31),smoothstep(.04,.17,light));
            color=mix(color,rim,smoothstep(.026,.18,edge)*a.a);
            color+=vec3(.054,.033,.008)*(1.-a.a);
          }
        }
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
        gl_FragColor.rgb*=alpha;
      }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  quad.frustumCulled=false
  function render(scene,camera,inspect,flash,item){
    renderer.getDrawingBufferSize(size)
    target.setSize(size.x,size.y)
    if(mask.children.length!==(item?.children.length??0)){
      mask.clear()
      for(const part of item?.children??[]){
        const mesh=new T.Mesh(part.geometry,mark)
        mesh.matrixAutoUpdate=false
        mask.add(mesh)
      }
    }
    const alpha=renderer.getClearAlpha()
    if(item){
      // A shop may move or rebuild the same target while it stays under the cursor.
      for(let i=0;i<item.children.length;i++){
        const part=item.children[i],mesh=mask.children[i]
        mesh.geometry=part.geometry
        mesh.matrix.copy(part.matrixWorld)
        mesh.matrixWorldNeedsUpdate=true
      }
      renderer.setClearAlpha(1)
      scene.add(mask)
    }
    const output=renderer.getRenderTarget?.()??null
    try{
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
    }finally{
      renderer.setRenderTarget(output)
      if(item){
        scene.remove(mask)
        renderer.setClearAlpha(alpha)
      }
    }
    mat.uniforms.outline.value=item?T.MathUtils.clamp(2.67+Math.log2(renderer.getPixelRatio()),1.5,3):0
    mat.uniforms.focus.value=inspect?1:0
    mat.uniforms.flash.value=flash
    if(depth||environment){
      mat.uniforms.invProjection.value=camera.projectionMatrixInverse
      mat.uniforms.eyeWorld.value=camera.matrixWorld
    }
    renderer.render(quad,eye)
  }
  render.hdr=highRange
  render.dispose=()=>{
    mask.clear()
    mark.dispose()
    mat.dispose()
    quad.geometry.dispose()
    target.dispose()
  }
  return render
}
