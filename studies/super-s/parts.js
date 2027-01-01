import * as T from 'three'

export function parts(group){
  const plain = new Map()
  function mat(color,options={}){
    return new T.MeshStandardMaterial({color,roughness:.8,...options})
  }
  function mesh(geo,x,y,z,m,rot){
    if(!m?.isMaterial){
      if(!plain.has(m)) plain.set(m,mat(m))
      m=plain.get(m)
    }
    const obj=new T.Mesh(geo,m)
    obj.position.set(x,y,z)
    if(rot) obj.rotation.set(...rot)
    group.add(obj)
    return obj
  }
  function box(x,y,z,w,h,d,m,rot){
    return mesh(new T.BoxGeometry(w,h,d),x,y,z,m,rot)
  }
  function rod(a,b,r,m,n=12){
    const dir=new T.Vector3(...b).sub(new T.Vector3(...a))
    const p=dir.clone().multiplyScalar(.5).add(new T.Vector3(...a))
    const obj=mesh(new T.CylinderGeometry(r,r,dir.length(),n),...p.toArray(),m)
    obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
    return obj
  }
  return {box,rod,mesh,mat}
}

export function paint(w,h,draw){
  if(typeof document==='undefined')return new T.Texture()
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const c=canvas.getContext('2d')
  draw(c,w,h)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=8
  return tex
}

export function seeded(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
