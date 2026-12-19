import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {sleeveCanvas} from './sleeves.js';

const TAU = Math.PI * 2, TILE_COUNT = 3;
const clamp01 = n => Math.min(1, Math.max(0, n));
const fract = n => n - Math.floor(n);
const rand = (n, s = 0) => fract(Math.sin(n * 23.173 + s * 47.688) * 19341.7457);

// The selected boards portray the same signal in three editable media, rather
// than serving as decorative album sleeves. Coordinates are in the installation's
// elevation: u runs left to right, v is height, and d projects into the room.
export function signalWall(ctx, controls, catalog = []) {
  // Authored titles and sleeves belong to the score catalog rather than to a
  // second wall-only playlist. Direct selection never touches a personal deck.
  const NUM = catalog.length;
  if (!NUM) throw new Error('片面堂 · 展墙缺少唱片目录');
  const selectHouse = i => controls.selectHouse(i);
  const toggleWallPhones = () => controls.headphones('wall');

  const wall = new T.Group();
  wall.name = 'katamen-sound-has-a-form';
  wall.position.set(3.515, 0, -1.76);
  wall.rotation.y = -Math.PI / 2;
  ctx.root.add(wall);

  const bx = new T.BoxGeometry(1, 1, 1),
    cylinder = new T.CylinderGeometry(1, 1, 1, 40).rotateX(Math.PI / 2),
    boltGeo = new T.CylinderGeometry(1, 1, 1, 8).rotateX(Math.PI / 2),
    plane = new T.PlaneGeometry(1, 1),
    straight = new T.CylinderGeometry(1, 1, 1, 10),
    perfGeo = new T.CircleGeometry(1, 8);
  // LinkiTown is deliberately an unlit, vertex-colored renderer. The small
  // chambers and stamped edges get their own bake, not lights added to the city.
  function shade(geometry) {
    const a=geometry.getAttribute('normal'), c=new Float32Array(a.count*3);
    for(let j=0;j<a.count;j++){
      const x=a.getX(j),y=a.getY(j),z=a.getZ(j);
      const h=.56 + .22*Math.max(0,y) + .38*Math.max(0,z) + .068*x - .07*Math.max(0,-y);
      c[j*3]=h; c[j*3+1]=h*.992; c[j*3+2]=h*.974;
    }
    geometry.setAttribute('color',new T.BufferAttribute(c,3));
    return geometry;
  }
  [bx,cylinder,boltGeo,plane,straight,perfGeo].forEach(shade);
  const standard = color => new T.MeshBasicMaterial({color, vertexColors:true});
  function brushedMap(){
    const w=96,h=64,p=new Uint8Array(w*h*4);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const v=Math.round(230+13*Math.cos(Math.PI*j/(h-1))+
        7*rand(i,71)+4*rand(i+j*w,93));
      const k=(j*w+i)*4;
      p[k]=v;p[k+1]=v;p[k+2]=Math.min(255,v+1);p[k+3]=255;
    }
    const tx=new T.DataTexture(p,w,h,T.RGBAFormat);
    tx.colorSpace=T.SRGBColorSpace;tx.generateMipmaps=true;
    tx.magFilter=T.LinearFilter;tx.minFilter=T.LinearMipmapLinearFilter;
    tx.anisotropy=4;tx.needsUpdate=true;
    return tx;
  }
  const basic = (color) => new T.MeshBasicMaterial({color});
  const plaster = standard(0xd8d1c4);
  const pale = standard(0xe1d9ca);
  const edge = standard(0xc2b8a8);
  const ivory = standard(0xe7dfcd);
  const brushed = standard(0xb0b2ae);
  const satin = standard(0x6d7478);
  const chrome = standard(0xcdcbc0);
  brushed.map=brushedMap();satin.map=brushed.map;chrome.map=brushed.map;
  const rust = standard(0xa85831);
  const navy = standard(0x253b52);
  const lid = standard(0x25272d);
  const lensTint = standard(0x102137);
  const firm = standard(0x191a1b);
  const rubber = standard(0x242425);
  const brown = standard(0x795641);
  const tape = standard(0x493322);
  const paper = standard(0xe6dec9);
  const lowIndicator = basic(0x5b646d), brightIndicator = basic(0xffb85e);
  const cursorMat = new T.MeshBasicMaterial({
    color:0xa66131, transparent:true, opacity:.64, depthWrite:false
  });
  const spectrumCursorMat = new T.MeshBasicMaterial({
    color:0xe6ca95, transparent:true, opacity:.72, depthWrite:false
  });
  const glaze = new T.MeshBasicMaterial({color:0xd7e2de,
    transparent:true, opacity:.068, depthWrite:false});
  const amberLight = basic(0xffe8bc);
  const bolts = [];
  const up = new T.Vector3(0, 1, 0);

  const put = (parent, geo, material, x, y, z, sx = 1, sy = 1, sz = 1, name = '') => {
    const out = new T.Mesh(geo, material);
    out.name = name;
    out.position.set(x,y,z);
    out.scale.set(sx,sy,sz);
    parent.add(out);
    return out;
  };
  const block = (u,v,d,w,h,depth,mat,name) => put(wall,bx,mat,u,v,d,w,h,depth,name);
  const diskIn = (p,u,v,d,r,thick,mat,name) =>
    put(p,cylinder,mat,u,v,d,r,r,thick,name);
  const disk = (u,v,d,r,thick,mat,name) => diskIn(wall,u,v,d,r,thick,mat,name);
  const face = (u,v,d,w,h,mat,name) => put(wall,plane,mat,u,v,d,w,h,1,name);
  function line(p, q, r, mat, parent = wall) {
    const a = new T.Vector3(...p), b = new T.Vector3(...q);
    const delta = b.clone().sub(a), mid = a.addScaledVector(delta,.5);
    const mesh = put(parent,straight,mat,mid.x,mid.y,mid.z,r,delta.length(),r);
    mesh.quaternion.setFromUnitVectors(up,delta.normalize());
    return mesh;
  }
  function ringPiece(parent, u,v,d,outer,inner,from,to,mat,name) {
    const parts = 54, xyz = [], uv=[],ids=[];
    for (let i=0;i<=parts;i++) {
      const a = from+(to-from)*i/parts;
      xyz.push(u+Math.cos(a)*outer,v+Math.sin(a)*outer,d,
        u+Math.cos(a)*inner,v+Math.sin(a)*inner,d);
      const c=Math.cos(a)*.5,s=Math.sin(a)*.5,k=inner/outer;
      uv.push(.5+c,.5+s,.5+c*k,.5+s*k);
      if(i<parts) ids.push(2*i,2*i+2,2*i+1,2*i+1,2*i+2,2*i+3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(ids);
    g.computeVertexNormals();
    return put(parent,shade(g),mat,0,0,0,1,1,1,name);
  }
  function batch(parent,geo,material,points,name) {
    const m = new T.InstancedMesh(geo,material,points.length);
    m.name=name;
    const o=new T.Object3D();
    points.forEach(([x,y,z,sx,sy,sz],i)=>{
      o.position.set(x,y,z); o.scale.set(sx,sy,sz); o.updateMatrix();
      m.setMatrixAt(i,o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    parent.add(m);
    return m;
  }
  function painted(w,h,paint,base,transparent=false) {
    let c = null;
    if (typeof OffscreenCanvas === 'function') c = new OffscreenCanvas(w,h);
    else if (typeof document !== 'undefined' && document.createElement) {
      c=document.createElement('canvas'); c.width=w;c.height=h;
    }
    const g=c?.getContext('2d');
    if(!g) return new T.MeshBasicMaterial({color:base, transparent, opacity:transparent?0:1});
    paint(g,w,h);
    const tex=new T.CanvasTexture(c);
    tex.colorSpace=T.SRGBColorSpace;
    tex.anisotropy=4;
    return new T.MeshBasicMaterial({map:tex, transparent, depthWrite:!transparent});
  }
  const type=(g,value,x,y,size,color,weight=400,font='Arial,"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif')=>{
    g.fillStyle=color;g.font=weight+' '+size+'px '+font;g.fillText(value,x,y);
  };

  // Mineral headband, recessed warm line, panel joints and fine perforations.
  block(0,1.476,-.009,4.91,2.950,.075,plaster,'katamen-archive-ivory-wall');
  block(0,2.735,.033,4.9,.255,.039,pale);
  block(0,2.598,.037,4.9,.013,.040,edge);
  block(0,3.029,.135,4.92,.046,.213,pale);
  block(0,2.984,.090,4.866,.019,.086,amberLight,'katamen-archive-cove');
  block(0,.045,.031,4.900,.066,.040,pale);
  const perforations=[];
  for(let i=0;i<117;i++)for(let j=0;j<7;j++)
    perforations.push([-2.38+.041*i,2.620+.036*j,.054,.004,.004,1]);
  batch(wall,perfGeo,basic(0xb7ac9b),perforations,'katamen-archive-perforated-strip');
  const head=painted(1120,304,(g,w,h)=>{
    type(g,'声音有载体',20,75,66,'#272a2b',650);
    type(g,'SOUND HAS A FORM',21,132,43,'#383c3b',520);
    g.fillStyle='#756a60';g.fillRect(22,156,37,2);
    type(g,'片面堂・媒介档案     /     KATAMEN RECORDS — MEDIA STUDIES',21,197,25,'#4b4c45');
    type(g,'同一段音乐，可以被刻在唱片上，也可以留在磁带和数字信号里。',21,236,23,'#5b5850');
    type(g,'01—06   右侧列表点播店内音乐  /  SELECT FROM THE HOUSE LIST',21,272,21,'#6b655a',500);
  },0xd8d1c4,true);
  face(-1.49,2.211,.032,1.6,.435,head,'katamen-archive-title');
  const signal=[[-2.28,1.826],[-1.76,1.826],[-1.656,1.892],[-.397,1.892],
    [-.297,1.875],[.02,1.708],[.942,1.708],[1.061,1.631],[1.287,1.631]];
  for(let n=0;n<signal.length-1;n++)
    line([...signal[n],.070],[...signal[n+1],.070],.012,navy);
  [[-2.28,1.826],[-1.76,1.826],[.02,1.708],[1.061,1.631],[1.287,1.631]]
    .forEach(([u,v],i)=>block(u,v,.071,.034,.038,.030,i===0||i===4?rust:chrome));
  line([-2.32,.150,.060],[2.011,.150,.060],.010,navy);

  // Satin backing, acrylic edge and individually mounted, moving pieces.
  function mount(u,v,w,h) {
    block(u,v,.052,w,h,.024,edge);
    block(u,v,.071,w-.012,h-.012,.022,brushed);
    for(const i of [-1,1])for(const j of [-1,1]) bolts.push(
      [u+i*(w/2-.024),v+j*(h/2-.022),.101,.0075,.0075,.01]);
  }
  const acrylic=(u,v,d,w,h)=>face(u,v,d,w,h,glaze);
  const sampleU=-1.99,sampleV=1.527,sampleD=.113;
  const sampleKey='archive:0';
  const pickupPoint=new T.Vector3(sampleU,sampleV,sampleD)
    .applyQuaternion(wall.quaternion).add(wall.position);
  const grabSample=()=>controls.pickup?.(0,sampleKey);
  mount(sampleU,1.505,.43,.53);
  const wax = standard(0x161819);
  const shine = new T.MeshBasicMaterial({color:0x748395, transparent:true, opacity:.22, depthWrite:false});
  const sample=new T.Group();sample.name='katamen-archive-record';sample.position.set(sampleU,sampleV,sampleD);wall.add(sample);
  const vinyl=diskIn(sample,0,0,0,.1524,.008,wax,'katamen-wall-vinyl-sample');
  ctx.interact(vinyl,grabSample,2.35); // real 12-inch silhouette, not its whole backing
  // Mipmapped printed grooves stay stable on an oblique first-person camera.
  const grooves=painted(512,512,(g,w,h)=>{
    const gradient=g.createLinearGradient(68,35,430,477);
    gradient.addColorStop(0,'#25292b');gradient.addColorStop(.36,'#101317');
    gradient.addColorStop(.66,'#22272b');gradient.addColorStop(1,'#11151a');
    g.fillStyle=gradient;g.fillRect(0,0,w,h);
    for(let j=0;j<36;j++){
      const r=244-j*4.45;
      g.strokeStyle=j%7===0?'#414548':'#2d3033';g.lineWidth=j%7===0?2.1:1.25;
      g.beginPath();g.arc(256,256,r,0,TAU);g.stroke();
    }
    g.strokeStyle='#353d44';g.lineWidth=2;
    g.beginPath();g.arc(256,256,247,0,TAU);g.stroke();
  },0x15191d);
  put(sample,new T.CircleGeometry(.1515,64),grooves,0,0,.0045,1,1,1,'katamen-archive-grooves');
  const recordLight=ringPiece(sample,0,0,.0055,.150,.068,.39,.69,shine,'katamen-vinyl-reflection');
  const label=painted(288,288,(g,w,h)=>{
    g.fillStyle='#c0c5ae';g.fillRect(0,0,w,h);
    g.strokeStyle='#4f6470';g.lineWidth=3;
    for(let k=0;k<5;k++){
      g.beginPath();g.arc(144,144,116+k*5,0,TAU);g.stroke();
    }
    g.fillStyle='#415968';g.fillRect(0,81,w,24);
    type(g,'KATAMEN   33⅓',53,98,19,'#eff0df',700);
    g.textAlign='center';
    type(g,catalog[0].title,144,134,25,'#23333b',700);
    type(g,catalog[0].english,144,188,17,'#45515a',600);
    type(g,'KTM-01   •   SIDE A',144,209,12,'#45515a',500);
  },0xc0c5ae);
  put(sample,new T.CircleGeometry(.047,40),label,0,0,.0065,1,1,1,'katamen-archive-label');
  diskIn(sample,0,0,.007,.0036,.001,firm);
  // Open steel retaining ledge instead of glazing: the record can slide out
  // towards the listener without passing through an acrylic exhibit cover.
  block(sampleU,1.373,.115,.248,.018,.056,satin,'katamen-archive-sample-ledge');
  block(sampleU,1.383,.143,.251,.025,.008,chrome);
  block(sampleU,1.313,.096,.354,.084,.027,firm);
  const pickupPrint=painted(690,142,(g,w,h)=>{
    g.fillStyle='#282d2e';g.fillRect(0,0,w,h);
    g.fillStyle='#d0a16d';g.fillRect(18,20,5,h-40);
    type(g,'取唱片   /   '+catalog[0].title,43,67,38,'#f3e0ca',650);
    type(g,'TAKE LP   •   33⅓ RPM',44,110,25,'#bfae9c',550);
    g.strokeStyle='#e9ad6a';g.lineWidth=5;
    g.beginPath();g.moveTo(635,96);g.lineTo(635,44);g.lineTo(614,66);
    g.moveTo(635,44);g.lineTo(656,66);g.stroke();
  },0x282d2e);
  const awayPrint=painted(690,142,(g,w,h)=>{
    g.fillStyle='#282d2e';g.fillRect(0,0,w,h);
    g.fillStyle='#b39980';g.fillRect(18,20,5,h-40);
    type(g,'点击放回唱片',43,67,38,'#e1c3a3',650);
    type(g,'可放上任一试听唱盘',44,110,25,'#ccc2b8',550);
  },0x282d2e);
  const pickupCue=face(sampleU,1.313,.113,.342,.077,pickupPrint,'katamen-wall-vinyl-pickup-cue');
  ctx.interact(pickupCue,grabSample,2.35);
  ctx.onDispose?.(()=>{
    const inactive=pickupCue.material===pickupPrint?awayPrint:pickupPrint;
    inactive.map?.dispose();inactive.dispose();
  });
  mount(-1.38,1.49,.51,.53);
  disk(-1.38,1.501,.103,.186,.025,tape);
  const reel = new T.Group();
  reel.name='katamen-wall-open-reel';
  reel.position.set(-1.38,1.501,.127);
  wall.add(reel);
  ringPiece(reel,0,0,-.004,.216,.148,0,TAU,brushed);
  ringPiece(reel,0,0,.003,.214,.204,0,TAU,chrome);
  ringPiece(reel,0,0,.002,.144,.142,0,TAU,satin);
  diskIn(reel,0,0,0,.073,.022,brushed);
  diskIn(reel,0,0,.015,.042,.015,firm);
  diskIn(reel,0,0,.027,.015,.006,chrome);
  for(let i=0;i<3;i++){
    const a=TAU*i/3+.45;
    const spoke=put(reel,bx,brushed,Math.cos(a)*.116,Math.sin(a)*.116,.001,.168,.042,.015);
    spoke.rotation.z=a;
    diskIn(reel,Math.cos(a+.23)*.191,Math.sin(a+.23)*.191,.004,.010,.009,satin);
  }
  acrylic(-1.38,1.49,.176,.495,.512);
  const spools=[];
  function spinningHub(u,v,d,r,label) {
    const g=new T.Group();g.name=label;g.position.set(u,v,d);wall.add(g);
    diskIn(g,0,0,0,r,.012,chrome);
    diskIn(g,0,0,.007,r*.56,.010,lid);
    for(let j=0;j<5;j++) {
      const a=TAU*j/5;
      put(g,bx,ivory,Math.cos(a)*r*.67,Math.sin(a)*r*.67,.014,r*.39,r*.12,.004).rotation.z=a;
    }
    spools.push(g);
    return g;
  }
  function cassette(u,v,s,body){
    block(u,v,.111,.336*s,.175*s,.038,body);
    block(u,v+.032*s,.133,.269*s,.069*s,.006,ivory);
    block(u,v+.007*s,.138,.172*s,.041*s,.007,firm);
    block(u,v-.058*s,.133,.225*s,.041*s,.011,body);
    [[-1,-1],[-1,1],[1,-1],[1,1]].forEach(([x,y])=>bolts.push(
      [u+x*.147*s,v+y*.072*s,.145,.0037,.0037,.006]));
    [-1,1].forEach((dx,i)=>spinningHub(u+dx*.043*s,v+.007*s,.151,.014*s,`katamen-wall-cassette-${u}-${i}`));
  }
  mount(-.77,1.452,.423,.400);cassette(-.77,1.471,1,lid);
  mount(-.20,1.442,.35,.320);cassette(-.20,1.451,.78,brown);
  mount(.557,1.416,.738,.352);
  [[-.23,.105],[-.077,.057],[.086,.064],[.238,.087]].forEach(([x,r],i)=>{
    disk(.557+x,1.423,.102,r,.024,i%2===0?firm:tape);
    spinningHub(.557+x,1.423,.126,r*.76,`katamen-wall-compact-reel-${i}`);
  });
  acrylic(.557,1.416,.180,.718,.335);

  block(.945,1.999,.080,.637,.380,.044,lid);
  block(.945,1.999,.104,.607,.350,.010,lensTint);
  const scopeMaterials=[];
  const waveformMaterials=[];
  // Pre-render one pair of traces per catalog entry. Updating the playhead does not recreate
  // textures or pretend the stylised display is a live signal analysis meter.
  for (let track=0;track<NUM;track++){
    scopeMaterials.push(painted(660,384,(g,w,h)=>{
      g.fillStyle='#17283d';g.fillRect(0,0,w,h);
      g.strokeStyle='#2c3a4f';g.lineWidth=1;
      for(let i=0;i<16;i++){g.beginPath();g.moveTo(31+i*40,31);g.lineTo(31+i*40,351);g.stroke();}
      for(let i=0;i<11;i++){g.beginPath();g.moveTo(17,18+i*33);g.lineTo(646,18+i*33);g.stroke();}
      type(g,'KATAMEN  /  SOURCE '+(track+1),17,27,17,'#9bb2c4',500);
      ['#67a9dc','#df9064'].forEach((color,i)=>{
        g.fillStyle=color;
        const center=123+i*158;
        for(let p=0;p<558;p++){
          const t=p/557;
          const env=.32+.52*Math.sin(t*Math.PI)**2+.16*Math.sin(t*(31+track*8)+i)**2;
          const amp=(5+95*env*(rand(p,track+4*i)**2))*(.62+.38*rand(p+3,i+8));
          g.fillRect(47+p,center-amp/2,1.7,amp);
        }
      });
      type(g,'A / B MONITOR     ●  SIGNAL',20,370,13,'#8497a8',520);
    },0x18283d));
    waveformMaterials.push(painted(1576,184,(g,w,h)=>{
      g.fillStyle='#e3dacb';g.fillRect(0,0,w,h);
      type(g,'TRANSFER WAVEFORM   /   60 SECONDS',25,28,13,'#575b59',500);
      g.lineWidth=1;
      for(let i=0;i<=10;i++){
        const x=92+i*133.5;
        g.strokeStyle='#c5bcae';g.beginPath();g.moveTo(x,43);g.lineTo(x,145);g.stroke();
        type(g,String(i*6).padStart(2,'0')+'s',x-6,159,11,'#6d7170');
      }
      g.fillStyle='#87939c';g.fillRect(92,96,1335,1);
      for(let p=0;p<1160;p++){
        const t=p/1159, env=.27+.62*Math.sin(t*Math.PI)**2;
        const amp=4+(rand(p,track+41)**3)*99*env*(.64+.36*Math.sin(t*(38+track*9))**2);
        g.fillStyle=p%9===0?'#89949c':'#5a7183';
        g.fillRect(92+p*1.15,96-amp/2,1.25,amp);
      }
      for(let i=0;i<4;i++) type(g,['SRC: '+(track+1),'MONO','RATE  1.0','DISPLAY'][i],1451,65+i*21,11,'#6d7170');
    },0xe4d9c9));
  }
  let scopeFaces=[], monoFaces=[];
  const paperBack = block(-.49,.998,.061,3.60,.375,.045,ivory,'katamen-archive-long-waveform');
  paperBack.renderOrder=1;
  for(const u of [-2.238,1.256])for(const v of [.841,1.154])
    block(u,v,.086,.027,.030,.014,rust);
  for(let n=0;n<NUM;n++){
    scopeFaces[n]=face(.945,1.999,.111,.588,.329,scopeMaterials[n],`katamen-scope-track-${n}`);
    monoFaces[n]=face(-.490,.998,.088,3.553,.340,waveformMaterials[n],`katamen-mono-track-${n}`);
    scopeFaces[n].visible=monoFaces[n].visible=n===0;
  }
  const scopeCursor=face(.689,1.998,.114,.004,.281,spectrumCursorMat,'katamen-scope-position');
  const monoCursor=face(-2.061,.990,.095,.006,.221,cursorMat,'katamen-wave-position');

  // Retain the three original spectrum prints as quick picks. The full house
  // catalog now lives on the dedicated six-row display beside them.
  const fret=[], flags=[];
  const spectrumPalette=['#16233a','#203150','#2b4370','#41618d',
    '#646196','#a15760','#d47651','#ed9d63','#f5c384'];
  for(let i=0;i<Math.min(TILE_COUNT,NUM);i++) {
    const u=-1.978+i*.683,v=.447;
    block(u,v,.064,.604,.576,.046,lid);
    block(u,v,.085,.585,.558,.009,lensTint);
    const print=painted(440,434,(g,w,h)=>{
      g.fillStyle='#1c293e';g.fillRect(0,0,w,h);
      g.fillStyle='#18243c';g.fillRect(21,74,400,322);
      const cellW=4.19, cellH=5.35;
      for(let x=0;x<95;x++)for(let y=0;y<59;y++){
        const hum=Math.exp(-y/20), rev=y%([13,10,17][i]);
        const horizontal=rev===0||rev===1 ? .34+.17*Math.sin(x*(.06+i*.027))**2:0;
        const vertical=(x%([9,7,19][i])===3 ? .29:.02)*hum*(.62+.38*rand(x,y+i));
        const wake=.18+.82*Math.sin((x/95)*Math.PI)**1.15;
        const grain=rand(x+y*101,i*31)*rand(x+3*y,i*42)*hum*.70;
        const b=Math.min(8,Math.max(0,Math.ceil((grain+horizontal+vertical)*wake*15)));
        g.fillStyle=spectrumPalette[b];g.fillRect(22+x*cellW,393-y*cellH,cellW+.3,cellH+.2);
      }
      g.fillStyle='#93a5ab3a';
      for(let q=0;q<9;q++)g.fillRect(22+q*49.8,73,1,326);
      for(let q=0;q<7;q++)g.fillRect(22,73+q*53.6,399,1);
      type(g,'0'+(i+1)+'  /  '+catalog[i].english,22,31,22,'#f6e9d2',650);
      type(g,catalog[i].title,22,55,18,'#bfcacb');
      type(g,'TIME  /  FREQ',21,422,12,'#e9ba8f',600);
      type(g,['WALTZ','SYNTHWAVE','KOTO'][i],324,422,12,'#a7b5ba',600);
    },0x27374f);
    const tile=face(u,v,.093,.576,.548,print,`katamen-freq-${i}`);
    ctx.interact(tile,()=>selectHouse(i),2.68);
    flags[i]=disk(u+.256,v+.229,.100,.026,.012,i===0?brightIndicator:lowIndicator,`katamen-freq-indicator-${i}`);
    fret[i]=face(u-.255,v-.017,.103,.0035,.390,spectrumCursorMat,`katamen-freq-position-${i}`);
    fret[i].visible=i===0;
  }
  // The former tall static catalog sheet becomes a slim jukebox touchscreen.
  // Each nearly 17cm-high row is a single geometric target (including its art,
  // title and duration). Active art is swapped only on a real state change.
  const panelU = 1.858, panelWidth = 1.035, panelTop = 2.349;
  const rowHeight = .179, rowBase = 2.041, listBottom = 1.039;
  const panelMiddle = (panelTop + listBottom) / 2;
  block(panelU, panelMiddle, .052, panelWidth+.072, panelTop-listBottom+.072, .045, satin, 'katamen-house-transport-bezel');
  block(panelU, panelMiddle, .078, panelWidth+.044, panelTop-listBottom+.044, .016, firm);
  block(panelU, panelMiddle, .089, panelWidth+.016, panelTop-listBottom+.016, .009, basic(0x30251c));
  const listHead=painted(960,211,(g,w,h)=>{
    g.fillStyle='#30251d';g.fillRect(0,0,w,h);
    g.fillStyle='#e8aa66';g.fillRect(26,29,21,5);
    type(g,'KATAMEN FM',62,40,24,'#e4ad79',630);
    type(g,'全店播放',24,113,59,'#faf4e9',640);
    type(g,'HOUSE  /  SELECT A TRACK',25,162,22,'#bcb1a4',590);
    type(g,String(NUM).padStart(2,'0')+' LP',790,103,38,'#dab384',590);
    g.fillStyle='#695444';g.fillRect(24,h-10,w-48,2);
  },0x32261d);
  face(panelU,2.239,.099,panelWidth,.218,listHead,'katamen-playlist-header');
  const rowTargets=[],rowPaint=[];
  // Read the same original jacket artwork as the tabletop without copying textures.
  const jackets=catalog.map((_,i)=>sleeveCanvas(i));
  const minutes = sec => Math.floor(sec/60)+':'+String(Math.floor(sec%60)).padStart(2,'0');
  for(let i=0;i<NUM;i++){
    const info=catalog[i], y=rowBase-i*rowHeight;
    const variants = [0,1,2].map(status=>painted(812,140,(g,w,h)=>{
      g.fillStyle=status?'#47382b':i%2?'#2a211b':'#30261e';g.fillRect(0,0,w,h);
      g.fillStyle=status?'#efb870':'#57483b';g.fillRect(0,status?7:h-1,status?5:w,status?h-14:1);
      if(status===2){
        g.fillStyle='#ecbb80';[12,25,17].forEach((r,k)=>g.fillRect(17+k*7,71-r/2,4,r));
      } else type(g,String(i+1).padStart(2,'0'),14,78,26,status?'#eebf80':'#ad9c8a',610);
      if(jackets[i]) g.drawImage(jackets[i],59,15,109,109);
      type(g,info.title,194,70,46,'#fff7ea',630);
      type(g,info.style+'   /   '+info.english,195,108,23,status?'#e1ba92':'#bcab95',480);
      type(g,minutes(info.duration||60),718,81,27,status?'#ffcc88':'#d3c4ae',540);
    },0x30261d));
    rowPaint.push(variants);
    const row=face(panelU,y,.101,panelWidth,rowHeight-.003,variants[0],`katamen-playlist-row-${i}`);
    rowTargets.push(row);
    ctx.interact(row,()=>selectHouse(i),2.8);
  }
  ctx.onDispose?.(()=>{
    // During disposal, inactive variant materials are not attached to any mesh.
    const attached=new Set(rowTargets.map(row=>row.material));
    for(const variants of rowPaint)for(const m of variants){
      if(!attached.has(m)){m.map?.dispose();m.dispose();}
    }
  });
  // The two steel work-order trays remain below the scientific display.
  block(.744,.458,.052,1.157,.629,.027,ivory);
  const order = painted(720,72,(g,w,h)=>{
    g.fillStyle='#e4dbcc';g.fillRect(0,0,w,h);
    type(g,'转录工作单  /  TRANSFER WORK ORDER',12,51,28,'#474c43',550);
  },0xe3dacb);
  face(.744,.708,.067,1.100,.112,order);
  const worksheets=painted(640,292,(g,w,h)=>{
    g.fillStyle='#e8dfd0';g.fillRect(0,0,w,h);
    type(g,'KATAMEN   /   TRANSFER FORM',22,28,19,'#4e534a',590);
    g.strokeStyle='#afa697';g.lineWidth=1;
    for(let i=0;i<=8;i++){g.beginPath();g.moveTo(20,50+i*27);g.lineTo(619,50+i*27);g.stroke();}
    for(let i=0;i<=4;i++){g.beginPath();g.moveTo(20+i*149.7,50);g.lineTo(20+i*149.7,266);g.stroke();}
    for(let i=0;i<7;i++){
      type(g,'A '+(i+1),31,68+i*27,13,'#5c5f55');
      type(g,'TAPE / REF.',177,68+i*27,12,'#5c5f55');
      type(g,'OK',478,68+i*27,13,'#5c5f55');
    }
  },0xeee3d0);
  for(const u of [.46,1.022]) {
    block(u,.319,.112,.505,.154,.132,satin);
    block(u,.362,.118,.478,.018,.133,brushed);
    block(u,.318,.183,.128,.013,.014,firm);
    const form=face(u,.420,.145,.463,.160,worksheets);
    form.rotation.x=-.27;
  }
  batch(wall,boltGeo,chrome,bolts,'katamen-archive-machine-screws');
  // One wearable, one interactive mesh. Merge the actual cup/band/yoke
  // silhouettes (not a rectangular pick shield), baking their material tones.
  // The hanging cable is a separate fixed part of the wall jack.
  const hu=2.17,hy=.640,hd=.156;
  block(hu,.755,.113,.071,.044,.070,satin,'katamen-wall-headphone-hook');
  const returnMat=painted(512,150,(g,w,h)=>{
    g.fillStyle='#45392f';g.fillRect(0,0,w,h);
    type(g,'归还耳机',24,73,62,'#ffdfb1',650);
    type(g,'RETURN HEADPHONES',26,122,31,'#eee3d2',510);
  },0x46392f);
  const returnCard=face(hu,.615,.103,.314,.098,returnMat,'katamen-wall-return-headphones');
  // Registered targets must be visible at mount; the first update hides this
  // plaque until the headset has left its hook.
  ctx.interact(returnCard,toggleWallPhones,2.6);
  const tube=(pts,r,material,name)=>put(wall,
    shade(new T.TubeGeometry(new T.CatmullRomCurve3(pts),Math.max(16,pts.length*2),r,10,false)),
    material,0,0,0,1,1,1,name);
  const firstPart=wall.children.length;
  const band=[];
  for(let j=0;j<=39;j++){const a=Math.PI*j/39;band.push(
    new T.Vector3(hu+Math.cos(a)*.117,hy+Math.sin(a)*.122,hd));}
  tube(band,.017,firm,'katamen-wall-bound-headband');
  const padded=band.slice(6,34).map(p=>p.clone().add(new T.Vector3(0,-.011,.003)));
  tube(padded,.019,rubber,'katamen-wall-headband-padding');
  for(const sign of [-1,1]){
    disk(hu+sign*.098,.591,.161,.052,.078,firm);
    disk(hu+sign*.098,.589,.209,.049,.024,rubber);
    disk(hu+sign*.098,.590,.227,.038,.016,lid);
    line([hu+sign*.110,.648,.152],[hu+sign*.108,.610,.160],.008,satin);
  }
  const parts=wall.children.slice(firstPart), hHome=new T.Vector3(hu,hy,hd);
  const transformed=parts.map(m=>{
    m.updateMatrix();
    const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();
    g.applyMatrix4(m.matrix);g.translate(-hu,-hy,-hd);
    // Use one material so the runtime's hover mask hugs the entire headset.
    const col=g.getAttribute('color'), tint=m.material.color;
    for(let k=0;k<col.count;k++)col.setXYZ(k,col.getX(k)*tint.r,col.getY(k)*tint.g,col.getZ(k)*tint.b);
    m.removeFromParent();
    if(m.geometry.type==='TubeGeometry')m.geometry.dispose();
    return g;
  });
  const wearableGeo=mergeGeometries(transformed);
  transformed.forEach(g=>g.dispose());
  const wearable=put(wall,wearableGeo,new T.MeshBasicMaterial({vertexColors:true}),
    hu,hy,hd,1,1,1,'katamen-wall-headphones');
  ctx.interact(wearable,toggleWallPhones,2.6);
  const wire = [[2.270,.548,.165],[2.281,.447,.127],[2.251,.334,.102],
    [2.247,.203,.080],[2.209,.123,.065],[2.145,.120,.062],[2.010,.153,.061]];
  const lead=tube(wire.map(x=>new T.Vector3(...x)),.007,firm,'katamen-wall-headphone-lead');
  const headphoneDot=disk(2.166,.474,.093,.010,.009,lowIndicator,'katamen-headphone-active');

  // Named targets, animations and transparent layers keep independent meshes.
  // Batch the fixed metalwork without touching any movable or pickable object.
  const fixed=new Map();
  for(const mesh of wall.children){
    if(mesh.name || !mesh.isMesh || mesh.isInstancedMesh || mesh.material.transparent)continue;
    if(![bx,plane,cylinder,straight].includes(mesh.geometry))continue;
    if(!fixed.has(mesh.material))fixed.set(mesh.material,[]);
    fixed.get(mesh.material).push(mesh);
  }
  for(const [material,meshes] of fixed){
    if(meshes.length<2)continue;
    const geometry=meshes.map(mesh=>{
      mesh.updateMatrix();
      mesh.removeFromParent();
      return mesh.geometry.clone().applyMatrix4(mesh.matrix);
    });
    put(wall,mergeGeometries(geometry),material,0,0,0,1,1,1,'katamen-wall-trim');
    geometry.forEach(g=>g.dispose());
  }

  let phase=0,lastTrack=-1,lastPlaying=null,wear=0;
  const camPos=new T.Vector3(), camDir=new T.Vector3(), goal=new T.Vector3(), scratch=new T.Vector3();
  const invWall=new T.Quaternion().copy(wall.quaternion).invert(), upAxis=new T.Vector3(0,1,0);
  const qTarget=new T.Quaternion(), qHome=new T.Quaternion();
  const duration=0.78;

  const update=({dt=0,playing=false,track=0,headphones=false,position=0,view,player,inside=true,heldSource}={})=>{
    const holdingSample=heldSource===sampleKey;
    sample.visible=!holdingSample;
    pickupCue.material=holdingSample?awayPrint:pickupPrint;
    const n=Number.isInteger(track)?Math.min(NUM-1,Math.max(0,track)):0;
    const t=clamp01((Number.isFinite(position)?position:0)/60);
    if(n!==lastTrack||playing!==lastPlaying){
      for(let i=0;i<NUM;i++){
        scopeFaces[i].visible=monoFaces[i].visible=n===i;
        if(i<fret.length){
          fret[i].visible=n===i;
          flags[i].material=n===i?brightIndicator:lowIndicator;
        }
        rowTargets[i].material=rowPaint[i][n===i?(playing?2:1):0];
      }
      lastTrack=n;lastPlaying=playing;
    }
    const wearing=!!headphones;
    if(!inside) wear=0;
    else wear=T.MathUtils.clamp(wear+(wearing?1:-1)*Math.min(.15,Math.max(0,dt))/duration,0,1);
    if(view?.eye&&view?.direction){camPos.copy(view.eye);camDir.copy(view.direction).normalize();}
    else if(player){
      camPos.copy(player);camPos.y+=1.52;
      camDir.copy(hHome).applyQuaternion(wall.quaternion).add(wall.position).sub(camPos).normalize();
    }else{camPos.set(2.66,1.52,.24);camDir.set(1,-.2,0).normalize();}
    // Move the model away from the hook, across the lower field of view,
    // then lift it past the eyes. Positions are local to the shop and only
    // use the supplied read-only view; the player camera never moves.
    const ease=x=>x*x*(3-2*x), progress=ease(wear);
    const first=ease(Math.min(1,wear/.56)), last=ease(Math.max(0,(wear-.56)/.44));
    goal.copy(camPos).addScaledVector(camDir,.38-.34*last);
    goal.y+=-.20+.38*last;
    goal.addScaledVector(scratch.crossVectors(camDir,upAxis).normalize(),.07*(1-last));
    goal.sub(wall.position).applyQuaternion(invWall);
    wearable.position.copy(hHome).lerp(goal,first);
    wearable.position.z+=.07*Math.sin(Math.PI*progress);
    scratch.copy(camDir).negate().applyQuaternion(invWall);
    qTarget.setFromAxisAngle(upAxis,Math.atan2(scratch.x,scratch.z));
    wearable.quaternion.copy(qHome).slerp(qTarget,first);
    wearable.rotateX(-.21*Math.sin(Math.PI*progress));
    wearable.visible=wear<.985;
    returnCard.visible=wearing;lead.visible=wear<.05;
    headphoneDot.material=wearing?brightIndicator:lowIndicator;
    if(playing){
      phase=(phase+(Number.isFinite(dt)?Math.min(.12,Math.max(0,dt)):0))%(TAU*12);
      reel.rotation.z=-phase*1.66;
      spools.forEach((spool,i)=>{spool.rotation.z=phase*(i%2===0?-2.15:2.75);});
      recordLight.rotation.z=Math.sin(phase*3)*.20;
      shine.opacity=.14+.10*Math.sin(phase*4)**2;
    }
    const u=-1.978+n*.683;
    if(n<fret.length)fret[n].position.x=u-.255+t*.514;
    scopeCursor.position.x=.690+t*.516;
    monoCursor.position.x=-2.061+t*3.035;
  };
  update.pickupPoint=pickupPoint;
  return update;
}
