import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Hand-shaped in millimetres; final positions in metres. The relief and fruit flesh
// are evaluated in the model's local frame: a lifted slice keeps exactly its seeds.
// No DOM, network, canvas or light objects. Two batches per dessert; drinks detach from their table setting.
const {PI,sin,cos,sqrt,abs,max,min}=Math
const TAU=2*PI
const sponge=1, mousse=2, orangeMousse=3, figCut=4, whipped=5, ceramic=6
const pressed=7, steel=8, gel=9, coffee=10, heart=11, shell=12
const tea=13, fizz=14, skin=15, napkin=16, condensate=17, ice=18
const shadow=19, caramel=20, husk=21, mandarin=22, berry=23

function finishMaterial(clear){
  const mat=new THREE.ShaderMaterial({
    name:clear?'Sonder • cut glass':'Sonder • patisserie',
    transparent:clear, depthWrite:!clear, side:THREE.DoubleSide,
    vertexShader:`
      attribute vec4 flavor;
      attribute vec2 garnish;
      varying vec3 pos, surface, direction, eye;
      varying vec4 recipe;
      varying vec2 uvDetail;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        pos=position*1000.; surface=normal;
        direction=normalMatrix*normal; eye=-p.xyz;
        recipe=flavor; uvDetail=garnish;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 pos, surface, direction, eye;
      varying vec4 recipe;
      varying vec2 uvDetail;
      float hash(vec2 v) {
        vec3 t=fract(vec3(v.xyx)*vec3(.1317,.1031,.0937));
        t+=dot(t,t.yzx+19.19);
        return fract((t.x+t.y)*t.z);
      }
      float noise(vec2 v){
        vec2 i=floor(v),f=fract(v);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
          mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      vec2 cell(vec2 p){
        vec2 i=floor(p);
        return fract(p)-.5+.48*(vec2(hash(i),hash(i+4.2))-.5);
      }
      // Independent distributions for bubbles, strawberry pits, fig kernels
      // and the shadow/highlight pair at the edge of each crumb pore.
      float pore(vec2 p){
        vec2 f=cell(p);float s=hash(floor(p)+7.);
        return (1.-smoothstep(.04,.16+s*.18,length(f*vec2(1.18,.86))))*smoothstep(.15,.66,s);
      }
      vec3 fig(vec2 q){
        float r=length(q),w=atan(q.y,q.x+.00001);
        float curl=.014*sin(w*9.)+.008*cos(w*15.)+.012*noise(q*8.);
        r+=curl;
        vec3 c=mix(vec3(.62,.16,.12),vec3(.85,.34,.28),smoothstep(.01,.63,r));
        float core=.93+.07*sin(w*47.+r*5.+noise(q*6.)*11.);
        c*=core*(.81+.22*noise(q*28.)+.14*noise(q*63.));
        vec2 seeds=q*vec2(10.,12.)+vec2(.22*sin(q.y*9.),.1*cos(q.x*18.));
        float seed=max(pore(seeds),.63*pore(seeds*1.57+.24))*smoothstep(.025,.12,r);
        c=mix(c,vec3(1.,.79,.46),seed*.98);
        c=mix(c,vec3(.99,.75,.53),smoothstep(.70,.94,r+.035*sin(39.*w)+.09*noise(q*3.)));
        c=mix(c,vec3(.35,.14,.20),smoothstep(.91,.986,r));
        return c;
      }
      vec3 orange(vec2 q){
        float r=length(q),w=atan(q.y,q.x+.00001);
        float seams=min(1.,abs(sin(w*5.+.1*noise(q*4.)))*9.);
        float gleam=pore(q*vec2(9.,17.))+.24*sin(w*91.+r*7.+noise(q*11.)*7.);
        vec3 pulp=vec3(.99,.51,.047)*(.86+noise(q*7.)*.25)+gleam*vec3(.12,.14,.065);
        float edge=smoothstep(.02,.14,r)*(1.-smoothstep(.86,.99,r));
        return mix(vec3(1.,.85,.55),pulp,edge*(.19+.81*seams));
      }
      void main(){
        vec3 P=pos,base=recipe.rgb;
        vec3 N=normalize(surface),F=normalize(direction);
        vec3 V=normalize(eye);
        if(dot(V,F)<0.) { N=-N;F=-F; }
        vec3 n=abs(N);
        vec2 uv=n.y>max(n.x,n.z)?P.xz:(n.z>=n.x?P.xy:P.zy);
        float pixel=max(.01,length(fwidth(P)));
        float kind=floor(recipe.a+.5),wet=.1,a=1.;
        float key=max(dot(N,normalize(vec3(-.46,.84,.54))),0.);
        float bounce=max(dot(N,normalize(vec3(.68,.4,-.37))),0.);
        float up=N.y*.5+.5;
        float radial=length(P.xz);
        float grain=noise(uv*1.7)-.5;
        float fres=pow(1.-clamp(dot(V,F),0.,1.),3.);
        vec3 ray=reflect(-V,F);
        vec2 d=ray.xy-vec2(-.47,.37);
        float strip=exp(-52.*d.x*d.x-4.2*d.y*d.y)*smoothstep(-.35,.1,ray.z);
        float strip2=exp(-153.*pow(abs(ray.x-.64),2.)-6.1*(ray.y-.28)*(ray.y-.28));
        float glint=pow(max(0.,dot(ray,normalize(vec3(.04,.74,.65)))),94.);
        float window=strip*.53+strip2*.44+glint;
        float diffuse=.41+.50*key+.16*bounce+.145*up;
        float rimLight=max(0.,dot(ray,normalize(vec3(-.80,.28,.7))));
        window+=.50*pow(rimLight,88.);
        if(kind==1.){
          float g=.63*noise(uv*.47)+.37*noise(uv*1.34)-.43;
          float flour=pore(uv/2.5)+.57*pore(uv/.94)+.49*pore(uv/4.1+1.7);
          float relief=pore(uv/2.5+vec2(.11,-.1));
          float air=base.g>.6?.54:1.;
          base*=1.+(.44*g-.41*flour+.16*relief+.18*grain)*max(.29,1.-smoothstep(.3,2.4,pixel))*air;
          base*=.86+.14*smoothstep(6.,15.,P.y);
          if(P.y>84.3){
            vec2 e=vec2(P.x/58.,P.z/27.);
            float topping=exp(-5.5*e.y*e.y)*(.78+.18*cos(P.x*.36));
            if(base.g>.54)topping*=smoothstep(.08,.45,abs(e.x));
            base*=1.-.26*topping;
          }
          base*=.93+.095*noise(uv*.1);
          wet=.016;
        }else if(kind==2.||kind==3.){
          base*=.97+grain*.044+.045*noise(uv*.22);
          // The fruit lies in the middle layer, not a decal over the sponge.
          if(abs(N.z)>.6){
            vec2 q=vec2(abs(P.x)-25.,P.y-48.);
            if(kind==2.){
              q+=vec2(-.55*sign(P.x),1.6+sign(P.x)*1.15);
              q/=vec2(22.1,20.45);
              q.x*=1.+.13*q.y;
            }else{
              q/=vec2(23.1,19.5);
              q.y+=.48;
              q.x+=.08*sign(P.x)*q.y;
            }
            float r=length(q)+.012*sin(6.*q.x)*sin(7.*q.y);
            if(kind==3.)r=max(r,(.17-q.y)*4.55);
            float f=1.-smoothstep(.98,1.018,r);
            base=mix(base*(.89+.11*smoothstep(1.,1.17,r)),kind==2.?fig(q):orange(q),f);
            wet+=.34*f;
          }
          base*=.84+.16*smoothstep(.0,4.,min(abs(P.y-24.),abs(P.y-69.)));
        }else if(kind==4.){
          base=fig(uvDetail);wet=.36;
        }else if(kind==5.){
          base*=.96+.04*grain;
          float baseY=P.y>78.?85.:56.;
          base*=.84+.16*smoothstep(0.,5.,P.y-baseY);wet=.13;
        }else if(kind==6.){
          wet=.77;
          if(P.y<12.&&radial<74.){
            float shade=(1.-smoothstep(25.,51.,length(P.xz-vec2(5.,-3.))))*.32;
            base*=1.-shade;
            float spoon=(1.-smoothstep(1.,10.,abs(P.z-53.-P.x*.08)))*(1.-smoothstep(36.,48.,abs(P.x)));
            base*=1.-.27*spoon;
          }else base*=.73+.27*smoothstep(7.,45.,P.y);
        }else if(kind==7.){
          float angle=atan(P.z,P.x+.0001),r=radial;
          float flutes=pow(max(0.,cos(angle*60.)),4.)*smoothstep(72.,95.,r);
          vec2 diamond=cell(P.xz*mat2(.7,-.7,.7,.7)/3.7);
          float bead=1.-smoothstep(.23,.35,length(diamond));
          float ring=1.-smoothstep(.4,1.2,abs(r-95.));
          base*=.88+.054*sin(r*2.5)+.11*bead+.33*flutes;
          float relief=1.-smoothstep(.05,.24,length(diamond+vec2(.10,-.07)));
          base*=.96+.17*relief;
          if(r>92.)base*=.88+.27*smoothstep(99.,105.,r);
          base+=vec3(.95,.81,.64)*(.028*bead+.065*ring+.08*flutes);
          float edge=smoothstep(95.,103.,r)+.28*flutes;
          wet=.5+edge*.4;
          a=.56+.24*edge+.33*fres;
        }else if(kind==8.){
          base*=.76+.22*sin(ray.y*9.)+.17*sin(ray.x*13.);
          base+=.14*pow(max(0.,cos(ray.y*8.)),7.);wet=1.35;
        }else if(kind==9.){
          base*=.84+.16*smoothstep(17.,54.,P.y)+.03*grain;
          if(P.y<57.)base*=.68+.32*smoothstep(7.,18.,P.y);
          base+=.07*pow(abs(N.x),9.);wet=.74;
        }else if(kind==10.||kind==11.){
          float r=radial/(kind==11.?39.:33.);
          base*=.87+.2*noise(uv*.26)+.06*grain;
          base=mix(base,vec3(.78,.48,.24),smoothstep(.70,.99,r)*.87);
          if(kind==11.){
            vec2 p=vec2(P.x,P.z)/34.;
            p.x+=.015*sin(10.*p.y)+.012*noise(p*17.);
            float leaf=abs(p.x)-.62*pow(max(0.,1.-pow(abs(p.y+.09),2.)*2.),.65);
            float petals=sin((p.y+.50*pow(abs(p.x),1.4)-.056*cos(p.y*6.)+.024*noise(p*7.))*38.);
            float fern=(1.-smoothstep(-.06,.035,leaf))*smoothstep(-.28,.39,petals);
            float stem=1.-smoothstep(.008,.045,abs(p.x+.025*sin(p.y*5.)));
            float heartD=length(vec2(abs(p.x)-.118,p.y+.49))-.17;
            float milk=max(max(fern,stem),1.-smoothstep(0.,.024,heartD));
            milk*=1.-smoothstep(.71,.83,length(p));
            base=mix(base,vec3(.99,.925,.80),milk*.97);
            base*=.99+.034*grain;
          }
          wet=.27;
        }else if(kind==12.){
          // A screen-independent pair of narrow window reflections and a
          // Fresnel rim, avoiding refraction buffers in a multi-shop street.
          a=.068+.70*fres+window*.60;wet=1.18;
          if(radial<9.&&P.y<48.){ a+=.32;wet=1.5; }
          base=mix(vec3(.51,.64,.65),vec3(1.,.95,.82),.25+fres*.75);
          if(radial<9.&&P.y<48.)base*=.62+.33*cos(ray.x*7.);
          if(P.y<7.){
            float foot=smoothstep(23.,31.,radial);
            base*=.69+.14*cos(radial*.20)+.31*foot;
            a=.11+.32*fres+.28*foot;
          }
        }else if(kind==13.){
          float caustic=pow(abs(N.x),3.);
          base*=.60+.25*up+.145*noise(P.xy*.032)+.065*grain+.46*caustic;
          float glassEdge=.56+.44*smoothstep(14.,40.,radial);
          base*=glassEdge;
          float bubbles=pore((P.xy+vec2(0.,P.z*.27))*.53);
          base+=.14*pow(bubbles,4.)*vec3(1.,.9,.62);
          float reflected=smoothstep(.25,1.,abs(N.x))*.11;
          float meniscus=exp(-10.*pow(abs(N.y-.21),2.));
          base*=.94+.08*meniscus;
          if(base.r>base.b*1.7)base+=.054*pow(max(0.,.5+.5*sin(uvDetail.x+P.y*.18)),2.)*vec3(.78,.33,.15);
          base+=vec3(.99,.82,.49)*reflected;
          base+=vec3(.07,.042,.012)*caustic;wet=.52;
        }else if(kind==14.){
          float foam=pore(uv/1.37)+pore(uv/.77)*.52;
          base*=1.-foam*.21+.072*grain;wet=.3;
        }else if(kind==15.){
          base*=.94+.12*grain+.04*noise(uv*.32);wet=.44;
        }else if(kind==16.){
          vec2 thread=P.xz*3.;
          float linen=.5*sin(thread.x)*sin(thread.y)+.27*cos(thread.y*1.5);
          base*=.94+.082*linen+.08*grain; base*=.77+.23*smoothstep(21.,39.,radial);
          vec2 cloth=mat2(.9991,.042,-.042,.9991)*P.xz;
          float edge=max(abs(cloth.x),abs(cloth.y));
          if(edge>47.&&edge<50.)base*=vec3(.95,.48,.57);
          wet=.04;
        }else if(kind==17.){
          wet=1.4;a=.53+.45*fres;
        }else if(kind==18.){
          base*=.88+.18*noise(uv*.12);a=.54+.27*fres;wet=1.;
        }else if(kind==19.){
          float len=length(uvDetail);a=.55*(1.-smoothstep(.37,1.,len));wet=0.;
        }else if(kind==20.){
          wet=.94;
          float syrup=smoothstep(43.,57.,radial);base*=.71+.31*syrup;
          if(P.y>54.)base*=.69+.36*smoothstep(10.,22.,radial);
          base+=.056*sin(radial*.55)*smoothstep(46.,54.,radial);
        }else if(kind==21.){
          float veins=pow(abs(cos(uvDetail.x*11.+sin(uvDetail.y*6.))),7.);
          base*=.80+.19*veins+.08*grain+.12*uvDetail.y;wet=.15;
        }else if(kind==22.){
          base=orange(uvDetail);wet=.42;
        }else if(kind==23.){
          base*=.78+.23*noise(uv*.16);
          base=mix(base,vec3(.99,.78,.42),pore(uv/3.)*.76);wet=.41;
        }
        vec3 rgb=pow(max(base,vec3(.001)),vec3(2.2))*diffuse;
        rgb+=wet*(.06*fres+window*.44)*vec3(1.,.845,.675);
        gl_FragColor=vec4(rgb,clamp(a,0.,1.));
        #include <colorspace_fragment>
      }`
  })
  mat.forceSinglePass=true
  return mat
}

function atelier(){
  const xyz=[],normals=[],colors=[],uv=[],tri=[]
  // Merge different solids but retain their authored normals and local detail UVs.
  function add(g,color,kind,x=0,y=0,z=0,rotate,detail){
    const start=xyz.length/3
    if(rotate)g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotate)))
    const p=g.attributes.position,n=g.attributes.normal
    const r=(color>>16)/255,b=(color&255)/255,green=((color>>8)&255)/255
    for(let i=0;i<p.count;i++){
      xyz.push((x+p.getX(i))*.001,(y+p.getY(i))*.001,(z+p.getZ(i))*.001)
      normals.push(n.getX(i),n.getY(i),n.getZ(i))
      colors.push(r,green,b,kind)
      if(detail)uv.push(detail[2*i],detail[2*i+1])
      else uv.push(0,0)
    }
    const index=g.index?.array
    if(index)for(const i of index)tri.push(start+i)
    else for(let i=0;i<p.count;i++)tri.push(start+i)
    g.dispose()
  }
  function bake(root,clear,tag){
    if(!tri.length)return
    const g=new THREE.BufferGeometry()
    for(const [name,v,k] of [['position',xyz,3],['normal',normals,3],['flavor',colors,4],['garnish',uv,2]]){
      g.setAttribute(name,new THREE.Float32BufferAttribute(v,k))
    }
    g.setIndex(tri)
    g.computeBoundingSphere()
    const m=new THREE.Mesh(g,finishMaterial(clear))
    m.name=tag
    if(clear)m.renderOrder=3
    root.add(m)
  }
  function revolve(profile,color,k,x=0,y=0,z=0,n=36){
    add(new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),n),color,k,x,y,z)
  }
  function ellipsoid(x,y,z,rx,ry,rz,color,k,rot,n=9){
    add(new THREE.SphereGeometry(1,n,max(4,Math.floor(n*.65))).scale(rx,ry,rz),color,k,x,y,z,rot)
  }
  function box(x,y,z,w,h,d,r,color,k,rot){
    add(new RoundedBoxGeometry(w,h,d,1,r),color,k,x,y,z,rot)
  }
  function loop(r,t,x,y,z,c,k,rx=PI/2,ry=0,rz=0,n=36){
    add(new THREE.TorusGeometry(r,t,5,n),c,k,x,y,z,[rx,ry,rz])
  }
  function surface(rows,cols,point,color,k,rot,x=0,y=0,z=0){
    const v=[],map=[],ix=[]
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const [a,b,c,u=0,t=0]=point(i/rows,j/cols)
      v.push(a,b,c);map.push(u,t)
      if(i<rows&&j<cols){
        const l=i*(cols+1)+j
        ix.push(l,l+1,l+cols+1,l+cols+1,l+1,l+cols+2)
      }
    }
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(ix)
    g.computeVertexNormals()
    add(g,color,k,x,y,z,rot,map)
  }
  return {add,bake,revolve,ellipsoid,box,loop,surface}
}
function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
function contact(glass,w,d,y=.32,x=0,z=0){
  glass.surface(1,1,(i,j)=>[(2*i-1)*w,y,(2*j-1)*d,2*i-1,2*j-1],0x391709,shadow,null,x,0,z)
}
function plate(b,g,color){
  contact(g,106,100)
  g.revolve([[0,2.5],[52,2.5],[54,.4],[58,.5],[59,2.6],[76,3.7],[92,6.3],
    [104,10.4],[106.5,11.5],[106.9,12.6],[105.7,13.4],[103.5,13],[96,10.8],
    [72,6],[59,5.4],[0,5.4]],color,pressed,0,0,0,56)
  b.loop(105.8,.72,0,12.35,0,color,ceramic,PI/2,0,0,64)
  b.loop(60,.46,0,5.9,0,color,ceramic,PI/2,0,0,48)
}
function chantilly(b,x,y,z,r,h,phase,c=0xfff1d5){
  // Piped star-tip cream with a slight twist and an off-axis peak.
  b.surface(7,30,(t,v)=>{
    const twist=TAU*v+t*.7+phase
    const radius=r*(1+.104*cos(6*TAU*v))*Math.pow(1-t*.999,.54)*(.96+.18*sin(t*PI*1.9))
    return [x+radius*cos(twist)+t*t*t*3.10,y+h*t,z+radius*sin(twist)-1.65*t*t]
  },c,whipped)
}
function fruitWedge(b,x,y,z,r,color,kind,rotate,arc=2.15){
  const a=(v)=>PI/2+(v-.5)*arc
  const point=(u,v,back=false)=>{
    const t=a(v),s=cos(t)*u,w=sin(t)*u
    return [s*r,(w-.14)*r,(back?-2.3:2.3)+1.45*(1-u),s,w]
  }
  b.surface(5,20,(u,v)=>point(u,v),color,kind,rotate,x,y,z)
  b.surface(5,20,(u,v)=>point(u,v,true),color,kind,rotate,x,y,z)
  b.surface(1,20,(u,v)=>[r*cos(a(v)),r*(sin(a(v))-.14),4.6*u-2.3],
    kind===figCut?0x682c43:0xf07f1d,skin,rotate,x,y,z)
  for(const s of [0,1])b.surface(1,1,(u,v)=>[r*u*cos(a(s)),(sin(a(s))*u-.14)*r,4.6*v-2.3+1.45*(1-u)],color,whipped,rotate,x,y,z)
}
function capeGooseberry(b,x,y,z){
  b.ellipsoid(x,y,z,8.9,8.5,8.5,0xf49e18,gel,null,16)
  for(let i=0;i<5;i++){
    const a=i*1.26+.2,d=i%2
    b.surface(6,6,(t,v)=>{
      const side=2*v-1
      const width=.07+Math.pow(sin(PI*t),.73)*6.2
      const reach=t*(12+d*6)+2.1*cos(5*t)+1.4*side*side
      return [x+cos(a)*reach+sin(a)*width*side,y+5+(14-4*d)*t+1.2*sin(7*t)-1.9*side*side,
        z-3.6+sin(a)*reach-cos(a)*width*side,side,t]
    },i%2?0xe3b365:0xf8d798,husk)
  }
}
function chiffon(b,g,fig,s){
  plate(b,g,fig?0x83102b:0x72966b)
  const rand=random(fig?21:52)
  if(s>0){
    const w=max(.5,116*s),c=(w-116)*.5,
      crust=fig?0x764025:0xffca66,filling=fig?0xdba98d:0xffebb8
    b.box(c,14.8,0,w,18.1,57,1.4,crust,sponge)
    b.box(c,46.38,0,w-.18,45.5,56.65,1.25,filling,fig?mousse:orangeMousse)
    b.box(c,77.2,0,w+.22,17.1,57.2,1.25,fig?0x783d25:0xf6bf54,sponge)
    const last=-58+w
    if(fig){
      for(let j=0;j<6;j++){
        const x=-44+j*17.3
        if(x+5<last)chantilly(b,x,84.9,3.8*sin(j*.68),10.25,12.8+1.3*sin(j),j*.44)
      }
      if(s>.54)fruitWedge(b,-6.4,92.4,3,17.8,0xf2c878,figCut,[-.33,.32,-.24],2.37)
    }else{
      if(s>.32)chantilly(b,-30,84.4,-.9,13,10.3,.5)
      if(s>.42)capeGooseberry(b,-30,97,0)
      if(s>.81)fruitWedge(b,21,86.8,4,15,0xfabd46,mandarin,[-1.03,.3,.46],2.46)
    }
    contact(g,w*.68,43,6.07,c,0)
  }
  for(let i=0;i<(s===1?12:25);i++){
    const x=s===1?54+rand()*27:5+rand()*65,z=rand()*32+16
    const y=5.5+max(0,(sqrt(x*x+z*z)-65)*.16)
    b.ellipsoid(x,y+.8,z,.4+rand()*1.4,rand()*1.1+.42,.46+rand()*1.25,fig?0x824529:0xe79c34,sponge,null,5)
  }
}
function cup(b,id,s,stand,under){
  const flat=id==='flat-white',milk=id!=='americano'
  const body=flat?0xf8eedb:milk?0xc78b57:0x296158,trim=flat?0x6e9889:0xe2c793
  stand.revolve([[0,.9],[41,.9],[51,1.5],[65,6],[74,9.3],[74,10.4],[72.2,11.4],
    [59.8,8.1],[43,5.5],[30,5.2],[0,5.1]],milk?0xffefd8:0x365c58,ceramic,0,0,0,44)
  stand.loop(70.5,.74,0,11.45,0,trim,ceramic)
  const rim=flat?44:milk?42:37, baseY=flat?60:milk?83:75
  b.revolve([[0,5.2],[22,5.2],[26,6.2],[28,8.3],[32,12.4],[rim-3,baseY*.59],
    [rim,baseY-2.3],[rim,baseY],[rim-.9,baseY+1.1],[rim-2.4,baseY+1.4],
    [rim-3.65,baseY+.7],[rim-4.3,baseY-1.4],[rim-7,baseY*.59],
    [26,15],[22,12],[0,12]],body,ceramic,0,0,0,44)
  b.loop(rim-.8,.58,0,baseY+.67,0,trim,steel)
  const shape=flat?[[38,50],[50,50],[61,45],[63,38],[55,27],[42,23],[35,22]]:
    [[34,63],[48,62],[55,57],[55,44],[51,35],[41,27],[32,25]]
  const curve=new THREE.CatmullRomCurve3(shape.map(([x,y])=>new THREE.Vector3(x,y,-1.5)))
  b.add(new THREE.TubeGeometry(curve,15,3.7,8,false),body,ceramic)
  if(s>0){
    const y=14+(baseY-19)*s
    const r=24+(rim-27.8)*Math.pow(s,.6)
    b.revolve([[0,y-.65],[r,y-.55],[r,y+.28],[r-1.6,y-.18],[0,y]],milk?(flat?0xb36736:0xca874e):0x4a2416,milk?heart:coffee,0,0,0,48)
    b.loop(r-.76,.58,0,y+.48,0,milk?0xf7d78d:0xa46535,gel)
  }
  stand.box(-8,8.95,50.4,67.2,2.4,4.8,1.1,0xb6a58c,steel,[0,-.08,.02])
  stand.ellipsoid(32,10.75,53,12.6,2.25,6.65,0xdcc7a9,steel,[0,-.08,.11],14)
  contact(under,72,72)
}
function peachSlice(b,x,y,z,a){
  const rot=[-1,.50,a]
  const cut=(v)=>-1.35+2.74*v
  b.surface(3,17,(t,v)=>{
    const w=cut(v),r=11.8+9.8*t
    return [r*sin(w),r*cos(w)-8,1.38+sin(PI*t)*2]
  },0xffce6c,gel,rot,x,y,z)
  b.surface(1,17,(t,v)=>[21.6*sin(cut(v)),21.6*cos(cut(v))-8,3.9*t-1.5],0xde6542,skin,rot,x,y,z)
  b.surface(1,17,(t,v)=>[(11.8+9.8*t)*sin(cut(v)),(11.8+9.8*t)*cos(cut(v))-8,-1.41],
    0xfab854,gel,rot,x,y,z)
}
function tulip(b,g,id,s,stand,under,coaster){
  const ale=id==='ume'||id==='porter',pale=id==='white-light',red=id==='red-window'
  const rand=random({peach:54,'red-window':66,'white-light':72,ume:90,porter:11}[id])
  const color={peach:0xce6c1b,'red-window':0xa32337,'white-light':0xf4c878,ume:0xc8a63b,porter:0x452119}[id]
  if(coaster)stand.box(0,1.05,0,102,2.1,102,1.03,0xe4d6bc,napkin,[0,.042,0])
  if(coaster)contact(under,59,59)
  const start=ale?25:49
  const base=ale?[[0,2.2],[34,2.2],[35,3.4],[32,5.1],[18,6.1],[8,9],[6,13],[8,18],[16,25]]
    :[[0,2.2],[31,2.2],[32.2,2.7],[32.6,3.8],[28,5.5],[11.7,6.6],[5.8,8.2],[3.1,12.1],
      [2.75,33],[3.2,41],[5.2,45],[9,48],[11,49]]
  const shape=ale?[[16,25],[25,30],[36,42],[43,59],[44,77],[42.8,98],[39,118],[38,135],[40,151],[41.4,155]]:
    [[11,49],[21,52.5],[31.5,59],[38,67],[42.8,78],[45,90],[45.4,100],[44,114],[40,127],[36.5,139],[36.2,145]]
  const top=shape.at(-1)[1],topR=shape.at(-1)[0]
  g.revolve([...base.slice(0,-1),...shape,[topR-.8,top+.6],[topR-1.1,top-.68]],0xf3ecce,shell,0,0,0,44)
  b.loop(topR-.4,.55,0,top+.38,0,0xf6e5cb,steel,PI/2,0,0,52)
  g.loop(ale?33:31.6,.7,0,3.8,0,0xfff7dc,condensate)
  b.loop(ale?6:2.36,.45,0,ale?13.4:13,0,0xfff6df,steel)
  function radius(y){
    for(let i=1;i<shape.length;i++){
      const [r0,y0]=shape[i-1],[r1,y1]=shape[i]
      if(y<=y1)return r0+(r1-r0)*(y-y0)/(y1-y0)
    }
    return topR
  }
  if(s<=0)return
  const level=start+6+(top-start-(ale?26:24))*s
  const lip=radius(level)-1.3
  const liquid=shape.filter(p=>p[1]<level).map(([r,y])=>[r-1.5,y])
  b.revolve([[0,start],...liquid,[lip,level],[0,level]],color,tea,0,0,0,48)
  const foam=ale?9.5*s+1.2:3.5*s+1
  const foamColor=id==='porter'?0xe0b78c:red?0xffddd1:ale?0xffebc3:0xffeddb
  const upper=level+foam
  const endR=radius(upper)-1.5
  b.revolve([[lip-.2,level-.7],[lip+.15,level+.1],[endR+.2,upper-.45],[endR-.3,upper+.4],
    [endR-2,upper+.25],[0,upper-.15]],foamColor,fizz,0,0,0,46)
  b.loop(endR-.7,.72,0,upper-.2,0,foamColor,fizz)
  for(let j=0;j<29;j++){
    const u=rand()*TAU,r=radius(level+.45)-1.65
    const size=.42+rand()*.95
    b.ellipsoid(cos(u)*r,level+.4-rand()*3,sin(u)*r,size,size*.84,size,foamColor,fizz,null,5)
  }
  for(let j=0;j<33;j++){
    const y=start+rand()*(upper-start),u=(rand()-.5)*TAU,r=radius(y)+.27
    const size=.31+rand()*.69
    g.ellipsoid(cos(u)*r,y,sin(u)*r,size*.65,size*1.13,size*.65,0xfff4d2,condensate,null,5)
  }
  if(!ale&&s>.14){
    for(let j=0;j<3;j++){
      const a=j*2.09+.9
      g.box(17*sin(a),upper-6.55,16*cos(a),18,18,16,3.1,0xf4e6c6,ice,[j*.5+.3,j*.91,.43])
    }
    if(red){
      b.ellipsoid(3,upper+3,-3,12,4.2,8.8,0xcc263c,berry,[.3,.32,.12],14)
      b.ellipsoid(6,upper+5.1,-9,7.8,2.9,5.4,0xe4353f,berry,[.2,-.1,-.7],11)
    }else if(pale){
      for(let i=0;i<2;i++)b.ellipsoid(3+i*9,upper+1.8+i*2,-3,19,2.2,7.2,0xe9d39a,skin,[.1,.32+i*.52,.05],13)
      b.ellipsoid(6,upper+6,6,12.3,1.1,4.1,0x5b9949,skin,[.12,.83,.28])
    }else peachSlice(b,2,upper+2,-2,-.28)
  }
}

/**
 * Build one independent setting, facing local +Z. Replacing an eaten portion
 * leaves the dish and its residual crumbs. The shop owns disposal on removal.
 */
export function product(id,{serving=1,coaster=true}={}){
  const s=Number.isFinite(serving)?min(1,max(0,serving)):1
  const root=new THREE.Group(),b=atelier(),g=atelier()
  let holder=root
  root.name='sonder-'+id
  if(id==='fig'||id==='citrus')chiffon(b,g,id==='fig',s)
  else {
    // Keep the spoon, saucer and napkin on the table while lifting just the cup.
    const stand=atelier(),under=atelier()
    holder=new THREE.Group()
    holder.name='sonder-vessel'
    root.add(holder)
    if(['flat-white','latte','americano'].includes(id))cup(b,id,s,stand,under)
    else if(['peach','red-window','white-light','ume','porter'].includes(id)){
      tulip(b,g,id,s,stand,under,coaster)
    }else throw new RangeError('Unknown Sonder product: '+id)
    stand.bake(root,false,id+' / setting')
    under.bake(root,true,id+' / contact')
  }
  b.bake(holder,false,id+' / serving')
  g.bake(holder,true,id+' / glass')
  if(!coaster&&holder!==root&&!['flat-white','latte','americano'].includes(id)){
    for(const part of holder.children)part.geometry.translate(0,-.0021,0)
  }
  return root
}
