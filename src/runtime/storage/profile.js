import {createStorage} from './index.js'

// Only the original profile uses the three pre-versioning keys. In particular
// a new player must never inherit another player's visits or greetings.
export function createProfile(profile='default',backend){
  profile=profile?.trim() || 'default'
  if(!backend){
    try{backend=globalThis.localStorage}catch{}
  }
  const storage=createStorage({profile,backend})
  const prefix=profile==='default'?'tsukimi.':'linkitown:visits:'+JSON.stringify(profile)+':'
  const history={visits:0,star:false,metChisa:false}
  try{
    history.visits=Number(backend?.getItem(prefix+'visits'))||0
    history.star=backend?.getItem(prefix+'candy')==='yes'
    history.metChisa=backend?.getItem(prefix+'chisa')==='yes'
  }catch{}
  function remember({visits,star,metChisa}){
    // Preserve the original synchronous, session-only fallback for blocked storage.
    try{
      backend?.setItem(prefix+'visits',String(visits))
      if(star)backend?.setItem(prefix+'candy','yes')
      if(metChisa)backend?.setItem(prefix+'chisa','yes')
    }catch{}
  }
  return {storage,history,remember}
}

export function shopStorage(storage,id){
  // Keep callbacks local to this mount so unloading never retains a shop.
  const migrations=new Map()
  function scoped(key){
    if(typeof key!=='string' || !key.trim())throw TypeError('店铺存档键不能为空')
    return 'shops:'+JSON.stringify([id,key])
  }
  return Object.freeze({
    profile:storage.profile,
    registerMigration(key,from,migrate){
      const name=scoped(key)
      if(!Number.isSafeInteger(from) || from<1 || typeof migrate!=='function'){
        throw TypeError('迁移需要正整数来源版本和同步函数')
      }
      if(!migrations.has(name))migrations.set(name,new Map())
      migrations.get(name).set(from,migrate)
    },
    async read(key,version){
      const name=scoped(key)
      return storage.read(name,version,migrations.get(name))
    },
    async transact(key,version,change){
      const name=scoped(key)
      return storage.transact(name,version,change,migrations.get(name))
    }
  })
}
