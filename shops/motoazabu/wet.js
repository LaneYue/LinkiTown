// Coordinates are local to the dwelling. Static details share the architectural batches.
export function wetRooms({T,b,round,cyl,beam,shape,tube,hit,lamp,hide}){
  const ivory=0xd5d1c7,metal=0x988875,ink=0x383d3b,wood=0xa97951,stone=0xbeb7ab
  function tiles(x0,x1,z0,z1,y){
    const n=Math.ceil((x1-x0)/.48),m=Math.ceil((z1-z0)/.48)
    const w=(x1-x0)/n,d=(z1-z0)/m
    for(let i=0;i<n;i++)for(let j=0;j<m;j++)
      b(x0+(i+.5)*w,y-.004,z0+(j+.5)*d,w-.005,.01,d-.005,[0xbdb7ac,0xc3bcb0,0xbcb4ab][(i+j*2)%3],0,'stone')
    for(const x of [x0,x1])b(x,y+.052,(z0+z1)/2,.03,.104,z1-z0,stone)
  }
  function vessel(x,y,z,w,d,profile,c=ivory){
    const g=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),36)
    g.scale(w,1,d);shape(g,x,y,z,c,0,'ceramic')
  }
  function toilet(x,y,z,s){
    // Slim tank, concealed trapway, ceramic lip, open seat and a raised lid.
    const back=z-s*.297
    hit(x,y+.252,z,.48,.50,.74,true)
    round(x,y+.32,back,.46,.623,.177,.045,ivory,'ceramic')
    round(x,y+.642,back,.472,.035,.186,.016,ivory,'ceramic')
    cyl(x+.132,y+.667,back,.034,.013,metal,'metal')
    vessel(x,y,z,.219,.312,[[.001,.003],[.69,.003],[.696,.041],[.666,.16],[.745,.218],[.927,.268],[.989,.366],[1,.388],[.961,.401],[.80,.399],[.746,.372],[.6,.26],[.39,.211],[.067,.2],[0,.20]])
    vessel(x,y,z,.221,.317,[[.777,.405],[.959,.404],[.985,.414],[.997,.438],[.961,.451],[.762,.451],[.703,.434],[.724,.418],[.777,.405]],ivory)
    vessel(x,y+.221,z,.104,.141,[[0,0],[.88,0],[1,.012],[.01,.012]],0x88aead)
    round(x,y+.436,z-.252*s,.443,.087,.137,.038,ivory,'ceramic')
    // Hinged cover and its stops are assembled separately in life.js.
    for(let k of [-1,1]){
      beam([x+k*.157,y+.465,z-.173*s],[x+k*.089,y+.465,z-.173*s],.018,metal,'metal')

    }
    round(x+.249,y+.444,z,.085,.042,.234,.018,ivory,'ceramic')
    for(let j=0;j<4;j++)cyl(x+.249,y+.468,z-.078+j*.046,.012,.007,[0x98afbf,0x609598,0xc69779,ink][j])
    // Side-mounted roll, control panel and bent brass bracket.
    const a=x-.445,p=z+s*.413
    b(a,y+.726,p,.038,.139,.203,wood)
    beam([a,y+.745,p],[a+.094,y+.745,p],.012,metal,'metal')
    beam([a+.093,y+.731,p-.079],[a+.093,y+.731,p+.079],.015,metal,'metal')
    shape(new T.CylinderGeometry(.069,.069,.129,20).rotateX(Math.PI/2),a+.092,y+.718,p,ivory,0,'roll')
    // The moving sheet is attached to this roll in life.js.
    b(a+.102,y+.817,p,.198,.014,.205,metal)
    round(a+.018,y+1.018,p,.039,.135,.249,.012,ivory,'ceramic')
    for(let j=0;j<5;j++)b(a+.041,y+1.017,p-.086+j*.043,.008,.043,.029,j===0?0x865742:0x555b57)
    // Timber wainscot supports the back fittings.
    b(x,y+.592,z-s*.405,.907,1.189,.047,wood)
    for(let j=0;j<12;j++)b(x-.418+j*.076,y+.596,z-s*.373,.021,1.16,.023,0xc9a478)
    b(x,y+1.211,z-s*.363,.955,.041,.171,wood)
    lamp(x,y+1.186,z-s*.292,.876,.017,.017)
    cyl(x-.288,y+1.312,z-s*.356,.047,.154,0x484b3e,'ceramic')
    for(let k=-2;k<=2;k++)beam([x-.288,y+1.356,z-s*.356],[x-.288+k*.038,y+1.55-.02*k*k,z-s*.337],.003,0x514638)
  }
  function basin(x,y,z,s){
    vessel(x,y,z,.271,.185,[[0,0],[.71,0],[.922,.038],[.99,.117],[1,.14],[.945,.14],[.907,.111],[.863,.068],[.53,.029],[0,.022]])
    cyl(x,y+.025,z,.026,.008,metal,'metal')
    const t=z-s*.208
    tube([[x,y,t],[x,y+.252,t],[x,y+.295,t+s*.032],[x,y+.295,z-s*.051],[x,y+.248,z-s*.046]],.014,metal)
    cyl(x,y+.038,t,.026,.076,metal,'metal')
    beam([x,y+.07,t],[x+.066,y+.108,t],.01,metal,'metal')
    cyl(x-.31,y+.076,z-.058*s,.038,.149,0x97684a,'ceramic')
    cyl(x-.31,y+.174,z-.058*s,.014,.053,ink)
    b(x-.288,y+.204,z-.058*s,.066,.012,.015,ink)
  }
  function mirror(x,y,z,w,switched=false){
    round(x,y,z,w,1.06,.065,.03,metal,'metal')
    b(x,y,z,w-.056,1.003,.075,0x889b99,0,'metal')
    for(let k=0;k<Math.round(w/.92);k++){
      const u=x-w/2+.1+.091*k
      b(u,y,z,.012,.96,.078,0x99aeaa)
    }
    for(let i of [-1,1]){if(switched)hide(()=>lamp(x,y+.544*i,z,w,.023,.079));else lamp(x,y+.544*i,z,w,.023,.079)}
  }
  function shower(x,y,z){
    cyl(x,y+1.45,z,.016,1.37,metal,'metal')
    beam([x,y+2.121,z],[x,y+2.121,z+.33],.017,metal,'metal')
    cyl(x,y+2.084,z+.33,.119,.044,metal,'metal')
    cyl(x,y+2.058,z+.33,.108,.013,ink)
    beam([x-.139,y+.911,z],[x+.139,y+.911,z],.032,metal,'metal')
    tube([[x-.098,y+.908,z],[x-.072,y+.47,z+.06],[x+.151,y+.426,z+.073],[x+.154,y+1.371,z+.045]],.009,metal)
    beam([x+.154,y+1.33,z+.04],[x+.158,y+1.572,z+.11],.023,metal,'metal')
    round(x+.156,y+1.612,z+.123,.064,.124,.042,.018,metal,'metal')
  }
  function towelRail(x,y,z){
    for(const k of [-1,1])cyl(x+k*.242,y,z,.014,1.286,metal,'metal')
    for(let j=0;j<9;j++)beam([x-.246,y-.54+j*.135,z],[x+.246,y-.54+j*.135,z],.012,metal,'metal')
    round(x,y-.13,z+.033,.379,.551,.05,.018,0xbcb8a2,'cloth')
    for(let j=0;j<4;j++)b(x,y-.363+j*.019,z+.061,.365,.007,.008,0x747868)
  }
  function bottles(x,y,z){
    for(let i=0;i<3;i++){
      const a=x+i*.112,h=.137+i*.029
      cyl(a,y+h/2,z,.041,h,[0x8a562f,0xd1cbba,0x566559][i],'ceramic')
      cyl(a,y+h*.55,z,.042,.059,0xe5dac0,'cloth')
      cyl(a,y+h+.016,z,.017,.038,ink,'metal')
      b(a+.018,y+h+.038,z,.061,.009,.013,ink)
    }
  }
  // Downstairs guest WC, facing the lit vanity.
  tiles(-2.36,-.82,-4.01,-1.948,.089)
  toilet(-1.872,.089,-3.565,1)
  for(let k=0;k<2;k++)b(-1.774,.495+k*.212,-2.445,.921,.009,.012,0x6b4b35)
  b(-1.774,.67,-2.457,.375,.017,.038,metal)
  b(-1.325,.096,-2.56,.907,.009,.46,0xa99978,0,'rug')
  for(let j=0;j<3;j++)b(-1.693+j*.019,.102,-2.56,.008,.002,.446,0x725b42)
  hit(-1.774,.498,-2.208,1.119,.825,.485)
  round(-1.774,.578,-2.208,1.119,.493,.463,.033,wood,'wood')
  b(-1.774,.84,-2.208,1.143,.054,.49,stone,0,'stone')
  basin(-1.747,.867,-2.223,-1);mirror(-1.755,1.674,-1.996,1.086)
  lamp(-1.77,.316,-2.28,.929,.015,.037)
  b(-1.599,1.985,-3.985,.663,.844,.055,wood)
  b(-1.599,1.985,-3.952,.614,.789,.021,0xe4d7b8)
  shape(new T.CircleGeometry(.148,40),-1.61,2.041,-3.936,0xb65b39)
  for(let i=0;i<4;i++)b(-1.59,1.693+i*.047,-3.932,.372-i*.041,.013,.009,0x4e5a4b)
  b(-2.329,1.216,-2.528,.115,.032,.31,metal)
  round(-2.267,1.051,-2.529,.05,.339,.228,.023,0x94a698,'cloth')
  // Garden wing. Two basins and a recessed tub with a hand shower.
  tiles(18.135,21.243,-5.441,.248,.094)
  for(const x of [19,20.35])basin(x,.962,-4.99,1)
  mirror(19.69,1.799,-5.368,2.848,true)
  for(let i=0;i<4;i++)b(18.605+i*.717,.522,-4.638,.008,.832,.021,0x675449)
  b(19.68,.559,-4.632,2.86,.009,.015,0x675449)
  toilet(18.653,.094,-.193,-1)
  hit(20.61,.365,-.988,1.107,.56,1.968,true)
  vessel(20.618,.094,-1.008,.56,1.034,[[0,.01],[.81,.01],[.936,.26],[1,.539],[.99,.57],[.88,.57],[.806,.181],[.71,.108],[0,.108]])

  // Translucent privacy backing sits inside the street screen.
  b(19.695,1.757,.218,3.132,2.346,.037,0xb3c0bb,0,'stone')
  for(let j=0;j<28;j++)b(18.182+j*.112,1.762,.189,.019,2.354,.018,0xd7cdbc)
  for(let z of [-2.18,-1.637,.15])b(21.223,1.37,z,.028,2.53,.012,0x7a7d76)
  for(let i=0;i<6;i++)b(21.22,.498+i*.42,-1.035,.029,.008,2.29,0x7a7d76)
  for(let y of [.893,1.425]){
    b(20.838,y,-2.141,.711,.031,.248,wood)
    bottles(20.842,y+.018,-2.123)
  }
  towelRail(18.638,1.36,-2.223)
  b(19.609,.106,-1.023,.554,.018,.958,0xa89e88,0,'rug')
  for(let j=0;j<3;j++)b(19.609,.117,-1.371+j*.039,.54,.003,.012,0x745e46)
  // A floor-mounted bath filler curves over the end of the tub.
  tube([[20.357,.086,-2.099],[20.357,.849,-2.099],[20.357,.906,-2.07],[20.357,.921,-1.777],[20.357,.856,-1.729]],.023,metal)
  cyl(20.357,.28,-2.099,.039,.38,metal)
  beam([20.357,.781,-2.099],[20.236,.781,-2.099],.016,metal,'metal')
  cyl(20.598,.205,-.54,.044,.01,metal)
  lamp(20.615,2.781,-2.211,1.081,.034,.06)
  b(20.615,2.821,-2.215,1.09,.04,.099,metal)
  shower(20.626,.094,-2.223)
  // Preserve seeded UV draws after removing the splash screen.
  hide(()=>{
  b(19.908,1.086,-.707,.021,1.982,1.859,0xb6cfd0,0,'glass')
  for(let z of [-1.637,.216])b(19.91,1.077,z,.036,1.982,.033,metal)
  })
  // Joinery in the laundry niche, both machines face the centre aisle.
  b(20.816,1.043,-3.445,.87,.064,1.736,wood)
  for(let z of [-3.86,-3.03]){
    hit(20.83,.551,z,.8,.931,.79,true)
    hide(()=>{
    round(20.83,.551,z,.8,.931,.791,.039,ivory,'ceramic')
    const disc=(x,y,r,d,c)=>shape(new T.CylinderGeometry(r,r,d,36).rotateZ(Math.PI/2),x,y,z,c,0,'metal')
    disc(20.412,.503,.296,.036,metal)
    disc(20.386,.503,.274,.035,ink)
    disc(20.365,.503,.232,.022,0x55676f)
    disc(20.351,.503,.205,.009,0x253039)
    b(20.418,.904,z,.041,.127,.677,0x796c5d)
    b(20.39,.903,z+.112,.023,.079,.241,ink)
    shape(new T.CylinderGeometry(.042,.042,.046,22).rotateZ(Math.PI/2),20.385,.899,z-.192,ivory)
    b(20.35,.527,z+.259,.028,.119,.026,metal)
    b(20.416,.167,z,.04,.043,.674,stone)
    })
  }
  for(let i=0;i<3;i++)round(20.811,1.113+i*.089,-3.13,.506,.085,.41,.032,i===1?0xa3ab92:ivory,'cloth')
  for(let i=0;i<2;i++){
    const z=-4.021+i*.186
    round(20.82,1.237,z,.169,.31,.144,.034,i===0?ivory:0x90a4a1,'ceramic')
    cyl(20.82,1.418,z,.044,.052,metal)
    b(20.73,1.241,z,.013,.096,.097,0xa37a55)
  }
  b(21.044,1.848,-3.45,.431,.054,1.676,wood)
  lamp(20.889,1.804,-3.45,.036,.019,1.559)
  for(let j=0;j<3;j++){
    const z=-3.975+j*.526
    round(21.032,2.051,z,.37,.341,.477,.018,0xa68460,'rug')
    b(20.839,2.055,z,.009,.073,.146,ink)
    for(let k=0;k<4;k++)b(20.843,1.91+k*.076,z,.008,.013,.461,wood)
  }
  // Upstairs WC and screened shower. The vanity faces the aisle.
  // Upper oak boards are supplied by the common finish at the wet-room elevation.
  toilet(-1.57,3.336,.40,-1)
  hit(-1.819,3.751,-1.447,.447,.85,.948)
  round(-1.819,3.886,-1.447,.443,.48,.932,.023,wood,'wood')
  b(-1.814,4.137,-1.447,.47,.048,.951,stone)
  vessel(-1.793,4.164,-1.44,.168,.276,[[0,0],[.79,0],[1,.121],[.93,.127],[.8,.059],[0,.018]])
  tube([[-1.997,4.161,-1.44],[-1.997,4.456,-1.44],[-1.81,4.438,-1.44],[-1.81,4.392,-1.44]],.014,metal)
  b(-2.025,4.996,-1.44,.065,1.01,.89,0x9da7a4,0,'metal')
  hide(()=>lamp(-1.983,5.522,-1.44,.058,.025,.912))
  for(let i=0;i<9;i++)b(-.738+i*.066,3.463,-.266,.026,.006,.158,0x575f5c)

  b(-.436,4.292,.566,.725,.025,.275,wood)
  bottles(-.766,4.311,.537)
  b(-1.052,4.854,.798,1.971,2.54,.048,0xcacac1)
  b(-.436,4.451,.789,.941,2.261,.081,stone,0,'stone')
  cyl(-.43,4.853,.69,.016,1.38,metal)
  beam([-.43,5.54,.69],[-.43,5.54,.36],.019,metal)
  const tilt=.36
  beam([-.43,5.54,.36],[-.43,5.49,.36],.014,metal,'metal')
  shape(new T.CylinderGeometry(.104,.117,.04,32).rotateX(tilt),-.43,5.49,.36,metal,0,'metal')
  shape(new T.CylinderGeometry(.106,.106,.005,32).rotateX(tilt),-.43,5.469,.352,ink,0,'metal')
  beam([-.59,4.275,.69],[-.27,4.275,.69],.03,metal)
  for(const [x,y,z] of [[-1.5,3.1,-3.05],[18.84,2.99,-1.39],[-1.03,6.33,-1.23]])cyl(x,y,z,.092,.02,0xffeacd,'light')
}
