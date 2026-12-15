// The browser backend commits one string per record. A failed setItem leaves
// the old value intact, including when a migration and a change run together.
export function createMemoryBackend(){
  const data=new Map()
  return {
    getItem:key=>data.get(key)??null,
    setItem(key,value){data.set(key,value)}
  }
}

const session=createMemoryBackend()
function defaultBackend(){
  try{return globalThis.localStorage??session}
  catch{return session}
}

// Share queues between every profile handle using this backend. Browsers
// with Web Locks also serialize readers and writers in other tabs.
const queues=new WeakMap()
function exclusive(backend,name,task){
  if(backend!==session && backend===defaultBackend() && globalThis.navigator?.locks){
    return navigator.locks.request(name,task)
  }
  if(!queues.has(backend))queues.set(backend,new Map())
  const pending=queues.get(backend)
  const previous=pending.get(name)??Promise.resolve()
  const current=previous.then(task,task).finally(()=>{
    if(pending.get(name)===current)pending.delete(name)
  })
  pending.set(name,current)
  return current
}

function validVersion(value){
  return Number.isSafeInteger(value) && value>=1
}

// Reject lossy JSON conversions such as NaN -> null or omitted properties.
function checkData(value,parents=new Set()){
  if(value===null || typeof value==='boolean' || typeof value==='string' || Number.isFinite(value))return
  if(typeof value!=='object' || parents.has(value))throw TypeError('存档只接受无循环引用的 JSON 数据')
  const array=Array.isArray(value)
  if(!array && ![Object.prototype,null].includes(Object.getPrototypeOf(value))){
    throw TypeError('存档对象须为普通 JSON 对象或数组')
  }
  parents.add(value)
  const keys=Object.keys(value)
  if(Reflect.ownKeys(value).length!==keys.length+(array?1:0) || (array && keys.length!==value.length)){
    throw TypeError('存档不支持隐藏属性、Symbol 或稀疏数组')
  }
  for(const [i,key] of keys.entries()){
    const field=Object.getOwnPropertyDescriptor(value,key)
    if(!Object.hasOwn(field,'value') || (array && String(i)!==key))throw TypeError('存档属性必须为 JSON 数据')
    checkData(field.value,parents)
  }
  parents.delete(value)
}

function sync(value){
  if(typeof value?.then==='function'){
    Promise.resolve(value).catch(()=>{}) // Consume a rejected async callback as well.
    throw TypeError('存档迁移、事务回调和 result 必须同步')
  }
  return value
}

export function createStorage({profile='default',backend=defaultBackend(),migrations={}}={}){
  if(typeof profile!=='string' || !profile.trim())throw TypeError('档案 ID 不能为空')
  if(typeof backend?.getItem!=='function' || typeof backend?.setItem!=='function'){
    throw TypeError('存档后端需要 getItem 和 setItem')
  }
  const recordName=key=>'linkitown:'+JSON.stringify([profile,key])
  function onChange(key,notify){
    const name=recordName(key)
    function changed(event){
      if(event.storageArea===backend && (event.key===name || event.key===null))notify()
    }
    globalThis.addEventListener?.('storage',changed)
    return ()=>globalThis.removeEventListener?.('storage',changed)
  }
  async function access(key,version,change,steps){
    if(typeof key!=='string' || !key.trim() || !validVersion(version))throw TypeError('需要非空存档键及正整数版本')
    const name=recordName(key)
    return exclusive(backend,name,async()=>{
      const raw=await backend.getItem(name)
      const saved=raw==null?undefined:JSON.parse(raw)
      if(raw!=null && (!validVersion(saved?.version) || !Object.hasOwn(saved,'data'))){
        throw Error(key+' 的存档记录损坏')
      }
      if(saved?.version>version)throw Error(key+' 已有更新版本 v'+saved.version+'，拒绝降级')
      let data=saved?.data
      if(saved)checkData(data)
      for(let from=saved?.version??version;from<version;from++){
        const migrate=steps?.get(from)??migrations[key]?.[from]
        if(typeof migrate!=='function')throw Error(key+' 缺少从 v'+from+' 到 v'+(from+1)+' 的迁移')
        data=sync(migrate(data))
        checkData(data)
      }
      if(!change && (!saved || saved.version===version))return data
      let result=data
      if(change){
        const next=sync(change(data))
        if(!next || !Object.hasOwn(next,'data') || !Object.hasOwn(next,'result')){
          throw TypeError('事务回调必须返回 {data, result}')
        }
        data=next.data
        result=sync(next.result)
        checkData(data)
      }
      await backend.setItem(name,JSON.stringify({version,data}))
      return result
    })
  }
  return {
    profile,onChange,
    read(key,version,steps){return access(key,version,undefined,steps)},
    async transact(key,version,change,steps){
      if(typeof change!=='function')throw TypeError('事务需要同步回调')
      return access(key,version,change,steps)
    }
  }
}
