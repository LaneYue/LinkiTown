import * as T from 'three'
import {buildingFrame,toLocal} from '../city/layout.js'
import {paneGLSL} from './glazing.js'

// Each probe stores the fraction of obscured sky, warm light spilling out of
// the doorway, and the floor/roof heights. Bake geometry only. Weather and the
// sun remain live so switching a profile never rebuilds the grid.
export function createProbes(layout){
  const left=layout.minX-8,top=layout.minZ-8
  const spanX=layout.maxX+8-left,spanZ=layout.maxZ+8-top
  const width=Math.min(512,spanX*2),height=Math.min(512,spanZ*2)
  const data=new Uint8Array(width*height*4)
  const grid=new T.DataTexture(data,width,height)
  grid.minFilter=grid.magFilter=T.LinearFilter
  const area=new T.Vector4(left,top,1/spanX,1/spanZ)
  const inactive=new Set()
  const metres=y=>Math.round(T.MathUtils.clamp((y+8)*8,0,255))
  function bake(){
    data.fill(0)
    for(const shop of layout.shops){
      if(inactive.has(shop.lot))continue
      const plot=buildingFrame(layout.byLot.get(shop.lot))
      const indoor=shop.lot===0?[-6.5,-6.2,3.1,.62]:shop.indoor
      if(!indoor)continue
      const [x0,z0,x1,z1]=indoor
      const reach=Math.max(-x0,x1,-z0,z1)+4
      const i0=Math.max(0,Math.floor((plot.x-reach-left)*width/spanX))
      const i1=Math.min(width,Math.ceil((plot.x+reach-left)*width/spanX))
      const j0=Math.max(0,Math.floor((plot.z-reach-top)*height/spanZ))
      const j1=Math.min(height,Math.ceil((plot.z+reach-top)*height/spanZ))
      for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){
        const p=toLocal(plot,left+(i+.5)*spanX/width,top+(j+.5)*spanZ/height)
        const edge=Math.max(x0-p.x,p.x-x1,z0-p.z,p.z-z1)
        const sky=.77*(1-T.MathUtils.smoothstep(edge,-1.4,2.4))
        const spill=Math.exp(-.24*p.x*p.x-.43*(p.z-z1)**2)
        const skyByte=Math.round(255*sky)
        const spillByte=Math.round(255*spill)
        const k=(j*width+i)*4
        if(sky+spill<.002||skyByte<data[k]||(skyByte===data[k]&&spillByte<=data[k+1]))continue
        data[k]=skyByte
        data[k+1]=spillByte
        data[k+2]=metres(plot.y)
        data[k+3]=metres(plot.y+(shop.lot===0?3.45:Math.min(4.5,plot.maxHeight)))
      }
    }
    grid.needsUpdate=true
  }
  bake()
  return {grid,area,refresh:bake,remove(lot){inactive.add(lot);bake()},dispose:()=>grid.dispose()}
}

export const probeGLSL=`
  #ifdef TOWN_PROBES
    uniform sampler2D uProbeGrid;
    uniform vec4 uProbeArea;
    uniform float uIndirect;
  #endif
  vec2 townProbe(vec3 ws){
    #ifdef TOWN_PROBES
      vec2 uv=(ws.xz-uProbeArea.xy)*uProbeArea.zw;
      if(uv.x<=0.||uv.x>=1.||uv.y<=0.||uv.y>=1.)return vec2(0.);
      vec4 probe=texture2D(uProbeGrid,uv);
      vec2 heights=probe.ba*(255./8.)-8.;
      float inside=smoothstep(-.7,.1,ws.y-heights.x)*(1.-smoothstep(-.6,.3,ws.y-heights.y));
      return probe.rg*inside*uIndirect;
    #else
      return vec2(0.);
    #endif
  }
  vec3 indirectLight(vec3 ambient,vec2 probe,float day){
    return ambient*(1.-.54*probe.x)+mix(vec3(.094,.046,.021),vec3(.027,.019,.013),day)*probe.y;
  }
`

// Window reflections use the same prefiltered sky/ground pair and local
// occlusion as the pavement. No extra capture render or mirror feedback.
export function windowGlass(environment){
  if(!environment)return new T.MeshBasicMaterial({color:0x76def5,opacity:.083,transparent:true,depthWrite:false,side:T.DoubleSide})
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    fog:true,clipping:true,defines:{TOWN_PROBES:!!environment.probes},
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),...environment.uniforms},
    vertexShader:`
      #include <common>
      #include <fog_pars_vertex>
      #include <clipping_planes_pars_vertex>
      varying vec3 world,norm;
      varying vec2 pane;
      void main(){
        pane=position.xy;
        world=(modelMatrix*vec4(position,1.)).xyz;
        norm=inverseTransformDirection(normalMatrix*normal,viewMatrix);
        vec4 mvPosition=viewMatrix*vec4(world,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        #include <clipping_planes_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      #include <clipping_planes_pars_fragment>
      varying vec3 world,norm;
      varying vec2 pane;
      uniform vec3 uBounce,uSkyLight,uHorizon;
      uniform float uWet,uDay,uPrecipitation;
      ${paneGLSL}
      ${probeGLSL}
      void main(){
        #include <clipping_planes_fragment>
        vec3 v=normalize(cameraPosition-world),n=normalize(norm);
        vec3 reflected=reflect(-v,n);
        float edge=pow(1.-clamp(abs(dot(n,v)),0.,1.),4.);
        vec3 tint=mix(uBounce,uSkyLight,smoothstep(-.18,.44,reflected.y));
        tint=mix(tint,uHorizon,.27*exp(-7.*abs(reflected.y)));
        vec4 layer=windowLayer(pane,n,v,uDay,uWet,uPrecipitation);
        gl_FragColor=vec4(mix(indirectLight(tint,townProbe(world),uDay),layer.rgb,.66),.066+.15*edge+.02*uWet+layer.a);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`
  })
}
