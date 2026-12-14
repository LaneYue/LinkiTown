// Local metres. The host flattens each static serving into a single vertex-colour batch.
export function plateFood(h,item,portion){
 const {T,group,shop,batch,b,ball,block,cy,rod,shape,board,label,mark,glowAt,PI,cream,iron,amber,host}=h;
 const root=group(shop,'膳 '+item.id,-.026,1.106,-3.43);

 const id=item.id,n=item.left,glass=['draft_beer','highball','oolong_tea'].includes(id),beer=id==='draft_beer';
 const curved=new T.SphereGeometry(1,14,9);
 const smooth=(x,y,z,w,h,d,c)=>shape(curved,x,y,z,w,h,d,c);
 const wisps=[],bubbles=[];let sharedShadow;
 const ring=(x,y,z,r,t,c)=>shape(new T.TorusGeometry(r,t,6,32),x,y,z,1,1,1,c,false,[PI/2,0,0]);
 const taper=(y,r1,r2,height,c)=>shape(new T.CylinderGeometry(r1,r2,height,32),0,y,0,1,1,1,c);
 function brand(x,y,z,w){
   const m=board(x,y,z,w,w,null,(c,w,h)=>mark(c,w/2,h/2,w*.44),0,.99);m.rotation.x=-PI/2
 }
 function plate(){
   b(0,.003,0,.253,.009,.126,0x141522);
   b(0,.01,0,.278,.008,.143,0x33313c);
   for(let d of [-1,1]){block(0,.017,d*.071,.28,.009,.013,iron,-d*.43);block(d*.137,.017,0,.012,.009,.147,iron,0,0,d*.43)}
   brand(-.118,.015,.05,.027)
 }
 function skewer(z,k,count,kind){
   rod(-.113,.028,z,.111,.028,z,.0027,0xd0a365);
   for(let j=0;j<count;j++){
     let x=-.081+j*.039;
     const c=kind==='sunagimo'?0x993c27:kind==='kawa'?0xcb7831:kind==='negima'&&j%2?0x94a737:kind==='bonjiri'?0xef9f44:0xc05822;
     if(kind==='kawa')for(let a=-2;a<=2;a++)block(x+a*.007,.034,z,.01,.033,.036,c,0,.12,a%2?.24:-.24);
     else if(kind==='tsukune')smooth(x,.035,z,.021,.022,.022,0xad5021);
     else if(kind==='tebasaki'){ball(x,.035,z,.026,.019,.036,0xd68436);rod(x,.038,z,x+.012,.04,z+.039,.005,cream)}
     else if(kind==='negima'&&j%2){rod(x-.017,.034,z,x+.017,.034,z,.018,0xb6bb46);rod(x-.008,.034,z,x+.005,.034,z,.0185,0xe3d578)}
     else if(kind==='sunagimo'){ball(x-.007,.033,z-.004,.017,.02,.016,c);ball(x+.006,.032,z+.009,.017,.016,.013,0x983421)}
     else if(kind==='bonjiri'){smooth(x,.034,z,.021,.016,.023,c);smooth(x-.006,.043,z,.012,.013,.015,0xe99334)}
     else {block(x,.031,z,.033,.025,.03,c,.12*j,.12*(k-j),.12);ball(x+.002,.038,z,.021,.017,.021,c)}
     for(let a=-1;a<=1;a++)block(x+a*.009,.051,z+.002*a,.004,.003,.024,a?0x813413:0x532116,0,.37,.12);
     ball(x-.006,.053,z-.008,.006,.002,.003,0xffd076)
   }
 }
 batch(root,()=>{
   sharedShadow=host.shade(0,0,0,glass?.129:.342,glass?.121:.222,.77);
   if(glass){
     cy(0,.001,0,.052,.004,0x273047);ring(0,.004,0,.048,.0015,0xe9c47c);
     portion.wall.visible=true;root.add(portion.wall);
     taper(.009,.036,.035,.015,0xb9bfbe);ring(0,.175,0,.039,.002,0xf0f1eb);
     if(beer){
       shape(new T.TorusGeometry(.044,.006,7,22),.035,.092,0,.83,1,1,0xc8c7ba);
       board(0,.098,.039,.053,.061,'#172545',(c,w,h)=>{label(c,'TSUKIMI',w/2,h*.2,25,'#ffd881',w*.94);label(c,'Premium',w/2,h*.5,35,'#ffe9af',w*.92);label(c,"BEER",w/2,h*.77,29,'#ffc769')});
       for(let j=0;j<14;j++){let a=j*2.4;ball(.038*Math.cos(a),.036+.12*((.63*j)%1),.038*Math.sin(a),.0017,.0029,.0018,0xd5e5df)}
     }
     if(n){
       const top=.016+n*.065;
       taper((top+.016)/2,.036,.032,top-.016,beer?0xff9010:id==='highball'?0xebaf50:0x8d4819);
       if(beer){
         taper(top+.011,.037,.036,.022,0xfff1ca);
         for(let j=0;j<28;j++)ball(.028*Math.sin(j*.71),top+.019+.004*Math.cos(j),.027*Math.cos(j*.71),.009,.007,.01,0xfff8df);
         for(let j=0;j<n*4;j++)bubbles.push(glowAt(.023*Math.sin(j),.054,.027*Math.cos(j),.009,.011,.91,cream))
       }else if(id==='highball'){
         for(let j=0;j<3;j++)block(.017*Math.sin(j*2),top,.015*Math.cos(j*2),.023,.024,.02,0xe1ddcc,.38,j,.37);
         rod(-.031,top+.014,.002,-.026,top+.014,.004,.027,0xffd349)
       }
     }
   }else if(id==='chicken_shoyu_ramen'){
     taper(.011,.054,.052,.02,0x202740);shape(new T.CylinderGeometry(.109,.051,.069,36,1,true),0,.051,0,1,1,1,0x35416b);
     ring(0,.083,0,.109,.004,cream);ring(0,.077,0,.105,.002,amber);
     // Open inner wall, so soup really drops below the rim.
     const lining=new T.Mesh(new T.CylinderGeometry(.108,.052,.068,36,1,true),new T.MeshBasicMaterial({color:0xffe3b9,side:T.DoubleSide}));lining.position.y=.052;root.add(lining);
     const y=.022+n*.017,rad=.053+n*.016;
     taper(y,rad,rad-.004,.006,n?0x9f4b18:0xeacc9f);
     if(n){
       for(let j=0;j<7*n;j++){
         let x=.42*rad*Math.sin(j*3.3),z=.41*rad*Math.cos(j*1.63);
         ring(x,y+.005+j*.00021,z,rad*.32,.0024,0xffcb61)
       }
       if(n>1){smooth(.044,y+.017,.037,.032,.016,.025,cream);smooth(.044,y+.031,.037,.017,.005,.014,0xff9419)}
       for(let j=0;j<n;j++){let x=-.053+j*.029;ball(x,y+.013,-.031,.033,.01,.031,0xcd6b42);ring(x,y+.021,-.031,.018,.003,0xffbc7d)}
       if(n===3)for(let j=0;j<2;j++)block(-.067+j*.034,y+.037,-.056,.04,.075,.003,0x293725,-.36,0,.22-j*.26);
       for(let j=0;j<n*7;j++)ring(-.027+.024*Math.cos(j*2.4),y+.014,.025+.017*Math.sin(j*2.7),.005,.0018,j%2?0x7fa838:0x497535)
     }
   }else{
     plate();
     if(id==='mentaiko_zucchini')for(let j=0;j<n;j++){
       let x=-.087+j*.057;cy(x,.026,0,.032,.023,0x4f802d);cy(x,.039,0,.028,.004,0xe6ce79);
       for(let k=0;k<32;k++){let r=.024*Math.sqrt(k/32);ball(x+r*Math.cos(k*2.4),.044+.003*(k%2),r*Math.sin(k*2.4),.004,.004,.005,k%3?0xf98157:0xffb478)}
       for(let k=-1;k<2;k++)block(x+.011*k,.05,0,.003,.002,.033,0x85391e,0,.21)
     }
     else if(id==='edamame')for(let j=0;j<n*3;j++){
       let x=.073*Math.sin(j*2.4),z=.042*Math.cos(j*2.4);
       for(let k=-1;k<2;k++)ball(x+k*.014,.027+j*.001,z+.006*k,.013,.009,.009,k?0x799824:0x98ae33)
     }
     else if(id==='yaki_onigiri')for(let j=0;j<n;j++){
       let x=j*.081-(n-1)*.04;
       for(let k=0;k<11;k++)b(x,.022+k*.006,0,.079-.0057*k,.008,.052,k%3?0xe39d45:0xd78033);
       for(let k=0;k<72;k++){let a=k%10;ball(x+Math.sin(k*3.1)*(.038-.0029*a),.023+a*.006,.027,.003,.002,.002,k%4?0xffca73:0x8a3913)}
       b(x,.032,.03,.036,.032,.002,0x242926)
     }
     else if(id==='assorted_yakitori')for(let j=0;j<3;j++)skewer((j-1)*.044,j,j<n?4:0,['negima','tsukune','momo'][j]);
     else skewer(0,0,n,id)
   }
   if(n&&!glass&&id!=='edamame')for(let j=0;j<4;j++)wisps.push(glowAt(0,0,0,.048,.14,.12,cream))
 },portion.food);
 curved.dispose();
 function tick(time,reduced){
   let age=time-item.picked,heat=Math.max(0,1-age/(id==='chicken_shoyu_ramen'?58:22));
   wisps.forEach((s,j)=>{let k=(time*.69+j*.27)%1;s.visible=!reduced&&heat>0;s.position.set(.053*Math.sin(j*2+2*k),.088+.177*k,.02*Math.cos(j));s.material.opacity=.26*Math.sin(k*PI)*heat});
   bubbles.forEach((s,j)=>{s.visible=!reduced;s.position.y=.022+.06*n*((2*time+j*.238)%1)})
 }
 function remove(){
   // These two meshes stay registered with the shop until it is unloaded.
   for(const mesh of [portion.food,portion.wall]){
     mesh.visible=false
     mesh.removeFromParent()
   }
   root.removeFromParent()
   root.traverse(o=>{
     if(!o.material)return
     if(!o.isSprite)o.geometry?.dispose()
     if(o.material.map&&!o.isSprite&&o!==sharedShadow)o.material.map.dispose()
     o.material.dispose()
   })
 }
 return {root,tick,remove,glass}
}
