import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Products made to order share the normal preview and basket. Only their
// physical menu keys are highlighted; the machine and its samples stay put.
export function hotCounter({town,box,cyl,rod,panel,glow,texture,rect,disc,text,logo,menu}){
  const dark=0x182336,cream=0xffedc9,steel=0xb3c1ce,brass=0xeab06b
  const {sin,cos,PI}=Math
  function add(geometry,material,x,y,z,parent=town){
    const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial(material))
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  function shell(x,y,z,w,h,d,r,color){
    return add(new RoundedBoxGeometry(w,h,d,1,r),{color},x,y,z)
  }
  function plate(product,index,x,y,z,width){
    const soup=product.category==='oden'
    const bg=(soup?['#9b4621','#a63632','#85314d']:['#523327','#146361','#70385a'])[index]
    const print=texture(396,224,(c,w,h)=>{
      rect(c,'#fff1d7',0,0,w,h)
      rect(c,bg,6,6,w-12,119)
      text(c,product.name,198,64,Math.min(68,343/product.name.length),'#fffdf0')
      text(c,'¥'+product.price,198,174,80,'#8d3026')
      for(const X of [32,w-32])disc(c,'#d2a574',X,174,8)
    })
    const obj=new T.Group()
    obj.position.set(x,y,z)
    const height=width*.566
    add(new RoundedBoxGeometry(width+.006,height+.007,.018,1,.006),{color:dark},0,0,0,obj)
    add(new T.PlaneGeometry(width,height),{map:print},0,0,.0095,obj)
    const indicator=add(new T.BoxGeometry(width*.52,.006,.006),{color:0x70f5d4},0,-height/2-.005,.003,obj)
    town.add(obj)
    obj.updateMatrixWorld()
    return {obj,product,indicator,service:true,show(){}}
  }

  // Stainless steel oden bath. The three pans and their labels line up.
  const hotX=1.751,hotZ=-1.64
  shell(hotX,1.395,hotZ,.543,.17,.361,.015,0xd6b17b)
  box(hotX,1.391,-1.457,.526,.133,.016,0x83382a,true)
  box(hotX,1.476,hotZ,.559,.016,.373,steel)
  const oden=menu.oden.map((product,i)=>{
    const x=hotX+(i-1)*.18
    box(x,1.484,hotZ,.168,.014,.346,dark)
    box(x,1.49,hotZ,.158,.006,.337,0x9e4e21)
    for(let j=0;j<3;j++){
      const z=hotZ+(j-1)*.102,X=x+.014*sin(j*4)
      if(i===0 || (i===2 && j===0)){
        cyl(X,1.497,z,.046,.036,0xffd684)
        for(const s of [-1,1])box(X,1.515,z,.061,.001,.003,0xd8923c,false,s*.786)
      }else if(i===1 || j===1){
        const egg=new T.SphereGeometry(1,16,9)
        const n=egg.attributes.normal,colors=[]
        for(let k=0;k<n.count;k++){
          const c=new T.Color(n.getY(k)>.53?0xffeed2:n.getY(k)>.08?0xe8b572:0xbd8042)
          colors.push(c.r,c.g,c.b)
        }
        egg.setAttribute('color',new T.Float32BufferAttribute(colors,3))
        const piece=add(egg,{vertexColors:true},X,1.50,z)
        piece.scale.set(.033,.027,.042);piece.rotation.y=j*1.5
      }else{
        for(let n=-1;n<=1;n++){
          const xx=X+n*.036
          cyl(xx,1.513,z,.017,.066,0xb45a27)
          cyl(xx,1.547,z,.016,.004,0xffe4a2)
          cyl(xx,1.55,z,.008,.003,0x673414)
        }
      }
      for(let k=0;k<4;k++)cyl(x+.056*(k%2?1:-1),1.494,z+.034*cos(k*2),.004+.003*(k%2),.003,0xffcb69)
    }
    return plate(product,i,x,1.397,-1.442,.161)
  })
  for(const x of [1.496,2.006])cyl(x,1.62,-1.808,.012,.296,steel)
  const odenSign=texture(640,122,(c,w,h)=>{
    rect(c,'#a12c25',0,0,w,h)
    rect(c,'#ffcc79',0,4,w,5);rect(c,'#ffcc79',0,h-9,w,5)
    text(c,'だし香る',127,63,47,'#ffdd86')
    text(c,'お で ん',416,63,79,'#fff3d9')
  })
  box(hotX,1.726,-1.803,.542,.114,.041,0x7f3627,true)
  panel(odenSign,hotX,1.726,-1.781,.533,.104)
  rod(1.992,1.495,-1.755,2.036,1.655,-1.734,.007,steel)
  rod(2.024,1.606,-1.74,2.046,1.687,-1.728,.011,0x72392c)
  glow(hotX,1.596,-1.611,.82,.43,0xffb658,.18)

  // Bean-to-cup machine with an inset dispensing bay and real selection keys.
  const X=2.322
  shell(X,1.331,-1.595,.475,.042,.485,.012,dark)
  shell(X,1.682,-1.69,.476,.693,.321,.027,0x4c302b)
  shell(X,1.886,-1.521,.48,.29,.218,.019,0x2a2633)
  shell(X,2.038,-1.608,.488,.046,.426,.012,brass)
  for(const s of [-1,1]){
    shell(X+s*.218,1.555,-1.48,.039,.401,.132,.007,0x432e32)
    box(X+s*.217,1.556,-1.414,.012,.342,.006,brass)
    for(let i=0;i<9;i++)box(X+s*.239,1.445+.028*i,-1.698,.006,.012,.178,dark)
  }
  const logoPlate=texture(720,172,(c,w,h)=>{
    rect(c,'#1c1826',0,0,w,h)
    logo(c,89,85,62)
    text(c,'月 見 珈 琲',425,67,77,'#ffdd92')
    text(c,'F R E S H   B R E W',421,136,30,'#ffeed1')
  })
  panel(logoPlate,X,1.945,-1.41,.447,.108)
  const coffee=menu.coffee.map((product,i)=>plate(product,i,X+(i-1)*.153,1.814,-1.405,.133))
  box(X,1.723,-1.455,.186,.037,.133,steel,true)
  cyl(X,1.691,-1.422,.037,.045,dark)
  cyl(X,1.665,-1.422,.021,.015,brass)
  box(X,1.69,-1.526,.301,.012,.02,0xffebb0)
  shell(X,1.366,-1.451,.379,.035,.243,.011,steel)
  for(let k=-6;k<=6;k++)box(X+k*.026,1.384,-1.44,.012,.003,.185,dark)
  const cup=new T.Group()
  cup.position.set(X,1.386,-1.422)
  town.add(cup)
  add(new T.CylinderGeometry(.042,.031,.106,24,1,true),{color:cream,side:T.DoubleSide},0,.053,0,cup)
  add(new T.CylinderGeometry(.04,.036,.052,24,1,true),{color:0x1e665e},0,.054,0,cup)
  add(new T.TorusGeometry(.042,.0025,6,32),{color:cream},0,.106,0,cup).rotation.x=PI/2
  const mark=texture(144,132,c=>{rect(c,'#1e665e',0,0,144,132);logo(c,72,66,58)})
  add(new T.PlaneGeometry(.034,.034),{map:mark},0,.056,.039,cup)
  const liquid=add(new T.CylinderGeometry(.039,.039,.003,24),{color:0x6c3321},0,0,0,cup)
  const stream=add(new T.CylinderGeometry(.0048,.003,1,8),{color:0x884420},X,1.56,-1.422)
  const light=glow(X,1.577,-1.411,.3,.44,0xffcc8c,.12)
  const steam=Array.from({length:18},()=>glow(0,0,0,.128,.168,0xfff2db,0))

  const V=T.Vector3,point=new V()
  const pans=new T.Box3(new V(1.466,1.307,-1.832),new V(2.034,1.786,-1.414))
  const machine=new T.Box3(new V(2.072,1.308,-1.857),new V(2.574,2.064,-1.32))
  const hits=[new V(),new V()]
  const keys=[...oden,...coffee]
  for(const key of keys)key.bounds=new T.Box3().setFromObject(key.obj).expandByScalar(.004)
  function pick(ray){
    // Give the actual printed buttons priority over the wider appliance targets.
    let best=null,distance=Infinity
    for(const key of keys){
      if(!ray.intersectBox(key.bounds,point))continue
      const d=ray.origin.distanceToSquared(point)
      if(d<distance){best=key;distance=d}
    }
    if(best)return best
    const pan=ray.intersectBox(pans,hits[0]),brew=ray.intersectBox(machine,hits[1])
    if(pan && (!brew || ray.origin.distanceToSquared(pan)<ray.origin.distanceToSquared(brew))){
      return oden[T.MathUtils.clamp(Math.round((pan.x-hotX)/.18)+1,0,2)]
    }
    return brew?coffee[0]:null
  }

  // Serve each order once, even when the same key is used more than once.
  let serving=null
  function clear(){
    if(serving)town.remove(serving.model)
    serving=null
    cup.visible=true
    stream.visible=liquid.visible=false
    light.material.opacity=.12
    for(const key of keys)key.indicator.material.color.set(0x70f5d4)
  }
  function start(order,t){
    clear()
    const brew=order.product.category==='coffee'
    const model=order.product.model.clone(),duration=brew?2.88:1.74
    model.visible=false
    town.add(model)
    serving={brew,model,start:t,duration}
    order.indicator.material.color.set(0xffab28)
    return duration
  }
  function update(t){
    const f=serving?T.MathUtils.clamp((t-serving.start)/serving.duration,0,1):0
    const pouring=serving?.brew && f>.12 && f<.8
    stream.visible=liquid.visible=!!pouring
    if(pouring){
      liquid.position.y=.039+.058*(f-.12)/.68
      const bottom=cup.position.y+liquid.position.y
      stream.position.y=(1.66+bottom)/2
      stream.scale.y=1.66-bottom
    }
    if(serving){
      const {model,brew}=serving
      if(brew){
        light.material.opacity=.32
        cup.visible=f<.8
        model.visible=!cup.visible
        model.position.copy(cup.position)
      }else{
        model.visible=f>.16
        model.position.set(1.546+.178*T.MathUtils.smoothstep(f,.16,.68),1.311,-1.264)
      }
    }
    steam.forEach((s,i)=>{
      const v=(t*.66+i*.193)%1,brew=i>=9
      if(i>=14){
        const bowl=serving && !serving.brew && serving.model.visible
        s.material.opacity=bowl?.21*sin(PI*v):0
        if(bowl)s.position.set(serving.model.position.x+.03*cos(t*2+i),1.394+.16*v,-1.26)
        return
      }
      s.position.set((brew?X:hotX)+(brew?.02:.166)*sin(i*37+t*.56),1.52+.236*v,brew?-1.38:-1.63+.065*cos(i*1.47))
      const strength=brew ? (serving?.brew ? .15 : 0) : (serving && !serving.brew ? .28 : .125)
      s.material.opacity=sin(PI*v)*strength
    })
  }
  clear()
  return {pick,start,clear,update}
}
