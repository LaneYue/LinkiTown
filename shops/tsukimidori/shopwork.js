import tsukimiMenu from './menu.json' with {type:'json'}
// These are local shop prices. The paper menu and visit ledger are separate.
const shelfBeer=[
 {id:'tsukimi',zh:'月见琥珀',ja:'月見 琥珀',name:'TSUKIMI',priceJPY:550,color:0x522b17,foil:0xe8be63,ink:'#1d2131',paper:'#fff1c8'},
 {id:'yoizuki',zh:'宵月薄霞',ja:'宵月 薄霞',name:'Yoizuki',priceJPY:580,color:0x63341c,foil:0xc8ced2,ink:'#171e33',paper:'#e4e3dc'},
 {id:'akari',zh:'灯火夕凪',ja:'灯火 夕凪',name:'AKARI',priceJPY:600,color:0x694123,foil:0xe1aa4c,ink:'#a12d1e',paper:'#ffe6a3'}
];

// The shop's own moon-and-bird crest, shared by the bottles and wall poster.
function seal(c,mark,x,y,ink){
 c.fillStyle=ink;c.beginPath();c.arc(x,y,53,0,Math.PI*2);c.fill();
 mark(c,x,y,42)
}

function drawBottle(h,a,x,y,z,k=1,rot=0,left=2,display=true){
 const {T,shape,host,cy,label,PI,displayLabels}=h,yoizuki=a.id==='yoizuki',akari=a.id==='akari';
 const R=(yoizuki?.042:akari?.04:.043)*k;
 const profile=[[.001,0],[.001,.91],[.009,1],[yoizuki?.164:.156,1],[.179,.94],[akari?.213:.203,.51],[.221,.411],[.255,.38],[.262,.45],[.269,.45],[.269,.27]];
 const bottle=new T.LatheGeometry(profile.map(([t,r])=>new T.Vector2(R*r,t*k)),24);
 shape(bottle,x,y,z,1,1,1,left?a.color:0x6b5140,false,[0,rot,0]);bottle.dispose();
 const band=(t,r,d,c)=>cy(x,y+t*k,z,r*R,d*k,c);
 band(.01,1.005,.005,0x281824);band(.225,.424,.014,a.foil);
 if(display)band(.272,.498,.012,a.foil);
 band(.021,1.002,.008,left?0xbd722a:0x998975);
 if(!display)for(let i=0;i<left;i++)band(.158-i*.009,1.009,.004,a.foil);
 const wrap=new T.CylinderGeometry(R*1.018,R*1.018,.111*k,28,1,true);
 const tex=(display&&displayLabels.get(a))||host.texture(896,384,(c,w,H)=>{
   c.fillStyle=a.paper;c.fillRect(0,0,w,H);
   c.fillStyle=akari?'#ac4a24':'#b9904c';for(let t of [7,23,352,369])c.fillRect(0,t,w,6);
   for(let u of [224,672]){
     seal(c,h.mark,u,98,a.ink);
     label(c,a.name,u,217,74,a.ink,256);
     label(c,a.ja,u,306,42,a.ink,208)
   }
 });
 if(display)displayLabels.set(a,tex);
 const labelMesh=host.plane(tex,x,y+.092*k,z,1,1,rot+PI/2);
 labelMesh.geometry.dispose();labelMesh.geometry=wrap;
 // A slim reflected strip on the shoulder and neck.
 for(let [offY,len,r] of [[.19,.021,.76],[.244,.016,.37]]){
   const dx=-.52*r*R,dz=.88*r*R;
   shape(host.sphere,x+dx*Math.cos(rot)+dz*Math.sin(rot),y+offY*k,z+dz*Math.cos(rot)-dx*Math.sin(rot),.003*k,len*k,.003*k,0xd7a660)
 }
};
export function fitOut(h,ctx){
 const {host,T,X,Y,Z,shop,prop,aspect,group,batch,b,cy,shape,rod,block,ball,glowAt,board,label,mark,PI,iron,slate,cream,amber,bronze,oak,beam,cedar,barrier,rand}=h;
 const steel=0x9296a4,chrome=0xe3dad0,coal=0x28212a,indigo=0x232d46;
 h.displayLabels=new Map();
 const scene=group(shop,'月見鳥 • 設備'),vapour=[],drops=[];
 const round=new T.SphereGeometry(1,14,9);
 const oval=(x,y,z,w,d,l,c)=>shape(round,x,y,z,w,d,l,c);
 const rim=(x,y,z,r,t,c,rx=PI/2)=>shape(new T.TorusGeometry(r,t,7,28),x,y,z,1,1,1,c,false,[rx,0,0]);
 const cone=(x,y,z,top,base,height,c)=>shape(new T.CylinderGeometry(top,base,height,24),x,y,z,1,1,1,c);
 function movable(name,x,y,z,draw){
   const obj=group(shop,name,x,y,z);batch(obj,draw);
   return obj
 }
 function print(x,y,z,w,H,angle,draw){
   return host.plane(host.texture(Math.round(w*1500),Math.round(H*1500),draw),x,y,z,w,H,angle)
 }
 // Freestanding menu tents with a printed face on both sides.
 const menuCards=[]
 function tent(id,x,y,z,angle,center,seatIds,name){
   const faces=[]
   const g=prop('月見鳥 • お品書き '+id,x,y,z,()=>{
     b(0,.009,0,.257,.018,.097,beam,true);
     b(0,.162,0,.242,.294,.033,bronze,true);
     for(let side of [-1,1])faces.push(print(0,.162,side*.018,.232,.283,side===1?0:PI,(c,w,H)=>{
       c.fillStyle='#1b2944';c.fillRect(0,0,w,H);c.strokeStyle='#dcb979';c.lineWidth=3;c.strokeRect(7,7,w-14,H-14);
       mark(c,w/2,90,54);label(c,'月見鳥',w/2,202,76,'#fff2ca',w*.9);
       label(c,'お品書き',w/2,290,54,'#efbc67',w*.84);label(c,'M E N U',w/2,365,33,'#fff1c6')
     }))
   });
   // The actual wood, top edge and base also respond to oblique clicks.
   faces.push(g.children.find(m=>m.material.vertexColors))
   for(const f of faces)f.name='菜单立牌 '+id
   g.rotation.y=angle
   menuCards.push({id,faces,center,yaw:angle,seatIds,name})
 }
 for(let j=0;j<6;j++){
   const id='bar-'+j,z=-1.88-j*.62;
   tent(id,-.936,1.092,z-.138,PI/2,{x:-.690,y:1.095,z},[id],`吧台 ${j+1} 号`)
 }
 for(let i=0;i<2;i++){
   const z=-1.655-i*2.35,id='table-'+i;
   tent(id,1.606,.743,z-.173,-.51,{x:1.861,y:.744,z},[id+'--1',id+'-1'],`靠窗 ${i+1} 桌`)
 }
 h.menuCards=menuCards;
 // The counter wing slides into a pocket under the fixed counter, alongside the shop nameplate.
 const gate=movable('引込カウンター',-1.516,0,-1.749,()=>{
   b(0,1.019,0,.887,.083,.406,0xce8343,true);
   b(0,.94,0,.876,.092,.37,beam,true);
   for(let j=0;j<9;j++)b(-.388+j*.097,.94,.189,.078,.084,.018,cedar);
   for(let d of [-1,1]){
     b(0,.953,d*.203,.456,.091,.018,bronze);
     print(0,.953,d*.214,.441,.084,d<0?PI:0,(c,w,H)=>{c.fillStyle='#262b40';c.fillRect(0,0,w,H);label(c,'自 動 開 閉',w*.5,H*.51,72,'#ffe3a2')})
   }
   for(let z of [-.147,.147])b(0,1.063,z,.771,.006,.008,0x8a4724);
   b(-.365,1.066,0,.056,.011,.184,bronze,true)
 });
 gate.userData.moving=true;
 const sign=group(shop,'炭火焼鳥',-.756,0,-1.488);
 batch(sign,()=>{
   b(0,.933,0,.629,.202,.059,beam,true);
   print(0,.933,.037,.607,.182,0,(c,w,H)=>{c.fillStyle='#252235';c.fillRect(0,0,w,H);label(c,'炭火焼鳥　月見鳥',w*.5,H*.51,131,'#ffdf9c',w*.92)});

 });
 let opened=0,running=false;
 // Leave room for the 1.33 m pot rim, utensils and vapour below the first rail.
 const shelfY=1.545;
 // The wall stock uses three distinct shoulders, neck bands, caps and wraparound labels.
 for(let row=0;row<2;row++)for(let j=0;j<12;j++){
   const a=shelfBeer[(Math.floor(j/2)+row)%3],x=-2.29,y=shelfY+.026+row*.409,z=-3.615-.149*j;
   const g=movable(a.name+' '+row+'-'+j,x,y,z,()=>drawBottle(h,a,0,0,0,1.24));
   g.scale.x=aspect;g.rotation.y=PI/2
 }
 batch(scene,()=>{
   for(let j=0;j<3;j++){
     const y=shelfY+j*.409;
     b(-2.358,y,-4.44,.353,.048,1.995,0x98502b,true);
     b(-2.173,y,-4.44,.036,.053,2.026,beam);
     b(-2.204,y-.032,-4.44,.013,.013,1.971,0xffce72);
     if(j>0)for(let k=0;k<3;k++)glowAt(-2.159,y-.143,-3.8-k*.62,.79,.555,.174)
   }
   for(let z of [-3.451,-5.434])b(-2.365,shelfY+.41,z,.349,.879,.046,beam);
   // Closely spaced menu slats. The prices use the same records as the ordering UI.
   const tags=[...tsukimiMenu.slice(0,7),tsukimiMenu[9],tsukimiMenu[10],tsukimiMenu[12],tsukimiMenu[13],tsukimiMenu[14]];
   b(-1.931,2.754,-3.423,.087,.098,4.015,beam,true);
   tags.forEach(({ja,priceJPY},i)=>{
     const z=-1.627-i*.326,y=2.471+(i%3)*.009;
     b(-1.86,y,z,.057,.589,.277,bronze,true);
     for(let d of [-1,1])rod(-1.86,2.803,z+d*.076,-1.86,2.694,z+d*.076,.009,iron);
     print(-1.83,y,z,.271,.584,PI/2,(c,w,H)=>{
       const grad=c.createLinearGradient(0,0,w,H);grad.addColorStop(0,'#ecaa57');grad.addColorStop(.5,'#ffda94');grad.addColorStop(1,'#cf873f');
       c.fillStyle=grad;c.fillRect(0,0,w,H);
       for(let j=0;j<90;j++){c.fillStyle='#9c53230d';c.fillRect(rand()*w,rand()*H,1+4*rand(),H*.5)}
       c.strokeStyle='#753714';c.lineWidth=5;c.strokeRect(11,11,w-22,H-22);
       const chars=[...ja];chars.forEach((v,k)=>label(c,v,w*.5,86+576*(k+.5)/chars.length,Math.min(206,560/chars.length),'#341d17'));
       label(c,priceJPY+'円',w*.5,768,97,'#8b2817');c.fillStyle='#4a2a21';c.beginPath();c.arc(w*.5,50,13,0,2*PI);c.fill()
     })
   });
   // Grill, individually skewered batches and a pull-out ash tray.
   for(let i=0;i<18;i++){
     const z=-2.033-i*.063;
     b(-2.23,1.123,z,.35,.036,.05,[0xe74f1d,0x9e2722,0x632831][i%3]);
     for(let j=0;j<3;j++)block(-2.345+j*.111,1.134,z,.09,.034,.039,j===i%3?0xff6b16:0x462328,0,.08*i)
   }
 });
 prop('炭火焼きの串',-2.235,0,0,()=>{
   for(const x of [-.12,.129])rod(x,1.156,-1.98,x,1.156,-3.18,.009,chrome);
   for(let i=0;i<12;i++){
     const z=-2.048-i*.096,s=i%6;
     rod(-.169,1.201,z,.312,1.201,z,.0056,0xf1c17a);
     if(s===4){
       oval(-.058,1.205,z,.082,.044,.04,0xb45923);oval(.052,1.213,z,.064,.033,.032,0xeb8330);
       rod(.106,1.219,z,.166,1.244,z,.011,cream)
     }else for(let j=0;j<4;j++){
       let x=-.114+j*.073;
       if(s===0&&j%2){rod(x-.031,1.201,z,x+.031,1.201,z,.032,0x9fb141);rod(x-.012,1.201,z,x+.016,1.201,z,.033,0xe4e49b)}
       else if(s===1)oval(x,1.202,z,.036,.038,.036,0xc96a29);
       else if(s===2)for(let k=-2;k<=2;k++)block(x+k*.013,1.204,z,.016,.054,.061,k%2?0xd78339:0xefad55,k*.23,0,.12*k);
       else if(s===3){ball(x-.011,1.2,z,.03,.038,.03,0x912c1d);ball(x+.013,1.203,z+.01,.029,.031,.027,0xad3724)}
       else block(x,1.206,z,.067,.058,.063,s===5?0xd87529:0xcd5522,.08*i,.09*j,.13*j);
       for(let k=-1;k<=1;k++)block(x+k*.016,1.236,z,.005,.004,.041,k?0x86351d:0x5c2214,0,.35);
       oval(x-.009,1.239,z-.008,.012,.003,.006,0xffca73)
     }
   }
 });
 batch(scene,()=>{
   // Brush, tare, bamboo picks and four condiment wells beside the cooking area.
   for(let j=0;j<4;j++){
     const z=-3.44-j*.212;
     b(-2.221,.978,z,.294,.069,.207,steel,true);
     b(-2.221,1.015,z,.264,.007,.175,[0x4c2116,0x739535,0xb33824,cream][j]);
     for(let k=0;k<17;k++)ball(-2.33+rand()*.209,1.023,z+rand()*.139-.07,.012,.007,.01,[0x763318,0x96af3e,0xef5725,0xffd678][j])
   }
   rod(-2.215,1.044,-3.44,-2.048,1.247,-3.41,.012,oak);
   block(-2.226,1.053,-3.44,.047,.081,.072,0xe7ae69,0,0,-.64);
   cy(-2.23,1.048,-4.332,.079,.2,0x8d5131);
   for(let k=0;k<33;k++){
     const a=k*2.4,r=.058*Math.sqrt(k/33),x=Math.cos(a)*r,z=Math.sin(a)*r;
     rod(-2.23+x,1.105,-4.332+z,-2.23+1.37*x,1.29+rand()*.037,-4.332+1.37*z,.004,0xf4cd83)
   }
   cy(-2.24,1.228,-1.739,.059,.554,bronze);rod(-2.24,1.414,-1.74,-2.053,1.414,-1.74,.031,amber);cy(-2.053,1.432,-1.74,.016,.176,iron);
   // Ramen cooker at the far end of the hot line.
   b(-2.23,.983,-4.962,.518,.078,.55,iron,true);
 });
 prop('焼き台の寸胴',-2.23,0,-4.962,()=>{
   cy(0,1.043,0,.209,.052,coal);
   cy(0,1.179,0,.216,.261,steel);
   rim(0,1.307,0,.214,.014,chrome);
   cy(0,1.312,0,.201,.006,0xaf6c24);
   for(let d of [-1,1])b(0,1.248,d*.239,.146,.037,.086,iron,true);
   for(let j=0;j<9;j++){
     const x=.109*Math.sin(j*2.4),z=.081*Math.cos(j*2);
     rim(x,1.32+j*.0006,z,.065,.004,0xffdd83);
     oval(x+.017,1.323,z,.012,.006,.014,0xffe4bc)
   }
 });
 batch(scene,()=>{
   for(let j=0;j<11;j++)vapour.push(glowAt(-2.23,1.35,-5+.116*Math.cos(j*3),.21,.394,.31,0xfff2d9))
 });


 // Back kitchen. The sink is built from four deck strips around a recessed basin.
 const sx=-1.478,sz=-7.489;
 movable('流し台',sx,0,sz,()=>{
   b(0,.71,0,.635,.028,.391,0x657382);
   for(let d of [-1,1]){
     b(d*.311,.798,0,.022,.183,.39,steel);
     b(0,.798,d*.19,.642,.183,.022,0x87909b);
     b(d*.354,.891,0,.09,.039,.601,chrome);
     b(0,.891,d*.245,.626,.039,.112,chrome)
   }
   cy(0,.728,0,.049,.009,iron);rim(0,.736,0,.046,.006,chrome);
 });
 const tap=movable('厨房水龙头',sx,0,sz,()=>{
   cy(0,1.052,-.243,.025,.293,steel);cy(0,.923,-.243,.046,.032,iron);
   rod(0,1.196,-.243,0,1.196,0,.024,chrome);cy(0,1.167,0,.027,.086,steel);
   for(let d of [-1,1]){
     cy(d*.129,.95,-.244,.034,.066,steel);cy(d*.129,.989,-.244,.029,.012,d<0?0xc35335:0x4782bb)
   }
 });
 const water=group(shop,'水流',sx,0,sz);
 batch(water,()=>{
   cy(0,.93,0,.013,.393,0x9ad9ed);cy(.006,.93,.009,.004,.393,0xe1faff);
   rim(0,.74,0,.072,.003,0xbdecff);
   for(let i=0;i<10;i++)drops.push(glowAt(0,.75,0,.029,.058,.85,0x93d7ff))
 });
 water.visible=false;
 const tapMesh=tap.children[0];
 tapMesh.name='水龙头';
 ctx.interact(tapMesh,()=>{
   water.visible=running=!running;
   ctx.say(running?'水流打开了。':'水龙头关好了。')
 },1.65);
 batch(scene,()=>{
   // Sight rays use XZ footprints. A narrow slit permits aiming at the actual
   // tap above the counter, but is narrower than the player's 0.42 m diameter.
   const leftEdge=-.74-2.516/2,rightEdge=-.74+2.516/2,halfSight=.16;
   barrier((leftEdge+sx-halfSight)/2,-7.49,sx-halfSight-leftEdge,.61);
   barrier((rightEdge+sx+halfSight)/2,-7.49,rightEdge-sx-halfSight,.61);
   b(-.74,.321,-7.49,2.516,.636,.605,0x687281,true);
   b(-.278,.76,-7.49,1.596,.27,.602,steel,true);
   b(-.277,.905,-7.49,1.597,.033,.609,chrome);
   for(let j=0;j<4;j++){
     const x=-1.665+j*.61;b(x,.359,-7.18,.58,.554,.029,steel,true);
     b(x,.552,-7.149,.182,.024,.034,iron)
   }
   function prepTray(x,y,z,w,d,type){
     b(x,y,z,w,.047,d,steel,true);b(x,y+.026,z,w-.026,.007,d-.028,0x464858);
     for(let i=0;i<3;i++)for(let j=0;j<3;j++){
       const u=x+(i-1)*w*.268,v=z+(j-1)*d*.273;
       if(type===1){
         cy(u,y+.042,v,.036,.027,0x447332);cy(u,y+.058,v,.031,.009,0xdbe79a)
       }else{
         ball(u,y+.051,v,w*.137,.035,d*.131,0xf38d76);
         oval(u+.014,y+.067,v+.017,w*.098,.018,d*.084,0xffc0a6)
       }
     }
   }
   prepTray(-.941,.947,-7.46,.262,.417,0);prepTray(-.662,.947,-7.46,.269,.417,1);
   // A second, smaller cooker for blanching noodles on the rear kitchen worktop.
   const px=-.268,pz=-7.484;
   b(px,.959,pz,.455,.072,.472,coal,true);
   b(px,.963,pz+.238,.101,.022,.007,0xff6731);
   prop('仕込み鍋',px,0,pz,()=>{
     cy(0,1.004,0,.172,.026,bronze);
     cy(0,1.127,0,.174,.24,steel);
     for(let d of [-1,1])b(d*.191,1.206,0,.069,.027,.103,iron,true);
     rim(0,1.249,0,.174,.011,chrome);
     cy(0,1.252,0,.166,.005,0xb97631);
     for(let j=0;j<12;j++){
       const a=j*2.402,dx=Math.cos(a)*.084,dz=Math.sin(a)*.072;
       rim(dx,1.258+j*.00049,dz,.052,.003,0xffdf94);
       oval(dx*.74,1.259,dz,.008,.006,.009,0xfff3c9)
     }
     for(let i=0;i<2;i++)rod(.062+i*.03,1.26,.016,.123+i*.03,1.456,-.063,.006,oak);
   });
   prop('炊飯器',.25,0,-7.47,()=>{
     cy(0,1.061,0,.204,.271,0xfaf0d2);cy(0,.951,0,.207,.049,iron);
     cone(0,1.22,0,.176,.215,.063,0x222333);cy(0,1.255,0,.171,.023,steel);
     b(0,1.286,0,.192,.034,.051,iron,true);b(0,1.096,.203,.169,.093,.031,iron);
     b(0,1.106,.221,.098,.036,.005,0x86c985);b(0,1.069,.221,.036,.014,.005,0xff722b);
   });
   b(-.39,1.868,-7.638,1.61,.058,.294,beam,true);
   for(let j=0;j<9;j++){const x=-1.06+j*.17;cy(x,1.995,-7.608,.062,.2,[0x844326,cream,0x425d3b][j%3]);cy(x,2.111,-7.608,.064,.039,bronze)}
   for(let j=0;j<10;j++)vapour.push(glowAt(px,1.29,pz+.09*Math.cos(j*3),.21,.394,.31,0xfff2d9));
   // Full-height transparent, cool-lit refrigerator with unobstructed double glazing.
   const fx=-2.238,fz=-6.893;
   barrier(fx,fz,.56,1.064);
   b(-2.496,1.06,fz,.053,2.104,1.076,0x8294a3);
   for(let d of [-1,1])b(fx,1.06,fz+d*.518,.556,2.099,.056,steel,true);
   for(let y of [.109,2.032])b(fx,y,fz,.557,.194,1.058,steel,true);
   for(let y of [.221,.589,.966,1.39,1.903]){
     b(fx,y,fz,.508,.028,.998,0xa9bfd0,true);b(-2.007,y-.018,fz,.013,.016,.956,0xd7f9ff)
   }
   for(let side of [-1,1]){
     const z=fz+side*.251;
     const pane=board(-1.956,1.066,z,.473,1.682,'#88c6e8',(c,w,H)=>{
       c.fillStyle='#fff';c.save();c.rotate(.21);for(let q of [.63,.77])c.fillRect(w*q,-H*.3,w*.06,H*1.5);c.restore()
     },PI/2,.145);pane.material.depthWrite=false;

     b(-1.916,1.08,fz+side*.058,.051,.488,.027,chrome,true)
   }
   for(let z of [fz-.499,fz,fz+.499])b(-1.946,1.064,z,.044,1.719,.029,iron);
   for(let j=0;j<7;j++)b(-1.955,.055+j*.018,fz,.017,.008,.921,iron);
   for(let j=0;j<7;j++){
     const z=fz-.407+j*.137;
     drawBottle(h,shelfBeer[j%3],-2.14,1.411,z,1.32,PI/2);
     drawBottle(h,shelfBeer[(j+1)%3],-2.157,.984,z,1.09,PI/2)
   }
   for(let side of [-1,1]){
     prepTray(-2.197,.27,fz+side*.231,.365,.429,0);
     prepTray(-2.198,.635,fz+side*.23,.368,.416,1);
     for(let k=0;k<3;k++){
       let z=fz+side*.232+.122*(k-1);
       rod(-2.362,.789,z,-2.102,.752,z,.041,k%2?0x6fa342:0x3d802e);
       rod(-2.102,.752,z,-2.084,.749,z,.038,0xd0e881);
       oval(-2.174,.377,z,.097,.05,.055,0xf39985)
     }
   }
   print(-1.955,2.04,fz,.874,.134,PI/2,(c,w,H)=>{c.fillStyle='#18384b';c.fillRect(0,0,w,H);label(c,'月 見 鳥　 冷 蔵 庫　 3 °C',w/2,H/2,103,'#cbf4ff')});
   glowAt(-2,1.751,fz,.958,1.31,.25,0x78cfff)
 });
 // Riveted flue, service boxes, and AC lines. All stay inside the original slab.
 batch(scene,()=>{
   const x=-2.353,z=-8.573;
   rod(-2.28,2.641,-2.599,-2.28,2.641,-7.931,.132,steel);
   for(let j=0;j<9;j++)rod(-2.28,2.641,-2.75-j*.61,-2.28,2.641,-2.787-j*.61,.145,iron);
   rod(-2.28,2.641,-7.942,x,2.641,z,.141,steel);
   b(x,2.783,-8.367,.583,.679,.526,0x868997,true);
   b(x,2.785,-8.646,.511,.605,.038,0xb5b2ad,true);
   for(let d of [-1,1])for(let f of [-1,1])b(x+.214*d,2.79+.239*f,-8.674,.033,.032,.023,iron);
   cy(x,5.438,z,.156,4.89,steel);
   for(let y of [3.16,3.99,4.825,5.648,6.523,7.372,7.814]){
     cy(x,y,z,.18,.076,0x4e515f);cy(x,y+.021,z,.181,.019,chrome);
     if(y<6)rod(x,y,z,x,y,-7.958,.042,iron)
   }
   cy(x,7.957,z,.132,.184,iron);cone(x,8.057,z,.188,.235,.109,0xc0bef0);cy(x,8.117,z,.187,.017,chrome);
   for(let q of [-2.56,-2.38,-2.16]){
     cy(q,1.23,-8.128,.032,2.434,steel);
     for(let y of [.46,1.504,2.184])cy(q,y,-8.128,.049,.036,iron)
   }
   for(let [xx,y,w,H] of [[-.485,1.175,.488,.667],[.049,1.751,.365,.397],[.024,.691,.278,.431]]){
     b(xx,y,-8.144,w,H,.222,0xb4a698,true);b(xx,y,-8.268,w*.82,H*.816,.04,0x7e7b7d,true);
     b(xx,y+.072,-8.295,w*.62,.085,.022,iron);b(xx,y+.073,-8.312,w*.38,.039,.011,0xa3d7c3);
     for(let d of [-1,1])cy(xx+d*.08,y*.5,-8.085,.021,y,slate)
   }
   for(let y of [1.104,1.966]){
     rod(.324,y,-8.214,.821,y,-8.214,.037,steel);cy(.332,y/2,-8.214,.03,y,steel);
     for(let j=-4;j<=4;j++)b(1.111+j*.049,y,-8.468,.012,.396,.011,0xb1b4c2);
     rim(1.111,y,-8.472,.259,.016,steel,0)
   }

   cy(-1.441,2.148,-8.224,.081,.065,cream);glowAt(-1.44,2.14,-8.31,.964,.78,.418);
   for(let y of [.149,.443]){
     b(.701,y,-8.297,.492,.278,.44,y<.22?0x344c42:0xba532a,true);
     for(let j=0;j<4;j++)b(.701,y-.102+.066*j,-8.526,.493,.019,.012,bronze)
   }
 });
 // Two-tone, printed beer poster in the style of the reference.
 batch(scene,()=>{
   b(2.482,1.795,-2.806,.061,1.084,.775,beam,true);
   print(2.448,1.795,-2.806,.711,1.021,-PI/2,(c,w,H)=>{
     c.scale(w/600,H/880);c.fillStyle='#f7d090';c.fillRect(0,0,600,880);c.fillStyle='#ad3124';c.fillRect(21,21,558,838);
     for(let i=0;i<17;i++){c.fillStyle='#e15428';c.beginPath();c.moveTo(312,500);for(let a of [i,i+.45])c.lineTo(312+Math.sin(a*.37)*490,500+Math.cos(a*.37)*490);c.fill()}
     c.fillStyle='#112b31';c.fillRect(21,709,558,149);c.fillStyle='#f6cf73';c.fillRect(24,54,552,160);
     label(c,'月見',300,139,112,'#77241c');
     c.save();c.translate(302,457);c.rotate(.21);c.strokeStyle='#fff6d7';c.lineWidth=26;c.strokeRect(68,-80,117,204);
     c.fillStyle='#ffe9a9';c.fillRect(-121,-159,238,350);c.fillStyle='#ffac20';c.fillRect(-105,-124,206,283);
     for(let j=0;j<45;j++){c.fillStyle='#ffe9a8';c.beginPath();c.arc(rand()*175-87,rand()*236-95,3+rand()*4,0,PI*2);c.fill()}
     seal(c,mark,0,0,'#302228');for(let j=0;j<7;j++){c.fillStyle='#fff7da';c.beginPath();c.arc(j*33-100,-144+Math.sin(j)*9,37,0,PI*2);c.fill()}c.restore();
     label(c,'生 ビ ー ル',300,767,71,'#ffe2a2');label(c,'T S U K I M I',300,826,32,'#fff2c7')
   })
 });
 function tick(dt,t,eye,reduced){
   const x=eye?eye.x-X:9,z=eye?eye.z-Z:9,dz=z+1.749;
   const want=Math.abs(x+1.52)<.72 && Math.abs(dz)<1.08;
   opened=T.MathUtils.clamp(opened+dt*(want?2.25:-1.65),0,1);
   gate.position.x=-1.516+.917*opened;gate.scale.x=Math.max(.001,1-opened);gate.position.x-=.45*opened;
   gate.visible=opened<.999;
   if(!eye||!h.inside(eye.x,eye.z))running=false;
   water.visible=running;
   if(running)drops.forEach((o,i)=>{let q=(t*2.54+i*.31)%1;o.position.set(Math.cos(i*7)*q*.121,.741+Math.sin(PI*q)*.083,Math.sin(i*7)*q*.116)});
   vapour.forEach((o,i)=>{
     const prep=i>=11,ox=prep?-.268:-2.23,oz=prep?-7.484:-4.962;
     o.visible=!reduced&&!!eye&&Math.hypot(x-ox,z-oz)<6;
     if(!o.visible)return;
     const k=(t*.72+i*.239)%1;
     o.position.y=(prep?1.279:1.346)+k*(prep?.49:.128);
     o.position.x=ox+(prep?0:.131*k)+.1*Math.sin(i+3*k);
     o.material.opacity=.31*Math.sin(k*PI);o.scale.set(.16+k*.206,prep?.32+k*.306:.091,1)
   })
 }
 return {tick}
};
