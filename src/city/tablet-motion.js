// Project only the four glass corners, and only when opening a tablet.
// No camera or scene reference crosses the menu boundary.
export function tabletOrigin(mesh,camera){
  if(!camera||!mesh?.geometry?.attributes?.position)return
  const geometry=mesh.geometry
  if(!geometry.boundingBox)geometry.computeBoundingBox()
  const {min,max}=geometry.boundingBox
  if(!(max.x>min.x&&max.y>min.y))return
  const point=min.clone()
  const corners=[]
  for(const [x,y] of [[min.x,max.y],[max.x,max.y],[max.x,min.y],[min.x,min.y]]){
    point.set(x,y,max.z).applyMatrix4(mesh.matrixWorld).project(camera)
    if(!Number.isFinite(point.x+point.y+point.z)||Math.abs(point.z)>1)return
    corners.push([(1+point.x)*.5,(1-point.y)*.5])
  }
  // Avoid a mirrored view of the menu for a double-sided interaction plane.
  if(corners[0][0]>corners[1][0])return [corners[1],corners[0],corners[3],corners[2]]
  return corners
}

// Map an upright DOM rectangle to a tilted glass quadrilateral. Keeping the
// perspective term avoids stretching the near edge on side-mounted tablets.
export function glassMatrix([[x0,y0],[x1,y1],[x2,y2],[x3,y3]],w,h){
  const ax=x1-x2,bx=x3-x2,cx=x0-x1+x2-x3
  const ay=y1-y2,by=y3-y2,cy=y0-y1+y2-y3
  const det=ax*by-bx*ay
  if(!Number.isFinite(det)||Math.abs(det)<1e-5||!(w>0&&h>0))return null
  const g=(cx*by-bx*cy)/det,k=(ax*cy-cx*ay)/det
  if(Math.min(1+g,1+k,1+g+k)<.1)return null
  return [(x1-x0+g*x1)/w,(y1-y0+g*y1)/w,0,g/w,
    (x3-x0+k*x3)/h,(y3-y0+k*y3)/h,0,k/h,0,0,1,0,x0,y0,0,1]
}

function motionFrames(box,origin,win,cover){
  const {left,top,width:w,height:h}=box
  const fallback=[[.37,.47],[.63,.47],[.63,.69],[.37,.69]]
  const source=origin??fallback
  const glass=source.map(([x,y])=>[win.innerWidth*x-left,win.innerHeight*y-top])
  const frame=[[0,0],[w,0],[w,h],[0,h]]
  const cx=glass.reduce((a,[x])=>a+x,0)/4,cy=glass.reduce((a,[,y])=>a+y,0)/4
  // The screen is bounded by its metal housing. Lift it from the table in
  // a shallow arc and gradually straighten its face as it comes near.
  const start=glass.map(([x,y])=>[cx+(x-cx)*1.08,cy+(y-cy)*1.12])
  const keys=[]
  for(let i=0;i<=20;i++){
    const f=i/20
    const arc=Math.sin(f*Math.PI),lift=Math.min(38,h*.055)*arc
    const quad=frame.map(([x,y],j)=>[
      (1-f)*start[j][0]+f*x,
      (1-f)*start[j][1]+f*y-lift
    ])
    const mat=glassMatrix(quad,w,h)
    if(!mat){
      if(origin)return motionFrames(box,null,win,cover)
      return []
    }
    keys.push({transform:'matrix3d('+mat.join(',')+')',opacity:cover?1:Math.min(1,f*4),offset:f})
  }
  return keys
}

export function moveTablet(dialog,origin,onReturn,face){
  const win=dialog.ownerDocument.defaultView
  const reduced=()=>win.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if(!dialog.animate||reduced())return null
  // Crossfade the exact dock artwork into the interactive menu. Refresh it
  // on the return trip since an order can change the displayed balance.
  let cover
  if(face?.width&&face.height){
    const canvas=dialog.ownerDocument.createElement('canvas')
    canvas.className='pad-cover'
    canvas.width=900;canvas.height=600
    cover=canvas.getContext('2d')
    if(cover){
      cover.drawImage(face,0,0,900,600)
      dialog.querySelector('.river-pad').append(canvas)
    }
  }
  const frames=()=>motionFrames(dialog.getBoundingClientRect(),origin,win,cover)
  const duration=445
  let closing=false
  dialog.dataset.motion='opening'
  let flight=dialog.animate(frames(),{duration,easing:'cubic-bezier(.22,.68,.24,1)',fill:'both'})
  function reset(){
    delete dialog.dataset.motion
    if(flight){
      flight.onfinish=null
      flight.cancel()
      flight=null
    }
  }
  flight.onfinish=reset
  function close(){
    if(closing)return
    closing=true
    if(reduced()){reset();onReturn();return}
    cover?.drawImage(face,0,0,900,600)
    dialog.dataset.motion='closing'
    // A quick Escape should reverse the current flight rather than snap to
    // full size. After resizing, measure the new terminal bounds instead.
    if(flight){
      flight.onfinish=null
      flight.reverse()
      flight.playbackRate=-1.4
    }else flight=dialog.animate(frames().reverse().map(k=>({...k,offset:1-k.offset})),
      {duration:305,easing:'cubic-bezier(.45,0,.42,1)',fill:'both'})
    flight.onfinish=()=>{reset();onReturn()}
  }
  return {close,reset}
}
