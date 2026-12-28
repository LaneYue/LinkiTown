import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {UPPER_FLOORS,UPPER_FINISH_Y,bowFloorZ,createHouseFinish,createPracticalSpill} from './finish-details.js'
import {bake,makeSurfaces,finishTile} from './night.js'
import {createEntrance} from './entrance.js'
import {createHomeCarry} from './carry.js'
const ctxStub=()=>({root:new T.Group(),weather:{daylight:0},lighting:{markShadow(){},finish(){}},onDispose(){},cuboid(){},gate(){return ()=>true},interact(){},say(){},rest(){}})

test('R10 wood finish only covers legal 2F floor, never the central void or stair well, and adds no collider or target',()=>{
 const c=ctxStub(),settings={};let blocks=0,targets=0;c.cuboid=()=>blocks++;c.interact=()=>targets++
 const root=createHouseFinish(c,settings)
 assert.equal(blocks,0);assert.equal(targets,0)
 assert.equal(root.children.length,3,'batches remain bounded')
 const mesh=root.getObjectByName('R10-finish-wood'),a=mesh.geometry.attributes.position
 for(let i=0;i<a.count;i++){
  const x=a.getX(i),z=a.getZ(i),y=a.getY(i)
  if(Math.abs(y-UPPER_FINISH_Y)>.0002&&Math.abs(y-(UPPER_FINISH_Y-.0009))>.0002)continue
  assert.ok(!(x>.405&&x<3.315&&z>-2.548&&z<.426),'no finish in void')
  assert.ok(!(x>-3.993&&x<1.398&&z>-5.48&&z<-4.095),'no finish in stairs')
  if(z>1.0002)assert.ok(z<=bowFloorZ(x)+.001,'arc clipped inside actual facade')
 }
 for(const [i,p] of UPPER_FLOORS.entries())for(const q of UPPER_FLOORS.slice(i+1)){
  const [a,b,c,d]=p,[A,B,C,D]=q;assert.ok(Math.min(b,B)-Math.max(a,A)<=.0001||Math.min(d,D)-Math.max(c,C)<=.0001,'no overlay region overlap')
 }
})

test('R10 finish families are distinct finite linear shared tiles, opaque materials use separate gloss, transparent glass writes no depth',()=>{
 const settings={},other={}
 const m=makeSurfaces({daylight:0},settings,{finish(){}})
 const names=['wood','cloth','rug','stone','plaster','ceramic'],tiles=names.map(k=>finishTile(settings,k))
 assert.equal(new Set(tiles).size,6);assert.equal(finishTile(settings,'wood'),m('wood').map)
 assert.notEqual(finishTile(other,'wood'),tiles[0]);assert.equal(tiles[0].colorSpace,T.NoColorSpace)
 for(const tile of tiles){assert.ok([128,256].includes(tile.image.width));assert.equal(tile.image.height,tile.image.width);assert.ok(tile.generateMipmaps);assert.ok(tile.image.data.every(Number.isFinite));assert.equal(tile.wrapS,T.RepeatWrapping)}
 assert.notDeepEqual(tiles[0].image.data,tiles[3].image.data)
 const glass=m('glass');assert.equal(glass.transparent,true);assert.equal(glass.depthWrite,false);assert.ok(glass.opacity<=.12)
 const indoor=m('interiorGlass');assert.notEqual(indoor,glass);assert.equal(indoor.depthWrite,false);assert.ok(indoor.opacity<=.12)
 const g=new T.BoxGeometry(1,1,1).translate(4,1,-2);g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(.5),3));bake(g,'ceramic');assert.ok(g.attributes.color.array.every(Number.isFinite));assert.equal(g.attributes.sunlit.count,g.attributes.position.count)
})

test('R10 single wood entrance replaces the glass vestibule, and two independent practical lamp pools share one texture with no depth write',()=>{
 const c=ctxStub(),settings={entryLocked:false},carry=createHomeCarry(c)
 createEntrance(c,settings,(k,v)=>settings[k]=v,carry)
 let panes=0
 c.root.traverse(o=>{if(o.isMesh&&['entry-pocket-glass','entry-vestibule-side-glass','entry-glazed-leaf-pane'].includes(o.name)){
   panes++;assert.equal(o.geometry.attributes.position.count,4);assert.equal(o.material.depthWrite,false);assert.ok(o.material.opacity<=.12);assert.equal(o.material.forceSinglePass,true)
 }})
 assert.equal(panes,0);assert.ok(c.root.getObjectByName('entry-oak-security-door'))
 const a=createPracticalSpill(c,'a',0,1,0,1,1),b=createPracticalSpill(c,'b',1,1,0,1,1,true)
 assert.equal(a.mesh.material.map,b.mesh.material.map);assert.equal(a.mesh.material.depthWrite,false)
 a.set(false);assert.equal(a.mesh.visible,false);assert.equal(b.mesh.visible,true);a.set(true);assert.equal(a.mesh.visible,true)
})

test('R16 oak frames the tea room, both doorways, hall, landing, wet area and bow',()=>{
 const floor=createHouseFinish(ctxStub(),{}).getObjectByName('R10-finish-wood')
 const down=new T.Vector3(0,-1,0)
 for(const [x,z] of [[-4.6,-4.8],[-3,-2.64],[-1.08,-1.86],[1.95,-4.72],[4.43,-3.44],[3.9,-3.33],[4.54,-1.03],[5.11,1.57]]){
   const ray=new T.Raycaster(new T.Vector3(x,4,z),down)
   assert.ok(ray.intersectObject(floor,false).length,'oak at '+[x,z])
 }
})

test('R16 nine square mats sit flush in one oak cutout',()=>{
 const root=createHouseFinish(ctxStub(),{})
 const mat=root.getObjectByName('R10-finish-rug'),oak=root.getObjectByName('R10-finish-wood')
 assert.equal(mat.geometry.attributes.position.count,54)
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   const ray=new T.Raycaster(new T.Vector3(4.99+i*.84,4,-4.81+j*.84),new T.Vector3(0,-1,0))
   assert.equal(ray.intersectObject(oak).length,0)
   const hits=ray.intersectObject(mat)
   assert.equal(hits.length,1)
   assert.ok(Math.abs(hits[0].point.y-UPPER_FINISH_Y)<.00001)
 }
})
