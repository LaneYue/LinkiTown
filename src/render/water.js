// Shared by the experimental canal views. All wave and caustic coordinates
// stay on the water plane as the camera pans. UV distortion is applied only
// when reading the reflection, not to the wall or its silhouette.
export const canalLight=`
  uniform vec3 uHorizon,uSun,uSunColor;
  uniform float uLamps,uDay,uWaves;

  float lightNet(vec2 p,float t){
    p+=.29*vec2(sin(1.6*p.y+t),cos(1.4*p.x-.75*t));
    vec2 cell=floor(p),f=fract(p);
    float a=4.,b=4.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 offset=vec2(float(x),float(y));
      vec2 id=cell+offset;
      vec2 phase=6.283*vec2(hash(id),hash(id+14.64));
      vec2 delta=offset+.5+.34*sin(phase+t)-f;
      float d=dot(delta,delta);
      b=min(b,max(a,d));
      a=min(a,d);
    }
    return 1.-smoothstep(.01,.13,sqrt(b)-sqrt(a));
  }

  vec3 canal(vec2 p,vec2 uv,float wave,float rings,float fade,float lamps){
    vec3 v=normalize(cameraPosition-vWorldPos);
    float range=length(cameraPosition-vWorldPos);
    float nearby=1.-smoothstep(6.,22.,range);
    float t=uTime*.75;
    float ripples=noise(vec2(p.x*3.8-t*.85,p.y*13.6+t*.42))-.5;
    float chop=noise(vec2(p.x*12.2+t,p.y*29.2-t*1.3))-.5;
    float detail=1.-smoothstep(.026,.16,max(fwidth(p.x),fwidth(p.y)));
    vec2 tilt=vec2(wave*.21+ripples*.072,ripples*.135+wave*.094+chop*.058*detail)*uWaves;
    tilt*=.53+.47*detail;
    vec3 n=normalize(vec3(tilt.x,1.,tilt.y));
    float grazing=1.-clamp(dot(n,v),0.,1.);
    float fresnel=.13+.72*pow(grazing,2.2);
    vec2 screen=(mat3(viewMatrix)*vec3(tilt.x,0.,tilt.y)).xy;
    vec2 offset=vec2(screen.x*.112,screen.y*.18+tilt.y*.14+rings*.008);
    vec2 st=uv+offset*(.58+nearby*.66);
    float inset=min(min(st.x,st.y),min(1.-st.x,1.-st.y));
    float valid=smoothstep(.001,.047,inset)*fade*uMirrorMix;
    vec3 reflection=mix(uHorizon*vec3(.51,.66,.83),uHorizon*.43,nearby);
    if(valid>0.){
      vec2 blur=vec2(.0008,.0021+.002*abs(ripples));
      vec3 sampleColor=texture2D(uMirror,st).rgb*.5
        +.25*(texture2D(uMirror,st+blur).rgb+texture2D(uMirror,st-blur).rgb);
      reflection=mix(reflection,sampleColor,valid);
    }

    float edge=min(abs(p.y-24.6),abs(p.y-33.6));
    float shallow=exp(-.63*edge);
    vec3 deep=mix(vec3(.009,.027,.077),vec3(.035,.155,.243),uDay);
    vec3 bed=deep*(.79+.38*noise(p*.54+tilt))+
      mix(vec3(.014,.047,.065),vec3(.038,.146,.108),uDay)*shallow;
    if(nearby>0.){
      float net=lightNet(p*1.84+tilt*1.2,t*.78*uWaves);
      float shafts=smoothstep(.16,.78,noise(p*.6+tilt));
      bed+=vec3(.029,.085,.092)*net*nearby*(1.-grazing)*(.19+.71*shallow+.25*uDay)*shafts;
    }
    vec3 result=mix(bed,reflection,fresnel);
    // The north and south LED strips are four metres apart at X = 2 + 4k.
    float across=(fract((p.x+tilt.x*1.8)*.25)-.5)*4.;
    float stripe=exp(-across*across*1.45);
    float breakup=smoothstep(.21,.82,.52+uWaves*(wave*.63+ripples*.61+chop*.42*detail));
    result+=vec3(1.,.55,.25)*uLamps*lamps*exp(-1.10*edge)*(.028+stripe*.48*breakup);
    vec3 ray=reflect(-v,n);
    result+=uSunColor*pow(max(dot(ray,uSun),0.),126.)*.69;
    result+=vec3(.29,.56,.79)*rings*.11;
    return result;
  }
`
