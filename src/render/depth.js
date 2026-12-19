// Device depth -> view metres. Only the experimental HDR pass samples depth.
// Do not darken the sky or reuse the product outline channel for occlusion.
export const depthEffects=`
  uniform sampler2D sceneDepth;
  uniform mat4 invProjection,eyeWorld;
  uniform vec3 uHorizon;
  uniform float uWet,uDay,uContact;

  vec3 toEye(vec2 uv){
    float d=texture2D(sceneDepth,uv).r;
    vec4 p=invProjection*vec4(uv*2.-1.,d*2.-1.,1.);
    return p.xyz/p.w;
  }
  float occluder(vec2 uv,vec3 p,vec3 n){
    vec3 delta=toEye(uv)-p;
    float d=max(.001,length(delta));
    // Reject self-occlusion and depth discontinuities outside the local 32 cm.
    return max(0.,dot(delta,n)/d-.08)*(1.-smoothstep(.05,.32,d));
  }
  vec3 applyDepth(vec3 color,vec2 uv){
    vec3 p=toEye(uv);
    vec3 normal=cross(dFdx(p),dFdy(p));
    normal*=inversesqrt(max(dot(normal,normal),1.e-18));
    float distanceZ=-p.z;
    if(distanceZ<18.&&uContact>0.){
      vec2 pixels=vec2(textureSize(sceneDepth,0));
      float r=clamp(.125*pixels.y/(max(distanceZ,.01)*invProjection[1][1]),3.,16.);
      vec2 span=r/pixels;
      float sum=0.;
      for(int i=0;i<8;i++){
        float angle=float(i)*.78539816;
        vec2 delta=vec2(cos(angle),sin(angle))*span*mix(.42,1.,mod(float(i),2.));
        sum+=occluder(uv+delta,p,normal);
      }
      float amount=min(.36,sum*.159)*(1.-smoothstep(10.,18.,distanceZ));
      color*=1.-uContact*amount;
    }
    // A local layer above the river only. The regular distance fog stays in
    // each material. Leave the horizon, nearby shop interiors and sky alone.
    vec3 world=(eyeWorld*vec4(p,1.)).xyz;
    float bank=(1.-smoothstep(0.,3.6,world.y+2.6))*(1.-smoothstep(6.,17.,abs(world.z-29.1)));
    float mist=bank*smoothstep(4.,32.,distanceZ)*(1.-smoothstep(65.,120.,distanceZ));
    return mix(color,uHorizon*.88,mist*(.16+.15*uWet+.08*uDay));
  }
`
