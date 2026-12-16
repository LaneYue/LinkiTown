import * as T from 'three'

// A bottle has the same geometry on its tray and in the diner's view.
// The brush marks are drawn on the curved paper, not a browser font.
const bottles={
  vinegar:{name:'陈醋',h:.176,r:.031,glass:0x471a12,lid:0xac2921,paper:0xffefc9,ink:0x381b16,
    strokes:[[[1,2],[7,2]],[[3,2],[3,8],[2,10]],[[5,2],[5,8],[6.5,8]],
      [[1.3,14.8],[1.3,5],[6.9,5],[6.9,14.8]],[[1.3,11.1],[6.9,11.1]],[[1.3,14],[6.9,14]],
      [[8.2,3.4],[15,3.4]],[[10,1],[10,6.2]],[[13,1],[13,6.2]],[[7.9,6.2],[15.5,6.2]],
      [[9,14.8],[9,8.3],[14,8.3],[14,14.8]],[[9,11],[14,11]],[[9,14],[14,14]]]},
  sesame:{name:'香油',h:.156,r:.0295,glass:0xb65312,lid:0xd89c4f,paper:0xffe69a,ink:0x632918,
    strokes:[[[13,1],[9,1.9],[3,2.3]],[[1.3,4.5],[14.6,4.5]],[[8,2],[8,8.1]],
      [[6.8,4.6],[4.4,6.9],[1.3,8.4]],[[9.1,4.7],[11.5,6.9],[15,8.3]],
      [[3.6,15],[3.6,9],[12.4,9],[12.4,15]],[[3.6,11.7],[12.4,11.7]],[[3.6,14.3],[12.4,14.3]]]},
}
// Lower character of the two-line 香油 label (hand-lettered, vertical).
const oil=[[[1.3,1.4],[3.9,3.4]],[[.9,5.9],[3.3,7.6]],[[1.5,14.3],[4.1,9.4]],
  [[5.9,15.1],[5.9,4.6],[14.4,4.6],[14.4,15.1]],[[10.2,.9],[10.2,14.4]],
  [[6.1,9.4],[14.4,9.4]],[[6.1,14.3],[14.4,14.3]]]
const hot=[[[3.3,1],[4.4,2.5]],[[.9,3.4],[7,3.4]],[[2.1,5],[3,7.3]],[[5.9,4.8],[4.9,7.4]],
      [[.9,8],[7,8]],[[1.1,10.7],[6.4,10.7]],[[4,8],[4,15]],[[7.5,3.1],[15.3,3.1]],
      [[8.1,9],[8.1,5.4],[14.1,5.4],[14.1,8.6],[8.1,8.6]],[[11.1,1],[11.1,15]],
      [[10.6,8.9],[8.8,11.7],[6.6,13.6]],[[11.6,8.9],[13.2,11.5],[15.2,13.5]]]
function batch(){
  const position=[],color=[],indices=[],tone=new T.Color()
  function vertex(x,y,z,c,k=1){
    const i=position.length/3
    tone.set(c)
    position.push(x,y,z)
    color.push(tone.r*k,tone.g*k,tone.b*k)
    return i
  }
  function quad(a,b,c,d){indices.push(a,b,d,b,c,d)}
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(position,3))
    g.setAttribute('color',new T.Float32BufferAttribute(color,3))
    g.setIndex(indices)
    return g
  }
  return {vertex,quad,finish}
}
function bottleShape({h,r,glass,lid,paper,ink,strokes}){
  const {sin,cos,PI,exp}=Math
  const {vertex,quad,finish}=batch()
  const gold=0xe5a553, dark=0x2c1512
  // Lathed glass, porcelain shoulder, ridged metal collar and a short open spout.
  function band(profile,col,glint=0,rib=false){
    const n=rib?48:24,tint=new T.Color()
    let start
    for(let j=0;j<profile.length;j++){
      const [y,radius,gain=1]=profile[j]
      for(let i=0;i<n;i++){
        const a=2*PI*i/n,rr=r*radius
        const f=cos(a-.25)
        const sheen=glint*(.82*exp(-115*(sin(a)+.7)**2)+.38*exp(-155*(sin(a)-.82)**2))
        const k=gain*(.76+.13*f-.14*sin(a)+(rib?.16*(i%2):0))
        const c=tint.set(col).multiplyScalar(k).addScalar(sheen)
        const p=vertex(rr*sin(a),(y-.5)*h,rr*cos(a),c)
        if(!i)start=p
        if(j){const q=i===n-1?start:p+1;quad(p-n,q-n,q,p)}
      }
    }
  }
  band([[0,0],[0,.83,.5],[.011,.93],[.032,.99,1.24],[.053,1],[.599,1],[.635,.96,1.23],
    [.67,.89,1.36],[.729,.55,1.55],[.761,.413,1.36],[.80,.386],[.938,.386]],glass,.15)
  band([[.026,.981],[.038,.998]],glass,.18)
  band([[.044,1.002],[.048,1.003]],0xa04f22,.12)
  band([[.787,.382],[.795,.48],[.827,.48],[.83,.386]],gold,.47)
  band([[.83,.408],[.85,.498],[.91,.498],[.918,.389,1.43]],lid,.21,true)
  band([[.92,.39],[.933,.306,1.47],[.936,.182,1.28],[.975,.154],[.989,.185],[1,.179],[1,.111]],gold,.47)
  band([[.916,.398],[.924,.391]],lid,.11)
  band([[1,.111],[.949,.105],[.949,0]],dark)
  band([[.112,1.015],[.565,1.015]],paper)
  band([[.118,1.019],[.143,1.019]],lid)
  band([[.155,1.019],[.165,1.019]],gold)
  band([[.53,1.019],[.545,1.019]],gold)
  // Draw the strokes along arcs so the ink stays flush with the cylinder.
  const pair=strokes===bottles.sesame.strokes
  const m=pair?.01075*h:Math.min(.068*r,.019*h)
  let facing=0,row=0
  function label(x,y,c){
    const a=m*(x-8)/r+facing
    return vertex(1.026*r*sin(a),-.151*h+(8-y+row)*m,1.026*r*cos(a),c)
  }
  function mark([x,y],[x1,y1],width,c){
    const dx=x1-x,dy=y1-y,len=Math.hypot(dx,dy)
    const u=dx/len,v=dy/len,n=Math.ceil(len/2)
    let a,b
    for(let i=0;i<=n;i++){
      const d=(len+width*.7)*i/n-width*.35
      const X=x+d*u,Y=y+d*v,t=width*(.48+.12*i/n)
      const p=label(X-v*t,Y+u*t,c),q=label(X+v*t,Y-u*t,c)
      if(i)quad(a,p,q,b)
      a=p;b=q
    }
  }
  // Duplicate the calligraphy for diners on both sides of the table.
  for(facing of [0,PI]){
    row=pair?8.25:0
    for(const line of strokes)for(let i=1;i<line.length;i++)mark(line[i-1],line[i],1.01,ink)
    if(pair){
      row=-8.25
      for(const line of oil)for(let i=1;i<line.length;i++)mark(line[i-1],line[i],1.1,ink)
    }
    mark([18.2,10],[18.2,14],3.1,0xc54227)
    for(const y of [10,11.5,13])mark([17.5,y],[18.9,y],.39,0xffe5a3)
  }
  return finish()
}
export function createSeasoning(id){
  const spec=bottles[id]
  const mesh=new T.Mesh(bottleShape(spec),new T.MeshBasicMaterial({vertexColors:true}))
  mesh.name=spec.name
  return mesh
}

// One low, round, footed jar of chili crisp. The underglaze panels are part
// of the lathed ceramic instead of decals floating over the rim.
function chiliJar(){
  const {sin,cos,PI,exp}=Math
  const out=batch(),{vertex,quad,finish}=out
  const cream=0xfff3d8,blue=0x24517c,trim=0x7394a3,red=0xad2918
  const n=64
  const body=[
    [0,0,blue],[.032,0,blue],[.033,.003,cream],[.031,.007,cream],
    [.037,.009,blue],[.043,.011,blue],[.046,.014,cream],[.0475,.016,blue],
    [.048,.017,cream],[.051,.024,cream],[.0525,.039,cream],[.051,.050,cream],
    [.048,.057,cream],[.046,.059,blue],[.046,.061,cream],[.046,.064,cream],
    [.0485,.066,blue],[.0495,.068,blue],[.049,.070,cream],[.047,.071,cream],
    [.045,.071,cream],[.043,.069,blue],[.043,.064,cream],[.042,.058,trim],
    [.042,.057,0x731711],[.035,.058,0xac1c0d],[.022,.058,0x9b140a],[0,.0585,0x8d1608],
  ]
  // Shoulder, cobalt bands, shallow well and warm Chili oil highlights.
  const tint=new T.Color()
  for(let j=0;j<body.length;j++){
    const [r,y,c]=body[j]
    for(let i=0;i<n;i++){
      const a=2*PI*i/n
      const facing=Math.max(0,cos(a-.3))
      const glow=exp(-112*(sin(a)+.63)**2)+.53*exp(-152*(sin(a)-.88)**2)
      const k=(j<9?.47+.037*j:j>20&&j<=23?.55:.84)+.13*facing-.10*sin(a)
      const p=vertex(r*sin(a),y,r*cos(a),tint.set(c).multiplyScalar(k).addScalar(.15*glow))
      if(j){const q=i===n-1?p-n+1:p+1;quad(p-n,q-n,q,p)}
    }
  }
  function surface(a,y,c,offset=0){
    const j=body.findIndex((row,i)=>i>=9&&row[1]>=y)
    const [r0,y0]=body[j-1],[r1,y1]=body[j]
    const r=T.MathUtils.lerp(r0,r1,(y-y0)/(y1-y0))+.00035+offset
    return vertex(r*sin(a),y,r*cos(a),c)
  }
  function diamond(a,y,w,h,c){
    quad(surface(a-w,y,c),surface(a,y-h,c),surface(a+w,y,c),surface(a,y+h,c))
  }
  for(const face of [0,PI]){
    // Dark medallion and a single brush-painted 辣, visible on both sides.
    for(let j=0;j<8;j++)for(let i=0;i<12;i++){
      const dx=i/12-.5,dy=j/8-.5
      const x=face+.67*dx,y=.039+.030*dy
      quad(surface(x,y,red),surface(x+.67/12,y,red),surface(x+.67/12,y+.030/8,red),surface(x,y+.030/8,red))
    }
    for(const stroke of hot)for(let i=1;i<stroke.length;i++){
      const [x,y]=stroke[i-1],[X,Y]=stroke[i]
      const dx=X-x,dy=Y-y,len=Math.hypot(dx,dy),u=dx/len,v=dy/len
      const steps=Math.ceil(len*.57)
      let p,q
      for(let k=0;k<=steps;k++){
        const d=(len+.7)*k/steps-.35
        const mark=(sign)=>surface(face+.030*(x-8+d*u-sign*v*.53),.039-.00159*(y-8+d*v+sign*u*.53),0xfff2c6,.00043)
        const a=mark(1),b=mark(-1)
        if(k)quad(p,a,b,q)
        p=a;q=b
      }
    }
    for(let l=0;l<9;l++){
      const x=face+.49+l*(PI-.98)/8
      diamond(x,.038,.109,.0096,blue)
      diamond(x,.025,.045,.0027,blue)
      diamond(x,.051,.045,.0027,blue)
    }
  }
  // Chopped peppers, toasted seeds and small sauce beads.
  for(let i=0;i<130;i++){
    const a=i*2.39996,d=.038*Math.sqrt(i/130)
    const y=.0583+.004*(1-d/.045)+.0013*cos(i*3.36)
    crumb(out,i,cos(a)*d,y,sin(a)*d,.0041+.0013*sin(i*3.5))
  }
  return finish()
}
function crumb({vertex,quad},i,x,y,z,r){
  const {sin,cos,PI}=Math
  const seed=i%6===0
  const c=seed?0xffd079:[0xe85014,0xff561a,0x9e1b0e,0xbb2913,0x7b0f0b,0xe52b0c,0xc22a12][i%7]
  if(seed)r*=.62
  for(let layer=0;layer<3;layer++)for(let j=0;j<6;j++){
    const a=PI*j/3,angle=i*1.18
    const u=r*cos(a)*(layer===2?.50:1),v=r*sin(a)*(layer===2?.39:.75)
    const px=x+u*cos(angle)+v*sin(angle),pz=z+v*cos(angle)-u*sin(angle)
    const p=vertex(px,y+r*(layer*.53-.66)+.4*u,pz,c,.54+.31*layer+.14*cos(2*a))
    if(layer){const q=j===5?p-5:p+1;quad(p-6,q-6,q,p)}
    if(layer===2&&j===5){quad(p-5,p-4,p-3,p-2);quad(p-5,p-2,p-1,p)}
  }
}
// A shallow, stamped spoon with a concave well and a lacquered grip. Local
// origin is the centre of its bowl; the same profile is used while moving.
function teaspoon(){
  const {sin,cos,PI}=Math
  const {vertex,quad,finish}=batch(),n=24
  const rim=0xf1debb,silver=0xb1bab5,steel=0x536268
  const profile=[[0,-.0073,steel],[.56,-.0062,steel],[.83,-.0045,silver],[.99,-.0015,silver],
    [1,.0006,rim],[.95,.001,rim],[.89,-.0013,silver],[.73,-.0034,steel],[.46,-.0047,silver],[0,-.005,rim]]
  for(let j=0;j<profile.length;j++)for(let i=0;i<n;i++){
    const [r,h,c]=profile[j],a=2*PI*i/n
    const x=.0202*r*sin(a),z=.0152*r*cos(a)
    const p=vertex(x,h+.064*x,z,c,.79+.17*sin(a*2.7)+.14*cos(a))
    if(j){const q=i===n-1?p-n+1:p+1;quad(p-n,q-n,q,p)}
  }
  const wood=0x862816,gold=0xe6bd72
  const stem=[[.014,.0001,.0037,silver],[.025,.0047,.0032,silver],
    [.043,.0085,.0035,steel],[.044,.0088,.0046,gold],[.049,.0094,.0047,gold],
    [.050,.0095,.0051,wood],[.096,.0116,.0061,wood],[.097,.0116,.0061,gold],
    [.099,.0116,.0061,gold],[.100,.0116,.0061,wood],[.106,.0116,.006,wood],
    [.110,.0115,.005,wood],[.112,.0115,.0033,wood],[.113,.0115,0,gold]]
  for(let j=0;j<stem.length;j++)for(let i=0;i<12;i++){
    const [x,y,r,c]=stem[j],a=2*PI*i/12
    const p=vertex(x,y+sin(a)*r*.61,cos(a)*r,c,.78+.26*sin(a)+.12*cos(a))
    if(j){const q=i===11?p-11:p+1;quad(p-12,q-12,q,p)}
  }
  return finish()
}
export function createChili(){
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  return {pot:new T.Mesh(chiliJar(),mat),spoon:new T.Mesh(teaspoon(),mat)}
}

// One folded two-ply sheet. Short creases radiate from the pinched corner;
// the free edge flexes as the paper rises out of the dispenser and unfolds.
function paperShape(){
  const {sin,cos,PI}=Math
  const {vertex,quad,finish}=batch()
  const cols=32,rows=20,sheet=[]
  for(let layer=0;layer<2;layer++){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows
      const fold=13*u+2*v+sin(v*3.1+.6*u)
      const x=(u-.5)*(.141-.02*v)+layer*.004
      const y=(v-.5)*.116+.0042*sin(2.7*PI*u+.2*v)+.003*cos(fold+2*v)+layer*.006
      const z=.008*cos(fold)+.0035*sin(3*u+8*v)+.007*sin(PI*v)+.011*layer
      const crease=Math.abs(u-.69-.14*(v-.5))
      const shade=.17*Math.exp(-14*crease)+.14*Math.exp(-70*Math.abs(v-.52+.18*u))
      const relief=1+.16*sin(fold)+.062*cos(3*u+8*v)-.028*cos(45*u+6*v)-shade
      const gain=(layer?.90:.68)*relief
      const p=vertex(x,y,z,0xfff5e9,gain)
      sheet.push(u,v)
      if(i&&j)quad(p-cols-2,p-cols-1,p,p-1)
    }
  }
  return finish().setAttribute('uv',new T.Float32BufferAttribute(sheet,2))
}
function streamShape(tone){
  const {vertex,quad,finish}=batch()
  for(let j=0;j<=28;j++){
    for(const x of [-1,.15,.54,1]){
      const i=vertex(x,j/28,0,x===.54?0xffba59:tone,x===.54?.74:x===1?.54:1)
      if(j&&x!==-1)quad(i-5,i-4,i,i-1)
    }
  }
  return finish()
}
// Props share the same screen-space pass. A draw range limits the draw to
// one object, so there is no idle per-frame cost or scene traversal to free it.
function gestureGeometry(){
  const ranges=new Map(),xyz=[],rgb=[],part=[],uv=[],indices=[]
  function add(geo,tag){
    const first=xyz.length/3
    xyz.push(...geo.attributes.position.array);rgb.push(...geo.attributes.color.array)
    for(let i=0;i<geo.attributes.position.count;i++){
      part.push(tag)
      if(tag!==1)uv.push(-1,-1)
    }
    if(tag===1)uv.push(...geo.attributes.uv.array)
    for(const i of geo.index.array)indices.push(first+i)
    geo.dispose()
  }
  for(const [id,bottle] of Object.entries(bottles)){
    const start=indices.length
    add(bottleShape(bottle),0)
    add(streamShape(bottle.glass),2)
    ranges.set(id,[start,indices.length-start])
  }
  const spoonStart=indices.length
  add(teaspoon(),3)
  for(let i=0;i<31;i++){
    const d=.015*Math.sqrt(i/31),a=i*2.39996
    const flake=batch()
    crumb(flake,i,d*Math.sin(a),.0036-d*.16,.79*d*Math.cos(a),.0044+.0015*Math.cos(i*4.19))
    add(flake.finish(),4+i/31)
  }
  ranges.set('chili',[spoonStart,indices.length-spoonStart])
  const start=indices.length
  add(paperShape(),1)
  ranges.set('tissue',[start,indices.length-start])
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setAttribute('part',new T.Float32BufferAttribute(part,1))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  return {geo,ranges}
}
const vertexShader=`
attribute float part;
uniform float inView,turn,unfold,phase,lean;
uniform vec2 origin,scale,nozzle,dish,fall;
varying vec3 pigment;
varying vec2 paper;
void main(){
  if(inView<.5 || (part>1.5 && part<2.5 && fall.y<=fall.x)){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  vec3 p=position;
  pigment=color;
  paper=uv;
  if(part>2.5){
    // Roll the bowl, not just its handle. Individual flakes leave the spoon
    // in a short staggered cascade that vanishes on contact with the meal.
    bool flake=part>3.5;
    float delay=fract(part),start=.516+.120*delay;
    if(flake&&(phase<.137+delay*.040||phase>=start+.142)){
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    p.yz=mat2(cos(lean),sin(lean),-sin(lean),cos(lean))*p.yz;
    p.xy=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.xy;
    p.x*=unfold;
    vec2 pos=origin+p.xy*scale;
    if(flake){
      float k=clamp((phase-start)/.142,0.,1.);
      float drop=k*k;
      vec2 land=dish+vec2(.009*sin(delay*63.),.004*cos(delay*29.))*scale;
      pos=mix(pos,land,vec2(k,drop))+k*p.xy*scale*.75;
    }
    gl_Position=vec4(pos,-.909-p.z*.55,1.);
    return;
  }
  if(part>1.5){
    // The stream starts at the moving spout and lands on the food. The tail
    // runs down to the plate after the bottle has started to turn upright.
    float t=mix(fall.x,fall.y,p.y);
    vec2 flow=mix(nozzle,dish,vec2(t,t*t));
    float width=.0018*(1.-.35*t)*(.92+.16*cos(t*17.-phase*40.));
    width*=1.+.47*smoothstep(.91,.995,p.y)*(1.-smoothstep(.77,1.,fall.y));
    flow.x+=.0013*sin(t*9.-phase*18.)*t*(1.-t)*scale.x;
    flow.x+=p.x*width*scale.x;
    gl_Position=vec4(flow,-.905,1.);
    return;
  }
  if(part>.5){
    float f=clamp(.5+p.y*7.,0.,1.);
    p.y+=.006*sin(phase*21.+p.x*29.)*unfold*f;
    p.x*=.71+.29*unfold;
    p.y*=.42+.58*unfold;
  }
  mat2 spin=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
  gl_Position=vec4(origin+spin*p.xy*scale,-.91-p.z*.37,1.);
}`
const fragmentShader=`
varying vec3 pigment;
varying vec2 paper;
void main(){
  vec3 c=pigment;
  if(paper.x>=0.){
    // Two fine rows of embossing around the tissue. Fade to flat paper
    // when smaller than a pixel instead of shimmering during pickup.
    vec2 inset=min(paper,1.-paper);
    float rim=min(inset.x*1.2,inset.y);
    vec2 stitch=fract(paper*vec2(32.,26.))-.5;
    float dots=smoothstep(.055,.12,rim)*(1.-smoothstep(.12,.13,rim));
    float raised=(1.-smoothstep(.18,.32,length(stitch)))*dots;
    float crease=exp(-420.*abs(rim-.141));
    c*=1.-(.18*raised+.09*crease)*(1.-smoothstep(.004,.019,fwidth(paper.y)));
  }
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`

// Reuse the served can/jar or flask and its actual printed label. The overlay
// owns only a shader; the drink geometry & texture remain in the shop cache.
function createSip(root,geometry){
  const u={inView:{value:0},origin:{value:new T.Vector2()},scale:{value:new T.Vector2()},
    turn:{value:0},tilt:{value:0},height:{value:0},phase:{value:0},label:{value:null},printed:{value:0}}
  const m=new T.ShaderMaterial({uniforms:u,vertexColors:true,transparent:true,
    depthWrite:true,toneMapped:false,
    vertexShader:`
      uniform float inView,turn,tilt,height;
      uniform vec2 origin,scale;
      varying vec3 pigment;
      varying vec2 sheet;
      void main(){
        if(inView<.5){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec3 p=position;
        p.y-=.5*height;
        p.yz=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p.yz;
        p.xy=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.xy;
        gl_Position=vec4(origin+p.xy*scale,-.907-p.z*.57,1.);
        pigment=color;
        sheet=uv;
      }`,
    fragmentShader:`
      uniform sampler2D label;
      uniform float printed;
      varying vec3 pigment;
      varying vec2 sheet;
      void main(){
        vec3 c=pigment;
        if(printed>.5)c*=texture2D(label,sheet).rgb;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`})
  const mesh=new T.Mesh(geometry,m)
  mesh.name='餐桌 · 饮用'
  mesh.position.y=1;mesh.renderOrder=50;mesh.frustumCulled=false;mesh.visible=false
  root.add(mesh)
  return mesh
}

export function createTableGesture(root){
  const {clamp,lerp,smoothstep}=T.MathUtils
  const vec=()=>({value:new T.Vector2()})
  const u={inView:{value:0},phase:{value:0},turn:{value:0},unfold:{value:0},
    origin:vec(),scale:vec(),nozzle:vec(),dish:vec(),fall:vec(),lean:{value:0}}
  const {geo,ranges}=gestureGeometry()
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:u,vertexShader,fragmentShader,vertexColors:true,transparent:true,
    depthWrite:true,side:T.DoubleSide,toneMapped:false,forceSinglePass:true,
  }))
  mesh.name='餐桌 · 取用'
  mesh.position.y=1;mesh.renderOrder=50;mesh.frustumCulled=false;mesh.visible=false
  root.add(mesh)
  const seat=new T.Vector3(),item=new T.Vector3(),plate=new T.Vector3()
  const view=new T.Vector3(),from=new T.Vector3(),to=new T.Vector3()
  let kind=null,t=0,side=0,sip=null,drinking=false
  function cancel(){
    if(sip){sip.visible=false;sip.material.uniforms.inView.value=0}
    drinking=false
    kind=null;side=t=0
    mesh.visible=false
    u.inView.value=u.phase.value=0
    u.fall.value.set(0,0)
  }
  function play(id,source,drink,taken=0){
    if(kind||!source)return false
    if(ranges.has(id))geo.setDrawRange(...ranges.get(id))
    else{
      const object=drink?.children?.[0]
      if(!object||id!==object.userData?.drinkId||taken<0||taken>=3)return false
      const opened=taken===0?object.getObjectByName('drink-level:1'):object
      const geometry=opened?.geometry
      if(!geometry)return false
      sip??=createSip(root,geometry)
      sip.geometry=geometry
      const v=sip.material.uniforms
      v.label.value=object.material.map
      v.printed.value=object.material.map?1:0
      if(!geometry.boundingBox)geometry.computeBoundingBox()
      v.height.value=geometry.boundingBox.max.y
      sip.onBeforeRender=renderProp
      drinking=true
    }
    kind=id
    item.copy(source)
    return true
  }
  function update(dt,eye,target){
    if(!kind)return
    t+=Math.max(0,dt)/(drinking?1.92:kind==='chili'?2.04:kind==='tissue'?1.73:1.89)
    if(!eye||!target||t>=1)return cancel()
    seat.copy(eye);plate.copy(target)
    if(drinking){
      sip.visible=true
      sip.material.uniforms.phase.value=t
    }else{
      mesh.visible=true
      u.phase.value=t
    }
  }
  mesh.onBeforeRender=renderProp
  function renderProp(_renderer,_scene,camera){
    const draw=drinking?sip.material.uniforms:u
    draw.inView.value=0
    if(!camera.isPerspectiveCamera||!kind)return
    view.setFromMatrixPosition(camera.matrixWorld)
    if(view.y<=root.matrixWorld.elements[13]||view.distanceToSquared(to.copy(seat).applyMatrix4(root.matrixWorld))>.0004)return
    to.copy(plate).applyMatrix4(root.matrixWorld)
    if(view.distanceToSquared(to)>2.56)return
    draw.inView.value=1
    to.project(camera)
    from.copy(item).applyMatrix4(root.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
    const aspect=camera.aspect,base=clamp(camera.projectionMatrix.elements[5]/Math.max(.25,-from.z),.72,3)
    from.applyMatrix4(camera.projectionMatrix)
    const x=Math.abs(from.z)<1?clamp(from.x,-1.25,1.25):.96
    const y=Math.abs(from.z)<1?clamp(from.y,-1.22,1.22):-.73
    if(drinking){
      const up=smoothstep(t,0,.248)*(1-smoothstep(t,.80,1))
      const tip=smoothstep(t,.226,.453)*(1-smoothstep(t,.605,.82))
      const gulp=.028*Math.cos(45*t)*tip
      const h=draw.height.value
      const s=lerp(base,(.717+.17*tip)*Math.min(1,1.35*aspect)/h,up)
      draw.scale.value.set(s/aspect,s)
      const angle=.089*up+tip*2.065+gulp
      const tilt=lerp(.54,.22,up)+tip*.454+gulp
      draw.turn.value=angle
      draw.tilt.value=tilt
      // The mouth is just below the lower edge. Its rim stays there as the
      // body of the container rotates up, then retreats to the same place.
      const half=.5*h*s*Math.cos(tilt)
      const mouthX=.02+Math.sin(angle)*half/aspect
      const mouthY=-1.014-Math.cos(angle)*half+gulp
      draw.origin.value.set(lerp(lerp(x,.31,up),mouthX,tip),
        lerp(lerp(y+base*h*.424,-.146,up),mouthY,tip))
      return
    }
    if(kind==='tissue'){
      const lift=smoothstep(t,0,.20),wipe=smoothstep(t,.16,.41),drop=smoothstep(t,.78,1)
      const stroke=Math.sin((t-.35)*18.5)
      const s=lerp(base,5.93*Math.min(1,1.18*aspect),wipe)
      u.scale.value.set(s/aspect,s)
      u.unfold.value=smoothstep(t,.055,.27)*(1-drop*.72)
      u.turn.value=.16*lift-.25*stroke*wipe-.66*drop
      u.origin.value.set(lerp(x,.158*stroke+.29*drop,wipe),
        lerp(y+.27*lift,-.91+.057*Math.cos((t-.35)*37.)-.74*drop,wipe))
      return
    }
    const visible=Math.abs(to.z)<1
    const px=visible?clamp(to.x,-1.08,1.08):0,py=visible?clamp(to.y,-1.06,.28):-1.06
    if(kind==='chili'){
      // Dip and draw through the jar, lift a loaded spoon, turn it, shake the
      // flakes over the plate, and put the empty spoon back in its own jar.
      side||=item.x>2||seat.z>item.z?1:-1
      const dip=smoothstep(t,.028,.123)*(1-smoothstep(t,.142,.238))
      const rise=smoothstep(t,.132,.355)*(1-smoothstep(t,.741,.957))
      const travel=smoothstep(t,.195,.464)*(1-smoothstep(t,.715,.909))
      const roll=smoothstep(t,.46,.579)*(1-smoothstep(t,.639,.782))
      const slide=smoothstep(t,.046,.169)*(1-smoothstep(t,.834,.98))
      const shake=.039*Math.sin(t*66)*roll
      const s=lerp(base,5.69*Math.min(1,1.47*aspect),rise)
      u.scale.value.set(s/aspect,s)
      u.turn.value=lerp(1.04,.173,slide)-.207*dip+.436*roll+shake
      u.lean.value=lerp(.376,.605,slide)+roll*1.677+shake
      u.unfold.value=side
      u.origin.value.set(lerp(x-.012*side*dip*base/aspect,px+side*.026,travel),
        lerp(y-.017*base*dip+rise*.29,py+.277+.046*roll+.11*shake,travel))
      u.dish.value.set(px,py)
      return
    }
    side||=px>x? -1:1
    const lift=smoothstep(t,0,.28)*(1-smoothstep(t,.71,1))
    const tilt=smoothstep(t,.208,.437)*(1-smoothstep(t,.657,.852))
    const angle=side*tilt*(2.17+.058*Math.sin(t*37))
    const s=lerp(base,3.82*Math.min(1,aspect*1.22),lift)
    const half=bottles[kind].h*.5
    const offX=-Math.sin(angle)*half*s/aspect,offY=Math.cos(angle)*half*s
    const height=Math.min(.31,s*.083)
    const aimX=px+(side*.031+Math.sin(t*24)*.02)*s*.4/aspect
    const aimY=py+height+.012*Math.sin(t*21)
    const middle=lerp(x,px,lift)+side*.18*lift
    const rise=lerp(y,Math.min(py+height+.34,.46),lift)
    u.origin.value.set(lerp(middle,aimX-offX,tilt),lerp(rise,aimY-offY,tilt))
    u.scale.value.set(s/aspect,s)
    u.turn.value=angle
    u.nozzle.value.set(u.origin.value.x+offX,u.origin.value.y+offY)
    u.dish.value.set(px+.026*Math.sin(t*21),py)
    u.fall.value.set(clamp((t-.62)/.088,0,1),clamp((t-.412)/.088,0,1))
  }
  return {update,play,cancel,get busy(){return !!kind},get kind(){return kind}}
}
