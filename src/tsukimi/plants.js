// Rain-season hydrangeas and long, folded leaves. Sizes are relative to each pot.
export function plantPots({T,local,shape,cyl,rod,shade,ball}){
  const {sin,cos,PI}=Math
  const greens=[0x34966e,0x31816d,0x65b97c,0x47a479,0x228675]
  const bloomColors=[[0x7b7bff,0x779ffe,0xb1bcff],[0xff87b0,0xfaaaee,0xffcabb],[0x67b7fb,0x7491fc,0x91e7ff]]
  const profile=(points)=>new T.LatheGeometry(points.map(v=>new T.Vector2(...v)),24)
  const body=profile([[.62,0],[.68,0],[.71,.10],[.93,.87],[.86,.87],[.66,.18],[.62,.18],[.62,0]])
  const lip=profile([[.87,.824],[.978,.824],[1,.855],[1,.965],[.971,1],[.866,1],[.832,.968],[.832,.836],[.87,.824]])
  const stripe=profile([[.851,.60],[.879,.683]])
  const dish=profile([[.61,0],[.80,0],[.85,.107],[.80,.11],[.77,.04],[.61,.04]])
  // Both faces have real folds, so the leaves read correctly from ground level too.
  function leafMesh(long){
    const points=[],tri=[]
    for(let i=0;i<=8;i++){
      const t=i/8
      const w=.01+sin(t*PI)**(long?.78:.68)
      const h=long?1.38*sin(t*1.86)-.76*t*t:.42*sin(t*2.87)-.24*t
      points.push(t,h,w, t,h+.096*w,0, t,h,-w)
      if(!i)continue
      for(let j=3*i-3;j<3*i-1;j++){
        tri.push(j,j+1,j+3,j+3,j+1,j+4)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.setIndex(tri)
    g.computeVertexNormals()
    // Back faces use separate vertices so their normals point down.
    const side=g.toNonIndexed(),p=side.attributes.position
    const vertices=[...p.array]
    for(let i=p.count-1;i>=0;i--)vertices.push(p.getX(i),p.getY(i),p.getZ(i))
    const leaf=new T.BufferGeometry()
    leaf.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    leaf.computeVertexNormals()
    return leaf
  }
  const blade=leafMesh(true),broad=leafMesh(false)
  function hydrangea(r,h,colors,phase){
    for(let branch=0;branch<3;branch++){
      const a=phase+branch*2*PI/3
      const x=cos(a)*r*.52,z=sin(a)*r*.52,dy=r*(1.61-.29*branch)
      rod(0,h-.023,0,x,h+dy,z,.008,0x499466)
      for(let i=0;i<5;i++){
        const t=.2+i*.136,angle=a+(i%2?1:-1)*(.42+.5*(i%3))
        const len=r*(1.15-.09*i)
        shape(broad,x*t,h+dy*t,z*t,len,len,len*.339,greens[(i+branch)%5],false,[0,-angle,.13*i])
      }
      const y=h+dy,b=r*.51
      shape(ball,x,y,z,b*.95,b*.79,b*.95,colors[0])
      // Florets sit on the dome, with four overlapping sepals and a pale centre.
      for(let i=0;i<20;i++){
        const u=i*2.4+phase,v=.99-.062*i,w=Math.sqrt(1-v*v)
        const n=new T.Vector3(w*cos(u),v,w*sin(u))
        const right=new T.Vector3(sin(u),0,-cos(u)),up=n.clone().cross(right)
        const center=new T.Vector3(x,y,z).addScaledVector(n,b*.84)
        const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),n)
        for(const dir of [up,right])for(const s of [-1,1]){
          const p=center.clone().addScaledVector(dir,s*b*.15)
          shape(ball,p.x,p.y,p.z,b*.202,b*.126,b*.187,colors[(i+branch)%3],false,q)
        }
        center.addScaledVector(n,b*.12)
        shape(ball,center.x,center.y,center.z,b*.083,b*.082,b*.083,0xffeda8)
      }
    }
  }
  function pot(x,z,r,h,paint,rim,kind){
    local(x,.159,z,0,()=>{
      shade(0,.002,0,r*4.8,r*3.9,.98)
      shape(dish,0,0,0,r,h,r,paint)
      shape(body,0,.01,0,r,h,r,paint)
      shape(lip,0,.01,0,r,h,r,rim)
      shape(stripe,0,.01,0,r,h,r,0xf8c091)
      cyl(0,h*.91,0,r*.844,.023,0x453239)
      for(let j=0;j<11;j++){
        const a=2.4*j,d=r*(.22+.053*j)
        shape(ball,d*cos(a),h*.91+.011,d*sin(a),.014,.007,.011,j%2?0x875744:0x644238)
      }
      const soil=h*.91+.01
      if(kind>=0)hydrangea(r,soil,bloomColors[kind],x)
      else for(let i=0;i<25;i++){
        const a=i*2.4+x
        const d=r*(1.53-.051*i),height=r*(1.12+i*.065)
        shape(blade,0,soil-.013,0,d,height,r*.15,greens[i%5],false,[0,-a,0])
      }
    })
  }
  pot(3.696,2.63,.222,.356,0xb55238,0xed8553,0)
  pot(3.065,2.624,.20,.278,0x528194,0x9ed8d9,-1)
  pot(-4.534,1.04,.226,.356,0xb85946,0xee9167,1)
  pot(-7.357,.425,.22,.319,0x4e7c96,0x86bbb6,2)
  pot(-7.35,-.244,.197,.302,0xb85840,0xef8258,-1)
  pot(4.179,-6.104,.181,.265,0xa45340,0xdc8a62,-1)
}
