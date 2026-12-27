import * as T from 'three'

// Project the lower parts of the meshes onto each horizontal receiver. Unlike
// vertex AO this retains the shadow of a wheel or a thin upright between samples.
export function floorShadows(root){
  function bake(section,layer,name,x0,z0,w,d,ground,ceiling,scale){
    const receiver=root.getObjectByName(section).children.find(o=>o.material.name===name)
    if(!receiver)throw new Error('Missing floor '+name)
    const image=document.createElement('canvas')
    image.width=Math.round(w*scale);image.height=Math.round(d*scale)
    const c=image.getContext('2d')
    const mask=document.createElement('canvas')
    mask.width=image.width;mask.height=image.height
    const brush=mask.getContext('2d')
    c.fillStyle='white';c.fillRect(0,0,image.width,image.height)
    brush.fillStyle='black'
    const layers=[[ceiling,.16,.49],[.19,.037,.59]]
    if(name==='Yard')layers.push([.085,.015,.58])
    for(const [limit,blur,alpha] of layers){
      brush.clearRect(0,0,mask.width,mask.height)
      for(const id of layer){
        root.getObjectByName(id).traverse(o=>{
          if(!o.isMesh||o===receiver||o.material.transparent||o.material.alphaTest>0)return
          if(o.material.map&&name!=='Yard')return
          const g=o.geometry,p=g.attributes.position.array,ix=g.index.array
          for(let j=0;j<ix.length;j+=3){
            const a=ix[j]*3,b=ix[j+1]*3,e=ix[j+2]*3
            if(p[a+1]<ground-.025||p[a+1]>ground+limit||p[b+1]>ground+limit||p[e+1]>ground+limit)continue
            if(p[a]<x0-.2||p[a]>x0+w+.2||p[a+2]<z0-.2||p[a+2]>z0+d+.2)continue
            brush.beginPath()
            brush.moveTo((p[a]-x0)*scale,(p[a+2]-z0)*scale)
            brush.lineTo((p[b]-x0)*scale,(p[b+2]-z0)*scale)
            brush.lineTo((p[e]-x0)*scale,(p[e+2]-z0)*scale)
            brush.closePath();brush.fill()
          }
        })
      }
      c.filter='blur('+blur*scale+'px)'
      c.globalAlpha=alpha;c.drawImage(mask,0,0)
    }
    receiver.material.aoMap=new T.CanvasTexture(image)
  }
  bake('Lot',['Apron','Front'],'Porch',-11.84,-.15,23.68,3.2,0,1.38,105)
  bake('Lot',['Loading','Building'],'Yard',-14,-28,28,28,-.12,1.77,64)
  bake('Lot',['Lot'],'Asphalt',-15,0,30,17,-.12,.155,49)
  bake('Shop',['Shop','Checkout02'],'Tile',-11.35,-11.65,22.7,11.5,0,1,58)
}
