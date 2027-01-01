import * as T from 'three'

// Draw the chamfers in the same UV space as the mason's courses. Clip each
// panel against the original triangles so ramps, returns and cut ends still fit.
function clip(polygon,a,b,sign){
  const distance=p=>sign*((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))
  if(polygon.every(p=>distance(p)>=0))return polygon
  const out=[]
  let p=polygon.at(-1),d=distance(p)
  for(const q of polygon){
    const e=distance(q)
    if((e<0)!==(d<0)){
      const f=d/(d-e)
      out.push([p[0]+f*(q[0]-p[0]),p[1]+f*(q[1]-p[1]),p[2]+f*(q[2]-p[2])])
    }
    if(e>=0)out.push(q)
    p=q;d=e
  }
  return out
}

// Rows are normalized texture coordinates, bottom to top, with one period of joints.
export function courses(heights,widths,offsets){
  let top=1
  return heights.map((h,i)=>{
    const bottom=top-h/512
    let x=offsets[i]/512
    const joints=widths[i].map(w=>{const start=x;x+=w/512;return start})
    const row={bottom,top,joints}
    top=bottom
    return row
  })
}

export function carveMasonry(geometry,map,footway,lod){
  const layout=map?.userData?.masonry
  if(!layout)return geometry
  const {rows,du,dv,depth}=layout
  const {position,uv}=geometry.attributes
  const idx=geometry.index?.array,points=[],coords=[],indices=[]
  const a=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3(),normal=new T.Vector3()
  const point=i=>[uv.getX(i),uv.getY(i),0]
  for(let i=0;i<(idx?.length??position.count);i+=3){
    const ia=idx?idx[i]:i,ib=idx?idx[i+1]:i+1,ic=idx?idx[i+2]:i+2
    const A=point(ia),B=point(ib),C=point(ic)
    const u=B[0]-A[0],v=B[1]-A[1],s=C[0]-A[0],t=C[1]-A[1]
    const det=u*t-v*s,sign=Math.sign(det)
    a.fromBufferAttribute(position,ia)
    ab.fromBufferAttribute(position,ib).sub(a)
    ac.fromBufferAttribute(position,ic).sub(a)
    normal.crossVectors(ab,ac).normalize()
    // Vertical lips at a crossing are not part of the stone bed.
    if(Math.abs(det)<1e-10||(footway&&normal.y<.5)){
      const first=points.length/3
      for(const j of [ia,ib,ic]){
        points.push(position.getX(j),position.getY(j),position.getZ(j))
        coords.push(uv.getX(j),uv.getY(j))
      }
      indices.push(first,first+1,first+2)
      continue
    }
    const left=Math.min(A[0],B[0],C[0]),right=Math.max(A[0],B[0],C[0])
    const low=Math.min(A[1],B[1],C[1]),high=Math.max(A[1],B[1],C[1])
    function panel(poly){
      for(const [p,q] of [[A,B],[B,C],[C,A]]){
        poly=clip(poly,p,q,sign)
        if(poly.length<3)return
      }
      const first=points.length/3
      for(const [x,y,h] of poly){
        const m=((x-A[0])*t-(y-A[1])*s)/det
        const n=((y-A[1])*u-(x-A[0])*v)/det
        const px=a.x+m*ab.x+n*ac.x
        const d=footway?h*footway(px):h
        coords.push(x,y)
        points.push(px+(footway?0:d*normal.x),a.y+m*ab.y+n*ac.y+d*normal.y,
          a.z+m*ab.z+n*ac.z+(footway?0:d*normal.z))
      }
      for(let j=1;j<poly.length-1;j++){
        const [x,y]=poly[0],b=poly[j],c=poly[j+1]
        if(Math.abs((b[0]-x)*(c[1]-y)-(b[1]-y)*(c[0]-x))<1e-13)continue
        if(sign>0)indices.push(first,first+j,first+j+1)
        else indices.push(first,first+j+1,first+j)
      }
    }
    for(let r=Math.floor(low);r<high;r++)for(const row of rows){
      const y=r+row.bottom,z=r+row.top
      if(y>=high||z<=low)continue
      const xs=row.joints
      for(let k=Math.floor(left-xs[0]);k+xs[0]<right;k++)for(let j=0;j<xs.length;j++){
        const x=k+xs[j],w=k+(xs[j+1]??xs[0]+1)
        if(x>=right||w<=left)continue
        const rim=[[x,y,-depth],[w,y,-depth],[w,z,-depth],[x,z,-depth]]
        const face=[[x+du,y+dv,0],[w-du,y+dv,0],[w-du,z-dv,0],[x+du,z-dv,0]]
        panel(face)
        for(let e=0;e<4;e++){
          const f=(e+1)%4
          panel([rim[e],rim[f],face[f],face[e]])
        }
      }
    }
  }
  if(lod){
    // Both passes sample the original UVs. At a distance the bevels are
    // subpixel, so retain the original faces in the same buffer and draw call.
    const offset=points.length/3
    lod.start=indices.length
    for(let i=0;i<position.count;i++){
      points.push(position.getX(i),position.getY(i),position.getZ(i))
      coords.push(uv.getX(i),uv.getY(i))
    }
    lod.count=idx?.length??position.count
    for(let i=0;i<lod.count;i++)indices.push(offset+(idx?idx[i]:i))
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  if(lod)g.setDrawRange(0,lod.start)
  return g
}

const worldBox=new T.Box3()
export function finishMasonry(mesh,footway){
  const map=mesh.material.map??mesh.material.uniforms?.paint?.value
  if(!map?.userData?.masonry)return mesh
  const lod={}
  mesh.geometry=carveMasonry(mesh.geometry,map,footway,lod)
  mesh.geometry.computeBoundingBox()
  mesh.onBeforeRender=function(renderer,scene,camera,geo){
    const far=camera.isOrthographicCamera||camera.userData?.isMirror||renderer.clippingPlanes?.length||
      worldBox.copy(geo.boundingBox).applyMatrix4(this.matrixWorld).distanceToPoint(camera.position)>
        (camera.userData?.lowQuality?10:20)
    geo.setDrawRange(far?lod.start:0,far?lod.count:lod.start)
  }
  return mesh
}
