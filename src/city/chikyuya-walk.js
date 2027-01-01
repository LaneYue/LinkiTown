import {F,W,low,stair} from '../../studies/chikyuya/house.js'
import {toLocal,toWorld} from './layout.js'
import {RADIUS} from './shop.js'
import {addBoxCollider,addNorthSlopeCollider} from './terrain.js'

// Local metres relative to the antique shop. The workshop shares its XZ footprint.
const {left,right,start,end}=stair
const upperRail=-F-1.725,lowerRail=-F-2.24
const slabs=[
  [-W,upperRail,left,F,0],[left,upperRail,W,start,0],[left,end,W,F,0],
  [-W,lowerRail,W,F,low]
]

// Rectangles are [left, back, right, front]. Keep the two doors to the
// valley open, and leave a clear landing beyond both ends of the flight.
const upper=[
  [-W,F-.23,-.74,F],[.74,F-.23,W,F],
  [-.84,F-.93,-.7,F],[.7,F-.93,.84,F],
  [-W,-F,.95,-F+.22],[1.83,-F,W,-F+.22],
  [-W,-.74,-.14,-.49],[1.72,-.74,left,-.49],
  [left-.14,start,left+.14,end],[left-.14,end,W,end+.11],
  // Display cases, clock wall, central table and chairs.
  [-3.7,3.59,-1.68,4.34],[1.68,3.59,3.7,4.34],
  [-3.95,-.15,-3.23,2.7],[-3.67,2.85,-3.04,3.48],[-3.52,-.51,-.28,.13],
  [-1.58,.93,-.08,2.48],[-1.18,2.34,-.56,2.91],
  [-.97,.52,-.33,1.04],[-.18,1.28,.44,2.02],[2.64,2.53,3.53,3.33],
  // Tea table, fireplace, bookshelves and window seat.
  [-1.63,-3.22,.35,-2.25],[-1.39,-3.9,.2,-3.21],[-1.39,-2.21,.2,-1.61],
  [-3.97,-2.7,-2.83,-.76],[-3.05,-3.39,-2.33,-2.61],
  [-2.56,-1.26,-.37,-.69],[-2.57,-4.36,.08,-3.82],[3.426,-4.29,3.89,-3.26],
  [-4,-6.3,-3.34,-4.74],[3.02,-5.53,3.69,-4.88]
]
const lower=[
  [-W,F-.26,W,F],[-W,-F,.15,-F+.22],[1.04,-F,W,-F+.22],
  // Maple benches, stools, hanging instruments and shelving.
  [-3.98,-3.76,-3.12,3.71],[-3.16,-2.85,-2.14,2.47],[-3.12,2.52,-2.49,3.3],
  // Piano, repair table, cello, score stand and the workbench under the stairs.
  [-.08,3.43,1.8,4.43],[-2.57,3.42,-.2,4.4],[-2.18,2.73,-1.47,3.38],
  [-.94,2.67,-.24,3.51],[1.53,-1.07,2.19,-.38],[.93,-.73,1.53,-.06],
  [.42,-.03,.81,.38],[left-.13,-2.54,3.91,-.57],
  [3.28,-6.52,4.06,-4.73],[-3.64,-6.76,-2.85,-6.01]
]
for(const [blocks,rail] of [[upper,upperRail],[lower,lowerRail]]){
  blocks.push([-W,rail,W,rail+.14],[-W,rail,-W+.22,F],[W-.22,rail,W,F])
}

export function houseWalk(site,base){
  function height(x,z){
    if(Math.abs(x)>W||z>F||z<lowerRail)return null
    if(z<upperRail)return base+low
    if(x>=left&&x<=right&&z>=start&&z<=end)return base+low*(z-start)/(end-start)
    return base
  }
  function groundHeightAt(x,z){
    const p=toLocal(site,x,z)
    return height(p.x,p.z)
  }
  function canWalk(x,z,feet){
    const p=toLocal(site,x,z),floor=height(p.x,p.z)
    if(floor===null)return null
    const y=(feet??floor)-base
    if(p.x>left+.14&&p.z>=start&&p.z<=end)return p.x<right-.24
    const blocks=y<low/2?lower:upper
    if(p.z<(blocks===upper?upperRail:lowerRail))return false
    return !blocks.some(([l,b,r,f])=>p.x>l-RADIUS&&p.x<r+RADIUS&&p.z>b-RADIUS&&p.z<f+RADIUS)
  }
  function loadColliders(physics,scope){
    function box([l,b,r,f],y,h){
      const p=toWorld(site,(l+r)/2,(b+f)/2)
      addBoxCollider(physics,scope,p.x,base+y+h/2,p.z,(r-l)/2,h/2,(f-b)/2)
    }
    for(const slab of slabs)box(slab,slab[4]-.14,.14)
    for(const rect of upper)box(rect,0,1.95)
    for(const rect of lower)box(rect,low,1.8)
    box([left-.14,start,left+.14,end],low,-low)
    // The house faces north. Walking towards local +Z descends to the workshop.
    const a=toWorld(site,right,start),b=toWorld(site,left,end)
    addNorthSlopeCollider(physics,scope,a.x,b.x,a.z,base,b.z,base+low,.09)
  }
  return {canWalk,groundHeightAt,loadColliders}
}
