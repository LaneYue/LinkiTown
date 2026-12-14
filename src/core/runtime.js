import {createRegistry} from './context.js'

// Check the entire graph before any module acquires resources.
export function startupOrder(modules) {
  const byId = new Map()
  for (const module of modules) {
    if (!module.id) throw Error('模块需要 id')
    if (byId.has(module.id)) throw Error('重复的模块 ID ' + module.id)
    byId.set(module.id, module)
  }
  const visiting = new Set(), ordered = new Set()
  function visit(id) {
    const module = byId.get(id)
    if (!module) throw Error('缺少依赖 ' + id)
    if (ordered.has(module)) return
    if (visiting.has(id)) throw Error('循环依赖 ' + [...visiting, id].join(' → '))
    visiting.add(id)
    for (const dependency of module.requires ?? []) visit(dependency)
    visiting.delete(id)
    ordered.add(module)
  }
  for (const id of byId.keys()) visit(id)
  return ordered
}

export function createScope(id) {
  const cleanups = []
  let closed = false
  function onDispose(cleanup) {
    if (closed) throw Error(id + ' 已卸载')
    if (typeof cleanup !== 'function') throw Error(id + ' 需要清理函数')
    cleanups.push(cleanup)
  }
  function dispose() {
    if (closed) return
    closed = true
    for (const cleanup of cleanups.reverse()) {
      try { cleanup() } catch (error) { console.error('释放资源失败', id, error) }
    }
    cleanups.length = 0
  }
  return {id, onDispose, dispose, get closed() { return closed }}
}

export function createRuntime(modules) {
  const active = new Map()
  const registry = createRegistry()
  const ordered = startupOrder(modules)
  for (const module of ordered) {
    if (typeof module.setup !== 'function') throw Error(module.id + ' 缺少 setup')
  }

  // Stop dependents before releasing the service they use.
  function stop(id) {
    const stopped = new Set([id])
    for (const [key, entry] of active) {
      if (id === undefined || entry.requires.some(dep => stopped.has(dep))) stopped.add(key)
    }
    for (const [key, entry] of [...active].reverse()) {
      if (!stopped.has(key)) continue
      active.delete(key)
      entry.scope.dispose()
    }
  }

  for (const module of ordered) {
    const {id, requires = []} = module
    const scope = createScope(id)
    try {
      const missing = requires.find(dep => !active.has(dep))
      if (missing) throw Error('依赖未启动 ' + missing)
      const hooks = module.setup(registry.connect(scope, requires)) ?? {}
      if (typeof hooks.then === 'function') {
        Promise.resolve(hooks).catch(error => console.error('异步模块初始化失败', id, error))
        throw Error('setup 必须同步返回')
      }
      if (typeof hooks !== 'object' ||
          (hooks.update !== undefined && typeof hooks.update !== 'function')) {
        throw Error('setup 应同步返回更新和清理回调')
      }
      if (hooks.dispose !== undefined) scope.onDispose(hooks.dispose)
      active.set(id, {scope, requires, update: hooks.update})
    } catch (error) {
      scope.dispose()
      if (module.optional) {
        console.error('扩展启动失败', id, error)
        continue
      }
      stop()
      throw Error('启动模块失败 ' + id, {cause: error})
    }
  }

  function update(frame) {
    for (const [id, entry] of active) {
      try {
        const result = entry.update?.(frame)
        if (typeof result?.then === 'function') {
          Promise.resolve(result).catch(error => console.error('异步帧更新失败', id, error))
          throw Error('update 必须同步返回')
        }
      } catch (error) {
        console.error('模块暂停运行', id, error)
        stop(id)
      }
    }
  }
  return {update, dispose: () => stop()}
}
