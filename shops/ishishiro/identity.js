import * as T from 'three'

// The two folds on the fascia, printed in the same proportions on cloth and enamel.
export function mark(c,x,y,width,color){
  c.save()
  c.translate(x,y);c.scale(width/.56,width/.56)
  c.strokeStyle=color;c.lineWidth=.033;c.lineCap='round'
  c.beginPath();c.moveTo(.03,.36);c.lineTo(.208,.035);c.lineTo(.407,.035)
  c.lineTo(.226,.36);c.closePath();c.stroke()
  c.beginPath();c.moveTo(.262,.344);c.lineTo(.448,.020);c.lineTo(.529,.020);c.stroke()
  c.restore()
}

export function bagPrint(parent,x,y,z,side=1){
  if(typeof OffscreenCanvas==='undefined')return
  const canvas=new OffscreenCanvas(800,292),c=canvas.getContext('2d')
  c.fillStyle='#164844';c.fillRect(0,0,800,292)
  c.strokeStyle='#96b2a0';c.lineWidth=3;c.setLineDash([10,7]);c.strokeRect(13,13,774,266);c.setLineDash([])
  mark(c,49,87,172,'#fff6d9')
  c.fillStyle='#fff6d9';c.font='700 98px "Microsoft YaHei",sans-serif'
  c.fillText('石白洗衣所',243,155,513)
  c.font='600 39px sans-serif';c.fillText('ISHISHIRO   LAUNDRY',249,220,500)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const print=new T.Mesh(new T.PlaneGeometry(.218,.080),new T.MeshBasicMaterial({map}))
  print.position.set(x,y,z+side*.171);print.rotation.y=side===1?0:Math.PI
  parent.add(print)
}
