import * as T from 'three'
import {createTableGesture} from './action-props.js'

// A single in-shop mesh. Only the viewmodel's own shader works in eye space;
// the rest of the street still uses its normal lighting, picking and depth.
const MAIN={pepper:3,noodles:4,yuxiang:5,pork:6,nongjia:10,mapo:11,huangmen:12,mala:13}
const RICE=7, NOODLES=8, GARNISH=9
function model(){
  const position=[],colors=[],parts=[],indices=[]
  const vertex=(x,y,z,tone,part,gloss)=>{
    position.push(x*.001,y*.001,z*.001)
    colors.push(tone.r,tone.g,tone.b)
    parts.push(part,gloss)
  }
  // Tapered chopsticks and long ingredients, in millimetres.
  function sweep(color,points,part=0,gloss=.14,n=12,steps=3){
    const tone=new T.Color(color),base=position.length/3
    const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)))
    const count=(points.length-1)*steps
    const axis=new T.Vector3(),across=new T.Vector3()
    for(let i=0;i<=count;i++){
      const at=curve.getPoint(i/count),t=curve.getTangent(i/count)
      if(!i)axis.set(0,0,1).cross(t).normalize()
      across.crossVectors(t,axis).normalize()
      axis.crossVectors(across,t)
      const j=Math.min(points.length-2,Math.floor(i/steps)),q=i/steps-j
      const [,,,a,b=a]=points[j],[,,,c,d=c]=points[j+1]
      for(let k=0;k<n;k++){
        const theta=k*2*Math.PI/n, u=Math.cos(theta)*(a+(c-a)*q), v=Math.sin(theta)*(b+(d-b)*q)
        vertex(at.x+axis.x*u+across.x*v,at.y+axis.y*u+across.y*v,at.z+axis.z*u+across.z*v,tone,part,gloss)
        if(i){
          const prev=base+(i-1)*n, p=prev+k,r=prev+(k+1)%n
          indices.push(p,r,p+n,p+n,r,r+n)
        }
      }
    }
    const end=base+count*n
    for(let i=1;i<n-1;i++)indices.push(base,base+i+1,base+i,end,end+i,end+i+1)
  }
  const ball=new T.SphereGeometry(1,10,7),pos=ball.getAttribute('position')
  function oval(color,part,x,y,z,rx,ry,rz,angle=0,gloss=.35){
    const tone=new T.Color(color),base=position.length/3,c=Math.cos(angle),s=Math.sin(angle)
    for(let i=0;i<pos.count;i++){
      const a=pos.getX(i)*rx,b=pos.getY(i)*ry
      vertex(x+a*c-b*s,y+a*s+b*c,z+pos.getZ(i)*rz,tone,part,gloss)
    }
    for(const index of ball.index.array)indices.push(base+index)
  }
  // Tapered bamboo, stained middle, oxblood lacquer and brass rings.
  for(const s of [1,-1]){
    const tag=s===1?1:2
    const stick=(start,end,r,R,material,gloss=.3)=>{
      const section=(x,radius)=>[x,s*(4.25+x*.049)+x*.041,x*.49,radius]
      sweep(material,[section(start,r),section(end,R)],tag,gloss,12,1)
    }
    stick(0,1,1.12,1.65,0xf0c280)
    stick(1,68,1.65,2.52,0xd49959)
    stick(68,184,2.52,3.72,0x733321,.5)
    stick(184,214,3.72,3.81,0x4d1c19,.65)
    stick(214,215,3.81,3.3,0xc48044,.65)
    for(const x of [69,179,184,207])stick(x,x+1.65,x<100?2.65:3.9,x<100?2.69:3.92,0xf4bf68,.75)
    stick(188,204,3.84,3.89,0x9c291c,.66)
  }

  // A mouthful is not a re-coloured cube: each topping has its own silhouette
  // and a rice or noodle base. Its local origin is exactly between the tips.
  const strip=(c,p,coords)=>sweep(c,coords,p,.57,8,3)
  const pepper=MAIN.pepper,eggplant=MAIN.noodles,shreds=MAIN.yuxiang,pork=MAIN.pork
  strip(0xbb5426,pepper,[[-15,-7,-1,2],[-7,-3,0,5,3],[2,-2,1,5,3],[11,-7,1,3,2],[12,-10,1,1]])
  strip(0x619d22,pepper,[[-13,-1,5,1],[-8,5,6,4,2],[0,4,7,4.2,3],[8,6,5,3.5,2],[12,4,4,.5]])
  strip(0xa8c541,pepper,[[-10,4,7,.25],[-7,7,7,.9],[1,6,9,.4]])
  strip(0x51273d,eggplant,[[-11,-4,3,5],[-8,-3,3,7],[-2,-1,3,8],[7,2,3,8],[10,3,2,5]])
  strip(0xcc782c,eggplant,[[-11,-1,7,2,1],[-5,1,6,5,3],[6,5,6,5,2],[9,7,4,2,3]])
  for(let j=0;j<7;j++)oval(j%2?0xbc541c:0x883625,eggplant,Math.sin(1.57*j)*6,j*1.5-7,8,2.9,2.1,2,j,.55)
  strip(0xc85621,shreds,[[-12,-5,1,1],[-7,1,3,2.8],[0,5,4,2.6],[8,3,1,2.4],[12,-1,3,1]])
  strip(0xad401e,shreds,[[-13,-2,3,1],[-6,1,5,2],[1,-4,6,2.4],[8,-3,3,2],[14,-7,3,1.1]])
  strip(0x382425,shreds,[[-11,-6,2,1.3],[-4,-3,6,3],[3,2,6,3.6],[10,2,3,1.6]])
  strip(0xd17439,shreds,[[-12,0,2,1.2],[-9,4,5,2.1],[-1,3,7,2.4],[5,0,8,2],[10,-6,5,1.6],[10,-12,5,1]])
  strip(0x649b2d,shreds,[[-8,-3,6,.7],[-4,1,8,1.35],[4,3,7,1.42],[10,2,5,.9]])
  strip(0xcb6232,shreds,[[-9,-12,3,1.1],[-8,-4,7,2.3],[-3,-2,8,1.93],[6,-4,6,1.85],[10,-9,7,1.1]])
  strip(0xf77f25,shreds,[[-9,1,4,.64],[-7,5,6,1.17],[1,7,8,1.16],[8,5,4,.8]])
  strip(0x8e3519,pork,[[-13,-5,4,2,2],[-11,-2,4,6,4],[-2,-1,4,7,4.5],[9,-3,4,5.6,4],[12,-6,3,2,3]])
  strip(0xd6783f,pork,[[-12,-3,7,1],[-6,-1,7,1.6],[1,-2,7.5,1],[9,-4,7,1.9],[12,-6,5,1]])
  strip(0xda8a4a,pork,[[-11,1,4,2],[-8,4,5,3.6],[-2,6,5,2.8],[8,4,5,3],[13,0,4,1.6]])
  strip(0x8a3013,pork,[[-12,3,6,.88],[-8,7,6,1.6],[0,8,6,2],[9,6,6,1.7],[13,1,5,.7]])
  // Golden wok-fried egg with browned folds, pork and two kinds of chilies.
  const {nongjia,mapo,huangmen,mala}=MAIN
  strip(0x8f391e,nongjia,[[-13,-5,-1,1],[-8,-3,1,5,2],[-3,-3,1,5,2],[6,-5,0,4],[12,-7,0,1]])
  strip(0x569528,nongjia,[[-6,-8,3,.4],[-4,-1,3,2.8],[5,-3,3,3.4],[12,1,3,1.8]])
  strip(0xce7020,nongjia,[[-12,-4,4,2],[-7,2,4,4.4],[-3,4,4,3.8],[2,1,4,4],[8,2,3,3],[10,-1,2,1]])
  for(let i=0;i<8;i++){
    const a=i*1.37
    oval(i%3?0xffc336:0xffde83,nongjia,-10+i*2.65,1+2*Math.sin(a),5.8,3.8,2.2,1.9,a*.5,.47)
  }
  strip(0xd73612,nongjia,[[-4,-5,7,1],[-1,1,7,1.8],[7,2,6,.58]])
  // Use a bevelled profile for the soft block of tofu, a perforated one for lotus.
  function piece(part,color,shape,x,y,z,angle,d,b){
    const tone=new T.Color(color)
    const g=new T.ExtrudeGeometry(shape,{depth:d,bevelThickness:b,bevelSize:b,bevelSegments:2,curveSegments:5})
    g.rotateZ(angle).translate(x,y,z)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      indices.push(position.length/3)
      vertex(p.getX(i),p.getY(i),p.getZ(i),tone,part,.44)
    }
    g.dispose()
  }
  const tofu=new T.Shape()
  tofu.moveTo(-7,-5.8);tofu.lineTo(-6.9,5.2);tofu.lineTo(7,5.6);tofu.lineTo(7.4,-5.3)
  tofu.closePath()
  piece(mapo,0xffbd69,tofu,0,0,-6,.23,10.4,1.6)
  strip(0xc14813,mapo,[[-8,2,5,1],[-5,4,5,2.3],[2,5,5,2],[6,6,4,2.1],[9,3,3,.9]])
  for(let j=0;j<11;j++){
    const a=j*2.4
    oval(j%4?0x973421:0xee5b12,mapo,7*Math.sin(a),3+j*.15+3*Math.cos(a),5.7,1.2,j%3?1.6:.84,1.25,a,.7)
  }
  strip(0x589832,mapo,[[-3,3,7,1],[1,6,7,1.4],[3,8,7,1.2]])
  oval(0xde480d,mapo,-4,-2,6.1,1.3,.85,.6,1)
  // Braised chicken skin with a mushroom cap and a corner of potato.
  oval(0xe4a543,huangmen,6,-2,2,6,6,4,-.42,.53)
  strip(0x8f3b19,huangmen,[[-11,-3,2,2],[-8,-1,2,5.2],[-4,1,3,6],[5,1,3,4],[9,-2,2,2]])
  strip(0xda7620,huangmen,[[-11,-1,4,1],[-6,4,5,4],[-2,4,5,3],[2,2,6,4],[6,-1,5,1.8]])
  strip(0xf8b349,huangmen,[[-8,4,7,.3],[-6,5,8,1.25],[-2,5,7,1.1],[1,3,7,.3]])
  strip(0x75341a,huangmen,[[-2,-2,8,.8],[3,3,7,2.2],[8,4,6,4],[12,1,5,1]])
  strip(0xefd18b,huangmen,[[2,-1,7,.5],[6,3,8,1.1],[11,2,7,.6]])
  // Chili oil on a slice of lotus root, greens and a curved red pepper.
  const lotus=new T.Shape()
  lotus.absarc(0,0,9.3,0,Math.PI*2)
  for(let n=-1;n<7;n++){
    const a=n*Math.PI*2/7,hole=new T.Path(),r=n<0?0:5.6
    hole.absarc(r*Math.sin(a),r*Math.cos(a),n<0?1.32:1.65,0,Math.PI*2,true)
    lotus.holes.push(hole)
  }
  piece(mala,0xf19a3c,lotus,1,0,2,-.18,3,.33)
  strip(0x479437,mala,[[-14,-3,0,.45],[-10,-2,1,2.3],[-9,5,0,3.1],[-4,10,1,.5]])
  strip(0xb6270f,mala,[[-11,-6,5,1],[-6,-5,6,2.5],[3,-8,5,2.5],[8,-6,4,1.65],[11,-3,3,.25]])
  for(let i=0;i<13;i++){
    oval(i%3?0xffeabc:0xe6c38b,RICE,(i%5)*3.6-7,Math.floor(i/5)*2.8-9,2-i%3,3,1.7,1.7,i*1.6,.26)
  }
  for(let j=0;j<5;j++){
    const x=j*3.3-6,h=17+Math.cos(j*2.5)*9
    strip(j%2?0xf4ba65:0xd68b36,NOODLES,
      [[x+5,-2,0,1.4],[x,0,2,1.42],[x,-6,2,1.5],[x-2,-h*.67,0,1.36],
        [x-1,-h,-1,1.3],[x+2,-h-1,-2,1.1],[x+3,-h*.57,-1,1.1],[x+1,-2,-2,1]])
  }
  strip(0xe7a044,NOODLES,[[-4,-3,1,1.5],[-5,-10,2,1.4],[-2,-20,3,1.3],[-4,-27,1,1.3],[-3,-33,3,1.1],[0,-34,3,.65]])
  oval(0x76b13f,GARNISH,2,4,9,3.4,1.25,1.5,.57)
  oval(0xfad396,GARNISH,-4,3,9,1.4,.61,.55,-.45)
  oval(0xffefbb,GARNISH,-1,-1,9,1.15,.53,.55,.29)
  ball.dispose()
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('piece',new T.Float32BufferAttribute(parts,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

const vertexShader=`
attribute vec2 piece;
uniform vec2 tip;
uniform vec2 frameScale;
uniform float inView, turn, open, portion, topping, staple, sway, droop;
uniform vec3 tint;
varying vec3 albedo, facing;
varying float gloss;
void main(){
  float id=piece.x;
  bool food=id>2.5;
  if(inView<.5 || (food && (portion<.5 || (id!=topping && id!=staple && id!=9.)))){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  vec3 p=position;
  if(id==1. || id==2.) p.y+=(1.-p.x/.122)*open*(id==1.? .007:-.005);
  if(id==8.){
    p.y+=max(0.,-p.y-.006)*.85*(1.-droop);
    p.x+=(sway*.17-sin(turn))*max(0.,-p.y-.006);
  }
  mat2 rot=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
  vec2 screen=tip+rot*p.xy*frameScale/(1.-p.z*1.12);
  // Keep the utensils in a near slice of the view volume.
  // Never clear shared depth, toggle the host's camera layers, or re-render.
  gl_Position=vec4(screen,-.91-p.z*.23,1.);
  albedo=id==topping? mix(color,tint,.09):color;
  facing=vec3(rot*normal.xy,normal.z);
  gloss=piece.y;
}`
const fragmentShader=`
varying vec3 albedo, facing;
varying float gloss;
void main(){
  vec3 n=normalize(facing);
  vec3 light=normalize(vec3(-.54,.8,.53));
  float l=dot(light,n);
  float edge=smoothstep(.06,.36,n.z);
  vec3 color=albedo*(vec3(.55,.41,.42)+smoothstep(-.14,.15,l)*vec3(.36,.41,.4)
    +smoothstep(.53,.93,l)*vec3(.18,.25,.2))*(.58+.42*edge);
  float spec=pow(max(dot(n,normalize(light+vec3(0.,0.,1.))),0.),32.);
  color+=vec3(1.,.8,.48)*spec*gloss;
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
}`

export function createChopstickHand(root){
  const {smoothstep,clamp}=T.MathUtils
  const uniforms={
    inView:{value:0},tip:{value:new T.Vector2()},frameScale:{value:new T.Vector2()},
    turn:{value:0},open:{value:0},portion:{value:0},sway:{value:0},droop:{value:0},
    topping:{value:3},staple:{value:RICE},tint:{value:new T.Color(0x9a4b27)},
  }
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,vertexColors:true,
    transparent:true,depthWrite:true,toneMapped:false})
  const mesh=new T.Mesh(model(),material)
  mesh.name='筷子 · 夹菜'
  mesh.position.y=1
  mesh.visible=false
  mesh.frustumCulled=false
  mesh.renderOrder=50
  root.add(mesh)

  const gesture=createTableGesture(root)
  const plate=new T.Vector3(),seat=new T.Vector3(),view=new T.Vector3(),projected=new T.Vector3()
  let haveSeat=false,havePlate=false,elapsed=0,t=0,clock=0
  mesh.onBeforeRender=(_renderer,_scene,camera)=>{
    // The host renders both its mirror and the main film to offscreen targets.
    // Match the seated eye in world space so only the diner's own pass sees it.
    uniforms.inView.value=0
    if(!camera.isPerspectiveCamera)return
    view.setFromMatrixPosition(camera.matrixWorld)
    if(haveSeat&&view.distanceToSquared(projected.copy(seat).applyMatrix4(root.matrixWorld))>.0004)return
    if(view.y<=root.matrixWorld.elements[13])return
    if(havePlate){
      projected.copy(plate).applyMatrix4(root.matrixWorld)
      if(view.distanceToSquared(projected)>2.56)return
      projected.project(camera)
    }
    uniforms.inView.value=1
    const aspect=camera.aspect
    const reach=smoothstep(t,0,.24)*(1-smoothstep(t,.33,.53))
    const lift=smoothstep(t,.33,.53)*(1-smoothstep(t,.58,.77))
    const mouth=smoothstep(t,.58,.77)*(1-smoothstep(t,.79,1))
    const raise=Math.max(smoothstep(elapsed,0,.22),smoothstep(t,0,.2))
    const rest=1-reach-lift-mouth
    const aimed=havePlate&&Math.abs(projected.z)<1
    const px=aimed?clamp(projected.x,-.67,.72):0
    const py=aimed?clamp(projected.y,-.82,.52):-.4
    // Raise the bite relative to the bowl even when the diner has centred
    // the crosshair on the food instead of looking up at the tablet.
    const liftY=clamp(py+.32,-.085,.27)
    const bob=Math.sin(clock*2.7)
    const x=clamp((aspect-.74)*.18,.16,.31)+.008*Math.cos(clock*1.6)
    const scale=6.19*Math.min(1.05,.785*aspect)*(1-.19*reach+.17*lift+.35*mouth)
    uniforms.tip.value.set(rest*x+reach*px+lift*.04+(1-raise)*.22,
      rest*(-.49+.068*smoothstep(aspect,.65,1.38)+bob*.009)+reach*py+lift*liftY-mouth*1.16-(1-raise)*.71)
    uniforms.frameScale.value.set(scale/aspect,scale)
    uniforms.turn.value=-.32+.11*reach-.03*lift+.53*mouth-.29*(1-raise)+.016*bob*rest
  }
  return {
    get busy(){return gesture.busy},
    get kind(){return gesture.kind},
    play:gesture.play, cancel:gesture.cancel,
    update({held,bite,foodColor,dt,time,target,dish,noodles,eye}){
      gesture.update(dt,eye,target)
      mesh.visible=!!held&&!gesture.busy
      if(!mesh.visible){
        elapsed=uniforms.inView.value=uniforms.portion.value=0
        return
      }
      elapsed+=dt
      clock=time
      t=bite??0
      havePlate=!!target
      haveSeat=!!eye
      if(havePlate)plate.copy(target)
      if(haveSeat)seat.copy(eye)
      uniforms.open.value=(.71+.54*smoothstep(t,0,.22))*(1-smoothstep(t,.225,.30))+.71*smoothstep(t,.77,.94)
      uniforms.portion.value=t>=.30&&t<.765?1:0
      uniforms.sway.value=Math.sin(t*15+1.7)
      uniforms.droop.value=smoothstep(t,.33,.5)
      uniforms.topping.value=MAIN[dish]??MAIN.pepper
      uniforms.staple.value=noodles?NOODLES:RICE
      uniforms.tint.value.set(foodColor??0xb95929)
    }
  }
}

// One pair per setting and a celadon bridge, shared across the seven seats.
// Both are centred on the old pickup and rest so the hit area never moves.
export function createPlaceSetting(){
  const material=new T.MeshBasicMaterial({vertexColors:true})
  function turned(profiles,bridge){
    const xyz=[],rgb=[],idx=[],tone=new T.Color(),n=bridge?18:12
    for(const offset of bridge?[0]:[-.008,.008]){
      for(let j=0;j<profiles.length;j++){
        const [along,r,c]=profiles[j],base=xyz.length/3
        tone.set(c)
        for(let i=0;i<n;i++){
          const a=i*2*Math.PI/n,h=Math.cos(a),f=Math.sin(a)
          if(bridge){
            const rise=.0052*(Math.abs(along)/.026)**3
            xyz.push(along,Math.max(-.0129,rise+r*h*(h<0?1.82:1)),r*f*1.66)
          }else xyz.push(offset+r*f,r*h,along)
          const gain=.68+.37*h+.11*f+.37*Math.pow(Math.max(0,.85*h-.53*f),18)
          rgb.push(tone.r*gain,tone.g*gain,tone.b*gain)
          if(j){
            const p=base+i,q=base+(i+1)%n
            if(bridge)idx.push(p-n,q-n,p,p,q-n,q)
            else idx.push(p-n,p,q-n,p,q,q-n)
          }
        }
      }
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geometry.setIndex(idx)
    return new T.Mesh(geometry,material)
  }
  const tip=0xe2aa68,wood=0x813f25,red=0xa92f1c,gold=0xffc873,ink=0x522320
  const sticks=turned([
    [-.110,0,tip],[-.109,.0017,tip],[-.043,.0025,tip],[-.042,.00272,gold],
    [-.040,.0028,gold],[-.0398,.0028,wood],[.068,.0038,wood],[.0683,.0039,gold],
    [.0703,.0039,gold],[.0706,.0039,ink],[.074,.0039,ink],[.0743,.0039,gold],
    [.0763,.004,gold],[.0766,.004,red],[.101,.004,red],[.1013,.004,gold],
    [.103,.004,gold],[.1033,.004,ink],[.109,.004,ink],[.110,0,gold],
  ],false)
  const jade=0x9ed3bb,blue=0x225e62,glaze=0xf8eac8
  const rim=[[-.026,0,blue],[-.025,.004,jade],[-.023,.007,blue],
    [-.021,.0085,blue],[-.0208,.0085,glaze],[-.019,.0084,glaze],
    [-.0187,.0084,blue],[-.0172,.0084,blue],[-.017,.0084,jade],[-.012,.007,jade]]
  const rest=turned([...rim,[0,.0064,jade],...rim.slice().reverse().map(([x,r,c])=>[-x,r,c])],true)
  rest.name='陶筷架'
  sticks.name='漆筷'
  return {sticks,rest}
}
