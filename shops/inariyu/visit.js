// The pass is local to this visit. Only the two clearly priced bottles use
// the town checkout. Nothing about the visitor's chosen side is persisted.
export function visit(s){
  const {ctx,tick}=s
  const fresh=()=>({shoes:false,pass:false,side:0,washed:false,wet:false,baths:[],key:'',seat:''})
  const trip=fresh()
  const say=ctx.say
  // Aiming through an open door is possible. Never relock a door with
  // the visitor still standing on the other side of the threshold.
  let px=0,pz=3
  function inEntry(){return Math.abs(px)<2.04&&pz>-.153&&pz<1.69}
  function finish(){
    Object.assign(trip,fresh())
  }
  function shoes(key){
    if(!inEntry())return say('请先走进门帘内的玄关，再取放鞋子。')
    if(trip.side)return say('请先回更衣柜取衣，再来拿鞋。')
    if(trip.shoes){
      if(trip.key!==key)return say('你的下足札是 '+trip.key+' 号，去对应的鞋柜取鞋。')
      const done=trip.baths.length>0
      finish()
      say(done?'交还木札，穿好鞋。おやすみなさい，回去路上小心雨。':'木札插回锁里，取回了鞋。')
    }else{
      trip.shoes=true
      trip.key=key
      say('收好了鞋，带上 '+key+' 号木札。点正中番台的入浴券，换领小毛巾。')
    }
  }
  function reception(){
    if(!trip.shoes)return say('欢迎来稲荷湯。请先点左右任一排木鞋柜，脱鞋取下足札。')
    if(trip.pass)return say(trip.baths.length?'请把毛巾放回篮里，再用 '+trip.key+' 号木札取鞋。':'入浴券已盖章。左边女汤，右边男汤，走到门前即可。')
    trip.pass=true
    say('用招待券抵了入浴费，领到一条小毛巾。左女汤，右男汤。进门点白色更衣柜。')
  }
  function change(side){
    if(side*px<=.06||pz>-.642||pz< -1.638){
      say('请走到更衣室里面，在白柜前换衣。')
      return
    }
    if(!trip.pass)return reception()
    if(trip.side){
      if(trip.side!==side)return
      trip.side=0
      trip.washed=false
      trip.wet=false
      say(trip.baths.length?'换好衣服了。可以去窗边纳凉，或在牛乳柜选一瓶冷饮。':'已取回衣物。想继续泡澡可以再点柜门。')
    }else{
      trip.side=side
      say('衣服锁好，钥匙套在手腕上。沿柜子向'+(side>0?'右':'左')+'，从蓝色磨砂门进浴室。')
    }
  }
  function seat(id,at,look,message){
    if(!ctx.rest){say(message);return true}
    const seated=ctx.resting
    if(!ctx.rest(at,look)){
      trip.seat=''
      say(seated?'已起身。':'再靠近一些，站到正前方试试。')
      return false
    }
    trip.seat=id
    say(message+'　移动或按 Q 起身。')
    return true
  }
  function wash(side,id,at,look){
    if(pz> -2.13)return say('请先走过脚垫，进入浴室。')
    if(trip.side!==side)return say('进入浴场前请先在白色柜子更衣。')
    if(!seat(id,at,look,'坐下，木桶舀水掛け湯。冲净泡沫，毛巾留在池外。'))return
    trip.washed=trip.wet=true
    return true
  }
  function immerse(side,id,name,eye,look){
    if(trip.side!==side)return say('把衣服放入更衣柜后再来。')
    if(!trip.washed)return say('请先在洗身位坐下，点木桶或淋浴，把身体冲洗干净。')
    if(!seat(id,eye,look,name+'。小毛巾放在池边。'))return
    trip.wet=true
    if(!trip.baths.includes(id))trip.baths.push(id)
    return true
  }
  let lastInside=false,wasBath=false,inLobby=false
  tick(({player,inside,resting})=>{
    px=player?.x??0
    pz=player?.z??3
    if(!resting)trip.seat=''
    if(!inside){
      if(lastInside&&(!player||player.z>1.65))finish()
      lastInside=wasBath=inLobby=false
      return
    }
    const bath=player.z< -1.95
    const lobby=player.z>-.39&&Math.abs(player.x)<2.08
    if(!lastInside)say('いらっしゃい。先点两侧的木鞋柜，再到正中番台换入浴券。')
    else if(lobby&&!inLobby&&trip.shoes&&!trip.side)say('下足札 '+trip.key+' 号。点鞋柜取鞋，毛巾留在番台。')
    else if(!lobby&&inLobby&&trip.pass&&!trip.side)say('请点面前的白色更衣柜。柜门上挂着彩色钥匙。')
    else if(bath&&!wasBath)say('请先点洗身位的木桶或花洒。冲洗后，点水面入浴。')
    else if(!bath&&wasBath&&trip.wet){
      trip.wet=false
      say('用小毛巾擦干身子，踩过吸水脚垫。回白色更衣柜取衣，或坐下吹吹风。')
    }
    lastInside=true;wasBath=bath;inLobby=lobby
  })
  return {trip,shoes,reception,change,wash,immerse,seat}
}
