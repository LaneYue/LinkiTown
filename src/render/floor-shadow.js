import * as T from 'three'

// Project fixed fittings into a contact layer and a wider penumbra once, in
// shop metres. Sliding doors, stock, characters and transparent panes stay out.
export function floorShadow(root,y,[left,back,right,front]){
  const w=right-left,d=front-back
  if(![left,back,right,front,y].every(Number.isFinite)||!(w>0&&d>0&&w<=32&&d<=16))throw Error('地面投影范围无效')
  const width=Math.ceil(w*44),height=Math.ceil(d*44)
  const feet=new Uint8Array(width*height),shade=new Uint8Array(feet.length)
  function triangle(p,i,j,k){
    const a=p[i+2],b=p[j+2],c=p[k+2]
    if(Math.max(a,b,c)<.025||Math.min(a,b,c)>1.55)return
    const ax=p[i],az=p[i+1],bx=p[j],bz=p[j+1],cx=p[k],cz=p[k+1]
    const u=bx-ax,v=bz-az,r=cx-ax,s=cz-az,det=u*s-r*v
    if(Math.abs(det)<.01)return
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)))
    const z0=Math.max(0,Math.ceil(Math.min(az,bz,cz))),z1=Math.min(height-1,Math.floor(Math.max(az,bz,cz)))
    for(let row=z0;row<=z1;row++)for(let col=x0;col<=x1;col++){
      const l=((col-ax)*s-(row-az)*r)/det,m=((row-az)*u-(col-ax)*v)/det
      if(l<0||m<0||l+m>1)continue
      const h=a+(b-a)*l+(c-a)*m
      if(h<.025||h>1.55)continue
      const at=row*width+col
      if(h<.22)feet[at]=255
      shade[at]=Math.max(shade[at],255*Math.min(1,1.55-h))
    }
  }
  const point=new T.Vector3(),matrix=new T.Matrix4()
  root.updateWorldMatrix(true,true)
  const inverse=root.matrixWorld.clone().invert()
  function opaque(m){return m.visible&&!m.transparent&&m.depthWrite&&!m.alphaTest&&!m.alphaMap&&!m.userData.townMaterial?.dynamic}
  function visit(node){
    if(node.userData.moving||node.userData.townShadow?.dynamic||!node.visible)return
    const g=node.geometry,m=node.material
    if(node.isMesh&&!node.isInstancedMesh&&!node.isSkinnedMesh&&
        (Array.isArray(m)?m.every(opaque):opaque(m))&&g.attributes.position){
      matrix.multiplyMatrices(inverse,node.matrixWorld)
      const pos=g.attributes.position,p=new Float32Array(pos.count*3)
      for(let i=0;i<pos.count;i++){
        point.fromBufferAttribute(pos,i).applyMatrix4(matrix)
        const h=point.y-y
        p[i*3]=(point.x-left+.125*h)*width/w-.5
        p[i*3+1]=(front-point.z+.205*h)*height/d-.5
        p[i*3+2]=h
      }
      const index=g.index?.array
      if(index)for(let i=0;i<index.length;i+=3)triangle(p,3*index[i],3*index[i+1],3*index[i+2])
      else for(let i=0;i<p.length;i+=9)triangle(p,i,i+3,i+6)
    }
    for(const child of node.children)visit(child)
  }
  visit(root)
  const tmp=new Uint8Array(feet.length)
  function blur(src,dst,rows,length,stride,step,radius){
    for(let i=0;i<rows;i++){
      const start=i*step
      let sum=0
      for(let j=-radius;j<length;j++){
        if(j+radius<length)sum+=src[start+(j+radius)*stride]
        if(j>radius)sum-=src[start+(j-radius-1)*stride]
        if(j>=0)dst[start+j*stride]=Math.round(sum/(2*radius+1))
      }
    }
  }
  for(const [data,r] of [[feet,1],[shade,6]])for(let repeat=0;repeat<2;repeat++){
    blur(data,tmp,height,width,1,width,r)
    blur(tmp,data,width,height,width,1,r)
  }
  const pixels=new Uint8Array(feet.length*2)
  for(let i=0;i<feet.length;i++)pixels[2*i+1]=Math.round(.44*feet[i]+.63*shade[i]*(1-.44*feet[i]/255))
  const alphaMap=new T.DataTexture(pixels,width,height,T.RGFormat)
  alphaMap.magFilter=T.LinearFilter
  alphaMap.minFilter=T.LinearMipmapLinearFilter
  alphaMap.generateMipmaps=true
  alphaMap.needsUpdate=true
  const mesh=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({
    alphaMap,color:0x0d0a17,transparent:true,depthWrite:false,opacity:.88,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  }))
  mesh.name='Floor penumbra'
  mesh.rotation.x=-Math.PI/2
  mesh.position.set((left+right)/2,y+.0015,(back+front)/2)
  root.add(mesh)
  return mesh
}
