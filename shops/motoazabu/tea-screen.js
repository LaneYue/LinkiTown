import {moonPaper} from './moon-paper.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// A free-standing accordion. All twelve leaves share one rigid, framed panel.
// Each pair returns to the same x, keeping the leading edge on the jamb.
export function createTeaScreen(ctx){
  const count=12,w=.263,h=1.89,x=4.238,z=-5.445
  const parts=[]
  function piece(y,width,height,depth,tint,offset=0){
    const g=new T.BoxGeometry(depth,height,width).translate(0,y,offset)
    const color=new T.Color(tint),rgb=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    parts.push(g)
  }
  piece(.950,w-.020,1.824,.009,0xffffff)
  for(const s of [-1,1])piece(h/2,.006,h,.018,0xd8b07c,s*(w/2-.007))
  piece(.019,w-.020,.038,.018,0xc4a074)
  piece(1.876,w-.020,.028,.018,0xe8c793)
  piece(.042,w-.020,.008,.013,0xe0b253)
  // A full-height bronze pin covers the light gap at each fold.
  const pin=new T.CylinderGeometry(.009,.009,h,8).translate(0,h/2,w/2)
  const bronze=new T.Color(0xd5b274),rgb=new Float32Array(pin.attributes.position.count*3)
  for(let i=0;i<rgb.length;i+=3)bronze.toArray(rgb,i)
  pin.setAttribute('color',new T.BufferAttribute(rgb,3));parts.push(pin)
  const template=mergeGeometries(parts),map=moonPaper()
  const mat=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xfff5e3,
    emissiveIntensity:.48,vertexColors:true,roughness:.88})
  function panel(index){
    const g=template.clone(),{position:p,uv}=g.attributes
    for(let j=0;j<p.count;j++){
      // The first box is paper. Sample a quiet patch for the wooden rails.
      if(j<24)uv.setXY(j,(index+.5+p.getZ(j)/(w-.020))/count,(p.getY(j)-.038)/1.824)
      else uv.setXY(j,.02,.97)
    }
    return new T.Mesh(g,mat)
  }
  parts.forEach(g=>g.dispose())
  const group=new T.Group()
  group.name='tea-byobu';group.userData.moving=true;ctx.root.add(group)
  let span=.036,goal=span,armed=0
  const full=(-2.299-z)/count,leaves=[],cells=[]
  function toggle(){
    goal=goal===full?.036:full
    ctx.say(goal===full?'展开会客室屏风。':'收起会客室屏风。')
  }
  for(let i=0;i<count;i++){
    const m=panel(i)
    m.name='tea-panel-'+i;group.add(m);leaves.push(m)
    ctx.interact(m,toggle,2.65)
  }
  template.dispose()
  for(let i=0;i<count*4;i++)cells.push(ctx.gate(x-.008,z+(i+.5)*full/4,.014,full/4))
  function pose(){
    const angle=Math.acos(span/w),dx=Math.sin(angle)*w
    for(const [i,m] of leaves.entries()){
      m.position.set(x-dx/2,3.303,z+(i+.5)*span)
      m.rotation.y=i%2?angle:-angle
    }
  }
  pose()
  return {update(p,dt){
    mat.emissiveIntensity=.48-.34*(ctx.weather?.daylight??0)
    const active=p&&p.y>2.95&&p.y<5.9
    const step=Math.min(.1,dt||0)*.25
    const next=span+Math.max(-step,Math.min(step,goal-span))
    const need=active?Math.min(cells.length,Math.ceil(next*count*4/full)):0
    const old=armed
    while(armed<need){
      if(!cells[armed](true)){
        while(armed>old)cells[--armed](false)
        goal=.036
        return
      }
      armed++
    }
    while(armed>need)cells[--armed](false)
    if(next!==span){span=next;pose()}
  }}
}
