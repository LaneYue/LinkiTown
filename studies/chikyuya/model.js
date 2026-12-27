import {outlook} from './outlook.js'
import {atelier} from './workshop.js'
import {showroom,parlour} from './shop.js'
import {foliage} from './plants.js'
import {scenery,checkGardenSteps} from './site.js'
import {upstairs,toStair,downstairs} from './route.js'
import {T,V,assemble} from './draw.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {shell,stair,stepZ,low,rise} from './house.js'
import {roofline} from './roof.js'
import {entrance} from './front.js'
import {terraces} from './balconies.js'

function clearance(root){
  const radius=.248, head=1.93
  const route=[]
  for(const walk of [upstairs,toStair,downstairs]){
    for(let j=1;j<walk.length;j++){
      const a=V(...walk[j-1]),b=V(...walk[j])
      const volume=new T.Box3().setFromPoints([a,b]).expandByVector(V(radius,0,radius))
      volume.min.y+=.05;volume.max.y+=head
      route.push(volume)
    }
  }
  for(let i=0;i<stair.count;i++){
    const z=stepZ(i),y=-(i+1)*rise
    route.push(new T.Box3(V(3.137-radius,y+.24,z-.14),V(3.137+radius,y+head,z+.14)))
  }
  const tri=new T.Triangle(),oops=[]
  root.traverse(o=>{
    if(!o.isMesh)return
    const g=o.geometry,arr=g.index.array,p=g.attributes.position
    for(const k of route){
      if(!k.intersectsBox(g.boundingBox))continue
      for(let i=0;i<arr.length;i+=3){
        tri.a.fromBufferAttribute(p,arr[i]);tri.b.fromBufferAttribute(p,arr[i+1]);tri.c.fromBufferAttribute(p,arr[i+2])
        if(!k.intersectsTriangle(tri))continue
        oops.push(o.name+' (#'+route.indexOf(k)+' at '+tri.a.toArray().map(v=>v.toFixed(2)).join(',')+')')
        break
      }
    }
  })
  if(oops.length)throw Error('Clearance: '+oops.join('; '))
  console.log('Route has clear headroom through both floors and along the stairs')
}
function validate(root){
  root.updateMatrixWorld(true)
  const floor=new T.Raycaster(V(),V(0,-1,0),0,15)
  const pieces=['ShopFloor','WorkshopFloor','Staircase','UpperBalcony','LowerBalcony','ShopWalls','WorkshopWalls'].map(name=>root.getObjectByName(name))
  function height(x,z,want,datum=0){
    floor.ray.origin.set(x,datum+1.95,z)
    const hit=floor.intersectObjects(pieces,true)[0]
    if(!hit||Math.abs(hit.point.y-want)>.018)throw Error('Floor at '+x+','+z+' = '+hit?.point.y+'; wanted '+want)
  }
  const mid=(stair.left+stair.right)/2
  height(mid,stair.start-.17,0)
  for(let i=0;i<stair.count;i++)height(mid,stepZ(i),-(i+1)*rise)
  height(0,4.19,0);height(1.39,-5.39,0);height(.59,-5.39,low,low)
  pieces.push(root.getObjectByName('Hillside'),root.getObjectByName('GardenSteps'))
  checkGardenSteps((x,z,h)=>{
    for(const dx of [-.59,0,.59])height(x+dx,z,h,h)
  })
  console.log('Verified both balconies, 18 interior risers, 32 outdoor steps and 3 landings')
}
export async function exportHouse(){
  shell()
  roofline()
  entrance()
  terraces()
  scenery()
  foliage()
  showroom()
  parlour()
  atelier()
  const root=assemble()
  validate(root)
  clearance(root)
  return write(root)
}
export function exportOutlook(){
  outlook()
  const root=assemble()
  root.name='Outlook'
  return write(root)
}
async function write(root){
  let count=0,tris=0
  root.traverse(o=>{
    if(!o.isMesh)return
    const g=o.geometry,colors=g.attributes.color.array
    g.setAttribute('color',new T.BufferAttribute(Uint8Array.from(colors,s=>Math.round(255*Math.max(0,Math.min(1,s)))),3,true))
    count++;tris+=g.index.count/3
  })
  console.log(root.children.length,'layers;',count,'meshes;',tris,'triangles')
  const data=await new GLTFExporter().parseAsync(root,{binary:true})
  const reader=new FileReader()
  const result=new Promise((resolve,reject)=>{
    reader.onload=()=>resolve(reader.result.split(',')[1])
    reader.onerror=()=>reject(reader.error)
  })
  reader.readAsDataURL(new Blob([data]))
  return result
}
