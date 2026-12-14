import {Vector3,Quaternion,Matrix4} from 'three'

export function counterArms(root,bones){
  const up=new Vector3(0,1,0),lateral=new Vector3(1,0,0),forward=new Vector3(0,0,1)
  const arms=['右','左'].map((side,i)=>{
    const s=i?1:-1
    function get(name){
      const bone=bones.get(side+name)
      if(!bone)throw Error('千咲模型缺少骨骼 '+side+name)
      return bone
    }
    const upper=get('腕'),elbow=get('ひじ'),twist=get('手捩'),wrist=get('手首')
    const cuff=side==='右' && bones.get('Bone_HandTwist_R')
    const a=get('腕捩').position.clone().add(elbow.position)
    const b=twist.position.clone().add(wrist.position)
    const armLength=a.length(),foreLength=b.length()
    a.normalize();b.normalize()
    // PMX bones have identity bind rotations. Recover the palm plane from the knuckles.
    const z=get('中指１').position.clone().normalize()
    const x=get('人指１').position.clone().sub(get('小指１').position).multiplyScalar(-s)
    const y=new Vector3().crossVectors(z,x).normalize()
    x.crossVectors(y,z)
    console.assert(armLength>0 && foreLength>0 && y.lengthSq()>.999,'Invalid PMX arm rig',side)
    const bind=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)).invert()
    const fingers=['人指','中指','薬指','小指'].map(f=>[get(f+'１'),get(f+'２'),get(f+'３')])
    const origin=new Vector3(),axis=new Vector3(),pole=new Vector3(),dir=new Vector3()
    const aim=new Quaternion(),palm=new Quaternion(),orient=new Quaternion()
    return (t,scan,scale,item)=>{
      upper.getWorldPosition(origin)
      axis.set(1.19+s*.17,1.364+.002*Math.sin(t*2+s),-1.975)
      if(item?.moving){
        const {x,y,z}=item.moving.position
        const gripX=x+s*(item.size.x*.5+.033)
        const gripY=y+item.floor+.022+Math.min(.065,item.size.y*.37)
        const gripZ=z-.12-item.size.z*.25
        axis.lerp(dir.set(gripX,gripY,gripZ),scan)
      }
      axis.sub(origin)
      const u=armLength*scale,v=foreLength*scale
      const d=Math.max(Math.abs(u-v)+.001,Math.min(axis.length(),u+v-.001))
      axis.normalize()
      pole.set(s*.65,-1,-.33)
      pole.addScaledVector(axis,-pole.dot(axis)).normalize()
      const along=(d*d+u*u-v*v)/(2*d)
      dir.copy(axis).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,u*u-along*along)))
      const fore=axis.multiplyScalar(d).sub(dir).normalize()
      aim.setFromUnitVectors(a,dir.normalize())
      upper.parent.getWorldQuaternion(upper.quaternion).invert().multiply(aim)
      orient.setFromUnitVectors(b,fore)
      elbow.quaternion.copy(aim).invert().multiply(orient)
      // Spread pronation through the sleeve twist chain, leaving just flexion at the wrist.
      palm.setFromAxisAngle(up,-s*(.31-.25*scan))
        .multiply(aim.setFromAxisAngle(lateral,.166*(1-scan)))
        .multiply(aim.setFromAxisAngle(forward,-s*.98*scan)).multiply(bind)
      dir.copy(b).applyQuaternion(palm)
      aim.setFromUnitVectors(dir,fore).multiply(palm)
      twist.quaternion.copy(orient).invert().multiply(aim)
      if(cuff)cuff.quaternion.identity().slerp(twist.quaternion,.82)
      wrist.quaternion.copy(aim).invert().multiply(palm)
      for(const [base,mid,tip] of fingers){
        base.quaternion.setFromAxisAngle(x,.043+.095*scan)
        mid.quaternion.setFromAxisAngle(x,.184+.158*scan)
        tip.quaternion.setFromAxisAngle(x,.104+.086*scan)
      }
    }
  })
  const size=new Vector3()
  return (t,scan,item)=>{
    const scale=root.getWorldScale(size).x
    for(const arm of arms)arm(t,scan,scale,item)
  }
}
