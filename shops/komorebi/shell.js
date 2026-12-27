// Architecture in shop-local metres. No environment maps from the host, no
// page textures: a tiled ceramic glaze, two timbers and a wet cotton weave
// all read a single, deterministic 256 × 256 surface sample.
import * as T from 'three'
import {fitEntrance} from './entrance.js'

const {PI, sin, cos, hypot}=Math, TAU=2*PI
const PLASTER=0, TILE=1, CHROME=2, WOOD=3, LIGHT=4, GREEN=5, FABRIC=6,
  FLOOR=7, DECK=8, TRIM=9, GLASS=10, OAK=11, ROOF=12, WALK=13, STEP=14, SIGN=15, TUBE=16, HALO=17
const graphite=0x303239, edge=0x272a2b, bronze=0x685944, satin=0x969391,
  pine=0x225654, cream=0xc5ab8f, celadon=0xa5a498

function random(seed) {
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}

function sample() {
  const n=256, raw=new Uint8Array(n*n*4), rand=random(212)
  const line=Array.from({length:n},rand)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const t=TAU*i/n,s=TAU*j/n,r=s+.016*sin(2*t+s)+.008*sin(3*s-4*t)
    const k=(i+j*n)*4
    // red: rift grain, green: coalesced drops, blue: ceramic clouds, alpha: tooth
    raw[k]=126+35*sin(r*47+sin(8*r))+23*sin(r*82)+11*sin(92*r)+27*rand()
    raw[k+1]=Math.min(255,line[i]**7*175+21*rand()+36*(1+sin(3*s+13*t)))
    raw[k+2]=119+30*sin(t*3+sin(7*s))+32*sin(7*t+11*s)+16*sin(12*t+sin(7*s))+41*rand()
    raw[k+3]=rand()*255
  }
  const map=new T.DataTexture(raw,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

function makeShellShaders(lighting){
  const chunks=lighting?.chunks
  const vertexShader=chunks?`
    ${chunks.vertexPars}
    attribute vec4 tint;
    varying vec4 coat;
    varying vec3 p,n,eye;
    varying vec2 st;
    void main(){
      coat=tint; p=position; n=normal; st=uv;
      ${chunks.vertexWorld}
      eye=(cameraPosition-vTownWorldPos)*mat3(modelMatrix);
      ${chunks.vertexTail}
    }`:`
    attribute vec4 tint;
    varying vec4 coat;
    varying vec3 p,n,eye;
    varying vec2 st;
    void main(){
      coat=tint; p=position; n=normal; st=uv;
      eye=(cameraPosition-(modelMatrix*vec4(position,1.)).xyz)*mat3(modelMatrix);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`

  const fragmentShader=`
    ${chunks?chunks.fragmentPars:''}
    varying vec4 coat;
    varying vec3 p,n,eye;
    varying vec2 st;
    uniform sampler2D materialSample;
    uniform float rainTime;
    uniform float daylight,precipitation,moisture;
    float spot(vec2 v){return exp(-dot(v,v));}
    float sq(float a){return a*a;}
    float grain(vec2 q){return texture2D(materialSample,q).r;}
    float noise(vec2 q){return texture2D(materialSample,(q+.5)/256.).a;}
    float ribs(float x,float pitch){return abs(fract(x/pitch+.5)-.5)*pitch;}
    void main(){
      ${chunks?'#include <clipping_planes_fragment>':''}
      vec3 N=normalize(n),V=normalize(eye),R=reflect(-V,N);
      ${chunks?'vec3 Nw=normalize(vTownWorldNormal)*(gl_FrontFacing?1.:-1.); vec3 Vw=normalize(cameraPosition-vTownWorldPos);':''}
      vec3 a=abs(N);
      vec2 q=a.y>.7 ? p.xz : (a.x>a.z?p.zy:p.xy);
      float qx=abs(p.x);
      float fres=pow(clamp(1.-abs(dot(N,V)),0.,1.),3.);
      vec4 pat=texture2D(materialSample,q*.74);
      vec3 c=coat.rgb;
      float alpha=1.;
    #ifdef PANE
      // The upper windows actually get wet. Ground floor glass is sheltered by
      // the fabric awning, with only low splash and a very soft street reflection.
      float rainAmt=precipitation;
      float wetAmt=moisture;
      #ifdef TOWN_LIGHTING
        rainAmt=uPrecipitation;
        wetAmt=uWet;
      #endif
      float wet=p.y>3.4?1.:.23+.24*exp(-p.y*3.);
      float lane=floor(q.x*22.);
      vec4 salt=texture2D(materialSample,(vec2(lane,100.)+.5)/256.);
      float y=fract(rainTime*(.034+.096*salt.r)+salt.a);
      float dropY=p.y>3.4?5.4-1.43*smoothstep(.04,.93,y):2.47-2.3*smoothstep(.04,.93,y);
      float off=(fract(q.x*22.)-.17-.65*salt.b)/22.+.001*sin(p.y*16.+lane);
      float bead=spot(vec2(off*196.,(p.y-dropY)*88.));
      float trail=.19*exp(-sq(off*531.))*step(dropY,p.y)*exp(min(0.,(dropY-p.y)*3.));
      float drizzle=smoothstep(.69,.9,pat.g+pat.a*.16)*.28;
      float closeUp=1.-smoothstep(5.,17.,length(eye));
      float detail=(bead+trail+drizzle)*closeUp*wet;
      if(a.y>.7)detail=smoothstep(.67,.93,pat.g+.13*pat.a)*.49;
      detail*=max(rainAmt,wetAmt*.38);
      float sky=.39+.61*smoothstep(-.14,.28,R.y);
      float strip=pow(abs(sin(R.x*7.2+R.y*.84)),27.)*.15+.06*pat.b;
      vec2 border=min(st,1.-st);
      float rim=1.-smoothstep(.0,.03,min(border.x,border.y));
      #ifdef TOWN_LIGHTING
        vec3 reflCol=mix(uBounce,uSkyLight,sky);
        float sunGlint=specular(Nw,Vw,uSun,.08,.06);
        c=mix(vec3(.04,.07,.10)+uBounce*.25,reflCol*.75+vec3(.12,.18,.24),sky*(.22+strip)+detail*.55);
        c+=uSunColor*(sunGlint/(1.+2.5*sunGlint))*.65;
        c+=vec3(.47,.208,.054)*spot(vec2((R.x-.55)*13.,(R.y-.29)*14.))*mix(.25,1.,uLamps);
      #else
        c=mix(vec3(.043,.084,.13),vec3(.36,.56,.75),sky*(.19+strip)+detail*.61);
        c+=vec3(.47,.208,.054)*spot(vec2((R.x-.55)*13.,(R.y-.29)*14.));
      #endif
      alpha=.052+.23*fres+strip*.57+.07*rim+detail*.62;
      if(coat.a>16.5){
        float h=spot(vec2((p.x+4.59)*8.,(p.y-3.78)*9.5));
        c=vec3(1.,.73,.13);
        #ifdef TOWN_LIGHTING
          alpha=.28*h*smoothstep(.02,.40,V.z)*mix(.3,1.,uLamps);
        #else
          alpha=.28*h*smoothstep(.02,.40,V.z);
        #endif
      }else if(coat.a>10.5){
        // Interior glass around the stair is dry.
        c=vec3(.12,.17,.22);
        alpha=.028+.12*fres+.037*rim;
      }else if(p.y>3.6&&p.z>.96){
        // A restrained amber scatter on the *outer* surface, strongest on
        // rain tracks near the two opal pendants behind this clerestory.
        float dist=min(abs(p.x+4.),abs(p.x+1.7));
        float halo=spot(vec2(dist*1.87,(p.y-4.94)*2.05))*smoothstep(.05,.68,V.z);
        float lines=(pow(pat.g,3.)*.071+.025*pat.a)*max(rainAmt,wetAmt);
        #ifdef TOWN_LIGHTING
          float lampScale=mix(.22,1.,uLamps);
          c+=vec3(1.42,.59,.144)*halo*lampScale+vec3(.27,.19,.10)*lines*lampScale;
          alpha+=(.084*halo+lines)*lampScale;
        #else
          c+=vec3(1.42,.59,.144)*halo+vec3(.27,.19,.10)*lines;
          alpha+=.084*halo+lines;
        #endif
      }
    #else
      int k=int(coat.a+.5);
      float y=p.y>3.04?p.y-3.06:p.y;
      float outside=step(.945,p.z)+step(5.44,qx)+step(p.z,-5.65);
      bool terrace=p.x>.84&&p.y>3.04;
      bool service=p.y>3.04&&p.z< -4.40;
      bool ext=outside>.5 || service || terrace || k==12 || k==13 || k==6 || k==1 || k==15;
      vec3 skyLight=vec3(.46,.55,.76);
      vec3 amber=vec3(1.,.594,.30);
      vec3 shade=vec3(.57,.43,.32);
      vec3 localWarm=vec3(0.);
      float spec=.023;
      float ao=1.;
      float normalLight=.81+.20*N.y+.12*N.z-.05*N.x;
      float hot=0.;
      if(ext){
        shade=skyLight*normalLight;
        if(p.z>.82){
          // The louvre spreads a warm, oblique fan along the metal letters.
          // Widen the footprint towards the far end without washing the windows.
          float dx=p.x+3.43;
          float axis=3.418-.102*dx;
          float spread=.444+.025*clamp(dx,-1.4,1.4);
          vec2 beam=vec2(dx/1.57,(p.y-axis)/spread);
          float sun=1.-smoothstep(.63,1.19,length(beam));
          float spill=spot(beam*.87);
          float lead=spot(vec2((p.x+4.48)*2.53,(p.y-3.707+(p.x+4.48)*.33)*5.05));
          float cutoff=smoothstep(3.,3.15,p.y)*(1.-smoothstep(3.855,4.01,p.y));
          float wash=(1.67*sun+.6*spill+.76*lead)*cutoff*exp(-sq((p.z-1.05)*5.));
          vec3 signWash=vec3(1.,.703,.097)*wash+vec3(.45,.27,.07)*spot(vec2((p.x-4.98)*1.96,(p.y-.965)*1.08));
          shade+=signWash;
          localWarm+=signWash;
          hot=.15*spot(vec2(p.x*.68,(p.y-.2)*.85))+.11;
          ao*=1.-.52*exp(-abs(p.y-2.96)*8.);
          ao*=1.-.43*exp(-abs(p.y-4.0)*16.)*step(p.x,.65);
          if(k==1&&p.y>3.05&&p.y<4.){
            float letter=exp(-sq((p.y-3.36)*6.3)-sq(ribs(p.x+4.39,.401)*6.1));
            ao*=1.-.45*letter*(1.-smoothstep(.94,1.16,abs(p.x+3.412)));
          }
        }
        if(service){
          ao*=1.-.43*exp(-abs(p.y-3.05)*5.)-.30*exp(-abs(p.y-5.78)*7.);
          hot+=.32*spot(vec2((p.x+3.55)*.69,(p.y-5.24)*2.35));
        }
        if(terrace)hot+=spot(vec2((p.x-.85)*.78,(p.z+1.43)*.52))*.77;
        if(k!=6)ao*=1.-.47*exp(-p.y*4.8);
        shade+=amber*hot;
        localWarm+=amber*hot;
      }else{
        // Deliberately separated pools so the warm inside never washes out to
        // a single flat ochre. Darken wall/floor returns and window reveals.
        float rear=p.y>3.04?-4.26:-5.61;
        float mx=p.y>3.04?.78:5.41;
        float edgeX=min(abs(p.x+5.41),abs(mx-p.x));
        float edgeZ=min(abs(p.z-.91),abs(p.z-rear));
        if(a.y>.65){
          ao*=1.-.39*exp(-edgeX*5.7);
          ao*=1.-.37*exp(-edgeZ*5.7);
        }else{
          ao*=1.-.44*exp(-abs(y)*4.5)-.31*exp(-abs(y-2.87)*5.8);
          ao*=1.-.35*exp(-(a.x>.6?edgeZ:edgeX)*5.25);
        }
        float over=0.;
        if(p.y<3.04){
          if(p.x<-.82&&p.z>-3.){
            float t=ribs(p.x+4.56,.88);
            over=.69*spot(vec2(t*2.7,(p.z+.45)*1.35));
          }else if(p.x>1.8){
            float tx=min(abs(p.x-2.76),abs(p.x-4.44));
            over=.69*spot(vec2(tx*1.36,(p.z+.56)*1.13));
            over+=.73*spot(vec2((p.x-3.57)*.61,(p.z+5.33)*.95));
          }
          if(p.z< -2.96&&p.x<.85){
            float h=(.6-p.x)*.62069;
            over+=.65*spot(vec2(ribs(p.x-.46,1.16)*2.8,(p.y-h-.44)*2.55));
            over+=.3*spot(vec2(p.x*1.2,(p.z+3.74)*1.));
          }
          over+=.60*spot(vec2((p.x-.67)*.9,(p.z+1.44)*.87));
        }else{
          float t=ribs(p.x+4.45,1.38);
          over=.79*spot(vec2(t*1.82,(p.z+.25)*1.22));
          over+=.5*spot(vec2((p.x+4.65)*1.07,(p.z+2.65)*.91));
          over+=.16*spot(vec2((p.x+2.)*.4,(p.z+1.5)*1.));
        }
        shade=vec3(.51,.392,.292)*normalLight+vec3(.89,.564,.288)*over;
        shade+=vec3(.029,.046,.09)*exp(-abs(p.z-.91)*1.54);
        if(N.y<-.6)shade*=.88;
        hot=over;
      }
      if(k==1 || k==7 || k==8 || k==13){
        // A measured tile grid rather than thousands of boxes, with bevel and
        // mortar antialiasing in both street and overhead views.
        vec2 pitch=k==1?vec2(.119,.113):(k==7?vec2(.631):k==8?vec2(.598):vec2(.564,.43));
        vec2 cell=(q+vec2(.04,.01))/pitch;
        vec2 d=abs(fract(cell+.5)-.5)*pitch;
        float e=min(d.x,d.y);
        float aa=min(.024,max(.0003,.5*max(fwidth(q.x),fwidth(q.y))));
        float gap=k==1?.0018:.0028;
        float grout=smoothstep(gap-aa,gap+aa,e);
        float bevel=exp(-sq((e-.004)/.0021))*(1.-smoothstep(.001,.012,aa));
        float variation=noise(floor(cell));
        c*=.78+variation*.193+pat.b*.167+(pat.a-.5)*.113;
        c*=mix(.39,1.,grout)+bevel*.195;
        if(k==7){
          vec4 fleck=texture2D(materialSample,q*1.27);
          c*=.87+.22*fleck.a+.11*(fleck.b-.36);
          vec2 reflected=p.xz+R.xz*(2.58-p.y)/max(.08,R.y);
          vec2 pendants=vec2(ribs(reflected.x-2.76,1.68),reflected.y+.56);
          shade+=vec3(.29,.166,.07)*spot(pendants*vec2(4.8,3.6))*smoothstep(.03,.4,R.y)*grout;
        }
        if(k==1){
          c*=.89-.126*pat.g;
          spec=.071;
        }else{
          spec=k==7?.043:.104;
          if(k==7&&p.y<.1){
            ao*=1.-.41*spot(vec2((p.x+3.13)*.41,(p.z+1.82)*1.35));
            ao*=1.-.52*spot(vec2((p.x-3.59)*.56,(p.z+2.31)*3.2));
            // Soft reflected pendant lights, elongated toward the doorway.
            float r=min(abs(p.x-.39),abs(p.x+.33))+.06*(pat.b-.5);
            shade+=vec3(.48,.25,.11)*spot(vec2(r*6.,(p.z+.61)*.37))*fres;
          }
          if(k==13){
            ao*=1.-.76*spot(vec2((p.x-4.93)*3.4,(p.z-1.53)*3.42));
            ao*=1.-.77*spot(vec2((p.x+4.93)*3.45,(p.z-1.48)*3.6));
            ao*=1.-.44*spot(vec2((qx-1.037)*13.,(p.z-1.27)*2.91));
            vec3 apronWarm=amber*(.55*exp(-sq((p.z-1.07)*2.1)));
            // A damp doorstep just under the valance picks up broken pools of
            // light. They stretch with the view and stop at the tiled apron.
            float sweep=p.x+R.x*1.6+(pat.b-.5)*.24;
            float shine=exp(-sq(ribs(sweep-.18,.93)*8.8))*(.42+.68*pat.a);
            apronWarm+=amber*shine*(.15+.98*fres)*smoothstep(1.04,1.83,p.z);
            shade+=apronWarm;
            localWarm+=apronWarm;
          }
        }
      }else if(k==3||k==11||k==14){
        vec2 uv=vec2(q.x*.63,q.y*1.83);
        if(k==14)uv=vec2(q.y*.88,q.x*2.28);
        if(k==11){
          vec2 cell=(p.xz+vec2(.4,.14))/.604;
          vec2 ix=floor(cell);
          vec2 m=fract(cell);
          float parity=mod(ix.x+ix.y,2.);
          vec2 f=parity<.5?m:m.yx;
          uv=vec2(f.x*.67+ix.x,f.y*1.12+ix.y*.52);
          vec2 e=min(m,1.-m);
          c*=.81+.28*noise(ix)+.06*pat.b;
          float seam=min(e.x,e.y);
          float aa=min(.035,max(.001,.5*fwidth(seam)));
          c*=.61+.39*smoothstep(.004-aa,.004+aa,seam);
        }
        c*=.665+.49*grain(uv)+.19*grain(uv*vec2(2.71,.76))+.085*(pat.a-.5);
        spec=.068;
        if(k==14)ao*=1.-.51*exp(-ribs(p.x-.6,.29)*28.);
      }else if(k==2||k==9){
        vec3 m=normalize(vec3(-.4,.7,.85));
        float h=dot(R,m);
        float glint=pow(max(0.,h),16.)+pow(abs(R.x),51.)*.45;
        c+=vec3(.13,.165,.183)*glint;
        c*=.91+.19*pat.a;
        spec=k==2?.23:.09;
      }else if(k==6){
        float fold=ribs(p.x,1.063);
        vec2 weave=vec2(p.x,p.y+p.z)*572.;
        float thread=cos(weave.x)*sin(weave.y)*exp(-.24*length(fwidth(weave)));
        c*=.77+pat.b*.29+pat.a*.21-.15*pat.g+.12*thread;
        c*=.85+.15*smoothstep(0.,.23,p.y-2.29);
        c*=1.-.30*exp(-fold*167.)+.12*exp(-abs(fold-.014)*185.);
        c*=.73+.25*smoothstep(2.32,2.81,p.y);
        shade+=vec3(.035,.047,.064);
        spec=.04;
      }else if(k==5){
        c*=.87+.24*pat.b;
        shade+=vec3(.14,.13,.07)*max(0.,N.y);
        spec=.05;
      }else if(k==12){
        c*=.73+.29*pat.b+.14*pat.a;
        ao*=1.-.22*exp(-ribs(q.x,.65)*105.);
        spec=.1;
      }else{
        c*=.916+.10*pat.b+.089*(pat.a-.5);
        if(k==15)shade*=1.22;
      }
      #ifdef TOWN_LIGHTING
        if(ext){
          float mRough=.76,mMetal=0.,mWetResp=.24,mTrans=0.,mNpr=0.;
          if(k==1){mRough=.34;mWetResp=.32;mNpr=.55;}
          else if(k==7||k==8||k==13){mRough=.58;mWetResp=(k==13||k==8)?.68:.18;}
          else if(k==2){mRough=.24;mMetal=.86;mWetResp=.22;mNpr=.9;}
          else if(k==9||k==15){mRough=.32;mMetal=k==15?.54:.45;mWetResp=.20;mNpr=.75;}
          else if(k==3||k==11||k==14){mRough=.54;mWetResp=.25;}
          else if(k==6){mRough=.88;mWetResp=.14;mTrans=.08;}
          else if(k==5){mRough=.66;mWetResp=.35;mTrans=.24;}
          else if(k==12){mRough=.54;mMetal=.22;mWetResp=.55;}
          float sWet=uWet*mWetResp*smoothstep(-.1,.85,Nw.y);
          mRough=clamp(mix(mRough,min(mRough,.24),sWet),.04,1.);
          vec3 townLit=townEvaluateLighting(
            c*(1.-.16*sWet),vTownWorldPos,Nw,Vw,mRough,mMetal,1.,mNpr,.18,.10,mTrans
          );
          c=townLit*mix(ao,1.,.22)+c*localWarm*mix(.28,1.,uLamps)*ao;
          if(k==4)c=coat.rgb*mix(.95,1.55,uLamps);
          if(k==16)c=vec3(1.,.76,.087)*(1.32-.42*fres+.06*N.y)*mix(.68,1.15,uLamps);
        }else{
          float sharp=pow(max(0.,dot(normalize(V+normalize(vec3(-.41,.76,.50))),N)),39.);
          float sky=0.13+.74*smoothstep(-.12,.24,R.y);
          vec3 gloss=vec3(.41,.58,.76)*spec*(sharp*.48+fres*sky)*mix(.35,1.,uLamps);
          gloss+=spec*vec3(.52,.26,.079)*hot*(.22+fres);
          float winFront=smoothstep(-3.6,1.,p.z)*.34;
          float winSky=step(.25,p.x)*(1.-smoothstep(-5.4,-4.1,p.z))*.52;
          float winExposure=max(winFront,winSky);
          float nlIn=dot(Nw,uSun);
          float visIn=townShadowVisibility(vTownWorldPos,Nw,nlIn);
          vec3 winLight=(townAmbientFill(Nw,visIn)*.55+uSunColor*broadLight(nlIn)*visIn*.42)*winExposure*uDay;
          c=c*(shade+winLight)*ao+gloss;
          if(k==4)c=coat.rgb*1.6;
          if(k==16)c=vec3(1.,.76,.087)*(1.40-.45*fres+.06*N.y);
        }
      #else
        float sharp=pow(max(0.,dot(normalize(V+normalize(vec3(-.41,.76,.50))),N)),39.);
        float sky=0.13+.74*smoothstep(-.12,.24,R.y);
        vec3 gloss=vec3(.41,.58,.76)*spec*(sharp*.48+fres*sky);
        if(!ext)gloss+=spec*vec3(.52,.26,.079)*hot*(.22+fres);
        float exposure=ext?1.:.29*smoothstep(-3.6,1.,p.z);
        shade+=daylight*exposure*vec3(1.17,1.21,1.33)*(.72+.28*N.y);
        c=c*shade*ao+gloss;
        if(k==4)c=coat.rgb*1.6;
        if(k==16)c=vec3(1.,.76,.087)*(1.40-.45*fres+.06*N.y);
      #endif
    #endif
      gl_FragColor=vec4(c,alpha);
      #ifdef TOWN_LIGHTING
        ${chunks?chunks.fragmentTail:'#include <colorspace_fragment>'}
      #else
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      #endif
    }`
  return {vertexShader,fragmentShader}
}

// One opaque and one glass draw for the fixed structure. Each animated
// leaf has its own pair of batches sharing the same materials and texture.
function studio(ctx) {
  const forms=new Map(),sampleMap=sample(),rainTime={value:0}
  const group=new T.Group()
  group.name='Sonder / facade, stair & sill'
  ctx.root.add(group)
  const batches=[]
  function batch(parent,x,z){
    const pools=[0,1].map(()=>({xyz:[],norm:[],st:[],tint:[],idx:[]}))
    batches.push({parent,x,z,pools})
    return pools
  }
  let pools=batch(group,0,0)
  function part(name,x,z,draw){
    const frame=new T.Group(),saved=pools
    group.add(frame);frame.name=name
    pools=batch(frame,x,z)
    draw()
    pools=saved
    return frame
  }
  const pose=new T.Object3D(), normalMatrix=new T.Matrix3()
  const u=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3(),col=new T.Color()
  const up=new T.Vector3(0,1,0),turn=new T.Quaternion()
  function form(name,make){
    if(!forms.has(name))forms.set(name,make())
    return forms.get(name)
  }
  function add(source,x,y,z,sx,sy,sz,color,kind,rot){
    const {xyz,norm,st,tint,idx}=pools[kind===GLASS||kind===GLASS+.75||kind===HALO?1:0]
    const {position,normal,uv}=source.attributes
    const base=xyz.length/3
    col.set(color)
    pose.position.set(x,y,z);pose.scale.set(sx,sy,sz)
    if(rot?.isQuaternion)pose.quaternion.copy(rot)
    else pose.rotation.set(...(rot??[0,0,0]),'YXZ')
    pose.updateMatrix();normalMatrix.getNormalMatrix(pose.matrix)
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(pose.matrix)
      xyz.push(v.x,v.y,v.z)
      v.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix)
      norm.push(v.x,v.y,v.z)
      st.push(uv?.getX(i)??0,uv?.getY(i)??0)
      tint.push(col.r,col.g,col.b,kind)
    }
    if(source.index){
      for(const j of source.index.array)idx.push(base+j)
    }else for(let j=0;j<position.count;j++)idx.push(base+j)
  }
  const cube=form('box',()=>new T.BoxGeometry())
  const box=(x,y,z,a,b,c,t,k=PLASTER,rx=0,ry=0,rz=0)=>add(cube,x,y,z,a,b,c,t,k,[rx,ry,rz])
  const pane=(x,y,z,a,b,ry=0,rx=0,quiet=false)=>
    add(form('pane',()=>new T.PlaneGeometry()),x,y,z,a,b,1,0xbacbd7,quiet?GLASS+.75:GLASS,[rx,ry,0])
  function cyl(x,y,z,rt,rb,h,t,k=CHROME,seg=16,rot){
    const s=form('c'+seg+':'+rt/rb,()=>new T.CylinderGeometry(rt/rb,1,1,seg))
    add(s,x,y,z,rb,h,rb,t,k,rot)
  }
  function pipe(x,y,z,X,Y,Z,r,c,k=CHROME,seg=8) {
    u.set(x,y,z);w.set(X,Y,Z).sub(u)
    const l=w.length()
    turn.setFromUnitVectors(up,w.normalize())
    cyl((x+X)*.5,(y+Y)*.5,(z+Z)*.5,r,r,l,c,k,seg,turn)
  }
  function seal(){
    const {vertexShader,fragmentShader}=makeShellShaders(ctx.lighting)
    const uniforms={materialSample:{value:sampleMap},rainTime,
      daylight:{get value(){return ctx.weather?.daylight??0}},
      precipitation:{get value(){return ctx.weather?.rain??1}},
      moisture:{get value(){return ctx.weather?.wetness??1}}}
    const mats=[0,1].map(i=>{
      const opts={defines:i?{PANE:1}:{},uniforms,vertexShader,fragmentShader,
        side:i?T.DoubleSide:T.FrontSide,transparent:!!i,depthWrite:!i,receiveShadow:!i}
      const m=ctx.lighting
        ?ctx.lighting.createShaderMaterial(opts)
        :new T.ShaderMaterial({defines:opts.defines,uniforms,vertexShader,fragmentShader,
            side:opts.side,transparent:opts.transparent,depthWrite:opts.depthWrite})
      m.forceSinglePass=true
      return m
    })
    for(const {parent,x,z,pools} of batches)for(const [i,pool] of pools.entries()){
      if(!pool.idx.length)continue
      const g=new T.BufferGeometry()
      const bind=(name,vs,n)=>g.setAttribute(name,new T.Float32BufferAttribute(vs,n))
      bind('position',pool.xyz,3);bind('normal',pool.norm,3);bind('uv',pool.st,2);bind('tint',pool.tint,4)
      g.setIndex(pool.idx);g.computeBoundingBox();g.computeBoundingSphere()
      const mesh=new T.Mesh(g,mats[i])
      mesh.position.set(-x,0,-z)
      mesh.name=parent===group?(i?'Sonder / glazing & droplets':'Sonder / stone, oak, awning & planted steps')
        :parent.name+(i?' · glass':' · hardware')
      parent.add(mesh)
      if(ctx.lighting){
        const isMovingDoor=parent!==group
        ctx.lighting.markShadow(mesh,{cast:!i&&!isMovingDoor,receive:!i,dynamic:isMovingDoor})
      }
    }
    for(const source of forms.values())source.dispose()
    ctx.onDispose?.(()=>sampleMap.dispose())
    return {update(frame){rainTime.value=frame.rainTime??frame.time*(ctx.weather?.rain??1)}}
  }
  return {form,add,box,pane,cyl,pipe,part,seal}
}

// 'sonder' is a set of bent, dampened teal metal strokes. No raster font,
// no substitutions or missing-glyph boxes when the game is opened offline.
function logotype({pipe,cyl,box,form,add}) {
  const base=-4.53, level=3.245, size=.29
  function stroke(points,at){
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[c,d]=points[i]
      pipe(base+(at+a)*size,level+b*size,1.105,
        base+(at+c)*size,level+d*size,1.105,.0205,0x0b4543,SIGN,7)
    }
  }
  function arc(cx,cy,rx,ry,a,b,steps=14){
    return Array.from({length:steps+1},(_,i)=>{
      const t=a+(b-a)*i/steps
      return [cx+rx*cos(t),cy+ry*sin(t)]
    })
  }
  stroke([[.72,.86],[.62,.94],[.45,.985],[.29,.97],[.16,.91],[.085,.81],[.08,.71],
    [.135,.63],[.26,.56],[.57,.45],[.68,.39],[.74,.31],[.74,.23],[.69,.13],[.60,.062],
    [.45,.021],[.29,.026],[.15,.082],[.038,.17]],0)
  stroke(arc(.49,.496,.435,.481,0,TAU,30),1.21)
  stroke([[.06,.00],[.06,.97]],2.61)
  stroke([[.06,.61],...arc(.47,.589,.41,.39,PI,0),[.88,0]],2.61)
  stroke(arc(.48,.496,.425,.481,0,TAU,30),4.01)
  stroke([[.908,0],[.908,1.51]],4.01)
  stroke([[.85,.17],...arc(.48,.496,.441,.478,-.79,-TAU,23),[.922,.502],[.054,.502]],5.45)
  stroke([[.063,0],[.063,.976]],6.93)
  stroke([[.063,.52],[.096,.68],[.196,.83],[.33,.93],[.49,.968],[.59,.959]],6.93)
  for(const [i,y] of [[.45,.98],[1.70,.977],[2.67,.55],[4.92,.51],[5.88,.50],[6.99,.53]]){
    pipe(base+i*size,level+y*size,1.049,base+i*size,level+y*size,1.101,.009,edge)
  }
  // A short wall bracket with a swivel and an angled brass projector.
  const X=-4.834,Y=3.858,Z=1.533
  box(X,Y,1.077,.146,.145,.053,graphite,TRIM)
  pipe(X,Y,1.097,X,Y,Z,.016,bronze,CHROME,12)
  pipe(X-.036,Y,Z,X+.034,Y,Z,.041,satin,CHROME,16)
  const barrel=(a,b,r,color,kind=CHROME)=>{
    pipe(X+a,Y-.39*a,Z-.33*a,X+b,Y-.39*b,Z-.33*b,r,color,kind,24)
  }
  barrel(-.05,.117,.062,0x45352b)
  barrel(.095,.215,.079,0x584839)
  barrel(.109,.126,.081,0xab8450)
  barrel(.205,.227,.082,0xddad54)
  barrel(.227,.237,.071,0xffdf49,TUBE)
  add(form('pane',()=>new T.PlaneGeometry()),X+.22,Y-.08,Z+.022,.54,.405,1,0xffde59,HALO)

}

// Corner planting is low and asymmetric. Folds and midribs carry through
// to close first-person views; the leaves don't need alpha-tested textures.
function threshold(ctx,o) {
  const {box,add,form,pipe,cyl}=o,rand=random(732)
  const leaf=form('leaf',()=>{
    const g=new T.BufferGeometry(),points=[],ids=[]
    for(let i=0;i<=6;i++){
      const a=i/6,v=sin(PI*a),width=(.07+.93*v)*(.52+.7*a)
      for(const side of [-1,0,1]){
        points.push(side*width,.17*v+.135*Math.abs(side)*v-.14*a*a,a)
      }
    }
    for(let i=0;i<6;i++)for(let j=0;j<2;j++){
      const p=3*i+j
      ids.push(p,p+3,p+1,p+1,p+3,p+4)
    }
    const n=points.length/3
    const front=ids.length
    for(let j=0;j<front;j+=3)ids.push(n+ids[j],n+ids[j+2],n+ids[j+1])
    g.setAttribute('position',new T.Float32BufferAttribute([...points,...points],3))
    g.setIndex(ids);g.computeVertexNormals()
    return g
  })
  function planter(x,z,r,h,t,colors,count){
    const y=.049
    cyl(x,y+h*.5,z,r,r*.745,h,t,PLASTER,23)
    cyl(x,y+h-.029,z,r+.009,r+.008,.058,t,PLASTER,23)
    cyl(x,y+h+.003,z,r*.915,r*.915,.008,0x3f2b27,PLASTER,23)
    cyl(x,y+.033,z,r*.782,r*.755,.046,0x8a715f,PLASTER,23)
    ctx.cuboid?.(x,y+h*.5,z,r*1.89,h,r*1.89,{blocksSight:false})
    for(let i=0;i<count;i++){
      const a=2.4*i, bend=.28+rand()*.54
      const top=y+h+(.23+rand()*1.26)*h
      const X=x+sin(a)*r*bend,Z=z+cos(a)*r*bend
      const len=(.7+rand()*.76)*r
      pipe(x,y+h,z,X,top,Z,.006,0x585c33,GREEN,5)
      const tip=rand()*.75-.85
      add(leaf,X,top,Z,r*(.21+rand()*.14),len,len,colors[i%colors.length],GREEN,[tip,a,rand()*.8-.4])
    }
  }
  planter(4.92,1.48,.244,.52,0xc5b59e,[0x2c5944,0x487553,0x387050,0x748253],28)
  planter(4.43,1.52,.145,.253,0x975937,[0x768d48,0x53734a,0x718343],20)
  planter(-4.34,1.52,.164,.306,0xa49479,[0x436331,0x849851,0x538349],18)
  // An enamel drip tray and three folded street umbrellas.
  box(-4.93,.063,1.507,.51,.038,.382,0x4d453d,TRIM)
  box(-4.93,.244,1.507,.443,.34,.316,0xccc7b9,CHROME)
  box(-4.93,.416,1.507,.452,.017,.322,satin,CHROME)
  box(-4.93,.426,1.507,.417,.009,.292,edge,TRIM)
  ctx.cuboid?.(-4.93,.42,1.507,.46,.76,.34,{blocksSight:false})
  for(let i=0;i<3;i++){
    const x=-5.047+.116*i,z=1.47+.072*(i%2),y=.957+.112*sin(2*i)
    const fabric=[0xc8cabc,0x5a7475,0xbab6ab][i]
    cyl(x,(.4+y)*.5,z,.055,.023,y-.4,fabric,FABRIC,9)
    for(let j=0;j<5;j++){
      const a=j*TAU/5
      pipe(x+cos(a)*.021,.418,z+sin(a)*.021,x+cos(a)*.055,y,z+sin(a)*.055,.003,0x9f9b8b)
    }
    cyl(x,y-.135,z,.052,.049,.036,0x67645b,TRIM,9)
    pipe(x,y,z,x,y+.104,z,.012,0xd6d1c3)
    const cx=x-.044
    for(let j=0;j<9;j++){
      const a=PI*j/9,b=PI*(j+1)/9
      pipe(cx+.044*cos(a),y+.104+.045*sin(a),z,cx+.044*cos(b),y+.104+.045*sin(b),z,.012,0xe1d4bc)
    }
    pipe(cx-.044,y+.104,z,cx-.044,y+.079,z,.012,0xe1d4bc)
  }
}

function lift(ctx,o){
  const {box,pane,pipe,cyl}=o
  // West-going 17 rises at 180 mm. The final rise is the upper slab itself.
  // The top floor is not a solid rectangle: split around the entire flight.
  for(let i=0;i<16;i++){
    const x=.6-(i+.5)*.29,y=(i+1)*.18
    box(x,(y-.046)/2,-3.66,.29,y-.046,1.20,0x856046,WOOD)
    box(x,y-.023,-3.66,.302,.046,1.198,0xbd885b,STEP)
    box(x+.133,y,-3.66,.011,.003,1.17,0xbb935d,TRIM)
    box(x+.147,y-.115,-3.66,.003,.118,1.185,0x674936,WOOD)
    ctx.cuboid?.(x,y/2,-3.66,.29,y,1.20)
    if(i%4===0){
      box(x+.151,y-.052,-3.66,.008,.012,.963,0xf1ad59,LIGHT)
      box(x,y+.323,-4.269,.21,.106,.022,bronze,TRIM)
      box(x,y+.321,-4.254,.155,.019,.014,0xffc47e,LIGHT)
    }
  }
  // A thin painted screen at the back of the stair; never bridges the
  // opening. The front rake is a continuous site-polished oak handrail.
  box(-1.72,1.444,-4.313,4.64,2.888,.085,0xb89b7c,PLASTER)
  ctx.cuboid?.(-1.72,1.44,-4.313,4.64,2.88,.085)
  const railY=x=>1.018+(.576-x)*(3.885-1.018)/4.616
  for(const z of [-4.22,-3.10]){
    const sign=z===-4.22?-1:1
    pipe(.576,1.018,z,-4.04,3.885,z,.032,0x8a512f,WOOD,12)
    for(let i=0;i<=16;i+=4){
      const x=.568-i*.2878,y=.18*i+.18
      pipe(x,y-.035,z,x,railY(x),z,.016,satin)
      cyl(x,y+.017,z,.042,.042,.025,bronze)
    }
    if(sign>0)for(let i=0;i<16;i++){
      // Side protection follows the step, rather than a long AABB which
      // would seal the upper landing. Each guard is below the room slab.
      const x=.60-(i+.5)*.29,y=(i+1)*.18
      ctx.cuboid?.(x,y+.392,z,.29,.806,.04,{blocksSight:false})
      for(const dx of [-.097,0,.097]){
        pipe(x+dx,y-.009,z,x+dx,railY(x+dx),z,.007,0x8a7563,CHROME,5)
      }
    }
  }
  // Balustrade around the upper stair void: the west landing is deliberately
  // unguarded where the user walks out onto the upper floor.
  const y=3.06
  box(-1.72,y+.027,-3.024,4.68,.054,.078,bronze,CHROME)
  box(-1.72,y+.984,-3.024,4.69,.046,.059,0x685648,CHROME)
  for(let i=0;i<5;i++){
    const x=-4.04+i*1.165
    box(x,y+.497,-3.024,.021,.981,.055,satin,CHROME)
    if(i<4)pane(x+.5825,y+.50,-3.024,1.147,.927,0,0,true)
  }
  ctx.cuboid?.(-1.72,y+.50,-3.024,4.68,1,.067,{blocksSight:false})
  box(.629,y+.027,-3.654,.078,.054,1.29,bronze,CHROME)
  box(.629,y+.984,-3.654,.057,.046,1.29,0x685648,CHROME)
  pane(.629,y+.50,-3.654,1.24,.935,PI/2,0,true)
  ctx.cuboid?.(.629,y+.50,-3.654,.067,1,1.29,{blocksSight:false})
}

function front(ctx,o){
  const {box,pane,pipe,cyl}=o
  // Stations beside the paired sliding doors. Only the side glass,
  // threshold, head rail and jambs are fixed parts of the facade.
  box(0,2.7,.986,11.10,.36,.148,celadon,TILE)
  box(0,2.518,1.012,9.17,.07,.173,graphite,CHROME)
  ctx.cuboid?.(0,2.698,.98,11.10,.36,.14)
  box(0,.022,1.56,11.12,.044,1.04,0xb0a598,WALK)
  box(0,.018,2.088,11.12,.036,.03,0x4e5354,CHROME)
  ctx.cuboid?.(0,.022,1.56,11.12,.044,1.04,{blocksSight:false})
  for(const s of [-1,1]){
    box(s*5.023,1.265,.98,1.054,2.53,.14,celadon,TILE)
    ctx.cuboid?.(s*3.25,1.258,.98,4.60,2.516,.14)
    box(s*5.022,.108,1.056,1.056,.136,.026,0x706e6a,TRIM)
    for(const y of [.078,2.461]){
      box(s*2.737,y,.973,3.59,.088,.136,0x685f58,CHROME)
      box(s*2.737,y+.019,1.044,3.59,.013,.014,0xb9b4a7,CHROME)
    }
    for(let i=0;i<=4;i++){
      const x=s*(.98+i*.879)
      box(x,1.263,.98,.061,2.48,.135,0x504e4b,CHROME)
      box(x-s*.015,1.264,1.05,.014,2.46,.012,0xb5b3ad,CHROME)
      box(x+s*.029,1.264,1.019,.012,2.46,.028,edge,TRIM)
      if(i<4)pane(x+s*.4395,1.269,.977,.858,2.32)
    }
    if(s>0){
      box(s*4.986,1.908,1.097,.384,.082,.076,0x473d36,CHROME)
      box(s*4.986,1.903,1.139,.333,.039,.009,0xffdb63,LIGHT)
      box(s*4.986,1.857,1.10,.321,.012,.053,0xffd34d,LIGHT)
    }
    // Flush metal kickplates finish the base of the rain-swept glazing.
    box(s*2.768,.072,.871,3.54,.124,.018,bronze,TRIM)
  }
  for(const z of [.944,1.015])box(0,.028,z,1.92,.016,.025,satin,CHROME)

  // A taut, slightly curved sewn awning, pulled over a tubular nose.
  const strips=10,clothWidth=10.63
  for(let i=0;i<strips;i++){
    const x=(i+.5)*clothWidth/strips-clothWidth/2
    for(let j=0;j<5;j++){
      const t=j/5,u=(j+1)/5
      const roof=a=>[1.087+1.085*a,2.946-.427*a-.043*sin(PI*a)]
      const [z,y]=roof(t),[Z,Y]=roof(u)
      box(x,(Y+y)*.5,(Z+z)*.5,clothWidth/strips+.0001,.029,hypot(Y-y,Z-z)+.002,
        i%3===0?0x225452:pine,FABRIC,Math.atan2(y-Y,Z-z))
    }
    box(x,2.439,2.17,clothWidth/strips+.0001,.178,.029,0x1d4b4b,FABRIC,.056)
    if(i>0)pipe(x-.5315,2.527,2.195,x-.5315,2.351,2.174,.005,0x2c5753,FABRIC)
  }
  for(const [y,z,r,t] of [[2.94,1.093,.036,graphite],[2.505,2.177,.028,0x296d69],[2.349,2.164,.011,0x31827c]]){
    pipe(-5.33,y,z,5.33,y,z,r,t,TRIM,10)
  }
  for(const x of [-5.32,-1.139,1.139,5.32]){
    box(x,2.615,1.094,.054,.716,.062,graphite,TRIM)
    pipe(x,2.264,1.127,x,2.471,2.113,.0125,satin)
    pipe(x,2.47,2.11,x,2.91,1.11,.0125,graphite)
    cyl(x,2.268,1.137,.023,.023,.075,satin,TRIM,12,[0,0,PI/2])
    cyl(x,2.484,2.123,.035,.035,.067,satin,TRIM,12,[0,0,PI/2])
    for(const y of [2.37,2.84])box(x,y,1.091,.114,.065,.053,0x545758,CHROME)
  }
  logotype(o)
  threshold(ctx,o)
}

function body(ctx,o) {
  const {box,pane,pipe,cyl}=o
  // First floor, elevations and rear return. The full path from the ice machine through
  // the banquette sits under one continuous run of sloping glass.
  box(0,.006,-2.35,11.1,.012,6.8,0xb19d8a,FLOOR)
  ctx.cuboid?.(0,.006,-2.35,11.1,.012,6.8,{blocksSight:false})
  box(0,1.453,-5.68,11.1,2.906,.14,0xbeaa94,PLASTER)
  box(0,1.46,-5.754,11.10,2.92,.012,celadon,TILE)
  ctx.cuboid?.(0,1.45,-5.68,11.1,2.90,.14)
  box(0,.082,-5.60,10.91,.14,.025,0x83583d,WOOD)
  for(const sign of [-1,1]){
    const x=sign*5.48
    // The interior wall returns are warm; the weather face is fine tile.
    box(x,1.443,-2.42,.14,2.886,6.66,0xcbb89f)
    box(sign*5.555,1.441,-2.35,.012,2.882,6.80,celadon,TILE)
    box(sign*5.40,.083,-2.35,.027,.141,6.54,0x876348,WOOD)
    ctx.cuboid?.(x,1.44,-2.35,.14,2.88,6.8)
    box(sign*5.565,.125,-2.35,.023,.247,6.8,0x575f5d,TRIM)
  }
  const start=.30,end=5.55,mid=(start+end)/2,span=end-start
  const opaque=(start-5.55)/2
  box(opaque,2.954,-5.075,start+5.55,.148,1.35,0xb49b82)
  box(opaque,3.033,-5.075,start+5.55,.017,1.35,0x5c6872,ROOF)
  const slope=Math.atan2(.355,1.35),depth=hypot(.355,1.35)
  pane(mid,3.104,-5.075,span,depth,0,-PI/2-slope)
  for(let j=0;j<=6;j++){
    const x=start+.022+j*(span-.044)/6
    pipe(x,2.93,-5.758,x,3.284,-4.40,.024,0x524b44,CHROME,8)
    pipe(x,2.905,-5.758,x,3.259,-4.40,.007,0xb59771,CHROME,6)
  }
  for(let j=0;j<13;j++){
    const z=-5.75+1.35*(j+.5)/13,h=.355*(j+.5)/13
    for(const x of [start+.022,end-.022])box(x,2.927+h*.5,z,.048,h+.03,.105,0x59606a,TRIM)
  }
  box(mid,3.102,-4.417,span,.41,.033,bronze,CHROME)
  for(const z of [-5.73,-4.405]){
    const y=z<-5?2.916:3.264
    box(mid,y,z,span,.074,.061,satin,CHROME)
  }
  box(0,2.878,-5.765,11.20,.132,.095,0x515757,CHROME)
  box(opaque,3.06,-5.705,start+5.55,.075,.128,0x4b555b,TRIM)
  for(const side of [-1,1]){
    const x=side*5.604
    cyl(x,1.453,-5.569,.051,.051,2.888,0x4f5357,TRIM)
    pipe(x,2.868,-5.56,x,2.868,-5.766,.056,0x4f5357,TRIM)
    for(const y of [.18,1.22,2.656]){
      cyl(x,y,-5.569,.057,.057,.044,0x888476,TRIM)
    }
    pipe(x,.096,-5.57,x,.079,-5.77,.052,0x454951,TRIM)
  }
  // Separate floor and soffit: no full-floor collision across the stair.
  const slab=(a,b,c,d)=>{
    const x=(a+b)*.5,z=(c+d)*.5,w=b-a,h=d-c
    box(x,2.965,z,w,.17,h,0xc6ad8c,PLASTER)
    box(x,3.055,z,w,.01,h,x<.85?0x9d6741:0x807c70,x<.85?OAK:DECK)
    ctx.cuboid?.(x,2.97,z,w,.18,h)
  }
  slab(-5.55,.85,-3.06,1.05)
  slab(-5.55,-4.04,-4.40,-3.06)
  slab(-4.04,.6,-4.4,-4.26)
  slab(.60,.85,-4.40,-3.06)
  slab(.85,5.55,-4.40,1.05)
  box(3.20,2.99,1.064,4.7,.142,.036,0x544e47,CHROME)
  box(5.57,2.99,-1.665,.044,.142,5.486,0x544e47,CHROME)
  box(3.21,2.87,-4.4,4.79,.18,.056,0x494948,TRIM)
  box(-2.35,2.971,1.062,6.4,.182,.034,celadon,TILE)
  box(-5.56,2.971,-1.676,.026,.182,5.453,celadon,TILE)
  lift(ctx,o)
}

function upper(ctx,o){
  const {box,pane,pipe,cyl}=o
  // The location of the low horizontal window is the most important datum.
  // A pale tiled parapet below it ties it back to the ground-floor piers.
  box(-2.35,3.532,.978,6.4,.944,.144,celadon,TILE)
  box(-2.35,5.717,.978,6.4,.466,.144,celadon,TILE)
  box(-2.35,3.526,.898,6.19,.926,.019,cream,PLASTER)
  box(-2.35,5.724,.898,6.19,.434,.019,cream,PLASTER)
  ctx.cuboid?.(-2.35,4.505,.978,6.40,2.89,.144)
  for(const x of [-5.226,.526])box(x,4.744,.978,.648,1.481,.144,celadon,TILE)
  for(const y of [4.016,5.465]){
    box(-2.35,y,.985,5.157,.084,.177,0x514945,CHROME)
    box(-2.35,y+.017,1.076,5.164,.014,.015,0xa69a85,CHROME)
    box(-2.35,y-.017,.896,5.12,.018,.018,0x998572,CHROME)
  }
  for(let i=0;i<=4;i++){
    const x=-4.904+i*1.277
    box(x,4.739,.986,i===0||i===4?.075:.044,1.46,.159,0x453e3c,CHROME)
    box(x-.014,4.739,1.066,.009,1.46,.014,0x968a7a,CHROME)
    if(i<4)pane(x+.6385,4.74,.999,1.258,1.398)
  }
  box(-2.35,3.996,1.047,5.22,.047,.196,0x61544a,CHROME)
  box(-2.35,4.009,.837,5.16,.063,.12,0x9c6335,WOOD)
  box(-5.48,4.505,-1.747,.14,2.89,5.306,cream,PLASTER)
  box(-5.558,4.505,-1.675,.017,2.89,5.45,celadon,TILE)
  ctx.cuboid?.(-5.48,4.505,-1.675,.14,2.89,5.45)
  // The new transom clears the records and the indoor air conditioner over the stair.
  for(const [x,y,w,h] of [[-2.35,4.15,6.4,2.18],[-2.35,5.845,6.4,.21],[-5.25,5.49,.6,.5],[-.65,5.49,3,.5]]){
    box(x,y,-4.330,w,h,.14,0xb99979)
    box(x,y,-4.409,w,h,.018,celadon,TILE)
  }
  pane(-3.55,5.49,-4.36,2.8,.5,PI)
  for(const y of [5.248,5.73])box(-3.55,y,-4.35,2.86,.048,.21,graphite,TRIM)
  for(let i=0;i<=4;i++)box(-4.95+i*.7,5.49,-4.35,.046,.48,.21,graphite,TRIM)
  ctx.cuboid?.(-2.35,4.505,-4.330,6.4,2.89,.14)
  box(-5.40,3.135,-1.675,.034,.14,5.27,0x825330,WOOD)
  // The window wall to the terrace. All verticals except the doorway have
  // real physical volume. A glass rail never becomes a sight obstruction.
  for(const [z0,z1] of [[-4.4,-2.13],[-.70,1.05]]){
    const z=(z0+z1)*.5,d=z1-z0
    box(.85,3.295,z,.133,.47,d,0xa08c74,PLASTER)
    box(.85,3.546,z,.162,.061,d,0x756354,TRIM)
    pane(.85,4.555,z,d-.047,1.966,PI/2)
    ctx.cuboid?.(.85,4.505,z,.14,2.89,d)
    box(.846,4.545,z,.126,1.996,.038,satin,CHROME)
  }
  for(const z of [-4.345,-2.161,-.669,.975]){
    box(.85,4.35,z,.15,2.58,.065,0x62574f,CHROME)
    box(.928,4.35,z-.02,.013,2.58,.014,0xb6a38c,CHROME)
  }
  box(.85,5.798,-1.675,.14,.303,5.45,0xae967c)
  box(.85,5.589,-1.675,.156,.109,5.45,0x60534c,CHROME)
  box(.859,3.069,-1.415,.172,.018,1.43,0x947f60,CHROME)
  box(.932,5.816,-1.675,.028,.266,5.45,celadon,TILE)
  box(-2.35,6.031,-1.675,6.55,.162,5.60,0xaa835d,WOOD)
  box(-2.35,6.122,-1.675,6.59,.021,5.64,0x607077,ROOF)
  for(const z of [-4.48,1.13]){
    box(-2.35,6.071,z,6.616,.144,.058,0x696e70,TRIM)
    box(-2.35,5.974,z,6.620,.046,.066,0xb7b2a1,CHROME)
  }
  for(const x of [-5.635,.935]){
    box(x,6.073,-1.675,.065,.144,5.626,0x656e71,TRIM)
    box(x,5.979,-1.675,.071,.046,5.656,0xb0a996,CHROME)
  }
  ctx.cuboid?.(-2.35,6.031,-1.675,6.55,.162,5.60)

  const bars=(x,z,X,Z,count)=>{
    const dx=X-x,dz=Z-z
    for(let i=0;i<=count;i++){
      const a=x+dx*i/count,b=z+dz*i/count
      box(a,3.593,b,.047,1.064,.047,0x4b4643,CHROME)
      box(a,3.086,b,.112,.045,.112,0x71675d,CHROME)
      box(a+.019,3.612,b+.023,.009,1.012,.009,0xaaa28d,CHROME)
    }
    for(const h of [.169,.377,.584,.795,1.044]){
      const r=h>1?.023:.009
      pipe(x,3.06+h,z,X,3.06+h,Z,r,0x534e4c,CHROME,8)
    }
    box((x+X)/2,4.139,(z+Z)/2,Math.abs(dx)+.060,.045,Math.abs(dz)+.060,0x6a5642,CHROME)
    ctx.cuboid?.((x+X)/2,3.611,(z+Z)/2,Math.abs(dx)+.06,1.102,Math.abs(dz)+.06,{blocksSight:false})
  }
  bars(.914,.981,5.47,.981,4)
  bars(5.47,.981,5.47,-4.321,4)
  bars(5.47,-4.321,.914,-4.321,4)
  // Rolled, ecru weather screen and two discreet folding supports. The high
  // canopy remains rolled to preserve the open silhouette in the shop view.
  pipe(.999,5.672,-3.63,.999,5.672,.700,.065,0xe1d3bc,PLASTER,18)
  for(const z of [-3.67,.736]){
    box(1.003,5.675,z,.212,.204,.053,0x5b544c,CHROME)
    pipe(1.018,5.61,z,1.297,5.473,z,.018,satin)
    pipe(1.297,5.473,z,1.027,5.45,z,.018,satin)
    cyl(1.293,5.475,z,.027,.027,.056,bronze,CHROME,8,[PI/2,0,0])
  }
}

function serviceRoof({box,pipe,cyl}){
  // Standing seams, ridge flashing and an upstand keep the hatch above ponding water.
  for(let i=0;i<13;i++)box(-5.35+i*.5,6.146,-1.675,.024,.032,5.58,0x73838c,TRIM)
  for(const z of [-4.42,1.07])box(-2.35,6.157,z,6.56,.061,.11,graphite,TRIM)
  box(-3.55,6.24,-3.18,1.69,.22,1.09,graphite,TRIM)
  box(-3.55,6.36,-3.18,1.77,.092,1.17,0x778589,ROOF,-.045)
  for(const x of [-4.14,-3.92,-3.18,-2.96])box(x,6.411,-3.18,.027,.016,1.008,satin,TRIM,-.045)
  for(const x of [-3.69,-3.41])box(x,6.413,-3.61,.035,.081,.036,edge,TRIM)
  pipe(-3.69,6.449,-3.61,-3.41,6.449,-3.61,.018,edge)
  for(const x of [-4.1,-3])box(x,6.405,-2.616,.18,.059,.102,bronze,CHROME)
  for(const x of [-2.02,-1.37]){
    cyl(x,6.165,-3.5,.236,.26,.068,graphite,TRIM)
    cyl(x,6.379,-3.5,.145,.145,.39,satin)
    cyl(x,6.596,-3.5,.14,.14,.116,edge,TRIM)
    cyl(x,6.686,-3.5,.103,.205,.084,0x959d9b)
  }
  // Larch fins shade the high stair window. Keep the service equipment on the solid ledge.
  for(const y of [3.21,5.14,5.776])box(-3.55,y,-4.492,3.11,.063,.17,bronze,TRIM)
  for(let i=0;i<=22;i++)box(-5.03+i*.135,4.47,-4.61,.058,2.75,.113,0xa36c42,WOOD,0,.34)
  box(-3.55,5.853,-4.61,3.28,.076,.46,pine,TRIM,-.084)
  box(-3.55,5.799,-4.736,2.93,.018,.04,0xffcf83,LIGHT)
  for(const x of [-1.41,-.31]){
    for(const d of [-.36,.36])box(x+d,3.102,-5.082,.115,.132,.61,graphite,TRIM)
    box(x,3.555,-5.082,1.008,.78,.42,0xbcbbae,TRIM)
    box(x,3.956,-5.082,1.03,.032,.45,0xd2d1c9,TRIM)
    const fan=x-.094
    cyl(fan,3.55,-5.307,.322,.322,.039,edge,TRIM,28,[PI/2,0,0])
    cyl(fan,3.55,-5.329,.07,.07,.018,satin,TRIM,14,[PI/2,0,0])
    for(let i=-8;i<=8;i++){
      const y=i*.037,w=Math.sqrt(.321**2-y*y)
      box(fan,3.55+y,-5.345,2*w,.011,.013,satin,TRIM)
    }
    for(const dx of [-.14,.14])box(fan+dx,3.55,-5.353,.015,.586,.013,satin,TRIM)
    box(x+.36,3.797,-5.301,.18,.07,.026,pine,TRIM)
    for(const dz of [-.14,.14])for(let j=0;j<6;j++)
      box(x+.506,3.287+j*.058,-5.082+dz,.012,.021,.09,graphite,TRIM)
    pipe(x+.24,3.76,-4.91,x+.24,3.76,-4.49,.036,satin)
  }
  pipe(-1.17,3.76,-4.49,-.07,3.76,-4.49,.036,satin)
  pipe(-.07,3.76,-4.49,-.07,5.495,-4.49,.04,satin)
  pipe(-.07,5.495,-4.49,-.215,5.495,-4.26,.04,satin)
  for(const y of [3.86,4.62,5.396])box(-.07,y,-4.476,.133,.049,.168,graphite,TRIM)

  // Narrow west-side sun screen and two exhaust grilles above the back lane.
  for(const y of [3.58,5.68])box(-5.638,y,-1.72,.16,.075,3.06,bronze,TRIM)
  for(let i=0;i<21;i++)box(-5.742,4.618,-3.17+i*.145,.135,2.35,.066,0x96613f,WOOD,0,-.31)
  for(const x of [-3.94,2.35]){
    box(x,2.43,-5.788,1.31,.51,.07,edge,TRIM)
    for(let i=-3;i<=3;i++)box(x,2.43+i*.063,-5.857,1.272,.027,.115,0x76807c,TRIM,-.26)
    box(x,2.713,-5.87,1.41,.038,.21,pine,TRIM,-.091)
  }
}

export function buildShell(ctx) {
  const o=studio(ctx)
  body(ctx,o)
  upper(ctx,o)
  serviceRoof(o)
  front(ctx,o)
  const door=fitEntrance(ctx,o)
  const fixed=o.seal()
  return {update(frame){fixed.update(frame);door(frame)}}
}
