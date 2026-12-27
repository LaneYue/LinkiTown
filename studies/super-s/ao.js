import {Box3} from 'three'

const scale=1/.06, steps=14, margin=steps+3

// Fibonacci sphere. Each surface normal keeps the 24 or so rays on its outward side.
const rays=Array.from({length:48},(_,i)=>{
  const y=(i+.5)/24-1,r=Math.sqrt(1-y*y),a=i*2.39996323
  return {x:r*Math.cos(a),y,z:r*Math.sin(a)}
})

// Positions and normals have already been transformed into the same space by batch().
export function bakeAO(model){
  const bounds=new Box3(),surfaces=new Map()
  model.traverseVisible(mesh=>{
    if(!mesh.isMesh||mesh.isInstancedMesh)return
    const {material,geometry}=mesh
    if(!material.visible||material.transparent||material.alphaTest>0)return
    if(!geometry.boundingBox)geometry.computeBoundingBox()
    bounds.union(geometry.boundingBox)
    const {min,max}=geometry.boundingBox
    const detail=['Shop','Checkout02','Apron'].includes(mesh.parent.name)||
      Math.max(max.x-min.x,max.y-min.y,max.z-min.z)<.8
    surfaces.set(geometry,detail?.44:.72)
  })
  if(bounds.isEmpty())return
  // Padding lets rays run off the model without clipping each sample to the grid.
  const size=axis=>Math.ceil((bounds.max[axis]-bounds.min[axis])*scale)+2*margin+1
  const nx=size('x'),layer=nx*size('y')
  const grid=new Uint8Array(layer*size('z'))
  const ox=margin+.5-bounds.min.x*scale,oy=margin+.5-bounds.min.y*scale,oz=margin+.5-bounds.min.z*scale

  function fill(p,a,b,c){
    const ax=p[a]*scale+ox,ay=p[a+1]*scale+oy,az=p[a+2]*scale+oz
    const ux=(p[b]-p[a])*scale,uy=(p[b+1]-p[a+1])*scale,uz=(p[b+2]-p[a+2])*scale
    const vx=(p[c]-p[a])*scale,vy=(p[c+1]-p[a+1])*scale,vz=(p[c+2]-p[a+2])*scale
    const rows=Math.ceil(1.5*Math.sqrt(vx*vx+vy*vy+vz*vz))||1
    const length=1.5*Math.sqrt(ux*ux+uy*uy+uz*uz)
    for(let i=0;i<=rows;i++){
      const v=i/rows,cols=Math.ceil(length*(1-v))||1
      const x=ax+vx*v,y=ay+vy*v,z=az+vz*v,step=(1-v)/cols
      for(let j=0;j<=cols;j++){
        const u=j*step
        grid[(x+ux*u|0)+(y+uy*u|0)*nx+(z+uz*u|0)*layer]=1
      }
    }
  }
  for(const g of surfaces.keys()){
    const p=g.attributes.position.array,idx=g.index?.array
    if(idx){
      for(let i=0;i<idx.length;i+=3)fill(p,idx[i]*3,idx[i+1]*3,idx[i+2]*3)
    }else{
      for(let i=0;i<p.length;i+=9)fill(p,i,i+3,i+6)
    }
  }

  function shade(x,y,z,u,v,w){
    // Skip voxels intersecting the receiving plane, even at grazing angles.
    const plane=x*u+y*v+z*w+.5*(Math.abs(u)+Math.abs(v)+Math.abs(w))
    x+=u*1.1;y+=v*1.1;z+=w*1.1
    let blocked=0,total=0
    for(const ray of rays){
      const weight=u*ray.x+v*ray.y+w*ray.z
      if(weight<.06)continue
      total+=weight
      for(let j=1;j<=steps;j++){
        const ix=x+j*ray.x|0,iy=y+j*ray.y|0,iz=z+j*ray.z|0
        if(!grid[ix+iy*nx+iz*layer])continue
        if((ix+.5)*u+(iy+.5)*v+(iz+.5)*w<=plane)continue
        const fade=(steps+1-j)/steps
        blocked+=weight*fade*fade
        break
      }
    }
    return total?blocked/total:0
  }
  for(const [g,strength] of surfaces){
    const {position,normal,color}=g.attributes
    if(!color||!normal)continue
    const p=position.array,n=normal.array,rgb=color.array
    for(let i=0;i<p.length;i+=3){
      const amount=shade(p[i]*scale+ox,p[i+1]*scale+oy,p[i+2]*scale+oz,n[i],n[i+1],n[i+2])
      const factor=1-strength*amount
      rgb[i]*=factor;rgb[i+1]*=factor;rgb[i+2]*=factor
    }
    color.needsUpdate=true
  }
}
