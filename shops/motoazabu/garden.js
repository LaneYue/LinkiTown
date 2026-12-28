// R9 | Tsuboniwa, engawa and a small roof terrace. Keep one public carry
// owner; no shadow scene, private host hooks or separate animation loop.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {bake,makeSurfaces} from './night.js'
import {maple} from './maple.js'
import {CANOPY,SKY,YARD,createGardenWeather,isGardenOutdoor,isRoofOutdoor} from './garden-weather.js'
export {isGardenOutdoor,isRoofOutdoor}
const O=0xab8361,D=0x4b4740,I=0x6d7776,S=0x8f938b,G=0x668058
const A=(x,y,z)=>new T.Vector3(x,y,z)
export const GARDEN_SEATS=[{id:'engawa',seat:[9.15,.583,.72],eye:[9.15,1.275,.72],look:[10.71,1.65,-.796],approach:[9.15,.067,-.04]},
 {id:'roof-west',seat:[4.08,7.00,-.46],eye:[4.08,7.66,-.46],look:[4.45,7.59,2.40],approach:[4.18,6.545,-1.20]},
 {id:'roof-east',seat:[5.74,7.00,-.46],eye:[5.74,7.66,-.46],look:[5.62,7.59,2.40],approach:[5.75,6.545,-1.20]}]
const clamp=x=>Math.max(0,Math.min(1,x))
export function createGarden(ctx,settings,carry){
 let seed=20261227,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),pick=a=>a[Math.floor(rand()*a.length)]
 const root=new T.Group();root.name='r9-engawa-and-terrace';ctx.root.add(root)
 const surface=makeSurfaces(ctx.weather,settings,ctx.lighting),bins=new Map(),color=new T.Color()
 const lightPools=[[10.02,.38,-.63,.77],[11.62,.36,-3.18,.56],[8.06,.28,1.10,.36],[4.9,6.79,-.1,.43],[6.63,6.78,-2.8,.34],[-4.8,6.76,.16,.29]]
 function geom(g,c,k,x=0,y=0,z=0,ry=0,rx=0,rz=0,detail=false,independent=null){
   if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz);if(ry)g.rotateY(ry);g.translate(x,y,z)
   if(g.index){let old=g;g=g.toNonIndexed();old.dispose()}
   const p=g.attributes.position,n=g.attributes.normal,N=p.count,uv=new Float32Array(2*N),rgb=new Float32Array(3*N),u0=rand(),v0=rand()
   for(let i=0;i<N;i++){
     const a=p.getX(i),b=p.getY(i),d=p.getZ(i),nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i));let u=ny>.6?a:nx>nz?d:a,v=ny>.6?d:b
     // Engawa boards are long in the Z direction; keep grain lengthwise.
     uv[2*i]=(k==='wood'?(ny>.6?v:u)*1.0:u*.85)+u0;uv[2*i+1]=(k==='wood'?(ny>.6?u:v)*.38:v*.85)+v0
     color.set(c).multiplyScalar(.89+.11*Math.sin(a*3.91+d*2.23+b*.61)**2);color.toArray(rgb,i*3)
   }
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));bake(g,k)
   if(k!=='light'&&k!=='glass'){
     const at=g.attributes.color;const col=g.attributes.sunlit
     for(let i=0;i<N;i++){
       const a=p.getX(i),b=p.getY(i),d=p.getZ(i);let l=0
       for(const [x,y,z,power] of lightPools){const q=((a-x)**2+(b-y)**2+(d-z)**2);l+=power*Math.max(0,1-q/3.45)**2}
       const ambient=b>6.50?.045:.021,boost=Math.min(.24,.13*l);at.setXYZ(i,at.getX(i)*(1+boost)+col.getX(i)*(ambient+.22*l),at.getY(i)*(1+boost*.74)+col.getY(i)*(ambient*.88+.13*l),at.getZ(i)*(1+boost*.45)+col.getZ(i)*(ambient+.061*l))
     }
   }
   if(independent){const m=new T.Mesh(g,surface(k));m.name=independent;root.add(m);return m}
   const id=(detail?'near:':'fixed:')+k;const bin=bins.get(id)||[];bin.push(g);bins.set(id,bin)
 }
 const box=(x,y,z,w,h,d,c=O,k='wood',ry=0,rx=0,rz=0,detail=false,independent=null)=>geom(new T.BoxGeometry(w,h,d,Math.max(1,Math.ceil(w/.5)),Math.max(1,Math.ceil(h/.4)),Math.max(1,Math.ceil(d/.5))),c,k,x,y,z,ry,rx,rz,detail,independent)
 const rb=(x,y,z,w,h,d,r,c,k='wood',ry=0,rx=0,rz=0,detail=false,independent=null)=>geom(new RoundedBoxGeometry(w,h,d,1,r),c,k,x,y,z,ry,rx,rz,detail,independent)
 const cyl=(x,y,z,r1,r2,h,c,k='iron',n=14,rx=0,rz=0,detail=false)=>geom(new T.CylinderGeometry(r1,r2,h,n),c,k,x,y,z,0,rx,rz,detail)
 const rod=(p,q,r,c,k='iron',r2=r,detail=false,n=9)=>{const delta=q.clone().sub(p),g=new T.CylinderGeometry(r2,r,delta.length(),n).applyQuaternion(new T.Quaternion().setFromUnitVectors(A(0,1,0),delta.normalize())),m=p.clone().lerp(q,.5);geom(g,c,k,m.x,m.y,m.z,0,0,0,detail)}
 function lathe(x,y,z,profile,c,k,n=20){geom(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),n),c,k,x,y,z)}
 const body=(x,y,z,w,h,d)=>ctx.cuboid(x,y,z,w,h,d,{blocksSight:false})
 function trayDrain(x,y,z,w,d,c=I,n=10){
   // Actual recessed dark slot and framed grating, flush with the top plane.
   box(x,y-.012,z,w,.016,d,0x353b3a,'iron');for(const s of [-1,1]){box(x+s*(w/2-.013),y,z,.025,.02,d,c,'metal');box(x,y,z+s*(d/2-.013),w-.05,.02,.025,c,'metal')}
   for(let i=1;i<n;i++)box(x,y+.005,z-d/2+d*i/n,w-.051,.012,.006,0x89918b,'iron')
 }
 // The first room view sees a restrained natural planting area, rather than
 // a repetitive decorative lawn. Leave the passage beside the sliders open.
 for(let row=0;row<15;row++){
   const x=7.4+.075+row*.149,near=-3.75,far=row===0?1.008:1.3315;let start=near,m=0
   const seams=[near,-2.32+((row*5)%6)*.17,-.61+((row*7)%8)*.15,far]
   for(let i=1;i<seams.length;i++){const end=seams[i],len=end-start-.008;if(len>0)box(x,.064,start+len/2,.140,.011,len,pick([0xb28a65,0xb6906d,0xab805c,0xbe976f,0xaf8662]),'wood');start=end;m++}
 }
 box(9.637,.061,-1.18,.075,.055,5.16,0x8d7258,'wood');box(7.418,.066,-1.18,.035,.016,5.16,0x9b8469,'metal')
 trayDrain(9.62,.070,-3.17,.126,.79,I,12);trayDrain(7.76,.071,-3.61,.58,.125,I,4)
 // This edge separates the low gravel bed from the raised timber; moss only
 // under stones, not on the waterproof walking strip.
 box(10.99,.046,-1.12,2.69,.023,4.18,0x5d5c52,'stone')
 const stepping=[[9.98,-2.65,.63,.75,.12],[10.66,-2.69,.71,.79,-.21],[11.43,-2.58,.79,.71,.16]]
 for(const [x,z,w,d,a] of stepping)rb(x,.070,z,w,.045,d,.019,0x989589,'stone',a)
 function stone(x,z,w,h,d,c,y=.056){
   const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position
   for(let i=0;i<p.count;i++){let a=p.getX(i),b=p.getY(i),d0=p.getZ(i),m=1+.16*Math.sin(a*7+b*3+d0*5)+.075*Math.cos(b*11+a*8);p.setXYZ(i,a*w*m,b*h*m,d0*d*m)}
   g.computeVertexNormals();geom(g,c,'stone',x,y+h*.65,z,rand()*2.8,0,.10*(rand()-.5),true)
 }
 const islands=[[10.34,-.66,.47,.48],[11.21,-1.48,.56,.40],[11.68,.32,.36,.36],[10.13,-1.58,.27,.36],[11.9,-2.05,.24,.31]]
 function mossPatch(x,z,w,d){
   const pos=[],idx=[],N=22,RINGS=4,offset=rand()*6.28
   for(let ring=0;ring<=RINGS;ring++)for(let j=0;j<N;j++){
     let t=ring/RINGS,a=j*2*Math.PI/N,r=t*(.90+.12*Math.sin(a*5+offset)+.075*Math.sin(a*9-offset));pos.push(x+w*Math.cos(a)*r,.068+.018*Math.sin(Math.PI*t)+.012*Math.cos(a*4+offset)*Math.sin(Math.PI*t),z+d*Math.sin(a)*r)
     if(ring<RINGS){const n=ring*N+j,m=ring*N+(j+1)%N;idx.push(n,n+N,m,m,n+N,m+N)}
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();geom(g,pick([0x626b3d,0x748045,0x536443]),'leaves',0,0,0,0,0,0,true)
 }
 for(const [x,z,w,d] of islands){mossPatch(x,z,w*1.43,d*1.36);stone(x,z,w,.11+rand()*.10,d,pick([0x53594d,0x656a55,0x606864]));for(let i=0;i<13;i++){const a=rand()*6.28,r=.18+.42*rand();stone(x+w*Math.cos(a)*r,z+d*Math.sin(a)*r,.036+rand()*.059,.018+rand()*.021,.031+rand()*.045,pick([0x646c40,0x53633b,0x758144]),.066)}}
 // The pale pea gravel follows a natural curve, individually irregular.
 for(let j=0;j<225;j++){
   const x=9.71+rand()*2.49,z=-2.14+rand()*2.98
   if(Math.hypot((x-10.60)*1.1,(z+.82)*.96)<.43||stepping.some(([a,b,w,d])=>Math.abs(a-x)<w/2&&Math.abs(b-z)<d/2))continue
   const rad=.012+rand()*.036;stone(x,z,rad,.008+rand()*.017,rad*(.63+rand()*.46),pick([0x95948a,0xa6a497,0x74756b,0xb4ad99]),.068)
 }
 function fern(x,z,h,r){
   for(let k=0;k<6+Math.floor(rand()*3);k++){
     const a=k*2.4+rand()*.32,len=r*(.73+rand()*.33),p=(t)=>A(x+Math.cos(a)*len*t,.075+h*Math.sin(t*2.14)*(.75+.25*t)+.02,z+Math.sin(a)*len*t)
     let previous=p(0)
     for(let j=1;j<=8;j++){
       let q=p(j/8);const L=.045*(1-.62*j/8)*(len/.27);rod(previous,q,.0023,0x718755,'wood',.0017,true,5)
       for(const s of [-1,1]){
         const tip=q.clone().add(A(-Math.sin(a)*s*L,.013*(1-j/9),Math.cos(a)*s*L)).add(A(Math.cos(a)*L*.57,0,Math.sin(a)*L*.57))
         const v=q.clone().lerp(previous,.45),pts=[...v,...q,...tip,...v,...tip,...q.clone().addScaledVector(tip.clone().sub(q),.56).add(A(0,.012,0))]
         let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.computeVertexNormals();geom(g,pick([0x4f6937,0x688248,0x728e49]),'leaves',0,0,0,0,0,0,true)
       }
       previous=q
     }
   }
 }
 for(const [x,z,h,r] of [[10.03,-.31,.31,.30],[11.4,-1.04,.33,.31],[11.87,-1.83,.34,.28],[10.13,-1.93,.26,.25],[11.79,.40,.29,.25],[11.45,.69,.18,.19]])fern(x,z,h,r)
 // Fallen maple leaves are small five-point silhouettes rotated on the deck,
 // concentrated under the tree and in the leeward corner, away from slides.
 for(let j=0;j<40;j++){
   const x=j<24?8.89+rand()*.64:9.69+rand()*2.44,z=-2.05+rand()*2.82,a=rand()*6.28,r=.028+rand()*.038,y=x<9.6?.074:.095;const sh=new T.Shape();for(let i=0;i<10;i++){const t=i*Math.PI/5,q=r*(i%2?.48:1);i?sh.lineTo(q*Math.cos(t),q*Math.sin(t)):sh.moveTo(q*Math.cos(t),q*Math.sin(t))}sh.closePath();geom(new T.ShapeGeometry(sh),pick([0xa83f25,0xcb6631,0x9e3829,0xc7924d]),'leaves',x,y,z,a,-Math.PI/2,0,true)
 }
 const tree=maple(rand,ctx,settings)
 // A roof-edge gutter and Japanese kusari-doi. Concave copper cups show
 // individual rolled edges, with a fine runnel to a pebble basin in rain.
 const chain=[11.60,-3.31];for(let j=0;j<17;j++){
   const y=.26+j*.16;rod(A(chain[0],y-.065,chain[1]),A(chain[0],y+.065,chain[1]),.006,0x8d6749,'metal',.006,true,6)
   lathe(chain[0],y-.055,chain[1],[[.019,0],[.028,.011],[.043,.057],[.048,.075],[.046,.081],[.038,.08],[.032,.053],[.018,.009]],0x997349,'metal',13)
 }
 lathe(11.6,.07,-3.31,[[.28,0],[.32,.018],[.34,.077],[.33,.14],[.30,.161],[.285,.14],[.278,.055],[0,.055]],0x777871,'stone',28)
 for(let i=0;i<20;i++){let a=rand()*6.28,r=.10+rand()*.17;stone(11.6+Math.cos(a)*r,-3.31+Math.sin(a)*r,.032,.015,.035,0x828e7f,.158)}
 box(11.6,3.119,-3.305,1.20,.095,.123,0x6c6252,'metal');box(11.6,3.154,-3.255,.135,.095,.125,0x5d5549,'metal');body(11.6,.15,-3.31,.64,.27,.64)
 // Main bench supports the original R6 shared coaster at x=10.37,y=.583,z=.72.
 const slats=[]
 for(let j=0;j<4;j++){
   box(9.325,.561,.455+j*.164,2.78,.043,.155,0xb38e67,'wood')
   slats.push(bins.get('fixed:wood').pop())
 }
 for(const x of [8.10,9.31,10.55]){for(const z of [.50,.94])rb(x,.312,z,.065,.454,.069,.010,0x6e6855,'wood');box(x,.127,.72,.070,.045,.46,0x74674f,'wood');box(x,.488,.72,.087,.07,.54,0x6a5a4b,'wood')}
 for(let j=0;j<12;j++)slats.push(bins.get('fixed:wood').pop())
 const benchTarget=new T.Mesh(mergeGeometries(slats),surface('wood'))
 benchTarget.name='r9-seat-engawa';root.add(benchTarget)
 for(const part of slats)part.dispose()
 body(9.325,.317,.72,2.77,.52,.65)
 function seatTarget(m,entry,bounds){
   let raycast=m.raycast.bind(m),inv=new T.Matrix4(),ray=new T.Ray(),temp=new T.Vector3(),bb=new T.Box3(A(...bounds[0]),A(...bounds[1]));m.raycast=(r,hits)=>{if(ctx.resting&&seatId!==entry.id)return;raycast(r,hits);ray.copy(r.ray).applyMatrix4(inv.copy(m.matrixWorld).invert());if(!ray.intersectBox(bb,temp))return;temp.applyMatrix4(m.matrixWorld);let d=temp.distanceTo(r.ray.origin);if(d>=r.near&&d<=r.far)hits.push({distance:d,point:temp.clone(),object:m})}
   ctx.interact(m,()=>{
     if(ctx.resting&&seatId!==entry.id)return
     if(ctx.resting){ctx.rest(entry.eye,entry.look);seatId=null;return}
     if(ctx.rest(entry.eye,entry.look)){seatId=entry.id;ctx.say(entry.id==='engawa'?'坐在枫庭缘侧，端一杯咖啡听雨。':'在天台坐下，望月见丘的夜景。')}else ctx.say('走到座位边，留出安全的起身位置。')
   },2.6)
 }
 let seatId=null;seatTarget(benchTarget,GARDEN_SEATS[0],[[7.94,.54,.38],[10.71,.583,1.02]])
 function gardenLamp(x,y,z,h=.28){
   rb(x,y+h*.44,z,.16,h*.88,.16,.015,D,'iron');box(x,y+h*.70,z,.128,.061,.127,0xf2bd7e,'light');box(x,y+h*.92,z,.181,.040,.181,D,'iron');for(const a of [-1,1])for(const b of [-1,1])box(x+a*.062,y+h*.73,z+b*.062,.011,.122,.011,D,'iron')
 }
 gardenLamp(10.03,.077,-.62,.34);gardenLamp(11.7,.078,-2.96,.28);gardenLamp(7.78,.073,1.16,.24)
 // Roof pavers are individually seamed in alternating staggered rows,
 // sitting a centimetre above existing slab. The skylight is never painted over.
 function paved(x0,x1,z0,z1){
   // Continuous charcoal drainage mat reads through the staggered joints.
   box((x0+x1)/2,6.541,(z0+z1)/2,x1-x0,.007,z1-z0,0x595e59,'stone')
   for(let zz=z0,j=0;zz<z1-.024;zz+=.64,j++){
     let d=Math.min(.632,z1-zz-.004)
     for(let xx=x0-(j%2)*.39;xx<x1-.018;xx+=.78){let a=Math.max(x0,xx),b=Math.min(x1,xx+.774);if(b-a<.022)continue;box((a+b)/2,6.548,zz+d/2,b-a-.003,.012,d,pick([0x8f938e,0x93958f,0x909189,0x858b84,0x999c96]),'stone')}
   }
 }
 paved(-5.53,-4.04,-5.45,.91);paved(-4.04,.40,-4.07,-2.56);paved(-4.04,.39,-2.56,.91);paved(.40,3.31,-4.07,-2.57);paved(3.33,7.30,-5.45,.91);paved(.40,3.31,.44,.91);paved(1.42,3.31,-5.45,-4.07)
 // Curve-matched outer paving band: one narrow strip per X with computed
 // arc edge, only roof beyond the tangent. Original structural seam stays.
 const R=(2.8**2+1.15**2)/2.3
 for(let j=0;j<28;j++){const x=1.8+(j+.5)*.20,z=2.15-R+Math.sqrt(R*R-(x-4.6)**2)-.092,d=z-.91;if(d>.02)box(x,6.548,.91+d/2,.193,.012,d,pick([0x949892,0x999a93,0x8a908b]),'stone')}
 // Additional raised and edged skylight remains transparent and retains the
 // original structural slab/collider underneath. Continuous 1.02m rail curbs
 // are real barriers, not visual rods that can be crossed diagonally.
 function rail(x,z,w,d){const alongX=w>d,len=alongX?w:d,n=Math.ceil(len/.65);box(x,6.608,z,w,.104,d,I,'metal');box(x,7.57,z,alongX?w:.054,.058,alongX?.054:d,D,'iron');box(x,7.12,z,alongX?w:.027,.028,alongX?.027:d,D,'iron');for(let i=0;i<=n;i++){let t=-len/2+i*len/n;box(x+(alongX?t:0),7.103,z+(alongX?0:t),.035,1.008,.035,D,'iron')};body(x,7.08,z,w,1.10,d)}
 rail(SKY.x0,-1.06,.082,3.02);rail(SKY.x1,-1.06,.082,3.02);rail(1.86,SKY.z0,2.92,.082);rail(1.86,SKY.z1,2.92,.082)
 for(const x of [.40,1.13,1.86,2.59,3.32])box(x,6.597,-1.06,.043,.059,2.92,I,'metal')
 for(const z of [-2.55,.43])box(1.86,6.607,z,2.94,.072,.06,I,'metal')
 // Real canopy over the 5.4m stair well. Clear at the west exit x=-4.04,
 // supports are located at the two side edges, with a safe roof underside.
 const x0=-4.04,x1=1.44,z0=-5.47,z1=-4.05,y0=8.46,y1=8.67
 for(const x of [x0,x1])for(const [z,y] of [[z0,y0],[z1,y1]]){box(x,(6.55+y)/2,z,.050,y-6.55,.050,D,'metal');body(x,(6.55+y)/2,z,.06,y-6.55,.06)}
 const angle=Math.atan2(y1-y0,z1-z0),slope=Math.hypot(z1-z0,y1-y0)
 geom(new T.BoxGeometry(x1-x0,slope,.035),0x9aaab7,'glass',(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,0,Math.PI/2-angle,0)
 for(const [z,y] of [[z0,y0],[z1,y1]])box((x0+x1)/2,y,z,x1-x0,.064,.073,D,'iron')
 for(let j=0;j<=7;j++){let x=x0+(x1-x0)*j/7;rod(A(x,y0,z0),A(x,y1,z1),.026,I,'metal',.026,false,8)}
 // The earlier roof has a physical south flight rail. Add a solid cover edge
 // but leave the top-stair run open; no solid across the west landing.
 for(const z of [z0,z1])box((x0+x1)/2,6.58,z,x1-x0,.072,.067,I,'metal')
 // Existing service equipment remains behind a ventilated timber grille.
 for(let i=0;i<14;i++){const x=5.79+i*.104;box(x,7.042,-4.36,.055,.902,.080,0x987954,'wood')}
 for(const x of [5.79,7.18]){box(x,6.999,-4.77,.061,.92,.86,D,'metal');for(let j=0;j<9;j++)box(x,7.028,-4.38-j*.083,.070,.046,.050,0x9a805f,'wood')}
 box(6.49,7.50,-4.77,1.43,.049,.88,0xb19972,'wood');body(6.49,7.01,-4.78,1.47,.94,.94)
 trayDrain(6.69,6.56,-3.95,.25,.26,I,10);trayDrain(-4.92,6.56,-3.68,.24,.30,I,9);trayDrain(5.79,6.56,.95,.26,.32,I,10)
 function chair(entry,c){const [x,Y,z]=entry.seat,base=6.555
   for(const a of [-1,1]){
     rod(A(x+a*.272,base,z-.34),A(x+a*.249,base+.435,z-.273),.022,D,'iron',.020)
     rod(A(x+a*.272,base,z+.34),A(x+a*.257,base+.412,z+.27),.022,D,'iron',.020)
     rod(A(x+a*.27,base+.25,z-.29),A(x+a*.27,base+.25,z+.29),.019,D,'iron')
     rod(A(x+a*.276,base+.43,z-.26),A(x+a*.288,base+.93,z-.39),.024,D,'iron')
     rod(A(x+a*.325,base+.41,z+.22),A(x+a*.325,base+.66,z+.20),.019,I,'iron')
     rb(x+a*.324,base+.665,z-.024,.078,.050,.62,.013,0xa88a65,'wood')
   }
   for(let i=0;i<6;i++)rb(x,base+.412,z-.25+i*.101,.53,.038,.088,.010,0xa08565,'wood')
   let cushion=rb(x,Y-.018,z,.51,.075,.54,.023,c,'cloth',0,0,0,false,'r9-seat-'+entry.id)
   rb(x,base+.746,z-.285,.55,.485,.074,.022,c,'cloth',0,-.25)
   box(x,base+.978,z-.345,.573,.044,.057,0xa38765,'wood');body(x,base+.465,z,.704,.93,.79)
   seatTarget(cushion,entry,[[x-.29,Y-.10,z-.30],[x+.29,Y+.095,z+.29]])
 }
 chair(GARDEN_SEATS[1],0x89988c);chair(GARDEN_SEATS[2],0xa9a294)
 // One genuinely shared roof coaster, not a fresh drink generator. Two seats
 // can lean towards the low tea table without turning their body to the street.
 const tx=4.91,tz=-.27
 cyl(tx,6.777,tz,.09,.135,.43,0x676e65,'iron');cyl(tx,6.573,tz,.247,.247,.031,D,'iron');cyl(tx,7.013,tz,.315,.315,.050,0x987a5c,'wood',42);cyl(tx,7.040,tz,.297,.297,.009,0xc1aa86,'wood',42);body(tx,6.799,tz,.63,.51,.63)
 carry.createDrinkSpot({id:'roof',x:tx,y:7.045,z:tz+.09,radius:.09,label:'天台茶几'})
 function pot(x,z,h=.27){
   lathe(x,6.552,z,[[.0,0],[.14,0],[.147,.017],[.18,h-.06],[.175,h],[.165,h+.007],[.157,h-.013],[.145,.035],[0,.035]],0x827c6b,'stone',24)
   cyl(x,6.55+h-.018,z,.151,.151,.018,0x514936,'stone',18)
   for(let j=0;j<13;j++){
     let a=j*2.399+rand()*.24,l=.14+rand()*.23,base=A(x,6.55+h-.01,z),tip=base.clone().add(A(Math.cos(a)*l*.57,.19+rand()*.18,Math.sin(a)*l*.57)),mid=base.clone().lerp(tip,.54).add(A(-Math.sin(a)*.048,.02,Math.cos(a)*.048)),opp=base.clone().lerp(tip,.52).add(A(Math.sin(a)*.046,.01,-Math.cos(a)*.046)),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...base,...mid,...tip,...base,...tip,...opp],3));g.computeVertexNormals();geom(g,pick([0x526c45,0x617e50,0x809264]),'leaves',0,0,0,0,0,0,true)
   }
   body(x,6.55+h*.5,z,.37,h,.37)
 }
 pot(6.75,-2.77,.34);pot(-4.84,.04,.39);pot(-3.94,.53,.26)
 gardenLamp(6.62,6.555,-2.65,.29);gardenLamp(-4.55,6.555,.08,.27);gardenLamp(4.95,6.555,.61,.22)
 const lod=new T.LOD();lod.name='r9-small-planting-LOD';lod.position.set(8,2.8,-1.5);ctx.root.add(lod);const detail=new T.Group(),empty=new T.Group();detail.position.copy(lod.position).negate();lod.addLevel(detail,0);lod.addLevel(empty,28,.1);empty.visible=false
 for(const [id,arr] of bins){let k=id.split(':')[1],mesh=new T.Mesh(mergeGeometries(arr),surface(k));mesh.name='r9-'+id;for(const g of arr)g.dispose();(id.startsWith('near:')?detail:root).add(mesh);if(k==='light'||k==='glass')mesh.userData.townShadow={cast:false}}
 const weather=createGardenWeather(ctx)
 ctx.lighting?.floorShadow?.(.074,[7.45,-3.22,12.36,1.33]);ctx.lighting?.floorShadow?.(6.556,[3.49,-2.43,7.20,1.0])
 return {tree,weather,update(p,dt,resting){if(!resting)seatId=null;tree.update(dt);weather.update(p,dt)}}
}
