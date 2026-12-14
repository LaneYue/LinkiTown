import test from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,Mesh,Scene} from 'three'
import {film} from '../src/city/night.js'

test('准星停在同一交互物上时，描边跟随几何和位置变化',()=>{
  const scene=new Scene(),part=new Mesh(new BoxGeometry())
  const item={children:[part]}
  let outline
  const render=film({
    getDrawingBufferSize:size=>size.set(32,32),
    getPixelRatio:()=>1,
    getClearAlpha:()=>1,
    setClearAlpha(){},
    setRenderTarget(){},
    render(object){
      if(object!==scene)return
      scene.updateMatrixWorld()
      outline=scene.children[0].children[0]
    }
  })
  render(scene,null,false,0,item)
  const first=outline
  part.geometry.dispose()
  part.geometry=new BoxGeometry(.5,.5,.5)
  part.position.x=1
  part.updateMatrixWorld()
  render(scene,null,false,0,item)
  assert.equal(outline,first)
  assert.equal(outline.geometry,part.geometry)
  assert.ok(outline.matrixWorld.equals(part.matrixWorld))
  assert.equal(scene.children.length,0)
})
