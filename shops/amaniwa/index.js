import {garden} from './garden.js'
import {rooms} from './rooms.js'
import {studio,H} from './atelier.js'
import {house} from './house.js'
import {downstairs} from './life.js'

export function createShop(ctx){
  const s=studio(ctx)
  const seats=ctx.rest&&{
    sit(eye,target){
      const seated=ctx.rest(eye,target)
      ctx.say(seated?'可以环顾四周，按移动键起身。':'已起身。')
    },
    rest(){return ctx.rest([-2.55,H+1.06,-2.053],[-2.55,H+1.37,.546])}
  }
  house(s)
  downstairs(s,seats)
  rooms(s,seats)
  garden(s)
  const tick=s.finish()
  let inside=false
  return {update(frame){
    if(!inside&&frame.inside)ctx.say(ctx.cuboid?
      'おかえり。进门右转，沿木阶直走上楼。左边的金鱼等着喂食。':
      'おかえり。当前街区版本仅支持一楼，更新多层步行接口后可上楼。')
    inside=frame.inside
    tick(frame)
  }}
}
