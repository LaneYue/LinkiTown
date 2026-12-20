import {makeWashroom} from './fixtures.js'
export function shopDetails(h,ctx){
 const {host,T,shop,group,batch,b,cy,block,ball,rod,board,label,glowAt,solid,barrier,mark,iron,beam,cedar,cream,amber,oak,slate,bronze,PI,rand}=h;
 const g=group(shop,'路地・仕込み・お手洗い'), hands=[], doors=[];
 const stairs={x:-3.224,start:-1.055,end:-5.933,top:3.2,back:-6.96};
 const notice='二楼 · 当前区域暂未开放';
 let atLanding=false,privacy=false,inWashroom=false;
 let doorLabel,doorControl,updateWashroom;
 // Align the collision steps with the rendered treads. Only older preview
 // hosts need the continuous surface. Flat streets retain the foot barrier.
 const surface=typeof ctx.walkSurface==='function';
 const steps=!surface && typeof ctx.cuboid==='function';
 const canClimb=surface||steps;
 const closeDoor=ctx.gate?.(shop.position.x+1.357*shop.scale.x,shop.position.z-6.185*shop.scale.z,
   1.15*shop.scale.x,.06*shop.scale.z);
 function tread(z,y,depth){
   const height=shop.position.y+y*shop.scale.y;
   ctx.cuboid(shop.position.x+stairs.x*shop.scale.x,height/2,shop.position.z+z*shop.scale.z,
     .897*shop.scale.x,height,depth*shop.scale.z)
 }
 if(surface)ctx.walkSurface((lotX,lotZ)=>{
   const x=(lotX-shop.position.x)/shop.scale.x,z=(lotZ-shop.position.z)/shop.scale.z;
   if(privacy && x>.77 && x<1.95 && Math.abs(z+6.185)<.245)return null;
   if(Math.abs(x-stairs.x)>.425 || z>=stairs.start || z<stairs.back)return 0;
   const u=Math.min(1,(z-stairs.start)/(stairs.end-stairs.start));
   return (shop.position.y+stairs.top*shop.scale.y)*u
 });
 batch(g,()=>{
   if(canClimb){
     for(const x of [-3.65,-2.8])barrier(x,-4.005,.074,5.91);
     barrier(stairs.x,stairs.back,.925,.075);
   }else barrier(stairs.x,-4.005,.93,5.91);
   // In v1 the stair blocker also stops sight rays. Keep the plaque in front.
   const plaque=board(canClimb?-3.68:stairs.x,.77,canClimb?stairs.start+.10:stairs.start+.03,canClimb?.3:.68,.22,'#262638',(c,w,h)=>
     label(c,canClimb?'二階　↑':'二楼暂未开放',w/2,h/2,h*.54,'#ffdf99',w*.9));
   plaque.name='二楼指示牌';
   if(canClimb)b(-3.68,.43,stairs.start+.07,.046,.84,.045,iron);
   ctx.interact(plaque,()=>ctx.say(notice),2.5);
   for(let j=0;j<18;j++){
     const z=stairs.start+(stairs.end-stairs.start)*(j+.5)/18,y=stairs.top*(j+1)/18;
     if(steps)tread(z,y,(stairs.start-stairs.end)/18);
     b(-3.224,y-.041,z,.897,.082,.29,slate,true);
     b(-3.224,y-.018,z+.14,.898,.037,.018,0xb29977);
     if(j%2===0)rod(-3.65,y,z,-3.65,y+.93,z,.023,iron)
   }
   for(const x of [-3.65,-2.80]){
     rod(x,.01,-1.05,x,3.08,-5.91,.075,iron);
     rod(x,1.034,-1.08,x,4.13,-5.91,.036,iron);
     for(let z of [-5.91,-6.94])b(x,1.6,z,.074,3.2,.074,iron)
   }
   if(steps)tread((stairs.end+stairs.back)/2,stairs.top,stairs.end-stairs.back);
   b(-3.21,3.138,-6.44,.927,.123,1.137,slate,true);
   for(let z of [-5.91,-6.44,-6.96])b(-3.65,3.65,z,.047,.93,.047,iron);
   for(let y of [3.59,4.12]){b(-3.65,y,-6.44,.051,.05,1.12,iron);b(-3.22,y,-6.96,.91,.05,.052,iron)}
   b(-2.79,4.234,-6.44,.15,2.067,.877,beam,true);b(-2.88,4.55,-6.44,.041,.6,.566,0xffc886);
   const sign=board(-2.91,4.548,-6.44,.54,.21,'#34222a',(c,w,h)=>
     label(c,'暂未开放',w/2,h/2,h*.52,'#ffe3aa',w*.88),-PI/2);
   sign.name='二楼门牌';
   ctx.interact(sign,()=>ctx.say(notice),1.45);
   b(-2.915,4.21,-6.15,.08,.06,.06,amber);glowAt(-2.96,4.98,-6.44,1.44,1.6,.4);
   for(let x of [-1.58,1.25]){
     b(x,4.59,-8.013,1.376,1.22,.098,beam,true);b(x,4.59,-8.079,1.23,1.1,.04,0x495372);
     for(let j=-3;j<=3;j++)b(x+j*.173,4.59,-8.122,.036,1.1,.054,iron)
   }
   for(let y of [1.1,1.96]){
     b(1.33,y,-8.21,1.1,.69,.371,0xb2a79e,true);
     rod(1.11,y,-8.4,1.11,y,-8.45,.262,iron);
     for(let j=-5;j<=5;j++) b(1.11,y+j*.043,-8.46,.46,.015,.016,slate)
   }
   for(let side of [-1,1]){
     for(let i=0;i<37;i++)b(side*2.532,.451,-.34-.205*i,.037,.885,.195,i%3===0?beam:0x633e32);
     for(let y of [.112,.901,2.618])b(side*2.502,y,-3.92,.088,.081,7.43,cedar)
   }
   for(let z of [-2.074,-3.1])b(-2.242,1.141,z,.411,.028,.017,slate);
   b(-1.954,.749,-2.58,.033,.19,1.12,iron,true);
   b(-1.921,.799,-2.58,.04,.053,.36,bronze);
   for(let j=0;j<15;j++) b(-1.893,2.3,-1.914-.094*j,.02,.18,.047,0x413c47);
   // Plaster recesses and three indigo prints on the aisle wall
   for(const [i,z] of [-1.3,-4.1,-5.33].entries()){
     b(2.492,1.792,z,.051,.899,.622,beam,true);
     board(2.46,1.792,z,.571,.851,'#edc286',(c,w,h)=>{
       const colors=['#1e3f5b','#7b362a','#464453'];
       c.fillStyle=colors[i];c.fillRect(12,12,w-24,h-24);
       c.fillStyle='#ffdda1';c.beginPath();c.arc(.425*w,.395*h,.239*w,0,2*PI);c.fill();
       for(let j=0;j<6;j++){
         c.fillStyle=['#a87954','#8c5d48','#603e39','#302939','#23283c','#171f33'][j];
         c.beginPath();c.moveTo(12,h-12);
         for(let a=0;a<35;a++)c.lineTo(12+(w-24)*a/34,h*(.41+j*.057+.052*Math.sin(a*.17+j+i*2)+.018*rand()));
         c.lineTo(w-12,h-12);c.fill()
       }
       label(c,['月 見 坂','炭 火 焼 鳥','宵 の 雨'][i],w*.5,h*.835,35,'#ffe0a6',w*.81)
     },-PI/2)
   }
   updateWashroom=makeWashroom(h,ctx);
   // Fixed jamb control stays accessible when the sliding panel is recessed.
   b(2.13,1.56,-6.18,.306,.337,.072,beam,true);
   doorControl=board(2.13,1.56,-6.224,.28,.302,'#283650',(c,w,h)=>{
     label(c,'关门',w/2,h*.39,h*.33,'#ffe8b7',w*.92);
     label(c,'押 す',w/2,h*.79,h*.15,'#ffce84');
   },PI);
   doorControl.name='卫生间内侧开关';
   doorLabel=board(2.13,1.56,-6.226,.28,.302,'#893d30',(c,w,h)=>{
     label(c,'开门',w/2,h*.39,h*.33,'#ffe8b7',w*.92);
     label(c,'使用中',w/2,h*.79,h*.15,'#ffce84');
   },PI);
   ctx.interact(doorControl,toggleDoor,2);
   doorLabel.name='卫生间内侧开关 · 开门';
   ctx.interact(doorLabel,toggleDoor,2);
   for(let x of [-1.29,1.52]){
     cy(x,2.662,-6.97,.218,.061,cream);glowAt(x,2.456,-6.96,1.86,1.94,.53)
   }
   for(let [x,w] of [[-1.485,.905],[1.357,1.15]]){
     const d=group(shop,'障子',x,0,-6.185);doors.push({x,w,d})
     d.userData.moving=true
   }
 });
 for(const {d,w} of doors)batch(d,()=>{
   b(0,1.054,0,w,2.104,.064,beam,true);
   b(0,1.38,.037,w-.142,1.137,.028,0xe1a467);
   for(let j=-2;j<=2;j++)b(j*w*.159,1.38,.061,.022,1.15,.028,cedar);
   for(let y of [1.092,1.687])b(0,y,.061,w-.114,.031,.033,cedar);
   b(w*.36,.941,.096,.046,.217,.027,bronze);
   b(w*.36,.941,-.062,.046,.217,.027,bronze);
   if(w>1){
     for(let i=-5;i<=5;i++)b(i*.097,1.061,-.038,.092,1.902,.012,i%2?0x844b31:0x935837);
     for(let y of [.139,.81,1.999])b(0,y,-.057,w-.091,.069,.036,0x563125,true);
     for(let i=-3;i<=3;i++)b(.125*i,1.402,-.051,.018,1.145,.015,0x643a2b);
     b(0,1.501,-.078,.331,.146,.03,0x412624,true);
     const handle=board(0,1.501,-.095,.31,.121,'#283650',(c,w,h)=>label(c,'点击开门',w/2,h/2,39,'#ffe5ac',w*.9),PI);
     handle.name='卫生间门内拉手';
     ctx.interact(handle,()=>{if(privacy)toggleDoor()},1.9);
     b(.386,1.065,-.066,.075,.368,.025,0x3b2b28,true);
     rod(.386,.931,-.118,.386,1.197,-.118,.017,0xe1af74);
     for(let y of [.949,1.179])rod(.386,y,-.118,.386,y,-.076,.015,bronze)
   }
 });
 const dial=group(shop,'時計盤',-.127,2.289,-6.007);dial.scale.x=shop.scale.y/shop.scale.x;
 for(let [len,width,color] of [[.098,.016,iron],[.153,.012,iron],[.16,.005,0xb12b22]]){
   let p=group(dial,'時計',0,0,hands.length*.004);hands.push(p);
   // Rotate in an unscaled dial frame.
   batch(p,()=>b(0,len*.394,0,width,len,.003,color))
 }
 const smoke=group(shop,'炭火'),sprites=[],sparks=[];
 batch(smoke,()=>{
   for(let j=0;j<12;j++) sprites.push(glowAt(-2.216,1.3,-2.12-.09*(j%11),.27,.57,.2,0xffefe0));
   for(let j=0;j<5;j++)sparks.push(glowAt(-2.142,1.2,-2.145-j*.221,.034,.087,.98,0xff9647))
 });
 const haze=new T.Mesh(new T.PlaneGeometry(1.15,.45),new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{clock:{value:0}},
   vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 v;uniform float clock;void main(){float f=sin(57.*v.x+sin(13.*v.y-clock*4.)*2.);gl_FragColor=vec4(1.,.63,.22,.048*pow(f*f,3.)*sin(v.x*3.14)*(1.-v.y));}'
 }));haze.rotation.y=PI/2;haze.position.set(-2.03,1.439,-2.588);smoke.add(haze);
 let near=false;
 function toggleDoor(){
   if(!inWashroom){ctx.say('请先走进卫生间，再按内侧开关。');return}
   if(closeDoor?.(!privacy)===false){ctx.say('请再往里走一步再关门。');return}
   privacy=!privacy;
   ctx.say(privacy?'门已关好。再按墙上开关或门内的牌子开门。':'门已打开。')
 }

 function tick(t,dt,eye){
   const reached=canClimb&&eye&&Math.abs(eye.x-stairs.x)<.425&&eye.z<stairs.end+.02&&eye.z>stairs.back;
   if(reached&&!atLanding)ctx.say(notice);
   atLanding=!!reached;
   const inside=eye&&eye.x>.69&&eye.x<2.57&&eye.z< -6.43&&eye.z> -7.83;
   if(inside&&!inWashroom)ctx.say('点击马桶坐下，点击水龙头开关水。转身可按墙上的开关关门。');
   inWashroom=!!inside;
   updateWashroom(t,inWashroom);
   if(!inside&&privacy){privacy=false;closeDoor?.(false)}
   doorLabel.visible=privacy;
   doorControl.visible=!privacy;
   for(const {x,w,d} of doors){
     const open=w>1 ? !privacy&&(inside||eye&&Math.abs(eye.x-x)<.9&&Math.abs(eye.z+6.185)<1.01)
       : eye&&Math.abs(eye.x-x)<w*.5+.31&&Math.abs(eye.z+6.185)<1.01;
     d.position.x=T.MathUtils.damp(d.position.x,open?x-w:x,12,dt)
   }
   hands.forEach((a,i)=>a.rotation.z=-[.85,3.86,1][i]-t*PI/[21600,1800,30][i]);
   let dist=Math.hypot((eye?.x??0)+2.2,(eye?.z??0)+2.6);
   near=dist<(near?9:7);smoke.visible=near;
   if(!smoke.visible)return;
   haze.material.uniforms.clock.value=t;
   sprites.forEach((s,j)=>{let k=(t*.56+j*.377)%1;s.position.y=1.202+k*.85;s.position.x=-2.18+.067*Math.sin(6*k+j);s.scale.set(.19+k*.265,.42+k*.336,1);s.material.opacity=.157*Math.sin(k*PI)});
   sparks.forEach((s,j)=>{let k=(t*.67+j*.318)%1;s.position.y=1.18+k*.837;s.visible=k<.39;s.position.x=-2.079+Math.sin(k*12+j)*.054;s.material.opacity=.99-2.4*k})
 }
 return {tick}
}
