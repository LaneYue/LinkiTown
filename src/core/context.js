// One registry per world. Public names use the module ID as a namespace.
export function createRegistry() {
  const components = new Map(), entities = new Map()
  const services = new Map(), handlers = new Map(), listeners = new Map()

  function connect(scope, requires) {
    const {id, onDispose} = scope
    const ownedEntities = new Set(), subscriptions = new Set()
    onDispose(() => {
      for (const entityId of ownedEntities) entities.delete(entityId)
      for (const unsubscribe of subscriptions) unsubscribe()
      ownedEntities.clear()
    })
    function checkLive() {
      if (scope.closed) throw Error(id + ' 已卸载')
    }
    function localKey(name) {
      checkLive()
      if (typeof name !== 'string' || !/^[a-zA-Z][\w-]*$/.test(name)) throw Error('无效的本地名称 ' + name)
      return id + ':' + name
    }
    function register(table, name, value) {
      const key = localKey(name)
      if (table.has(key)) throw Error('重复注册 ' + key)
      table.set(key, value)
      onDispose(() => table.delete(key))
      return key
    }
    function requireProvider(owner) {
      if (owner !== id && !requires.includes(owner)) throw Error(id + ' 未声明依赖 ' + owner)
    }

    function create(name, values) {
      const entityId = localKey(name)
      if (entities.has(entityId)) throw Error('实体已存在 ' + entityId)
      const data = {}
      for (const [key, overrides] of Object.entries(values)) {
        const spec = components.get(key)
        if (!spec) throw Error('未知组件 ' + key)
        requireProvider(spec.owner)
        data[key] = structuredClone({...spec.defaults, ...overrides})
      }
      ownedEntities.add(entityId)
      entities.set(entityId, {owner: id, data})
      return entityId
    }
    function query(...keys) {
      checkLive()
      const matches = []
      for (const [entityId, entity] of entities) {
        if (keys.every(key => Object.hasOwn(entity.data, key))) {
          matches.push({id: entityId, components: structuredClone(entity.data)})
        }
      }
      return matches
    }
    function patch(entityId, key, changes) {
      checkLive()
      const entity = entities.get(entityId)
      if (!entity || !Object.hasOwn(entity.data, key)) throw Error('缺少组件 ' + key)
      if (entity.owner !== id && components.get(key).owner !== id) throw Error('无权修改 ' + key)
      entity.data[key] = structuredClone({...entity.data[key], ...changes})
    }
    function destroy(entityId) {
      checkLive()
      if (entities.get(entityId)?.owner !== id) throw Error('无权销毁 ' + entityId)
      ownedEntities.delete(entityId)
      entities.delete(entityId)
    }

    function on(key, listener) {
      checkLive()
      const subscribers = listeners.get(key) ?? new Set()
      listeners.set(key, subscribers)
      const callback = data => listener(data)
      subscribers.add(callback)
      function unsubscribe() {
        if (!subscriptions.delete(unsubscribe)) return
        subscribers.delete(callback)
        if (!subscribers.size) listeners.delete(key)
      }
      subscriptions.add(unsubscribe)
      return unsubscribe
    }
    function emit(name, data) {
      const key = localKey(name)
      const subscribers = listeners.get(key)
      if (!subscribers) return
      const report = error => console.error('事件监听失败', key, error)
      for (const listener of [...subscribers]) {
        if (!subscribers.has(listener)) continue
        try { Promise.resolve(listener(structuredClone(data))).catch(report) }
        catch (error) { report(error) }
      }
    }
    async function execute(key, payload) {
      checkLive()
      const handler = handlers.get(key)
      if (!handler) throw Error('未知命令 ' + key)
      return structuredClone(await handler(structuredClone(payload), {source: id}))
    }
    function get(key, version) {
      checkLive()
      const service = services.get(key)
      if (!service || service.version !== version) throw Error('服务不可用 ' + key + ' v' + version)
      requireProvider(service.owner)
      return service.bind ? service.bind({id, onDispose, checkLive}) : service.api
    }

    return Object.freeze({
      id, onDispose,
      components: {define: (name, defaults) => register(components, name, {owner: id, defaults: structuredClone(defaults)})},
      entities: {create, query, patch, destroy},
      commands: {handle: (name, handler) => register(handlers, name, handler), execute},
      events: {on, emit},
      services: {
        provide: (name, version, api) => register(services, name, {owner: id, version, api}),
        provideScoped: (name, version, bind) => register(services, name, {owner: id, version, bind}),
        get
      }
    })
  }
  return {connect}
}
