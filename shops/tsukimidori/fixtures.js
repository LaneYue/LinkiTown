import {makeReader,books} from './reader.js'

export function makeShelf(h,ctx){
 const {host,b,solid,label,PI,glowAt}=h;
 const paint=(c,i,w,h)=>{
   c.save();c.scale(w/400,h/580);
   const dark=['#183767','#4f194f','#112543','#27314d'][i],bright=['#85e0fc','#ff568b','#6090a1','#ff9063'][i];
   const grad=c.createLinearGradient(0,0,160,560);grad.addColorStop(0,dark);grad.addColorStop(.66,bright);grad.addColorStop(1,dark);c.fillStyle=grad;c.fillRect(0,0,400,580);
   const circle=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill()};
   for(let j=0;j<50;j++)circle(24+j*107%360,20+j*63%420,1+j%3,'#fff9dbbe');
   if(i===2){
     circle(202,337,111,'#d5e3d6');circle(202,337,86,'#819f9a');circle(202,337,71,'#213749');
     c.lineWidth=11;c.strokeStyle='#d5e3d6';c.beginPath();c.arc(314,337,34,-PI/2,PI/2);c.stroke();
     circle(215,323,29,'#fff2c3');circle(226,314,24,'#213749');
     c.strokeStyle='#cfdaea91';c.lineWidth=3;
     for(let j=0;j<32;j++){let x=j*97%380,y=170+j*65%266;c.beginPath();c.moveTo(x,y);c.lineTo(x-5,y+24);c.stroke()}
   }else if(i===3){
     c.fillStyle='#352333';c.fillRect(10,460,380,110);c.fillStyle='#fbd5a4';c.fillRect(80,212,240,237);
     c.fillStyle='#3a2f4a';c.fillRect(91,226,218,99);c.fillRect(65,442,270,16);c.fillStyle='#97372c';c.fillRect(80,341,240,18);
     c.fillStyle='#e5a081';c.fillRect(196,219,8,109);
     for(let x of [120,280]){circle(x,396,22,'#9d4836');circle(x,396,16,'#ffed9e')}
     label(c,'終　電',201,266,31,'#fdf1c7')
   }else if(i===0){
     circle(249,315,89,'#fff5c9');circle(219,287,84,'#92c4e5');
     for(let j=0;j<7;j++){c.fillStyle=['#75b3cc','#478cb4','#30648c','#1c456a','#142f53'][Math.min(4,j)];c.beginPath();c.moveTo(0,580);for(let x=0;x<=400;x+=4)c.lineTo(x,358+j*23+Math.sin(.021*x+j)*7);c.lineTo(400,580);c.fill()}
     c.strokeStyle='#fff4cf';c.lineWidth=3;
     for(let j=0;j<5;j++){c.beginPath();c.moveTo(208+j*6,372+j*16);c.lineTo(296-j*4,372+j*16);c.stroke()}
     c.fillStyle='#142745';c.fillRect(51,242,8,222);c.fillRect(26,260,64,6);c.beginPath();c.moveTo(0,249);c.quadraticCurveTo(80,308,400,200);c.strokeStyle='#183353';c.stroke()
   }else{
     for(let j=0;j<7;j++){c.fillStyle=j%2?'#ffdab846':'#eee5ff4f';c.beginPath();c.moveTo(50+j*49,220);c.lineTo(329-j*47,516);c.lineTo(265-j*47,516);c.fill()}
     for(let [x,y,r] of [[201,332,111],[76,205,28],[323,243,37],[288,438,22]]){
       c.fillStyle='#fff7c9';c.beginPath();for(let j=0;j<10;j++){let a=j*PI/5-PI/2,k=r*(j%2?.4:1);c.lineTo(x+Math.cos(a)*k,y+Math.sin(a)*k)}c.closePath();c.fill();circle(x,y,r*.29,'#ff4884')
     }
     for(let j=0;j<20;j++){circle(j*21,507+Math.sin(j)*12,15,dark);c.fillStyle=dark;c.fillRect(j*21-13,511,30,69)}
   }
   c.strokeStyle='#ffebbbaf';c.lineWidth=2;c.strokeRect(13,13,374,554);
   label(c,'月 見 鳥　文 庫',200,43,18,'#ffe5a7');
   c.shadowColor=dark;c.shadowBlur=9;
   label(c,books[i].title,200,112,54,'#fffbee',366);
   label(c,'第 一 巻',200,539,24,'#ffdf94');c.restore()
 };
 const z=-5.365;
 const reader=makeReader(h,ctx,z);
 b(2.429,.625,z,.182,1.25,.663,0x452625,true);
 // Reserve space to stand back from the open book.
 h.barrier(2.429,z,.182,.663);
 for(const side of [-1,1])h.barrier(2.234,z+side*.3,.292,.109);
 for(const side of [-1,1])b(2.363,.653,z+side*.322,.294,1.301,.031,0x704430,true);
 for(let y of [.074,.454,.834,1.252]){
   b(2.355,y,z,.321,.035,.652,0x975730,true);b(2.193,y,z,.021,.019,.641,0xd59459)
 }
 for(let i=0;i<books.length;i++){
   const zz=z+(i%2?1:-1)*.142,y=i<2?1.032:.642;
   b(2.266,y,zz,.061,.342,.238,0x272341,true);
   const cover=host.plane(host.texture(400,580,(c,w,h)=>paint(c,i,w,h)),2.234,y,zz,.238,.342,-PI/2);
   reader.bind(cover,i);
 }
 for(let i=0;i<4;i++){
   const map=host.texture(224,608,(c,w,h)=>{
     c.fillStyle=['#264765','#923b4e','#426357','#834632'][i];c.fillRect(0,0,w,h);
     for(let j=0;j<3;j++){
       const x=(j+.5)*w/3;
       c.fillStyle='#321f2b';c.fillRect(j*w/3,0,4,h);
       c.fillStyle='#efcb85';c.fillRect(x-31,40,62,5);c.fillRect(x-31,516,62,5);
       [...books[i].title].forEach((k,n)=>label(c,k,x,100+n*66,52,'#fff0ce',65));
       label(c,String(j+1),x,560,51,'#ffda92');
     }
   });
   const zz=z+(i-1.5)*.148;
   b(2.286,.26,zz,.15,.33,.146,0xe4c998);
   reader.bind(host.plane(map,2.209,.26,zz,.147,.33,-PI/2),i);
 }
 b(2.34,1.308,z,.133,.081,.513,0x332432,true);
 const sign=host.plane(host.texture(750,124,(c,w,h)=>{c.fillStyle='#233047';c.fillRect(0,0,w,h);label(c,'漫画棚　｜　点击翻阅',w/2,h/2,64,'#ffdfa0')}),2.27,1.308,z,.505,.081,-PI/2);
 reader.bind(sign,0);
 glowAt(2.16,1.29,z,.65,.45,.102);
 return reader;
};

export function makeWashroom(h,ctx){
 const {T,shape,b,block,cy,rod,barrier,host,PI,label,glowAt,shop,group,batch}=h;
 let inside=false,running=false,seated=false;
 const white=0xfff5df,ivory=0xefe6d7,steel=0xb5bdc6,ink=0x34394a,walnut=0x614032;
 // Profile rings specify elevation, two radii, and an optional z-axis offset.
 // The outer shell turns inwards across the rim to form the actual hollow bowl.
 function ceramic(x,z,profile,color,power=1){
   const points=[],idx=[],N=48;
   const pow=a=>Math.sign(a)*Math.abs(a)**power;
   profile.forEach(([y,w,d,dz=0],i)=>{
     for(let j=0;j<N;j++){
       const a=j*2*PI/N;
       points.push(w*pow(Math.sin(a)),y,d*pow(Math.cos(a))+dz);
       if(i){const p=(i-1)*N+j,q=(i-1)*N+(j+1)%N;idx.push(p,q,p+N,q,q+N,p+N)}
     }
   });
   const mesh=new T.BufferGeometry();mesh.setAttribute('position',new T.Float32BufferAttribute(points,3));mesh.setIndex(idx);mesh.computeVertexNormals();
   shape(mesh,x,0,z,1,1,1,color);mesh.dispose()
 }
 // Glazed floor and two wall courses. Door slides in front of the partition.
 for(let i=0;i<6;i++)for(let j=0;j<5;j++)b(.847+i*.302,.011,-6.389-j*.308,.298,.012,.304,(i+j)%2?0x54525b:0x615c60);
 for(let j=0;j<9;j++){
   for(let i=0;i<9;i++)b(.799+i*.204,.09+.148*j,-7.805,.2,.144,.023,j===8?0x406061:((i+j)%2?0xa4b6aa:0xb9c2b5));
   for(let side of [.709,2.461])for(let i=0;i<7;i++)b(side,.09+.148*j,-6.412-i*.212,.024,.144,.208,j===8?0x406061:0x9eaea6)
 }
 b(1.605,1.96,-7.794,1.805,1.299,.029,0xd6c3a5);
 b(1.605,1.356,-7.75,1.805,.04,.071,walnut);
 const x=1.184,z=-7.31;
 // Keep v1 sight lines to the seat and spout clear. Pairs of stops
 // leave less than a player's diameter between them.
 barrier(x,-7.687,.425,.161);
 for(const dx of [-.18,.18])barrier(x+dx,-7.327,.053,.022);
 const toilet=group(shop,'卫生间 · 坐便器');
 const seat=batch(toilet,()=>{
 ceramic(x,z,[[.018,.158,.235,-.068],[.035,.167,.238,-.068],[.066,.152,.218,-.068],[.166,.12,.16,-.066],[.211,.132,.162,-.039],[.259,.177,.218,-.006],[.34,.193,.249],[.381,.193,.253],[.399,.185,.244],[.4,.149,.199],[.386,.143,.19],[.341,.137,.178],[.28,.102,.134],[.242,.078,.091],[.226,.003,.003]],ivory);
 ceramic(x,z,[[.281,.104,.131],[.282,.001,.001]],0x799ea9);
 ceramic(x,z,[[.405,.174,.233],[.412,.191,.246],[.431,.188,.246],[.44,.179,.237],[.441,.142,.187],[.432,.131,.173],[.408,.134,.178],[.405,.174,.233]],white);
 // Raised lid, hinge pins, tank, cap and chrome half/full flush buttons.
 const lid=new T.CylinderGeometry(1,1,1,48);
 shape(lid,x,.652,-7.545,.187,.032,.233,white,false,[PI/2-.10,0,0]);
 shape(lid,x,.652,-7.525,.161,.01,.205,0xeae1ce,false,[PI/2-.10,0,0]);
 for(let d of [-1,1])rod(x+d*.063,.422,-7.51,x+d*.122,.422,-7.51,.021,steel);
 ceramic(x,-7.664,[[.31,.177,.088],[.768,.208,.104],[.798,.206,.105],[.806,.001,.001]],ivory,.33);
 ceramic(x,-7.664,[[.799,.216,.109],[.822,.216,.109],[.832,.204,.102],[.833,.001,.001]],white,.33);
 for(let d of [-1,1])cy(x+d*.021,.839,-7.674,d>0?.021:.015,.012,steel);
 b(.945,.366,-7.446,.066,.065,.226,white,true);
 for(let j=0;j<3;j++)cy(.945,.403,-7.51+.058*j,.014,.011,[0x5b999b,0xb56349,ink][j]);
 });
 seat.name='马桶座圈';
 ctx.interact(seat,()=>{
   if(!inside){ctx.say('请先走进卫生间。');return}
   if(seated){
     if(!ctx.stand?.()){seated=false;ctx.say('已起身。')}
     return
   }
   const local=(x,y,z)=>[shop.position.x+x*shop.scale.x,shop.position.y+y*shop.scale.y,shop.position.z+z*shop.scale.z];
   const sat=ctx.sit?.({
     position:local(x,1.305,z+.026),lookAt:local(1.39,1.24,-6.16),
     onStand(){seated=false;ctx.say('已起身。')}
   });
   if(ctx.sit&&!sat)return
   seated=true;
   ctx.say(sat?'已坐下。按 Q 或移动键起身。':'已选中马桶座位。再次点击起身。')
 },2.1);
 // Vanity with a genuinely open cutout, deck, sloping porcelain walls and drain.
 const u=2.094,v=-7.443;
 barrier(u,-7.769,.692,.062);
 for(const dx of [-.19,.19])barrier(u+dx,-7.492,.071,.022);
 b(u,.292,-7.51,.621,.468,.484,walnut,true);
 for(let a of [-1,1]){
   b(u+.154*a,.313,-7.252,.301,.422,.031,0x975833,true);
   b(u+.045*a,.411,-7.226,.015,.098,.027,steel)
 }
 b(u,.557,-7.483,.663,.107,.516,0x6a4231);
 ceramic(u,v,[[.59,.287,.237],[.74,.332,.288],[.81,.342,.298],[.836,.334,.291],[.837,.29,.24],[.835,.253,.203,.017],[.825,.239,.19,.017],[.766,.215,.168,.018],[.693,.161,.117,.014],[.668,.105,.075],[.659,.03,.03]],white,.53);
 cy(u,.661,v,.039,.012,steel);cy(u,.668,v,.024,.004,ink);cy(u,.672,v,.016,.007,0xa0aaba);
 for(let j=0;j<5;j++)cy(u+.029*Math.sin(j*1.257),.669,v+.029*Math.cos(j*1.257),.003,.003,ink);
 const faucet=-7.697,outlet=faucet+.236;
 const tap=group(shop,'卫生间 · 洗手池',u,0,faucet);
 const spout=batch(tap,()=>{
   cy(0,.855,0,.047,.037,ink);
   cy(0,.947,0,.036,.181,steel);
   b(0,1.023,.118,.066,.048,.284,steel,true);
   b(0,1.046,.109,.049,.004,.267,0xeaf0ed);
   cy(0,.991,.236,.03,.049,steel);
   cy(0,.965,.236,.024,.012,ink);
   cy(0,1.067,0,.019,.048,steel);
   b(0,1.101,.046,.05,.023,.148,steel,true);
   for(const d of [-1,1])b(.012*d,1.114,.088,.018,.004,.026,d<0?0xc25944:0x5287ac)
 });
 spout.name='卫生间水龙头';
 const flow=group(shop,'卫生间水流',u,0,outlet),drops=[],rings=[];
 flow.scale.x=h.aspect;
 batch(flow,()=>{
   shape(new T.CylinderGeometry(.015,.009,.29,16),0,.815,0,1,1,1,0x8fcfe6);
   rod(.006,.959,.012,.004,.676,.008,.003,0xf2faff);
   cy(0,.68,0,.039,.006,0xc7f4fc)
 });
 for(let i=0;i<2;i++){
   const ring=new T.Mesh(new T.RingGeometry(.92,1,32),
     new T.MeshBasicMaterial({color:0xa1e5f2,transparent:true,depthWrite:false,side:T.DoubleSide}));
   ring.rotation.x=-PI/2;flow.add(ring);rings.push(ring)
 }
 for(let j=0;j<10;j++){
   const drop=group(flow,'水珠');
   batch(drop,()=>shape(host.sphere,0,0,0,.004,.007,.004,0xb9ecff));
   drops.push(drop)
 }
 flow.visible=false;
 ctx.interact(spout,()=>{
   if(!inside){ctx.say('请先走进卫生间。');return}
   flow.visible=running=!running;
   ctx.say(running?'洗手池已出水，再点水龙头关闭。':'洗手池水龙头已关闭。')
 },2.1);
 cy(u+.226,.898,-7.654,.041,.13,0x316d6c);cy(u+.226,.976,-7.654,.021,.032,0xc4995e);b(u+.201,1.005,-7.654,.075,.015,.018,ink);

 b(u,1.593,-7.709,.651,.907,.068,walnut,true);b(u,1.593,-7.669,.591,.844,.018,0x93aeb8);
 for(let k of [-1,1])block(u+.086*k,1.592,-7.658,k===1?.096:.033,.859,.004,0xb4cbd0,0,0,-.259);
 b(u,2.121,-7.66,.583,.058,.109,ink);b(u,2.099,-7.606,.536,.03,.027,0xffe8b2);glowAt(u,2.08,-7.56,1.11,.72,.275);
 // Paper holder and cotton towel
 b(.757,.738,-6.942,.09,.048,.209,walnut);rod(.801,.667,-7.021,.801,.667,-6.866,.061,white);b(.86,.61,-6.944,.005,.124,.142,white);
 rod(2.4,1.164,-6.532,2.4,1.164,-6.864,.012,steel);b(2.391,.969,-6.698,.038,.399,.23,0xeed9ac);b(2.367,.82,-6.698,.011,.016,.23,0x43747a);
 // Small framed print above tank
 b(x,1.814,-7.742,.458,.57,.041,walnut,true);
 host.plane(host.texture(384,480,(c,w,h)=>{
   c.fillStyle='#efe3bf';c.fillRect(0,0,w,h);c.fillStyle='#b75d42';c.beginPath();c.arc(241,152,72,0,2*PI);c.fill();
   for(let j=0;j<4;j++){c.fillStyle=['#91a09b','#688181','#426263','#26394a'][j];c.beginPath();c.moveTo(0,460);for(let k=0;k<40;k++)c.lineTo(10*k,247+j*39+Math.sin(k*.19+j*1.6)*38);c.lineTo(390,480);c.lineTo(0,480);c.fill()}
   label(c,'月 見 坂',w/2,428,32,'#ffe1ad')
 }),x,1.814,-7.719,.407,.52)
 return function updateWashroom(t,within){
   inside=within;
   if(!inside){
     flow.visible=running=false;
     if(!ctx.sit)seated=false
   }
   if(!running)return;
   for(const [i,ring] of rings.entries()){
     const phase=(t*1.85+i*.5)%1;
     ring.scale.setScalar(.024+.078*phase);
     ring.position.y=.68+.022*phase;
     ring.material.opacity=.79*(1-phase)
   }
   drops.forEach((drop,i)=>{
     const phase=(t*3.5+i*.39)%1,r=.018+.082*phase;
     drop.position.set(Math.cos(i*2.4)*r,.681+.19*phase*(1-phase),Math.sin(i*2.4)*r)
   })
 }
};
