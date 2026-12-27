import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Group,Raycaster,Vector3} from 'three'
import {addImpact} from './impact.js'
import {addCanopy,yardPoint} from './service.js'

test('スーパーS · 仓库门洞封闭，双扇门与五金均在左侧墙面以内',()=>{
  const dock=new Group()
  addImpact(dock)
  dock.updateMatrixWorld()
  for(const part of dock.children){
    const {min,max}=new Box3().setFromObject(part)
    if(min.x<0)assert(max.x<=-3.35+1e-6,'门或五金凸出侧墙')
  }
  const ray=new Raycaster(new Vector3(),new Vector3(-1,0,0))
  for(const y of [.862,1.3,1.86,2.35,2.45,2.89]){
    for(const z of [-1.61,-1.223,-.855,-.487,-.10]){
      ray.ray.origin.set(0,y,z)
      const [hit]=ray.intersectObject(dock)
      assert(hit&&hit.distance>3.35&&hit.distance<3.61,`门洞缺口或未内收 y=${y} z=${z}`)
    }
  }
})

test('スーパーS · 门扇与防撞板使用独立纹理，橡胶表面更粗糙',()=>{
  const dock=new Group()
  addImpact(dock)
  dock.updateMatrixWorld()
  const ray=new Raycaster(new Vector3(),new Vector3(-1,0,0))
  function finish(y){
    ray.ray.origin.set(0,y,-.487)
    const [{object,uv}]=ray.intersectObject(dock)
    assert(object.material.map&&uv.toArray().every(n=>n>=0&&n<=1))
    return object.material
  }
  const paint=finish(1.86),bumper=finish(1.32)
  assert.notEqual(paint.map,bumper.map)
  assert(bumper.roughness>paint.roughness)
})

test('スーパーS · 正对货台时左中灯组为双管，亮心与参考画面对齐',()=>{
  const roof=new Group()
  addCanopy(roof)
  roof.updateMatrixWorld()
  const origin=new Vector3(...yardPoint(0,1.04,13.5))
  const tubes=[]
  roof.traverse(o=>{
    if(!o.isMesh||!o.material.emissive.getHex())return
    const {x,y,z}=o.getWorldPosition(new Vector3()).sub(origin)
    // The offset 1688 × 953 camera has its principal point at (783, 614.5).
    if(x>0&&x<2&&z>12)tubes.push(783-(614.5-119)*x/y)
  })
  assert.equal(tubes.length,2)
  assert(Math.abs((tubes[0]+tubes[1])/2-549)<4)
  assert(Math.abs(tubes[0]-tubes[1])>16)
})
