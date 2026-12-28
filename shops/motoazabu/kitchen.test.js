import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Group,Vector3,PerspectiveCamera} from 'three'
import {mountShop,SIDEWALK} from '../../src/city/shop.js'
import {createStorage,createMemoryBackend} from '../../src/runtime/storage/index.js'
import meta from './shop.json' with {type:'json'}
import {house} from './house.js'
import {createHomeCarry} from './carry.js'
import {createKitchen} from './kitchen.js'

// Exercise the PUBLIC host raycast, range, physical occlusion, held and
// seating APIs (not stored callbacks). WebGL/native mouse QA complements it.
function fixture(t){
  const msgs=[],targets=new Map(),foot=new Vector3()
  const cam=new PerspectiveCamera(66,1,.028,100);let carry,kit,x=3,z=-3.64,clock=0
  const shop=mountShop(meta,ctx=>{
    house(ctx,{})
    carry=createHomeCarry(ctx)
    carry.createDrinkSpot({id:'living',x:4.10,y:.446,z:-.57})
    carry.createDrinkSpot({id:'courtyard',x:10.37,y:.583,z:.72})
    kit=createKitchen(ctx,{},()=>{},carry)
    ctx.root.traverse(o=>{if(o.isMesh&&o.name)targets.set(o.name,o)})
    return {get heldItem(){return carry.heldItem},update({player,dt,resting,view,muted}){kit.update(player,dt,resting,view,muted)}}
  },v=>msgs.push(v),{},undefined,{storage:createStorage({backend:createMemoryBackend()})})
  t.after(()=>shop.dispose())
  const frames=(n=1)=>{for(let i=0;i<n;i++){foot.set(x,.081+SIDEWALK,z);shop.update(clock+=1/30,1/30,foot,true,cam)}shop.root.updateMatrixWorld(true)}
  const seed=(a,b)=>{x=a;z=b;frames(3)}
  const aim=(name,off=[0,0,0])=>{
    const obj=targets.get(name);assert.ok(obj,'registered '+name)
    cam.position.copy(shop.restView?.eye??new Vector3(x,1.63+SIDEWALK,z))
    const point=new Box3().setFromObject(obj).getCenter(new Vector3()).add(new Vector3(...off))
    cam.lookAt(point);cam.updateMatrixWorld()
    return shop.pick(cam)
  }
  const hit=(name,off,alternates=[])=>{const h=aim(name,off),got=h?.obj.children[0]?.name;assert.ok(got===name||alternates.includes(got),'expected '+name+', reached '+got);h.use();frames()}
  seed(x,z)
  return {shop,kit,carry,hit,aim,frames,seed,foot,msgs}
}
test('R6 real shelf picking, open gasketed door, stock identities, returns and cabinet motion',t=>{
  const f=fixture(t),r=()=>f.kit.report()
  assert.notEqual(f.aim('r6-milk')?.obj.children[0]?.name,'r6-milk','cannot pick through closed refrigerator')
  f.hit('r6-fridge-door');f.frames(28);assert.equal(r().fridge,1)
  for(const key of ['milk','water','juice','food']){
    f.hit('r6-'+key,undefined,['r6-'+key+'-slot']);assert.equal(r().stock[key],'hand');const held=f.carry.current
    f.hit('r6-'+key+'-slot');assert.equal(r().stock[key],'shelf');assert.equal(f.carry.current,null)
    assert.ok(held.model.isGroup)
  }
  f.hit('r6-fridge-door');f.frames(28);assert.equal(r().fridge,0)
  f.seed(3.81,-3.83)
  for(const d of ['r6-drawer-cutlery','r6-drawer-linen','r6-pantry-door']){
    const g=f.shop.root.getObjectByName(d).parent,initial=g.position.z,rotation=g.rotation.y
    f.hit(d);f.frames(25);assert.ok(Math.abs(g.position.z-initial)>.27||Math.abs(g.rotation.y-rotation)>1)
    f.hit(d);f.frames(25);assert.ok(Math.abs(g.position.z-initial)+Math.abs(g.rotation.y-rotation)<.0001)
  }
})
test('R6 one cup: brewing, milk, latte; moving across rooms, seated drink, rinsing, black rebrew',t=>{
  const f=fixture(t),r=()=>f.kit.report()
  f.hit('r6-fridge-door');f.frames(27);f.hit('r6-milk',undefined,['r6-milk-slot']);f.seed(3.79,-3.86)
  f.hit('r6-milk-trivet');assert.equal(r().milk,'bar')
  f.hit('r6-mug');f.frames(18);assert.equal(r().phase,'empty')
  f.hit('r6-gooseneck-kettle');f.frames(31);assert.equal(r().stream,true);assert.ok(r().volume>.02&&r().volume<.7)
  f.frames(53);assert.equal(r().phase,'black')
  f.hit('r6-milk-trivet',[0,.13,0]);f.frames(24);assert.equal(r().phase,'blend');assert.equal(r().stream,true)
  f.frames(40);assert.equal(r().phase,'latte')
  f.hit('r6-mug');const original=f.carry.current;assert.equal(original.title,'拿铁')
  assert.equal(r().mugOnCounter,false);assert.equal(r().mugParked,false)
  for(const [name,x,z] of [['dining',5.73,-3.20],['living',4.33,-1.38],['courtyard',10.39,-.39]]){
    f.seed(x,z);f.hit('drink-spot-'+name);assert.equal(r().cup,'placed');assert.equal(r().mugParked,true)
    assert.equal(f.carry.getSpot(name).item,original);assert.equal(f.shop.heldItem,null)
    f.hit('drink-spot-'+name);assert.equal(f.shop.heldItem,original);assert.equal(r().mugParked,false)
  }
  f.seed(5.71,-2.0);f.hit('r6-dining-seat-1');assert.ok(f.shop.restView)
  for(let i=2;i>=0;i--){f.shop.heldItem.use();f.shop.heldItem.use();f.frames(24);assert.equal(r().sips,i)}
  assert.equal(r().volume,0);assert.equal(f.carry.current,original)
  f.shop.stand();f.seed(4.35,-3.82);f.hit('r6-wash-saucer');f.frames(30)
  assert.equal(r().phase,'rack');assert.equal(f.carry.current,null);assert.equal(r().mugParked,false)
  f.seed(3.66,-3.82);f.hit('r6-mug');f.frames(17);f.hit('r6-gooseneck-kettle');f.frames(86);f.hit('r6-mug');assert.equal(f.carry.current,original);assert.equal(original.title,'黑咖啡')
})
test('R6 each chair has its own forward-facing eye, ordinary off-centre click, no seat steal while resting, same safe exit',t=>{
  const f=fixture(t)
  for(let i=0;i<4;i++){
    const a=Math.PI*(.25+.5*i),dx=Math.cos(a),dz=Math.sin(a),x=4.56+.938*dx,z=-2.99+.938*dz
    f.seed(x+dx*.38,z+dz*.38);const foot=f.foot.clone()
    f.hit('r6-dining-seat-'+(i+1),[.08,.01,-.08]);const eye=f.shop.restView?.eye
    assert.ok(eye&&Math.abs(eye.x-x)<.002&&Math.abs(eye.z-z)<.002)
    assert.equal(f.foot.distanceTo(foot),0)
    assert.notEqual(f.aim('r6-dining-seat-'+(i+1))?.obj.children[0]?.name,'r6-dining-seat-'+(i+1))
    f.shop.stand();f.frames();assert.equal(f.shop.restView,null)
  }
})


test('R6 counter never replaces a held book, a parked cup, or a used but unrinsed cup',t=>{
  const f=fixture(t),report=()=>f.kit.report(),book={id:'test-book',kind:'book',model:new Group(),label:'阅读',use(){}}
  f.seed(3.77,-3.83);assert.ok(f.carry.take(book));f.hit('r6-mug');assert.equal(report().phase,'rack')
  assert.equal(f.shop.heldItem,book);assert.ok(f.carry.release(book))
  f.hit('r6-mug');f.frames(16);f.hit('r6-gooseneck-kettle');f.hit('r6-gooseneck-kettle');f.frames(85);f.hit('r6-mug')
  const cup=f.carry.current;f.seed(5.78,-3.25);f.hit('drink-spot-dining');assert.equal(f.carry.getSpot('dining').item,cup)
  f.seed(3.76,-3.84);f.hit('r6-cup-rack');f.hit('r6-gooseneck-kettle');assert.equal(report().phase,'out')
  assert.equal(report().mugOnCounter,false);assert.equal(report().mugParked,true)
  assert.ok(f.carry.take(book));f.seed(5.78,-3.25);f.hit('drink-spot-dining');assert.equal(f.carry.current,book);assert.equal(f.carry.getSpot('dining').item,cup)
})
