import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// A rotating street panorama would make mirror-finished steel go black. The
// instruments reflect a little soft-box, the amber bar and a cool window,
// all in the station's own space, not a second reflection/render pass.
function finishes(ctx) {
  const chunks=ctx?.lighting?.chunks
  const vertexShader=chunks?`
      ${chunks.vertexPars}
      attribute vec4 tint;
      varying vec4 ink;
      varying vec3 local, vNormal, vEye, masterNormal;
      void main(){
        ink=tint;
        local=position;
        masterNormal=normal;
        ${chunks.vertexWorld}
        vNormal=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        vEye=-p.xyz;
        ${chunks.vertexTail}
      }`:`
      attribute vec4 tint;
      varying vec4 ink;
      varying vec3 local, vNormal, vEye, masterNormal;
      void main(){
        ink=tint;
        local=position;
        masterNormal=normal;
        vNormal=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        vEye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`
  const fragmentShader=`
      ${chunks?chunks.fragmentPars:''}
      varying vec4 ink;
      varying vec3 local, vNormal, vEye, masterNormal;
      float belt(float y,float c,float w){float t=(y-c)/w;return exp(-t*t);}
      void main(){
        ${chunks?'#include <clipping_planes_fragment>':''}
        float face=gl_FrontFacing?1.:-1.;
        vec3 n=normalize(masterNormal)*face;
        vec3 eye=normalize(vEye), facing=normalize(vNormal)*face;
        vec3 ref=reflect(-eye,facing);
        float sun=max(dot(n,vec3(-.36,.83,.42)),0.);
        float front=max(dot(n,vec3(.76,.12,.61)),0.);
        float sheen=ink.a;
        vec3 tint=pow(ink.rgb,vec3(2.2));
        float nearBase=smoothstep(.0,.095,local.y);
        vec3 color=tint*(.37+.59*sun+.25*front+.15*max(n.z,0.))*(.76+.24*nearBase);
        float lamp=belt(ref.x,-.24,.42)*belt(ref.y,.38,.085);
        float strip=belt(ref.x,.55,.09)*belt(ref.y,.02,.62);
        float fres=pow(1.-clamp(dot(facing,eye),0.,1.),3.);
        if(sheen>.61){
          float y=ref.y+.14*ref.x;
          float streak=sin(local.y*730.+local.x*2.2)+.37*sin(local.y*227.+local.x*4.);
          vec3 room=vec3(.27,.22,.18)+.14*sin(y*5.);
          room+=vec3(.86,.83,.80)*belt(y,.40,.12)+vec3(.47,.35,.23)*belt(y,-.30,.085);
          room+=vec3(.28,.35,.39)*belt(ref.x,.02,.09);
          color=tint*(room+.098+.17*sun+.013*streak+.037*cos(local.x*19.));
          // Strip of espresso reflected on the polished splashback.
          color*=1.-.39*belt(local.y,.161,.09)*smoothstep(.65,1.,n.z);
        }
        color+=sheen*(vec3(1.,.82,.57)*lamp+vec3(.47,.61,.67)*strip+.20*fres);
        #ifdef TOWN_LIGHTING
          vec3 Nw=normalize(vTownWorldNormal)*face;
          vec3 Vw=normalize(cameraPosition-vTownWorldPos);
          float mRough=sheen>.61?.20:(sheen>.17?.24:.55);
          float mMetal=sheen>.61?.88:0.;
          float shineW=specular(Nw,Vw,uSun,mRough,mix(.04,.22,mMetal));
          float nprW=sheen>.17?uNprSpecular:0.;
          float specW=shapeSpecular(shineW,mRough,nprW,.18,.10);
          color+=uSkyLight*tint*.14*uDay+uSunColor*mix(vec3(1.),tint,mMetal)*specW*.28*uDay;
        #endif
        // Darken crevices at the backsplash overhang and under the cup rail.
        float hood=(1.-smoothstep(.05,.14,local.z))*(1.-smoothstep(.48,.55,abs(local.x)));
        color*=1.-.33*hood*belt(local.y,.319,.058);
        gl_FragColor=vec4(color,1.);
        ${chunks?chunks.fragmentTail:'#include <colorspace_fragment>'}
      }`
  return ctx?.lighting
    ?ctx.lighting.createShaderMaterial({side:T.DoubleSide,vertexShader,fragmentShader,receiveShadow:false})
    :new T.ShaderMaterial({side:T.DoubleSide,vertexShader,fragmentShader})
}

const {PI,sin,cos}=Math
const iron=0x20282a, black=0x14181a, brass=0xd5a573, chrome=0xe2e1dc, jade=0x234b47
const ivory=0xffefd3, walnut=0x955333, silver=0xbdbab2, tea=0x793c21
const vec=([x,y,z])=>new T.Vector3(x,y,z)

// One indexed mesh per service station. Its real surfaces double as pick
// targets so there is no detached clickable box in the way of the pastry case.
function tools(root,mat) {
  const p=[],n=[],rgba=[],tri=[]
  const pt=new T.Vector3(),norm=new T.Vector3()
  function append(g,x,y,z,color,shine,rotation) {
    const {position,normal}=g.attributes, base=p.length/3
    const q=rotation?.isQuaternion ? rotation : new T.Quaternion().setFromEuler(new T.Euler(...(rotation??[])))
    for(let i=0;i<position.count;i++){
      pt.fromBufferAttribute(position,i).applyQuaternion(q)
      norm.fromBufferAttribute(normal,i).applyQuaternion(q)
      p.push(x+pt.x,y+pt.y,z+pt.z);n.push(norm.x,norm.y,norm.z)
      rgba.push(color>>16,(color>>8)&255,color&255,Math.round(255*shine))
    }
    if(g.index)for(const j of g.index.array)tri.push(j+base)
    else for(let i=0;i<position.count;i++)tri.push(i+base)
    g.dispose()
  }
  function finish(name,parent=root){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
    g.setAttribute('tint',new T.Uint8BufferAttribute(rgba,4,true))
    g.setIndex(tri.slice())
    const mesh=new T.Mesh(g,mat)
    mesh.name='Sonder / '+name
    parent.add(mesh)
    p.length=n.length=rgba.length=tri.length=0
    return mesh
  }
  const box=(x,y,z,w,h,d,c,s=.05,r=0,rot)=>append(
    r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),x,y,z,c,s,rot)
  const lathe=(x,y,z,profile,c,s=.24,count=20)=>
    append(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),count),x,y,z,c,s)
  const disc=(x,y,z,r,h,c,s=.2,rot,segments=16)=>
    append(new T.CylinderGeometry(r,r,h,segments),x,y,z,c,s,rot)
  function rod(a,b,r,c,s=.7,count=10) {
    const dir=vec(b).sub(vec(a)),length=dir.length()
    const at=vec(a).add(vec(b)).multiplyScalar(.5)
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
    disc(at.x,at.y,at.z,r,length,c,s,q,count)
  }
  function curve(path,r,c,s=.7,steps=11){
    append(new T.TubeGeometry(new T.CatmullRomCurve3(path.map(vec)),steps,r,6),0,0,0,c,s)
  }
  function oval(x,y,z,rx,ry,rz,c,s=.14,rot) {
    append(new T.SphereGeometry(1,9,6).scale(rx,ry,rz),x,y,z,c,s,rot)
  }
  return {box,disc,rod,curve,oval,lathe,finish}
}

// All coordinates below are metres relative to the worktop. The three exposed
// groups have chrome collars, real spout outlets, a warming rack and baskets.
export function mountCoffeeStation(ctx,{x=-3.455,y=.94,z=-2.525}={}) {
  const root=new T.Group()
  root.name='Sonder / coffee and draft station'
  root.position.set(x,y,z)
  ctx.root.add(root)
  const mat=finishes(ctx)
  const {box,disc,rod,curve,oval,lathe,finish}=tools(root,mat)
  const targets={}
  const face=[PI/2,0,0]
  const dial=(x,y,z,r,c,s=.15)=>disc(x,y,z,r,.005,c,s,face,24)
  const needles=[]
  function gauge(x,y,z,r) {
    dial(x,y,z,r,chrome,.94);dial(x,y,z+.003,r*.86,iron)
    dial(x,y,z+.006,r*.75,ivory)
    for(let i=0;i<11;i++){
      const a=(i-5)*.42
      box(x+sin(a)*r*.6,y+cos(a)*r*.6,z+.009,.00165,r*(i%2?.11:.19),.002,
        i>8?0xcb5e31:iron,.05,0,[0,0,-a])
    }
    const needle=new T.Mesh(new T.BoxGeometry(.0027,r*.57,.0018).translate(0,r*.205,0),
      new T.MeshBasicMaterial({color:0xad351e}))
    needle.name='Sonder / pressure needle'
    needle.position.set(x,y,z+.011)
    needle.rotation.z=1.22
    root.add(needle);needles.push(needle)
    dial(x,y,z+.014,r*.092,black)
    for(const v of [-1,1])box(x+v*r*.28,y-.37*r,z+.01,.008,.0017,.001,iron)
  }
  function demitasse(x,y,z,turned=false,side=1) {
    const lift=h=>y+(turned ? .072-h : h)
    const sections=[[0,0],[.026,0],[.028,.009],[.039,.027],[.045,.066],[.045,.071],[.042,.072],[.039,.069],[.036,.04],[.029,.018],[0,.018]]
    lathe(x,y,z,sections.map(([r,h])=>[r,turned ? .072-h : h]),ivory,.19,16)
    curve([[x+.037*side,lift(.055),z],[x+.061*side,lift(.055),z],
      [x+.064*side,lift(.032),z],[x+.035*side,lift(.021),z]],.0055,ivory,.2,8)
    disc(x,lift(.012),z,.0308,.0025,jade,.18)
    if(!turned)disc(x,y+.052,z,.039,.004,0x8f4d24,.25)
  }
  // Vibration feet, drip-tray grating and the brushed enamel boiler housing.
  for(const u of [-.42,.42])for(const v of [-.201,.194]){
    disc(u,.015,v,.044,.03,black,.05)
    disc(u,.038,v,.034,.023,chrome,.88)
  }
  box(0,.067,0,1.057,.057,.565,iron,.12,.014)
  box(0,.106,.175,1.036,.028,.232,chrome,.84,.008)
  box(0,.121,.179,.983,.004,.192,black)
  for(let j=-18;j<=18;j++)box(j*.026,.125,.179,.012,.006,.19,silver,.82)
  box(0,.275,-.103,1.02,.37,.33,jade,.2,.026)
  box(0,.263,.069,.994,.28,.019,silver,.85,.008)
  for(const u of [-.5,.5]){
    box(u,.284,-.068,.074,.4,.39,0x2f5951,.22,.023)
    box(u,.353,.130,.055,.194,.011,brass,.73,.005)
  }
  box(0,.44,-.01,1.078,.155,.55,chrome,.82,.029)
  box(0,.451,.269,1.044,.108,.032,iron,.12,.012)
  box(0,.401,.283,1.02,.007,.012,brass,.68)
  box(0,.51,.01,1.047,.018,.531,ivory,.24,.008)
  box(0,.523,-.005,1.025,.01,.482,0x605b4c,.48)
  for(const i of [-1,1]){
    for(const u of [-.479,.479])rod([u,.524,i*.216],[u,.583,i*.216],.006,brass)
    rod([-.48,.581,i*.216],[.48,.581,i*.216],.0044,chrome,.89)
    rod([i*.48,.581,-.216],[i*.48,.581,.216],.0044,chrome,.89)
    disc(i*.372,.365,.15,.026,.031,brass,.87)
    curve([[i*.372,.361,.15],[i*.413,.326,.18],[i*.46,.264,.181],[i*.43,.158,.219]],
      .008,chrome,.85,12)
    rod([i*.423,.315,.181],[i*.449,.282,.181],.014,iron,.13)
    rod([i*.43,.161,.217],[i*.424,.142,.224],.011,silver,.81)
    dial(i*.445,.448,.289,.038,chrome,.82)
    dial(i*.445,.448,.302,.033,black)
    dial(i*.445,.448,.313,.018,walnut,.18)
    for(let t=0;t<10;t++){
      const a=t*PI/5
      box(i*.445+.027*sin(a),.448+.027*cos(a),.31,.008,.009,.009,iron,.08,0,[0,0,-a])
    }
  }
  for(let j=0;j<2;j++)for(let i=-3;i<=3;i++)
    demitasse(i*.127,.528,j ? .124 : -.079,true,1)
  for(const center of [-.252,0,.252]){
    box(center,.45,.285,.185,.055,.009,0x393c3a,.07,.003)
    for(let j=-2;j<=2;j++){
      const u=center+j*.033
      dial(u,.451,.294,.0122,brass,.72)
      dial(u,.451,.298,.0082,black)
      box(u,.465,.301,.010,.0024,.003,j===0?0xffcea0:0xa78e6b,.03)
    }
    lathe(center,0,.173,[[.086,.369],[.082,.348],[.066,.343],[.064,.323],[.069,.316],[.068,.308],[.052,.301],[.051,.278],[.030,.270],[0,.27]],chrome,.89)
    disc(center,.308,.173,.070,.008,black,.05)
    disc(center,.317,.173,.072,.005,brass,.83)
    rod([center,.298,.212],[center+.022,.287,.261],.017,chrome,.83)
    rod([center+.02,.287,.259],[center+.047,.271,.347],.0195,0x633a25,.2)
    rod([center+.045,.272,.34],[center+.048,.271,.35],.020,brass,.68)
    curve([[center-.023,.244,.173],[center-.022,.261,.173],
      [center,.27,.173],[center+.022,.261,.173],[center+.023,.244,.173]],.005,chrome,.88)
    demitasse(center,.128,.173,false,center>0?-1:1)
  }
  gauge(-.35,.232,.084,.049)
  gauge(.35,.232,.084,.049)
  for(const u of [-.484,.484])for(const v of [.414,.486]){
    dial(u,v,.286,.0058,silver,.73)
    box(u,v,.2888,.008,.0015,.001,black,.03,0,[0,0,.54])
  }
  // A little warm cut-brass seed inlaid between the group buttons.
  for(const u of [-.126,.126]){
    for(const sign of [-1,1])
      oval(u+sign*.006,.461,.2857,.006,.012,.002,brass,.52,[0,0,-sign*.48])
    rod([u,.431,.286],[u,.455,.286],.0016,brass,.62,5)
  }
  for(const u of [-.12,.12]) {
    box(u,.222,.083,.085,.142,.006,0x49504b,.2,.002)
    for(let j=0;j<8;j++)box(u,.173+j*.014,.087,.061,.003,.004,0x222827)
  }
  targets.espresso=finish('three-group espresso')
  // The hopper is separate glass, clear enough for the individual beans at
  // the top to show. A handful of irregular beans suffice at this scale.
  const m=-.749
  box(m,.025,.022,.299,.05,.383,iron,.11,.015)
  box(m,.045,.11,.249,.019,.165,silver,.92,.007)
  box(m,.188,-.068,.188,.318,.142,jade,.16,.025)
  lathe(m,.251,.002,[[.066,0],[.104,.008],[.118,.041],[.111,.137],[.098,.16],[.059,.164]],iron,.22)
  disc(m,.367,.002,.117,.014,brass,.68)
  for(let i=0;i<23;i++){
    const a=i*PI*2/23
    box(m+.112*cos(a),.375,.002+.112*sin(a),.008,.016,.008,0xd6af7b,.72)
  }
  box(m,.307,.116,.127,.061,.039,black,.14,.009)
  box(m,.306,.137,.074,.031,.005,0x425650,.18)
  for(const j of [-1,1])dial(m+j*.05,.308,.138,.006,brass,.78)
  for(let i=-1;i<=1;i++)box(m+.015*i,.306,.14,.006,.015,.002,0xffe4ae)
  lathe(m,.206,.1,[[.024,0],[.027,.01],[.036,.046],[.036,.068]],silver,.84)
  lathe(m,.056,.108,[[.032,0],[.042,.009],[.048,.111],[.044,.114],[.039,.106],[.034,.009]],chrome,.85)
  disc(m,.153,.108,.042,.005,tea,.06)
  lathe(m,.41,.002,[[.033,0],[.035,.043],[.09,.097],[.102,.147],[.101,.184],[0,.184]],0x492615,.13,21)
  for(let i=0;i<39;i++){
    const a=i*2.39996,r=.083*Math.sqrt(i/39)
    oval(m+r*Math.cos(a),.596+(i%3)*.003,.002+r*Math.sin(a),.015,.009,.008,i%4?0x652f19:0x864429,.16,[.2*i,a,.26])
  }
  disc(m,.653,.002,.114,.017,iron,.2)
  disc(m,.664,.002,.109,.006,walnut,.2)
  targets.grinder=finish('burr grinder')
  // A slim conical paper filter and a ribbed porcelain dripper. The server
  // below is hollow; the coffee surface can be seen through the glass.
  const d=.885
  box(d,.012,.018,.313,.024,.30,iron,.13,.007)
  box(d,.025,.038,.266,.009,.22,jade,.11)
  box(d,.03,.154,.071,.005,.022,0xffdda4,.08)
  disc(d,.038,.023,.092,.014,walnut,.16)
  lathe(d,.047,.023,[[.078,0],[.087,.013],[.078,.082],[0,.082]],0x6a3119,.24)
  disc(d,.186,.023,.061,.034,walnut,.22)
  curve([[d+.052,.188,.023],[d+.114,.182,.023],[d+.122,.099,.023],[d+.087,.083,.023]],.008,iron,.14)
  disc(d,.207,.023,.087,.008,ivory,.24)
  lathe(d,.21,.023,[[.028,0],[.085,.116],[.083,.121],[.078,.117],[.021,0]],ivory,.21)
  for(let i=0;i<18;i++){
    const a=i*PI/9
    rod([d+.032*cos(a),.216,.023+.032*sin(a)],[d+.079*cos(a+.23),.312,.023+.079*sin(a+.23)],.0024,0xf6deb2,.21,5)
  }
  disc(d,.308,.023,.071,.005,0x38291d,.12)
  curve([[d+.059,.296,.023],[d+.104,.304,.023],[d+.115,.264,.023],[d+.052,.245,.023]],.006,ivory,.17)
  const k=1.359
  disc(k,.017,-.012,.149,.034,iron,.14)
  lathe(k,.034,-.012,[[0,0],[.121,0],[.139,.015],[.138,.05],[.096,.178],[.09,.20],[.073,.206]],jade,.27,24)
  disc(k,.244,-.012,.093,.01,brass,.75)
  disc(k,.254,-.012,.089,.009,iron,.09)
  disc(k,.267,-.012,.019,.021,walnut,.14)
  oval(k,.28,-.012,.026,.013,.026,walnut)
  curve([[k-.112,.076,-.012],[k-.171,.109,-.012],[k-.211,.231,-.012],[k-.251,.278,-.012],[k-.282,.271,-.012]],.012,brass,.8,17)
  curve([[k+.08,.205,-.012],[k+.204,.21,-.012],[k+.223,.183,-.012],[k+.171,.077,-.012]],.016,walnut,.17)
  // Milk pitcher, tamper and wipe mat within easy reach of the barista.
  lathe(.645,0,.205,[[.057,0],[.065,.012],[.051,.134],[.048,.136],[.048,.119],[.057,.011]],chrome,.9)
  curve([[.692,.118,.205],[.73,.123,.205],[.731,.052,.205],[.703,.038,.205]],.004,chrome,.88)
  disc(.651,.06,.205,.053,.002,ivory,.19)
  box(.638,.003,-.111,.142,.006,.173,iron,.09,.002)
  lathe(.637,.006,-.115,[[0,0],[.045,0],[.045,.015],[.016,.021],[.012,.031],[.032,.078],[.029,.089],[0,.095]],walnut,.2)
  disc(.637,.014,-.115,.046,.014,silver,.8)
  // House syrups and the cold bar: never emit steam for fruit infusions.
  for(let i=0;i<3;i++){
    const u=1.317+.104*i
    lathe(u,0,.213,[[0,0],[.038,0],[.044,.008],[.043,.121],[.040,.13],[.018,.151],[.018,.165]],
      [0xb8752e,0x8c3b39,0xdaaf63][i],.37,14)
    disc(u,.078,.213,.0452,.048,0xede3c9,.12,undefined,14)
    disc(u,.174,.213,.02,.025,iron,.1)
    disc(u,.191,.213,.004,.016,brass,.83)
    rod([u-.013,.198,.213],[u+.021,.198,.235],.004,silver,.84,6)
  }
  // Low rubber cradle holds the chilled shaker on a rocking spindle.
  disc(1.15,.008,.192,.075,.016,iron,.14)
  disc(1.15,.018,.192,.062,.006,brass,.77)
  for(const v of [.137,.247])box(1.15,.037,v,.022,.045,.011,iron,.2,.004)
  rod([1.15,.052,.135],[1.15,.052,.249],.007,brass,.82)
  finish('slow bar · static ceramics')
  lathe(0,0,0,[[0,0],[.036,0],[.042,.008],[.055,.139],[.057,.151],
    [.057,.161],[.039,.192],[.025,.20],[.025,.213]],chrome,.86,20)
  disc(0,.151,0,.058,.008,brass,.81)
  disc(0,.217,0,.028,.022,jade,.18)
  const shaker=finish('cobbler shaker')
  shaker.position.set(1.15,.023,.192)

  // Three ceramic-handled draught taps and a narrow slot drain.
  const t=-1.309
  box(t,.012,.118,.581,.024,.29,silver,.85,.006)
  box(t,.026,.123,.545,.008,.252,black)
  for(let i=0;i<18;i++)box(t-.255+i*.03,.031,.123,.01,.004,.244,silver,.81)
  for(const e of [-.208,.208]){
    disc(t+e,.019,-.052,.081,.038,iron,.18)
    disc(t+e,.036,-.052,.073,.027,brass,.79)
    disc(t+e,.202,-.052,.041,.336,chrome,.83)
    disc(t+e,.081,-.052,.049,.024,brass,.81)
  }
  rod([t-.282,.36,-.052],[t+.282,.36,-.052],.069,chrome,.83,20)
  for(const e of [-.278,.278])rod([t+e-.012,.36,-.052],[t+e+.012,.36,-.052],.074,brass,.8,20)
  for(const i of [-1,0,1]){
    const u=t+.176*i
    rod([u,.36,-.032],[u,.36,.101],.024,chrome,.89,14)
    dial(u,.36,.032,.044,brass,.82)
    curve([[u,.36,.086],[u,.355,.12],[u,.313,.135],[u,.299,.135]],.012,brass,.76)
    disc(u,.29,.135,.013,.022,chrome,.83)
    disc(u,.395,.081,.013,.064,chrome,.79)
    const c=[walnut,ivory,jade][i+1]
    lathe(u,.414,.081,[[.014,0],[.026,.014],[.027,.129],[.021,.138],[0,.14]],c,.16,12)
    disc(u,.441,.081,.028,.009,brass,.78)
    dial(u,.506,.107,.015,i?ivory:jade,.17)
    for(let j=0;j<i+2;j++)
      box(u+.005*(j-(i+1)/2),.506,.11,.002,.013,.002,i?jade:ivory)
  }
  disc(t,.038,.135,.054,.009,chrome,.73)
  disc(t,.061,.135,.009,.04,chrome,.79)
  lathe(t,.072,.135,[[.007,0],[.042,.019],[.052,.068],[.055,.13],[.053,.14],[.05,.132],[.045,.08]],0xac5b24,.25)
  disc(t,.21,.135,.052,.015,0xffe4b8,.12)
  targets.tap=finish('draught tower')

  lathe(m,.41,.002,[[.04,0],[.043,.042],[.095,.093],[.108,.146],[.109,.24]],0xf5ffff,.34,22)
  lathe(d,.047,.023,[[.083,0],[.09,.013],[.087,.061],[.054,.132],[.053,.146]],0xfff6e4,.31)
  lathe(t,.072,.135,[[.008,0],[.046,.018],[.056,.069],[.058,.134],[.053,.172]],0xfffaef,.43)
  const glass=finish('blown glass')
  glass.material=new T.MeshBasicMaterial({color:0xd7ece8,transparent:true,opacity:.19,depthWrite:false,side:T.DoubleSide})
  // Rims keep a recognisable silhouette through the street-facing glazing.
  for(const [u,h,v,r] of [[t,.244,.135,.053],[m,.65,.002,.109],[d,.18,.023,.055]]){
    const circle=new T.TorusGeometry(r,.0019,5,24)
    const path=circle.rotateX(PI/2)
    const mesh=new T.Mesh(path,new T.MeshBasicMaterial({color:0xded7bc}))
    mesh.position.set(u,h,v)
    root.add(mesh)
  }

  // Contact falloff prevents tools from appearing detached from the worktop
  // when the street renderer has shadow maps disabled.
  const contact=[],shades=[],faces=[]
  function shadow(x,z,rx,rz,opacity){
    const base=contact.length/3
    contact.push(x,.0019,z);shades.push(.020,.009,.002,opacity)
    for(let ring=1;ring<=2;ring++){
      const factor=ring===1 ? .63 : 1
      for(let i=0;i<20;i++){
        const a=2*PI*i/20,off=base+1+i,next=base+1+(i+1)%20
        contact.push(x+rx*cos(a)*factor,.0019,z+rz*sin(a)*factor)
        shades.push(.020,.009,.002,ring===1 ? opacity*.82 : 0)
        if(ring===1)faces.push(base,next,off)
        else faces.push(off,next,next+20,off,next+20,off+20)
      }
    }
  }
  shadow(0,-.01,.67,.347,.68)
  for(const u of [-.42,.42])for(const v of [-.201,.194])shadow(u,v,.113,.085,.7)
  shadow(m,.012,.227,.26,.59);shadow(d,.015,.214,.208,.61)
  shadow(k,-.012,.218,.211,.6);shadow(t,.053,.378,.283,.54)
  shadow(.645,.205,.11,.095,.57)
  shadow(1.15,.192,.09,.087,.38)
  shadow(1.421,.213,.19,.077,.48)
  const shadeGeo=new T.BufferGeometry()
  shadeGeo.setAttribute('position',new T.Float32BufferAttribute(contact,3))
  shadeGeo.setAttribute('color',new T.Float32BufferAttribute(shades,4))
  shadeGeo.setIndex(faces)
  const shade=new T.Mesh(shadeGeo,new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
  }))
  shade.name='Sonder / soft contact footprints'
  root.add(shade)

  // These small working parts are allocated once. Host dt drives the entire
  // animation; no global timer, DOM, audio context or second render loop.
  const flow=new T.Group()
  root.add(flow)
  const stream=(x,y,z,r,h,c)=>{
    const g=new T.CylinderGeometry(r,r,h,8)
    g.translate(0,-h/2,0)
    const o=new T.Mesh(g,new T.MeshBasicMaterial({color:c}))
    o.position.set(x,y,z)
    flow.add(o)
    return o
  }
  const shots=[-.023,.023].map(u=>stream(u,.245,.173,.0029,.065,0xbe6a29))
  const grounds=stream(m,.208,.10,.007,.06,0x5d3219)
  const draft=stream(t,.286,.135,.005,.071,0xe49a48)
  const pilot=new T.Mesh(new T.BoxGeometry(.019,.006,.005),new T.MeshBasicMaterial({color:0xffdb8a}))
  pilot.position.set(0,.47,.302)
  flow.add(pilot)
  const vapour=new T.Mesh(new T.PlaneGeometry(.15,.25,1,1),new T.ShaderMaterial({
    uniforms:{age:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 st;uniform float age;
      void main(){
        float h=st.y;
        float sweep=sin(h*9.-age*5.)*(.036+.15*h);
        float v=st.x-.5-sweep;
        float curl=exp(-v*v*240.)+.55*exp(-pow(abs(v-.15+.09*cos(h*8.+age*4.)),2.)*110.);
        float opacity=sin(3.14159*h)*(.16+.065*cos(13.*h-age*8.))*curl;
        gl_FragColor=vec4(1.,.94,.85,opacity*smoothstep(.0,.30,age)*(1.-smoothstep(2.4,3.5,age)));
        #include <colorspace_fragment>
      }`
  }))
  vapour.position.set(.44,.266,.230)
  flow.add(vapour)
  flow.visible=false
  let age=4,mode='espresso',milk=false
  function brew(id='flat-white'){
    milk=id==='latte'||id==='flat-white'
    mode=['porter','ume','tap'].includes(id)?'draft':
      ['peach','white-light','red-window'].includes(id)?'cold':
      id==='grinder'?'grind':'espresso'
    age=0
    update({dt:0})
  }
  function update({dt=0}={}){
    if(age>=3.5)return
    age+=dt
    flow.visible=age<3.5
    const run=(mesh,start,end)=>{
      const f=age-start
      mesh.visible=f>=0 && age<end
      mesh.scale.y=Math.max(.001,Math.min(1,f*9,(end-age)*10))
      mesh.scale.x=mesh.scale.z=1+.16*sin(f*23)
    }
    if(mode==='espresso')for(const shot of shots)run(shot,.66,2.91)
    else for(const shot of shots)shot.visible=false
    if(mode==='espresso'||mode==='grind')run(grounds,0,mode==='grind'?2.49:.62)
    else grounds.visible=false
    if(mode==='draft')run(draft,.08,3.16)
    else draft.visible=false
    const raising=mode==='cold'?Math.max(0,Math.min(1,age*3,(3.12-age)*3)):0
    const wave=raising*sin(age*15)
    shaker.rotation.z=.22*wave
    shaker.position.set(1.15+.029*sin(shaker.rotation.z),.052-.029*cos(shaker.rotation.z),.192)
    pilot.visible=mode==='espresso' && sin(age*11)>-.45
    const pressure=mode==='espresso'?Math.max(0,Math.min(1,(age-.15)*1.75,(3.4-age)*1.95)):0
    needles.forEach((needle,i)=>{
      needle.rotation.z=1.22-pressure*((i?(milk?1.83:.89):2.22)+.032*sin(age*19+i))
    })
    vapour.visible=mode==='espresso'&&milk
    vapour.material.uniforms.age.value=age
  }
  root.updateMatrixWorld()
  return {targets,brew,update}
}
