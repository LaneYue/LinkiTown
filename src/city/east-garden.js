import * as T from 'three'
import {createMeshBuilder} from '../render/mesh-builder.js'
import {generator,borderMap} from '../render/foliage-atlas.js'
const {sin,cos,PI,sqrt}=Math, TAU=PI*2
const {lerp,smoothstep,clamp}=T.MathUtils
const choose=(rng,v)=>v[Math.floor(rng()*v.length)]
const along=(p,q,f)=>p.map((v,i)=>lerp(v,q[i],f))

export function borders(parent,env,{bottom,porch,bend,climb,minX,lights}){
  const b=createMeshBuilder(parent,env,{cellSize:24,farDist:21,foliageMap:borderMap})
  const phase=z=>clamp((bottom-z)/(bottom-porch),0,1)
  const bed=(x,z)=>{
    const t=phase(z), f=clamp((Math.abs(x-bend(t))-2.11)/3.39,0,1)
    return climb(z)+.024+.29*sin(f*PI)*smoothstep(Math.min(t,1-t),0,.12)
  }
  const roots=lights.map(p=>[p.x-minX,p.z,.217])
  function soil(p){
    let a=0
    for(const [x,z,r] of roots){
      if(Math.abs(z-p.z)>r*1.7)continue
      const d=((p.x-x)**2+((p.z-z)*.82)**2)/(r*r)
      a=Math.max(a,1-smoothstep(d,.02,1.65))
    }
    const patch=.5+.24*sin(p.x*5.9+sin(p.z*3.8))+.14*sin(p.z*9.+p.x*4)+.12*cos(p.x*14-p.z*5.1)
    const tone=new T.Color(0x294033).lerp(new T.Color(0x566331),patch)
    tone.lerp(new T.Color(0x192e24),a*.87)
    p.color=tone.toArray()
    p.ao=(.91-.46*a)*(.87+.1*patch)
  }
  function card(tile,kind,color,grain,canopy,cols,rows,point){
    b.grid(cols,rows,{surface:kind===3?'flower':'leaf',botanical:kind,color,grain,canopy},(u,v,p)=>{
      p.u=(tile%4+u)*.25
      p.v=(Math.floor(tile/4)+v)*.25
      point(u,v,p)
    })
  }
  function spray(tile,kind,base,a,length,width,rise,curve,tilt,color,seed,keep){
    const d=cos(a),s=sin(a),wide=kind===1
    card(tile,kind,color,seed,keep,wide?2:1,wide?5:2,(u,v,p)=>{
      const t=width*(u-.5),arc=sin(PI*v),r=length*v
      p.x=base[0]+r*d-t*s
      p.y=base[1]+rise*v+arc*curve+t*tilt-.26*Math.abs(t)*arc+.026*sin(v*4.+seed*6.)*t
      p.z=base[2]+r*s+t*d
      p.ao=.44+.54*v
      p.motion=.055+.20*v*v
    })
  }
  function baseShadow([x,y,z],r,h,seed,flower=false){
    b.withFrame({x,y,z},()=>b.displacedDome(r,h,r*.89,7,4,{
      color:flower?0x54518d:0x254636,surface:flower?'flower':'leaf',phase:seed,
      grain:seed,wobble:.22,aoTop:.76,aoBottom:.29}))
  }
  function head(at,r,palette,seed,rnd){
    const scale=.61+.23*rnd(),theta=TAU*rnd(),sx=1+.2*rnd(),sz=.94+.16*rnd()
    const count=31+Math.floor(6*rnd())
    baseShadow([at[0],at[1]+r*.017,at[2]],r*.862,r*scale*.915,seed,true)
    for(let i=0;i<count;i++){
      const rot=i*2.39996+theta,dy=.98-1.50*i/(count-1),dr=sqrt(1-dy*dy)
      const wobble=1+.062*sin(3*rot+theta)+.036*cos(7*rot)
      const dx=cos(rot),dz=sin(rot)
      const cx=at[0]+dx*r*sx*dr*wobble,cy=at[1]+dy*r*scale+.12*r*sin(5*rot),cz=at[2]+dz*r*sz*dr*wobble
      const w=r*(1.035+.233*rnd()),twist=rnd()*TAU
      const tone=new T.Color(palette)
      tone.lerp(new T.Color(dy>.49?0xd3ccf5:0x565197),.18*rnd())
      tone.multiplyScalar(.67+.39*rnd()+dy*.20)
      const tile=8+Math.floor(4*rnd())
      card(tile,3,tone.toArray(),seed,i%3!==0,2,2,(u,v,p)=>{
        const su=(u-.5)*w,sv=(v-.5)*w
        const a=cos(twist)*su-sin(twist)*sv,f=cos(twist)*sv+sin(twist)*su
        const curl=.57*(a*a+f*f)/r
        const r0=-dy*f-dr*curl
        p.x=cx-dz*a+dx*r0;p.z=cz+dx*a+dz*r0;p.y=cy+dr*f-dy*curl
        p.ao=.78+.2*dy;p.motion=.11
      })
    }
  }
  function flowers(x,z,side,r,seed,level=null){
    const rnd=generator(seed),theta=TAU*rnd()
    const palette=seed%3===0?[0x8292d8,0x8886cc,0xabb7da,0x7469bf,0x7a99cf]:
      [0x648acf,0x9174c7,0x7e77c5,0x626dbe,0xbc95d4]
    const leaves=[0x2e6345,0x27634d,0x437b48,0x4c804b,0x346b43,0x245e48]
    const zp=level===null?z+(side>0?.245:.12):z
    const centre=level??bed(x,zp)
    for(let k=0;k<(level===null?14:10);k++){
      const a=theta+k*2.39996+.31*rnd(),dx=cos(a),dz=sin(a)
      const offset=k===0?.035:k>7?.49+.10*rnd():.32+.23*rnd()
      const h=k===0?.84:k>7?.36+.20*rnd():.47+.28*rnd()
      const topX=x+dx*r*offset*.68,topZ=zp+dz*r*offset*1.19
      const base=[x+dx*.13,centre-.098,zp+dz*.13]
      const tip=[topX,centre+r*h-(level===null?.14:0)*(topZ-zp),topZ]
      const mid=along(base,tip,.515)
      mid[0]+=dx*r*.075;mid[2]+=dz*r*.086
      const grain=rnd()
      b.tube([base,mid,k<(level===null?8:6)?tip:along(mid,tip,.585)],[.015,.009,.005],4,{surface:'wood',color:0x2c4328,
        grain,aoProfile:[.36,.59,.82],motionProfile:[0,.04,.11]})
      for(let j=0;j<3;j++){
        const joint=j===0?along(base,mid,.79):along(mid,tip,j===1?.22:.585)
        const az=a+j*1.49+rnd()*.48
        for(const sign of [1,-1]){
          const length=r*(.32+.135*rnd())*(1-.075*j)
          const dir=az+(sign===1?0:PI)
          const elevation=length*(.016+.31*rnd())
          spray(j%2,1,joint,dir,length,length*(.78+.18*rnd()),elevation,
            length*(.17+.091*rnd()),.54*(rnd()-.5),choose(rnd,leaves),grain,j!==0)
        }
      }
      if(k<(level===null?8:6)){
        const size=r*(k===0?.209:.132+.092*rnd())
        head(tip,size,choose(rnd,palette),grain,rnd)
      }
    }
  }
  const thicket=[0x295538,0x36673e,0x407640,0x608242,0x638746,0x41753b]
  function azalea(x,z,r,seed,level=null){
    const rnd=generator(131+seed*19)
    const start=rnd()*TAU
    const upper=level!==null
    if(!upper)roots.push([x,z,r*.81])
    for(let j=0;j<5;j++){
      const a=start+j*2.4,size=r*(j===0?1.14:.67+.42*rnd())
      const X=x+cos(a)*r*(j===0?.09:.32),Z=z+sin(a)*r*(j===0?.1:.51)
      const Y=upper?level:bed(X,Z)
      const h=size*(.44+.191*rnd()),w=size*(.39+.112*rnd())
      const grain=rnd()
      if(!upper)for(let l=0;l<4;l++){
        const a=start+j+l*2.4
        spray(2+l%2,2,[X,Y-.018,Z],a,w*.9,w*.78,h*.39,h*.107,cos(a)*.21,
          [0x274e38,0x385b35,0x274a33,0x3c673c][l],grain,false)
      }
      baseShadow([X,Y+h*.44,Z],w*.62,h*.51,grain)
      const stemBase=[X,Y-.043,Z]
      b.tube([stemBase,[X+.054*cos(a),Y+h*.43,Z+.054*sin(a)]],[.017,.007],3,
        {surface:'wood',color:0x33372b,grain,fine:true})
      for(let k=0;k<17;k++){
        const az=k*2.39996+a+rnd()*.57,t=k/17
        const reach=w*(.16+1.02*sqrt(t))*(.87+.24*rnd())
        const low=k%4===1
        const shade=choose(rnd,thicket)
        const rise=h*(.66-.38*t*t)*(.82+.25*rnd())-(upper?0:sin(az)*reach*.145)
        const root=[X+cos(az)*reach*.108,Y+h*((low?.018:.177)+.10*rnd()),Z+sin(az)*reach*.108]
        spray(2+Math.floor(4*rnd()),2,root,az,reach,w*(.84+.40*rnd()),low?rise*.72:rise,
          h*.192,(rnd()-.5)*.67,shade,grain,k%3!==1)
      }
    }
  }
  function ivy(z,len,seed){
    const rnd=generator(seed*17)
    for(let k=0;k<9;k++){
      const phase=rnd()*TAU,start=z+.21*(k-4)
      const reach=len*(.51+.72*rnd())*(1-.09*Math.abs(k-4))
      const n=Math.ceil(reach/.105)+1,pts=[]
      const grain=rnd()
      for(let i=0;i<=n;i++){
        const v=i/n
        const x=40.86-.083*sin(PI*v)-.06*cos(phase+v*6)
        const y=4.37-v*reach
        const Z=start+.19*sin(v*4.6+phase)+.05*cos(k+v*11)
        const p=[x,y,Z]
        pts.push(p)
        const side=i%2?1:-1
        const size=(.235+.076*rnd())*(1-v*.48)
        const tint=choose(rnd,[0x44824a,0x316439,0x4d7948,0x558347,0x4f8046,0x376946])
        const tilt=side*(.40+.7*rnd())
        card(6+(k%2),4,tint,grain,i%3!==2,2,2,(u,t,q)=>{
          const w=(u-.5)*size
          q.x=x-.03-.07*t-.044*sin(PI*t)+Math.abs(w)*.32
          q.y=y-t*size+w*tilt*.66
          q.z=Z+w+t*size*tilt
          q.motion=.13*v*t;q.ao=.62+.31*t
        })
      }
      b.tube(pts,.004,3,{surface:'wood',color:0x435739,grain,fine:true})
    }
  }
  function plantBank(){
    for(let i=0;i<6;i++){
      const t=(i+.52)/6
      for(const sign of [-1,1])roots.push([bend(t)+sign*(i%2===0?3.21:2.69),lerp(bottom,porch,t),i%2===0?.42:.65])
    }
    for(const side of [-1,1]){
      for(let i=0;i<23;i++){
        const rnd=generator(121+side*i*15),t=(i+.45+.45*rnd())/23
        const z=lerp(bottom,porch,t),d=side===1?Math.min(3.25,40.51-bend(t)):3.07
        const radius=.58+.36*rnd()
        const inLight=side>0&&Math.abs((t-.052)/.225-Math.round((t-.052)/.225))<.136
        const dist=clamp(d-.48*rnd(),inLight?2.94:2.68,side>0?40.34-bend(t):3.8)
        const x=bend(t)+dist*side
        if(i%6!==2)azalea(x,z,radius*(inLight?.63:1),1283+side*i)
        for(let j=0;j<5;j++){
          const zz=z+(rnd()-.5)*.96
          const xx=bend(phase(zz))+side*(2.20+.73*rnd())
          if(zz>bottom-.08||zz<porch+.09||xx>40.53||xx<33.24)continue
          const a=rnd()*TAU,sz=.068+.125*rnd()
          const yy=bed(xx,zz),g=rnd()
          for(let k=0;k<3;k++){
            const dir=a+k*2.33
            const yend=bed(xx+cos(dir)*sz*.84,zz+sin(dir)*sz*.84)
            spray(12+k%2,5,[xx,yy-.012,zz],dir,sz*.89,sz*1.16,yend-yy+sz*.55,sz*.24,(rnd()-.5)*.3,
              choose(rnd,[0x456a42,0x5e8649,0x507741,0x677b38]),g,false)
          }
          if((i+2*j)%5===0){
            for(let k=0;k<3;k++){
              const d=a+2.32*k,dx=.064*cos(d),dz=.064*sin(d)
              const tip=[xx+dx,yy+sz*(.71+.45*rnd()),zz+dz]
              b.grid(1,1,{surface:'leaf',color:0x557444,grain:g,fine:true,doubleSided:true},(u,v,q)=>{
                q.x=xx+v*dx+(u-.5)*.004;q.z=zz+v*dz;q.y=lerp(yy-.015,tip[1],v)
                q.motion=.07*v
              })
              const s=.028+.028*rnd()
              card(14,3,0xf9efd2,g,false,2,1,(u,v,q)=>{
                q.x=tip[0]+(u-.5)*s;q.y=tip[1]+(v-.5)*s*.45+.008*Math.abs(u-.5)
                q.z=tip[2]+(.5-v)*s;q.motion=.07
              })
            }
          }
        }
      }
    }
  }
  // Taper the outside shoots near the curb, lamps and masonry, including their wind allowance.
  function clearance(g){
    const positions=g.attributes.position
    for(let i=0;i<positions.count;i++){
      const z=positions.getZ(i),x=positions.getX(i),y=positions.getY(i)
      if(x<32.9||x>41.32||z>bottom||z<porch||y>climb(z)+1.6)continue
      const t=phase(z),mid=bend(t),sign=x>mid?1:-1
      const d=Math.abs(t-.052-.225*Math.round((t-.052)/.225))*(bottom-porch)
      const min=2.105+(sign>0?.54*(1-smoothstep(d,.165,.494)):0)
      let a=Math.abs(x-mid)
      if(a<min+.15)a=min+.15*Math.exp((a-min-.15)/.15)
      if(sign>0){
        const cap=40.885-mid
        if(a>cap-.13)a=cap-.13*Math.exp((cap-a-.13)/.13)
      }
      positions.setX(i,mid+sign*a)
    }
    g.computeBoundingBox()
    g.computeBoundingSphere()
  }
  function finish(){
    const result=b.finish()
    for(const m of result.meshes){
      clearance(m.geometry)
      m.userData.townLod.box.copy(m.geometry.boundingBox)
    }
    if(!result.meshes.length)return result
    const material=result.meshes[0].material
    material.defines.GARDEN=1
    material.side=T.DoubleSide
    material.uniforms.edgeLights={value:lights}
    shapeFoliage(result.meshes)
    return result
  }
  return {soil,plantBank,flowers,ivy,azalea,finish}
}

function shapeFoliage(meshes){
  for(const mesh of meshes){
    const g=mesh.geometry,{normal,aMeta}=g.attributes
    const n=new T.Vector3()
    for(let i=0;i<normal.count;i++){
      const kind=aMeta.getW(i)
      if(!kind)continue
      n.fromBufferAttribute(normal,i)
      if(kind===4){
        if(n.x>0)n.negate()
        n.x-=.2;n.y+=.16
      }else{
        if(n.y<0)n.negate()
        n.y+=kind===3?.29:kind===2?.73:.38
      }
      n.normalize();normal.setXYZ(i,n.x,n.y,n.z)
    }
    const t=mesh.userData.townLod
    const k=g.attributes.aSurface,idx=g.index.array,far=idx.slice(0,t.farCount)
    const proxy=far.filter(id=>k.getX(id)===4)
    const stems=far.filter(id=>k.getX(id)!==4)
    idx.set(proxy);idx.set(stems,proxy.length)
    t.proxyCount=proxy.length
  }
}
