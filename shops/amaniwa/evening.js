import {PI,wood,metal,silk,lit,cedar,oak,brass,ink,cream} from './palette.js'

// A small, self-contained coastal railway film. The coordinates belong to
// the physical 16:9 panel. No video, image downloads or global controls.
export const seascape=`
  float boxMask(vec2 p,vec2 size){
    vec2 q=abs(p)-size;
    return 1.-smoothstep(-.002,.002,max(q.x,q.y));
  }
  vec3 coast(vec2 uv,float t){
    float x=uv.x,y=uv.y;
    vec2 p=vec2((x-.692)*1.7778,y-.56);
    float sun=length(p);
    vec3 glow=vec3(1.93,.94,.39);
    vec3 sky=mix(vec3(1.34,.47,.228),vec3(.054,.136,.357),smoothstep(.37,1.,y));
    sky+=glow*(.37*exp(-sun*4.)+1.-smoothstep(.089,.095,sun));
    vec2 drift=uv*vec2(1.7,5.)+vec2(.007*t,0.);
    float haze=texture2D(fibers,drift*.42).b+texture2D(fibers,drift).r*.08;
    sky=mix(sky,vec3(.94,.518,.377),.43*smoothstep(.555,.662,haze));
    for(int i=0;i<3;i++){
      float l=float(i),k=x*11.+l*2.8;
      float hill=.446-.064*l+.048*sin(k)+.026*sin(2.16*k)+.006*sin(8.*k)+.003*cos(k*23.);
      sky=mix(sky,mix(vec3(.25,.154,.24),vec3(.024,.064,.108),l*.48),1.-smoothstep(hill,hill+.004,y));
    }
    if(y<.306){
      vec2 r=vec2(x*8.,y*45.-t*.33);
      float wave=texture2D(fibers,r*.14).r-.5;
      float glitter=smoothstep(.05,.21,wave);
      sky=mix(vec3(.014,.047,.091),vec3(.25,.244,.333),y*3.2)+wave*.119;
      sky+=glow*exp(-abs(p.x+wave*.26)*13.)*(.21+glitter);
    }
    vec3 coal=vec3(.007,.012,.034);
    if(y>.204&&y<.223||abs(fract(x*4.)-.5)<.021&&y<.21)sky=coal;
    float pos=mod(t*.091,2.42)-.31-x;
    if(pos>=0.&&pos<1.02){
      vec2 q=vec2(mod(pos,.204)-.102,y-.276);
      sky=mix(sky,vec3(.061,.086,.13),boxMask(q,vec2(.1,.048)));
      if(abs(q.y+.027)<.006)sky=vec3(.61,.117,.041);
      if(abs(q.x)<.091)sky=mix(sky,vec3(1.67,.831,.328),boxMask(vec2(mod(pos,.034)-.017,q.y-.009),vec2(.012,.02)));
      if(abs(q.x)<.083&&abs(q.y-.052)<.005)sky=coal;
    }
    float pole=fract(x*2.52+.46)-.5;
    if(y>.212&&(abs(pole)<.0065&&y<.478||abs(y-.446)<.004&&abs(pole)<.086||
       abs(y-.398-.18*pow(abs(pole)-.5,2.))<.002))sky=coal;
    if(y<.069+.02*sin(x*28.)+.007*sin(x*266.))sky=coal;
    return sky*(.79+.22*sin(uv.x*3.14))+.013;
  }
`

export function evening(s){
  const {box:B,line,group,cyl:C,ring,ground:g,animate,action,state,say,block,uniforms}=s
  const unit=group(g,2.059,0,-1.389)
  unit.rotation.y=PI/2
  for(let j=-15;j<=15;j++)
    B(unit,j*.069,1.43,0,.045,2.552,.037,j%2?0x64432f:0x77533f)
  B(unit,0,.513,.088,2.1,.041,.183,oak)
  B(unit,0,.254,.088,2.1,.038,.18,cedar)
  for(let x of [-1.019,-.437,.437,1.019]){
    B(unit,x,.369,.085,.04,.26,.174,cedar)
    B(unit,x,.188,.106,.034,.096,.043,ink,metal)
  }
  for(const i of [-1,1]){
    B(unit,i*.729,.383,.174,.535,.203,.029,0x583327)
    for(let n=-7;n<=7;n++)B(unit,i*.729+n*.034,.382,.192,.017,.195,.015,oak)
    const speaker=group(unit,.876*i,.538,.097)
    B(speaker,0,.18,0,.218,.36,.163,0x3b2f29,wood,0,.009)
    B(speaker,0,.18,.081,.198,.339,.013,ink,silk)
    for(const [y,r] of [[.115,.077],[.267,.036]]){
      C(speaker,0,y,.094,r,.012,0x0e131b,metal,r*.926,[PI/2,0,0],32)
      ring(speaker,0,y,.1,r,.003,brass,metal,[0,0,0])
      s.ball(speaker,0,y,.098,r*.366,r*.366,.015,0x413939,metal)
    }
  }
  for(let i=0;i<3;i++){
    B(unit,-.263,.304+.049*i,.112,.257,.047,.157,[0x833932,0x304858,0xc9b891][i],silk)
    for(const x of [-.358,-.167])B(unit,x,.308+.049*i,.192,.005,.036,.003,brass)
  }
  const panel=group(unit)
  B(panel,.141,.376,.116,.454,.156,.146,ink,metal,0,.013)
  for(const x of [.271,.327])C(panel,x,.366,.193,.022,.02,brass,metal,.022,[PI/2,0,0])
  B(panel,.053,.381,.191,.166,.029,.006,0xffab49,lit)
  B(panel,0,1.353,.065,1.423,.824,.082,0x151719,metal,0,.024)
  B(panel,0,1.353,.109,1.376,.774,.014,0x17212c,11)
  B(panel,0,.954,.114,.042,.004,.003,brass,metal)
  const remote=group(g,2.978,.536,-1.21)
  remote.rotation.y=1.092
  B(remote,0,0,0,.063,.027,.167,ink,metal,0,.009)
  for(let i=-1;i<=1;i++)for(let j=0;j<4;j++)
    C(remote,i*.016,.014,.012*j-.055,.0045,.003,!j&&!i?0xd74629:cream,0,.0045,0,8)
  ring(remote,0,.015,.03,.017,.003,0xa69b8f)
  block(2.14,-1.389,.178,2.08,0,.409)
  function switchTV(){
    state.quiet=!state.quiet
    say(state.quiet?'关掉电视，只剩檐下的雨声。':'海岸线的黄昏。电车正经过海上的铁桥。')
  }
  action(panel,'开关电视',switchTV,3)
  action(remote,'电视遥控器',switchTV)
  animate(({dt})=>{uniforms.tv.value=s.approach(uniforms.tv.value,state.quiet?0:1,dt,9)})
}
