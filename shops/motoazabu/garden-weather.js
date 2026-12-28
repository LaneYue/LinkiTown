// The town owns precipitation. Only surface responses are local.
import * as T from 'three'
export const ROOF_Y=6.54
export const CANOPY={x0:-4.10,x1:1.49,z0:-5.50,z1:-4.01}
export const SKY={x0:.40,x1:3.32,z0:-2.55,z1:.43}
export const YARD={x0:7.4,x1:12.4,z0:-3.26,z1:1.34}
const R=(2.8*2.8+1.15*1.15)/2.3
const between=(v,a,b)=>v>=a&&v<=b
const within=(r,x,z,margin=0)=>between(x,r.x0-margin,r.x1+margin)&&between(z,r.z0-margin,r.z1+margin)
export function roofEdge(x){return x>=1.8&&x<=7.4?2.15-R+Math.sqrt(R*R-(x-4.6)**2):1}
export function isGardenOutdoor(p){return !!p&&p.y<3.02&&p.y>=-.06&&within(YARD,p.x,p.z)}
export function isRoofOutdoor(p){return !!p&&p.y>=6.49&&p.x>=-5.55&&p.x<=7.34&&p.z>=-5.53&&p.z<=roofEdge(p.x)&&!within(CANOPY,p.x,p.z)}
const clamp=v=>Math.max(0,Math.min(1,v))
export function createGardenWeather(ctx){
  const root=new T.Group();root.name='r9-open-air-weather';root.userData.moving=true;ctx.root.add(root)
  let seed=975312,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const uniform={day:{value:0}}
  const pond=new T.Group();pond.name='r9-wet-surfaces';root.add(pond)
  const wetFilm={value:0},water=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,fog:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),wetFilm,day:uniform.day},
    vertexShader:`varying vec2 filmUv;
#include <fog_pars_vertex>
void main(){filmUv=uv;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
    fragmentShader:`varying vec2 filmUv;uniform float wetFilm,day;
#include <fog_pars_fragment>
void main(){vec2 q=filmUv-.5;float r=length(q)*2.;float feather=1.-smoothstep(.60,1.,r);float flicker=.78+.20*sin(q.x*19.+q.y*11.)*sin(q.y*23.);vec3 tint=mix(vec3(.38,.47,.62),vec3(.54,.65,.73),day);gl_FragColor=vec4(tint,wetFilm*flicker*feather);
#include <fog_fragment>
}`})
  // Uneven thin water films on the known top planes. Feather alpha into wood
  // and stone instead of painting an opaque, polygonal grey stain.
  function puddle(x,y,z,w,d,n=33){const pos=[x,y,z],uv=[.5,.5],idx=[];for(let i=0;i<n;i++){let a=i*Math.PI*2/n,q=.91+.095*Math.sin(i*1.43)+.035*rand();pos.push(x+w*Math.cos(a)*q,y+.0001,z+d*Math.sin(a)*q);uv.push(.5+.5*Math.cos(a),.5+.5*Math.sin(a));idx.push(0,i+1,(i+1)%n+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const m=new T.Mesh(g,water);pond.add(m)}
  puddle(7.73,.072,-.34,.19,.60);puddle(8.92,.072,-1.71,.29,.46);puddle(9.26,.072,-2.98,.14,.38);puddle(11.42,.079,-3.02,.14,.15)
  puddle(-2.8,6.5555,-3.62,.43,.21);puddle(5.24,6.5555,-3.07,.41,.33);puddle(6.66,6.5555,.65,.31,.22);puddle(-4.82,6.5555,-.92,.24,.42)
  const ringGeo=new T.RingGeometry(.50,.52,18);ringGeo.rotateX(-Math.PI/2)
  const rippleMat=new T.MeshBasicMaterial({color:0xc4d3dc,transparent:true,opacity:.14,depthWrite:false});const ripples=new T.Group();ripples.name='r9-rain-impact';root.add(ripples)
  const places=[[7.73,.075,-.34],[8.92,.075,-1.71],[9.26,.075,-2.98],[-2.8,6.557,-3.62],[5.24,6.557,-3.07],[6.66,6.557,.65],[-4.82,6.557,-.92]]
  const impacts=[];for(const [x,y,z] of places){let a=new T.Mesh(ringGeo,rippleMat);a.position.set(x,y,z);ripples.add(a);impacts.push(a)}
  // rain-chain runnel below eaves, independent of street rain; the basin has
  // a physical grate, and this water thread never extends above the eave.
  const stream=new T.Mesh(new T.CylinderGeometry(.008,.011,2.76,8),new T.MeshBasicMaterial({color:0xbccfdd,transparent:true,opacity:.32,depthWrite:false}));stream.position.set(11.6,1.61,-3.31);stream.name='r9-chain-water';root.add(stream)
  let t=0
  function update(p,dt){t+=Math.max(0,Math.min(.12,dt||0));const r=clamp(ctx.weather?.rain??0),w=clamp(ctx.weather?.wetness??0),day=clamp(ctx.weather?.daylight??0);uniform.day.value=day;pond.visible=w>.025;wetFilm.value=w*(.13+.06*day);ripples.visible=r>.01&&w>.1;stream.visible=r>.04;stream.material.opacity=.10+.36*r;for(const [i,m] of impacts.entries()){const q=(t*.72+i*.147)%1;m.scale.setScalar(.035+q*.24);m.visible=q<.8}rippleMat.opacity=r*.21}
  update(null,0)
  return {update,pond,ripples,stream}
}
