import * as T from 'three'
import {surfaceTile} from '../render/surface-detail.js'

const pi=Math.PI,H=pi/2
const ink=0x24324b,cream=0xffedc7,wood=0xae6a44,steel=0x7794aa
export const diffusers={x:[-4.3,-1.1,1.39],z:[-.6,-2.45,-4.6]}

// Beyond three blocks the packages are only a few pixels high, even through
// the shop windows. Keep their individual shelf positions and stock state.
export function shelfDisplay(stock){
  const root=new T.LOD(),near=new T.Group()
  const far=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),stock.length)
  const matrix=new T.Matrix4(),size=new T.Vector3(),color=new T.Color()
  function show(i,visible){
    const {bounds,center}=stock[i]
    if(visible)bounds.getSize(size)
    else size.setScalar(0)
    far.setMatrixAt(i,matrix.makeScale(size.x,size.y,size.z).setPosition(center))
    far.instanceMatrix.needsUpdate=true
  }
  // From behind the solid north wall the only sightline is through the east
  // window. Bound the steepest ray past its jamb, allowing for shelf labels.
  let slope=0
  stock.forEach(({obj,bounds},i)=>{
    const {x,z}=bounds.max
    slope=Math.max(slope,(z+3.52)/Math.max(.001,2.65-x))
    const tint=obj.children.find(m=>m.material.vertexColors)?.geometry.attributes.color
    far.setColorAt(i,tint?color.fromBufferAttribute(tint,0):obj.children[0].material.color)
    show(i,obj.visible)
  })
  root.addLevel(near,0)
  root.addLevel(far,48,.1)
  function visibleFrom({x,z}){
    return z> -6.25||z+3.52+(x-2.65)*slope>0
  }
  return {root,near,show,visibleFrom}
}

// Trace the ceiling strips analytically. Condensation stays on the sliding pane.
function coolerGlass(){
  const pane=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,clipping:true,
    vertexShader:`
      #include <clipping_planes_pars_vertex>
      varying vec3 eye;
      varying vec2 st;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        eye=cameraPosition-world.xyz;
        st=uv;
        vec4 mvPosition=viewMatrix*world;
        gl_Position=projectionMatrix*mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader:`
      #include <clipping_planes_pars_fragment>
      uniform sampler2D detail;
      varying vec3 eye;
      varying vec2 st;
      float nearest(vec3 d){return min(d.x,min(d.y,d.z));}
      void main(){
        #include <clipping_planes_fragment>
        vec3 v=normalize(eye);
        vec3 r=vec3(-v.xy,v.z);
        vec3 p=cameraPosition-eye;
        vec2 hit=p.xz+r.xz*(3.18-p.y)/max(.035,r.y);
        float x=nearest(abs(hit.x-vec3(${diffusers.x})));
        float z=nearest(abs(hit.y-vec3(${diffusers.z})));
        vec2 soft=min(vec2(.16),.042+fwidth(hit));
        float strip=(1.-smoothstep(.98-soft.x,.98+soft.x,x))*
          (1.-smoothstep(.056-soft.y,.056+soft.y,abs(z-.07)))*smoothstep(.02,.19,r.y);
        vec2 edge=min(st,1.-st)*vec2(1.,1.63);
        vec4 film=texture2D(detail,st*vec2(1.,1.63));
        float mist=exp(-min(edge.x,edge.y)*17.)*(.32+.68*film.a)*(.4+film.b);
        float rim=pow(1.-abs(v.z),3.);
        vec3 tint=mix(vec3(.17,.49,.62),vec3(1.,.97,.81),strip);
        gl_FragColor=vec4(tint+.26*mist,.049+.15*rim+.22*strip+.24*mist);
        #include <colorspace_fragment>
      }`
  })
  pane.uniforms.detail={value:surfaceTile(pane)}
  return pane
}

// The origin of a bay is on its centreline. Its customer side faces local +Z.
export function arrangeShelves({goods,put,shelfPrice,town,local,box,panel,shade,glow,texture,rect,disc,text,logo}){
  const cases=[]
  const candy=goods.sweet,bag=goods.snack
  function sign(name,sub,bg,ratio){
    return texture(Math.round(128*ratio),128,(c,w,h)=>{
      rect(c,bg,0,0,w,h)
      rect(c,'#ffcd6e',0,h-6,w,6)
      logo(c,65,61,41)
      text(c,name,w*.56,46,Math.min(63,(w-132)/name.length),'#fffbe9')
      text(c,sub,w*.56,98,22,'#fff1ba',700)
    })
  }
  const pane=coolerGlass()
  const handle=new T.MeshBasicMaterial({color:ink})
  const highlight=new T.MeshBasicMaterial({color:0xa7d2dc})
  function door(x,z,a,offset,width,height,direction,track){
    const leaf=new T.Group()
    leaf.userData.moving=true
    const depth=.34+track*.041
    leaf.position.set(x+offset*Math.cos(a)+depth*Math.sin(a),.274+height/2,z-offset*Math.sin(a)+depth*Math.cos(a))
    leaf.rotation.y=a
    const glass=new T.Mesh(new T.PlaneGeometry(width-.02,height-.04),pane)
    leaf.add(glass)
    function trim(x,y,z,w,h,d,material){
      const m=new T.Mesh(new T.BoxGeometry(w,h,d),material)
      m.position.set(x,y,z)
      leaf.add(m)
    }
    for(const s of [-1,1]){
      trim((width/2-.016)*s,0,0,.023,height-.025,.016,handle)
      trim(0,(height/2-.022)*s,0,width-.012,.027,.02,highlight)
    }
    const pull=-direction*(width/2-.06)
    trim(pull,0,.009,.04,.398,.012,handle)
    trim(pull,0,.017,.009,.378,.006,highlight)
    town.add(leaf)
    return {leaf,base:leaf.position.x,offset,travel:direction*width*Math.cos(a),open:0,last:-10}
  }
  function rack({x,z,w,a=0,rows,pitch,title,sub,color,bg,windowCase=false,bays=null,island=false,bakery=false,lit=false}){
    const cold=!!bays,front=cold?.396:.277
    const cut=island?.10:0,base=cold?.186:.144,top=base+pitch*rows.length
    const count=bays?.length||1,bay=w/count,doors=[]
    const ca=Math.cos(a),sa=Math.sin(a)
    local(x,.274,z,a,()=>{
      shade(0,.002,.04,w*1.4,1.14,.77)
      box(0,base/2,.015+cut/2,w-.045,base,.468-cut,ink,true)
      box(0,top/2,-.18+cut,w-.044,top,.08,cold||lit?0x5b94a1:wood,true)
      box(0,base*.5,.253,w-.008,base*.51,.014,cold?steel:wood)
      const sideDepth=front+.21
      for(const s of [-1,1]){
        const X=s*(w/2-.014)
        box(X,top/2,(front-.21+cut)*.5,.028,top,sideDepth-cut,cold?ink:bakery?0xd18b52:cream,true)
        box(X,top/2,front,.026,top,.016,color)
        box(X,top/2,-.222+cut,.031,top,.025,ink)
      }
      if(cold){
        const vents=Math.floor(w/.054)
        for(let i=0;i<vents;i++)box(w*((i+.5)/vents-.5),.098,.266,.03,.064,.009,ink)
        for(let i=0;i<=count;i++)box(-w/2+bay*i,top/2,.298,.03,top,.04,ink)
        for(let i=0;i<count;i++){
          const dx=(i+.5)*bay-w/2
          const slide=i%2===1 || i===count-1?-1:1
          doors.push(door(x,z,a,dx,bay,top,slide,i%2))
          const [name,en]=bays[i]
          panel(sign(name,en,bg,bay/.178),dx,top+.126,.406,bay-.03,.178)
          box(dx,top-.034,.298,bay-.05,.02,.028,0xeeffff)
        }
        cases.push({x,z,ca,sa,bay,doors})
        box(0,top+.112,.086,w,.231,.632,ink,true)
        for(const y of [.022,top-.006])box(0,y,.353,w,.041,.1,steel)
        glow(0,top-.08,.419,w*1.27,.89,0x6deaff,.215)
      }else{
        const length=Math.min(w-.038,1.36)
        const canopy=windowCase?.15:lit && w>2?.108:0
        box(0,top,.023+(cut-canopy)/2,w,.037,.47-cut-canopy,lit?0xb9dfde:cream,true)
        // Low signs sit over the backboard rather than blocking the top row.
        box(0,top+.083,-.083,w,.154,.068,color,true)
        panel(sign(title,sub,bg,length/.145),0,top+.084,-.044,length,.145)
        if(island)for(const s of [-1,1])box(s*(w/2-.016),top-.026,.011+cut/2,.035,.017,.5-cut,wood)
        if(lit){
          box(0,top-.029,.229-canopy,w-.061,.022,.042,0xdbffff)
          glow(0,top-.05,.28,w*1.2,.45,0x98ffff,.13)
        }
        if(bakery){
          const trim=texture(1024,52,(c,W,h)=>{
            rect(c,'#ffe6a8',0,0,W,h)
            for(let j=0;j<24;j++)rect(c,'#ab422c',j*W/24,0,W/48,h)
          })
          panel(trim,0,top-.008,.261,w-.028,.048)
        }
      }
      rows.forEach((assortment,k)=>{
        const y=base+k*pitch
        // Stepped decks leave the lids of the lower trays in sight at standing height.
        const setback=windowCase?Math.min(.149,k*.047):lit && w>2?k*.034:0
        box(0,y,.027+(cut-setback)/2,w-.054,.021,.456-cut-setback,cold||lit?0xe0fbff:bakery?0xe0a66c:cream,true)
        box(0,y-.005,.262-setback,w-.053,.047,.026,color)
        box(0,y+.018,.266-setback,w-.052,.007,.021,cold?0xacffff:0xfff1c3)
        if(cold || windowCase || lit)box(0,y-.019,.204-setback,w-.067,.009,.032,0xf5ffff)
        for(let b=0;b<count;b++){
          const list=cold?bays[b][2]:assortment
          const width=bay-(cold?.082:.084),axis=bay*(b+.5)-w/2
          // Repeat each facing across a small block; its label shares the same centre.
          const maxWidth=Math.max(...list.map(p=>p.size.x))
          const n=cold && count>2?12:Math.floor(width/(maxWidth+.011)),slot=width/n
          const group=cold && count>2?3:n<list.length*2?1:2
          for(let j=0;j<n;j+=group){
            const row=windowCase || island?k:Math.floor(k/2)
            const product=list[(j/group+row)%list.length]
            const size=product.size,qty=Math.min(n-j,group)
            const dx=axis+((j+qty/2)*slot-width/2)
            const labelWidth=Math.min(.115,slot*qty-.008)
            shelfPrice(product,x+dx*ca+(.278-setback)*sa,.274+y-.005,z-dx*sa+(.278-setback)*ca,a,labelWidth)
            const copies=cold?1:island && !lit && !bakery?3:2
            for(let i=0;i<qty;i++){
              const X=dx+(i-(qty-1)/2)*(size.x+.009)
              for(let d=0;d<copies;d++){
                const Z=.244-setback-size.z/2-d*(size.z+.012)
                if(Z-size.z/2<-.132+cut)break
                put(product,x+X*ca+Z*sa,.274+y+.011,z-X*sa+Z*ca,a,doors[b])
              }
            }
          }
        }
      })
    })
  }
  // Each refrigerator door has a fixed assortment and its own sliding track.
  const drinks=goods.drink
  rack({x:-1.89,z:-5.735,w:5.68,rows:Array(7).fill(null),pitch:.241,color:0x238ba7,bg:'#146981',
    bays:[
      ['お茶・水','TEA  /  WATER',[drinks[4],drinks[10],drinks[7]]],
      ['炭酸飲料','SODA',[drinks[1],drinks[9]]],
      ['ミルク','MILK',[drinks[2],drinks[8]]],
      ['珈 琲','COFFEE',[drinks[0],drinks[6]]],
      ['果 汁','FRUIT',[drinks[3],drinks[5],drinks[11]]]
    ]})
  const frozen=goods.ice
  rack({x:1.373,z:-3.49,w:2.395,a:pi,rows:Array(8).fill(null),pitch:.166,color:0x4d85bf,bg:'#406598',
    bays:[['アイスクリーム','ICE CREAM',[frozen[0],frozen[2],frozen[4]]],
      ['果実アイス','FRUIT ICE',[frozen[1],frozen[3],frozen[5]]]]})
  rack({x:1.89,z:-5.735,w:1.442,rows:Array(7).fill(goods.daily),pitch:.241,
    title:'日用品',sub:'DAILY CARE',color:0x479592,bg:'#296e70'})
  // A single chilled case faces the shop, with a printed back facing the street.
  rack({x:-3.51,z:.129,w:2.64,a:pi,windowCase:true,pitch:.183,
    rows:[goods.bento,goods.bento,goods.bento,goods.rice,goods.rice,goods.rice],
    title:'お弁当・おにぎり',sub:'FRESH KITCHEN',color:0x248171,bg:'#1d715f'})
  for(let i=0;i<3;i++){
    const x=-4.37+.86*i
    box(x,.911,.359,.843,1.226,.02,0x174959,true)
    const back=texture(352,432,(c,w,h)=>{
      rect(c,['#1b6e70','#c16036','#265a77'][i],0,0,w,h)
      logo(c,176,116,63)
      text(c,['おにぎり','お弁当','お茶と一緒に'][i],176,247,i===2?46:57,'#fff1bf')
      text(c,'T S U K I M I',176,317,26,'#fff4c9')
      for(const y of [18,405])rect(c,'#ffda7a',16,y,320,5)
    })
    panel(back,x,.896,.375,.795,1.085)
  }
  const chips=[bag[0],bag[1],bag[2],bag[3],bag[7]]
  rack({x:-6.09,z:-1.183,w:2.262,a:H,rows:Array(8).fill(goods.noodle),pitch:.208,
    title:'カップ麺',sub:'INSTANT NOODLES',color:0xb54835,bg:'#a93731'})
  rack({x:-6.09,z:-3.488,w:2.32,a:H,rows:Array(6).fill(chips),pitch:.277,
    title:'ポテト・せんべい',sub:'SAVOURY SNACKS',color:0xc26a2d,bg:'#af5524'})
  // Two shallow gondolas leave three cross aisles between the window and drinks.
  const cookies=[bag[4],bag[5],candy[1],candy[5]]
  const sweets=[candy[0],candy[6],candy[7],bag[6]]
  const special=[candy[0],candy[2],candy[3],candy[4]]
  const front=-1.74,rear=-3.74,face=.145
  const bakery={x:-3.39,w:2.40,island:true,pitch:.229}
  rack({...bakery,z:front+face,rows:Array(4).fill(goods.bread),bakery:true,
    title:'焼きたてパン',sub:'TSUKIMI  BAKERY',color:0xb55b32,bg:'#97442d'})
  rack({...bakery,z:front-face,a:pi,rows:[goods.pasta,goods.pasta,goods.salad,goods.salad],lit:true,
    title:'パスタ・サラダ',sub:'CHILLED  DELI',color:0x1c8d7b,bg:'#12685b'})
  rack({x:-2.055,z:front,w:.822,a:H,island:true,pitch:.229,lit:true,rows:Array(4).fill(goods.sandwich),
    title:'サンドイッチ',sub:'FRESH SANDWICHES',color:0xe48330,bg:'#ad521e'})
  const snacks={x:-3.39,w:2.40,island:true,pitch:.246}
  rack({...snacks,z:rear+face,rows:[cookies,cookies,sweets,sweets,special],
    title:'ビスケット・チョコ',sub:'COOKIES  &  CHOCOLATE',color:0xad503b,bg:'#85394a'})
  rack({...snacks,z:rear-face,a:pi,rows:[chips,chips,bag,bag,bag],
    title:'スナック',sub:'SNACKS',color:0xbc692d,bg:'#a54c28'})
  rack({x:-2.055,z:rear,w:.822,a:H,island:true,pitch:.205,lit:true,
    rows:[special,special,...Array(4).fill(goods.dessert)],
    title:'夜のおやつ',sub:'NIGHT SWEETS',color:0x85415d,bg:'#593664'})
  for(const [z,height] of [[front,.144+bakery.pitch*4],[rear,.144+snacks.pitch*5]]){
    box(-3.39,.274+height/2,z,2.393,height,.052,ink)
    box(-3.39,.275+height,z,2.403,.04,.072,wood,true)
  }

  // Shelf end posters are fixed to the panels, clear of the walking path.
  const campaign=texture(360,552,(c,w,h)=>{
    rect(c,'#fff2c8',0,0,w,h)
    rect(c,'#442a55',7,7,w-14,h-14)
    for(let i=0;i<62;i++)disc(c,'#ffedaa',19+(83*i)%320,19+(71*i)%508,i%3+1)
    rect(c,'#bc4060',7,36,346,69)
    text(c,'月 見 限 定',180,72,41,'#fffae0')
    c.save()
    c.translate(180,269);c.rotate(-.1)
    rect(c,'#ffdf84',-115,-126,230,252)
    const art=candy[0].model.children.at(-1).material.map.image
    c.drawImage(art,0,0,320,356,-110,-121,220,242)
    c.restore()
    rect(c,'#fff0bc',26,438,308,82)
    text(c,'星花糖',107,479,41,'#37224f')
    text(c,'¥'+candy[0].price,251,479,53,'#a83c51')
  })
  const morning=texture(360,552,(c,w,h)=>{
    rect(c,'#ffeaba',0,0,w,h)
    rect(c,'#df6623',8,8,w-16,h-16)
    rect(c,'#fff6d9',16,16,w-32,h-32)
    logo(c,180,83,44)
    text(c,'朝のサンド',180,168,52,'#903e2d')
    // Three layers of a cut egg sandwich on the end-bay poster.
    for(const [y,fill] of [[0,'#cb8542'],[-14,'#ffe3a1'],[-32,'#74a53f'],[-51,'#efa53a'],[-70,'#ffda64'],[-88,'#cf8543'],[-94,'#fff2c9']]){
      c.fillStyle=fill
      c.beginPath();c.moveTo(48,421+y);c.lineTo(170,315+y);c.lineTo(308,386+y);c.lineTo(308,407+y);c.lineTo(48,443+y);c.fill()
    }
    text(c,'FRESH  DAILY',180,491,35,'#23504a')
  })
  for(const [position,poster,col] of [[front,morning,0xb65e26],[rear,campaign,0x894059]]){
    for(const side of [-1,1]){
      const z=position+side*.411
      panel(poster,-1.982,.988,z+side*.003,.302,.463,side===1?0:pi)
      box(-1.982,.694,z+side*.005,.341,.024,.011,col)
      for(let j=0;j<4;j++)box(-1.982,.393+j*.044,z+side*.003,.284,.012,.009,ink)
    }
  }
  // Nested hand baskets tucked between the fresh case and the door jamb.
  local(-2.013,.274,.097,0,()=>{
    box(0,.043,0,.296,.086,.448,ink,true)
    for(let i=0;i<6;i++){
      const y=.237+i*.041
      for(const s of [-1,1]){
        box(.141*s,y,0,.018,.039,.45,0x189b90)
        box(0,y,s*.219,.298,.039,.016,0x16afa1)
        box(.143*s,y+.017,0,.021,.007,.455,0x8be0bc)
        box(0,y+.017,s*.22,.302,.007,.021,0x8be0bc)
      }
    }
    box(0,.316,0,.277,.016,.423,0x167874)
    for(const s of [-1,1]){
      for(let j=0;j<10;j++)box(.13*s,.162,-.191+j*.042,.014,.158,.014,0x158378)
      for(let j=0;j<7;j++)box(-.123+j*.041,.162,.21*s,.014,.158,.016,0x158378)
      box(0,.33,.194*s,.272,.147,.017,0x198d85)
      box(.127*s,.33,0,.017,.147,.401,0x198d85)
      box(.121*s,.451,0,.016,.011,.424,ink)
      box(0,.451,.209*s,.256,.011,.014,ink)
    }
  })

  return function slideDoors(t,dt,view,inside){
    for(const unit of cases){
      const {x,z,ca,sa,bay,doors}=unit
      const dx=inside?view.position.x-x:0,dz=inside?view.position.z-z:0
      const depth=dx*sa+dz*ca,along=dx*ca-dz*sa
      const selected=doors.find(door=>t-door.last<2.3) ||
        (inside && depth>.4 && depth<1.44 && doors.find(door=>Math.abs(along-door.offset)<bay/2))
      for(const door of doors){
        door.open=T.MathUtils.damp(door.open,door===selected?1:0,6,dt)
        door.leaf.position.x=door.base+door.travel*door.open
      }
    }
  }
}
