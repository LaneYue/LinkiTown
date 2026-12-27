// Narrow fabricated lettering reads on the lintel without a billboard
// rectangle or platform fonts. Drawn as room-scale strips, in one batch.
const GLYPH = {
  A:[[0,0,.5,1],[.5,1,1,0],[.22,.44,.78,.44]],
  C:[[1,1,.17,1],[.17,1,0,.81],[0,.81,0,.19],[0,.19,.17,0],[.17,0,1,0]],
  D:[[0,0,0,1],[0,1,.71,1],[.71,1,1,.77],[1,.77,1,.23],[1,.23,.71,0],[.71,0,0,0]],
  E:[[0,0,0,1],[0,1,1,1],[0,.51,.87,.51],[0,0,1,0]],
  K:[[0,0,0,1],[0,.46,1,1],[.39,.65,1,0]],
  M:[[0,0,0,1],[0,1,.5,.39],[.5,.39,1,1],[1,1,1,0]],
  N:[[0,0,0,1],[0,1,1,0],[1,0,1,1]],
  O:[[.15,0,.85,0],[.85,0,1,.15],[1,.15,1,.85],[1,.85,.85,1],
    [.85,1,.15,1],[.15,1,0,.85],[0,.85,0,.15],[0,.15,.15,0]],
  R:[[0,0,0,1],[0,1,.8,1],[.8,1,1,.8],[1,.8,.8,.57],[.8,.57,0,.57],[.45,.57,1,0]],
  S:[[1,1,.19,1],[.19,1,0,.80],[0,.80,.18,.56],[.18,.56,.81,.44],[.81,.44,1,.19],[1,.19,.80,0],[.80,0,0,0]],
  T:[[0,1,1,1],[.5,1,.5,0]]
}

export function signage(Solid,Light,boxUnit,basic,palette) {
  // Small sign on the right lintel, individual turned-out milky letters.
  function lineText(word,x,y,z,h,w,space,stroke){
    const size=word.length*w+(word.length-1)*space
    let offset=x-size/2
    for(const ch of word){
      for(const [x1,y1,x2,y2] of GLYPH[ch]??[]){
        const X=x1*w+offset,Y=y1*h+y,U=x2*w+offset,V=y2*h+y
        const a=Math.atan2(V-Y,U-X), d=Math.hypot(U-X,V-Y)+stroke*.51
        Light.add(boxUnit,(X+U)/2,(Y+V)/2,z,d,stroke,.008,0xe8e6dc,0,0,a,basic)
      }
      offset+=w+space
    }
  }
  lineText('KATAMEN',2.11,2.782,2.388,.146,.100,.049,.014)
  lineText('RECORDS',2.11,2.666,2.388,.063,.044,.040,.007)
  for(const x of [-2.21,2.15]){
    Solid.box(x,2.976,2.36,.20,.029,.069,palette.steel)
    Light.box(x,2.956,2.396,1.37,.008,.024,0xffdcab,basic)
  }
}

// Slats, drivers and brass edging are folded into the building's static batches.
export function listeningWall(solid, light) {
  solid.box(0,1.91,-5.725,3.24,1.86,.055,0x282322)
  for(let i=-29;i<=29;i++){
    solid.box(i*.054,1.91,-5.679,.034,1.84,.05,
      [0x724932,0x8c5d40,0x634331][Math.abs(i)%3])
  }
  for(const y of [1.005,2.815]){
    solid.box(0,y,-5.635,3.27,.045,.11,0x342b27)
    light.box(0,y+.004,-5.576,3.19,.012,.012,0xffc17a)
  }
  for(const x of [-.998,.998]){
    solid.box(x,1.982,-5.535,.512,.851,.249,0x523324)
    solid.box(x,1.982,-5.405,.48,.822,.018,0x212224)
    for(const [y,r] of [[1.844,.193],[2.212,.083]]){
      for(const [i,c] of [0xb39163,0x171719,0x484440,0x232226,0x141415].entries()){
        solid.cyl(x,y,-5.39+i*.006,r*[1,.955,.83,.74,.32][i],.008,c,Math.PI/2)
      }
      for(let i=0;i<6;i++){
        const t=Math.PI*i/3
        solid.pipe(x+r*.975*Math.cos(t),y+r*.975*Math.sin(t),-5.384,.0038,.007,0x171819,Math.PI/2)
      }
    }
    for(const dx of [-.166,.166]){
      solid.pipe(x+dx,1.606,-5.392,.031,.011,0x635749,Math.PI/2)
      solid.pipe(x+dx,1.606,-5.384,.024,.01,0x0b0b0b,Math.PI/2)
    }
    light.box(x,1.61,-5.39,.043,.011,.005,0xff9c47)
  }
  solid.box(0,1.99,-5.612,1.002,1.002,.104,0x222224)
  solid.box(0,1.99,-5.555,.933,.933,.013,0xe2ca9b)
}
