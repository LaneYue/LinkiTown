import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {mountShop,SIDEWALK} from '../../src/city/shop.js'
import {createMemoryBackend,createStorage} from '../../src/runtime/storage/index.js'
import meta from './shop.json' with {type:'json'}
import {createShop} from './index.js'
import {GARDEN_SEATS,isGardenOutdoor,isRoofOutdoor} from './garden.js'
import {CANOPY,SKY} from './garden-weather.js'
function fixture(t){
 const sky={daylight:0,rain:.85,wetness:.8},foot=new T.Vector3(),cam=new T.PerspectiveCamera(66,1,.035,80),messages=[],targets=new Map()
 const shop=mountShop(meta,ctx=>createShop({...ctx,get resting(){return ctx.resting},interact(m,f,r){targets.set(m.name,m);ctx.interact(m,f,r)}}),s=>messages.push(s),{},undefined,{weather:sky,storage:createStorage({backend:createMemoryBackend()})})
 t.after(()=>shop.dispose());let x=8.9,y=.068,z=-.02,seconds=0
 function step(n=1){for(let i=0;i<n;i++){foot.set(x,y+SIDEWALK,z);cam.position.copy(shop.restView?.eye??foot.clone().add(new T.Vector3(0,1.55,0)));cam.updateMatrixWorld(true);shop.update(seconds+=.05,.05,foot,false,cam)}shop.root.updateMatrixWorld(true)}
 const seed=(a,b,c)=>{x=a;y=b;z=c;step(2)}
 const get=n=>targets.get(n)??shop.root.getObjectByName(n)
 const click=(n,off=[0,0,0])=>{const m=get(n);assert.ok(m,'missing '+n);cam.position.copy(shop.restView?.eye??foot.clone().add(new T.Vector3(0,1.55,0)));cam.lookAt(new T.Box3().setFromObject(m).getCenter(new T.Vector3()).add(new T.Vector3(...off)));cam.updateMatrixWorld(true);const hit=shop.pick(cam);assert.equal(hit?.obj?.children?.[0]?.name,n,'real target '+n);hit.use();step(3)}
 const pose=()=>shop.restView
 return {sky,shop,step,seed,click,get,pose,messages,foot}
}
test('R9 three independent real outdoor seats, one carried coffee identity between outside coasters, Q recovery',t=>{
 const f=fixture(t)
 for(const d of GARDEN_SEATS){f.seed(...d.approach);const before=f.foot.clone();f.click('r9-seat-'+d.id,[.14,0,.10]);assert.ok(f.pose(),'real rest '+d.id);assert.ok(f.pose().eye.distanceTo(new T.Vector3(d.eye[0],d.eye[1]+SIDEWALK,d.eye[2]))<1e-4);assert.ok(f.foot.equals(before));f.shop.stand();f.step();assert.ok(!f.pose()&&f.foot.equals(before))}
 f.seed(3.75,.081,-4.17);f.click('r6-mug');f.step(18);f.click('r6-gooseneck-kettle');f.step(75);f.click('r6-mug');const coffee=f.shop.heldItem;assert.ok(coffee?.id==='r6-coffee')
 f.seed(9.15,.068,-.04);f.click('r9-seat-engawa');f.click('drink-spot-courtyard');assert.ok(!f.shop.heldItem&&coffee.tableModel.visible);f.click('drink-spot-courtyard');assert.equal(f.shop.heldItem,coffee);coffee.use();f.step(20);f.shop.stand()
 for(const d of GARDEN_SEATS.slice(1)){
   f.seed(...d.approach);f.click('r9-seat-'+d.id);f.click('drink-spot-roof');assert.ok(!f.shop.heldItem&&coffee.tableModel.visible);f.click('drink-spot-roof');assert.equal(f.shop.heldItem,coffee);assert.equal(coffee.tableModel.visible,false);coffee.use();f.step(20);f.shop.stand()
 }
 f.seed(4.4,.081,-4.13);f.click('r6-wash-saucer');f.step(25);assert.equal(f.shop.heldItem,null)
})
test('R16 town owns all rain streaks and controls surface water',t=>{
 const f=fixture(t)
 assert.equal(f.get('r9-clipped-rain'),undefined)
 f.get('r9-open-air-weather').traverse(m=>assert.ok(!m.isLine))
 assert.ok(isGardenOutdoor(new T.Vector3(10.2,.07,-1.2)));assert.ok(!isGardenOutdoor(new T.Vector3(10.2,.07,-4.10)));assert.ok(!isGardenOutdoor(new T.Vector3(14.8,.07,-1.2)))
 assert.ok(isRoofOutdoor(new T.Vector3(4.8,6.54,.82)));assert.ok(!isRoofOutdoor(new T.Vector3(-1.5,6.54,-4.8)));assert.ok(!isRoofOutdoor(new T.Vector3(4.8,3.30,.82)))
 f.seed(10.12,.067,-.95);assert.equal(f.shop.rainIsolation,0);f.seed(10.12,.067,-4.36);assert.ok(f.shop.rainIsolation>.25);f.seed(5.1,6.54,.65);assert.equal(f.shop.rainIsolation,0);f.seed(-2,6.54,-4.75);assert.ok(f.shop.rainIsolation>.05)
 f.sky.rain=0;f.sky.wetness=.85;f.step();assert.ok(f.get('r9-wet-surfaces').visible);assert.equal(f.get('r9-chain-water').visible,false)
 f.sky.daylight=1;f.sky.wetness=.0;f.step();assert.ok(!f.get('r9-wet-surfaces').visible&&!f.get('r9-rain-impact').visible)
})
test('R9 private roof glass rail continuous collision, west stair exit and east passage stay open, same tree silhouette at distance',t=>{
 const f=fixture(t),c=f.shop.cuboids,blocked=(x,y,z,r=.18)=>c.some(({bounds:b})=>x+r>b.min.x&&x-r<b.max.x&&z+r>b.min.z&&z-r<b.max.z&&y+.40<b.max.y&&y+1.55>b.min.y)
 for(let i=0;i<20;i++){const x=SKY.x0+(SKY.x1-SKY.x0)*i/19,z=SKY.z0+(SKY.z1-SKY.z0)*i/19;assert.ok(blocked(x,6.56,SKY.z0));assert.ok(blocked(x,6.56,SKY.z1));assert.ok(blocked(SKY.x0,6.56,z));assert.ok(blocked(SKY.x1,6.56,z))}
 assert.ok(!blocked(-4.19,6.55,-4.8),'free west stair exit');assert.ok(!blocked(3.77,6.55,-1.66),'walk east of skylight');assert.ok(!blocked(5.06,6.55,-2.71),'walk down roof terrace');assert.ok(blocked(-5.54,6.55,-.6),'edge rail')
 const tree=f.get('r9-maple'),near=f.get('r9-maple-near-palms'),far=f.get('r9-maple-far-palms'),count=m=>m.geometry.attributes.position.count/3
 assert.ok(tree.isLOD&&tree.levels[1].distance===30);assert.ok(count(near)>4000&&count(near)<55000&&count(far)<count(near)*.5)
 const b=new T.Box3().setFromObject(near);assert.ok(b.min.x>8.7&&b.max.x<12.4&&b.min.z>-3.4&&b.max.z<1.3)
 t.diagnostic('palms '+count(near)+' near triangles, '+count(far)+' far triangles; registered physical volumes '+c.length)
})

test('R16 real screen pick from hall and inside, clear downstairs, reverse on obstruction',t=>{
 const f=fixture(t)
 f.seed(3.56,3.302,-4.18)
 const edge=()=>f.get('tea-panel-11').position.z
 assert.ok(edge()<-4.99)
 f.click('tea-panel-11');f.step(22)
 assert.ok(edge()>-2.45)
 assert.equal(f.shop.accessible(4.23,-4.13),false)
 assert.equal(f.shop.accessible(3.91,-3.37),true)
 f.seed(4.23,.06,-4.13)
 assert.equal(f.shop.accessible(4.23,-4.13),true)
 f.seed(4.94,3.302,-4.15)
 f.click('tea-panel-5');f.step(22)
 assert.ok(edge()<-4.99)
 f.seed(3.56,3.302,-4.18);f.click('tea-panel-11')
 f.seed(4.23,3.302,-4.13);f.step(42)
 assert.ok(edge()<-4.99)
})
test('R16 courtyard corner returns meet both facades and the long sill',t=>{
 const f=fixture(t)
 const sign=new T.Box3(new T.Vector3(7.03,.20,1.2),new T.Vector3(7.47,1.45,1.64))
 assert.ok(!f.shop.cuboids.some(({bounds})=>bounds.intersectsBox(sign)))
 for(const [x,start] of [[7.57,1],[12.46,.40]]){
   for(let z=start+.001;z<1.46;z+=.02){
     assert.ok(f.shop.cuboids.some(({bounds:b})=>b.containsPoint(new T.Vector3(x,.5,z))),String([x,z]))
   }
 }
})

test('R17 paper artwork is continuous and the rear wall projection is gone',t=>{
 const f=fixture(t)
 f.seed(3.76,3.302,-5.16)
 assert.ok(!f.shop.cuboids.some(({bounds})=>bounds.containsPoint(new T.Vector3(3.76,4,-5.16))))
 const paper=f.get('tea-panel-0').material
 assert.ok(paper.emissiveIntensity>.4)
 assert.equal(f.get('tea-screen-return'),undefined)
 assert.equal(f.get('tea-byobu').children.length,12)
 for(let i=0;i<12;i++){
   const panel=f.get('tea-panel-'+i)
   assert.equal(panel.material.map,paper.map)
   const uv=panel.geometry.attributes.uv
   const u=Array.from({length:24},(_,j)=>uv.getX(j))
   assert.ok(Math.abs(Math.min(...u)-i/12)<.00001)
   assert.ok(Math.abs(Math.max(...u)-(i+1)/12)<.00001)
 }
 f.sky.daylight=1;f.step()
 assert.ok(paper.emissiveIntensity<.2)
})
