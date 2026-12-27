import * as T from 'three'
import {plated} from './hero.js'

const {PI,cos,sin}=Math, tau=2*PI, half=PI/2
const paint=0, timber=1, steel=2, clay=3, lamp=4, print=5, canvas=6, road=7, glass=8, halo=9, roof=10, silk=11
const soot=0x1b2226, iron=0x353f45, zinc=0x788487, tin=0xb5bbb8, brass=0xd2a56b,
  cedar=0x8e5030, mahogany=0x482728, jade=0x125045, pine=0x11352f, brick=0xb43822,
  cream=0xffdfaa, rubber=0x161a1d
function seeded(n){return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)}

// All typography is painted once, independently of the page. The graphic
// identity is original: a river under a wok, and a single pepper in the steam.
function artwork(signal){
  const W=2048,H=1024,rand=seeded(207)
  if(typeof OffscreenCanvas!=='function')return {}
  const sheet=new OffscreenCanvas(W,H),p=sheet.getContext('2d')
  const cream='#ffecca',gold='#ffd078',red='#b72f19'
  function swatch(x,y,w,h,fn){
    p.save();p.translate(x,y);p.beginPath();p.rect(0,0,w,h);p.clip()
    fn(w,h);p.restore()
    return [(x+1)/W,1-(y+h-1)/H,(w-2)/W,(h-2)/H]
  }
  function fill(col,x,y,w,h){p.fillStyle=col;p.fillRect(x,y,w,h)}
  function frame(col,x,y,w,h,width=2){p.lineWidth=width;p.strokeStyle=col;p.strokeRect(x,y,w,h)}
  function text(str,x,y,size,w,col,face='serif'){
    p.fillStyle=col;p.textAlign='center';p.textBaseline='middle'
    p.font='900 '+size+'px '+(face==='serif'?'"STKaiti","KaiTi","Yu Mincho","Songti SC","Noto Serif CJK SC",serif':'"Yu Gothic","Microsoft YaHei",sans-serif')
    p.fillText(str,x,y,w)
  }
  function wash(h,...c){
    const grad=p.createLinearGradient(0,0,0,h)
    c.forEach((col,i)=>grad.addColorStop(i/(c.length-1),col))
    return grad
  }
  function oval(col,x,y,w,h,ry=0){p.fillStyle=col;p.beginPath();p.ellipse(x,y,w,h,ry,0,tau);p.fill()}
  function stroke(col,width,fn){p.beginPath();p.lineCap='round';p.lineJoin='round';fn();p.lineWidth=width;p.strokeStyle=col;p.stroke()}
  function worn(w,h,n){
    for(let i=0;i<n;i++)fill(i%3?'#fbddaf10':'#160a0b17',rand()*w,rand()*h,rand()*10+1,1+rand()*2)
  }
  const brand=swatch(0,0,2048,254,(w,h)=>{
    fill(wash(h,'#0a221f','#185046','#155347','#143b32','#0e2a26'),0,0,w,h)
    for(let i=0;i<w;i+=45){
      stroke('#e5c67f16',1.5,()=>{for(let j=0;j<4;j++)p.arc(i,245,23+j*5,PI,2*PI)})
    }
    for(const x of [330,1024,1718]){
      const glow=p.createRadialGradient(x,39,0,x,39,288)
      glow.addColorStop(0,'#ffdc8250');glow.addColorStop(1,'#fff1b700')
      fill(glow,0,0,w,h)
    }
    worn(w,h,3000)
    for(const x of [40,w-40])for(const y of [34,h-34]){
      const sx=x<w/2?1:-1,sy=y<h/2?1:-1
      stroke('#dcc38c',3,()=>{p.moveTo(x+sx*61,y);p.lineTo(x,y);p.lineTo(x,y+sy*32);p.lineTo(x+sx*25,y+sy*32);p.lineTo(x+sx*25,y+sy*14);p.lineTo(x+sx*49,y+sy*14)})
    }
    stroke(gold,6,()=>p.arc(219,124,82,0,tau))
    p.fillStyle=cream;p.beginPath();p.arc(219,130,53,0,PI);p.fill()
    stroke(cream,8,()=>{p.moveTo(171,137);p.lineTo(149,118);p.moveTo(262,136);p.lineTo(293,107)})
    for(let i=0;i<2;i++)stroke('#99703b',4,()=>{p.moveTo(184,145+10*i);p.bezierCurveTo(201,131+10*i,225,157+10*i,252,142+10*i)})
    p.fillStyle='#ff6040';p.beginPath();p.moveTo(179,106);p.bezierCurveTo(217,115,225,62,248,85);p.bezierCurveTo(273,110,197,128,179,106);p.fill()
    stroke('#ffeb8b',6,()=>{p.moveTo(243,84);p.quadraticCurveTo(231,70,253,60)})
    for(const [i,char] of [...'河边小炒'].entries()){
      const x=465+226*i
      text(char,x+5,142,178,196,'#051612')
      text(char,x,135,178,196,'#cc9956')
      p.shadowColor='#ffbf527e';p.shadowBlur=9
      text(char,x,130,178,196,cream);p.shadowBlur=0
    }
    fill('#ba3926',1287,75,80,107);frame('#fbd197',1292,80,70,97,2)
    text('湘',1327,128,62,60,'#ffe3b8')
    fill('#f8d490',1421,62,2,133)
    text('湖南家庭料理',1683,107,69,426,'#ffe1a5')
    text('H U N A N    K I T C H E N',1683,167,29,419,'#ffd78a','sans')
  })
  const blade=swatch(0,260,248,748,(w,h)=>{
    fill(wash(h,'#942319','#e34523','#c62e1b','#8b2017'),0,0,w,h)
    frame('#ffc97e',12,12,w-24,h-24,4);frame('#ffe2a6',20,20,w-40,h-40,1)
    ;[...'小炒'].forEach((char,i)=>text(char,w/2,271+i*208,183,193,'#fff6db'))
    text('本 場',124,87,51,177,cream);text('湘 菜',124,662,54,181,cream)
    for(const y of [143,600])fill('#ffc97e',41,y,166,2)
    worn(w,h,870)
  })
  const special=swatch(256,260,526,748,(w,h)=>{
    fill(wash(h,'#0f2d28','#27564a','#123831','#09211e'),0,0,w,h)
    const back=p.createRadialGradient(280,323,60,265,347,297)
    back.addColorStop(0,'#e6a455cc');back.addColorStop(1,'#cc9d4000')
    fill(back,0,0,w,h)
    for(let i=0;i<48;i++){
      const a=i*tau/48,t=65+39*sin(i*.76)
      stroke('#ffe6a222',2.5,()=>{p.moveTo(263+cos(a)*t,350+sin(a)*t)
        p.lineTo(263+cos(a)*(t+139),350+sin(a)*(t+130))})
    }
    worn(w,h,3300)
    frame('#ebc37e',11,11,w-22,h-22,3)
    frame('#dfb775',18,18,w-36,h-36,1)
    for(const x of [37,408])fill(gold,x,59,81,2)
    text('本日のおすすめ',263,58,35,297,gold)
    text('辣椒炒肉',264,133,98,432,'#04211a')
    text('辣椒炒肉',263,128,98,432,'#fff4d5')
    for(let i=0;i<4;i++){
      const x=153+i*67,y=242+sin(i*6)*19
      stroke('#fff2cc58',4,()=>{p.moveTo(x,y);p.bezierCurveTo(x+33,y-25,x-11,y-40,x+8,y-65)})
    }
    // The plated cut-out is subsequently printed over this house seal.
    oval('#b8341e',263,350,96,96)
    stroke('#ffe8ac',3,()=>p.arc(263,350,88,0,tau))
    text('湘',263,347,115,147,cream)
    text('青唐辛子と豚肉の炒め',263,546,37,445,cream)
    fill('#deb277',35,578,456,2)
    fill('#bc351d',37,603,184,93)
    frame('#fbc270',41,607,176,85,1.5)
    text('拌面/饭',129,649,49,165,'#fff6dd')
    text('1080',344,645,92,194,gold,'sans')
    text('元',467,659,50,53,gold)
    text('ご 飯  ・  和 え 麺',264,714,23,304,cream)
  })
  const open=swatch(792,260,534,210,(w,h)=>{
    fill(wash(h,'#9b2515','#e45528','#aa321d'),0,0,w,h)
    frame('#ffd490',9,9,w-18,h-18,4)
    text('営業中',w/2,90,132,422,'#fff3c6')
    text('O  P  E  N',w/2,175,35,319,'#ffd887','sans')
  })
  const hours=swatch(1336,260,392,335,(w,h)=>{
    fill('#20342d',0,0,w,h);frame('#edc17d',9,9,w-18,h-18)
    text('営業時間',w/2,72,61,313,cream)
    fill('#daa86b',29,125,w-58,3)
    text('11:30 – 22:00',w/2,188,56,336,cream,'sans')
    text('ラストオーダー 21:30',w/2,272,30,340,'#edc17d','sans')
  })
  const rice=swatch(792,480,534,205,(w,h)=>{
    fill('#f9d8a3',0,0,w,h);frame('#ad3722',7,7,w-14,h-14,4)
    text('ご飯・和え麺',w/2,75,75,484,red)
    text('お好きな方を選べます',w/2,153,38,467,'#462b24')
  })
  const poster=swatch(1740,260,300,572,(w,h)=>{
    fill(wash(h,'#ffebc0','#f4c575'),0,0,w,h);frame('#bc3824',8,8,w-16,h-16,3)
    text('河边小炒',w/2,51,47,260,red)
    fill(red,26,93,247,120);text('新 登 場',w/2,152,54,232,'#fff2cb')
    oval(red,150,320,58,58);text('湘',150,319,72,96,cream)
    text('茄子とそぼろ',w/2,457,45,263,'#482022')
    text('和え麺・ご飯',w/2,515,40,257,'#8d271c')
  })
  const side=swatch(792,700,860,284,(w,h)=>{
    fill(wash(h,'#1a3933','#164f45','#143932'),0,0,w,h)
    frame('#d8a969',13,13,w-26,h-26,4)
    text('河 边 小 炒',w/2,112,137,779,cream);text('湖南家庭料理   ・   HUNAN KITCHEN',w/2,226,41,710,gold,'sans')
    worn(w,h,1500)
  })
  const automatic=swatch(1665,849,373,154,(w,h)=>{
    fill('#1b403d',0,0,w,h);frame('#ffe4ad',7,7,w-14,h-14,4)
    text('自 動',w/2,79,102,313,'#fff6d8','sans')
  })
  // The valance repeats the river and the pepper from the enamel sign.
  const hem=swatch(1340,603,382,86,(w,h)=>{
    fill(wash(h,'#8e2017','#b13920','#9a2216'),0,0,w,h)
    for(const side of [-1,1])for(const y of [31,47,63]){
      stroke('#ffc47a',4,()=>{
        p.moveTo(191+side*51,y)
        p.bezierCurveTo(191+side*89,y-29,191+side*124,y+21,191+side*174,y-6)
      })
    }
    p.fillStyle=gold;p.beginPath();p.moveTo(151,50)
    p.bezierCurveTo(189,65,208,12,221,31);p.bezierCurveTo(236,52,183,78,151,50);p.fill()
    stroke(cream,5,()=>{p.moveTo(216,32);p.quadraticCurveTo(215,20,228,15)})
    worn(w,h,114)
  })
  const texture=new T.CanvasTexture(sheet)
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
  // Locally rendered transparent crops; both posters share the same atlas
  // and draw call as the fascia. Keep the printed seal until the bitmap is ready.
  async function plate(data,x,y,width){
    if(typeof createImageBitmap!=='function'||signal?.aborted)return
    const bytes=Uint8Array.from(atob(data.slice(data.indexOf(',')+1)),c=>c.charCodeAt(0))
    const image=await createImageBitmap(new Blob([bytes],{type:'image/webp'}))
    try{
      if(signal?.aborted)return
      p.save()
      p.imageSmoothingQuality='high'
      p.shadowColor='#0a0c08a4';p.shadowBlur=11;p.shadowOffsetY=7
      p.drawImage(image,x,y,width,image.height*width/image.width)
      p.restore()
      texture.needsUpdate=true
    }finally{image.close()}
  }
  Promise.allSettled([
    plate(plated.pepper,256+27,260+193,472),
    plate(plated.noodles,1740+15,260+228,270),
  ])
  return {texture,brand,blade,special,open,hours,rice,poster,side,automatic,hem}
}

// Shop-local, so shading stays consistent when the lot faces a different street.
// RGB channels encode brushed grain, rain tracks and mineral stains respectively.
function patina(){
  const n=192,data=new Uint8Array(n*n*4),rand=seeded(5)
  const streak=Array.from({length:n},rand)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const s=x*tau/n,t=y*tau/n,k=(y*n+x)*4,d=t+.023*sin(s*2+t)+.01*sin(t*7-s)
    data[k]=133+34*sin(33*d+sin(d*6))+22*sin(69*d)+26*rand()
    data[k+1]=Math.min(252,streak[x]**5*176+29*rand()+46*(.5+.5*sin(t*2+s*22)))
    data[k+2]=132+35*sin(3*s+sin(t*6))+25*sin(9*t+s*7)+15*sin(24*s-41*t)+29*rand()
    data[k+3]=rand()*255
  }
  const t=new T.DataTexture(data,n,n);t.wrapS=t.wrapT=T.RepeatWrapping
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true
  return t
}

const vertexShader=`
attribute vec4 dye;
varying vec3 pos,n,eye;
varying vec3 facadePoint,facadeNormal;
varying vec2 st;
varying vec4 coat;
void main(){
  pos=position; n=normal; st=uv; coat=dye;
  facadePoint=(modelMatrix*vec4(position,1.)).xyz;
  facadeNormal=mat3(modelMatrix)*normal;
  eye=(cameraPosition-(modelMatrix*vec4(position,1.)).xyz)*mat3(modelMatrix);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fragmentShader=`
varying vec3 pos,n,eye;
varying vec3 facadePoint,facadeNormal;
varying vec2 st;
varying vec4 coat;
uniform sampler2D weather,ink;
uniform float rainTime;
float sq(float x){return x*x;}
float gauss(vec2 p){return exp(-dot(p,p));}
void main(){
  int k=int(coat.a+.1);
  vec3 N=normalize(n),V=normalize(eye);
  vec3 a=abs(N),q=vec3(abs(pos.x),pos.y,pos.z);
  vec2 xy=a.y>.69?pos.xz:a.x>a.z?pos.zy:pos.xy;
  vec4 t=texture2D(weather,xy*.85);
  vec3 col=coat.rgb;
  float alpha=1.;
  float moisture=1.,rainfall=1.,day=0.;
  #ifdef TOWN_LIGHTING
    moisture=uWet;
    rainfall=uPrecipitation;
    day=uDay;
  #endif
  if(k==5)col*=texture2D(ink,st).rgb;
  else if(k==4)col*=1.15;
  else if(k==11){
    // Horizontal paper ribs, a warmer core, and cooler, shaded end caps.
    float h=pos.y-2.079;
    float rib=smoothstep(.48,.97,cos(h*194.));
    float wrap=pow(max(0.,dot(N,V)),1.35);
    float glow=(.36+.64*wrap)*exp(-sq(h*6.1));
    col=mix(vec3(.44,.019,.005),vec3(1.6,.38,.063),glow)*(1.-.31*rib);
    col*=.91+.14*t.a+.12*t.r;
  }else if(k==9){
    alpha=max(0.,exp(-dot(st-.5,st-.5)*20.)-.013)*mix(.21,.035,day);
  }else if(k==8){
    // Dry under the canopy, more beading near the sill. Cool reflections
    // are view-dependent; the cook and the dining room still read through it.
    vec3 R=reflect(-V,N);
    float f=pow(1.-abs(dot(V,N)),2.);
    float glint=pow(abs(sin(R.x*8.-R.y*1.3)),18.);
    float wet=moisture*smoothstep(.60,.96,t.g+t.a*.19);
    float edge=1.-smoothstep(.005,.095,min(min(st.x,st.y),min(1.-st.x,1.-st.y)));
    // Each channel is a thin wet track. Its bead coalesces and slides down,
    // on its own clock, never dragging the whole window like a UV scroll.
    float lane=floor(pos.x*19.);
    vec4 salt=texture2D(weather,(vec2(lane,31.)+.5)/192.);
    float phase=fract(rainTime*(.055+.12*salt.r)+salt.a);
    float height=2.14-1.76*smoothstep(.03,.92,phase);
    float offset=(fract(pos.x*19.)-.15-.7*salt.b)/19.+.002*sin(17.*pos.y+lane);
    float bead=gauss(vec2(offset*227.,(pos.y-height)*83.));
    float track=exp(-sq(offset*596.))*step(height,pos.y)*exp((height-pos.y)*3.);
    float detail=(bead+.23*track)*(1.-smoothstep(4.,10.,length(eye)))*max(.24*moisture,rainfall);
    col=mix(vec3(.065,.16,.24),vec3(.72,.89,1.),min(1.,glint+.49*wet+detail));
    alpha=.062+.19*f+.095*glint+.21*wet+.081*edge+detail*.52;
    col+=day*vec3(.42,.59,.71)*smoothstep(-.05,.39,R.y);
    alpha+=day*.087*smoothstep(-.02,.47,R.y);
  }else{
    vec3 light=vec3(.52,.61,.80)*(.78+.23*N.y+.16*N.z-.09*N.x);
    float front=smoothstep(1.44,1.71,q.z);
    float under=exp(-sq((q.y-2.28)*1.72));
    float strip=gauss(vec2((q.x-1.89)*1.5,(q.y-2.26)*1.9))+
                gauss(vec2((q.x-3.85)*1.7,(q.y-2.26)*1.9))+gauss(vec2(q.x*1.7,(q.y-2.26)*1.9));
    light+=front*vec3(1.37,.66,.24)*(.27+.47*under+.44*strip+.35*exp(-q.y*2.));
    float ao=1.-.43*exp(-q.y*5.)-.30*exp(-abs(q.y-3.05)*8.)*step(q.z,1.68);
    // Local dirt and contact shadows under adjacent flashings and pipes.
    if(q.x>4.6&&q.z<1.58){
      ao*=1.-.34*exp(-sq((q.z+4.895)*9.))*step(q.x,4.67);
      ao*=1.-.31*gauss(vec2((q.z+3.65)*1.42,(q.y-.45)*2.1))*step(q.x,4.67);
      ao*=1.-.31*exp(-abs(q.y-3.1)*4.7);
      if(q.x<4.67){
        ao*=1.-.31*gauss(vec2((q.z+3.03)*1.45,(q.y-2.21)*2.25));
        ao*=1.-.41*gauss(vec2(q.z*.78,(q.y-2.18)*1.82));
      }
    }
    if(q.z<-5.43&&q.z>-5.48){
      float bay=min(q.x,abs(q.x-3.22));
      ao*=1.-.46*gauss(vec2(bay*1.27,(q.y-1.69)*2.1));
      ao*=1.-.23*exp(-abs(q.y-2.54)*5.4);
    }
    if(q.y>3.38&&q.y<3.467&&q.z<1.5&&N.y>.9){
      ao*=1.-.53*gauss(vec2((pos.x+3.06)*1.35,(q.z+4.19)*1.88));
      ao*=1.-.55*gauss(vec2((pos.x-2.8)*1.6,(q.z+4.47)*1.88));
      ao*=1.-.28*exp(-abs(q.z+4.12)*4.);
      ao*=1.-.48*exp(-abs(q.x-4.57)*4.);
    }
    if(q.z>1.66&&q.y<2.58){
      light+=vec3(.82,.15,.027)*gauss(vec2((q.x-4.247)*3.1,(q.y-2.079)*3.1));
      ao*=1.-.25*exp(-abs(q.y-2.52)*5.3);
    }
    float sh=0.;
    if(k==1){
      float grain=texture2D(weather,st).r;
      col*=.45+.92*grain+.13*t.a;
      sh=.045;
    }else if(k==2||k==10){
      col*=1.02-.21*t.g*moisture+.15*(t.a-.5);
      sh=k==2?.31:.09;
      if(k==10)col*=.67+.5*t.b+.14*texture2D(weather,xy*vec2(.21,.37)).b;
    }else if(k==3||k==7){
      col*=.74+.45*t.b+.15*(t.a-.5)-.17*t.g;
      vec2 b=min(st,1.-st);
      float e=min(b.x,b.y);
      col*=.86+.14*smoothstep(.0,.08,e)+.25*exp(-sq((e-.035)/.018));
      sh=.096;
      if(k==3){
        float stain=texture2D(weather,xy*vec2(.313,.17)).g;
        float dirt=stain*exp(-q.y*.92)+stain*.65*exp(-abs(q.y-2.94)*2.);
        col*=1.-vec3(.48,.61,.74)*dirt;
      }
      if(k==7){
        float shade=gauss(vec2((pos.x+3.93)*1.35,(pos.z-1.95)*2.2))+
                    gauss(vec2((pos.x-3.7)*1.7,(pos.z-2.05)*2.6))+
                    gauss(vec2((pos.x+1.58)*1.8,(pos.z-1.89)*2.8));
        ao*=1.-.65*shade;
        ao*=1.-.56*gauss(vec2((pos.x-4.23)*4.2,(pos.z-1.985)*4.2));
        ao*=.46+.54*smoothstep(1.64,1.91,pos.z);
        light+=vec3(.7,.42,.19)*gauss(vec2(pos.x*.92,(pos.z-1.78)*.92));
      }
    }else if(k==6){
      col*=.79+.21*t.b+.08*t.a-.10*t.g;
    }else col*=.91+.19*t.b-.09*t.g;
    vec3 h=normalize(V+normalize(vec3(-.38,.83,.56)));
    float spec=pow(max(0.,dot(N,h)),22.)*.48+pow(max(0.,1.-abs(dot(N,V))),4.)*.22;
    #ifdef TOWN_LIGHTING
      vec3 nw=normalize(facadeNormal);
      float nl=dot(nw,uSun);
      float vis=townShadowVisibility(facadePoint,nw,nl);
      vec3 daylight=mix(uBounce,uSkyLight,.5+.5*nw.y)+uSunColor*max(0.,nl)*vis*.76;
      light=mix(light,daylight+.24*light,day);
      float rough=mix(.54,.26,moisture);
      float flash=specular(nw,normalize(cameraPosition-facadePoint),uSun,rough,.055);
      col+=uSunColor*min(.27,flash)*vis*sh;
    #endif
    col=col*light*ao+vec3(.60,.78,1.)*spec*sh;
  }
  gl_FragColor=vec4(col,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

// Static geometry is batched by transparency, not by object. In particular,
// the hundreds of ceramic joints and every sign share the same opaque draw.
function shopfront(ctx){
  const group=new T.Group(),art=artwork(ctx.signal),weather=patina(),rand=seeded(977)
  group.name='河边小炒 · 店面与屋顶';ctx.root.add(group)
  ctx.onDispose?.(()=>{weather.dispose();art.texture?.dispose()})
  const pools=Array.from({length:3},()=>({xyz:[],norm:[],uv:[],dye:[],idx:[]}))
  const tmp=new T.Object3D(),v=new T.Vector3(),c=new T.Color(),nm=new T.Matrix3()
  const up=new T.Vector3(0,1,0),tip=new T.Vector3(),start=new T.Vector3(),q=new T.Quaternion()
  const cube=new T.BoxGeometry(),sheet=new T.PlaneGeometry(),pod=new T.SphereGeometry(1,8,5)
  // The central ridge folds these six triangles into an ovate leaf, pointed at
  // both ends. Two opposing surfaces keep the underside visible beside the door.
  const leafGeo=new T.BufferGeometry()
  const wing=[-1,0,0,-.33,0,.91,.42,0,.84,1,.16,0,.42,0,-.84,-.33,0,-.91,0,.86,0]
  leafGeo.setAttribute('position',new T.Float32BufferAttribute([...wing,...wing],3))
  leafGeo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(28),2))
  const faces=[]
  for(let i=0;i<6;i++)faces.push(i,(i+1)%6,6,i+7,13,7+(i+1)%6)
  leafGeo.setIndex(faces);leafGeo.computeVertexNormals()
  const forms=new Map()
  function form(key,make){if(!forms.has(key))forms.set(key,make());return forms.get(key)}
  function part(geo,x,y,z,w,h,d,color,kind,rot,patch){
    const {xyz,norm,uv,dye,idx}=pools[kind===glass?1:kind===halo?2:0]
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d)
    if(rot?.isQuaternion)tmp.quaternion.copy(rot)
    else if(rot)tmp.rotation.set(...rot,'YXZ')
    else tmp.rotation.set(0,0,0)
    tmp.updateMatrix();nm.getNormalMatrix(tmp.matrix);c.set(color)
    const at=geo.attributes,base=xyz.length/3
    for(let i=0;i<at.position.count;i++){
      v.fromBufferAttribute(at.position,i).applyMatrix4(tmp.matrix)
      xyz.push(v.x,v.y,v.z)
      v.fromBufferAttribute(at.normal,i).applyNormalMatrix(nm)
      norm.push(v.x,v.y,v.z);dye.push(c.r,c.g,c.b,kind)
      const u=at.uv.getX(i),t=at.uv.getY(i)
      if(patch)uv.push(patch[0]+u*patch[2],patch[1]+t*patch[3])
      else if(kind===timber&&geo===cube){
        const a=at.position.getX(i)*w,b=at.position.getY(i)*h,c=at.position.getZ(i)*d
        const along=w>h?a:b
        uv.push(along*.56+x+y,(a+b+c-along)*1.95+x*.84+y)
      }else uv.push(u,t)
    }
    for(const j of geo.index.array)idx.push(j+base)
  }
  const b=(x,y,z,w,h,d,c,k=paint,rx=0,ry=0,rz=0)=>part(cube,x,y,z,w,h,d,c,k,[rx,ry,rz])
  const oval=(x,y,z,w,h,d,c,k=paint,rot)=>part(pod,x,y,z,w,h,d,c,k,rot)
  function leaf(x,y,z,c,angle,tilt){
    part(leafGeo,x,y,z,.086,.01,.031,c,paint,[0,angle,tilt])
  }
  function rod(x,y,z,X,Y,Z,r,color=iron,k=steel,top=r,seg=8){
    start.set(x,y,z);tip.set(X,Y,Z).sub(start)
    const len=tip.length(),ratio=top/r
    q.setFromUnitVectors(up,tip.normalize())
    const open=r<=.012||k===silk||(k===paint&&top!==r)
    const shape=form('pipe'+[ratio,seg,open],()=>new T.CylinderGeometry(ratio,1,1,seg,1,open))
    part(shape,(x+X)*.5,(y+Y)*.5,(z+Z)*.5,r,len,r,color,k,q)
  }
  function cable(a,z,r,color=soot,sag=.1,count=10){
    let last=a
    for(let j=1;j<=count;j++){
      const u=j/count,pt=a.map((v,i)=>v+(z[i]-v)*u-(i===1?sag*4*u*(1-u):0))
      rod(...last,...pt,r,color);last=pt
    }
  }
  function ring(x,y,z,r,t,c,k=steel,rot=[0,0,0]){
    const torus=form('torus'+t/r,()=>new T.TorusGeometry(1,t/r,4,22))
    part(torus,x,y,z,r,r,r,c,k,rot)
  }
  function sign(key,x,y,z,w,h,ry=0,rx=0){
    part(sheet,x,y,z,w,h,1,art[key]?0xffffff:jade,art[key]?print:paint,[rx,ry,0],art[key])
  }
  function plane(x,y,z,w,h,k=glass,c=0xffffff,ry=0,rx=0){
    part(sheet,x,y,z,w,h,1,c,k,[rx,ry,0])
  }
  function vary(c,f=.09){return new T.Color(c).multiplyScalar(1+f*(rand()*2-1))}
  const uniforms={ink:{value:art.texture||weather},weather:{value:weather},rainTime:{value:0}}
  function finish(parent=group){
    for(const [i,{xyz,norm,uv,dye,idx}] of pools.entries()){
      if(!idx.length)continue
      const geo=new T.BufferGeometry()
      for(const [name,data,n] of [['position',xyz,3],['normal',norm,3],['uv',uv,2],['dye',dye,4]])
        geo.setAttribute(name,new T.Float32BufferAttribute(data,n))
      geo.setIndex(idx);geo.computeBoundingBox();geo.computeBoundingSphere()
      const options={uniforms,vertexShader,fragmentShader:(ctx.lighting?.chunks?.fragmentPars??'')+fragmentShader,
        transparent:i>0,depthWrite:i===0,side:i===1?T.DoubleSide:T.FrontSide,fog:false,clipping:false,
        blending:i===2?T.AdditiveBlending:T.NormalBlending}
      const mat=ctx.lighting?.createShaderMaterial?.(options)??new T.ShaderMaterial(options)
      mat.forceSinglePass=true
      const mesh=new T.Mesh(geo,mat);mesh.name=['店头及设备','橱窗','灯晕'][i]
      parent.add(mesh)
      xyz.length=norm.length=uv.length=dye.length=idx.length=0
    }
  }
  // Door leaves move in their own local frame. Both pulls and the advice
  // plate sit inside the 12 cm pocket between the inner trim and the fixed glass.
  function fitDoor(parent,side){
    const x=-side*.31
    for(const face of [-1,1]){
      const z=face*.038
      for(const y of [.936,1.333]){
        rod(x,y,face*.015,x,y,face*.026,.031,brass,steel,.031,14)
        rod(x,y,face*.026,x,y,z,.015,zinc,steel,.015,12)
        rod(x,y-.018,z,x,y+.018,z,.017,brass,steel,.017,12)
      }
      rod(x,.951,z,x,1.318,z,.014,0xb88952,steel,.014,14)
      rod(x,1.007,z,x,1.261,z,.014,0x693621,timber,.014,14)
      for(const y of [1.011,1.255])rod(x,y-.006,z,x,y+.006,z,.015,brass,steel,.015,12)
      for(const d of [-1,1]){
        b(d*.394,1.268,face*.023,.01,2.166,.009,rubber)
        b(d*.422,1.26,face*.035,.008,2.196,.004,brass,steel)
      }
      for(const y of [.178,1.052,2.382])b(0,y,face*.036,.802,.009,.006,brass,steel)
      sign('automatic',.025*side,1.142,face*.021,.169,.069,face<0?PI:0)
      for(const d of [-1,1])b(side*.154,1.142+d*.013,face*.022,.05,.008,.002,cream,lamp,0,0,-side*d*.62)
    }
    b(-side*.45,1.204,0,.008,2.34,.048,rubber)
    finish(parent)
  }
  function tile(x,y,z,w,h,color,ry){part(sheet,x,y,z,w,h,1,color,clay,[0,ry,0])}
  return {b,rod,oval,cable,ring,sign,plane,rand,vary,finish,tile,leaf,fitDoor,
    update(frame){uniforms.rainTime.value=frame.rainTime??frame.time*(ctx.weather?.rain??1)}}
}

function shell({b,rod,cable,ring,sign,tile,vary}){
  // The shell is the same footprint as the collider: 9.28 m x 7.10 m,
  // with a ventilated parapet and a single-storey standing-seam metal roof.
  for(const d of [-1,1]){
    b(d*4.535,1.56,-1.9,.21,3.12,7.1,0x5c5750)
    b(d*4.414,1.55,-1.89,.04,3.1,7.04,0x9c7962)
    b(d*4.642,.12,-1.89,.046,.24,7.09,iron,clay)
    for(let i=0;i<23;i++)for(let j=0;j<13;j++){
      tile(d*4.647,.354+j*.218,-5.291+i*.308,.300,.210,vary(j<2?0x685c4e:0xab9e87,.13),d*half)
    }
    for(const y of [.228,.79,3.052])b(d*4.658,y,-1.9,.039,.046,7.14,y>1?iron:0x665444,steel)
    for(const z of [1.56,-5.36])b(d*4.671,1.53,z,.04,3.06,.15,iron,steel)
    // Side street wall sign, flush with the ceramic so it can be read in passing.
    b(d*4.68,2.18,.033,.085,.82,2.39,pine,steel)
    sign('side',d*4.726,2.18,.033,2.32,.769,d*half)
    for(const y of [1.772,2.59])b(d*4.717,y,.033,.047,.036,2.406,brass,steel)
  }
  b(0,1.56,-5.345,9.28,3.12,.21,0x6b6258)
  b(0,1.55,-5.223,9.12,3.1,.04,0x9c7962)
  b(0,.125,-5.459,9.28,.25,.043,iron,clay)
  for(let i=0;i<30;i++)for(let j=0;j<13;j++)
    tile(-4.466+i*.308,.354+j*.218,-5.456,.299,.210,vary(j<2?0x655a4e:0x9d917e),PI)
  b(0,3.23,-1.87,9.38,.26,7.28,iron,steel)
  b(0,3.39,-1.87,9.43,.045,7.34,0x454948,roof)
  for(const d of [-1,1]){
    b(d*4.65,3.54,-2.033,.14,.26,6.95,0x5c6264,roof)
    b(d*4.65,3.691,-2.033,.198,.051,7.03,zinc,steel)
    b(d*4.701,3.312,-1.91,.04,.035,7.21,zinc,steel)
    for(const z of [-4.8,-3.27,-1.74,-.21,1.32])b(d*4.741,3.569,z,.027,.216,.05,iron,steel)
  }
  b(0,3.625,1.593,9.40,.48,.26,0x635f55)
  b(0,3.888,1.62,9.54,.074,.39,zinc,steel)
  b(0,3.55,-5.48,9.4,.28,.135,iron,roof)
  b(0,3.704,-5.48,9.48,.045,.19,zinc,steel)
  for(let i=-9;i<=9;i++)b(i*.466,3.434,-2,.027,.048,6.88,0x727879,roof)
  for(const d of [-1,1]){
    // Sleeve collars, offset shoe and grated rainwater hopper.
    const x=4.748*d,z=-4.895
    rod(x,.20,z,x,3.13,z,.052,zinc)
    rod(x,3.13,z,x-d*.213,3.52,z,.053,zinc)
    rod(x,.20,z,x,.105,z+.095,.053,zinc)
    rod(x,.105,z+.095,x,.055,z+.095,.06,soot)
    b(x,.024,z+.095,.31,.048,.33,iron,steel)
    for(let j=-4;j<=4;j++)b(x+j*.031,.05,z+.095,.014,.008,.28,zinc,steel)
    for(const y of [.45,1.66,2.88]){
      b(x-d*.045,y,z,.121,.055,.182,iron,steel)
      rod(x,y-.022,z,x,y+.022,z,.067,tin)
    }
    // Service run tucked below the parapet, not floating over the roof.
    for(const y of [2.81,2.87]){
      cable([x,y,1.42],[x,y,-1.75],.012,soot,.17)
      cable([x,y,-1.75],[x,y,-4.61],.012,soot,.12)
    }
    for(const zz of [1.42,-1.75,-4.61])b(x-d*.032,2.83,zz,.134,.14,.074,zinc,steel)
  }
  // Condensers on vibration pads. Recessed fans sit behind concentric wire guards.
  for(const d of [-1,1]){
    const x=d*4.849,z=-3.65
    for(const dz of [-.358,.358])b(x,.068,z+dz,.369,.136,.119,iron,road)
    b(x,.45,z,.32,.63,1.05,0xb2b29f,steel)
    b(x,.773,z,.352,.039,1.084,0xd6d4c2,steel)
    b(x+d*.163,.455,z-.347,.018,.559,.249,0x898f83,steel)
    const face=5.016*d
    rod(face,.452,z+.138,face+d*.009,.452,z+.138,.262,soot,steel,.262,30)
    for(let j=0;j<6;j++){
      const a=j*PI/3
      b(face+d*.012,.452+.121*cos(a),z+.138+.121*sin(a),.01,.185,.066,0x546565,steel,a+.38)
    }
    for(const r of [.083,.139,.193,.244])ring(face+d*.024,.452,z+.138,r,.006,zinc,steel,[0,half,0])
    for(let i=-3;i<=3;i++)b(face+d*.031,.452,z+.138+.058*i,.011,.48*Math.sqrt(1-i*i/17),.009,tin,steel)
    rod(face,.452,z+.138,face+d*.036,.452,z+.138,.052,iron)
    for(const offset of [0,.069]){
      const a=4.754*d
      rod(x,.452+offset,z-.483,a,.452+offset,-4.365+offset,.022,tin)
      rod(a,.452+offset,-4.365+offset,a,2.05,-4.365+offset,.022,0xb1afa1)
      rod(a,2.05,-4.365+offset,a-d*.131,2.05,-4.365+offset,.023,zinc)
    }
    // Recessed louvres and electrical disconnect.
    b(4.687*d,2.2,-3.029,.10,.68,1.25,soot,steel)
    for(let i=0;i<11;i++)b(4.75*d,1.886+i*.061,-3.029,.081,.041,1.208,zinc,steel,0,0,-d*.34)
    b(4.755*d,1.31,-2.12,.167,.431,.341,0xaaaba2,steel)
    b(4.848*d,1.31,-2.12,.029,.395,.285,0x7e8782,steel)
    b(4.87*d,1.31,-2.12,.03,.11,.061,soot,steel)
    rod(4.75*d,1.52,-2.12,4.75*d,2.78,-2.12,.022,zinc)
  }
  // A baffled exhaust hood and a low compressor are visible in orbit view.
  for(const [x,z,w] of [[-3.08,-4.19,1.2],[2.80,-4.47,.862]]){
    b(x,3.526,z,w+.12,.161,.91,iron,steel)
    b(x,3.82,z,w,.60,.78,0x808889,steel)
    b(x,4.154,z,w+.09,.071,.862,tin,steel)
    b(x,3.84,z+.392,w-.10,.498,.023,soot)
    for(let i=0;i<10;i++)b(x,3.636+i*.045,z+.421,w-.124,.015,.05,zinc,steel,.28)
    for(const d of [-1,1])b(x+d*(w*.5-.071),3.838,z+.409,.043,.495,.052,tin,steel)
    // Rear access panel with stamped slots and a disconnect above the pipe.
    b(x,3.862,z-.401,w-.09,.448,.039,0x475556,steel)
    for(let i=0;i<7;i++)b(x-.075,3.684+i*.056,z-.428,w-.308,.026,.031,tin,steel,-.43)
    b(x+w*.5-.139,3.872,z-.44,.12,.273,.067,zinc,steel)
    b(x+w*.5-.139,3.902,z-.479,.053,.081,.02,brick)
  }
  // A folded steel exhaust riser sits over the wok line. A roof curb and
  // short hangers carry the horizontal outlet to the flue beside the walkway.
  const flue=1.439
  for(const x of [flue,3.204]){
    b(x,3.504,-3.496,.801,.164,.866,iron,roof)
    b(x,3.595,-3.496,.856,.053,.899,zinc,steel)
    b(x,3.869,-3.496,.582,.545,.56,0x99a4a3,steel)
    for(const y of [3.667,4.075])b(x,y,-3.496,.611,.052,.593,tin,steel)
  }
  b(2.31,3.919,-3.496,1.278,.404,.47,0x919b99,steel)
  for(let i=0;i<4;i++)b(1.815+i*.337,3.919,-3.496,.03,.437,.522,iron,steel)
  b(flue,4.165,-3.496,.639,.074,.64,iron,steel)
  rod(flue,4.193,-3.496,flue,4.396,-3.496,.298,tin,steel,.201,24)
  rod(flue,4.392,-3.496,flue,5.41,-3.496,.198,0x9fa7a5,steel,.198,24)
  for(const y of [4.4,4.86,5.373])rod(flue,y-.023,-3.496,flue,y+.023,-3.496,.216,zinc,steel,.216,24)
  rod(flue,5.41,-3.496,flue,5.595,-3.496,.164,soot,steel,.164,18)
  for(const s of [-1,1])b(flue+s*.209,5.488,-3.496,.025,.213,.064,tin,steel)
  rod(flue,5.576,-3.496,flue,5.609,-3.496,.326,iron,steel,.326,24)
  rod(flue,5.607,-3.496,flue,5.72,-3.496,.33,tin,steel,.078,24)
  for(const d of [-1,1])for(const u of [-1,1])b(2.8+d*.334,4.248,-4.47+u*.324,.034,.196,.035,iron,steel)
  b(2.8,4.34,-4.47,.87,.066,.84,zinc,steel)
  for(const z of [-4.18,-4.05])rod(-2.59,3.49,z,2.37,3.49,z,.046,tin)
  for(let i=-2;i<=2;i++)b(i,3.45,-4.125,.11,.09,.33,iron,steel)
  // Wet maintenance walk boards and a hatch for roof access.
  for(let i=-3;i<=3;i++){
    b(i*.82,3.478,-3.29,.808,.033,.583,vary(0x838484),roof)
    for(const d of [-1,1])b(i*.82,3.498,-3.29+d*.247,.784,.01,.027,iron,steel)
  }
  b(.07,3.508,-2.52,.928,.116,.939,iron,steel)
  b(.07,3.597,-2.52,1.021,.076,1.021,zinc,roof)
  b(.07,3.642,-2.52,.934,.023,.923,0x677879,roof)
  for(const dx of [-.27,.27]){
    b(.07+dx,3.633,-2.998,.16,.064,.054,iron,steel)
    rod(.07+dx-.09,3.654,-3.014,.07+dx+.09,3.654,-3.014,.019,tin)
  }
  for(const dx of [-.112,.112])rod(.07+dx,3.649,-2.142,.07+dx,3.704,-2.142,.014,iron)
  rod(-.042,3.704,-2.142,.182,3.704,-2.142,.015,iron)
  for(const y of [2.45,2.63]){
    rod(-4.4,y,-5.526,4.34,y,-5.526,.032,zinc)
    for(const x of [-4.4,4.34]){
      rod(x,y,-5.526,x,y,-5.43,.032,zinc)
      rod(x,y,-5.481,x,y,-5.446,.06,iron)
    }
    for(let i=-4;i<=4;i++)b(i,y,-5.506,.06,.102,.103,iron,steel)
  }
  for(const x of [-3.27,.36,3.17]){
    b(x,1.64,-5.52,1.38,.674,.154,soot)
    for(let i=0;i<9;i++)b(x,1.355+i*.07,-5.621,1.33,.04,.068,zinc,steel,-.45)
    b(x,2.021,-5.593,1.53,.036,.264,iron,steel,-.12)
  }
  // Offset the ladder past the horizontal services, with a return above the coping.
  for(const x of [-1.856,-1.304]){
    for(const y of [.97,2.112,3.134])b(x,y,-5.581,.054,.081,.262,zinc,steel)
    rod(x,.804,-5.707,x,4.286,-5.707,.029,iron)
    rod(x,4.286,-5.707,x,4.398,-5.604,.029,brass)
    rod(x,4.398,-5.604,x,4.398,-5.196,.029,brass)
    rod(x,4.398,-5.196,x,3.45,-5.196,.029,iron)
    b(x,3.447,-5.196,.189,.079,.177,zinc,steel)
  }
  for(let i=0;i<11;i++)rod(-1.856,.882+i*.271,-5.707,-1.304,.882+i*.271,-5.707,.017,tin)
}

function windows({b,rod,plane,sign,vary}){
  // Fixed lights run outside the moving leaves, *not* through them. The
  // first 0.8 m on either side receives the sliding door when it opens.
  for(const d of [-1,1]){
    b(d*4.563,1.536,1.59,.18,3.072,.28,iron)
    b(d*4.565,1.41,1.747,.168,2.82,.054,mahogany,timber)
    b(d*4.565,1.396,1.783,.101,2.67,.026,cedar,timber)
    b(d*4.565,.143,1.785,.175,.209,.05,pine,steel)
    for(const y of [.247,2.282])b(d*4.565,y,1.785,.18,.033,.053,brass,steel)
    b(d*2.765,.217,1.491,3.56,.43,.054,0x675341,clay)
    b(d*2.765,.217,1.67,3.56,.43,.022,0x675341,clay)
    b(d*3.178,.217,1.58,2.725,.43,.145,0x675341,clay)
    for(let i=0;i<21;i++)for(let j=0;j<3;j++)
      b(d*(1.074+i*.167),.098+j*.105,1.69,.161,.099,.022,vary(j===2?0x337563:0x28604f,.22),clay)
    b(d*2.742,.391,1.704,3.532,.049,.082,0x704521,timber)
    b(d*2.742,.431,1.722,3.556,.045,.112,0xa57143,timber)
    b(d*2.742,.431,1.486,3.556,.045,.06,0x785133,timber)
    b(d*3.178,.431,1.591,2.725,.045,.165,0x785133,timber)
    b(d*2.742,.457,1.751,3.566,.011,.046,brass,steel)
    b(d*.965,1.223,1.51,.09,2.4,.058,mahogany,timber)
    b(d*.965,1.223,1.722,.09,2.4,.065,mahogany,timber)
    b(d*.963,1.229,1.765,.076,2.355,.022,cedar,timber)
    b(d*.942,1.214,1.78,.011,2.32,.009,brass,steel)
    const posts=[1.051,2.169,3.294,4.441]
    for(let i=0;i<4;i++){
      const x=d*posts[i],w=i===0||i===3?.068:.043
      b(x,1.438,1.697,w+.019,1.975,.036,rubber)
      b(x,1.438,1.727,w,1.981,.049,pine,steel)
      b(x-.006,1.438,1.756,w*.63,1.974,.014,0x497266,steel)
      b(x+.011,1.438,1.766,.008,1.974,.011,0xb2976d,steel)
      for(const y of [.498,2.112,2.38])rod(x,y,1.754,x,y,1.773,.009,tin)
      if(i===3)continue
      const mid=d*(posts[i]+posts[i+1])/2,span=posts[i+1]-posts[i]
      plane(mid,1.289,1.685,span-.044,1.602)
      plane(mid,2.265,1.686,span-.045,.258)
      // Separate ventilator sash, glazing beads and brass finger latch.
      for(const y of [2.139,2.389])b(mid,y,1.726,span-.066,.018,.046,zinc,steel)
      for(const s of [-1,1])b(mid+s*(span*.5-.048),2.263,1.723,.018,.256,.043,zinc,steel)
      b(mid,2.151,1.756,.113,.024,.037,brass,steel)
      for(const y of [.481,2.082])b(mid,y,1.696,span-.053,.019,.033,rubber)
    }
    for(const y of [.468,2.109,2.428]){
      b(d*2.744,y,1.715,3.493,.044,.089,pine,steel)
      b(d*2.744,y+.011,1.765,3.473,.008,.014,y===2.109?brass:tin,steel)
    }
    // Narrow timber blind in the end bay only; leave views to the cook clear.
    for(let i=0;i<12;i++){
      const c= i%3===0?0xb98050:0x95633e
      b(3.864*d,2.363-.049*i,1.621,1.061,.039,.035,c,timber,.24)
    }
    for(const s of [-1,1])rod(d*(3.864+s*.326),1.802,1.645,d*(3.864+s*.326),2.4,1.645,.006,0xe2bb80,canvas)
    b(d*3.864,1.795,1.627,1.074,.029,.042,mahogany,timber)
    b(d*3.864,2.426,1.596,1.118,.077,.091,mahogany,timber)
  }
  b(0,2.431,1.572,2.015,.072,.197,mahogany,timber)
  b(0,2.446,1.69,1.94,.056,.061,cedar,timber)
  b(0,2.436,1.725,1.82,.015,.012,brass,steel)
  b(0,.017,1.568,1.84,.034,.177,zinc,steel)
  for(const z of [1.532,1.59,1.632])b(0,.037,z,1.84,.007,.019,soot)
  b(0,2.761,1.568,9.04,.604,.193,iron)
  b(0,2.763,1.46,9.05,.58,.042,0x703c26,timber)
  for(const y of [2.503,2.912])b(0,y,1.434,9.062,.023,.018,0xba8246,timber)
  b(0,2.513,1.42,.336,.067,.07,rubber,steel)
  b(0,2.512,1.377,.087,.028,.014,0x48806b,steel)
  b(0,2.512,1.369,.012,.012,.003,0x9cffa0,lamp)
  b(0,2.508,1.68,9.19,.123,.102,mahogany,timber)
  for(const y of [2.479,2.512,2.545])b(0,y,1.743,9.195,.014,.018,0x8c583c,timber)
  // Hanging signs are on the fixed glass. Cords meet the rail above them.
  for(const d of [-1,1])rod(-1.59+d*.224,1.788,1.777,-1.59,2.109,1.777,.005,brass)
  b(-1.59,1.662,1.781,.661,.272,.038,mahogany,timber)
  sign('open',-1.59,1.662,1.804,.627,.244)
  sign('side',-1.59,1.662,1.755,.625,.212,PI)
  sign('hours',-1.595,1.308,1.702,.393,.339)
  sign('poster',-3.796,1.203,1.704,.401,.766)
  sign('poster',-3.796,1.203,1.682,.401,.766,PI)
  sign('hours',-1.595,1.308,1.682,.393,.339,PI)
  sign('rice',3.831,1.37,1.682,.671,.259,PI)
  sign('rice',3.831,1.37,1.704,.671,.259)
}

function fascia({b,rod,plane,sign,cable,vary,ring}){
  // A sheet-metal shutter hood sits behind the canvas. The valance clears
  // the transom, with continuous piping, folded ends and a discreet drip edge.
  b(0,2.689,1.72,9.39,.229,.286,iron,steel)
  b(0,2.573,1.776,9.403,.044,.113,zinc,steel)
  for(let i=0;i<16;i++){
    const x=(i-7.5)*.586
    b(x,2.687,2.061,.585,.047,.744,vary(0x9d3020,.07),canvas,.225)
    b(x,2.537,2.416,.586,.146,.032,vary(0xb73a25,.065),canvas)
    b(x-.29,2.705,2.064,.012,.019,.749,0xd45732,canvas,.225)
    b(x-.29,2.537,2.433,.012,.145,.011,0x8b2116,canvas)
    sign('hem',x,2.552,2.434,.561,.117)
  }
  b(0,2.492,2.438,9.377,.014,.009,0xf1ab65,canvas)
  b(0,2.459,2.419,9.391,.02,.044,0x711b14,canvas)
  b(0,2.609,2.41,9.405,.025,.075,0xc94929,canvas)
  for(const x of [-4.649,-3.287,-2.158,-.961,.961,2.158,3.287,4.649]){
    rod(x,2.716,1.742,x,2.571,2.391,.021,iron)
    rod(x,2.392,1.783,x,2.577,2.287,.018,iron)
    rod(x,2.535,2.171,x,2.535,2.211,.032,brass)
  }
  for(const x of [-3.85,-1.89,0,1.89,3.85]){
    rod(x,2.578,2.056,x,2.65,2.056,.139,iron,steel,.105,16)
    rod(x,2.568,2.056,x,2.579,2.056,.111,cream,lamp,.111,16)
    plane(x,2.565,2.059,.75,.52,halo,0xffb76d,0,half)
  }
  // Blackened slat shadow gap behind the shop's jade enamel name.
  b(0,3.318,1.787,9.32,1.027,.131,soot,steel)
  for(let i=-55;i<=55;i++)
    b(i*.083,3.311,1.879,.052,.984,.074,vary(0x6b3827,.15),timber)
  for(const y of [2.837,3.831])b(0,y,1.854,9.417,.062,.163,mahogany,timber)
  b(0,3.89,1.822,9.543,.055,.354,iron,roof)
  b(0,3.906,2,9.549,.025,.029,zinc,steel)
  for(let i=0;i<14;i++)b((i-6.5)*.669,3.855,1.953,.051,.055,.064,0x995e38,steel)
  b(-.147,3.308,1.934,6.569,.929,.173,soot,steel)
  b(-.147,3.316,2.025,6.477,.866,.037,pine,steel)
  sign('brand',-.147,3.316,2.049,6.34,.793)
  for(const y of [2.903,3.728])b(-.147,y,2.049,6.426,.027,.039,brass,steel)
  for(const x of [-3.348,3.054]){
    b(x,3.316,2.049,.027,.833,.039,brass,steel)
    for(const y of [2.907,3.728])rod(x,y,2.067,x,y,2.08,.016,tin)
  }
  // Angled gooseneck lights have torqued clamping rings and warm inset lenses.
  for(const x of [-2.297,-.147,2.003]){
    b(x,3.878,1.978,.174,.104,.071,soot,steel)
    rod(x,3.881,2,x,4.004,2.15,.022,iron)
    rod(x,4.004,2.15,x,4.004,2.299,.023,iron)
    rod(x,4.004,2.299,x,3.933,2.327,.023,zinc)
    rod(x,3.942,2.327,x,3.892,2.321,.056,iron)
    rod(x,3.898,2.322,x,3.771,2.277,.069,pine,steel,.151,16)
    rod(x,3.77,2.277,x,3.759,2.273,.145,brass,steel,.146,16)
    rod(x,3.755,2.271,x,3.748,2.269,.119,0xffe1a7,lamp,.119,16)
    plane(x,3.705,2.255,.84,.41,halo,0xffba70,0,1.08)
    cable([x-.061,3.869,2.01],[x,3.927,2.321],.01,soot,.06,5)
  }
  // Narrow illuminated double-sided blade mounted perpendicular to the street.
  for(const y of [2.989,3.654]){
    b(4.253,y,1.926,.113,.119,.244,soot,steel)
    b(4.253,y,2.097,.055,.056,.231,zinc,steel)
  }
  b(4.254,3.313,2.187,.405,1.165,.472,0x6b261d,steel)
  sign('blade',4.254,3.313,2.43,.369,1.114)
  for(const d of [-1,1])sign('blade',4.254+d*.207,3.313,2.211,.394,1.112,d*half)
  for(const y of [2.728,3.898])b(4.254,y,2.187,.431,.034,.495,0x292628,steel)
  // A brass relief of the wok fills the matching timber bay on the left.
  rod(-4.015,3.314,1.917,-4.015,3.314,2.007,.391,pine,steel,.391,36)
  ring(-4.015,3.314,2.017,.361,.014,brass)
  rod(-4.015,3.145,2.022,-4.015,3.287,2.022,.097,brass,steel,.221,22)
  for(const s of [-1,1])rod(-4.015+s*.194,3.25,2.029,-4.015+s*.274,3.317,2.029,.017,brass)
  for(let i=-1;i<=1;i++){
    const x=-4.015+i*.082
    rod(x,3.344,2.022,x-.032,3.427,2.022,.016,brass)
    rod(x-.032,3.427,2.022,x+.012,3.542,2.022,.016,brass,steel,.006)
  }
  // Two small ribbed paper lights sit beyond the sightline of the central seats.
  for(const x of [-4.247,4.247]){
    rod(x,2.27,2.014,x,2.627,2.014,.011,soot)
    const levels=[[-.25,.068],[-.213,.122],[-.146,.158],[0,.18],[.146,.158],[.213,.122],[.25,.068]]
    for(let i=1;i<levels.length;i++){
      const [a,r]=levels[i-1],[u,t]=levels[i]
      rod(x,2.079+a,2.014,x,2.079+u,2.014,r,0xff6d2e,silk,t,24)
    }
    for(const y of [1.83,2.326])rod(x,y-.028,2.014,x,y+.028,2.014,.086,soot,steel,.086,16)
    for(const d of [-1,1])ring(x,2.079+d*.211,2.014,.124,.007,brass,steel,[half,0,0])
    rod(x,1.769,2.014,x,1.806,2.014,.015,brass)
    rod(x,1.687,2.014,x,1.769,2.014,.028,brick,canvas,.013)
    plane(x,2.09,2.219,1.074,1.267,halo,0xff5e20)
  }
  // Braided strings of dried peppers flank the door outside its sliding leaves.
  for(const side of [-1,1]){
    const x=side*1.065,z=2.169
    rod(x,2.634,z,x,1.828,z,.008,brass)
    for(let i=0;i<26;i++){
      const a=i*2.4,y=2.419-i*.021,r=.074-i*.0017
      const u=x+cos(a)*r,v=z+sin(a)*r
      rod(x,y,z,u,y-.047,v,.008,0x857746,timber,.015,5)
      rod(u,y-.047,v,u+.018*cos(a),y-.104,v+.019*sin(a),.022,i%3?0xe43d19:0xaa2015,paint,.026,7)
      rod(u+.018*cos(a),y-.104,v+.019*sin(a),u+.017*sin(a),y-.186,v+.028*sin(a),.026,i%3?0xc72511:0x9c170f,paint,.003,7)
    }
  }
}

function pavement({b,rod,oval,leaf,sign,ring,vary,rand}){
  b(0,.014,1.89,9.33,.028,.676,iron,road)
  for(let i=0;i<29;i++)for(let j=0;j<3;j++){
    b((i-14)*.321,.034,1.665+j*.219,.314,.012,.211,vary(0x8a8076,.13),road)
  }
  b(0,.018,2.306,9.328,.036,.166,soot)
  for(let i=-15;i<=15;i++){
    const x=i*.30
    b(x,.036,2.308,.293,.009,.149,zinc,steel)
    for(let j=-3;j<=3;j++)b(x+.039*j,.041,2.308,.019,.003,.101,rubber)
  }
  for(const z of [2.229,2.387])b(0,.034,z,9.3,.018,.017,tin,steel)
  // Door mat kept level with the surrounding step.
  b(0,.043,1.916,1.728,.006,.49,0x262426,canvas)
  for(let i=-8;i<=8;i++)b(0,.047,1.915+i*.026,1.68,.002,.013,0x493e33,canvas)
  for(const d of [-1,1])b(.73*d,.049,1.916,.022,.003,.407,0xb88943,canvas)

  // Hinged A-frame: front follows the same tilt as the artwork, with a
  // visible hinge, rear stay and four rubber feet (no leg in front of type).
  const X=3.619,theta=-.186
  for(const d of [-1,1]){
    const x=X+.354*d
    b(x,.562,2.195,.047,1.045,.066,cedar,timber,theta)
    b(x,.562,1.978,.046,1.045,.058,mahogany,timber,-theta)
    for(const z of [1.884,2.286])b(x,.062,z,.052,.042,.071,rubber)
    b(x,.36,2.091,.013,.027,.305,zinc,steel)
    rod(x-.039,1.032,2.092,x+.039,1.032,2.092,.027,brass)
  }
  b(X,.594,2.19,.668,.914,.047,mahogany,timber,theta)
  sign('special',X,.6,2.218,.634,.885,0,theta)
  for(const y of [.137,1.05])b(X,y,2.22+(y-.6)*Math.tan(theta),.704,.041,.055,cedar,timber,theta)
  b(X,1.074,2.104,.762,.041,.119,0xae7746,timber)
  for(const d of [-1,1])rod(X+d*.31,1.034,2.134,X+d*.31,1.034,2.148,.013,tin)

  // Commuters' umbrella stand; an empty slot and differently folded canopies.
  const U=-1.578
  b(U,.076,1.95,.571,.062,.328,iron,steel)
  for(const dx of [-.26,.26])for(const dz of [-.134,.134])rod(U+dx,.09,1.95+dz,U+dx,.51,1.95+dz,.011,zinc)
  for(const y of [.212,.481]){
    for(const dz of [-.134,.134])rod(U-.26,y,1.95+dz,U+.26,y,1.95+dz,.01,zinc)
    for(let j=0;j<=4;j++)rod(U-.26+j*.13,y,1.816,U-.26+j*.13,y,2.084,.01,zinc)
  }
  for(const [i,col,handle] of [[0,0x223c57,mahogany],[1,0x8f2825,brass],[3,0xa6b4ac,0xebe7dc]]){
    const x=U-.195+i*.13,z=1.945+(i%2)*.065,h=.805+i*.029
    rod(x,.104,z,x,h+.054,z,.008,handle)
    rod(x,.137,z,x,h-.068,z,.018,col,canvas,.059)
    for(let j=0;j<7;j++){
      const a=j*tau/7
      rod(x+.016*cos(a),.177,z+.016*sin(a),x+.06*cos(a),h-.062,z+.06*sin(a),.003,vary(col,.39),canvas)
    }
    rod(x,h-.251,z,x,h-.223,z,.052,0x4b4541,canvas)
    for(let j=0;j<8;j++){
      const a=j*PI/8
      rod(x+.038*cos(a)-.038,h+.054+.038*sin(a),z,x+.038*cos(a+PI/8)-.038,h+.054+.038*sin(a+PI/8),z,.011,handle)
    }
    rod(x-.076,h+.054,z,x-.076,h+.013,z,.011,handle)
  }

  // A pair of glazed crocks of fresh herbs and a taller nandina by the window.
  function pot(x,z,r,h,size,count,col){
    const y=.043+h
    rod(x,.043,z,x,.079,z,r*.79,soot,clay,r*.78,16)
    rod(x,.079,z,x,y,z,r*.67,col,clay,r,18)
    rod(x,y-.05,z,x,y,z,r*1.06,col,clay,r*1.06,18)
    rod(x,y,z,x,y+.003,z,r*.92,0x251d15,clay,r*.92,18)
    ring(x,y-.056,z,r*.99,.008,brass,steel,[half,0,0])
    for(let j=0;j<count;j++){
      const a=j*2.4,L=size*(.56+.44*rand()),dx=r*(.5+rand()*.75)*cos(a),dz=r*1.04*sin(a)
      rod(x+dx*.31,y,z+dz*.31,x+dx,y+L,z+dz,.006,0x57562b,timber,.003,5)
      for(let k=0;k<5;k++){
        const angle=a+k*2.4,f=.38+k*.15
        const sx=x+dx*(.3+.7*f),sy=y+f*L,sz=z+dz*(.3+.7*f)
        const color=[0x426a36,0x718e35,0x609851,0x487a41,0x8bb443][(j+k)%5]
        leaf(sx+.063*cos(angle),sy+.03,sz-.063*sin(angle),color,angle,.16+rand()*.69)
        if(k===4&&j%3===1)oval(sx,sy-.023,sz,.015,.034,.015,0xd62f16,paint,[0,0,.34])
      }
    }
  }
  pot(-4.193,2.006,.194,.291,.718,12,0x946042)
  pot(-3.793,2.028,.151,.216,.407,8,0x296c65)
  pot(4.227,1.985,.193,.267,.477,10,0x904029)
}

// Tokyo shop proportions and daylight windows informed by Waseda Weekly's
// 2025 Takadanobaba feature (湘遇 TOKYO). Not a scan or an imported storefront.
// Entry, movable sliding leaves, occupancy and collision remain host-owned.
export function buildExterior(ctx){
  const s=shopfront(ctx)
  shell(s);windows(s);fascia(s);pavement(s)
  s.finish()
  return {update:s.update,fitDoor:s.fitDoor}
}
