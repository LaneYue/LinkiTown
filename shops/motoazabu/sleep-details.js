// Static pieces share the house's existing close-distance material batches and
// vertex bake. No one-mesh-per-stitch or one-draw-per-book when seen from town.
export const BEDS = [
  {id:'master',name:'主卧',x:14.87,z:-1.478,y:.11,w:2.03,eye:[14.67,.987,-2.05],look:[12.62,1.84,-.63],runner:0x869387},
  {id:'west',name:'西卧',x:-4.48,z:-1.454,y:3.30,w:1.44,eye:[-4.45,4.11,-2.01],look:[-3.9,5.15,.73],runner:0x878ba0},
  {id:'bay',name:'弧窗卧室',x:6.22,z:-1.004,y:3.30,w:1.76,eye:[6.13,4.13,-1.65],look:[5.05,5.26,1.86],runner:0xb08a73},
]
export const BEDROOM_DEFAULTS = {masterRightLit:true,westBedLit:true,bayBedLit:true,westDeskLit:true,masterDrapes:true,westDrapes:true,bayDrapes:true}
export const BOOK_COLORS=[0x364f53,0xa77a51,0xe7d8b1,0x7b4543,0x9ea58e,0x394260,0xc09978,0x66554c,0xe2dbcc]

export function sleepDetails({b,beam,cyl,round,grid,lathe,tube}){
  const timber=0xa27d59, brass=0xaf935c
  for(const {x,y,z,w,id,runner} of BEDS){
    for(const sx of [-1,1])for(const sz of [-1,1])
      beam([x+sx*(w*.5-.115),y-.002,z+sz*.91],[x+sx*(w*.5-.095),y+.163,z+sz*.95],.035,0x765838,'wood',.044,8)
    // Mattress piping turns around rounded corners, not four intersecting lines.
    for(const yy of [.25,.412]){
      const pts=[],r=.087
      for(let k=0;k<4;k++)for(let j=0;j<=5;j++){
        const a=k*Math.PI/2+j*Math.PI/10
        pts.push([x+(k===0||k===3?1:-1)*(w/2-r)+r*Math.cos(a),y+yy,z+(k<2?1:-1)*(1.019-r)+r*Math.sin(a)])
      }
      tube(pts,.0052,0xd6c6ad,'cloth',50,true)
    }
    // Small, individually cut selvedges follow the original blanket's crown.
    for(let j=0;j<2;j++)grid(27,2,(u,v)=>{
      const q=2*u-1,d=Math.abs(q)**15,t=.39+j*.36+v*.011
      return [x+q*(w/2+.077)-q*d*.021,y+.573-d*.301+.014*Math.sin(q*19+(t-.364)/.443)+.007*Math.cos(q*7+8*(t-.364)/.443),z+t+.017*Math.sin(q*5)]
    },id==='west'?0xc3b5b3:0xe0d0ac,'cloth')
    for(let j=0;j<13;j++){
      const offset=(j-6)*w*.068
      tube([[x+offset,y+.564+.011*Math.sin(j*2.31),z+.809],[x+offset+.005,y+.556+.011*Math.sin(j*2.31),z+.836],
        [x+offset+.004,y+.549+.008*Math.sin(j*2.31),z+.856]],.0023,runner,'cloth',4)
    }
    if(id==='west'){
      round(x,y+.615,z-1.078,w+.15,.91,.095,.039,0x99775b,'wood')
      for(let j=0;j<8;j++)b(x-.65+j*.188,y+.65,z-1.023,.009,.68,.012,0xb29475,0,'wood')
    }
    if(id!=='master'){
      // Only the foot runner extends into the usable aisle.
      round(x,y+.005,z+.96,w+.19,.012,.45,.005,0xbda88e,'rug')
      for(const s of [-1,1])b(x,y+.013,z+.96+s*.171,w+.11,.002,.018,runner,0,'cloth')
    }
  }
  // West desk against the street-facing wall. Wooden tray, brass pencil cup
  // with visible interior, bent-wire clip and pencil tips; do not trap its approach.
  round(-3.50,4.094,.48,.41,.024,.235,.01,0x6a5141,'wood',-.07)
  lathe(-3.49,4.108,.52,[[.001,0],[.047,.001],[.052,.143],[.046,.145],[.039,.012],[0,.012]],0xab926c,'metal',20)
  for(let j=0;j<5;j++){
    const x=-3.49+.031*Math.cos(j*2.4),z=.52+.032*Math.sin(j*2.4),h=.22+j*.009
    beam([x,4.135,z],[x+.009*Math.cos(j),4.113+h,z+.012*Math.sin(j)],.0045,BOOK_COLORS[j],'wood',.004,6)
    beam([x+.009*Math.cos(j),4.113+h,z+.012*Math.sin(j)],[x+.011*Math.cos(j),4.136+h,z+.014*Math.sin(j)],.004,0xaf895e,'wood',.0008,6)
  }
  tube([[-3.65,4.112,.447],[-3.681,4.113,.44],[-3.683,4.115,.48],[-3.648,4.112,.48],[-3.648,4.112,.456]],.0019,brass,'metal',9)
  // East-partition shelving: the original shelf floated above the bed. Spines
  // now face the real 1m-wide foot aisle. A breathing gap breaks up each row.
  for(let row=0;row<4;row++){
    const base=4.18+row*.309
    b(-2.38,base-.022,-.60,.316,.044,1.56,timber,0,'wood')
    for(const z of [-1.27,.07])b(-2.287,base-.082,z,.264,.09,.028,0x695e4d,0,'metal')
    let z=-1.27
    for(let j=0;j<14;j++){
      if(j===8&&row%2===0)z+=.102
      const t=.033+((j*7+row*3)%6)*.007,h=.173+((j*3+row*5)%9)*.010,d=.139+((j+row)%4)*.014
      if(z+t>.104)break
      const c=BOOK_COLORS[(row*5+j*2)%BOOK_COLORS.length]
      b(-2.43,base+h/2,z+t/2,d,h,t,c,0,'cloth')
      b(-2.43-d/2-.001,base+h*.69,z+t/2,.004,.012,t*.76,0xdcc9aa,0,'cloth')
      if(j%3===0){
        for(let i=0;i<3;i++)b(-2.43-d/2-.001,base+h*.38-i*.012,z+t/2,.004,.006,t*(.68-i*.09),0xc1b495)
      }
      z+=t+.004
    }
    b(-2.435,base+.078,z+.009,.142,.156,.009,0x666952,0,'metal')
    b(-2.435,base+.005,z-.042,.142,.008,.104,0x666952,0,'metal')
    if(row===2)lathe(-2.45,base,.06,[[0,0],[.042,0],[.054,.063],[.032,.098],[.022,.100]],0xa37361,'ceramic',14)
  }
}
