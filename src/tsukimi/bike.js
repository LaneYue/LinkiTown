// A step-through city bicycle. Local +X points forward, +Z is the drive side.
export function cityBike({T,local,box,rod,cyl,shape,shade,ball,dark,steel,metal,coffee},x,z,a,paint){
  const {PI:pi,sin,cos}=Math
  const rear=-.547,front=.547,axle=.335,bx=-.095,by=.287
  const cream=0xffdfab,amber=0xffac36,silver=0xc4d5ea
  const sides=[-1,1]
  function curve(points,r,color,n=10){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    shape(new T.TubeGeometry(path,n,r,7),0,0,0,1,1,1,color)
  }
  function arc(x,y,z,r,t,color,start=0,end=2*pi,width=1){
    const n=Math.ceil((end-start)*20/pi)
    const g=new T.TorusGeometry(r,t,6,n,end-start)
    if(end-start<2*pi){
      // Cap each partial arc using its original hexagonal end rings.
      const indices=Array.from(g.index.array),stride=n+1
      for(let i=1;i<5;i++){
        indices.push(0,i*stride,(i+1)*stride,n,n+(i+1)*stride,n+i*stride)
      }
      g.setIndex(indices)
    }
    shape(g,x,y,z,1,1,width,color,false,[0,0,start])
  }
  // Finer spokes and basket wires use lighter open tubes. Their cut ends
  // terminate inside the hub, rim or frame rails.
  const wire=new T.CylinderGeometry(1,1,1,5,1,true)
  const up=new T.Vector3(0,1,0),q=new T.Quaternion(),axis=new T.Vector3()
  function strand(x,y,z,X,Y,Z,r,color){
    axis.set(X-x,Y-y,Z-z)
    const length=axis.length()
    q.setFromUnitVectors(up,axis.normalize())
    shape(wire,(x+X)/2,(y+Y)/2,(z+Z)/2,r,length,r,color,false,q)
  }

  local(x,.159,z,a,()=>{
    shade(0,.003,0,2.65,.78,.85)
    const tire=new T.TorusGeometry(.313,.022,8,40)
    for(const X of [rear,front]){
      const back=X===rear,tip=back?.105:.078
      shade(X,.005,0,.48,.147,.95)
      shape(tire,X,axle,0,1,1,1,dark)
      arc(X,axle,0,.289,.01,silver)
      for(const s of sides){
        arc(X,axle,s*.018,.303,.0038,cream)
        rod(X,axle,s*.017,X,axle,s*.026,.036,steel)
        rod(X,axle,s*(tip-.012),X,axle,s*tip,.015,silver)
      }
      rod(X,axle,-.046,X,axle,.046,.024,metal)
      rod(X,axle,-tip,X,axle,tip,.011,steel)
      for(let i=0;i<20;i++){
        const u=i*pi/10,v=u+(i%4<2?1:-1)*.92
        strand(X+.029*cos(v),axle+.029*sin(v),i%2?.022:-.022,
          X+.285*cos(u),axle+.285*sin(u),0,.0026,steel)
      }
      // A continuous rolled mudguard follows the tire with 7 mm clearance.
      arc(X,axle,0,.351,.009,steel,back?-.16:1.13,3.31,3.55)
      for(const s of sides)strand(X,axle,(back?.081:.055)*s,X-.346,axle+.058,.026*s,.005,metal)
    }

    // Twin rear stays wrap around the tire and meet the seat tube and crank shell.
    for(const s of sides){
      curve([[rear,axle,.087*s],[-.465,.326,.083*s],[-.36,.315,.047*s],[bx,by,.036*s]],.012,paint,8)
      curve([[rear,axle,.087*s],[-.328,.632,.051*s],[-.23,.76,.015*s]],.012,paint,6)
      curve([[front,axle,.051*s],[.487,.49,.049*s],[.421,.722,.043*s]],.016,paint,8)
    }
    rod(.421,.722,-.052,.421,.722,.052,.018,metal)
    rod(.421,.722,0,.357,.946,0,.027,paint)
    rod(.414,.746,0,.41,.76,0,.029,silver)
    rod(.36,.936,0,.355,.954,0,.03,silver)
    rod(bx,by,0,-.245,.813,0,.022,paint)
    curve([[bx,by,0],[.087,.36,0],[.235,.607,0],[.409,.767,0]],.026,paint)
    curve([[-.156,.5,0],[.073,.51,0],[.236,.733,0],[.376,.881,0]],.016,paint)
    rod(-.201,.657,0,-.209,.687,0,.023,cream)
    rod(-.239,.792,0,-.247,.82,0,.025,metal)
    rod(-.245,.8,0,-.27,.889,0,.015,steel)
    rod(-.322,.887,0,-.202,.887,0,.014,dark)
    // Continuous upholstery from the broad back to the saddle nose.
    const sections=[[-.395,.92,0,0],[-.374,.919,.069,.033],[-.325,.915,.096,.042],
      [-.27,.911,.098,.037],[-.203,.91,.051,.026],[-.137,.911,.032,.023],[-.111,.912,0,0]]
    const seat=[],faces=[]
    sections.forEach(([x,y,w,h],j)=>{
      for(let k=0;k<14;k++){
        const a=k*pi/7
        seat.push(x,y+h*cos(a),w*sin(a))
        if(j){
          const i=(j-1)*14+k,n=(j-1)*14+(k+1)%14
          if(j>1)faces.push(i,n,i+14)
          if(j<sections.length-1)faces.push(n,n+14,i+14)
        }
      }
    })
    const cushion=new T.BufferGeometry()
    cushion.setAttribute('position',new T.Float32BufferAttribute(seat,3))
    cushion.setIndex(faces)
    cushion.computeVertexNormals()
    shape(cushion,0,0,0,1,1,1,coffee)

    // Rear carrier, reflector and a two-legged parking stand.
    for(const s of sides){
      rod(-.793,.756,s*.074,-.373,.756,s*.074,.008,metal)
      rod(-.373,.756,s*.074,-.233,.774,s*.013,.007,metal)
      for(const u of [-.709,-.445])rod(rear,axle,s*.081,u,.756,s*.074,.007,metal)
      rod(rear,axle,s*.093,-.758,.016,s*.121,.011,metal)
      box(-.758,.009,s*.121,.056,.018,.037,dark)
    }
    rod(-.753,.024,-.121,-.753,.024,.121,.009,metal)
    for(let i=0;i<5;i++)rod(-.793+i*.105,.756,-.074,-.793+i*.105,.756,.074,.007,steel)
    box(-.796,.741,0,.025,.053,.097,dark)
    box(-.811,.741,0,.012,.036,.073,0xff3541)

    // External tangents keep both chain runs in contact with both sprockets.
    const drive=.064,small=.042,large=.098
    const slope=Math.atan2(by-axle,bx-rear)
    const span=Math.acos((small-large)/Math.hypot(bx-rear,by-axle))
    rod(bx,by,-.052,bx,by,.052,.034,metal)
    rod(bx,by,-.094,bx,by,.094,.017,steel)
    rod(rear,axle,drive-.005,rear,axle,drive+.005,small,metal)
    arc(bx,by,drive,.088,.011,steel)
    arc(bx,by,drive,large,.005,dark,slope-span,slope+span)
    arc(rear,axle,drive,small,.005,dark,slope+span,2*pi+slope-span)
    for(let i=0;i<5;i++){
      const u=i*2*pi/5
      rod(bx,by,drive,bx+.088*cos(u),by+.088*sin(u),drive,.01,metal)
    }
    for(const s of sides){
      const angle=slope+s*span
      rod(rear+small*cos(angle),axle+small*sin(angle),drive,
        bx+large*cos(angle),by+large*sin(angle),drive,.005,dark)
      // Opposed cranks, outboard spindles and level tread on each side.
      const X=bx+s*.1,Y=by-s*.13
      rod(bx,by,.086*s,X,Y,.086*s,.014,silver)
      rod(X,Y,.078*s,X,Y,.195*s,.009,steel)
      box(X,Y,.145*s,.087,.024,.096,dark,true)
      for(const end of sides)box(X+.044*end,Y,.145*s,.004,.012,.066,amber)
      for(const t of [-1,0,1])box(X+t*.027,Y+.013,.145*s,.008,.004,.088,metal)
    }

    // Swept bars, brake levers, cable housings and bell.
    rod(.357,.946,0,.322,1.058,0,.014,silver)
    rod(.322,1.058,0,.37,1.073,0,.015,steel)
    rod(.37,1.073,-.054,.37,1.073,.054,.019,metal)
    for(const s of sides){
      curve([[.37,1.073,.046*s],[.361,1.076,.13*s],[.304,1.108,.216*s],[.258,1.109,.245*s]],.012,silver)
      rod(.268,1.109,.239*s,.156,1.107,.275*s,.019,coffee)
      rod(.27,1.109,.238*s,.254,1.109,.245*s,.02,metal)
      curve([[.267,1.109,.24*s],[.268,1.077,.28*s],[.179,1.074,.308*s]],.006,steel,6)
      shape(ball,.179,1.074,.308*s,.008,.008,.008,steel)
      curve([[.268,1.077,.28*s],[.419,1.022,.219*s],[.46,.906,.09*s],[.421,.729,.035*s]],.004,dark)
      curve([[.421,.729,.035*s],[.482,.687,.048*s],[.478,.618,.033*s],[.478,.612,.017*s]],.007,metal,6)
      box(.478,.612,.017*s,.024,.009,.012,dark)
    }
    cyl(.357,1.092,-.132,.012,.036,metal)
    shape(ball,.357,1.119,-.132,.035,.024,.035,silver)

    // Tapered basket fixed to the steering head and both front dropouts.
    const cx=.661
    box(cx,.751,0,.26,.018,.31,metal,true)
    rod(.37,.9,0,.51,.9,0,.012,metal)
    for(const s of sides){
      rod(front,axle,.067*s,.693,.748,.118*s,.008,steel)
      for(const [h,w,d,r] of [[.849,.142,.17,.005],[.996,.16,.194,.009]]){
        rod(cx-w,h,s*d,cx+w,h,s*d,r,dark)
        rod(cx+s*w,h,-d,cx+s*w,h,d,r,dark)
      }
      for(let i=-3;i<=3;i++){
        const t=i/3
        strand(cx+.13*t,.754,.155*s,cx+.16*t,.996,.194*s,.004,steel)
        if(Math.abs(i)<3)strand(cx+.13*s,.754,.155*t,cx+.16*s,.996,.194*t,.004,steel)
      }
    }
    rod(.766,.744,0,.795,.706,0,.011,metal)
    rod(.779,.705,0,.843,.705,0,.039,dark)
    rod(.839,.705,0,.855,.705,0,.033,cream)
  })
}
