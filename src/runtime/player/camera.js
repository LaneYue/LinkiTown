// Only the view is damped at a step. The simulation always uses the feet pose.
export function createEye(camera,audio,reduceMotion){
  let height,foot=0
  camera.rotation.order='YXZ'
  return function sync(pose,dt=0,distance=0){
    const last=Math.floor(foot)
    foot+=distance/.794
    if(Math.floor(foot)>last)audio.play('step')
    const sway=distance && !reduceMotion.matches ? .016*Math.sin(foot*Math.PI*2) : 0
    height=height===undefined?pose.y:height+(pose.y-height)*(1-Math.exp(-16*dt))
    camera.position.set(pose.x,height+1.575+sway,pose.z)
    camera.rotation.set(pose.pitch,pose.yaw,0)
  }
}
