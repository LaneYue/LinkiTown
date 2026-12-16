import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {mountShop, SIDEWALK} from '../../src/city/shop.js'
import {createShop} from './index.js'
import meta from './shop.json' with {type:'json'}

for(const [side,locker,entrance] of [[-1,'左','女　湯'],[1,'右','男　湯']]){
  test(`稲荷湯${locker}侧：领券、更衣、浴室门防夹、取鞋后重新领券`,t=>{
    const feet=new Vector3(), actions=new Map(), messages=[]
    const wetX=side*2.934, wetZ=-1.883, dryX=side*1.302, dryZ=-.397
    let beforeClose, closeResult, time=0
    const shop=mountShop(meta,ctx=>createShop({
      ...ctx,
      // Exercise the real registered object callbacks without browser input.
      interact(mesh,use,range){
        ctx.interact(mesh,use,range)
        const key=mesh.name==='浴　室引き戸'?mesh.name+Math.sign(mesh.parent.position.x):mesh.name
        actions.set(key,{mesh,use})
      },
      gate(x,z,w,d){
        const setClosed=ctx.gate(x,z,w,d)
        if(x!==wetX || z!==wetZ)return setClosed
        return shut=>{
          if(!shut || !beforeClose)return setClosed(shut)
          const move=beforeClose
          beforeClose=null
          move()
          return (closeResult=setClosed(shut))
        }
      },
    }),message=>messages.push(message))
    t.after(()=>shop.dispose())

    function frame(x,z,dt=1/60){
      feet.set(x,SIDEWALK+.14,z)
      shop.update(time+=dt,dt,feet)
    }
    function click(name){
      const target=actions.get(name)
      assert.ok(target,`缺少交互：${name}`)
      target.use()
    }
    function passable(x,z,expected){
      assert.equal(shop.accessible(x,z),expected,`门槛 (${x}, ${z}) 应${expected?'可':'不可'}通行`)
    }
    const shoes='下足箱'+locker, clothing='脱衣ロッカー'+locker, ticket='番台 · 招待券'
    const bathDoor='浴　室引き戸'+side
    frame(dryX,.38)
    click(ticket)
    assert.match(messages.at(-1),/脱鞋/)
    passable(dryX,dryZ,false)
    click(shoes)
    frame(dryX,.38)
    passable(dryX,dryZ,false)
    click(ticket)
    assert.match(messages.at(-1),/抵了入浴费/)
    frame(dryX,.38)
    passable(dryX,dryZ,true)

    frame(wetX,-1.04)
    click(bathDoor)
    assert.match(messages.at(-1),/更衣柜/)
    passable(wetX,wetZ,false)

    frame(side*1.15,-1.05)
    click(clothing)
    assert.match(messages.at(-1),/衣服锁好/)
    frame(-wetX,-1.04)
    passable(-wetX,wetZ,false)
    frame(wetX,-1.04,.5)
    passable(wetX,wetZ,true)
    const activePanel=actions.get(bathDoor).mesh.parent
    assert.ok(Math.abs(activePanel.position.x-wetX)>1,'浴室门板应滑离门槛')
    const openX=activePanel.position.x

    // Normally proximity keeps the door open. Make a close request from
    // beyond the sensor, then move the live feet into the threshold before
    // the real host gate's collision check, while the shop frame stays fixed.
    beforeClose=()=>feet.set(wetX,SIDEWALK+.14,wetZ)
    frame(wetX,-3.24,.5)
    assert.equal(closeResult,false,'门槛上的玩家应阻止关门')
    passable(wetX,wetZ,true)
    assert.ok(Math.abs(activePanel.position.x-wetX)>=Math.abs(openX-wetX),
      '碰撞拒绝关门时，门板也应保持开启')
    frame(wetX,-3.24,.5)
    passable(wetX,wetZ,false)

    frame(wetX,-2.55)
    passable(wetX,wetZ,true)
    frame(wetX,-1.04)
    frame(side*1.15,-1.05)
    click(clothing)
    assert.match(messages.at(-1),/取回衣物/)
    frame(dryX,-.85)
    passable(dryX,dryZ,true)
    frame(dryX,.38)
    click(shoes)
    assert.match(messages.at(-1),/取回了鞋/)
    frame(0,2.2)
    frame(dryX,.38)
    passable(dryX,dryZ,false)
    passable(wetX,wetZ,false)
    click(entrance+'引き戸')
    assert.match(messages.at(-1),/鞋柜存鞋/)
    click(ticket)
    assert.match(messages.at(-1),/脱鞋/)
    click(shoes)
    frame(dryX,.38)
    passable(dryX,dryZ,false)
    click(ticket)
    assert.match(messages.at(-1),/抵了入浴费/)
    frame(dryX,.38)
    passable(dryX,dryZ,true)
  })
}
