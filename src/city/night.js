import * as T from 'three'

// Distant windows behind the street, fading out for the high aerial view.
export function nightSky(texture,rect,disc,light,rand,pick){
  const sky=texture(4096,1536,(c,w,h)=>{
    const air=c.createLinearGradient(0,0,0,h)
    for(const [t,col] of [[0,'#080f25'],[.27,'#263963'],[.51,'#665882'],[.61,'#1c294d'],[1,'#0c1730']])air.addColorStop(t,col)
    rect(c,air,0,0,w,h)
    for(let i=0;i<390;i++){
      const x=w*rand(),y=180+rand()*475
      light(c,x,y,100+rand()*500,12+rand()*58,pick(['#6887c017','#1d284624','#71286a15']))
    }
    function tower(x,y,width,k){
      rect(c,['#3f4b76','#293c65','#1d2b50'][k],x,y,width,866-y)
      rect(c,'#13254b80',x,y,width*.21,866-y)
      rect(c,'#0a112c80',x-2,y-4,width+4,7)
      rect(c,'#19264b88',x+width*.38,y-18,width*.38,16)
      rect(c,'#233054',x+width*.41,y-47,1.8,43)
      if(rand()<.41){
        disc(c,'#ff7d77',x+width*.41,y-47,1.9)
        light(c,x+width*.41,y-47,22,22,'#ff4b5175')
      }
      for(let j=y+15;j<830;j+=13+k*8){
        if(k===2)rect(c,'#152449',x,j+11,width,6)
        for(let i=x+width*.24;i<x+width-11;i+=10+k*7){
          const lit=rand()>.66
          const color=lit?pick(['#ffd69a','#8fcded','#d2d4ff','#fda89f']):'#425884'
          rect(c,color+(lit?'be':'44'),i,j,5+k*4,4+k*3)
          if(lit)light(c,i,j,19,13,color+'45')
        }
      }
    }
    for(let k=0;k<3;k++){
      for(let x=0;x<w;){
        const width=(16+rand()*56)*(k+1)
        tower(x,Math.round(700-(1.2-k*.47)*rand()*221),width,k)
        x+=width+rand()*9
      }
    }
    rect(c,'#192945',0,777,w,800)
    for(let x=12;x<w;x+=98+rand()*99){
      const y=776+rand()*10,col=pick(['#ffaa54','#85f0ff','#f85a61','#ffd394'])
      rect(c,'#132344',x,655,6,144)
      rect(c,'#1a233b',x-13,675,34,4)
      c.strokeStyle='#121a37';c.lineWidth=2
      for(const d of [0,6,23]){
        c.beginPath();c.moveTo(x,675+d);c.quadraticCurveTo(x+125,708+d,x+280,675+d);c.stroke()
      }
      for(let i=0;i<9;i++){
        const X=x+rand()*126
        light(c,X,y,50,47,col+'55')
        disc(c,col,X,y,2+rand()*4)
        light(c,X,829,5+rand()*13,41+rand()*79,col+'52')
      }
      light(c,x,y-60,148,134,col+'37')
    }
    const buffer=document.createElement('canvas')
    buffer.width=w;buffer.height=h
    buffer.getContext('2d').drawImage(c.canvas,0,0)
    c.filter='blur(2.6px)';c.drawImage(buffer,0,0);c.filter='none'
  })
  const horizon=new T.Mesh(new T.CylinderGeometry(18,18,41,96,1,true),
    new T.MeshBasicMaterial({map:sky,side:T.BackSide,transparent:true,depthWrite:false,fog:false}))
  horizon.scale.setScalar(11)
  horizon.renderOrder=-3
  return horizon
}

// Use the mip chain for the halo around lamps and a soft focus when inspecting a product.
export function film(renderer){
  const target=new T.WebGLRenderTarget(1,1,{samples:4,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const size=new T.Vector2(),eye=new T.Camera()
  // Indoors the frame is opaque. Mark just the visible part of one package
  // in its alpha channel after the shelf has written depth. Keep RGB intact.
  const mark=new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.OneFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.ZeroFactor
  })
  const mask=new T.Group()
  mask.renderOrder=100
  const mat=new T.ShaderMaterial({
    uniforms:{picture:{value:target.texture},focus:{value:0},flash:{value:0},outline:{value:0}},
    vertexShader:'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      uniform sampler2D picture;
      uniform float focus,flash,outline;
      varying vec2 v;
      void main(){
        vec4 a=textureLod(picture,v,focus*2.75);
        vec4 b=textureLod(picture,v,3.);
        vec4 c=textureLod(picture,v,5.);
        vec3 glow=max(b.rgb-.49,0.)*.14+max(c.rgb-.25,0.)*.18;
        vec2 p=v-.5;
        vec3 color=a.rgb*(1.-.43*dot(p,p));
        color+=glow*vec3(1.,.85,.71)*(1.-a.rgb*.6)+flash*vec3(.23,.39,.56)*(.24+a.rgb);
        float alpha=clamp(a.a+dot(glow,vec3(.23))+flash*.3,0.,1.);
        if(outline>0.){
          alpha=1.;
          if(b.a<.999){
            // A warm light rim and a dark outer keyline, readable against
            // both the bright shelf boards and the dark drink labels.
            float edge=1.-textureLod(picture,v,outline).a;
            float light=1.-textureLod(picture,v,outline-1.12).a;
            vec3 rim=mix(vec3(.008,.043,.062),vec3(1.,.84,.31),smoothstep(.04,.17,light));
            color=mix(color,rim,smoothstep(.026,.18,edge)*a.a);
            color+=vec3(.054,.033,.008)*(1.-a.a);
          }
        }
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
        gl_FragColor.rgb*=alpha;
      }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  quad.frustumCulled=false
  return (scene,camera,inspect,flash,item)=>{
    renderer.getDrawingBufferSize(size)
    target.setSize(size.x,size.y)
    if(mask.children.length!==(item?.children.length??0)){
      mask.clear()
      for(const part of item?.children??[]){
        const mesh=new T.Mesh(part.geometry,mark)
        mesh.matrixAutoUpdate=false
        mask.add(mesh)
      }
    }
    const alpha=renderer.getClearAlpha()
    if(item){
      // A shop may move or rebuild the same target while it stays under the cursor.
      for(let i=0;i<item.children.length;i++){
        const part=item.children[i],mesh=mask.children[i]
        mesh.geometry=part.geometry
        mesh.matrix.copy(part.matrixWorld)
        mesh.matrixWorldNeedsUpdate=true
      }
      renderer.setClearAlpha(1)
      scene.add(mask)
    }
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    if(item){
      scene.remove(mask)
      renderer.setClearAlpha(alpha)
    }
    mat.uniforms.outline.value=item?T.MathUtils.clamp(2.67+Math.log2(renderer.getPixelRatio()),1.5,3):0
    mat.uniforms.focus.value=inspect?1:0
    mat.uniforms.flash.value=flash
    renderer.render(quad,eye)
  }
}
