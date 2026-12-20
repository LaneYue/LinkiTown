import * as T from 'three'

const names={parcel:'衣袋',bag:'衣篮',wet:'湿毛巾',dry:'干衣篮',shoes:'运动鞋',washedShoes:'洗好的鞋',dryShoes:'干鞋',coffee:'咖啡',bagel:'贝果'}
function laundryProp(key){
  const g=new T.Group(),mats=new Map()
  function mesh(geo,c,pos=[0,0,0],scale=[1,1,1]){
    if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.77}))
    const m=new T.Mesh(geo,mats.get(c));m.position.set(...pos);m.scale.set(...scale);g.add(m);return m
  }
  const sphere=(c,p,s)=>mesh(new T.SphereGeometry(1,18,12),c,p,s)
  if(['shoes','washedShoes','dryShoes'].includes(key)){
    for(const x of [-.044,.044]){
      sphere('#f1e8d8',[x,-.008,.005],[.038,.016,.092])
      sphere('#536b62',[x,.009,0],[.035,.025,.085])
      sphere('#384641',[x,.027,.033],[.026,.007,.028])
      for(let i=0;i<4;i++)mesh(new T.BoxGeometry(.044,.004,.003),'#e9e4cc',[x,.031-i*.001,-.003-i*.01]).rotation.y=i%2?.13:-.13
    }
    return g
  }
  return g
}
export function createCarry(state,commons,onUse){
  const cache=new Map(),root=new T.Group()
  const ambient=new T.AmbientLight(0xfff4e1,1.6),sun=new T.DirectionalLight(0xfff4df,1.4)
  sun.position.set(-.3,1,.8);root.add(ambient,sun)
  let key=null,modelKey=null,prop=null,anim=0,swallow=false
  const held={model:root,get label(){return state.foodStage==='held'?((state.food==='coffee'?'喝咖啡':'吃贝果')+' ×'+state.bites):(state.hand==='parcel'?'收好衣袋':['bag','wet','shoes'].includes(state.hand)?'寄存'+names[state.hand]:'查看'+names[state.hand])},use:()=>onUse()}
  function sync(){
    const k=state.foodStage==='held'?state.food:(state.hand==='empty'?null:state.hand)
    const variant=state.foodStage==='held'?k+state.bites:k
    if(variant===modelKey)return
    modelKey=variant
    if(prop)prop.removeFromParent()
    key=k;prop=null
    if(!k)return
    if(!cache.has(variant))cache.set(variant,commons?.getHandModel?.(k,state)??laundryProp(k))
    prop=cache.get(variant);root.add(prop)
  }
  function update(dt=0,time=0){
    sync()
    if(anim>0){anim=Math.max(0,anim-dt);if(anim<=0&&swallow){swallow=false;onUse(true);sync()}}
    const u=anim?Math.sin((1-anim/.6)*Math.PI):0
    const snack=key==='coffee'||key==='bagel'
    root.scale.setScalar(key==='bagel'?.56:snack?.69:.82)
    root.position.set(.107-u*.084,-.121+.0015*Math.sin(time*2.6)+u*.119,-.51+u*.17)
    root.rotation.set((key==='bagel'?.60:.26)+u*(key==='coffee'?.65:.17),-.16,.025+u*.038)
  }
  return {get held(){sync();return key?held:null},taste(){if(anim>0)return;anim=.6;swallow=true},update,
    dispose(){
      const r=new Set()
      for(const g of cache.values())g.traverse(m=>{if(m.geometry)r.add(m.geometry);for(const mat of [m.material].flat())if(mat){r.add(mat);for(const t of Object.values(mat))if(t?.isTexture)r.add(t)}})
      for(const a of r)a.dispose()
      root.clear()
    }}
}
