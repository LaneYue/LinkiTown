import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {parts,paint} from '../parts.js'
import {addBasket} from './basket.js'
import {addRegister,total,count} from './register.js'

// Local +X is the customer side. Merchandise travels from the shelves (-Z) to the windows (+Z).
export function addCounter(group){
  const {mesh,mat,rod,box}=parts(group)
  const tau=Math.PI/2,ivory=0xf5efdf,red=0x965448,trim=0x643730,ink=0x302d31,grey=0x504b4b
  const steel=mat(0xb9bec1,{metalness:.32,roughness:.36})
  const rubber=mat(0x242629,{roughness:.71})
  const screen=mat(0x192731,{metalness:.19,roughness:.2})
  const round=(x,y,z,w,h,d,r,m,rot)=>mesh(new RoundedBoxGeometry(w,h,d,1,r),x,y,z,m,rot)
  function print(w,h,draw,light=0){
    const map=paint(w,h,(c)=>{
      const label=(str,x,y,sz,color,width,weight=600)=>{
        c.fillStyle=color
        c.textAlign='center';c.textBaseline='middle'
        c.font=weight+' '+sz+'px "Yu Gothic","Meiryo",sans-serif'
        c.fillText(str,x,y,width||w-10)
      }
      draw(c,label)
    })
    return mat(0xffffff,light?{map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:light}:{map})
  }
  const face=(x,y,z,w,h,m,angle=0)=>mesh(new T.PlaneGeometry(w,h),x,y,z,m,[0,angle,0])
  const sale=print(512,660,(c,t)=>{
    c.fillStyle='#ffdd74';c.fillRect(0,0,512,660)
    c.fillStyle='#b13721';c.fillRect(0,0,512,120)
    t('スーパーS',256,38,38,'#fff')
    t('本日のおすすめ',256,88,48,'#ffe698')
    const items=['りんご','ミルク','緑茶','バナナ','たまご','お米']
    for(let i=0;i<6;i++){
      const x=12+246*(i%2),y=130+145*Math.floor(i/2)
      c.fillStyle='#fff5bc';c.fillRect(x,y,238,138)
      t(items[i],x+119,y+30,31,'#5c3119')
      t([198,238,98,158,258,1980][i]+'円',x+119,y+91,63,'#c34221',212,800)
    }
    t('毎週水曜日　ポイント３倍',256,607,33,'#932e23')
  })
  const notice=print(520,255,(c,t)=>{
    c.fillStyle='#f9f7ef';c.fillRect(0,0,520,255)
    c.fillStyle='#30456b';c.fillRect(0,0,520,60)
    t('お客様へ',260,32,36,'#ffffff')
    t('空きカゴはこちらへ',260,112,40,'#263345')
    t('お戻しください',260,174,40,'#263345')
    t('▼',260,223,29,'#30456b')
  })
  const point=print(420,286,(c,t)=>{
    c.fillStyle='#fcf6ce';c.fillRect(0,0,420,286)
    c.fillStyle='#24714d';c.fillRect(0,0,420,73)
    t('スーパーS',210,38,45,'#ffffff')
    t('ポイントカード',210,113,37,'#1f714a')
    t('会員募集中',210,183,60,'#bb4129')
    t('お申し込みはレジまで',210,250,24,'#25513d')
  })

  // Recessed plinth, service doors and a short utility chase on the customer side.
  box(0,.065,.056,.672,.13,1.386,rubber)
  round(0,.473,.057,.771,.713,1.397,.016,grey)
  box(0,.128,.057,.773,.032,1.402,ink)
  for(const s of [-1,1]){
    for(const z of [-.287,.4]){
      round(s*.391,.461,z,.018,.606,.669,.006,0x484447)
      if(s<0)round(-.402,.704,z,.008,.028,.137,.003,ink)
      for(const y of [.182,.737])for(const d of [-.309,.309]){
        rod([s*.400,y,z+d],[s*.402,y,z+d],.005,steel,8)
      }
    }
    box(s*.398,.795,.057,.014,.032,1.396,steel)
  }
  for(let j=0;j<7;j++)box(.401,.222+.014*j,.38,.004,.006,.282,ink)
  round(0,.843,.06,.878,.065,1.389,.011,ink)
  round(0,.885,.06,.867,.03,1.388,.006,ivory)
  box(0,.864,.06,.881,.008,1.383,steel)

  // Basket shelves have their own tops, black bumpers and steel folding brackets.
  for(const [s,z,d] of [[-1,-.981,.718],[1,1.043,.594]]){
    round(0,.801,z,.886,.05,d,.017,ink)
    round(0,.829,z,.878,.013,d-.009,.006,ivory)
    const base=z-s*d/2
    for(const x of [-.343,.343]){
      box(x,.754,z,.03,.045,d-.063,steel)
      box(x,.562,base+s*.032,.046,.425,.036,steel)
      rod([x,.435,base+s*.034],[x,.744,base+s*(d-.10)],.016,steel)
      for(const y of [.423,.732])rod([x-.025,y,base+s*.048],[x+.025,y,base+s*.048],.015,ink)
    }
  }
  addBasket(group,.016,.836,-.969,1,true)
  addBasket(group,-.01,.836,1.026,1)
  for(const x of [-.235,.235])for(const z of [.885,1.206]){
    rod([x-.021,.043,z],[x+.021,.043,z],.043,rubber,16)
    rod([x-.023,.043,z],[x+.023,.043,z],.017,steel)
    box(x,.088,z,.04,.048,.029,grey)
  }
  round(0,.124,1.042,.613,.043,.437,.012,steel)
  addBasket(group,0,.146,1.042,10)
  // Red-brown privacy panel, with the register accessible from the staff side.
  round(.342,1.114,.366,.061,.428,.737,.016,red)
  round(.342,1.332,.366,.068,.017,.725,.007,trim)
  round(-.038,1.144,.707,.82,.488,.059,.015,red)
  round(-.038,1.39,.707,.798,.018,.061,.007,trim)
  face(.183,1.25,.738,.253,.124,notice)
  face(-.204,1.238,.738,.232,.152,point)
  face(.374,1.143,.551,.223,.287,sale,tau)
  box(.379,1.101,.218,.012,.184,.271,0xdac894)
  face(.386,1.101,.218,.26,.177,point,tau)
  for(const z of [.115,.322])round(.385,1.191,z,.016,.034,.031,.004,0x679067)
  addRegister(group)

  // Barcode reader and change dish, facing across the counter.
  round(-.112,.908,-.31,.42,.016,.38,.008,steel)
  round(-.107,.918,-.31,.323,.007,.253,.003,screen)
  box(-.112,.922,-.31,.267,.001,.003,mat(0xb82a21,{emissive:0xb2100c,emissiveIntensity:.6}))
  round(.115,1.032,-.31,.078,.265,.311,.016,0x46474a)
  round(.074,1.044,-.31,.009,.19,.254,.004,rubber)
  box(.068,1.045,-.31,.005,.068,.174,0x401d23)
  box(.065,1.045,-.31,.003,.004,.156,0xfa4845)
  round(.282,.91,-.471,.212,.02,.203,.008,0x354676)
  for(const k of [-1,1]){
    round(.282+k*.1,.921,-.471,.012,.027,.195,.005,0x3c4e80)
    round(.282,.921,-.471+k*.095,.208,.027,.013,.005,0x3c4e80)
  }
  for(let j=0;j<25;j++)box(.282,.921,-.471+(j-12)*.007,.181,.003,.004,0x506494)
  // Angled electronic payment terminal. Its screen and keys share the same plane.
  round(.293,.935,-.139,.145,.068,.149,.009,ink)
  const terminal=new T.Group()
  group.add(terminal)
  terminal.position.set(.29,1.027,-.143)
  terminal.rotation.z=-.49
  const tp=parts(terminal)
  tp.mesh(new RoundedBoxGeometry(.248,.058,.158,2,.012),0,0,0,0x343941)
  tp.box(-.049,.031,0,.122,.006,.135,screen)
  const lcd=print(400,324,(c,t)=>{
    c.fillStyle='#a9d1bf';c.fillRect(0,0,400,324)
    t('お支払い金額',200,57,41,'#1f4240')
    t('¥ '+total,200,150,86,'#193431')
    c.fillStyle='#2d5150';c.fillRect(0,236,400,88)
    t('カードをどうぞ',200,278,37,'#c6e7d8')
  },.14)
  const num=print(512,364,(c,t)=>{
    const labels=['1','2','3','取消','4','5','6','訂正','7','8','9','確認','*','0','#','決定']
    labels.forEach((v,i)=>{
      const x=i%4*128,y=Math.floor(i/4)*91
      c.fillStyle=i%4===3?['#ce5142','#ffb541','#5e9c64','#2e8a5d'][Math.floor(i/4)]:'#e3e3df'
      c.fillRect(x,y,128,91);t(v,x+64,y+47,i%4===3?42:61,i%4===3?'#fff':'#2c2f3a')
    })
  })
  const button=(x,y,z,w,h,m)=>tp.mesh(new T.PlaneGeometry(w,h),x,y,z,m,[-tau,tau,0,'YXZ'])
  button(-.049,.035,0,.118,.098,lcd)
  for(let j=0;j<4;j++)for(let k=0;k<4;k++){
    const x=.026+j*.024,z=.0495-.033*k
    tp.box(x,.034,z,.019,.012,.027,0x8c9196)
    const uv=button(x,.0402,z,.0269,.0189,num).geometry.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,(k+.025+.95*uv.getX(i))/4,(3-j+.025+.95*uv.getY(i))/4)
  }
  tp.box(.126,0,0,.003,.006,.112,rubber)
  const cable=new T.CatmullRomCurve3([new T.Vector3(.198,1.065,-.142),new T.Vector3(.168,.924,-.076),new T.Vector3(.232,.907,.004),new T.Vector3(.302,.916,.027)])
  mesh(new T.TubeGeometry(cable,12,.006,6,false),0,0,0,rubber)
  const display=print(576,316,(c,t)=>{
    c.fillStyle='#182d36';c.fillRect(0,0,576,316)
    t('スーパーS',288,42,43,'#fdf8df')
    t('お買い上げ点数　　'+count+' 点',288,119,34,'#ccece5')
    c.fillStyle='#618387';c.fillRect(20,163,536,2)
    t('合計',93,237,50,'#f8fff3')
    t('¥ '+total,365,232,95,'#dbffa8',320)
  },.37)
  rod([.333,1.312,.236],[.333,1.506,.236],.021,steel)
  round(.34,1.469,.236,.066,.259,.433,.013,0xefe7d7)
  for(let i=0;i<7;i++)box(.306,1.527-i*.011,.212,.003,.004,.168,0x948f82)
  round(.375,1.47,.236,.009,.226,.402,.004,rubber)
  face(.381,1.47,.236,.384,.211,display,tau)

  // Two-sided illuminated register number.
  const sign=print(384,384,(c,t)=>{
    c.fillStyle='#d6443d';c.fillRect(0,0,384,384)
    t('2',192,204,308,'#fff9de',318,500)
  },.41)
  rod([.318,1.299,.64],[.318,2.249,.64],.019,steel)
  for(const y of [1.345,2.231])rod([.318,y-.022,.64],[.318,y+.022,.64],.033,ink)
  round(.318,2.446,.64,.438,.436,.133,.016,trim)
  for(const s of [-1,1])face(.318,2.446,.64+s*.068,.429,.426,sign,s>0?0:Math.PI)
}
