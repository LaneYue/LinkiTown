import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {addSign} from './sign.js'
import {addFacade} from './facade.js'
import {addEnvelope,addSite,dockRoof} from './site.js'
import {addForecourt} from './forecourt.js'
import {addInterior,checkoutPoint} from './interior.js'
import {addCounter} from './checkout/counter.js'
import {addService} from './service.js'
import {batch} from './batch.js'
import {floorShadows} from './shadows.js'

export async function exportModel(bake,solo){
  const model=new T.Group()
  model.name=solo?'SuperS_Checkout_02':'Super_S'
  if(!solo){
    const parts={Building:addEnvelope,Front:addFacade,Logo:addSign,Shop:addInterior,Apron:addForecourt,Loading:addService,Canopy:dockRoof,Lot:addSite}
    for(const [name,part] of Object.entries(parts))model.add(batch(name,part))
  }
  model.add(batch('Checkout02',group=>{
    if(!solo)group.position.set(...checkoutPoint(0,0,0))
    addCounter(group)
  }))
  if(bake){
    bake(model)
    if(!solo)floorShadows(model)
  }
  let triangles=0,calls=0
  model.traverse(o=>{
    if(!o.isMesh)return
    triangles+=o.geometry.index.count/3
    calls++
    const rgb=o.geometry.attributes.color.array, bytes=new Uint8Array(rgb.length)
    for(let i=0;i<rgb.length;i++)bytes[i]=Math.round(T.MathUtils.clamp(rgb[i],0,1)*255)
    o.geometry.setAttribute('color',new T.BufferAttribute(bytes,3,true))
  })
  console.log('Model:',triangles,'triangles,',calls,'batches')
  const bin=await new GLTFExporter().parseAsync(model,{binary:true})
  return await new Promise((resolve,reject)=>{
    const r=new FileReader()
    r.onload=()=>resolve(r.result.split(',')[1])
    r.onerror=reject
    r.readAsDataURL(new Blob([bin]))
  })
}
