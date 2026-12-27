// Device depth -> view metres, independent of the colour attachment format.
// Do not darken the sky or reuse the product outline channel for occlusion.
export const depthEffects=`
  uniform sampler2D sceneDepth;
  uniform mat4 invProjection,eyeWorld;
  uniform vec3 uHorizon;
  uniform float uContact,uFocusMetres;

  vec3 toEye(vec2 uv){
    float d=textureLod(sceneDepth,uv,0.).r;
    vec4 p=invProjection*vec4(uv*2.-1.,d*2.-1.,1.);
    return p.xyz/p.w;
  }
  float occluder(vec2 uv,vec3 p,vec3 n){
    vec3 delta=toEye(uv)-p;
    float d=max(.001,length(delta));
    return max(0.,dot(delta,n)/d-.075)*(1.-smoothstep(.035,.52,d));
  }
  // Study-only focus. Keep the sharp side of foreground silhouettes from
  // contaminating samples behind them. Gameplay leaves uFocusMetres at zero.
  vec3 focusAt(vec2 uv,vec3 sharp){
    float z=max(.01,-toEye(uv).z);
    float coc=smoothstep(.10,.92,abs(1.-uFocusMetres/z));
    if(coc<=.001)return sharp;
    vec2 pixels=vec2(textureSize(picture,0));
    float radius=coc*clamp(pixels.y/100.,3.,12.);
    float lod=max(0.,log2(max(1.,radius*.32)));
    vec3 sum=sharp;
    float weight=1.;
    for(int i=0;i<12;i++){
      float angle=2.399963*float(i);
      vec2 st=uv+radius*sqrt((float(i)+.5)/12.)*vec2(cos(angle),sin(angle))/pixels;
      float sampleZ=-toEye(st).z;
      float w=z>uFocusMetres?smoothstep(.93,1.18,sampleZ/uFocusMetres):
        1.-smoothstep(.86,1.08,sampleZ/uFocusMetres);
      // Avoid pulling a different depth layer back into a rejected tap via
      // its mip footprint, even along the edge of a thin sign.
      float sameLayer=1.-smoothstep(.015,.08,abs(sampleZ-z)/z);
      sum+=textureLod(picture,st,lod*sameLayer).rgb*w;
      weight+=w;
    }
    return mix(sharp,sum/weight,coc);
  }
  vec3 applyDepth(vec3 color,vec2 uv){
    vec3 p=toEye(uv);
    float distanceZ=-p.z;
    if(distanceZ<18.&&uContact>0.){
      vec2 pixels=vec2(textureSize(sceneDepth,0));
      // At a silhouette choose the neighbour on our own side of the depth
      // break. A forward difference alone smears thin legs onto the wall.
      vec2 dx=vec2(1./pixels.x,0.),dy=vec2(0.,1./pixels.y);
      vec3 left=p-toEye(uv-dx),right=toEye(uv+dx)-p;
      vec3 down=p-toEye(uv-dy),up=toEye(uv+dy)-p;
      vec3 normal=cross(abs(left.z)<abs(right.z)?left:right,abs(down.z)<abs(up.z)?down:up);
      normal*=inversesqrt(max(dot(normal,normal),1.e-18));
      float r=clamp(.145*pixels.y/(max(distanceZ,.01)*invProjection[1][1]),5.,52.);
      float sum=0.;
      // Interleave near and wide radii in a deterministic spiral. No time
      // jitter or random pixels on signage when the camera comes to rest.
      vec2 dir=vec2(1.,0.);
      for(int i=0;i<16;i++){
        float t=(float(i)+.5)/16.;
        vec2 delta=dir*max(1.45,r*t*(.34+.66*t))/pixels;
        sum+=occluder(uv+delta,p,normal);
        dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
      }
      float amount=(1.-exp(-sum*.156))*(1.-smoothstep(10.,18.,distanceZ));
      float emitter=smoothstep(.64,1.38,dot(color,vec3(.2126,.7152,.0722)));
      color*=1.-uContact*min(.61,amount)*(1.-emitter);
    }
    #ifdef TOWN_STYLE
    // A local layer above the river only. The regular distance fog stays in
    // each material. Leave the horizon, nearby shop interiors and sky alone.
    vec3 world=(eyeWorld*vec4(p,1.)).xyz;
    float bank=(1.-smoothstep(0.,3.6,world.y+2.6))*(1.-smoothstep(6.,17.,abs(world.z-29.1)));
    float mist=bank*smoothstep(7.,36.,distanceZ)*(1.-smoothstep(65.,120.,distanceZ));
    return mix(color,uHorizon*.88,mist*(.14+.13*uWet+.055*uDay));
    #else
      return color;
    #endif
  }
`
