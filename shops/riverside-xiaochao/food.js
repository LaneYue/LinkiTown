import * as T from 'three'

// Recipe dimensions are millimetres. Bake the opaque pieces into one indexed
// mesh per mouthful: rotating a bowl or taking a bite allocates no geometry.
const {PI,sin,cos,sqrt,abs,max,min,pow}=Math
const TAU=PI*2
const seeds={pepper:2039,yuxiang:3109,noodles:4943,pork:7027,nongjia:8017,mapo:8873,huangmen:9967,mala:11003}
const sat=x=>min(1,max(0,x))
const round=(x,e)=>Math.sign(x)*pow(abs(x),e)
function random(seed){
  let s=seed>>>0
  return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)
}

// A brushed, warm key and a narrower reflection from the kitchen pass.
// Only the highlights move with the eye. The indirect light is independent
// of the number / intensity of lights a particular host street happens to use.
function glaze(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      attribute vec4 enamel;
      varying vec4 pigment;
      varying vec3 facing,eye,localNormal,point;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        pigment=enamel;
        point=position*1000.;
        localNormal=normal;
        facing=normalMatrix*normal;
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec4 pigment;
      varying vec3 facing,eye,localNormal,point;
      void main(){
        float side=gl_FrontFacing?1.:-1.;
        vec3 n=normalize(localNormal)*side;
        vec3 normalView=normalize(facing)*side;
        float wet=smoothstep(.26,.60,pigment.a);
        vec3 ripples=sin(point.yzx*1.83+sin(point.zxy*.94)*2.6)
          +.56*cos(point.zxy*.65+2.7*sin(point.yzx*1.1));
        normalView=normalize(normalView+wet*.061*ripples);
        float key=max(dot(n,vec3(-.49,.82,.28)),0.);
        float rim=max(dot(n,vec3(.55,.46,-.69)),0.);
        vec3 color=pow(pigment.rgb,vec3(2.2))*(.335+.70*key+.21*rim)*(1.+wet*.048*ripples.x);
        // Rice kernels continue into the creases beneath the modelled
        // grains. Project the small indentations down the sloped sides too.
        if(pigment.a<.001){
          vec3 axis=abs(n);
          vec2 uv=axis.y>max(axis.x,axis.z)?point.xz:
            (axis.z>axis.x?point.xy:point.zy);
          uv+=vec2(.34*uv.y,.43*sin(uv.x*.55)+.61*sin(uv.y*.57));
          vec2 q=uv/vec2(6.8,3.8);
          q.x+=sin(floor(q.y)*3.8)*2.+.18*sin(q.y*3.8);
          vec2 cell=fract(q)-.5;
          float seed=sin(dot(floor(q),vec2(42.7,35.9)));
          cell.y+=cell.x*.47*seed;
          float core=1.-smoothstep(.1,.62,length(cell));
          color=mix(vec3(.49,.318,.155),vec3(1.,.958,.83),.35+.65*core);
          color*=.82+.16*key+.05*seed;
        }
        vec3 reflection=reflect(-normalize(eye),normalView);
        vec2 uv=reflection.xy-vec2(-.38,.64);
        float window=exp(-44.*uv.x*uv.x-184.*uv.y*uv.y);
        float light=pow(max(0.,dot(reflection,normalize(vec3(.54,.72,.35)))),96.);
        float glint=pow(max(0.,dot(normalView,normalize(vec3(-.18,.48,.84)))),12.);
        color+=pigment.a*(1.12*window+.68*light+.062*glint)*vec3(1.,.89,.68);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  })
}

function batch(){
  const xyz=[],rgba=[],indices=[]
  // A surface sampled lengthwise and around its cross section. Shared vertices
  // give the reflected ribbons smooth curves, even at a relatively low budget.
  function surface(rows,sides,point,closed=true){
    const start=xyz.length/3,n=closed?sides:sides+1
    for(let i=0;i<=rows;i++)for(let j=0;j<n;j++){
      const [x,y,z,color,oil=.1,value=1]=point(i/rows,j*TAU/sides,i,j)
      xyz.push(x,y,z)
      rgba.push(min(255,(color>>16)*value),min(255,((color>>8)&255)*value),min(255,(color&255)*value),255*oil)
      if(i<rows&&j<sides){
        const a=start+i*n+j,b=start+i*n+(j+1)%n
        indices.push(a,a+n,b+n,a,b+n,b)
      }
    }
  }
  // One lenticular grain or minced morsel. A shared top and bottom pole avoid duplicate
  // triangles on the thousands of small, nearly elliptical solids.
  function grain(x,y,z,yaw,w,h,d,tilt,color,gloss=30){
    const n=xyz.length/3,c=cos(yaw),s=sin(yaw)
    xyz.push(x,y-h,z,x,y+h,z)
    for(let i=0;i<6;i++){
      const a=TAU*i/6,u=w*cos(a),v=d*sin(a)
      xyz.push(x+c*u-s*v,y+tilt*u,z+s*u+c*v)
      const j=n+2+i,k=n+2+(i+1)%6
      indices.push(n,j,k,n+1,k,j)
    }
    for(let i=0;i<8;i++)rgba.push(color>>16,(color>>8)&255,color&255,gloss)
  }
  function finish(parent,material,name){
    const g=new T.BufferGeometry()
    for(let j=0;j<xyz.length;j++)xyz[j]*=.001
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('enamel',new T.Uint8BufferAttribute(rgba,4,true))
    g.setIndex(indices)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const m=new T.Mesh(g,material)
    m.name=name
    parent.add(m)
  }
  return {xyz,rgba,indices,surface,grain,finish}
}

// Local contact darkening: a grain at the edge of the gravy is darker than
// one on top. Uses a temporary height field, not a shadow map or extra pass.
function contact(parts){
  const height=new Float32Array(128*128)
  const cell=(x,z)=>64+Math.round(x/3)+(64+Math.round(z/3))*128
  for(const {xyz} of parts)for(let i=0;i<xyz.length;i+=3){
    const k=cell(xyz[i],xyz[i+2])
    height[k]=max(height[k],xyz[i+1])
  }
  const offsets=[-1,1,-128,128,-258,258,254,-254]
  for(const {xyz,rgba} of parts)for(let i=0,j=0;i<xyz.length;i+=3,j+=4){
    const k=cell(xyz[i],xyz[i+2])
    let shade=0
    for(const d of offsets)shade+=sat((height[k+d]-xyz[i+1]-.4)/9)
    const value=1-shade*(xyz[i+1]<72?.033:.055)
    for(let c=0;c<3;c++)rgba[j+c]*=value
    rgba[j+3]*=value*value
  }
}

function oval(p,x,y,z,w,h,d,yaw,color,oil=.15,sides=6,rows=4,tilt=0){
  const c=cos(yaw),s=sin(yaw)
  p.surface(rows,sides,(t,a)=>{
    const b=(t-.5)*PI,u=w*cos(a)*cos(b),v=d*sin(a)*cos(b)
    return [x+c*u-s*v,y+h*sin(b)+tilt*u,z+s*u+c*v,color,oil]
  })
}

// Swept, optionally tilted strand. Width and thickness are radii. Keep the
// ends blunt for hand-cut pork, tapered for greens, and tucked in for noodles.
function strand(p,steps,sides,curve,pattern){
  let dx,dz,point
  p.surface(steps,sides,(t,a,i,j)=>{
    if(!j){
      point=curve(t)
      const l=curve(max(0,t-.01)),r=curve(min(1,t+.01))
      const len=Math.hypot(r[0]-l[0],r[2]-l[2])||1
      dx=(r[0]-l[0])/len;dz=(r[2]-l[2])/len
    }
    const [x,y,z,w,h,roll=0]=point
    const lateral=w*cos(a),rise=h*sin(a)
    const v=lateral*cos(roll)-rise*sin(roll)
    return [x-dz*v,y+lateral*sin(roll)+rise*cos(roll),z+dx*v,...pattern(t,a,i,j)]
  })
}

function china(parent,material,rice){
  const p=batch(),indigo=rice?0x234761:0x263f5c,vermilion=0xb6452b
  const profile=[
    [0,6],[55,6],[56,1],[59,0],[64,0],[66,2],[66,9],[80,12],
    [98,18],[116,28],[132,42],[144,58],[150,69],[151,73],[150,76],
    [148,77],[146,76],[144,72],[138,61],[128,47],[114,35],[97,26],
    [78,20],[50,16],[0,16]
  ]
  p.surface(profile.length-1,80,(_,a,i)=>{
    const [r,y]=profile[i]
    const col=rice?0xfff9e9:0xfffaee
    const shade=i<7?.65:i<12?.96:i>18?.89:1
    return [r*cos(a),y,r*sin(a),col,.22,shade]
  })
  function hairline(r,y,w,color){
    p.surface(6,80,(t,a)=>{
      const radius=r+w*cos(t*TAU)
      return [radius*cos(a),y+w*sin(t*TAU),radius*sin(a),color,.25]
    })
  }
  hairline(149.6,76,1.18,indigo)
  hairline(145.3,74.7,.65,vermilion)
  hairline(138.4,61.9,.6,indigo)
  hairline(144.4,58.4,1.5,indigo)
  hairline(131.9,41.8,.75,vermilion)
  hairline(65,3,1.2,indigo)
  // Cobalt rice-ear brushwork on the slip, inside and outside the rim.
  for(let i=0;i<40;i++){
    const a=i*TAU/40
    for(const side of [-1,1]){
      const b=a+.036*side
      p.surface(4,1,(t,_,row,j)=>{
        const y=63+t*8.7,r=138.5+t*4.75
        const turn=b+side*t*.032+(j-.5)*.044*sin(PI*t)
        return [r*cos(turn),y,r*sin(turn),i%5?indigo:vermilion,.12]
      },false)
    }
    p.surface(6,1,(t,_,row,j)=>{
      const a0=a+t*TAU/40
      const y=49+3.9*cos(t*TAU)+(j-.5)*2.6
      const r=132.6+(y-42)*.75
      return [r*cos(a0),y,r*sin(a0),indigo,.1]
    },false)
  }
  p.finish(parent,material,'ceramic')
}

// Four loosely interlocking portions. The edge of the mound slopes into the
// bowl. Most of the sauce sits toward the rear so the starch stays visible.
const bed=(x,z)=>88-.00124*(x*x+z*z)+1.9*sin(.078*x+.054*z)+1.45*cos(.12*z-.032*x)
const relish=(x,z)=>sat(1-(x*x+(z+8)**2*1.18)/12500)
const top=(x,z)=>bed(x,z)+1+11*relish(x,z)
const sections=[0,-PI/2,PI/2,PI]
// Match the inside of the flared bowl, including its nearly flat well.
function floor(x,z){
  const r=Math.hypot(x,z)
  return 16.5+.14*max(0,r-50)+.18*max(0,r-78)+.21*max(0,r-97)
    +.33*max(0,r-114)+.54*max(0,r-128)+.45*max(0,r-138)
}

// When a diner removes the front mouthful, reveal loose strands draped over
// the two sloping shoulders, never a hollow pie slice or a floating topping.
function shoulder(p,part,rice,side,plate){
  const r=random(part*173+side*1324)
  function slope(u,t){
    const a=sections[part]+side*.79+.065*sin(5*u*9/11)
    const reach=134*u
    const fold=32+13*sin(10*u+side)+6*sin(21*u+part)
    const width=(fold*sin(t*PI*.52)-1)*min(1,6*(1-u))
    const x=sin(a)*reach+side*cos(a)*width,z=cos(a)*reach-side*sin(a)*width
    const low=floor(x,z)+1
    return [x,low+(bed(x,z)-1-low)*(1-t**1.37)+2*sin(u*17+t*31)*sin(PI*t),z]
  }
  p.surface(24,9,(u,_,i,j)=>[...slope(u,j/9),plate,rice?0:.14],false)
  if(rice){
    for(let i=0;i<180;i++){
      const [x,y,z]=slope(.06+.91*r(),r()*.95)
      p.grain(x,y+1,z,r()*TAU,4.5,2.6,2.4,r()-.5,r()<.85?0xfff6d7:0xf6b967)
    }
  }else{
    for(let i=0;i<10;i++){
      const phase=r()*TAU
      strand(p,13,5,t=>{
        const u=.07+.89*t+.026*sin(10*t+phase)
        const [x,y,z]=slope(u,sat(i*.082+.11*sin(7*t+phase)+.13*t))
        return [x,y+2.3-6*pow(2*t-1,6),z,3.3,2.8]
      },()=>[i%2?0xf4b34e:0xffcb67,.31])
    }
  }
}

function remaining(p,rice,plate,gravy){
  const r=random(3281)
  // A low, uneven last spoonful bridges the centre and the back of the bowl.
  function hill(x,z){
    const d=((x+7*cos(.079*z))/64)**2+((z+11+8*sin(.071*x))/54)**2
    return floor(x,z)+2+70*pow(sat(1-d),1.17)
  }
  p.surface(11,26,(t,a)=>{
    const x=74*t*sin(a),z=62*t*cos(a)-7
    return [x,hill(x,z),z,plate,rice?0:.14]
  })
  // A little of the dressing, crumbs and curls remain low in the bowl.
  p.surface(10,64,(t,a)=>{
    const d=t*(95+13*cos(4*a)+7*sin(11*a)+3.5*cos(19*a))
    const x=sin(a)*d,z=cos(a)*d
    return [x,floor(x,z)+2.66,z,t>.91?0xda7225:gravy,.67,.96+.09*sin(7*d+a)]
  })
  for(let i=0;i<53;i++){
    const a=r()*TAU,d=56+60*r(),x=sin(a)*d,z=cos(a)*d
    if(i%8===0)onion(p,x,floor(x,z)+3,z,r)
    else oval(p,x,floor(x,z)+2.6,z,1.5+4*r(),.86,1+r()*2.2,a,
      i%4?0xd96920:0xa02a0b,.63,5,3)
  }
  if(rice){
    for(let i=0;i<405;i++){
      const a=r()*TAU,d=i<191?49*sqrt(r()):29+76*r(),x=d*sin(a),z=d*cos(a)
      p.grain(x,hill(x,z)+1.55,z,r()*TAU,4.4,2.6,2.4,r()-.5,r()<(d>43?.42:.06)?0xf4b05c:0xfff3cd)
    }
  }else{
    for(let j=0;j<17;j++){
      const phase=TAU*r(),sweep=3.2+r()*2.5
      strand(p,26,5,t=>{
        const a=phase+t*sweep+.15*sin(t*14),d=24+j*4.3+15*cos(t*10+phase)+4*sin(t*21+phase)
        const x=d*sin(a),z=d*cos(a)
        return [x,hill(x,z)+2.65+1.6*cos(13*t+phase),z,3.4,2.95]
      },()=>[j%3?0xffc259:0xe58b2b,.28])
    }
  }
}

const gravyColors={pepper:0x934319,yuxiang:0x9f3315,pork:0x9f3315,
  mapo:0xc12507,huangmen:0xa4470a,mala:0x9e2307}
function mound(p,part,rice,id){
  const start=sections[part]
  const plate=rice?0xfff2d5:0xbc722c
  const gravy=gravyColors[id]??0x8a3918
  function fill(sauce){
    p.surface(11,18,(t,_,i,j)=>{
      const a=start+(j/18-.5)*1.58+.065*sin(5*t)
      const edge=sauce?104+6*sin(7*a)+4*cos(11*a):134
      const r=edge*min(1,t*11/9)
      const x=sin(a)*r,z=cos(a)*r*(sauce?.89:1)-(sauce?8:0)
      const thickness=sauce?2+10*relish(x,z)+1.6*sin(x*.3+z*.12):0
      const y=bed(x,z)+thickness-(i===10?5:i===11?(sauce?15:35):0)-(sauce?0:1.5)
      return [x,max(y,floor(x,z)+.8),z,sauce?gravy:plate,sauce?.55:rice?0:.04,.92+.08*cos(a*4-r*.4)]
    },false)
  }
  fill(false);fill(true)
  if(part===1||part===3)shoulder(p,part,rice,1,plate)
  if(part===2||part===3)shoulder(p,part,rice,-1,plate)
  if(part===3)remaining(p,rice,plate,gravy)
}

function starch(p,r,part,rice){
  const start=sections[part]
  if(rice){
    const count=part===0?770:575
    for(let i=0;i<count;i++){
      const a=start+(((i*.61803399+r()*.055)%1)-.5)*1.609,rad=sqrt(3900+13900*(i+r())/count)
      const x=sin(a)*rad,z=cos(a)*rad
      if(relish(x,z)>.39)continue
      const c=rad<98&&r()<.25?0xffbc69:r()<.65?0xfffcee:0xffefda
      p.grain(x,bed(x,z)+.7+3.3*r(),z,r()*TAU,3.75+r()*1.47,2.21+r()*.75,2.53,r()*.58-.29,c)
    }
  }else{
    // Long ribbons laid in nested waves, then smaller loose curls crossing
    // their edges. At both ends the strand slips beneath the surrounding bed.
    for(let i=0;i<19;i++){
      const phase=r()*TAU,rad=131-i*3.65
      const u=start+(r()-.5)*.17
      const shade=[0xf6c261,0xeda640,0xffd17b,0xe9a042][i%4]
      strand(p,17,6,t=>{
        const a=u+(t-.5)*1.76,dr=min(132,rad+8.5*sin(10*t+phase)+3.5*sin(16*t+phase))
        const x=sin(a)*dr,z=cos(a)*dr
        const y=bed(x,z)+3.5+2.3*cos(12*t+phase)-13*pow(2*t-1,8)
        return [x,y,z,3.28+.41*sin(21*t),2.94,.47*sin(9*t+phase)]
      },(t,a)=>[shade,.28,.93+.08*sin(a)])
    }
    if(part===0)for(let i=0;i<6;i++){
      const phase=r()*TAU
      strand(p,15,6,t=>{
        const a=(i-2.5)*.23+(t-.5)*.82
        const d=128+4.4*sin(6*t+phase)+1.8*sin(15*t+i)
        const x=sin(a)*d,z=cos(a)*d
        return [x,bed(x,z)+5.8+2.6*sin(8*t+phase)-9*pow(2*t-1,6),z,3.3,2.75]
      },()=>[i%3?0xf9bb52:0xffd07a,.27])
    }
    for(let i=0;i<(part===0?20:10);i++){
      const a=start+(r()-.5)*1.48,phase=r()*TAU,rad=84+r()*32
      const c=cos(a),s=sin(a)
      strand(p,16,6,t=>{
        const b=phase+t*5.2,v=15*sin(b)+3*sin(b*2.3),u=28*cos(b)+6*sin(b*1.42)
        const x=s*(rad+v)+c*u,z=c*(rad+v)-s*u
        return [x,bed(x,z)+7.6+2.1*sin(8*t+phase)-14*pow(2*t-1,6),z,3.13,2.84,.7*sin(b)]
      },()=>[i%2?0xffcf76:0xf8b452,.32])
    }
  }
}

// Stratified scatter avoids four separate piles or a bare centre.
function scatter(r,part,i,count,wide=94,deep=77){
  const a=sections[part]+((i*.61803399+r()*.22)%1-.5)*1.77
  const d=sqrt((i+r())/count)
  return [sin(a)*d*wide,cos(a)*d*deep-6,a]
}
function onion(p,x,y,z,r){
  const radius=2.4+2.25*r(),slope=r()*1.24-.62,height=2.1+r()*1.6
  const c=r()>.5?0x7cb62b:0x3f941b
  p.surface(4,8,(_,a,i)=>{
    const u=radius*cos(a),v=radius*sin(a)
    const scale=[1,1,.61,.61,1][i]
    return [x+u*scale,y+slope*u+(i===1||i===2?height:0),z+v*scale,
      i===1||i===2?0xc4eb5b:c,.23]
  })
}
function spice(p,x,y,z,r){
  oval(p,x,y,z,2.7,1.05,1.25,TAU*r(),r()>.25?0xffdf94:0xdca253,.18,5,3)
}
function ear(p,x,z,y,r){
  const yaw=r()*PI,c=cos(yaw),s=sin(yaw),phase=r()*TAU
  // Fluted fan with an inky interior and a lighter ruffled, translucent lip.
  p.surface(6,10,(t,_,i,j)=>{
    const a=(j/10-.5)*3.75,flute=sin(8*a+phase),radius=(2+t*11)*(1+.13*flute)
    const u=radius*sin(a),v=radius*cos(a)
    return [x+c*u-s*v,y+t*(5+3*flute)+5*t*t,z+s*u+c*v,i===6?0x653522:0x311712,.75,.9+.15*t]
  },false)
}

function yuxiang(p,r,part){
  const hues=[0xc64b20,0xc9582b,0xac3115,0xd76c39,0xe07844,0xce4a23,0xb73f23,0xdb602b,
    0xff8421,0xfe6c0b,0xff9a24,0x78a323,0x3c861b,0x7d991c,0xf3b354,0xc63b1b]
  for(let i=0;i<49;i++){
    const [x,z,a]=scatter(r,part,i,49,98,86)
    const yaw=PI*.07+(r()-.5)*2.74,dx=cos(yaw),dz=sin(yaw)
    const j=(i*7+part*3)%hues.length,meat=j<8||j===15
    const span=(meat?35:31)+r()*28,phase=r()*TAU
    const rise=1+r()*10,wide=meat?2.9+r()*1.55:1.6+r()*.91
    const color=hues[j]
    strand(p,9,7,t=>{
      const q=t-.5,w=6*sin(t*4.8+phase)+1.8*sin(t*11+phase)
      const xx=x+dx*q*span-dz*w,zz=z+dz*q*span+dx*w
      const y=top(xx,zz)+rise+2.3*cos(7*t+phase)+4*sin(PI*t)-8*pow(q*2,4)
      const profile=.78+.22*sin(t*PI)+.09*cos(13*t+phase)
      return [xx,y,zz,wide*profile,wide*.78*profile,.36*sin(t*8+phase)]
    },(t,b,index)=>[color,meat?.68:.48,(index===0||index===9?.75:1)*(.97+.052*sin(11*t+phase)+.042*sin(3*b))])
    if(i%5===1)ear(p,x,z,top(x,z)+4,r)
    if(i%3===2)spice(p,x,top(x,z)+rise+7,z,r)
    if(i%7===3)onion(p,x,top(x,z)+12,z,r)
  }
}

// A diagonal knife-cut through a blistered green chilli. The meat of the
// pepper stays quite thin; torn edges curl away from the pale inner rib.
function pepperSkin(p,r,x,z,angle,lift,num){
  const c=cos(angle),s=sin(angle),phase=r()*TAU,len=33+32*r(),w=8+5*r()
  const green=[0x5a8f16,0x579618,0x78a718,0x3e7a0b,0x50921b,0x38751b][num%6]
  const inner=num%7===0,tilt=r()*.85-.42,swirl=(r()-.5)*14
  function shape(t,u,below=false){
    const size=(.98+.081*sin(13*t+phase)-.32*t*t)*w
    const a=(t-.5)*len+u*size*(.71+sin(phase)*.24)+1.1*sin(u*6+t*11)
    const b=swirl*sin(PI*t)+u*size+3*sin(t*7+phase)
    const xx=x+c*a-s*b,zz=z+s*a+c*b
    const arch=(5.8*u*u+1.5*cos(5*u+2.4*t))*(inner?1:-1)
    const y=top(xx,zz)+lift+2.6*sin(13*t+phase)+1.65*sin(5*u+t*7+phase)
      +arch+u*(tilt*size+3*cos(t*6+phase))+4*sin(t*PI)-6*pow(2*t-1,6)
    return [xx,y-(below&&t>0&&t<1?3:0),zz]
  }
  p.surface(11,14,(t,a,i,j)=>{
    const underside=j>6,u=(underside?13-j:j)/3-1,edge=abs(u)>.99
    const col=i===0||i===11?0xabc42c:edge?0x78a129:
      inner!==underside?abs(u)<.12?0xd8d649:0x9cbe33:green
    return [...shape(t,u,underside),col,.79,.95+.097*cos(16*t+phase)+.088*sin(6*u+9*t)]
  })
  for(let k=0;k<(inner?4:3);k++){
    const [a,b,d]=shape(.17+r()*.68,(r()-.5)*.8)
    if(inner)p.grain(a,b+.35,d,angle+r(),2.26,.87,1.54,.16,0xffdc92,58)
    else oval(p,a,b-.25,d,1.45+3*r(),.86,1.1+1.1*r(),angle-.12+.37*r(),
      k%2?0x614416:0x393518,.37,6,3)
  }
}

// Thin pork belly, the outer fat rendered amber and the creases darkened by
// soy and the hot steel of the wok. Each folded cut has its own striation.
function searedPork(p,r,x,z,angle,lift,num){
  const c=cos(angle),s=sin(angle),phase=r()*TAU,len=33+22*r(),width=9+7*r()
  const meat=[0xa6431c,0xb95224,0x973413,0xb85520,0xa0431c][num%5]
  const skew=6*r()-3,tilt=.9*r()-.45
  p.surface(12,16,(t,a,i,j)=>{
    const bottom=j>7,u=(bottom?15-j:j)/3.5-1
    const thickness=.33+.72*pow(sin(PI*t),.39)
    const reach=width*thickness*(.95+.096*sin(t*19+phase+u)+.09*sin(8*t-phase))
    const a1=(t-.5)*len+skew*u+1.8*cos(6*u+3*t+phase)
    const b=u*reach+4.4*sin(5*t+phase)+1.4*sin(11*t+phase)
    const xx=x+c*a1-s*b,zz=z+s*a1+c*b
    const cut=i===0||i===12||abs(u)>.99
    const fat=(bottom?15-j:j)===1||((bottom?15-j:j)===2&&num%3===0)
    const lip=1.8*cos(6*u+t*7+phase)+u*(tilt*width+4.2*sin(7*t+phase))
    const y=top(xx,zz)+lift+4.5*sin(PI*t)+lip+2.4*sin(t*13+phase)
      +1.1*cos(t*22-phase+u*6)-6*pow(t*2-1,4)-(bottom&&!cut?4.7*thickness:0)
    const hue=cut?0x7e2c0c:fat?0xf3ae61:j===5&&i%6<3?0xd97a3e:meat
    return [xx,y,zz,hue,fat?.84:.64,.97+.115*cos(16*t+phase+u*2)+.08*sin(19*u+13*t)]
  })
}

function pepper(p,r,part){
  const start=p.xyz.length,count=18
  for(let i=0;i<count;i++){
    const [x,z,a]=scatter(r,part,i,count,95,83)
    const yaw=(r()-.5)*3+a,lift=4.7+11.7*r()
    if(i%2===0)pepperSkin(p,r,x,z,yaw,lift,part*9+i/2)
    else searedPork(p,r,x,z,yaw,lift,part*9+(i-1)/2)
  }
  const end=p.xyz.length
  for(let i=0;i<10;i++){
    const [x,z]=scatter(r,part,i,10,93,83)
    // Rest each clove, bean and cut ring right on the folded pieces.
    let y=top(x,z)+3
    for(let j=start;j<end;j+=3){
      const d=(x-p.xyz[j])**2+(z-p.xyz[j+2])**2
      if(d<110)y=max(y,p.xyz[j+1]-.11*d)
    }
    y+=.24+1.3*r()
    if(i===0||i===7)chile(p,r,x,y,z,false,1.34,.67)
    else if(i===2||i===8)chile(p,r,x,y,z,true,.79,.66)
    else if(i===4||i===9){
      const a=PI*r(),c=cos(a),s=sin(a)
      // A fragrant, thin clove, browned along one edge.
      strand(p,7,7,t=>{
        const u=18*(t-.5),v=3*sin(PI*t)
        return [x+c*u-s*v,y+1.26*sin(PI*t)-.21*u,z+s*u+c*v,
          1+5.7*pow(sin(PI*t),.47),1.7+.56*sin(PI*t),.28]
      },(t,b,j,k)=>[k===0?0xd97824:0xffde93,.59])
    }else{
      oval(p,x,y,z,4.42,2.34,2.83,r()*PI,0x35170e,.54,7,4)
      spice(p,x+4,y+.51,z+4,r)
    }
  }
}

function aubergine(p,r,part){
  for(let i=0;i<13;i++){
    const [x,z]=scatter(r,part,i,13,94,79)
    const yaw=r()*TAU,phase=r()*TAU,dx=cos(yaw),dz=sin(yaw)
    const w=9+7*r(),l=17+17*r(),h=6.5+5*r(),lift=1.5+4.6*r(),turn=r()*2.8-1.4
    const hue=[0xba5721,0xe98f30,0xcb681b,0xe38636][(i+part)%4]
    // Squashy cut flesh, rolled in a thin purple jacket. Each chunk has
    // continuous deformed faces and a different exposed section of peel.
    p.surface(10,14,(t,b,j,k)=>{
      const q=PI*(t-.5),rad=pow(cos(q),.46)
      const u=round(sin(q),.71)*l*.5
      const v=round(cos(b),.69)*w*rad*(1+.14*sin(q*3+phase))+.15*w*sin(q+phase)
      const dy=round(sin(b),.72)*h*rad*(1+.11*sin(3*b+phase)+.09*sin(q*4+phase))
      const xx=x+dx*u-dz*v,zz=z+dz*u+dx*v
      const skin=cos(b+turn)>.09&&j>0&&j<10
      const crust=j===1||j===9
      const color=skin?(k%5===0?0x5e2c50:0x421c37):crust?0x9f4319:hue
      return [xx,top(xx,zz)+lift+dy+3.5+.11*u,zz,color,skin?.86:.55,.94+.09*sin(q*4+phase+b)]
    })
    if(i%2===1)onion(p,x,top(x,z)+lift+h+3,z,r)
  }
  // Clusters of caramelised mince instead of unrelated single pellets.
  for(let i=0;i<31;i++){
    const [x,z]=scatter(r,part,i,31,103,92)
    const rise=4+11*r()
    for(let j=0;j<4;j++){
      const a=TAU*r(),d=j?6*r():0,xx=x+d*cos(a),zz=z+d*sin(a)
      const col=[0x803012,0xa9491e,0xd27c3e,0xa03413,0xc65e1e][(i+j+part)%5]
      oval(p,xx,top(x,z)+rise+r()*3,zz,3.85+r()*2.8,2.7+r()*1.5,2.6+r()*1.7,a,col,.48,5,3,.3*r())
    }
    if(i%6===0)spice(p,x,top(x,z)+rise+5,z,r)
    if(i%5===1)onion(p,x,top(x,z)+rise+6,z,r)
    if(i%7===0)oval(p,x,top(x,z)+rise+5,z,3.7,2.5,3.3,r()*TAU,0xdc2908,.5,6,3)
  }
}

function greens(p,x,z,yaw){
  const c=cos(yaw),s=sin(yaw)
  for(let i=-2;i<=2;i++){
    const leaf=t=>{
      const u=50*(t-.45),v=i*(3+7*t)+3*sin(7*t+i)
      const xx=x+c*u-s*v,zz=z+s*u+c*v
      return [xx,bed(xx,zz)+18+11*sin(PI*t)+3*sin(7*t+i)-abs(i)*2,
        zz,3+10*sin(PI*t)**.66,2.4,i*.16+.14*sin(t*6)]
    }
    strand(p,12,8,leaf,(t,a)=>[t<.22?0xb3ce49:t<.43?0x79a126:0x306d17,.43,1+.13*cos(a*3+t*16+i)])
    strand(p,8,5,t=>{
      const [xx,yy,zz]=leaf(t*.87)
      return [xx,yy+2.4,zz,2.4*(1-t)+.2,1.14]
    },t=>[t<.4?0xdae668:0x83a02c,.35])
  }
}
function egg(p,x,z){
  const y=bed(x,z)+19.5
  // A soy-marinated half with a recessed, still glossy centre.
  const rings=[
    [0,-18,0x7c3511],[.54,-16,0xa34a17],[.9,-8,0xb86120],[1,-2,0xba641e],
    [1,0,0xcf792f],[.93,1.3,0xf8c677],[.8,1.8,0xffedb3],[.58,2,0xffedc0],
    [.51,1.8,0xf1ac3b],[.47,2,0xff9713],[.39,2.9,0xff800a],[.2,3,0xf76806],[0,3,0xff750b]
  ]
  p.surface(rings.length-1,24,(_,a,i)=>{
    const [scale,up,color]=rings[i],u=scale*26*cos(a),v=scale*31*sin(a)
    return [x+u-v*.19,y+up+.12*u-.28*v,z+v+u*.2,color,i>=9?.75:.25]
  })
}
function pork(p,r,part){
  const [x,z,yaw,span,width,lift]=[
    [-23,49,-.23,145,23,4],[-15,10,-.16,169,25,8],
    [3,-30,-.06,162,24,10],[3,-67,.015,127,20,5]
  ][part]
  const dx=cos(yaw),dz=sin(yaw),phase=1.3+part*2.1
  const bands=[
    0x5f180a,0x87250a,0x8a2208,0x7c1d0a,0xd87528,0xffc870,0xf49746,0x8d250c,
    0xa9340d,0xba3913,0x94220b,0xdd7025,0xffc96a,0xf39732,0x931e06,0xa42605,
    0x8e2007,0x63190a
  ]
  // The whole top is a cut face. Its fat, lean and rind seams meander along
  // the length of the meat; they are not stripes between stacked boxes.
  function cut(t,b){
    const l=t*2-1,q=l*PI*.5,u=round(sin(q),.8)*span*.5
    const scale=pow(cos(q),.43)
    const corrugation=sin(t*24+phase+b*3)+.5*cos(t*44+phase-b)
    const angle=b+.09*sin(10*t+phase+sin(b*4))+.065*cos(17*t+b)
    const wave=4*cos(6*t+phase)+1.46*sin(t*15+phase)
    const v=round(cos(angle),.71)*width*scale*(1+.05*corrugation)+wave
    const h=round(sin(angle),.67)*16*scale*(1+.053*corrugation)
    const xx=x+dx*u-dz*v,zz=z+dz*u+dx*v
    return [xx,bed(xx,zz)+13+lift+h-.27*v+1.8*sin(8*t+phase),zz]
  }
  p.surface(30,34,(t,b,j,k)=>{
    const fat=k===5||k===6||k===12||k===13
    const hue=bands[k]||0x67200c
    const value=.97+.08*sin(36*t+phase+k*3)+.044*cos(t*88+k*5)
    return [...cut(t,b),hue,fat?.86:.8,value*(j<=1||j>=29?.74:1)]
  })
  for(let i=0;i<17;i++){
    const b=(i%3===0?4.6:i%3===1?9.1:13.2)*TAU/34+r()*.14
    const t=.16+.62*r(),s=.036+r()*.087
    strand(p,6,4,u=>{
      const [xx,y,zz]=cut(t+u*s,b+.068*sin(u*4+phase))
      return [xx,y+.51,zz,.21+.54*sin(PI*u),.4]
    },()=>[i%3===1?0x9d2608:0xffad46,.64])
  }
  for(let i=0;i<9;i++){
    const [xx,y,zz]=cut(.25+.46*r(),.87+1.49*r())
    if(i>4)onion(p,xx,y+.53,zz,r)
    else spice(p,xx,y+1.1,zz,r)
  }
  if(part===0)egg(p,80,51)
  if(part===1)greens(p,-97,-14,-1.88)
  if(part===2)greens(p,91,-36,-1.11)
}

// The chilli cross sections are hollow. The sunlit membrane and the dark
// inside wall still read as a cut pepper when the diner looks down on it.
function chile(p,r,x,y,z,red=false,wide=1,cut=1){
  const skin=red?0xcb1709:0x438117,lip=red?0xff6323:0xc2d93c
  const turn=TAU*r(),c=cos(turn),s=sin(turn),tilt=.7*r()-.33
  const radius=(5+r()*3)*wide,h=(3+3*r())*cut
  const profile=[[1,-h,skin],[1,.76*h,skin],[.96,h,lip],[.62,h,lip],
    [.57,.8*h,skin],[.55,-h,red?0x7d1405:0x324e11],[1,-h,skin]]
  p.surface(profile.length-1,12,(_,a,i)=>{
    const [scale,dy,col]=profile[i],d=scale*radius*(1+.091*sin(a*3+turn))
    const u=1.34*d*sin(a)+dy*.38,v=d*cos(a)
    return [x+c*u-s*v,y+dy+tilt*u,z+s*u+c*v,col,.61]
  })
  if(r()<.7)spice(p,x+c*radius*.4,y+h*.7,z+s*radius*.4,r)
}

// Strips fried in a very hot wok: folded flesh with a translucent edge,
// or the much larger, thinner pieces of capsicum in the chicken dish.
function stirStrip(p,r,x,z,kind,lift){
  const turn=r()*PI,c=cos(turn),s=sin(turn),phase=r()*TAU
  const meat=kind==='pork',veg=kind==='green'
  const hue=meat?(r()<.4?0xab3e12:0xca5720):veg?0x5e9519:0xd82c0c
  const w=meat?8+r()*5:6+r()*5,len=30+r()*24
  strand(p,10,8,t=>{
    const u=len*(t-.5),v=4.6*sin(5*t+phase)+3*sin(10*t+phase)
    const xx=x+c*u-s*v,zz=z+s*u+c*v
    const dy=4*sin(11*t+phase)+5.6*sin(PI*t)-7*pow(2*t-1,6)
    return [xx,top(xx,zz)+lift+dy,zz,1+w*pow(sin(t*PI),.41),meat?3.9:3.2,.61*sin(6*t+phase)]
  },(t,a,j,k)=>[meat&&k===1?0xf5a04d:hue,.7,
    .94+.13*sin(t*17+a*2)+.08*cos(32*t+a*3+phase)])
}

function nongjia(p,r,part){
  for(let i=0;i<10;i++){
    const [x,z]=scatter(r,part,i,10,92,78)
    stirStrip(p,r,x,z,i<8?'pork':'green',2+11*r())
  }
  // Torn fried egg, crispy brown blisters surrounding a folded yellow centre.
  for(let i=0;i<5;i++){
    const [x,z]=scatter(r,part,i,5,93,79)
    const turn=r()*TAU,c=cos(turn),s=sin(turn),w=20+8*r(),h=15+5*r()
    const lift=15+6*r(),phase=r()*TAU
    function fold(t,a){
      const d=t*(1+.11*sin(5*a+phase)+.08*sin(9*a+phase)+.066*sin(12*a-phase))
      const u=d*w*cos(a),v=d*h*sin(a)
      const xx=x+c*u-s*v,zz=z+s*u+c*v
      const ripple=sin(4*a+phase)+.72*sin(7*a-phase)+.34*sin(13*a)
      return [xx,top(xx,zz)+lift+1.8*t*ripple+3.8*(1-t*t)+1.2*t*sin(8*t+phase*2+a*3)+.17*u,zz]
    }
    p.surface(9,32,(t,a,j)=>{
      const [xx,yy,zz]=fold(min(t*1.125,1),a)
      const yolk=t<.55+.17*sin(3*a+phase),toast=t>.77+.14*cos(4*a+phase)
      const hue=toast?0xcc611c:yolk?(i===2?0xffd05f:0xffac02):0xffedaf
      return [xx,yy-(j===9?5:0),zz,hue,.37,.97+.07*sin(64*t+8*a)]
    })
    for(let k=0;k<8;k++){
      const [xx,yy,zz]=fold(.56+.36*r(),TAU*r())
      oval(p,xx,yy,zz,1+2*r(),1.5,1.8,turn,k%4===0?0xbe4e05:0xffcb64,.37,5,3)
    }
  }
  for(let i=0;i<13;i++){
    const [x,z]=scatter(r,part,i,13,103,85),y=top(x,z)+12+r()*9
    if(i%4===0)oval(p,x,y,z,5.8,2.6,3.8,r()*PI,0x411808,.69,7,4)
    else chile(p,r,x,y,z,i%3===1)
    if(i%3===0)spice(p,x+2,y+3,z,r)
  }
}

// Rounded, slightly skewed knife cuts. Tofu has clean, tender pale faces;
// potatoes and pieces of chicken are more irregular and soak up the broth.
function chunk(p,r,x,z,w,d,h,lift,kind){
  const turn=r()*TAU,c=cos(turn),s=sin(turn),phase=r()*TAU
  const tofu=kind==='tofu',meat=kind==='chicken'
  const tilt=(r()-.5)*.64,lean=.45*r()-.245
  const e=tofu?.31:meat?.74:.53
  const rings=[[.13,-1],[.94,-1],[1,-.83],[1,-.49],[1,.11],[1,.72],
    [.98,.91],[.89,1],[.62,1],[.31,1],[0,1]]
  const color=tofu?[0x841601,0xcc2306,0xe54507,0xff7f13,0xffc875]:
    meat?[0x611c05,0x952308,0xb73b06,0xc9560b,0xe6851a]:
    [0x96440b,0xba4f08,0xce6c17,0xe89317,0xffbe3c]
  const offset=top(x,z)+lift
  const at=(scale,hi,a)=>{
    const fold=sin(a*3+phase)+.67*sin(a*7-phase)
    const rad=scale*(1+(tofu?.016:meat?.106:.071)*fold)
    const u=round(cos(a),e)*rad*w+2*hi,v=round(sin(a),e)*rad*d
    const crease=sin(2.1*phase+u*.35+v*.15)+.56*cos(.72*v-.22*u)
    const height=hi*h+tilt*u+lean*v+(tofu?.35:meat?2.56:1.1)*crease
    return [x+c*u-s*v,offset+height,z+s*u+c*v]
  }
  p.surface(rings.length-1,16,(_,a,i)=>{
    const [rr,q]=rings[i]
    const layer=i+.94*sin(4*a+phase)+.55*sin(7*a)
      -(tofu?1.04+.75*sin(phase*5+a*3):0)
    const shade=layer<2?0:layer<3?1:layer<4.7?2:layer<6.2?3:4
    const hue=meat&&sin(phase+4*a)>.72&&i>6?0x9e320f:color[shade]
    return [...at(rr,q,a),hue,.67,.97+.073*sin(5*a+phase+i*.9)]
  })
  return at
}

function mapo(p,r,part){
  // Stagger the tofu to keep sauce channels between the cubes, then scatter
  // chilli oil, caramelised mince and chopped garlic greens over their tops.
  for(let j=-3;j<=3;j++)for(let k=-3;k<=3;k++){
    const x=k*28+(j%2)*13+4,z=j*25-4
    if(x*x+(z+5)**2*1.24>9980)continue
    if(cos(sections[part]-Math.atan2(x,z+5))<.7069)continue
    const lift=1+9*r(),w=10.4+2.1*r()
    const at=chunk(p,r,x,z,w,10.1+r()*2.5,9.6+3*r(),lift,'tofu')
    for(let i=0;i<8;i++){
      const [ax,y,az]=at(.98*sqrt(r()),1,TAU*r())
      const hue=i%2?0xc32c05:0xf76410
      p.grain(ax,y+.06,az,r()*TAU,.87+1.9*r(),.7,.86+r(),0,hue,185)
      if(i<3){
        p.grain(ax,y+.6,az,r()*TAU,3,1.05,2.3,0,0xe93404,184)
        oval(p,ax+.5,y+1.4,az,2.21,1.65,1.85,r()*TAU,i?0x953108:0xb42b04,.65,6,3)
        p.grain(ax-1.2,y+1.8,az-1.14,r()*TAU,1.9,1.4,1.33,.09,0x9c3c0c,168)
      }
      if(!i&&r()<.8)onion(p,ax,y+.8,az,r)
    }
  }
  for(let i=0;i<36;i++){
    const [x,z]=scatter(r,part,i,36,106,93)
    const rise=top(x,z)+6+r()*7
    for(let j=0;j<3;j++){
      const a=r()*TAU,hue=j===0?0x8b2005:j===1?0xb83708:0xe54e0d
      p.grain(x+3*sin(a),rise+j,z+4*cos(a),a,3.7+2*r(),3.6,3.1,.075,hue,186)
    }
    if(i%4===0)onion(p,x,rise+4,z,r)
    if(i%5===1){
      const yaw=r()*TAU
      strand(p,4,5,t=>[x+cos(yaw)*(t-.5)*15,rise+5.3+1.7*sin(t*PI),z+sin(yaw)*(t-.5)*15,2.3,1.7],
        t=>[t>.74?0xaabd36:0x3d831c,.38])
    }
  }
}

// Scored shiitake caps with a thin rim, creamy gills and a shallow star cut.
function cap(p,x,z,size,turn,lift){
  const y=top(x,z)+lift
  function dome(u,v){
    return y+size*sqrt(sat(1-(u*u+v*v)/size**2))*.69-.24*v-.14*u
  }
  p.surface(10,19,(t,a,i)=>{
    const d=size*sin(t*PI*.5),u=d*sin(a),v=d*cos(a)
    return [x+u,dome(u,v)-(i===10?2.8:0),z+v,i===10?0xf6b362:i<5?0x93512a:0x57200b,
      .53,.95+.076*sin(16*a+i)]
  })
  for(let j=0;j<3;j++){
    const a=turn+j*PI/3
    strand(p,8,5,t=>{
      const u=size*(t-.5)*1.6*sin(a),v=size*(t-.5)*1.6*cos(a)
      return [x+u,dome(u,v)+.13,z+v,size*.11*sin(t*PI),.45]
    },()=>[0xffcf81,.26])
  }
}

// Rounded drumette with a short ivory knuckle, caramelised folds and a
// broken golden sheen. Its wide end rests on top of the diced chicken.
function drumette(p,x,z,yaw,lift){
  const c=cos(yaw),s=sin(yaw),base=top(x,z)+lift
  const rings=[[-39,0],[-37,9],[-32,14],[-26,16],[-22,18],[-19,18.3],[-15,17.4],
    [-10,18.5],[-6,17.4],[-1,15.7],[4,14.6],[9,12.7],[15,10.3],[22,8.1],
    [27,7.6],[29,7.9],[31,5.4],[32,3],[32,0]]
  function local(u,v,h){
    return [x+c*u-s*v,base+h-.05*u,z+s*u+c*v]
  }
  p.surface(rings.length-1,20,(_,a,i)=>{
    const [u,d]=rings[i],wrinkle=sin(3*a+.33*i)+.36*cos(6*a+.91*i)+.26*sin(8*a+i)
    const rad=d*(1+.087*wrinkle)
    const hue=wrinkle<-.46?0x8b280b:wrinkle>.7?0xee8826:0xc14a0c
    return [...local(u,rad*cos(a)+2*sin(.42*i),rad*sin(a)*.89),hue,.72,.92+.083*sin(13*a+i*5)]
  })
  oval(p,...local(34,0,.9),9,4.5,4,yaw,0xe0af6d,.35,9,4)
  for(const d of [-1,1])oval(p,...local(42,3*d,1.7),4.4,4.3,3.4,yaw,0xf7d297,.36,8,5)
}

function huangmen(p,r,part){
  for(let i=0;i<9;i++){
    const [x,z]=scatter(r,part,i,9,93,74)
    const chicken=(i+part)%3!==1
    const at=chunk(p,r,x,z,15+8*r(),12+r()*5,11+4*r(),5+10*r(),chicken?'chicken':'potato')
    if(chicken){
      for(let j=0;j<7;j++){
        const [xx,y,zz]=at(r()*.83,1,TAU*r())
        oval(p,xx,y+.22,zz,2+r()*3.5,1.7,2.2,PI*r(),j%3?0xb34507:0xf6992a,.67,6,3)
      }
    }
  }
  for(let i=0;i<6;i++){
    const [x,z]=scatter(r,part,i,6,102,88)
    stirStrip(p,r,x,z,i%3?'green':'red',11+9*r())
    if(!(i%2))onion(p,x,top(x,z)+18,z,r)
  }
  const [x,z]=[[21,54],[-66,9],[64,-10],[-32,-53]][part]
  cap(p,x,z,part%2?16:18,r()*PI,17)
  if(part===0)drumette(p,-35,44,-2.97,22)
  if(part===2)drumette(p,39,-29,-.72,23)
}

// A sliced lotus root with actual openings. Triangulate one static 2D outline
// once and bake its top, edge and nine hole walls directly into a portion.
function lotusTemplate(){
  const contour=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*TAU/n))
  const edge=contour(40,a=>{
    const d=1+.042*cos(8*a)
    return new T.Vector2(d*cos(a),d*sin(a))
  })
  const holes=contour(8,a=>contour(9,b=>{
    const u=.589+.268*cos(b),v=.142*sin(b)
    return new T.Vector2(u*cos(a)-v*sin(a),u*sin(a)+v*cos(a))
  }))
  holes.push(contour(8,a=>new T.Vector2(.104*cos(a),.104*sin(a))))
  return {faces:T.ShapeUtils.triangulateShape(edge,holes),loops:[edge,...holes]}
}
const lotus=lotusTemplate()
function slice(p,x,z,size,turn,lift){
  const y=top(x,z)+lift,c=cos(turn),s=sin(turn)
  const pos=(pt,h)=>{
    const u=(pt.x*c-pt.y*s)*size,v=(pt.y*c+pt.x*s)*size
    return [x+u,y+h-.34*v+.18*u,z+v]
  }
  const pts=lotus.loops.flat()
  for(const h of [-3,3]){
    const start=p.xyz.length/3
    for(const pt of pts){
      const dot=.92+.073*sin(pt.x*7+pt.y*11)
      p.xyz.push(...pos(pt,h))
      p.rgba.push(255*dot,178*dot,78*dot,130)
    }
    for(const [a,b,c] of lotus.faces)
      if(h<0)p.indices.push(start+a,start+b,start+c)
      else p.indices.push(start+c,start+b,start+a)
  }
  for(const loop of lotus.loops){
    p.surface(3,loop.length,(_,a,i,j)=>[
      ...pos(loop[j],i*2-3),i===3?0xe89b40:0xb14d10,.65])
  }
}

function shrimp(p,x,z,yaw){
  const c=cos(yaw),s=sin(yaw),base=top(x,z)+23
  function arc(t){
    const a=(t-.5)*4.16,u=16*sin(a),v=16*cos(a)
    const shell=.95+.05*cos(t*TAU*7),w=(11-7*t*t)*shell
    return [x+c*u-s*v,base+3.4*sin(a),z+s*u+c*v,w,w*.89]
  }
  strand(p,35,10,arc,(t,a,i)=>[
    i%5===0?0xfec280:sin(a)>.45?0xf55814:0xe43b04,.64,.98+.08*cos(i)])
  const [xx,y,zz]=arc(1)
  for(const d of [-1,1])oval(p,xx-6*c,y,zz-6*s,9,3,4,yaw+.56*d,0xea3b09,.61,9,4)
  const [hx,hy,hz]=arc(0)
  oval(p,hx,hy,hz,9.5,8.2,9,yaw,0xef500c,.69,10,5)
  oval(p,hx,hy+7.46,hz,2.1,2.1,2.2,0,0x260f0b,.68,6,5)
}

function mala(p,r,part){
  for(let i=0;i<11;i++){
    const [x,z]=scatter(r,part,i,11,95,77)
    if(i%3===2)ear(p,x,z,top(x,z)+14,r)
    else stirStrip(p,r,x,z,i%3?'pork':'green',8+11*r())
  }
  for(let i=0;i<10;i++){
    const [x,z]=scatter(r,part,i,10,104,86)
    const a=PI*r(),lift=13+10*r()
    strand(p,9,7,t=>{
      const u=39*(t-.5),v=6*sin(PI*t)
      const xx=x+cos(a)*u-sin(a)*v,zz=z+sin(a)*u+cos(a)*v
      const w=.24+5.2*(1-t**2)+.36*sin(t*19)
      return [xx,top(xx,zz)+lift-9*t+3*sin(t*PI),zz,w,w*.82]
    },(t,b,j)=>[j?0xab1106:0x662401,.55,.94+.15*sin(t*22+b*2)])
    if(!(i%3))chile(p,r,x,top(x,z)+lift,z,false)
  }
  const [x,z,ax,az]=[[-38,53,35,48],[-68,-8,-37,0],[60,9,73,-35],[16,-52,-37,-55]][part]
  slice(p,x,z,part%2?21:22,r()*PI,24)
  shrimp(p,ax,az,r()*TAU)
  for(let i=0;i<39;i++){
    const [xx,zz]=scatter(r,part,i,39,102,89)
    const y=top(xx,zz)+14+r()*8
    if(!(i%4))onion(p,xx,y,zz,r)
    else if(i%5)spice(p,xx,y,zz,r)
    else oval(p,xx,y,zz,5.5,3.2,3.3,r()*PI,0xc65e21,.47,6,3)
  }
}

// Stirring leaves a few tinted strands or stained grains just beyond the
// main pool of gravy. Each scatter belongs to its own removable portion.
function dressing(p,r,part,id,rice){
  const hex={nongjia:0xb35410,mapo:0xe32a06,huangmen:0xbc5c0b,mala:0xbc2307}
  if(!Object.hasOwn(hex,id))return
  const gravy=hex[id]
  for(let i=0;i<18;i++){
    const a=sections[part]+(r()-.5)*1.5,d=80+32*r()
    const x=d*sin(a),z=d*.87*cos(a)-6,y=bed(x,z)
    const depth=max(4,6+9*relish(x,z))
    oval(p,x,y+depth,z,3+r()*9,2.4+r()*1.2,2.5+4*r(),a,gravy,.74,7,3)
    if(rice){
      for(let j=0;j<4;j++){
        const u=x+9*sin(j*2.4),v=z+5*cos(j*2.4)
        p.grain(u,bed(u,v)+5,v,TAU*r(),4.2,2.3,2.2,r()*.22,r()<.4?0xffb150:0xf67e21)
      }
    }else{
      strand(p,9,5,t=>{
        const u=a+(t-.5)*.37,e=d+6*sin(6*t+i)
        const xx=e*sin(u),zz=e*.87*cos(u)-6
        const h=bed(xx,zz)+9+2.4*cos(6*t+i)-8*pow(t*2-1,4)
        return [xx,h,zz,3.1,2.76]
      },()=>[i%3?0xe58b23:0xffad40,.52])
    }
    if(i%4===1)spice(p,x,y+depth+3,z,r)
  }
}

function footShadow(){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 offset;
      void main(){
        offset=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 offset;
      void main(){
        float alpha=.53*(1.-smoothstep(.32,.98,length(offset)));
        gl_FragColor=vec4(.025,.009,.005,alpha);
        #include <colorspace_fragment>
      }`
  })
  const shadow=new T.Mesh(new T.PlaneGeometry(.31,.31),material)
  shadow.rotation.x=-PI/2
  shadow.position.y=.0002
  shadow.name='foot shadow'
  return shadow
}

const garnish={pepper,yuxiang,noodles:aubergine,pork,nongjia,mapo,huangmen,mala}
export function makeDish(id,base='noodles'){
  if(!Object.hasOwn(seeds,id))throw new RangeError('Unknown restaurant dish: '+id)
  const root=new T.Group(),serving=new T.Group(),material=glaze()
  const rice=base==='rice'
  root.name='dish:'+id
  china(root,material,rice)
  serving.name='serving'
  root.add(serving,footShadow())
  const parts=Array.from({length:4},(_,i)=>{
    const p=batch()
    mound(p,i,rice,id)
    starch(p,random(1091+i*117),i,rice)
    dressing(p,random(seeds[id]+i*31),i,id,rice)
    garnish[id](p,random(seeds[id]+i*619),i)
    return p
  })
  contact(parts)
  parts.forEach((p,i)=>{
    const bite=new T.Group()
    bite.name='bite'
    serving.add(bite)
    p.finish(bite,material,id+' '+(i+1))
  })
  return root
}


export {createDrink,setDrinkLevel} from './food-v3.js'
