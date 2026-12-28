import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3,PerspectiveCamera} from 'three'
import {mountShop,SIDEWALK} from '../../src/city/shop.js'
import {createStorage,createMemoryBackend} from '../../src/runtime/storage/index.js'
import meta from './shop.json' with {type:'json'}
import {house} from './house.js'
import {createHomeCarry} from './carry.js'
import {createBedrooms,BEDROOM_DEFAULTS} from './bedrooms.js'
import {BEDS} from './sleep-details.js'

function fixture(t){
  const settings={...BEDROOM_DEFAULTS,bowLit:true,bedside:true,living:true,vanity:true}
  const text=[],targets=new Map(),cam=new PerspectiveCamera(65,1,.035,80),foot=new Vector3()
  let rooms,carry,time=0
  const shop=mountShop(meta,c=>{
    const ctx={...c,get resting(){return c.resting},interact(m,a,r){c.interact(m,a,r);targets.set(m.name,m)}}
    house(ctx,settings);carry=createHomeCarry(ctx)
    rooms=createBedrooms(ctx,settings,(key,v)=>settings[key]=v,carry)
    return {get heldItem(){return carry.heldItem},update({player,dt,resting,view}){rooms.update(player,dt,resting,view)}}
  },s=>text.push(s),{},undefined,{storage:createStorage({backend:createMemoryBackend()})})
  t.after(()=>shop.dispose())
  const step=(n=1)=>{for(let i=0;i<n;i++){shop.update(time+=.05,.05,foot,false,cam);shop.root.updateMatrixWorld(true)}}
  const seed=(x,y,z)=>{foot.set(x,y+SIDEWALK,z);cam.position.set(x,y+SIDEWALK+1.53,z);cam.updateMatrixWorld();step(2)}
  const aim=(id,off=[0,0,0])=>{
    const m=targets.get(id);assert.ok(m,'missing '+id)
    if(shop.restView)cam.position.copy(shop.restView.eye)
    else cam.position.copy(foot).y+=1.53
    const point=new Box3().setFromObject(m).getCenter(new Vector3()).add(new Vector3(...off))
    cam.lookAt(point);cam.updateMatrixWorld();step()
    return shop.pick(cam)
  }
  const click=(id,off)=>{
    const q=aim(id,off);assert.equal(q?.obj.children[0].name,id,'real mounted pick: '+id)
    q.use();step(2)
  }
  return {shop,cam,foot,targets,text,rooms,carry,settings,seed,step,click,aim}
}

test('R7: three physically placed pillow poses, broad mattresses, independent bedside and street-view seats',t=>{
  const f=fixture(t)
  const poses=[[13.51,.081,-1.27],[-3.34,3.3,-.97],[5.01,3.30,-1.04]]
  for(const [i,b] of BEDS.entries()){
    f.seed(...poses[i]);const feet=f.foot.clone()
    f.click('r7-rest-bed-'+b.id,[0,-.034,-.65]);const r=f.shop.restView
    assert.ok(r);assert.ok(r.eye.distanceTo(new Vector3(b.eye[0],b.eye[1]+SIDEWALK,b.eye[2]))<.00001)
    assert.ok(r.pitch>.20&&r.pitch<.62,'positive look at ceiling, sash or courtyard')
    assert.ok(f.foot.equals(feet));f.shop.stand();f.step(2);assert.ok(!f.shop.restView&&f.foot.equals(feet))
  }
  f.seed(13.41,.081,-1.44);f.click('r7-light-bedside');assert.equal(f.settings.bedside,false);assert.equal(f.settings.masterRightLit,true)
  f.seed(16.31,.081,-1.41);f.click('r7-light-masterRightLit');f.click('r7-drawer-masterRightLit');f.step(12)
  assert.ok(f.shop.root.getObjectByName('r7-drawer-travel-masterRightLit').position.z>.18)
  f.click('r7-drawer-masterRightLit');f.step(12);assert.ok(f.shop.root.getObjectByName('r7-drawer-travel-masterRightLit').position.z<.001)
  f.seed(4.96,3.30,.53);f.click('r7-rest-bow');assert.ok(f.shop.restView&&Math.abs(Math.abs(f.shop.restView.yaw)-Math.PI)<.15)
  f.shop.stand();f.step();f.click('r7-light-bowLit');assert.equal(f.settings.bowLit,false)
})

test('R7: both independent tatami cushions, unomi on one common carry slot, no duplicate brew and shade slides only in window track',t=>{
  const f=fixture(t)
  f.seed(5.28,3.302,-4.19);f.click('r7-rest-zabuton-west');assert.ok(f.shop.restView);const first=f.shop.restView.eye.clone()
  f.click('r7-tea-tin');f.click('r7-tea-pot');assert.equal(f.rooms.tea.state,'brewing');f.click('r7-tea-pot');f.step(50)
  assert.equal(f.rooms.tea.state,'brewed');f.click('r7-tea-pot');f.step(35);assert.equal(f.rooms.tea.state,'ready')
  f.click('r7-tea-cup');const tea=f.carry.current;assert.equal(tea.id,'washitsu-sencha')
  f.click('r7-tea-tin');assert.equal(f.rooms.tea.state,'away')
  tea.use();f.step(13);f.click('drink-spot-washitsu');assert.ok(!f.carry.current&&f.carry.contains(tea))
  f.click('drink-spot-washitsu');assert.equal(f.carry.current,tea);tea.use();f.step(13);f.click('r7-tea-cup')
  assert.equal(f.rooms.tea.state,'empty');assert.equal(f.carry.contains(tea),false)
  f.shop.stand();f.seed(6.47,3.302,-4.15);f.click('r7-rest-zabuton-east');assert.ok(f.shop.restView.eye.distanceTo(first)>1.4)
  for(const id of ['r7-tea-pot','r7-tea-tin','r7-tea-cup','drink-spot-washitsu'])assert.equal(f.aim(id)?.obj.children[0].name,id,'seated reach from the other side: '+id)
  f.shop.stand();f.step()
  f.seed(6.76,3.302,-3.68);const m=f.shop.root.getObjectByName('r7-shoji-slider'),start=m.position.z
  f.click('r7-shoji-pull');f.step(20);assert.ok(start-m.position.z>1.0)
  f.click('r7-shoji-pull');f.step(20);assert.ok(Math.abs(start-m.position.z)<.002)
})

test('R7: three real original storage apertures, curtains on curved rail, and recoverable physical book',t=>{
  const f=fixture(t)
  for(const [id,p] of [['master',[14.32,.08,-4]],['west',[-2.95,3.3,-1.82]],['bay',[6.44,3.3,.57]]]){
    f.seed(...p);f.click('r7-wardrobe-'+id);f.step(20);f.click('r7-wardrobe-'+id);f.step(20)
  }
  f.seed(3.62,3.3,.78);f.click('r7-curtain-bayDrapes');f.step(22);assert.equal(f.settings.bayDrapes,false)
  f.click('r7-curtain-bayDrapes');f.step(22);assert.equal(f.settings.bayDrapes,true)
  f.seed(5.74,3.3,.52);f.click('book-cover-r7-window-journal')
  const book=f.carry.current;assert.equal(book.kind,'book');book.use();f.step()
  assert.equal(f.shop.root.getObjectByName('book-open-r7-window-journal').visible,true)
  book.use();f.step();f.click('book-return-r7-window-journal');assert.equal(f.carry.current,null)
  f.seed(-3.08,3.30,-.04);f.click('book-cover-r7-west-fieldnotes')
  assert.equal(f.carry.current.title,'山眠手帖');f.click('book-return-r7-west-fieldnotes');assert.equal(f.carry.current,null)
})

test('弧窗长凳背后保持连续步行净空',t=>{
  const f=fixture(t)
  for(let x=3.36;x<5.63;x+=.025){
    const z=.84
    for(const {bounds:{min,max}} of f.shop.cuboids){
      if(max.y<=3.51||min.y>=4.98)continue
      assert.ok(x+.21<=min.x||x-.21>=max.x||z+.21<=min.z||z-.21>=max.z,
        JSON.stringify({x,z,min,max}))
    }
  }
})
