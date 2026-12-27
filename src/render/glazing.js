// Droplets live in pane coordinates so a sliding sash carries its own beads.
// Derivative filtering suppresses subpixel specks in distant windows and mirrors.
export const paneGLSL=`
  vec4 windowLayer(vec2 p,vec3 n,vec3 view,float day,float wet,float rain){
    vec3 r=reflect(-view,n);
    float edge=pow(1.-clamp(abs(dot(n,view)),0.,1.),3.);
    float sky=smoothstep(-.13,.45,r.y);
    float band=exp(-abs(r.y+.16*r.x-.23)*21.);
    vec3 horizon=mix(vec3(.095,.17,.35),vec3(.65,.8,.96),day);
    vec3 col=horizon*(.14+.74*sky+.36*band);
    float coverage=.028+.15*edge+.067*sky+.045*band;
    vec2 grid=p*vec2(18.,8.);
    // Offset each column independently so that beads never form rows.
    grid.y+=13.7*fract(sin(floor(grid.x)*17.27)*496.31);
    vec3 salt=fract(floor(grid).xyx*vec3(.1031,.103,.0973));
    salt+=dot(salt,salt.zyx+31.32);
    vec3 seed=fract((salt.xxy+salt.yzz)*salt.zyx);
    vec2 q=(fract(grid)-.5-(seed.xy-.5)*vec2(.69,.65))*vec2(1.,1.63);
    float width=clamp(fwidth(p.x)*18.+fwidth(p.y)*8.,.018,.6);
    float d=length(q),size=.031+.097*seed.z*seed.z;
    float bead=1.-smoothstep(size-.38*width,size+.48*width,d);
    float streak=exp(-abs(q.x)*36.)*smoothstep(.0,.18,q.y)*(1.-smoothstep(.19,.42,q.y));
    float density=smoothstep(.17,.64,fract(seed.x*12.2+seed.y*5.17)+.19*sin(p.x*7.8+p.y*3.5));
    float mask=(.36*wet+.64*rain)*(1.-smoothstep(.16,.49,width))*density;
    float drop=mask*clamp(bead+.57*streak*seed.z,0.,1.);
    vec2 spec=q+size*vec2(.24,-.38);
    float glint=exp(-dot(spec,spec)*468.);
    return vec4(col+drop*vec3(.74,.9,1.)*(.19+1.26*glint),coverage+.46*drop);
  }
`
