import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Group,Texture} from 'three'
import {createForecourt} from '../src/city/forecourt.js'
import {createEnvironment} from '../src/render/environment.js'
import {disposeTree,RADIUS} from '../src/city/shop.js'

test('スーパーS 停车区避开正门和两侧后勤通道，购物车、护栏与汽车均阻挡步行',t=>{
  const ground=new Group(),objects=new Group()
  const home={environment:createEnvironment('day'),clock:{value:0},reflection:{texture:new Texture()}}
  t.after(()=>{
    for(const group of [ground,objects])disposeTree(group)
    home.reflection.texture.dispose()
    home.environment.dispose()
  })
  const {blocks}=createForecourt({ground,objects,home})
  const blocked=(x,z)=>blocks.some(([l,n,r,s])=>
    x>l-RADIUS&&x<r+RADIUS&&z>n-RADIUS&&z<s+RADIUS)
  for(const [x,z] of [[-7.4,6],[-1.3,6],[-10,1.36],[-5.67,1.2],[1,2.93]])assert.ok(blocked(x,z))
  for(let z=-20.5;z<=16.9;z+=.1){
    for(const x of [-12.5,12.5])assert.ok(!blocked(x,z))
    if(z>=0)for(const x of [4.35,5.615,6.86])assert.ok(!blocked(x,z))
  }
  for(let x=-12.5;x<=12.5;x+=.1)assert.ok(!blocked(x,12)&&!blocked(x,-20.5))
  const area=new Box3().setFromObject(objects)
  assert.ok(area.min.x>=-15.8&&area.max.x<=15.8&&area.min.z>=-27.8&&area.max.z<=16.9)
  assert.equal(objects.children.length,1,'造景与车辆合批')
  assert.equal(ground.children.filter(m=>m.name==='ground-contact').length,2)
  const floor=ground.children[0].material
  assert.equal(floor.uniforms.mirror.value,home.reflection.texture)
  home.environment.select('rain')
  assert.equal(floor.uniforms.uWet.value,1)
})
