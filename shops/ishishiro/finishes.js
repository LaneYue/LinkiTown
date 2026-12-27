import * as T from 'three'

// Cool machine tracks, warm folding table and the coffee hatch.
export const spots=[[-2.31,2.62,-1.35,-2.35],[-2.31,2.62,-4.62,-2.35],[.2,2.62,-2.24,1.84],[3.25,2.36,-.96,1.93]]

// A soft reflected strip, strongest across the glazing at grazing angles.
// All directions are evaluated in world space, including on a swinging door.
export function glazing(porthole=false){
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:porthole?T.DoubleSide:T.FrontSide,
    uniforms:{bowl:{value:porthole?1:0}},
    vertexShader:`
      varying vec3 n,eye;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        n=mat3(modelMatrix)*normal;
        eye=cameraPosition-p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 n,eye;
      uniform float bowl;
      void main(){
        vec3 v=normalize(eye),N=normalize(n),r=reflect(-v,N);
        float edge=pow(1.-abs(dot(v,N)),2.6);
        float line=r.y+.24*r.x-.41;
        float lamp=exp(-line*line*180.)+.32*exp(-pow(abs(line-.12),2.)*850.);
        float sky=smoothstep(-.24,.62,r.y);
        vec3 tint=mix(vec3(.035,.075,.11),vec3(.42,.57,.67),sky)+lamp*.42;
        float a=.018+.22*edge+.035*lamp+bowl*(.15+.135*lamp);
        gl_FragColor=vec4(tint,a);
        #include <colorspace_fragment>
      }`
  })
  mat.forceSinglePass=true
  return mat
}

// Staggered 215 mm ash boards. The grain runs from the threshold to the back wall.
export function ashFloor(){
  const n=512,bytes=new Uint8Array(n*n*4)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const row=j>>6,along=(i+row*193)%512
    const wave=Math.sin(i*.01227+j*.082)+Math.sin(i*.02454-j*.176)
    const grain=3*Math.sin(j*1.6+wave)+5*Math.sin(.4*j+wave*.45)+3*Math.sin(8*j+.4*wave)
    const base=229+8*Math.cos(row*5)+grain+3*Math.sin(21*i+73*j)
    const v=(j%64===0||along===0)?151:base
    bytes.set([v,v-4,v-11,255],4*(j*n+i))
  }
  const map=new T.DataTexture(bytes,n,n)
  map.userData.planks=true;map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true
  return new T.MeshBasicMaterial({vertexColors:true,map})
}

// UV.x follows the long grain. Independent bands keep the veneer continuous
// around the edge of a board, including where the face turns under the sill.
export function oakMaterial(){
  const n=256,bytes=new Uint8Array(n*n*4)
  let seed=124
  function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const streak=Array.from({length:n},noise)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n,b=j*2*Math.PI/n
    const t=j+1.7*Math.sin(a+3*b)+.8*Math.sin(2*a-6*b)+.6*Math.sin(a+13*b)
    const l=233+4*Math.sin(t*.392699)+3*Math.sin(t*1.571)+16*(streak[Math.floor(t)&255]-.5)+noise()*5
    bytes.set([l,l,l,255],4*(j*n+i))
  }
  const map=new T.DataTexture(bytes,n,n)
  map.userData.oak=true
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true
  return new T.MeshBasicMaterial({vertexColors:true,map})
}
