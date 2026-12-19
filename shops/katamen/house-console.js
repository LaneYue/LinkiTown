import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {sleeveCanvas} from './sleeves.js'

const ink='#2c2826', cream='#fff1d7', gold='#eab663'
const clock = seconds => Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')

// A dedicated canvas per face keeps the hit area and outline on the physical key.
// Only the time display needs a texture upload while music plays.
function panel(parent,name,x,y,w,h,px,py) {
  const canvas = typeof OffscreenCanvas==='function' ? new OffscreenCanvas(px,py)
    : globalThis.document?.createElement('canvas')
  let g, map
  if (canvas) {
    canvas.width=px
    canvas.height=py
    g=canvas.getContext('2d')
    if(g) {
      map=new T.CanvasTexture(canvas)
      map.colorSpace=T.SRGBColorSpace
      map.anisotropy=4
    }
  }
  const mat=new T.MeshBasicMaterial(map?{map}:{color:0x292426})
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat)
  mesh.name='katamen-master-'+name
  mesh.position.set(x,y,.032)
  parent.add(mesh)
  function paint(draw){
    if(!g)return
    g.save()
    g.fillStyle=ink
    g.fillRect(0,0,px,py)
    draw(g)
    g.restore()
    map.needsUpdate=true
  }
  return {mesh,paint}
}

function icon(g,key,state,list) {
  const accent=key==='repeat' && state.repeatOne || key==='list' && list
  g.translate(100,80)
  g.fillStyle=g.strokeStyle=accent?gold:cream
  g.lineCap='round'
  g.lineJoin='round'
  g.lineWidth=6
  const line=(...points)=>{
    g.beginPath()
    for(const [x,y] of points)g.lineTo(x,y)
    g.stroke()
  }
  const triangle=(x,y,w,h)=>{
    g.beginPath()
    g.moveTo(x,y-h)
    g.lineTo(x+w,y)
    g.lineTo(x,y+h)
    g.closePath()
    g.fill()
  }
  switch(key) {
    case 'play':
      g.fillStyle=gold
      g.beginPath()
      g.arc(0,0,60,0,2*Math.PI)
      g.fill()
      g.fillStyle='#fffdf4'
      if(state.playing) {
        g.fillRect(-19,-22,13,44)
        g.fillRect(6,-22,13,44)
      } else triangle(-14,0,39,25)
      break
    case 'prev':
    case 'next':
      if(key==='prev')g.scale(-1,1)
      triangle(-22,0,36,25)
      g.fillRect(15,-24,8,48)
      break
    case 'repeat':
      g.lineWidth=4
      g.beginPath()
      g.moveTo(20,-27)
      g.lineTo(-8,-27)
      g.bezierCurveTo(-45,-27,-45,27,-8,27)
      g.lineTo(8,27)
      g.bezierCurveTo(31,27,35,8,31,-4)
      g.stroke()
      triangle(7,-27,17,11)
      if(state.repeatOne){
        g.textAlign='center'
        g.font='bold 34px Arial'
        g.fillText('1',0,12)
      } else triangle(-7,27,-17,10)
      break
    case 'list':
      for(const y of [-22,0,22])line([-13,y],[31,y])
      triangle(-37,-22,15,9)
      g.fillRect(-36,-3,8,6)
      g.fillRect(-36,19,8,6)
      break
  }
}

export function houseConsole(ctx,transport,tracks) {
  const stand=new T.Group()
  stand.name='katamen-house-console'
  stand.position.set(0,1.132,-5.302)
  stand.rotation.x=-.81
  ctx.root.add(stand)
  const metal=new T.MeshBasicMaterial({color:0x383735})
  const trim=new T.MeshBasicMaterial({color:0xaf8963})
  const walnut=new T.MeshBasicMaterial({color:0x75442d})
  function box(parent,m,x,y,z,w,h,d,r=.008){
    const mesh=new T.Mesh(new RoundedBoxGeometry(w,h,d,2,r),m)
    mesh.position.set(x,y,z)
    parent.add(mesh)
  }
  box(ctx.root,metal,0,.895,-5.31,1.39,.036,.493)
  box(ctx.root,trim,0,.921,-5.31,1.36,.016,.454)
  box(ctx.root,metal,0,.978,-5.38,1.23,.124,.312)
  box(stand,metal,0,0,-.026,1.43,.585,.099,.024)
  box(stand,trim,0,0,.022,1.36,.538,.009)
  box(stand,metal,0,0,.028,1.352,.53,.006)
  for(const side of [-1,1])box(stand,walnut,.723*side,0,-.026,.052,.586,.111,.012)

  const display=panel(stand,'readout',0,.105,1.31,.283,1200,260)
  const keys=['repeat','prev','play','next','list']
  let list=false, lastScreen='', lastKeys='', lastSelection=-2
  function command(key) {
    if(!transport.state.inside)return
    if(key==='list'){list=!list;return}
    if(key==='play')transport.toggle()
    if(key==='prev')transport.step(-1)
    if(key==='next')transport.step(1)
    if(key==='repeat')transport.toggleRepeat()
  }
  const buttons=keys.map((key,i)=>{
    const button=panel(stand,key,(i-2)*.262,-.143,.261,.207,200,160)
    ctx.interact(button.mesh,()=>command(key),2.12)
    return button
  })
  const rows=tracks.map((track,i)=>{
    const row=panel(stand,'track-'+i,i<3?-.328:.328,.2-(i%3)*.095,.652,.092,600,84)
    ctx.interact(row.mesh,()=>{
      if(list && transport.select(i))list=false
    },2.12)
    return row
  })

  return state=>{
    if(!state.inside)list=false
    const idx=Math.max(0,state.track)
    const info=tracks[idx]
    const status=!state.inside?'STANDBY':state.blocked?'点击播放':state.paused?'已暂停':
      state.muted?'全局静音':state.playing?'正在播放':'准备中'
    const keyState=[list,state.playing,state.repeatOne].join('/')
    if(keyState!==lastKeys){
      buttons.forEach((b,i)=>b.paint(g=>icon(g,keys[i],state,list)))
      lastKeys=keyState
    }
    display.mesh.visible=!list
    rows.forEach(row=>{row.mesh.visible=list})
    if(list) {
      if(idx!==lastSelection)rows.forEach((row,i)=>row.paint(g=>{
        g.fillStyle=idx===i?'#5b4432':ink
        g.fillRect(0,0,600,84)
        g.font='bold 31px monospace'
        g.fillStyle=gold
        g.fillText('0'+(i+1),24,53)
        g.fillStyle=cream
        g.font='bold 38px sans-serif'
        g.fillText(tracks[i].title,91,56)
        g.font='26px sans-serif'
        g.textAlign='right'
        g.fillStyle='#d8c0a4'
        g.fillText(tracks[i].style,574,52)
      }))
      lastSelection=idx
      return
    }
    const screen=[idx,status,Math.floor(state.position),state.headphones,state.repeatOne].join('/')
    if(lastScreen===screen)return
    lastScreen=screen
    display.paint(g=>{
      const art=sleeveCanvas(idx)
      if(art)g.drawImage(art,29,23,210,210)
      g.fillStyle=gold
      g.font='bold 25px monospace'
      g.fillText('KATAMEN   /   HOUSE   0'+(idx+1)+' — 06',279,49)
      g.fillStyle=cream
      g.font='bold 60px sans-serif'
      g.fillText(info.title,277,123)
      g.fillStyle='#cebaa3'
      g.font='29px sans-serif'
      g.fillText(info.english+'    /    '+info.style+'    /    '+info.bpm+' BPM',279,174,702)
      g.textAlign='right'
      g.fillStyle=gold
      g.font='bold 30px sans-serif'
      g.fillText('公放 · '+status,1165,51)
      g.fillStyle=cream
      g.font='30px monospace'
      g.fillText(clock(state.position)+' / '+clock(info.duration),1165,117)
      g.fillStyle='#cebaa3'
      g.font='25px sans-serif'
      g.fillText(state.headphones?'耳机独立试听':state.repeatOne?'单曲循环':'列表循环',1165,173)
      g.fillStyle='#64564a'
      g.fillRect(279,211,885,6)
      g.fillStyle=gold
      g.fillRect(279,211,Math.max(5,885*state.position/info.duration),6)
    })
  }
}
