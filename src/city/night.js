import * as T from 'three'
import {skyDome} from '../render/sky.js'

// Distant windows behind the street, fading out for the high aerial view.
export function nightSky(texture,rect,disc,light,rand,pick,environment){
  const sky=texture(4096,1536,(c,w,h)=>{
    // The cylinder spans 360 degrees. Keep distant upper storeys in the narrow band above the roofs.
    const air=c.createLinearGradient(0,0,0,h)
    for(const [t,col] of [[0,'#060f1f'],[.29,'#132341'],[.405,'#253955'],[.48,'#545572'],[.507,'#485470'],[.57,'#172439'],[1,'#091126']])air.addColorStop(t,col)
    rect(c,air,0,0,w,h)
    for(let i=0;i<420;i++){
      const x=w*rand(),y=230+rand()*475
      light(c,x,y,85+rand()*485,6+rand()*43,pick(['#7586b314','#121c3336','#b8898a0a']))
    }
    for(let x=0;x<w;x+=110+rand()*235)light(c,x,751,270,93,pick(['#f4ab803e','#91d4df23','#f4b4972e']))
    const windows=['#ffda9d','#ffd198','#ffbe8a','#fde7c7','#b3d6e5']
    for(let layer=0;layer<3;layer++){
      const pitch=3+layer*1.5
      for(let x=-12;x<w;){
        const width=Math.round(3+rand()*6)*pitch
        const height=16+rand()*41+(rand()<.19?28+rand()*55:0)
        const top=Math.round(760+layer*12-height-12*Math.sin(x*.018))
        const wall=['#414865','#343e58','#222e49'][layer]
        rect(c,wall,x,top,width,835-top)
        rect(c,'#0f192e54',x,top,width*.19,835-top)
        rect(c,'#141e3480',x-1,top-1,width+2,1)
        if(rand()<.64){
          rect(c,wall,x+width*.23,top-pitch,width*.39,pitch)
          if(height>79){
            rect(c,wall,x+width*.42,top-pitch-9,1,9)
            light(c,x+width*.42,top-pitch-9,5,5,'#f95a554f')
            disc(c,'#fb9b88',x+width*.42,top-pitch-9,.65)
          }
        }
        const density=.1+rand()*.34
        for(let y=top+pitch*.7;y<804;y+=pitch){
          for(let col=x+width*.22;col<x+width-pitch*.45;col+=pitch*.84){
            const lit=rand()<density
            const shade=lit?pick(windows)+(layer?'8a':'54'):'#899dc21c'
            rect(c,shade,col,y,pitch*.46,pitch*.36)
          }
        }
        x+=width+rand()*(layer?22:6)
      }
    }
    const mist=c.createLinearGradient(0,611,0,849)
    for(const [p,col] of [[0,'#23375300'],[.5,'#777b9328'],[.8,'#1b2849b9'],[1,'#14213b']])mist.addColorStop(p,col)
    rect(c,mist,0,611,w,238)
    rect(c,'#14213b',0,849,w,h-849)
    const buffer=document.createElement('canvas')
    buffer.width=w;buffer.height=h
    const edge=buffer.getContext('2d')
    edge.drawImage(c.canvas,0,0)
    c.filter='blur(.85px)';c.drawImage(buffer,0,0);c.filter='none'
    // Blend the two ends of the classic skyline where the cylinder closes over the river.
    if(!environment){
      // The western quarter of the cylinder faces open sea.
      const marine=c.createLinearGradient(w*.52,0,w*.98,0)
      for(const t of [0,.14,.86,1])marine.addColorStop(t,t===0||t===1?'transparent':'black')
      c.globalCompositeOperation='destination-out'
      rect(c,marine,0,0,w,h)
      c.globalCompositeOperation='destination-over'
      rect(c,air,0,0,w,h)
      c.globalCompositeOperation='source-over'
      edge.drawImage(c.canvas,w-96,0,96,h,0,0,96,h)
      const fade=edge.createLinearGradient(0,0,96,0)
      fade.addColorStop(0,'transparent')
      fade.addColorStop(1,'black')
      edge.globalCompositeOperation='destination-in'
      edge.fillStyle=fade
      edge.fillRect(0,0,96,h)
      c.scale(-1,1)
      c.drawImage(buffer,0,0,96,h,-96,0,96,h)
    }
  })
  if(environment)return skyDome(environment,sky)
  const horizon=new T.Mesh(new T.CylinderGeometry(18,18,41,96,1,true),
    new T.MeshBasicMaterial({map:sky,side:T.BackSide,transparent:true,depthWrite:false,fog:false}))
  horizon.scale.setScalar(11)
  horizon.renderOrder=-3
  return horizon
}

// Preserve imports used by the existing outline and scene tools.
export {film} from '../render/film.js'
