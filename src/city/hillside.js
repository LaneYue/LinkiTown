import {finishMasonry} from './masonry.js'
import * as T from 'three'
import {addEastPaving} from './east-paving.js'
import {borders} from './east-garden.js'
import {grove} from './keyaki.js'
import {createBatches} from '../render/instances.js'
import {createMeshBuilder} from '../render/mesh-builder.js'
import {buildOrganicTree,buildHydrangeaBush,buildStoneLantern,buildGroundcover} from './craft.js'
import {addBoxCollider,addNorthSlopeCollider,addTiledWetPlane,addKamakuraLamp,addCascadingIvy,HILL_Y} from './terrain.js'
import {cedarSeat} from './hill-garden.js'
import {makeAshlarFlagstoneTexture} from './ground-textures.js'
import {createWetMaterial} from './wet-shader.js'
import {HILL_ROAD} from './layout.js'
import {chikyuya} from './chikyuya.js'
import {houseWalk} from './chikyuya-walk.js'
import {W} from '../../studies/chikyuya/house.js'
import {RADIUS} from './shop.js'
import {addFingerpost} from './signposts.js'

const {PI,sin,cos}=Math
const {smoothstep,lerp}=T.MathUtils
const stone=0x5c5c56, cap=0x999383, rail=0x363c40, moss=0x496237
const bottom=-10.88,landing=-16.4,turn=-18.84,top=-24.36,porch=-28.65
const west=2.68,east=5.94
// West and east edges, then the south and north ends of each walkable surface.
const floors=[
  [0,48,-8,bottom,0,0],[east,33,bottom,-16,0,0],
  [west,east,bottom,landing,0,HILL_Y/2],[west,east,landing,turn,HILL_Y/2,HILL_Y/2],
  [west,east,turn,top,HILL_Y/2,HILL_Y],[0,7,top,porch,HILL_Y,HILL_Y],
  [33,41,bottom,porch,0,HILL_Y],[0,48,porch,-56,HILL_Y,HILL_Y]
]
const level=(z,a,b,h,k)=>lerp(h,k,T.MathUtils.clamp((a-z)/(a-b),0,1))

export function createHillside(root,site,home){
  const {minX}=site
  root.position.x=minX
  const ground=new T.Group(),objects=new T.Group()
  root.add(ground,objects)
  const b=createMeshBuilder(objects,home.environment,{cellSize:16,farDist:32,clock:home.clock,wind:home.wind})
  const {add,finish}=createBatches(objects,home.environment)
  const box=add(new T.BoxGeometry())
  const climb=z=>level(z,bottom,porch,0,HILL_Y)
  const bend=t=>36.86+1.01*sin(PI*2*t-.43)
  const grade=Math.atan2(HILL_Y,bottom-porch)
  const lights=Array.from({length:5},(_,i)=>{
    const t=.052+.225*i,z=lerp(bottom,porch,t)
    return new T.Vector3(minX+bend(t)+2.335,climb(z)+.477,z)
  })
  const lane={bottom,porch,bend,climb,grade,lights,minX}
  const borderPlants=borders(objects,home.environment,lane)
  borderPlants.plantBank()
  const blocks=[]
  const block=(x,z,w,d,y=0,h=1.1)=>blocks.push([x,z,w/2,d/2,y,h])
  const keyaki=grove(objects,home.environment)
  function tree(x,y,z,h,seed,solid=false){
    if(x>31 && z>-29.3)keyaki.tree(x,y,z,h,seed)
    else buildOrganicTree(b,x,y,z,{height:h,trunkRadius:h*.033,seed,compact:h<5.2,leanX:.46*cos(seed)})
    if(solid)block(x,z,.65,.65,y,2)
  }
  function shrub(x,y,z,r,seed){
    if(x>=26&&z>-33)borderPlants.flowers(x,z,1,r*.86,seed,y)
    else buildHydrangeaBush(b,x,y,z,{radius:r,seed})
  }
  function lamp(x,y,z){
    addKamakuraLamp(b,objects,home,x,y,z)
    block(x,z,.34,.34,y,3.3)
  }
  function wall(x,y,z,w,h,d){
    box(x,y+h/2,z,w,h,d,stone)
    box(x,y+h,z,w+.07,.104,d+.07,cap)
    block(x,z,w,d,y,h)
  }
  function drain(x,y,z,w,rx=0){
    box(x,y+.011,z,w,.015,.194,0x242930,rx)
    const n=Math.floor(w/.078)
    for(let j=0;j<n;j++)box(x+w*((j+.5)/n-.5),y+.021,z,.035,.011,.164,0x586168,rx)
  }
  function bench(x,y,z,ry){
    b.withFrame({x,y,z,ry},()=>cedarSeat(b))
    block(x,z,2.34,.55,y,.94)
  }
  function footlight(x,y,z){
    b.bevelBox(x,y+.242,z,.234,.485,.225,{color:0x293237,surface:'iron',bevel:.021})
    b.bevelBox(x,y+.392,z,.241,.108,.232,{color:0xffd493,surface:'bulb',bevel:.012})
    b.bevelBox(x,y+.489,z,.292,.06,.279,{color:rail,surface:'iron',bevel:.019})
  }
  const stoneMap=makeAshlarFlagstoneTexture({tone:'hill-lane'})
  for(const [l,r,a,c,y,end] of floors){
    if(y===end)addTiledWetPlane(ground,home,l,r,c,a,y+.005,stoneMap,4.4)
    else if(l===west){
      for(let j=0;j<12;j++){
        const height=(j+1)*(end-y)/12, depth=(a-c)/12, z=a-(j+.5)*depth
        box((l+r)/2,y+height/2,z,r-l,height,depth,stone)
        b.bevelBox((l+r)/2,y+height-.027,z,r-l,.066,depth+.028,{color:j%3?0x424442:0x393d3f,surface:'step',bevel:.016})
        box((l+r)/2,y+height-.07,z+depth/2,2.99,.025,.02,0x343432)
        if(j%3===0)for(const x of [l+.37,r-.37]){
          box(x,y+height-.113,z+depth/2,.174,.06,.019,rail)
          box(x,y+height-.113,z+depth/2+.012,.123,.036,.008,0xffda8e,0,0,0,'strip')
        }
      }
    }
  }
  stoneMap.dispose()
  // Continue the same stone into the lower garden and the fan-shaped apron.
  // World-scale UVs keep the joints square through the widening curve.
  const pavers=makeAshlarFlagstoneTexture({tone:'plaza'})
  const wash=pavers.image?.getContext('2d')
  if(wash){
    wash.fillStyle='#914f3647'
    wash.fillRect(0,0,pavers.image.width,pavers.image.height)
  }
  const walkMaterial=createWetMaterial(home,pavers,true)
  function paving(l,r,y,edges){
    const count=Math.ceil((r-l)/.55)
    const geo=new T.PlaneGeometry(1,1,count,1)
    const {position,uv}=geo.attributes
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i),x=lerp(l,r,u),[a,c]=edges(u),z=lerp(a,c,uv.getY(i))
      position.setXYZ(i,x,y+.016,z)
      uv.setXY(i,x/2.84,-z/2.48)
    }
    ground.add(finishMasonry(new T.Mesh(geo,walkMaterial)))
    for(let j=0;j<count;j++)for(const side of [0,1]){
      b.grid(1,1,{color:j%3?0x57473b:0x5c5046,surface:'paint'},(u,v,p)=>{
        const t=(j+.02+.96*u)/count
        p.x=lerp(l,r,t)
        p.z=edges(t)[side]-(v-.5)*.143
        p.y=y+.026
      })
    }
  }
  paving(6.02,32.98,0,t=>{
    const z=-10.36-1.59*sin(PI*t)
    return [z+.94,z-.94]
  })
  paving(14.64,29.36,HILL_Y,t=>[porch-.044,porch-.54-5.35*sin(PI*t)])
  for(const x of [12,36]){
    box(x,-.38,-20,24,.73,24,stone)
    box(x,-.38,-44,24,.73,24,stone)
    box(x,HILL_Y/2,-42.34,24,HILL_Y,27.32,stone)
  }
  box(3.48,HILL_Y/2,-26.51,6.96,HILL_Y,4.28,stone)
  box(4.31,1.04,(landing+turn)/2,east-west,2.08,landing-turn,stone)
  box(4.31,1.04,(turn+top)/2,east-west,2.08,turn-top,stone)
  // Keep the rails, stair landings, physics ramp and rain samples on the same profile.
  for(const [l,r,a,c,y,end] of floors.filter(([l])=>l===west)){
    const tilt=Math.atan2(end-y,a-c),length=Math.hypot(end-y,a-c)
    for(const x of [l+.052,r-.052]){
      const mid=(a+c)/2,edge=x<4.31?l+.079:r-.079
      if(end>y){
        box(edge,(y+end)/2+.034,mid,.154,.287,length,0x414440,tilt)
        b.bevelBox(edge,(y+end)/2+.201,mid,.168,.067,length,{color:0x4b4e49,surface:'stone',rx:tilt,bevel:.013})
      }
      const n=Math.ceil((a-c)/1.55)
      for(let i=0;i<n;i++){
        const t=i/n
        box(x,lerp(y,end,t)+.46,lerp(a,c,t),.075,1.02,.075,rail)
      }
      for(const h of [.57,.97])
        b.tube([[x,y+h,a],[x,end+h,c]],.044,7,{color:h>.7?0x805340:rail,surface:'iron'})
      block(x,(a+c)/2,.11,a-c,y,1.08+end-y)
    }
  }
  for(const [z,h] of [[bottom+.32,0],[landing-.39,HILL_Y/2],[top-.41,HILL_Y]])drain(4.31,h,z,2.84)
  for(const x of [west+.052,east-.052])box(x,HILL_Y+.45,top,.08,1.04,.08,rail)
  // Cut the slope into planted courses. The foot of the steps opens into the lower garden.
  wall(1.32,0,-8.34,2.64,.8,.48)
  wall(.076,0,-9.59,.17,2.1,2.66)
  addFingerpost(objects,box,1.27,0,-8.23,0,'地球屋 ↗')
  wall(19.6,0,-8.34,26.78,.6,.36)
  wall(44.86,0,-8.34,6.26,1.08,.48)
  box(19.6,.17,-8.94,26.76,.36,.86,moss)
  block(19.6,-8.94,26.76,.86,0,.61)
  for(let j=0;j<20;j++){
    const x=7.15+j*1.28
    if(j%4===1)shrub(x,.31,-9,.81,82+j)
    else buildGroundcover(b,x,.25,-8.98,.69+.11*sin(j),94+j)
  }
  for(let j=0;j<4;j++){
    const a=bottom-(bottom-top)*j/4,h=(j+1)*1.05
    box(1.31,h/2,(a+top)/2,2.62,h,a-top,stone)
    box(1.31,h+.02,a-.11,2.62,.115,.22,cap)
    box(1.31,h,a-1.68,2.52,.082,2.98,moss)
    shrub(1.91,h,a-1.31,.76,127+j)
    buildGroundcover(b,.93,h,a-.8,.96,202+j)
    buildGroundcover(b,1.82,h,a-2.4,.68,209+j)
    if(j%2===0)tree(.98,h,a-2.24,5.04+j*.75,180+j)
    const span=(bottom-top)/4
    // Stagger the exposed masonry courses along the rising stair edge.
    for(let k=0;k<3;k++)for(let i=0;i<5;i++){
      const offset=k%2?.5:0
      const s0=Math.max(i-offset,0),s1=Math.min(i+1-offset,4)
      if(s0>=4)continue
      b.bevelBox(2.623,h-(k+.5)*.35,a-(s0+s1)*span/8,.069,.338,(s1-s0)*span/4-.012,
        {color:[0x43453f,0x3d413f,0x464948][(i+k+j)%3],surface:'stone',bevel:.012,skipBottom:true})
    }
    if(j!==0)footlight(2.355,h,a-.27)
  }
  block(1.28,(bottom+top)/2,2.56,bottom-top,0,5.1)
  box(.04,2.14,-17.85,.12,4.28,12.74,stone)
  for(const [z,h] of [[-12.84,2.05],[-15.43,1.18],[-18.04,.85]])
    addCascadingIvy(b,.11,HILL_Y,z,1.84,h,Math.round(-41*z),PI/2)
  for(const [x,w] of [[11.63,11.23],[30.81,4.38]]){
    for(let i=0;i<4;i++){
      const z=-16.12-i*3.12,h=1.03+i*1.05
      box(x,h/2,(z+porch)/2,w,h,z-porch,stone)
      box(x,h+.04,z-.16,w+.06,.12,.34,cap)
      box(x,h,z-1.63,w-.08,.11,2.87,moss)
      for(let j=0;j<w-.3;j+=1.05)
        box(x-w/2+j+.47,h-.55,z,.95,.91,.11,j%2<1?0x635d53:0x777368)
      for(let j=0;j<w-1;j+=1.31){
        const sx=x-w/2+j+.8+.36*sin(i*2+j),sz=z-.79-.37*cos(7*i+j)
        if((i+Math.round(j*3))%5===1)shrub(sx,h,sz,1.07,244+i+Math.round(j))
        else if(x>25)borderPlants.azalea(sx,sz,.85+.15*sin(j+i),195+10*i+Math.floor(j),h+.045)
        else buildGroundcover(b,sx,h,sz,.99+.34*sin(j+i),195+10*i+Math.floor(j))
      }
      if(i!==2)tree(x+w*.23,h,z-1.59,4.78+i*.61,55+i+Math.floor(x))
    }
  }
  // Retain the hillside either side of the two-storey house.
  for(const [l,r] of [[6.92,22-W],[22+W,32.96]])block((l+r)/2,-22.26,r-l,12.54,0,HILL_Y+1)
  block(22,-16.55,2*W,1.12,0,.88)
  for(let j=0;j<7;j++){
    const z=landing-j*1.18,h=2.16+j*.342
    box(6.42,h/2,z,.91,h,1.2,stone)
    buildGroundcover(b,6.57,h,z,.56,520+j)
  }
  wall(6.96,HILL_Y,-26.46,.27,.78,4.17)
  addFingerpost(objects,box,6.91,HILL_Y,-27.4,-.51,'地球屋 →')
  addFingerpost(objects,box,31.12,HILL_Y,-28.56,PI,'← 東坂')
  for(const [x,w] of [[11.34,8.6],[31.64,3.18]])wall(x,HILL_Y,porch+.05,w,.73,.26)

  const house=chikyuya(home.environment)
  house.position.set(site.x-minX,HILL_Y+.185,site.z)
  house.rotation.y=site.yaw
  objects.add(house)
  const roofs=[{minX:site.x-4.75,maxX:site.x+4.75,minZ:site.z-5.25,maxZ:site.z+5.25,topY:site.y+8.62}]
  const interior=houseWalk(site,house.position.y)
  block(20.665,-29.14,.55,.55,HILL_Y+.18,1.14)
  block(19.12,-30.21,2.2,.76,HILL_Y,1.25)
  block(23.48,-29.18,1.46,.85,HILL_Y,1.08)
  block(22,-29.24,8.44,1.16,HILL_Y,.175)
  // Close the gap below the projecting workshop. The garden stays at street level.
  box(22.78,.12,-17.76,12.21,.25,3.83,moss)
  for(let i=0;i<17;i++){
    const x=7.85+i*1.5,z=-15.48+.48*sin(i*1.93)
    if(x>26)borderPlants.azalea(x,z,.86+.2*cos(i),390+i,.08)
    else buildGroundcover(b,x,.09,z,1+.32*cos(i),390+i)
    block(x,z,1.45,1.28,0,.57)
  }
  for(const x of [12.5,27.4]){
    b.withFrame({x,y:.005,z:-14.47,sx:1.53,sz:.99},()=>{
      b.lathe([[1,0,.51],[1,.134],[.97,.164],[.894,.164],[.88,.118]],16,{color:0x454b48,surface:'stone'})
      b.lathe([[.89,.12],[0,.157]],16,{color:0x403c28,surface:'paint'})
    })
    tree(x,.131,-14.23,6.74,Math.round(x*9),true)
    for(const s of [-1,1])shrub(x+s*.9,.09,-14.25,.96,Math.round(57+x)+s)
    block(x,-14.47,3.04,1.98)
  }
  bench(21.56,0,-13.95,0)
  bench(16.31,HILL_Y,-30.12,PI)
  buildStoneLantern(b,17.23,0,-14.4,{scale:.69})
  block(17.23,-14.4,.85,.86)
  lamp(2.04,0,-10.37)
  lamp(1.41,HILL_Y,-25.47)
  lamp(30.68,0,-14.3)

  // The east return uses a single continuous collider under the individual stones.
  addEastPaving(ground,b,home,lane)
  for(const t of [.028,.975]){
    const z=lerp(bottom,porch,t)
    drain(bend(t),climb(z),z,3.65,grade)
  }
  // A continuous handrail along the garden side follows the same bend as
  // the edge of the wet stone. Short collider spans leave the apex clear.
  const hand=[]
  for(let i=0;i<=12;i++){
    const t=.052+i*.075,z=lerp(bottom,porch,t),x=bend(t)-2.045,y=climb(z)
    box(x,y+.459,z,.067,.938,.068,rail)
    box(x,y+.111,z,.153,.188,.15,0x465353)
    if(hand.length){
      const [px,py,pz]=hand.at(-1)
      block((px+x)/2,(pz+z)/2,Math.abs(x-px)+.082,pz-z+.075,py-.92,1.34)
    }
    hand.push([x,y+.92,z])
    if(i%3===0){
      const light=lights[i/3]
      footlight(light.x-minX,light.y-.392,light.z)
      block(light.x-minX,light.z,.28,.28,y,.6)
    }
  }
  b.tube(hand,.053,7,{color:0x67432e,surface:'wood',capTop:true,capBottom:true})
  // The low path and the rising lane share an edge but diverge vertically.
  const fenceStart=bottom-.56
  block(33.02,fenceStart-3.3,.34,6.6,0,2.71)
  for(let j=0;j<6;j++){
    const z=fenceStart-j*1.1,h=climb(z-1.1)+.17
    box(33.02,h/2,z-.55,.37,h,1.11,stone)
    box(33.02,h+.39,z-.17,.084,.8,.087,rail)
  }
  b.tube([fenceStart,fenceStart-6.6].map(z=>[33.02,climb(z)+1.17,z]),.055,7,{color:rail,surface:'iron'})
  for(const side of [-1,1]){
    for(const [a,c,color] of [[1.835,1.94,0x292f31],[1.94,2.11,0x70685b],[2.11,5.5,0x354f33]]){
      b.grid(a>2?112:32,a>2?16:4,{color,surface:'paint',flip:side>0},(u,v,p)=>{
        p.z=lerp(bottom,porch,u)
        p.x=bend(u)+side*lerp(a,c,v)
        p.y=climb(p.z)+.024+(a>2 ? .29*sin(v*PI)*smoothstep(Math.min(u,1-u),0,.12) : 0)
        if(a>2)borderPlants.soil(p)
        else p.ao=.63+.09*cos(45*u+v)+.24*sin(PI*v)
      })
    }
    for(let i=0;i<6;i++){
      const t=(i+.52)/6,z=lerp(bottom,porch,t),x=bend(t)+side*3.21
      if(i%2===0)tree(x,climb(z),z,5.8+sin(i),408+i*5+side)
      else borderPlants.flowers(x-side*.52,z,side,.85,371+i+side)
      block(x,z,1.11,1.38,climb(z),1.54)
    }
  }
  box(44.52,HILL_Y/2,-18.32,7,HILL_Y,20.66,0x313330)
  block(44.52,-18.32,7,20.66,0,5.3)
  box(44.52,HILL_Y,-18.32,7,.145,20.66,moss)
  for(let j=0;j<5;j++){
    const z=-9.44-j*2.93
    borderPlants.ivy(z,(HILL_Y-climb(z))*.45,331+j)
  }
  for(let i=0;i<13;i++){
    const z=-9.47-i*1.48
    tree(44.48+1.64*cos(i*2),HILL_Y,z,5.82+1.35*sin(i),554+i)
    borderPlants.azalea(41.67,z,.97,581+i,HILL_Y+.04)
  }
  lamp(34.26,.02,-8.85)

  // The upper lane fans out into a forecourt, then disappears behind the wooded bend.
  for(const side of [-1,1]){
    // Round the ends of the two south beds into the terrace, clearing both landings.
    const border=x=>side<0?1:smoothstep(x,7,9.7)*smoothstep(15.1-x,0,2.2)+smoothstep(x,29.5,31.5)*smoothstep(35.6-x,0,2.8)
    function verge(x){
      const t=x/48,f=sin(PI*t),opening=smoothstep(x,0,7)*smoothstep(48-x,0,6)
      const width=lerp(HILL_ROAD/2,1.88,opening)+1.88*f**6
      const line=-40+f*5.5*opening
      if(side<0)return line-width-2.24*f**12
      return lerp(porch,Math.max(line+width,-34.16),border(x))
    }
    b.grid(80,10,{surface:'paint',color:moss,flip:side>0},(u,v,p)=>{
      const x=u*48,clear=border(x)
      p.x=x;p.z=lerp(verge(x),side>0?porch:-56,v)
      p.y=HILL_Y+.018+clear*sin(PI*v)*(.24+.084*sin(x*1.46))*(side>0?1:2.55)*smoothstep(x,0,1.7)
      p.color=sin(x*.74+v*4)>0?0x4e6d43:0x365338
      p.ao=.82+.14*sin(x*.87+v*12)
    })
    for(let i=0;i<80;i++){
      if(border((i+.5)*.6)<.08)continue
      b.grid(1,1,{color:i%3?0x605e58:0x57544f,surface:'paint'},(u,v,p)=>{
        p.x=(i+.018+.964*u)*.6
        p.z=verge(p.x)-side*.048-(v-.5)*.186
        p.y=HILL_Y+.038
      })
    }
  }
  for(let i=0;i<19;i++){
    const x=1.37+i*2.48,z=-46.83+3.34*sin(.18*i)+1.25*sin(3*i)
    const gap=x>14 && x<27
    tree(x,HILL_Y+.28,gap?z-3.3:z,(gap?4.1:6.5)+1.63*cos(i*2),491+i,true)
    if(i%3===0)tree(x+.84,HILL_Y,-52.38,8.2+.7*sin(i),714+i)
    buildGroundcover(b,x,HILL_Y+.22,-44.7+5.62*sin(PI*x/48)-.6*cos(i)-(gap?2.75:0),1.29,301+i)
  }
  for(const [x,z] of [[6,-41.92],[10,-40.57],[14,-39.69],[27.9,-39.3],[32.4,-39.24],[39.7,-41.5],[44.4,-43.57],
    [10,-30.53],[13,-30.71],[31,-30.37],[44.42,-32.7]]){
    tree(x,HILL_Y,z,5.9+cos(x),Math.round(x*28),true)
    shrub(x+.68,HILL_Y+.12,z+.64,1.08,Math.round(x*16))
    block(x+.42,z+.38,1.59,1.44,HILL_Y)
  }
  for(const [x,z,r] of [[8.84,-31.15,.69],[10.2,-33.05,.78],[11.42,-31.68,.94],[13.14,-32.26,.75],
    [30.93,-31.26,.72],[32.23,-32.37,.88],[33.52,-31.23,.77]]){
    buildGroundcover(b,x,HILL_Y+.16,z,r,Math.round(23*x))
    block(x,z,r*1.3,r*1.2,HILL_Y,.69)
  }
  for(const [x,z] of [[8.25,-39.86],[23.94,-37.76],[37.42,-39.79]])lamp(x,HILL_Y,z)
  b.finish()
  keyaki.finish()
  borderPlants.finish()
  finish()

  function groundHeightAt(x,z){
    const floor=interior.groundHeightAt(x,z)
    if(floor!==null)return floor
    const u=x-minX
    if(Math.abs(u-22)<4.22 && z> -29.82 && z<porch)return HILL_Y+.18
    for(const [l,r,a,c,y,end] of floors)if(u>=l && u<=r && z>=c && z<=a)return .005+level(z,a,c,y,end)
    return z< -17?HILL_Y+.005:.005
  }
  function canWalk(x,z,feet){
    const inside=interior.canWalk(x,z,feet)
    if(inside!==null)return inside
    const u=x-minX
    if(u>47.34 || z< -44.2 || (u<west && z>top && z<=bottom) || (z>bottom && u>41))return false
    if(blocks.some(([x0,z0,w,d,,h])=>h>.2 && Math.abs(u-x0)<w+RADIUS && Math.abs(z-z0)<d+RADIUS))return false
    return floors.some(([l,r,a,c])=>u>=l-RADIUS && u<=r && z>=c && z<=a+RADIUS)
  }
  function loadColliders(physics,scope){
    interior.loadColliders(physics,scope)
    for(const [l,r,a,c,y,end] of floors){
      if(y===end)addBoxCollider(physics,scope,minX+(l+r)/2,y-.245,(a+c)/2,(r-l)/2,.25,(a-c)/2)
      else addNorthSlopeCollider(physics,scope,minX+l,minX+r,a,y+.005,c,end+.005)
    }
    for(const [x,z,w,d,y,h] of blocks)addBoxCollider(physics,scope,minX+x,y+h/2,z,w,h/2,d)
  }
  return {roofs,ground,groundHeightAt,canWalk,loadColliders}
}
