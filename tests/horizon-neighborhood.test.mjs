import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createHorizon} from '../src/city/horizon.js'
import {createLayout,SIDE} from '../src/city/layout.js'
import {PLAN_MAX_X,PLAN_MAX_Z} from '../src/city/town-plan.js'
import {disposeTree} from '../src/city/shop.js'
import {createEnvironment} from '../src/render/environment.js'

function neighborhood(t,entries) {
  const objects=new T.Group(),ground=new T.Group()
  const layout=createLayout(entries,{terraced:true})
  const home={environment:createEnvironment('day'),glowMap:new T.Texture()}
  const {buildings}=createHorizon({objects,ground,layout,home})
  t.after(()=>{disposeTree(objects);disposeTree(ground);home.glowMap.dispose()})
  return {objects,layout,buildings}
}

function inspectHomes({objects,layout,buildings}) {
  const east=(PLAN_MAX_X+.5)*SIDE, south=(PLAN_MAX_Z+.5)*SIDE
  const active=(layout.activeMaxX+.5)*SIDE
  const near=buildings.filter(b=>Math.max(b.x-east,Math.abs(b.z)-south)<2*SIDE)
  const panels=objects.getObjectByName('neighborhood-panels').geometry
  const {position,uv}=panels.attributes
  const result=new Map()
  for(let i=0;i<position.count;i++){
    const x=position.getX(i), z=position.getZ(i)
    if(Math.abs(z)>=south)continue
    const boundary=z < -8 ? layout.hillside.maxX : z < 24 ? layout.market.maxX : active
    assert(x>boundary,'窗、屋面都必须让出实际地块和东翼')
    assert(z<22 || z>36.2,'水路畅通')
  }

  const triangles=[]
  for(let i=0;i<panels.index.count;i+=3){
    const ids=[0,1,2].map(j=>panels.index.getX(i+j))
    const [a,b,c]=ids.map(id=>new T.Vector3().fromBufferAttribute(position,id))
    const normal=new T.Vector3().subVectors(b,a).cross(new T.Vector3().subVectors(c,a))
    assert(normal.lengthSq()>1e-8,'屋脊收尖处没有退化三角面')
    if(normal.y<0)normal.negate()
    triangles.push({a,b,c,normal,window:uv.getY(ids[0])>.5})
  }
  for(const home of near){
    const sides=new Set(),slopes=new Set(),bounds=new T.Box3()
    let area=0
    for(const {a,b,c,normal,window} of triangles){
      const dx=(a.x+b.x+c.x)/3-home.x,dz=(a.z+b.z+c.z)/3-home.z
      if(Math.abs(dx)>home.w/2+.5 || Math.abs(dz)>home.d/2+.5)continue
      if(window){
        if(Math.abs(dx)>home.w/2)sides.add(dx<0?'west':'east')
        if(Math.abs(dz)>home.d/2)sides.add(dz<0?'north':'south')
      }
      if(!normal.y)continue
      slopes.add(Math.abs(normal.x)>Math.abs(normal.z) ? Math.sign(normal.x) : 2*Math.sign(normal.z))
      bounds.expandByPoint(a).expandByPoint(b).expandByPoint(c)
      area+=normal.y/2
    }
    const size=bounds.getSize(new T.Vector3())
    assert.equal(sides.size,4,'近邻住宅四面均有开窗')
    assert(size.x>home.w && size.z>home.d,'瓦面覆盖檐口')
    assert(Math.abs(size.x*size.z-area)<.001,'檐口内的屋面投影面积完整')
    result.set(home.x+','+home.z,{slopes:[...slopes].sort(),area,maxY:bounds.max.y})
  }
  assert.deepEqual(new Set([...result.values()].map(v=>v.slopes.length)),new Set([2,4]),'切妻与寄栋屋顶并存')
  return result
}

test('近邻住宅的四面开窗与完整瓦面不随东翼扩展变形',t=>{
  const before=inspectHomes(neighborhood(t,[]))
  const after=inspectHomes(neighborhood(t,[{meta:{id:'east-tea',lot:10,slot:'hill-n5'}}]))
  assert(after.size<before.size)
  for(const [key,home] of after)assert.deepEqual(home,before.get(key))
})
