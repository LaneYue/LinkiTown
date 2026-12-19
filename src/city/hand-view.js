import {PerspectiveCamera} from 'three'

// A separate depth pass keeps the serving clear of walls and out of reflections.
// A model in this pass is owned and disposed by the originating shop.
export function createHandView(read,use=()=>read()?.use()){
  const camera=new PerspectiveCamera(54,1,.012,3)
  const button=document.createElement('button')
  button.type='button'
  button.className='town-use-held'
  button.hidden=true
  const taste=()=>{if(!button.hidden)use()}
  button.addEventListener('click',taste)
  document.body.append(button)
  function draw(renderer,aspect,visible){
    const item=visible&&read()
    button.hidden=!item
    if(!item)return
    const text='F　'+item.label
    if(button.textContent!==text)button.textContent=text
    if(aspect!==camera.aspect){
      camera.aspect=aspect
      camera.updateProjectionMatrix()
    }
    // Keep the centre of the viewport available for picking in portrait, too.
    camera.position.x=item.model.position.x*(1-Math.min(1.6,aspect))
    const clear=renderer.autoClear
    renderer.autoClear=false
    try{
      renderer.clearDepth()
      renderer.render(item.model,camera)
    }finally{renderer.autoClear=clear}
  }
  return {draw,taste,dispose:()=>button.remove()}
}
