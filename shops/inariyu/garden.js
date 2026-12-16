import * as T from 'three'
import {PI,half,ink,cedar,beam,wood,leaf,stone,slate,lamp,enamel} from './studio.js'

// Leaves are folded along their midrib. Short shoots and the long leaves of
// the ferns use the same template as the fingers of the maple leaves.
function nursery(s){
  const {random:r,pick,rod,part}=s
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-1,.13,.38,0,.51,.43,1,.13,.38,0,-.11,1],3))
  geo.setAttribute('uv',new T.Float32BufferAttribute([.5,0,0,.4,.5,.45,1,.4,.5,1],2))
  geo.setIndex([0,1,2,0,2,3,1,4,2,2,4,3])
  geo.computeVertexNormals()
  const greens=[0x206046,0x254f3b,0x578346,0x809f3b,0x2d7157]
  const reds=[0xf69328,0xdd5221,0x942634,0xbf2918,0xf58221]
  function spray(g,x,y,z,radius,red=false,count=22){
    for(let i=0;i<count;i++){
      const a=i*2.4,v=r()*.9+.23,b=r()*.82
      part(g,geo,x,y,z,radius*(.074+.1*r()),radius*.217,radius*v,pick(red?reds:greens),leaf,[-b,a,r()-.5])
    }
  }
  function tree(g,x,y,z,h,red,width){
    const trunk=[x+.066,y+h*.55,z-.033]
    rod(g,[x,y,z],trunk,.047,beam,wood,.025)
    for(let j=0;j<13;j++){
      const a=j*2.41,k=1-j/16
      const A=[x+Math.cos(a)*width*k,y+(1-k*.52)*h,z+Math.sin(a)*.197]
      const mid=[x+Math.cos(a)*width*k*.438,y+h*(.28+j*.046),z+Math.sin(a)*.121]
      rod(g,[x+.026,y+(.24+j*.024)*h,z-.014],mid,.018,cedar,wood,.013,6)
      rod(g,mid,A,.013,beam,wood,.006,6)
      for(let m=0;m<5;m++){
        const q=[A[0]+(r()-.5)*.439,A[1]+.196*r(),A[2]+(r()-.5)*.184]
        rod(g,A,q,.005,beam,wood,.002,4)
        for(let i=0;i<7;i++){
          const px=q[0]+(r()-.5)*.267,py=q[1]+(r()-.5)*.142,pz=q[2]+(r()-.5)*.174
          const theta=r()*6.28,tilt=r()*1.5-.39,len=.066+r()*.064
          const col=pick(red?reds:greens)
          for(let k=-2;k<=2;k++)
            part(g,geo,px,py,pz,len*.134,len*.26,len*(1-.13*Math.abs(k)),col,leaf,[tilt,theta+k*.49,.24*k])
        }
      }
    }
  }
  return {spray,tree}
}

export function gardens(s){
  const stock=nursery(s)
  for(const d of [-1,1]){
    pond(s,d,stock)
    const {outer:g,box:b,cyl,solid,random:r,ball,pick,turned,unit}=s
    const x=d*4.986
    b(g,x,.152,1.983,1.552,.297,.608,0x435460,stone,0,.029)
    for(let i=0;i<9;i++)b(g,x+(i-4)*.172,.192,2.287,.167,.236,.032,0x574535,wood)
    b(g,x,.293,1.983,1.568,.042,.627,0x6a7e80,stone)
    b(g,x,.324,1.983,1.462,.052,.513,0x332524,stone)
    solid(x,1.99,1.56,.635,.399)
    const canopy=unit(g)
    stock.tree(canopy,d*4.882,.345,1.976,2.27,d===1,.522)
    s.tick(({time})=>{canopy.rotation.z=.0026*Math.sin(time*1.62+d)})
    for(let j=0;j<15;j++){
      const ax=x+r()*1.308-.654,z=1.821+r()*.224
      stock.spray(g,ax,.343,z,.15+r()*.247,false,12)
      if(j%2===0)for(let k=0;k<8;k++){
        const y=.64+r()*.098
        s.rod(g,[ax,.335,z],[ax+.052*Math.cos(k),y,z+.052*Math.sin(k)],.006,0x466732,leaf)
        ball(g,ax+.052*Math.cos(k),y,z+.052*Math.sin(k),.046,.039,.045,pick(d===1?[0xffb636,0xffd673,0xf6693e]:[0x768ce5,0x98b7ff,0xc991eb]),leaf)
      }
    }
    for(let j=0;j<13;j++)stock.spray(g,x+(j-6)*.103,.411,1.906+.124*r(),.31,false,23)
    turned(g,d*4.388,.341,2.053,[[.097,0],[.078,.173],[.086,.199],[.109,.217]],0x4e5040,stone)
    cyl(g,d*4.388,.671,2.053,.076,.207,0xffc262,lamp)
    cyl(g,d*4.388,.793,2.053,.129,.071,ink,slate,.034)
    s.halo(unit(g),d*4.388,.674,2.152,1.324,1.325,0xff8a25,.51)
  }
}

function pond(s,d,{tree,spray}){
  const {hall,unit,box:b,cyl,ball,turned,random:r,pick,tick,light,ctx,bind,ease}=s
  const g=unit(hall,d*5.137,.136,-.257,d*half)
  b(g,0,.024,0,2.987,.048,1.078,0x184141,stone)
  for(let i=0;i<48;i++){
    const x=(r()-.5)*2.782,z=(r()-.5)*.853
    const edge=Math.abs(z)>.308||Math.abs(x)>1.003
    ball(g,x,edge?.128:.052,z,.081+r()*.157,edge?.087+r()*.15:.066,
      .092+r()*.096,pick([0x273b3b,0x465534,0x3a544f,0x1e4544]),stone,[r(),r(),r()])
  }
  const left=-d*.95
  tree(g,left,.261,-.145,1.621,d===-1,.276)
  for(let i=0;i<18;i++)spray(g,(r()-.5)*2.486,.203,-.346+.125*r(),.23+r()*.285)
  for(let i=0;i<7;i++)spray(g,1.047*d+.134*r(),.251,.41*r(),.295)
  // A kasuga stone lantern on the far bank.
  const lampX=d*.839
  turned(g,lampX,.187,-.157,[[.166,0],[.18,.07],[.094,.15],[.071,.413],[.184,.519],[.196,.566]],0x7b8272,stone)
  b(g,lampX,.867,-.157,.204,.253,.217,0xffc568,lamp)
  for(const k of [-1,1])for(const q of [-1,1])b(g,lampX+.097*k,.869,-.157+.104*q,.033,.302,.033,0x666459,stone)
  cyl(g,lampX,1.031,-.157,.271,.127,0x545b54,stone,.094,0,6)
  ball(g,lampX,1.152,-.157,.069,.106,.069,0x747462,stone)
  s.halo(unit(g),lampX,.869,.004,1.17,1.183,0xff9827,.63)
  for(let j=0;j<5;j++){
    const x=.69-.087*j
    cyl(g,x,.235,.237+.057*Math.sin(j*2),.067,.009,0x5b923c,leaf,.067,0,12)
  }
  const splash={value:0}
  const surface=new T.Mesh(new T.PlaneGeometry(2.926,1.03),new T.ShaderMaterial({
    uniforms:{...light.params,splash},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 a;
      void main(){a=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 a;
      uniform float time,splash;
      uniform sampler2D grain;
      void main(){
        vec2 uv=(a-.5)*vec2(2.9,1.);
        float ripple=sin(length(uv)*64.-time*5.)*(.42+splash);
        float n=texture2D(grain,uv*.5+vec2(time*.06,0.)).b;
        float k=pow(max(0.,1.-abs(n-.46+.08*ripple)*4.),4.);
        gl_FragColor=vec4(vec3(.03,.24,.23)+vec3(.48,.73,.65)*k,.236+.18*k);
        #include <colorspace_fragment>
      }`
  }))
  surface.position.set(0,.227,0)
  surface.rotation.x=-half
  surface.name='坪庭の鯉'
  g.add(surface)
  const call=()=>{
    splash.value=1
    ctx.say('水面漾开了一圈涟漪。红白锦鲤从石灯笼下游了过来。')
  }
  ctx.interact(surface,call,2.52)
  for(let i=0;i<5;i++){
    const fish=unit(g)
    const scale=i%2?.761:.98
    fish.scale.setScalar(scale)
    const col=[0xef5425,0xffd53b,0xfff1d6,0xf94c12,0xf9daba][i]
    ball(fish,0,0,0,.049,.045,.124,col,enamel)
    ball(fish,0,.022,.042,.042,.035,.047,i===1?0xfca821:0xc42b17,enamel)
    for(const k of [-1,1]){
      ball(fish,k*.032,.014,.082,.008,.008,.009,ink,enamel)
      ball(fish,k*.047,.009,-.016,.026,.008,.043,0xffb056,enamel,[0,-k*.734,0])
    }
    const tail=unit(fish,0,0,-.082)
    ball(tail,0,0,-.041,.026,.024,.065,col,enamel)
    for(const k of [-1,1])ball(tail,k*.018,.004,-.103,.013,.027,.047,col,enamel,[0,-k*.489,0])
    bind(fish,'錦鯉',call)
    tick(({time})=>{
      const a=time*(.46+.04*i)+i*PI*.4
      const w=.746-.421*splash.value
      fish.position.set(Math.sin(a)*w,.155+.014*Math.sin(a*3),.235*Math.cos(a)+splash.value*.108)
      fish.rotation.y=Math.atan2(w*Math.cos(a),-.235*Math.sin(a))
      tail.rotation.y=.41*Math.sin(8*time+i)
    })
  }
  tick(({dt})=>splash.value=ease(splash.value,0,dt,.46))
}
