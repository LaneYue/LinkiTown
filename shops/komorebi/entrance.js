// One exterior track, two opposing glass leaves. The fixed windows are
// outside the opening and there is no second line of doors or return glass.
const track=1.19,width=1.01,travel=1.046,closedCenter=width/2+.003
const ease=t=>t*t*(3-2*t)
function slidingStops(ctx){
  if(!ctx.gate)return ()=>true
  const stops=Array.from({length:25},(_,i)=>{
    const center=closedCenter+travel*i/24
    const inner=Math.max(.216,center-width/2),outer=center+width/2
    return [-1,1].map(side=>ctx.gate(side*(inner+outer)/2,track,outer-inner,.065))
  })
  let active
  return offset=>{
    const next=stops[Math.round(offset*24)]
    if(active===next)return true
    for(const stop of active??[])stop(false)
    active=null
    for(const stop of next)if(stop(true)===false){
      for(const release of next)release(false)
      return false
    }
    active=next
    return true
  }
}

export function fitEntrance(ctx,{box,pane,pipe,part}){
  const steel=2,trim=9,lamp=4,bronze=0x62594b,pale=0xdac496
  box(0,2.536,track,4.21,.108,.147,bronze,steel)
  box(0,2.494,track+.074,4.18,.008,.008,pale,steel)
  box(0,2.545,track+.08,.192,.044,.031,0x222931,trim)
  box(.063,2.545,track+.097,.013,.007,.003,0x7fdfb7,lamp)
  const panels=[-1,1].map(side=>{
    const x=side*closedCenter,name=side<0?'left':'right'
    const panel=part('Sonder / outer slider · '+name,x,track,()=>{
      for(const edge of [-1,1]){
        const post=x+edge*(width/2-.018)
        box(post,1.266,track,.036,2.426,.038,bronze,steel)
        box(post-edge*.011,1.266,track+.02,.005,2.41,.004,pale,steel)
      }
      for(const y of [.099,2.434]){
        box(x,y,track,width-.072,.089,.038,bronze,steel)
        box(x,y+.023,track+.02,width-.072,.006,.003,pale,steel)
      }
      pane(x,1.266,track,width-.072,2.248)
      for(let i=-4;i<=4;i++)box(x+i*.092,1.14,track+.005,.049,.009,.002,0xc7bea9,steel)
      // A matched pair of pulls frames the centre seam.
      const pull=side*.132
      for(const face of [-1,1]){
        const z=track+face*.057
        pipe(pull,.885,z,pull,1.333,z,.012,pale,steel,12)
        for(const y of [.923,1.295]){
          pipe(pull,y,track,pull,y,z,.011,bronze,steel)
          pipe(pull,y,track,pull,y,track+face*.01,.023,pale,steel,14)
        }
      }
    })
    panel.userData.moving=true
    return {panel,side}
  })
  const stops=slidingStops(ctx)
  let stroke=0,hold=0
  function pose(value){
    if(!stops(ease(value))){
      value=1;hold=.95;stops(1)
    }
    stroke=value
    for(const {panel,side} of panels)panel.position.set(side*(closedCenter+travel*ease(value)),0,track)
  }
  pose(0)
  return ({player:p,dt})=>{
    const delta=Math.min(Math.max(dt||0,0),.1)
    const ground=p&&p.y>-.4&&p.y<1.7
    const near=ground&&Math.abs(p.x)<1.55&&p.z>-.63&&p.z<3.2
    const crossing=ground&&Math.abs(p.x)<2.31&&p.z>.78&&p.z<1.62
    hold=(near||crossing) ? .95 : Math.max(0,hold-delta)
    if(crossing)pose(1)
    else if(near)pose(Math.min(1,stroke+delta/.55))
    else if(!hold)pose(Math.max(0,stroke-delta/1.8))
  }
}
