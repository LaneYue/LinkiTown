import * as T from 'three'
import {PI,wood,stucco,metal,silk,lit,slate,paper,water,leaf,oak,brass,ink,cedar,cream} from './atelier.js'
import {sprig} from './life.js'

const blade=new T.BufferGeometry()
blade.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.19,.12,.43,0,.2,.55,.19,.12,.43,0,.13,1],3))
blade.setIndex([0,2,1,0,3,2,1,2,4,2,3,4])
blade.computeVertexNormals()
function shrub(s,g,x,y,z,size,palette,count=42){
  for(let i=0;i<count;i++){
    const a=i*2.3999,k=size*(.43+.57*s.rand())
    s.part(g,blade,x,y,z,k,k,k,s.pick(palette),leaf,[-1.3+1.47*i/count,a,.23])
  }
}
function tree(s,g,x,y,z,height,palette,spread){
  const {rand,pick,line,part}=s
  function branch(o,a,h,r,depth){
    const w=spread*(.13+rand()*.29),tip=[
      Math.max(-5.71,Math.min(5.686,o[0]+w*Math.cos(a))),
      o[1]+h*(.69+.39*rand()),Math.max(-5.734,Math.min(2.14,o[2]+w*.57*Math.sin(a)))]
    line(g,o,tip,r,pick([0x43322d,0x675041,0x443329]),wood,r*.56,7)
    if(depth>0){
      for(let i=0;i<3;i++)branch(tip,a+i*2.094+rand(),h*(.47+rand()*.26),r*.56,depth-1)
    }else for(let j=0;j<10;j++){
      const theta=2.3999*j,d=.077+rand()*.117
      const xx=tip[0]+Math.cos(theta)*d*.436,zz=tip[2]+Math.sin(theta)*d*.56
      for(let k=-1;k<=1;k++)part(g,blade,xx,tip[1]+rand()*.042,zz,d*1.067,d*.64,d*(1-.16*Math.abs(k)),pick(palette),leaf,[rand()*.95-.32,theta+k*.645,.21])
    }
  }
  for(let i=0;i<3;i++)branch([x,y,z],i*2.05,height*(.35+i*.044),.048,3)
}

function lantern(s,g,x,y,z,k){
  const {box:B,cyl:C,group,ball}=s
  const lamp=group(g,x,y,z)
  lamp.scale.setScalar(k)
  B(lamp,0,.034,0,.327,.065,.327,ink,metal)
  B(lamp,0,.359,0,.231,.59,.231,0xffc673,lit)
  for(let i of [-1,1])for(let j of [-1,1])B(lamp,.124*i,.352,.124*j,.027,.61,.027,0x49372a)
  for(let i=0;i<=4;i++)B(lamp,0,.066+i*.146,0,.278,.016,.278,0x3e3026)
  B(lamp,0,.668,0,.332,.051,.33,ink,metal)
  B(lamp,0,.71,0,.281,.049,.28,ink,metal)
}

export function garden(s){
  const {garden:g,ground:f,upper:u,box:B,cyl:C,line,ball,ring,lathe,block,group,pick,rand,action,say,state,animate,uniforms}=s
  const moss=[0x485833,0x5a7b35,0x76904a,0x335934,0x7e9639], acer=[0xb84820,0x8e281c,0xc95712,0x963922,0xd98625]
  // A narrow rain garden, lanterns and stone threshold all stay behind the street boundary.
  B(g,0,.039,1.83,9.619,.077,1.276,0x514949,slate)
  for(let i=-1;i<=1;i++)for(let j=0;j<4;j++)B(g,.562*i,.104,1.305+j*.329,.555,.073,.324,pick([0x777776,0x636661,0x838384]),slate,0,.007)
  for(let a of [-1,1]){
    if(s.cuboid)s.cuboid(a*3.096,.196,1.823,4.1,.392,1.039)
    else block(a*3.096,1.823,4.1,1.039)
    for(let i=0;i<3;i++)B(g,a*2.975,.138,1.45+.328*i,3.818,.098,.309,0x533932)
    for(let i=0;i<18;i++)B(g,a*(1.025+.225*i),.145,2.327,.22,.185,.21,pick([0x5d605f,0x686660,0x43474b]),slate)
    for(let j=0;j<22;j++){
      const x=a*(1.187+rand()*3.54),z=1.63+rand()*.451
      ball(g,x,.211,z,.128+rand()*.127,.084+rand()*.085,.122+rand()*.083,pick([0x3b4836,0x626455,0x787565]),slate,[.12,rand(),.21])
      shrub(s,g,x,.241,z,.18+rand()*.195,moss,19)
    }
    for(let i=0;i<44;i++){
      const x=a*(1.981+i*.055)
      for(let j=0;j<4;j++){
        const p=j*.25,q=p+.25
        line(g,[x,.253+.36*p,1.668-.298*p*p],[x,.253+.36*q,1.668-.298*q*q],.0098,oak,wood,.0097,6)
      }
    }
    B(g,a*3.16,.61,1.358,2.451,.035,.034,0x42302a)
    B(g,a*3.16,.272,1.657,2.451,.043,.055,0x42302a)
  }
  lantern(s,g,3.446,.267,1.913,.966)
  lantern(s,g,-1.166,1.52,1.527,.811)
  B(g,-1.166,1.852,1.328,.066,.371,.319,ink,metal)
  // A letter from the coast, tucked under the rain hood of the mailbox.
  const post=group(g,1.379,1.356,1.46)
  post.rotation.x=-.24
  B(post,0,-.043,.016,.192,.123,.01,0xe5d7b6,silk,0,.004)
  B(post,.066,-.032,.023,.036,.047,.002,0x355963,silk)
  for(let j=0;j<3;j++)B(post,-.03,-.043-j*.012,.024,.079,.003,.002,ink)
  action(post,'查看明信片',()=>say('「雨庭收。镰仓的绣球花开了，又想起去年那趟海边的电车。」'))
  B(g,1.379,1.305,1.339,.587,.348,.22,0x733225,metal,0,.031)
  B(g,1.379,1.368,1.459,.468,.054,.018,ink,metal)
  B(g,1.379,1.406,1.483,.505,.039,.096,brass,metal)
  B(g,1.379,1.782,1.221,.45,.253,.065,oak)
  // Inlaid name plate, 雨 and 庭, drawn with fine metal strokes.
  const strokes=[
    [[1,1,9,1],[5,1,5,9],[1,3,9,3],[1,3,1,9],[9,3,9,9],[9,9,8,9],[2,4,4,5],[6,4,8,5],[2,6,4,7],[6,6,8,7]],
    [[5,0,6,1],[1,2,10,2],[1,2,1,7],[1,7,0,9],[3,3,2,5],[2,5,4,5],[4,5,2,9],[2,6,5,9],[5,9,10,9],[5,4,9,3],[7,4,7,8],[5,6,9,6],[5,8,9,8]]
  ]
  strokes.forEach((lines,i)=>lines.forEach(([a,b,c,d])=>line(g,[1.187+i*.201+a*.017,1.863-b*.018,1.26],[1.187+i*.201+c*.017,1.863-d*.018,1.26],.0061,ink,wood)))
  tree(s,g,-4.306,.223,1.795,1.984,acer,.907)
  tree(s,g,4.751,.195,1.872,2.006,moss,.594)
  // Copper rain chain from the street gutter into a stone catch basin.
  const chain=group(g,-3.638,0,2.175)
  for(let j=0;j<34;j++)ring(chain,0,.43+j*.067,0,.044,.005,0x876746,metal,[0,(j%2)*PI/2,0])
  lathe(chain,0,.183,0,[[0,0],[.128,.007],[.16,.143],[.151,.187],[.124,.186],[.104,.093],[0,.08]],0x605e59,slate)
  C(chain,0,.159,0,.118,.008,0x557c81,water)
  const drip=group(chain,0,1.85,0)
  ball(drip,0,0,0,.009,.034,.009,0xb8ddf4,water,0,.71)
  animate(({time})=>{drip.position.y=2.688-2.317*(time*1.25%1)**1.53})
  // Side fences and a rear strip visible through both floors.
  for(let a of [-1,1]){
    B(g,5.813*a,.92,-2.325,.086,1.79,6.89,cedar)
    for(let i=0;i<47;i++)B(g,5.773*a,.955,-5.646+.145*i,.084,1.767,.135,0x523832)
    block(5.792*a,-2.325,.117,6.88)
    for(let i=0;i<9;i++){
      const z=-5.158+i*.721
      ball(g,a*5.364,.159,z,.361,.15,.365,0x454737,slate)
      shrub(s,g,5.364*a,.188,z,.421,moss,21)
    }
  }
  // Stone plinth and shingled cap keep the cedar boards clear of standing water.
  for(let i=0;i<77;i++)B(g,-5.717+i*.15,1.614,-5.916,.145,2.391,.057,pick([0x744d38,0x684332,0x79553b]))
  B(g,0,.215,-5.907,11.642,.426,.093,0x363839,slate)
  for(let i=0;i<20;i++){
    B(g,-5.529+i*.582,.219,-5.95,.571,.402,.083,i%3?0x636260:0x55595a,slate)
  }
  for(let i=0;i<=8;i++)B(g,(i-4)*1.439,1.588,-5.928,.117,2.431,.126,0x3c2b24)
  for(const y of [.455,1.359,2.502,2.79])B(g,0,y,-5.948,11.632,.087,.079,0x493328)
  B(g,0,2.883,-5.834,11.772,.076,.297,0x373f4e,slate,[-.177,0,0])
  for(let j=-24;j<=24;j++)line(g,[j*.24,2.901,-5.961],[j*.24,2.958,-5.692],.039,0x586277,slate,.039,8)
  for(let j=0;j<3;j++)B(g,0,.236+1.276*j,-5.875,11.695,.083,.079,0x362924)
  block(0,-5.923,11.647,.077)
  B(g,-.43,.082,-5.581,2.345,.157,.5,0x514d3c,slate)
  for(let i=0;i<11;i++){
    const x=-1.45+.229*i
    ball(g,x,.197,-5.616,.129,.147,.162,pick(moss),slate)
    shrub(s,g,x,.235,-5.598,.261,moss)
  }
  lantern(s,g,-.874,.287,-5.58,.677)
  tree(s,g,-.375,.219,-5.542,1.643,acer,.38)
  tree(s,g,.176,.219,-5.597,3.966,moss,.876)
  tree(s,g,-1.369,.219,-5.621,4.252,acer,.818)
  // Over-door wind bell with a paper tanzaku.
  const chime=group(g,.767,2.618,1.905)
  line(chime,[0,.169,0],[0,-.094,0],.002,brass)
  C(chime,0,-.159,0,.076,.13,0x5a8174,metal,.039)
  line(chime,[0,-.216,0],[0,-.317,0],.003,ink)
  B(chime,0,-.423,0,.063,.227,.005,0xadc7bb,silk)
  action(chime,'摇响风铃',()=>{state.wind=4;say('叮——檐下的风铃轻轻晃动。')})
  animate(({time,dt})=>{state.wind=Math.max(0,(state.wind||0)-dt);chime.rotation.z=.051*Math.sin(time*1.81)+state.wind*.129*Math.sin(time*7.9)})
  // Raincoats, shoes and a pair of folded umbrellas.
  for(let i=0;i<2;i++){
    const x=-1.478+.176*i
    C(g,x,.622,1.634,.025,.819,i?0x3e5c61:0x8d3526,silk,.085)
    line(g,[x,.851,1.634],[x,1.157,1.634],.011,brass)
    ring(g,x+.042,1.149,1.634,.041,.011,brass,metal,[0,0,0])
  }
  C(g,-1.371,.417,1.634,.213,.447,0x324446,metal,.206)
  for(let j=0;j<2;j++){
    const x=-.677+.173*j
    ball(f,x,.203,.271,.071,.041,.143,0x292938,silk)
    ball(f,x,.242,.216,.069,.044,.081,0x964733,silk)
  }
  // Shelf beneath the kitchen cupboards and a rail of utensils.
  for(let i=0;i<6;i++){
    const x=-3.932+i*.152
    C(f,x,1.827,-5.003,.051,.156,pick([0x566d4b,0x894428,0xa56a3c,cream]),0)
    C(f,x,1.911,-5.003,.053,.019,cedar,wood)
    C(f,x,1.815,-5.003,.052,.049,cream,silk)
  }
  B(f,-3.557,1.731,-5.016,1.032,.046,.251,oak)
  line(f,[-3.099,1.862,-5.033],[-2.44,1.862,-5.033],.012,brass)
  for(let i=0;i<4;i++){
    const x=-3.02+i*.16
    ring(f,x,1.826,-5.034,.038,.004,brass,metal,[0,PI/2,0])
    line(f,[x,1.798,-5.019],[x,1.526,-4.981],.012,oak,wood)
    if(i%2)B(f,x,1.495,-4.984,.076,.123,.015,0x6e7776,metal,0,.007)
    else ball(f,x,1.489,-4.981,.043,.067,.022,0x9aa19e,metal)
  }
  B(f,-2.755,.761,-4.402,.322,.025,.042,brass,metal)
  B(f,-2.769,.616,-4.374,.248,.333,.023,0xf2e0b7,silk,0,.009)
  for(let i=0;i<4;i++)B(f,-2.769,.476+.012*i,-4.361,.246,.005,.002,0x34566d,silk)
  sprig(s,f,-1.573,1.043,-4.933,.784)
  // Reading lamp and clock.
  line(f,[4.134,.14,.574],[4.134,1.612,.574],.019,brass)
  C(f,4.134,1.593,.574,.251,.329,0xffca8a,paper,.182)
  C(f,4.134,.187,.574,.216,.059,ink,metal)
  const clock=group(f,-4.698,1.821,-3.004)
  clock.rotation.y=PI/2
  C(clock,0,0,0,.269,.071,cedar,wood,.269,[PI/2,0,0],48)
  C(clock,0,0,.041,.236,.015,cream,0,.236,[PI/2,0,0],48)
  for(let i=0;i<12;i++){
    const a=i*PI/6
    B(clock,.204*Math.sin(a),.204*Math.cos(a),.055,.011,.032,.005,ink,0,[0,0,-a])
  }
  for(let i=0;i<3;i++){
    const hand=group(clock,0,0,.062+i*.005),l=[.111,.165,.201][i]
    B(hand,0,l*.469,0,i===2?.005:.014,l,.006,i===2?0xbf432a:ink,metal)
    animate(({time})=>hand.rotation.z=-(time+75600)*PI*2/[43200,3600,60][i])
  }
}
