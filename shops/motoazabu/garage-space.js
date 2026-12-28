// R2 dimensions are metres in hill-n2 local coordinates. The temporary
// calibration volume is not the R3 vehicle. Mercedes' published data varies
// by market; this conservative envelope includes the rear spare and mirrors.
// The R2 design references and survey are archived separately from production.
export const GARAGE=Object.freeze({
  outerLeft:-5.95,left:-5.81,rearRight:-2.51,frontRight:-1.95,outerRight:-1.80,
  back:-4.02,jog:-1.80,front:2.10,apron:2.42,
  floor:.082,ceiling:3.10,clearHeight:2.53,
  railLeft:-5.72,railRight:-2.04,doorZ:2.10
})
export const VEHICLE=Object.freeze({
  x:-3.94,z:-.94,length:4.90,bodyWidth:1.93,mirrorWidth:2.19,height:2.00,
  wheelbase:2.89,mirrorZ:.38,mirrorDepth:.23,mirrorY:1.48,
  doorLength:.95,doorHinges:Object.freeze([.05,-.90]),doorMaxAngle:Math.PI/3
})
export const clamp01=v=>Math.max(0,Math.min(1,v))
export function garageRight(z){return z<GARAGE.jog?GARAGE.rearRight:GARAGE.frontRight}
export function garageContains(p){
  return !!p&&p.y>=-.2&&p.y<2.95&&p.z>GARAGE.back&&p.z<GARAGE.front+.02&&p.x>GARAGE.left&&p.x<garageRight(p.z)
}
export function vehicleDoorPoint(side,hinge,angle){
  const a=Math.max(0,Math.min(VEHICLE.doorMaxAngle,angle))
  return [VEHICLE.x+side*(VEHICLE.bodyWidth/2+VEHICLE.doorLength*Math.sin(a)),
    hinge-VEHICLE.doorLength*Math.cos(a)]
}
