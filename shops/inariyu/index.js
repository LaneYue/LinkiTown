import {workshop} from './studio.js'
import {rooftops,alleys} from './roof.js'
import {facade,pavement} from './front.js'
import {gardens} from './garden.js'
import {lounge} from './lounge.js'
import {baths} from './bath.js'
import {visit} from './visit.js'
import {rooms} from './hall.js'

// The 12 m frontage adapts Takinogawa Inari-yu to a single town lot.
// See takinogawa-inariyu.com/facility and 1010.or.jp/guide/howto/.
// All geometry, illustrations, lettering, materials and motion are generated here.
export function createShop(ctx){
  const s=workshop(ctx)
  const v=visit(s)
  rooftops(s)
  alleys(s)
  facade(s)
  rooms(s,v)
  baths(s,v)
  const furniture=s.unit(s.hall)
  // Distance-culled groups must stay out of the cached sun map.
  furniture.userData.moving=true
  const dry={...s,hall:furniture}
  lounge(dry,v)
  gardens(dry)
  pavement(s,v)
  // The rain reflection shares the scene. Keep the whole envelope and
  // vestibule visible, but skip furniture behind opaque walls on other lots.
  s.tick(({player})=>{
    furniture.visible=!player||(Math.abs(player.x)<5.9&&player.z<1.96&&player.z> -2.98)
  })
  return s.finish()
}
