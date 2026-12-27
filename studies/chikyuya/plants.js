import {T,tau,sides,cos,sin,sqrt,abs,at,rod,cyl,orb,turn,ring,around,layer,pick,rnd,tint,canvas,finish,put} from './draw.js'
import {blade,wood,walnut,iron,rock,ceramic} from './materials.js'
import {grade,road,bank} from './site.js'

function geometry(pts,indices,uv){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3))
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv.flat(),2))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}
const leaf=geometry([[0,0,0],[-.45,.12,.43],[0,.23,.45],[.44,.12,.43],[0,.05,1]],
  [0,1,2,0,2,3,1,4,2,2,4,3])
const sprig=geometry([[-.48,0,.24],[0,.14,0],[.48,0,.24],[-.48,-.048,.748],[0,.173,.51],[.48,-.048,.748],[0,-.14,1]],
  [0,4,1,0,3,4,3,6,4,4,6,5,4,5,2,1,4,2],
  [[0,.11],[.5,0],[1,.11],[0,.82],[.5,.51],[1,.82],[.5,1]])
function leaves(){
  return canvas(384,384,c=>{
    c.lineCap='round'
    function twig(x,y,angle,length,w,depth){
      const a=x+sin(angle)*length,b=y-cos(angle)*length
      c.strokeStyle='#675c40';c.lineWidth=w
      c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
      if(depth>0){
        for(const s of [-1,0,1])twig(a,b,angle+s*(.61+rnd()*.32),length*(s===0?.87:.669),w*.73,depth-1)
      }
      if(depth<2){
        for(let i=0;i<6;i++){
          const t=(i+1)/6,side=i%2?1:-1,u=angle+side*(.72+.49*rnd())
          const px=x+(a-x)*t,py=y+(b-y)*t,l=15+26*rnd()
          c.save();c.translate(px,py);c.rotate(u)
          c.fillStyle='hsl('+(54+33*rnd())+' '+(15+15*rnd())+'% '+(45+44*rnd())+'%)'
          c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-l*.44,-l*.39,-l*.16,-l*.87,0,-l)
          c.bezierCurveTo(l*.21,-l*.84,l*.43,-l*.4,0,0);c.fill()
          c.fillStyle='#f9f8d541';c.fillRect(-.7,-l*.83,1.37,l*.81);c.restore()
        }
      }
    }
    twig(191,382,-.045,105,5,3)
    twig(184,332,.84,84,4,2);twig(193,330,-.82,85,4,2)
  })
}
const sprites=[leaves(),leaves()]
const cluster=(color,which=0)=>finish('Sprays '+which,color,{map:sprites[which],alphaTest:.43,side:T.DoubleSide,roughness:.93})
const greens=[0x577331,0x789045,0x3f733e,0x646926,0x567737,0x899f45,0x3d6b41]
const bark=wood(0x655241)
function sprays(x,y,z,size,color,n){
  const mat=cluster(color,rnd()>.5?1:0)
  for(let j=0;j<n;j++){
    const a=j*2.3999,rot=(rnd()-.58)*2.53,dx=.21*size
    put(sprig,x+.11*size*sin(a),y+(rnd()-.5)*dx,z+.11*size*cos(a),size*(.85+.47*rnd()),size,size*(.76+.61*rnd()),tint(mat,.65+.72*rnd()),[rot,a,rnd()-.5,'YXZ'])
  }
}
export function tree(x,y,z,h,colors=greens,spread=.42){
  const K=h/7
  at(x,y,z,rnd()*tau,()=>{
    const x1=rnd()*.42-.2,z1=rnd()*.35
    const a=[0,-.26,0],b=[x1,1.58,z1],c=[-.029,3.32,.11]
    rod(a,b,.253,bark,.164,11);rod(b,c,.178,bark,.126,11)
    for(let i=0;i<10;i++){
      const angle=i*2.399963
      rod([sin(angle)*.48,-.149,cos(angle)*.48],[0,.42,0],.115,bark,.093)
      const p=i/10,r=spread*7*(.86+.26*rnd())*(1-p*.57),v=3.37+2.82*p+(rnd()-.5)*.467
      const dx=sin(angle),dz=cos(angle)
      const q=[r*.478*dx,v-1.086,r*.478*dz],top=[r*.845*dx,v,r*.845*dz]
      rod(i<4?b:c,q,.089,bark,.054)
      rod(q,top,.062,bark,.022)
      for(let j=0;j<6;j++){
        const u=j*2.399963+angle,dist=.43+rnd()*.625
        const pos=[top[0]+dist*sin(u),v+.83*(rnd()-.46),top[2]+dist*cos(u)]
        const color=pick(colors)
        rod(j<2?q:top,pos,.026,bark,.008,6)
        sprays(...pos,.805+rnd()*.539,color,8)
        if(j%2===0)sprays(pos[0]*.82,pos[1]+.219,pos[2]*.82,.96,pick(colors),7)
      }
    }
    sprays(0,6.45,0,1.09,pick(colors),13)
  },K)
}
const iris=[0xb6b3ec,0x8ca7d3,0xb6cadc,0x887cbe,0xe9a4ba,0xe7e2cc]
export function flower(x,y,z,r,color,petals=5){
  const turn=rnd()*6
  for(let i=0;i<petals;i++){
    const a=turn+i*tau/petals
    put(leaf,x,y,z,r*.95,r*.91,r,tint(blade(color),.86+.19*rnd()),[-.62,a,.19,'YXZ'])
  }
  orb(x,y+r*.21,z,r*.169,r*.207,r*.169,0xf4bf54,undefined,true)
}
function bush(x,y,z,size,flowers=false){
  const color=pick([0x568046,0x75903e,0x4b7736,0x448247,0x82953a])
  sprays(x,y+size*.38,z,size*.95,color,9)
  for(let i=0;i<4;i++){
    const a=i*2.3996
    const px=x+.39*size*sin(a),py=y+size*(.467+.16*rnd()),pz=z+.39*size*cos(a)
    sprays(px,py,pz,.559*size,color,4)
  }
  if(flowers){
    const petal=pick(iris)
    for(let j=0;j<6;j++){
      const a=j*2.4,b=x+.482*sin(a)*size,c=z+.452*cos(a)*size,v=y+(.597+rnd()*.42)*size
      for(let k=0;k<19;k++){
        const an=k*2.4,d=sqrt(k/19)
        flower(b+d*.126*size*sin(an),v+.117*(1-d*d)*size,c+d*.126*size*cos(an),size*(.039+rnd()*.013),petal,4)
      }
      for(let k=0;k<7;k++)put(leaf,b,v-.16*size,c,size*.15,size*.153,size*.315,blade(pick(greens)),[.225,k*2.4,.07,'YXZ'])
    }
  }
}
export function foliage(){
  layer('Trees',()=>{
    const trees=[
      [-9.52,3.38,7.29],[-8.53,-.46,6.65],[-9.592,-3.764,8.08],[-10.49,-7.34,6.5],
      [9.479,2.74,7.82],[10.45,-1.527,7.16],[9.31,-5.646,7.82],[10.47,-8.33,5.38]
    ]
    for(const [x,z,h] of trees)tree(x,grade(x,z)-.146,z,h,
      pick([[0x73923b,0x9aa44d,0x647d35,0x8dad52],[0x467851,0x739855,0x628b38,0x83af73],[0x699048,0x6c8644,0x70863d,0xa0ae64]]))
  })
  layer('Garden',()=>{
    for(let i=0;i<112;i++){
      const s=pick(sides)
      let x=s*(4.78+rnd()*6.58),z=4.112-rnd()*11.57
      if(x>5.31&&x<7.95)x+=2.69
      if(x<-4&&x>-7.03&&z<-3.06)x-=2.36
      const scale=.436+rnd()*.543
      bush(x,grade(x,z)-.136,z,scale,i%6===1&&Math.abs(x)<9.5)
    }
    for(let i=-14;i<=14;i++){
      const x=i*.761,z=-10.993+rnd()*.752
      bush(x,bank-.103,z,.43+rnd()*.424,i%5===0)
      if(i<10&&i>-11)bush(x,bank-.128,-7.182,.367+.38*rnd(),i%4===0)
    }
    for(const x of [-10,-8.88,9.1,10.338,11.02])bush(x,-.13,4.04,1.201,true)
    for(let i=0;i<30;i++){
      const a=rnd()*1.66-.83,d=5.6-rnd()*.89
      const x=1.16+sin(a)*d,z=15.965-cos(a)*d
      if(z<12.25)bush(x,road+.041,z,.248+rnd()*.281,i%4===0)
    }
    for(let i=0;i<1746;i++){
      let x=(rnd()-.5)*22.53,z=4.29-rnd()*15.927
      if(abs(x)<4.36&&z>-6.74||x>5.54&&x<7.713||z<-7.63&&z>-9.52)continue
      const y=grade(x,z)-.104,size=.063+.36*rnd()
      if(i%11===1)orb(x,y,z,size,.62*size,.728*size,tint(rock(0x948c78),.75+rnd()*.39),[.22,rnd()*4,.11],true)
      for(let k=0;k<7;k++)put(leaf,x,y,z,.033+size*.11,.2,size*(.59+.86*rnd()),blade(pick(greens)),[-.77-rnd()*.769,k*2.4,.31,'YXZ'])
    }
  })
}
export function pot(x,y,z,r,flowers=0,barrel=false){
  at(x,y,z,0,()=>{
    const c=barrel?wood(0xbc854d):pick([ceramic(0xb75b37),ceramic(0x45685b),ceramic(0xf5db9f)])
    turn(0,0,0,[[.003,0],[.74,0],[.88,.127],[1,.83],[.92,1.38],[.93,1.545],[.84,1.548],[.82,1.285]],c)
    for(const yy of [.279,1.251,1.537])ring(0,yy,0,.927,.041,barrel?iron:c)
    if(barrel)around(17,a=>rod([.88*sin(a),.12,.88*cos(a)],[.942*sin(a),1.518,.942*cos(a)],.017,walnut))
    cyl(0,1.43,0,.899,.056,0x37291f)
    for(let i=0;i<42;i++){
      const a=i*2.399,dx=sin(a)*.58,dz=cos(a)*.58,h=1.692+rnd()*.89
      rod([0,1.41,0],[dx,h,dz],.018,0x466a31,.009,5)
      put(leaf,dx*.88,h-.337,dz*.88,.58,.667,.86* (1+rnd()),blade(pick(greens)),[rnd()-.79,a,.29,'YXZ'])
      if(flowers&&i%2)flower(dx*1.345,h+.48,dz*1.345,.268+rnd()*.17,Array.isArray(flowers)?pick(flowers):flowers)
    }
  },r)
}
