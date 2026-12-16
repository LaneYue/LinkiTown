import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {glassMatrix,moveTablet} from '../src/city/tablet-motion.js'
import {mountShop,SIDEWALK} from '../src/city/shop.js'
import {readMenu} from '../src/city/dining.js'

test('平板从交互网格位置投影到屏幕，保留四角透视，不向店铺暴露相机',t=>{
  const meta={id:'dining',lot:1,indoor:[-2,-3,2,1]}
  let menu
  const config={layout:'tablet'}
  const shop=mountShop(meta,ctx=>{
    const glass=ctx.box(-.26,1.27,-1.31,.32,.22,.007,0,{yaw:.42})
    glass.rotation.x=-.13
    ctx.interact(glass,()=>ctx.openMenu(config))
  },()=>{},{},null,{openMenu:m=>{menu=m;return true}})
  t.after(shop.dispose)
  shop.root.rotation.y=Math.PI/2
  shop.root.position.x+=15
  const camera=new PerspectiveCamera(66,1.6,.035,150)
  camera.position.set(15,1.57+SIDEWALK,0)
  camera.lookAt(14,1.42+SIDEWALK,0)
  camera.updateMatrixWorld()
  const mesh=shop.root.children[0]
  const uv=mesh.getWorldPosition(new Vector3()).project(camera)
  shop.pick(camera,uv.x,uv.y).use()
  assert.equal(config.tabletOrigin,undefined)
  assert.ok(menu.tabletOrigin.every(p=>p.every(v=>v>0&&v<1)))
  const [tl,tr,br,bl]=menu.tabletOrigin
  assert.ok(tl[0]<tr[0]&&tl[1]<bl[1])
  assert.ok(Math.abs((tr[1]-br[1])-(tl[1]-bl[1]))>1e-4)
  const w=940,h=680
  const mat=glassMatrix(menu.tabletOrigin,w,h)
  for(const [i,[x,y]] of [[0,0],[w,0],[w,h],[0,h]].entries()){
    const den=mat[3]*x+mat[7]*y+1
    const u=(mat[0]*x+mat[4]*y+mat[12])/den,v=(mat[1]*x+mat[5]*y+mat[13])/den
    assert.ok(Math.abs(u-menu.tabletOrigin[i][0])<1e-6)
    assert.ok(Math.abs(v-menu.tabletOrigin[i][1])<1e-6)
  }
})

test('平板开合不重复释放交互，减少动态效果时立即显示',()=>{
  let current,returned=0,reduced=false
  const dialog={
    dataset:{},
    ownerDocument:{defaultView:{innerWidth:1280,innerHeight:840,matchMedia:()=>({matches:reduced})}},
    getBoundingClientRect:()=>({left:170,top:75,width:940,height:690}),
    animate(keys,opts){
      assert.ok(keys.length>3&&keys.every(k=>!k.transform.includes('NaN')))
      current={keys,opts,cancel(){},reverse(){this.back=true}}
      return current
    }
  }
  const motion=moveTablet(dialog,undefined,()=>returned++)
  assert.equal(dialog.dataset.motion,'opening')
  current.onfinish()
  assert.equal(dialog.dataset.motion,undefined)
  motion.close()
  assert.equal(dialog.dataset.motion,'closing')
  const first=current
  motion.close()
  assert.equal(current,first)
  assert.equal(current.keys.at(-1).opacity,0)
  current.onfinish()
  assert.equal(returned,1)
  const early=moveTablet(dialog,undefined,()=>returned++)
  early.close();assert.ok(current.back)
  early.reset()
  assert.equal(current.onfinish,null)
  reduced=true
  assert.equal(moveTablet(dialog,undefined,()=>returned++),null)
  assert.equal(dialog.dataset.motion,undefined)
  assert.equal(returned,1)
})

test('冷柜饮品只展示，点单饮品显式启用并独立检查容量',()=>{
  const drinks=[{id:'soda',label:'汽水',group:'冷柜',priceJPY:250,image:'data:image/png;base64,YWJj'},
    {id:'tea',label:'热茶',group:'饮品',priceJPY:350,image:'data:image/png;base64,YWJj',orderable:true}]
  const cfg={layout:'tablet',items:drinks,capacity:()=>0,drinkCapacity:()=>1,onConfirm:()=>true}
  const m=readMenu(cfg)
  assert.equal(m.items[0].orderable,false)
  assert.equal(m.items[1].orderable,true)
  assert.equal(m.drinkCapacity(),1)
  assert.equal(m.capacity(),0)
  assert.equal(readMenu({...cfg,drinkCapacity:2}),null)
})

test('只允许摘下拾取屏的直接父组件，其他陈设和店铺根节点不能消失',t=>{
  let cfg,panel,mesh,requested
  const shop=mountShop({id:'panel',lot:1,indoor:[-2,-3,2,1]},ctx=>{
    mesh=ctx.box(0,1.24,-1,.31,.21,.006,0)
    panel=ctx.root.clone(false)
    ctx.root.add(panel)
    panel.add(mesh)
    ctx.interact(mesh,()=>ctx.openMenu({layout:'tablet',tabletDisplay:requested}))
  },()=>{},{},null,{openMenu:menu=>{cfg=menu;return true}})
  t.after(shop.dispose)
  const camera=new PerspectiveCamera(66,1.6,.035,150)
  camera.position.set(0,1.24+SIDEWALK,0)
  camera.updateMatrixWorld()
  const pick=()=>shop.pick(camera).use()
  requested=panel
  pick()
  assert.equal(cfg.tabletDisplay,undefined)
  cfg.setDocked(false)
  assert.equal(panel.visible,false)
  assert.equal(shop.root.visible,true)
  cfg.setDocked(true)
  assert.equal(panel.visible,true)
  requested=panel.clone()
  pick()
  assert.equal(cfg.setDocked,null)
  requested=shop.root
  shop.root.add(mesh)
  pick()
  assert.equal(cfg.setDocked,null)
  assert.equal(shop.root.visible,true)
})
