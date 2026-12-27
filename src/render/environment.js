import {Color,Vector3,Matrix4} from 'three'
import {createProbes} from './probes.js'

// Weather is independent of the economy clock.
// Keep rainfall, persisted moisture, skylight and artificial light separate.
export const presets={
  day:{label:'晴日',day:1,rain:0,wet:0,lamps:.03,
    zenith:0x3e66b9,horizon:0xdce6fa,fog:0xaec9ee,density:.011,
    sky:[.56,.79,1.22],bounce:[.38,.36,.42],key:[3.16,2.69,2.13]},
  night:{label:'夜晚',day:0,rain:0,wet:0,lamps:1,
    zenith:0x131739,horizon:0x655182,fog:0x424775,density:.009,
    sky:[.21,.32,.72],bounce:[.096,.104,.21],key:[.22,.3,.55]},
  after:{label:'雨后',day:0,rain:0,wet:.82,lamps:1,
    zenith:0x111d38,horizon:0x47597b,fog:0x374e72,density:.012,
    sky:[.19,.32,.56],bounce:[.084,.12,.20],key:[.14,.25,.42]},
  rain:{label:'雨夜',day:0,rain:.64,wet:1,lamps:1,
    zenith:0x131e38,horizon:0x34426c,fog:0x2c4369,density:.015,
    sky:[.16,.28,.53],bounce:[.071,.099,.178],key:[.11,.20,.41]}
}

// The game also needs a live version of the original variable rain. Keep
// the study's unlit reference path separate for side-by-side comparisons.
export const gamePresets={
  classic:{label:'经典雨夜',day:0,rain:.89,wet:1,lamps:1,
    zenith:0x060f1f,horizon:0x485470,fog:0x111a36,density:.0048,
    sky:[.26,.325,.45],bounce:[.118,.132,.173],key:[.20,.225,.334]},
  ...presets
}

export function updateRain(environment,time,dt=0){
  if(!environment||environment.id==='classic'){
    const rain=gamePresets.classic.rain+.245*Math.sin(time*.071)+.102*Math.cos(time*.21)
    if(!environment)return rain
    environment.uniforms.uPrecipitation.value=Math.min(1,rain)
  }
  const amount=environment.weather.rain
  // Integrate once, including frames skipped by distant shops. Study shots use absolute time.
  if(environment.rainTime!==undefined)environment.rainTime+=Math.max(0,dt)*amount
  return amount
}

export function createEnvironment(id,{shadows=false,layout,live=false}={}){
  const profiles=live?gamePresets:presets
  if(!Object.hasOwn(profiles,id)){
    if(!live)return null
    id='classic'
  }
  // Uniform objects are shared by surfaces, water and sky. Changing a preset
  // doesn't rebuild meshes, restart the simulation, or recompile programs.
  const uniforms={
    uSun:{value:new Vector3(-.62,.86,.35).normalize()},
    uSunDepth:{value:null},uSunMatrix:{value:new Matrix4()},uShadowTexel:{value:0},
    uContact:{value:1},uCast:{value:1},uPrecipitation:{value:0},
    uWaves:{value:1},uTime:{value:0},uWind:{value:1},
    uEV:{value:0},uGrade:{value:1},uBloom:{value:1},uFocusMetres:{value:0},
    uSunColor:{value:new Vector3()},uSkyLight:{value:new Vector3()},uBounce:{value:new Vector3()},
    uDay:{value:0},uLamps:{value:0},uWet:{value:0},
    uZenith:{value:new Color()},uHorizon:{value:new Color()}
  }
  const probes=shadows&&layout?createProbes(layout):null
  if(probes)Object.assign(uniforms,{
    uProbeGrid:{value:probes.grid},uProbeArea:{value:probes.area},uIndirect:{value:1}
  })
  let current
  function select(name){
    if(!Object.hasOwn(profiles,name))return
    current=name
    const p=profiles[name]
    uniforms.uDay.value=p.day
    uniforms.uLamps.value=p.lamps
    uniforms.uWet.value=p.wet
    uniforms.uPrecipitation.value=p.rain
    if(live){
      // Match the original warm shop lights without overriding study sliders.
      uniforms.uEV.value=name==='classic'?.15:0
      uniforms.uGrade.value=name==='classic'?.1:1
      uniforms.uBloom.value=name==='classic'?1.2:1
    }
    uniforms.uSunColor.value.fromArray(p.key)
    uniforms.uSkyLight.value.fromArray(p.sky)
    uniforms.uBounce.value.fromArray(p.bounce)
    uniforms.uZenith.value.setHex(p.zenith)
    uniforms.uHorizon.value.setHex(p.horizon)
  }
  select(id)
  function turnSun(degrees){
    uniforms.uSun.value.set(-.62,.86,.35).normalize().applyAxisAngle(new Vector3(0,1,0),degrees*Math.PI/180)
  }
  const weather=Object.freeze({
    get daylight(){return uniforms.uDay.value},
    get wetness(){return uniforms.uWet.value},
    get rain(){return uniforms.uPrecipitation.value}
  })
  function dispose(){
    probes?.dispose()
  }
  return {uniforms,weather,shadows,probes,select,turnSun,dispose,rainTime:live?0:undefined,
    get id(){return current},get profile(){return profiles[current]}}
}
