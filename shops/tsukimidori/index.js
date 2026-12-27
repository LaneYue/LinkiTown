import {makeShelf} from './fixtures.js'
import {fitOut} from './shopwork.js'
import {shopDetails} from './details.js'
import tsukimiMenu from './menu.json' with {type:'json'}
import {drawingTools} from './drawing.js'
import {serve} from './service.js'

// Original shop coordinates are measured from the facade. Center its sliding
// door on the town walkway and apply the same transform to every footprint.
export function createShop(ctx) {
  // The street owns the camera. Mirror its rest state only for the active
  // seat, including when movement, a menu action or leaving the view ends it.
  let occupied=null;
  function clearSeat(){
    const previous=occupied;
    occupied=null;
    previous?.onStand();
  }
  if(ctx.rest && !ctx.sit){
    const street=ctx;
    function stand(){
      if(!occupied)return false;
      // Q or the menu may already have ended the rest before the next tick.
      if(street.resting!==false)street.rest(occupied.position,occupied.lookAt);
      clearSeat();
      return true;
    }
    ctx={...ctx,stand,sit(seat){
      stand();
      if(!street.rest(seat.position,seat.lookAt)){
        ctx.say('请靠近座位，直接点击坐垫。');
        return false;
      }
      occupied=seat;
      return true;
    }};
  }
  ctx.state.seatId=null;
  const host=drawingTools(ctx.lighting)
  const {T,batch,paint,texture,plane,box:b,shape,cylinder:cy,rod,glow,cube,sphere}=host;
  const X=0, Z=0, Y=0, PI=Math.PI;
  const dark=0x30202a,beam=0x57302a,cedar=0x88482d,bronze=0x93603e,oak=0xc58044,
    tile=0x323c57,slate=0x545c72,iron=0x242638,cream=0xffe7ab,amber=0xffbd62;
  let seed=963; const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const group=(parent,name,x=0,y=0,z=0)=>{
    const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g
  };
  const shop=group(ctx.root,"月見鳥 • TSUKIMIDORI",1.59,.052,1.24);
  shop.scale.set(1.25,.85,.81);
  // Map the lot's (0,1) doorway and 1.8 m clear opening into the original model.
  const doorX=-shop.position.x/shop.scale.x, doorZ=(1-shop.position.z)/shop.scale.z;
  const doorHalf=.9/shop.scale.x, left=doorX-doorHalf, right=doorX+doorHalf;
  const eye=new T.Vector3();
  const block=(x,y,z,w,h,d,c,rx=0,ry=0,rz=0)=>shape(cube,x,y,z,w,h,d,c,false,[rx,ry,rz]);
  const ball=(x,y,z,w,h,d,c)=>shape(sphere,x,y,z,w,h,d,c,false,[0,rand()*3,0]);
  // Keep the wider shell and the existing lot coordinates. Scale props about
  // their own pivots, so round sections stay round even in a stretched room.
  const aspect=shop.scale.z/shop.scale.x;
  function prop(name,x,y,z,draw){
    const g=group(shop,name,x,y,z);
    g.scale.x=aspect;
    batch(g,draw);
    return g;
  }
  const seats=[];
  function seatPad(id,x,y,z,geometry,color,view){
    const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({color}));
    host.finish(mesh.material,'lacquer')
    if(id.startsWith('bar-'))mesh.scale.x=aspect;
    mesh.name='座位 '+id;mesh.position.set(x,y,z);shop.add(mesh);
    seats.push({id,x,z,mesh,color,view});
  }
  function attachSeats(){
    const asLot=arr=>arr.map((value,i)=>value*shop.scale.getComponent(i)+shop.position.getComponent(i));
    const paintSeats=()=>{
      for(const s of seats)s.mesh.material.color.setHex(ctx.state.seatId===s.id?0xe28d54:s.color);
    };
    for(const s of seats)ctx.interact(s.mesh,()=>{
      if(ctx.state.seatId===s.id){
        if(ctx.stand?.())return;
        ctx.state.seatId=null;paintSeats();ctx.say('已起身。');
        return;
      }
      const sat=ctx.sit?.({position:asLot([s.x,s.view.eye,s.z]),lookAt:asLot(s.view.look),
        onStand(){if(ctx.state.seatId===s.id){ctx.state.seatId=null;paintSeats();ctx.say('已起身。');}}});
      if(ctx.sit && !sat)return;
      ctx.state.seatId=s.id;paintSeats();
      const isBar=s.id.startsWith('bar-');
      ctx.say((isBar?'吧台 '+(Number(s.id.split('-')[1])+1)+' 号':'靠窗座位')+(sat?'已入座。点桌上「お品書き」点单，移动即可起身。':'已选中。点桌上「お品書き」点单。'));
    },1.55);
    paintSeats();
  }
  function barrier(x,z,w,d){ctx.block(shop.position.x+shop.scale.x*x,shop.position.z+shop.scale.z*z,w*shop.scale.x,d*shop.scale.z)}
  function solid(x,y,z,w,h,d,c){b(x,y,z,w,h,d,c,true);barrier(x,z,w,d)}
  function label(c,s,x,y,size,color='#fff0cd',width=1000){
    c.fillStyle=color;c.font='bold '+size+'px "Yu Mincho","STKaiti","KaiTi","SimSun",serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,width)
  }
  function mark(c,x,y,r){
    c.save();c.translate(x,y);c.scale(r,r);c.fillStyle='#ffe099';
    c.fill(new Path2D('M.61 -.78 A1 1 0 1 0 .91 .43 A.85 .85 0 1 1 .61 -.78 M-.16 .32 Q.15 .26 .29 -.04 Q.50 -.33 .67 -.07 L.89 -.02 L.65 .04 Q.57 .56 .1 .47 L-.27 .57Z'));c.restore();
  }
  function board(x,y,z,w,h,bg,draw,rot=0,alpha=1){
    const W=Math.max(160,Math.round(Math.min(1200,520*w))),H=Math.max(96,Math.round(Math.min(1024,520*h)));
    return plane(texture(W,H,(c,u,v)=>{if(bg)paint(c,bg,0,0,u,v);draw(c,u,v)}),x,y,z,w,h,rot,alpha)
  }
  function wood(c,w,h){
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#442524');g.addColorStop(.45,'#81452a');g.addColorStop(1,'#301b20');paint(c,g,0,0,w,h);
    for(let i=0;i<150;i++)paint(c,rand()<.5?'#ed9b4820':'#24132138',rand()*w,rand()*h,rand()*w*.6,rand()*3);
    c.strokeStyle='#d79c59';c.lineWidth=3;c.strokeRect(9,9,w-18,h-18)
  }
  function vertical(text,fg='#382025'){return (c,w,h)=>[...text].forEach((ch,i)=>label(c,ch,w/2,h*(i+.5)/text.length,Math.min(w*.79,h/text.length*.86),fg))}
  const glowAt=(x,y,z,w,h,a=.36,color=0xff9034)=>glow(x,y,z,w,h,color,a)
  const endTile=new T.CircleGeometry(1,9);
  function roof(width,depth,base,rise,z,awning=false){
    const angle=Math.atan2(rise,depth),length=Math.hypot(depth,rise);
    for(const dir of awning?[1]:[-1,1]){
      const mid=z+dir*depth/2;
      block(0,base+rise/2,mid,width,.115,length,tile,dir*angle);
      for(let i=0;i<=Math.floor(width/.172);i++){
        const x=-width/2+.04+i*.172;
        rod(x,base+rise+.063,z,x,base+.063,z+dir*depth,.043,[0x49516a,slate,0x5a6377,0x505971][i%4]);
        // Disc ends cap the channels over the gutter.
        const facing=[0,dir>0?0:PI,0];
        shape(endTile,x,base+.07,z+dir*(depth+.018),.058,.058,1,0x404962,false,facing);
        shape(endTile,x,base+.07,z+dir*(depth+.023),.035,.035,1,slate,false,facing)
      }
      for(let i=1;i<=Math.round(depth/.32);i++){
        const k=i/Math.round(depth/.32);
        block(0,base+rise*(1-k)+.069,z+dir*k*depth,width,.024,.038,0x1e2943,dir*angle)
      }
      b(0,base-.038,z+dir*depth,width,.115,.095,iron,true);
      rod(-width/2,base,z+dir*depth,width/2,base,z+dir*depth,.048,slate);
      for(let i=-8;i<=8;i++)block(i*.33,base-.088,z+dir*(depth-.25),.083,.085,.52,beam,dir*angle)
    }
    if(!awning){
      const crest=base+rise;
      b(0,crest+.124,z,width,.178,.237,0x8d8d91);
      for(let i=0;i<3;i++)b(0,crest+.09+i*.069,z,width,.044,.29,0x3e475b);
      rod(-width/2,crest+.246,z,width/2,crest+.246,z,.101,slate);
      for(let j=-8;j<=8;j++)b(j*.35,crest+.19,z,.027,.28,.313,0x343951);
      for(let side of [-1,1]){
        const x=side*(width/2-.05);
        b(x,crest+.126,z,.17,.31,.48,tile);
        for(const dir of [-1,1])rod(x-side*.092,crest+.173,z+dir*.204,x+side*.104,crest+.173,z+dir*.204,.104,slate);
        rod(x-side*.1,crest+.317,z,x+side*.122,crest+.317,z,.166,0x404962);
        rod(x+side*.117,crest+.317,z,x+side*.141,crest+.317,z,.109,slate);
        const tri=new T.Shape();tri.moveTo(-4,0);tri.lineTo(4,0);tri.lineTo(0,1.5);tri.closePath();
        shape(new T.ExtrudeGeometry(tri,{depth:.1,bevelEnabled:false}),side*2.65,5.99,-4,1,1,1,0x87716a,false,[0,side*PI/2,0]);
        for(let dir of [-1,1])block(side*(width/2-.035),base+rise/2,z+dir*depth/2,.115,.2,length+.08,0x51404a,dir*angle)
      }
    }
  }
  const facade=group(shop,'商店 • facade');
  batch(facade,()=>{
    solid(-2.66,1.51,-4,.18,3.02,8,0x65443b);solid(2.66,1.51,-4,.18,3.02,8,0x65443b);
    solid(0,1.51,-7.91,5.32,3.02,.18,0x704e40);
    b(0,-.02,-3.99,5.5,.04,8.02,dark);
    for(let i=0;i<28;i++)b(-2.48+i*.184,0,-4,.18,.014,7.92,[0x724736,0x76503a,0x673c30,0x593329][i%4]);
    b(0,2.96,-4,5.48,.31,8,0x4d3029);
    for(let i=0;i<7;i++)b(0,2.77,-.37-i*1.18,5.26,.17,.15,beam,true);
    b(0,4.55,-4,5.47,2.89,7.98,0x746970,true);
    for(let y of [3.14,3.68,5.62,5.94])b(0,y,-4,5.6,.14,8.15,0x3d3032,true);
    for(let x of [-2.68,-.37,2.68])b(x,4.52,.025,.14,2.83,.12,0x3f2a29,true);
    for(let side of [-1,1]){
      for(let z of [-.08,-2.45,-5.5,-7.92])b(2.746*side,3,z,.11,5.95,.145,dark);
      cy(side*2.82,2.87,.18,.05,5.75,slate);
      for(let y of [.55,2.32,3.2,5])cy(side*2.82,y,.18,.064,.044,iron);
      rod(side*2.82,5.72,.18,side*2.82,5.8,.39,.05,slate)
    }
    roof(6.04,4.36,5.865,1.635,-4);
    // Reed screens roll up under the lintel. Keep the sash visible below.
    function screen(x,y,z,w,rows){
      for(let i=0;i<rows;i++)b(x,y-i*.042,z,w,.039,.027,[0xab7440,0x935c34,0xc18d51][i%3]);
      const end=y-rows*.042;
      rod(x-w/2-.024,end,z,x+w/2+.024,end,z,.052,0x855034);
      for(let d of [-.4,-.26,.26,.4]){
        b(x+d*w,(y+end)/2,z,.014,y-end+.04,.035,beam);
        b(x+d*w,end,z,.023,.095,.104,beam)
      }
    }
    // Upper shutters, shoji and a narrow metal railing.
    const leaf=new T.SphereGeometry(1,5,4);
    for(let x of [-1.5,1.1]){
      b(x,4.68,.035,1.95,1.45,.14,dark,true);
      b(x,4.68,.115,1.8,1.29,.025,x>0?0xe99e61:0x394465);
      const paper=texture(512,320,(c,w,h)=>{
        const g=c.createRadialGradient(w*.39,h*.51,12,w*.39,h*.51,w*.68);
        g.addColorStop(0,x>0?'#ffdb87':'#66758a');
        g.addColorStop(1,x>0?'#ac5936':'#222338');
        paint(c,g,0,0,w,h);
        for(let i=0;i<h;i+=3)paint(c,'#49322b10',0,i,w,1)
      });
      if(paper)plane(paper,x,4.68,.13,1.8,1.29);
      screen(x,5.36,.211,1.885,x<0?12:5);
      for(let j=-4;j<=4;j++)b(x+j*.21,4.68,.14,j===0?.067:.022,1.32,.038,0x342533);
      for(let y of [4.36,4.92])b(x,y,.158,1.89,.031,.03,dark);
      b(x,3.95,.19,2.05,.11,.44,beam,true);
      for(let y of [4.09,4.52])b(x,y,.38,1.97,.041,.047,iron);
      for(let j=-7;j<=7;j++)b(x+j*.137,4.23,.38,.018,.56,.019,iron);
      const cx=x+(x>0?.45:-.45);
      b(cx,4.11,.258,.817,.199,.193,0x834936);
      b(cx,4.21,.258,.85,.044,.221,0xb26e4b);
      for(let i=0;i<30;i++){
        const u=cx+.333*Math.sin(i*7.7),v=4.28+.154*Math.sin(i*1.1)**2;
        const tilt=.89*Math.sin(i*5);
        shape(leaf,u,v-.037,.27+.085*Math.cos(i*3),.048,.124,.041,
          [0x547449,0x425a38,0x849254,0x3b6246][i%4],false,[0,0,tilt]);
        if(i%5===0)shape(leaf,u,v+.037,.352,.039,.05,.036,i%2?0xffc598:0xd85840)
      }
    }
    // Timber brackets and shallow copper hoods protect the service windows.
    for(let x of [-1.58,1.25]){
      b(x,3.962,-8.149,1.528,.099,.302,cedar);
      block(x,5.293,-8.269,1.649,.078,.589,0x47635f,-.216);
      b(x,5.236,-8.543,1.666,.098,.054,0x314442);
      for(let s of [-1,1]){
        b(x+s*.681,5.202,-8.234,.067,.075,.467,beam);
        rod(x+s*.681,4.971,-8.078,x+s*.681,5.187,-8.411,.031,cedar)
      }
      for(let y of [4.27,4.68])b(x,y,-8.144,1.306,.032,.03,dark);
      screen(x,5.155,-8.193,1.27,x>0?9:5)
    }
    for(let x of [-2.59,-.21,2.58])b(x,4.561,-8.038,.106,2.69,.1,0x462e2c);
    cy(2.58,2.735,-8.165,.056,5.47,slate);
    rod(2.58,5.45,-8.165,2.58,5.855,-8.339,.056,slate);
    for(let y of [.45,1.92,3.45,4.91])cy(2.58,y,-8.165,.072,.047,iron);
    glowAt(1.13,4.73,.26,3.4,2.55,.24);
    // Keep static jambs and glazing outside the sliding panel's passage.
    solid((left-2.75)/2,1.21,-.09,2.75+left,2.42,.18,beam);
    solid((right+2.75)/2,.34,-.09,2.75-right,.68,.18,cedar);
    for(let i=0;i<34;i++){
      const x=-2.69+i*.163;if(x+.065<=left||x-.065>=right)b(x,.35,.013,.13,.69,.024,i%3?beam:cedar)
    }
    b(0,2.6,-.04,5.5,.88,.18,beam,true);
    for(let x of [-2.68,left-.07,right+.07,1.1,2.68])solid(x,1.33,.014,.14,2.66,.19,dark);
    for(let y of [.68,2.15,2.49])b(1.1,y,.046,3.24,.096,.15,cedar,true);
    for(let i=0;i<16;i++)b(-.44+i*.201,1.42,.045,.034,1.47,.072,beam);
    b(1.09,1.63,.06,3.2,.037,.064,beam);b(1.1,.72,.115,3.24,.062,.31,oak,true);
    const glass=board(1.065,1.418,.009,3.18,1.44,'#98bbd2',(c,w,h)=>{
      for(let i=0;i<390;i++)paint(c,'#fff',w*rand(),h*rand(),1.9,rand()**5*92+2)
    },0,.108);glass.material.side=T.DoubleSide;
    host.finish(glass.material,'glass')
    roof(5.82,.75,2.58,.38,-.035,true);
    b(0,2.474,.46,5.61,.1,.11,beam,true);
    for(let x of [-2.42,-.44,1.2,2.43]){
      cy(x,2.492,.32,.094,.08,iron);cy(x,2.444,.32,.071,.024,cream);glowAt(x,2.35,.34,1.28,1.4,.52)
    }
    b(-.23,3.34,.127,3.41,.93,.2,dark,true);
    board(-.23,3.34,.236,3.34,.86,null,(c,w,h)=>{
      wood(c,w,h);mark(c,w*.153,h*.49,h*.229);
      label(c,'月 見 鳥',w*.583,h*.421,h*.476,'#fff1cb');label(c,'炭 火 焼 鳥',w*.583,h*.808,h*.166,'#ffc373');
      paint(c,'#b13a2a',w*.883,h*.28,w*.057,h*.42);label(c,'月',w*.912,h*.4,h*.15);label(c,'見',w*.912,h*.589,h*.15)
    });
    for(let x of [-1.57,1.1]){
      rod(x,3.85,0,x,3.96,.49,.026,iron);cy(x,3.91,.49,.108,.102,dark);cy(x,3.848,.49,.092,.028,cream);glowAt(x,3.69,.57,1.8,1.24,.46)
    }
    b(2.48,3.942,.255,.52,1.86,.37,dark,true);
    board(2.48,3.942,.45,.434,1.758,'#d63c2d',vertical('炭火焼鳥','#fff4c5'));
    glowAt(2.5,3.989,.52,1.48,2.65,.37,0xff3d1e);
    b(right+.13,1.337,.165,.26,.59,.085,oak,true);
    board(right+.13,1.337,.213,.237,.578,'#edac5c',vertical('営業中'));
  });
  const door=group(shop,'引き戸',doorX,0,doorZ);
  door.userData.moving=true;
  door.scale.x=2*doorHalf/1.2;
  batch(door,()=>{
    for(let x of [-.567,.567])b(x,1.06,0,.066,2.12,.083,cedar,true);
    for(let y of [.08,.49,1.52,2.08])b(0,y,0,1.2,.075,.08,cedar);
    b(0,.28,0,1.16,.42,.049,beam);
    for(let i=-5;i<=5;i++)b(i*.099,1.28,0,.028,1.56,.046,cedar);
    board(0,1.266,-.027,1.14,1.59,'#ffbd64',()=>{},0,.14);
    b(-.46,1.02,.078,.045,.37,.058,bronze);
    board(.016,1.27,.061,.62,.148,'#5d3021',(c,w,h)=>label(c,'いらっしゃいませ',w/2,h/2,h*.59,'#fff0ce',w*.93));
    board(.016,1.094,.061,.56,.139,'#22243b',(c,w,h)=>label(c,'17:00–翌1:00',w/2,h/2,h*.62,'#fff0ce',w*.95))
  });
  const curtains=[];
  for(let i=0;i<3;i++){
    const g=group(shop,'暖簾 '+i,doorX+.612*(i-1),2.415,.269);curtains.push(g);
    batch(g,()=>{
      const cloth=board(0,-.235,0,.597,.47,'#23354e',(c,w,h)=>{
        for(let j=0;j<w;j++)paint(c,'rgba(3,7,34,'+(.196+.115*Math.sin(j*.046+i)+.06*rand())+')',j,0,1,h);
        for(let j=0;j<h;j+=3)paint(c,'#bbcaff0a',0,j,w,1);
        label(c,'月見鳥'[i],w*.5,h*.56,h*.43);
        if(i===0)mark(c,w*.48,h*.173,h*.098);else label(c,i===1?'炭 火':'焼 鳥',w/2,h*.17,h*.096,'#e7c590');
        paint(c,'#ad8354',0,h-12,w,2)
      });cloth.material.side=T.DoubleSide;
      for(let x of [-.205,.205])b(x,.016,0,.074,.101,.016,0x253152)
    })
  }
  const lantern=group(shop,'紅提灯',-2.414,2.414,.509);
  lantern.scale.x=aspect;
  batch(lantern,()=>{
    cy(0,-.117,0,.016,.235,iron);
    const profile=[[.15,-1.138],[.206,-1.083],[.259,-.988],[.273,-.822],[.273,-.525],[.255,-.378],[.207,-.288],[.15,-.246]];
    const paper=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),32);
    const map=texture(768,512,(c,w,h)=>{
      let grad=c.createLinearGradient(0,0,0,h);
      for(let [k,color] of [[0,'#9d1820'],[.26,'#ff5426'],[.5,'#ff7739'],[.78,'#f84918'],[1,'#901328']])grad.addColorStop(k,color);
      paint(c,grad,0,0,w,h);
      for(let j=0;j<24;j++)paint(c,'#5e14104d',0,j*h/24,w,2);
      for(let x of [0,w/2,w])for(let j=0;j<3;j++)label(c,'焼き鳥'[j],x,h*(.244+.257*j),122,'#36161b')
    });
    lantern.add(new T.Mesh(paper,new T.MeshBasicMaterial({map,side:T.DoubleSide})));
    for(let y of [-.249,-1.142])cy(0,y,0,.169,.08,iron);
    glowAt(0,-.684,.082,2.4,2.68,.75,0xff431c)
  });
  const props=group(shop,'Street furniture');
  batch(props,()=>{
    // Three ribbed washi shades under the eave share one turned profile.
    const shade=new T.LatheGeometry([[.085,-.199],[.137,-.146],[.155,-.063],[.155,.063],[.137,.146],[.085,.199]]
      .map(([r,y])=>new T.Vector2(r,y)),18);
    for(let x of [.383,1.272,2.161]){
      const z=.46,y=2.101;
      cy(x,2.367,z,.012,.151,iron);
      shape(shade,x,y,z,aspect,1,1,0xffce78);
      for(let d of [-1,1]){
        b(x,y+d*.2,z,.128,.039,.184,dark);
        for(let j=1;j<=3;j++){
          const r=[0,.158,.151,.137][j];
          shape(new T.CylinderGeometry(1,1,1,16,1,true),x,y+d*j*.048,z,r*aspect,.009,r,0xb87940)
        }
      }
      board(x,y,z+.158,.128,.184,null,(c,w,h)=>mark(c,w/2,h/2,43)).material.color.setHex(0x582b22);
      glowAt(x,y,z+.176,.746,.938,.41)
    }
    const boardX=-2.4;
    rod(doorX-.96,2.455,.27,doorX+.96,2.455,.27,.026,bronze);
    for(let [x,z,w,d] of [[boardX,.67,1.42,1.3],[2.146,.49,1.44,.98],[.24,.33,1.34,1.3],[-4.09,.61,.91,.87],[2.96,.61,.91,.87]])host.shade(x,-.026,z,w,d,.83);
    for(let x of [boardX-.31,boardX+.31]){
      block(x,.567,.648,.058,1.151,.062,oak,-.19);
      block(x,.567,.452,.058,1.151,.062,cedar,.19)
    }
    barrier(boardX,.63,.74,.57);
    b(boardX,.642,.79,.72,.991,.065,bronze,true);
    board(boardX,.645,.83,.657,.912,'#152e2a',(c,w,h)=>{
      label(c,'月見鳥',w*.5,h*.112,56);label(c,'ご案内',w*.5,h*.269,47,'#ffdf72');
      label(c,'店内のカウンターで',w*.5,h*.423,36,'#fff3d8',w*.933);
      label(c,'ご注文ください',w*.5,h*.548,33,'#fff3d8',w*.94);
      label(c,'全 15 品',w*.5,h*.69,43,'#ffdb58');
      paint(c,'#ffb42d',146,369,47,66);paint(c,'#fff7d7',143,365,53,16);
      c.strokeStyle='#ffecb7';c.lineWidth=6;c.strokeRect(193,387,19,32)
    });
    for(let i=0;i<2;i++){
      let y=i*.3;
      for(let x of [.042,.616])b(x,y+.154,.397,.042,.29,.396,0xf99424);
      for(let z of [.207,.595])for(let j=0;j<3;j++)b(.33,y+.061+j*.096,z,.609,.064,.039,0xffae27);
      for(let j=0;j<4;j++)cy(.121+j*.14,y+.194,.394,.047,.318,0x403630);
      board(.33,y+.151,.617,.446,.102,'#fbbc33',(c,w,h)=>label(c,'月見麦酒',w/2,h/2,49,'#353653'))
    }
    barrier(.32,.39,.653,.477);cy(-.243,.281,.465,.126,.55,slate);cy(-.243,.566,.465,.14,.036,0xbab2a6);
    for(let i=-1;i<=1;i++){
      block(-.24+.086*i,.787,.47,.046,.515,.05,[0x6695c3,0x415469,0xbbb3a4][i+1],0,0,-i*.15);
      cy(-.24+i*.125,1.075,.47,.019,.133,cream)
    }
    barrier(-.242,.467,.256,.284);
    solid(2.146,.56,.495,.735,1.114,.1,oak);
    board(2.146,.629,.556,.684,.91,'#241f27',(c,w,h)=>{
      label(c,'お 品 書 き',w/2,43,44,'#ffd694');
      tsukimiMenu.slice(0,7).forEach(({ja,priceJPY},i)=>{
        label(c,ja,108,111+i*51,35);label(c,priceJPY+'円',276,111+i*51,32,'#ffc56d')
      })
    });
    for(let x of [-4.09,2.94]){
      barrier(x,.6,.41,.37);cy(x,.23,.62,.206,.457,0x69403c);cy(x,.43,.62,.238,.088,0xab6141);
      for(let j=0;j<34;j++){
        let dx=rand()-.5,h=.51+rand()*.873,dz=rand()*.57+.29;
        rod(x,.43,.62,x+dx*.67,h,dz,.009,0x516637);
        ball(x+dx*.67,h,dz,.115,.093,.119,[0x668155,0x36624d,0x689456,0x2d5a4f][j%4])
      }
    }
  });

  // Visible first-floor layout. Separate batches keep moving parts out of static geometry.
  let reader;
  const room=group(shop,'一階');
  batch(room,()=>{
    // Vary grain and joints independently of the seeded food and plants.
    function planks(x,y,z,w,d,n,floor=false){
      const map=texture(floor?640:384,640,(c,u,v)=>{
        const step=u/n;
        paint(c,floor?'#321f20':'#af612d',0,0,u,v);
        for(let i=0;i<n;i++){
          const offset=i*step;
          paint(c,(floor?['#724736','#76503a','#673c30','#5e392e']:['#d98b4a','#e59c57','#edaa62'])[i%(floor?4:3)],offset,0,step-1,v);
          const knot=130+(i*153)%373;
          if(floor)paint(c,'#311f1d99',offset,knot+79,step,1);
          for(let k=1;k<step;k+=1.3+1.08*Math.sin(i+k*2.11)**2){
            c.beginPath();
            for(let j=0;j<=v;j+=8){
              const wave=.55*Math.sin(j*.031+i+k*.18)+.45*Math.sin(j*.018+i+k*.1);
              const sway=wave*(.59+2.54*Math.exp(-(((j-knot)/34)**2)));
              c.lineTo(offset+k+sway,j)
            }
            c.strokeStyle=Math.sin(k*6.3+i)>0?'#45191515':'#fff6ae0e';c.stroke()
          }
        }
        const g=c.createLinearGradient(0,0,u,0);
        g.addColorStop(0,floor?'#180e1abe':'#621d1940');g.addColorStop(.57,'#ffa84606');
        g.addColorStop(1,floor?'#180e1a92':'#ffefb24d');paint(c,g,0,0,u,v)
      });
      if(map){
        const top=plane(map,x,y,z,w,d)
        top.rotation.x=-PI/2
        host.finish(top.material,'wood',true)
      }
    }
    planks(.004,.0085,-4,5.152,7.92,28,true);
    planks(-.745,1.093,-3.48,.689,3.938,3);
    b(-.398,1.032,-3.48,.012,.012,3.937,0xffc076);
    b(-.398,.991,-3.48,.012,.023,3.937,0x9b5031);
    for(let side of [-1,1]){
      b(side*2.556,1.81,-4,.026,1.86,7.67,0xb67b53);
      for(let i=0;i<6;i++)b(side*2.518,1.446,-.226-i*1.454,.098,2.867,.105,beam)
    }
    b(-.745,.522,-3.48,.65,1.045,3.9,cedar,true);
    // A full-height footprint would block oblique clicks above the countertop.
    if(ctx.cuboid){
      const height=shop.position.y+1.092*shop.scale.y;
      ctx.cuboid(shop.position.x-.745*shop.scale.x,height/2,shop.position.z-3.48*shop.scale.z,
        .677*shop.scale.x,height,3.94*shop.scale.z);
    }else{
      barrier(-1.047,-3.48,.046,3.9);
      barrier(-.745,-1.554,.65,.048);
      for(let i=0;i<=6;i++)barrier(-.365,-1.64-i*.62,.033,.115);
    }
    solid(-.495,.522,-5.73,1.15,1.045,.6,cedar);
    b(-.745,1.036,-3.48,.691,.112,3.94,0xf1a55b,true);
    b(-.495,1.036,-5.73,1.176,.112,.62,0xe29b59,true);
    for(let i=0;i<22;i++)b(-.405,.526,-1.594-i*.179,.04,.925,.022,beam);
    rod(-.319,.235,-1.6,-.319,.235,-5.293,.022,bronze);
    solid(-2.262,.436,-3.48,.6,.872,3.9,0x574749);
    b(-2.25,.905,-3.48,.628,.085,3.91,0xb9a494);
    b(-2.285,2.365,-2.58,.76,.45,1.5,0x635961,true);
    b(-2.285,2.149,-2.58,.77,.04,1.51,0xdec5a2);
    cy(-2.28,2.69,-2.58,.174,.3,slate);
    b(-2.235,1.024,-2.58,.413,.202,1.219,iron,true);
    glowAt(-2,1.48,-2.634,1.51,1.35,.43);
    // Small iron pans hang on the clear wall before the grill.
    rod(-2.467,2.061,-.393,-2.467,2.061,-1.509,.019,bronze);
    for(let z of [-.414,-1.477])rod(-2.547,2.061,z,-2.467,2.061,z,.024,bronze);
    const panRim=new T.TorusGeometry(1,.057,4,22);
    for(let [z,r] of [[-.575,.136],[-.938,.166],[-1.302,.153]]){
      rod(-2.467,2.061,z,-2.423,2.007,z,.011,0xeeb660);
      rod(-2.423,2.011,z,-2.423,1.76,z,.027,0x78412b);
      cy(-2.423,1.788,z,.029,.043,0xc28750);
      rod(-2.423,1.766,z,-2.423,1.638,z,.018,slate);
      rod(-2.463,1.595,z,-2.389,1.595,z,r,iron);
      rod(-2.389,1.595,z,-2.381,1.595,z,r*.74,0x40404e);
      shape(panRim,-2.389,1.595,z,r,r,r,slate,false,[0,PI/2,0])
    }
    function setTable(x,y,z){
      b(x,y+.006,z+.05,.175,.014,.241,0x632d20);
      cy(x,y+.059,z,.041,.093,0x35191a);
      cy(x,y+.058,z,.042,.039,cream);
      shape(new T.CylinderGeometry(.021,.04,.034,12),x,y+.118,z,1,1,1,0x482321);
      cy(x,y+.149,z,.026,.031,0xcb4025);b(x+.022,y+.159,z,.042,.012,.018,0xb1391e);
      b(x,y+.023,z+.121,.154,.025,.065,cream);
      for(let d of [-1,1])b(x+d*.051,y+.036,z+.121,.006,.003,.063,0xa86742)
    }
    function lamp(x,z,h){
      cy(x,(2.83+h)/2,z,.009,2.83-h,iron);cy(x,h+.08,z,.048,.144,bronze);
      shape(new T.CylinderGeometry(.052,.184,.15,16),x,h,z,1,1,1,0x9e5332);
      cy(x,h-.078,z,.174,.022,cream);ball(x,h-.086,z,.066,.062,.066,cream);glowAt(x,h-.147,z,1.6,1.29,.61)
    }
    const piping=new T.TorusGeometry(.169,.006,4,20);
    const footrest=new T.TorusGeometry(.154,.011,5,16);
    const cushion=new T.LatheGeometry([[0,-.042],[.156,-.042],[.17,-.027],[.17,.012],[.16,.031],[.139,.039],[0,.042]]
      .map(([r,y])=>new T.Vector2(r,y)),20);
    const pad=new T.Shape();
    pad.moveTo(-.177,-.19);pad.lineTo(.177,-.19);pad.quadraticCurveTo(.188,-.19,.188,-.179);
    pad.lineTo(.188,.179);pad.quadraticCurveTo(.188,.19,.177,.19);pad.lineTo(-.177,.19);
    pad.quadraticCurveTo(-.188,.19,-.188,.179);pad.lineTo(-.188,-.179);pad.quadraticCurveTo(-.188,-.19,-.177,-.19);
    const diningPad=new T.ExtrudeGeometry(pad,{depth:.04,bevelThickness:.014,bevelSize:.014,bevelSegments:2,curveSegments:3}).center().rotateX(-PI/2);
    for(let i=0;i<6;i++){
      const z=-1.88-i*.62;
      seatPad('bar-'+i,-.17,.688,z,cushion,0xb53929,
        {eye:1.50,look:[-.936,1.25,z-.138]});
      prop('丸椅子 '+i,-.17,0,z,()=>{
        cy(0,.633,0,.164,.04,0x562822);
        cy(0,.63,0,.166,.011,0xcc8e52);
        shape(piping,0,.699,0,1,1,1,0x762525,false,[PI/2,0,0]);
        shape(footrest,0,.221,0,1,1,1,0xa8734e,false,[PI/2,0,0]);
        for(let j=0;j<4;j++){
          const x=Math.sin(j*PI/2+.78),d=Math.cos(j*PI/2+.78);
          rod(x*.116,.636,d*.116,x*.174,.01,d*.174,.018,iron)
          cy(x*.172,.042,d*.172,.021,.061,0x493536)
        }
      });
      b(-.684,1.094,z,.411,.002,.471,0x763527);
      for(const d of [-1,1])b(-.684,1.095,z+d*.206,.405,.001,.009,0xe5af6a);
      prop('卓上セット '+i,-.975,0,z+.087,()=>setTable(0,1.097,0));
      if(i%2===0)lamp(-.769,z-.21,2.15)
    }
    for(let i=0;i<2;i++){
      let z=-1.655-i*2.35,x=1.83;
      b(x,.702,z,.65,.078,.65,0xe29c59,true);
      planks(x,.742,z,.648,.648,5);
      b(x,.651,z,.609,.031,.611,0x793b29);
      b(x,.639,z,.597,.014,.601,0xd9974a);
      b(x,.091,z,.183,.032,.183,bronze);
      host.shade(x,.012,z,.881,.948,.89);
      // Leave the whole plate area clear of v1's vertical sight blockers.
      barrier(x+.305,z,.04,.63);
      for(const side of [-1,1])barrier(x-.28,z+side*.283,.096,.069);
      b(x,.339,z,.113,.677,.113,beam);b(x,.045,z,.457,.068,.45,iron);
      prop('卓上セット 窓 '+i,x+.26,0,z,()=>setTable(0,.743,0));lamp(x,z,2.116);
      for(let d of [-1,1]){
        const q=z+d*.584;
        seatPad('table-'+i+'-'+d,x,.451,q,diningPad,0xa93725,
          {eye:1.34,look:[1.606,.903,z-.173]});
        b(x,.412,q,.412,.037,.416,cedar);
        for(let k of [-1,1]){
          b(x+k*.202,.442,q,.004,.006,.362,0x772e21);
          b(x,.442,q+k*.204,.358,.006,.004,0x772e21)
        }
        b(x,.93,q+d*.174,.419,.055,.059,0x693724);
        barrier(x,q+d*.133,.305,.09);
        for(let side of [-.164,.164]){
          b(x+side,.47,q+d*.174,.047,.93,.048,beam);
          b(x+side,.215,q-d*.174,.047,.43,.048,beam)
          b(x+side,.18,q,.024,.028,.327,cedar);
          for(let t of [-1,1])b(x+side,.068,q+t*.174,.049,.018,.05,0xba8148)
          for(let j=0;j<3;j++)rod(x+side,.708+j*.1,q+d*.19,x+side,.708+j*.1,q+d*.204,.012,0xf0bb6f)
        }
        for(let j=0;j<3;j++)b(x,.708+j*.1,q+d*.174,.309,.066,.039,oak)
      }
    }
    // Small table objects and pools of light. The floor shadow uses the host texture.
    for (let s of seats){
      host.shade(s.x,.012,s.z,.82*aspect,.82,.62);
      const bar=s.id.startsWith('bar'), h=bar?1.096:.743;
      const dir=s.id.endsWith('--1')?1:-1;
      for(let k=0;k<2;k++){
        if(bar) rod(-.48+k*.017,h+.009,s.z-.115,-.48+k*.017,h+.009,s.z+.115,.005,0x462825);
        else rod(s.x-.165,h+.009,s.z+dir*(.276+.016*k),s.x+.045,h+.009,s.z+dir*(.276+.016*k),.005,0x462825);
      }
    }
    for(let [x,w] of [[-2.249,.643],[-.125,1.828],[2.25,.64]])solid(x,1.38,-6.087,w,2.76,.104,cedar);
    const signBackingZ=-6.033,signBackingDepth=.03;
    b(-.138,1.455,signBackingZ,1.54,1.096,signBackingDepth,beam);
    const rearSign=board(-.132,1.517,signBackingZ+signBackingDepth/2+.008,1.342,.837,'#452629',(c,w,h)=>{
      wood(c,w,h);mark(c,w*.248,h*.47,h*.197);label(c,'月見鳥',w*.62,h*.44,h*.248);
      label(c,'炭 火 焼 鳥',w*.61,h*.73,h*.107,'#fed583')
    });
    rearSign.name='月見鳥 后墙木牌';
    for(let j=0;j<4;j++)b(-.74+j*.407,.5,-5.992,.025,1,.026,beam);
    board(-.127,2.289,-6.017,.472*shop.scale.y/shop.scale.x,.472,null,(c,w,h)=>{
      c.translate(w/2,h/2);c.scale(1,h/w);
      for(let [r,color] of [[.5,'#37202a'],[.433,'#ffe5af']]){
        c.fillStyle=color;c.beginPath();c.arc(0,0,w*r,0,PI*2);c.fill()
      }
      for(let j=0;j<12;j++){c.rotate(PI/6);paint(c,'#392128',-3,-w*.389,6,w*.073)}

    },0,.999);
    glowAt(-.24,1.879,-5.79,2.2,1.84,.35);
    solid(.635,1.38,-6.95,.115,2.76,1.708,beam);
    for(let [x,s] of [[-1.483,'仕込み'],[1.358,'お手洗い']]){
      b(x,2.447,-6.07,1.156,.66,.178,beam);
      board(x,2.39,-5.967,.728,.251,'#ecc18b',(c,w,h)=>label(c,s,w*.5,h*.5,66,'#492621'))
    }
    reader=makeShelf({host,b,barrier,label,PI,glowAt,board,shop,group,batch},ctx);

  });
  const coals=new T.Mesh(new T.BoxGeometry(.036,.055,1.157),new T.MeshBasicMaterial({color:0xff6120}));
  coals.position.set(-2.024,1.1,-2.58);shop.add(coals);
  const context={host,prop,aspect,T,shop,group,batch,b,cy,block,ball,rod,board,label,glowAt,solid,barrier,mark,iron,beam,cedar,cream,amber,oak,slate,bronze,PI,rand,X,Y,Z,shape,seats,inside};
  const details=shopDetails(context,ctx),works=fitOut(context,ctx);
  attachSeats();
  ctx.lighting?.floorShadow?.(.06,[-1.62,-5.16,4.78,1.17])
  const service=serve(ctx,context);
  let opening=0,wasInside=false;
  function inside(x,z){return Math.abs(x)<2.75&&z<0&&z> -8}
  return {dispose:service.dispose,update({time,dt,player,inside,resting}){
    if(occupied && resting===false)clearSeat();
    const p=player?eye.copy(player).sub(shop.position).divide(shop.scale):null;
    if(inside&&!wasInside)ctx.say('欢迎光临月見鳥！点坐垫入座，点桌上的「お品書き」立牌看菜单。')
    wasInside=inside;
    works.tick(dt,time,p,false);
    details.tick(time,dt,p);
    reader.tick(p);
    service.tick(time,p);
    const near=p&&Math.abs(p.x-doorX)<1.4&&Math.abs(p.z-doorZ)<1.8;
    opening=T.MathUtils.damp(opening,near?2*doorHalf+.03:0,10,dt);
    door.position.x=doorX+opening;
    lantern.rotation.z=Math.sin(time*1.48)*.038;
    curtains.forEach((g,i)=>g.rotation.x=-.046+.057*Math.sin(time*1.77+i*.63));
    coals.material.color.setRGB(.92,.088+.051*Math.sin(7*time),.012)
  }}
}
