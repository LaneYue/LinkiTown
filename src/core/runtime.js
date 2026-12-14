import {createRegistry} from './context.js'

// Check the entire graph before any module acquires resources.
function startupOrder(modules) {
  const byId = new Map()
  for (const module of modules) {
    if (!module.id || typeof module.setup !== 'function') throw Error('模块需要 id 和 setup')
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

  for (const module of startupOrder(modules)) {
    const {id, requires = []} = module
    const scope = createScope(id)
    try {
      const hooks = module.setup(registry.connect(scope, requires)) ?? {}
      if (typeof hooks !== 'object' || hooks.then ||
          (hooks.update !== undefined && typeof hooks.update !== 'function')) {
        throw Error('setup 应同步返回更新和清理回调')
      }
      if (hooks.dispose !== undefined) scope.onDispose(hooks.dispose)
      active.set(id, {scope, requires, update: hooks.update})
    } catch (error) {
      scope.dispose()
      stop()
      throw Error('启动模块失败 ' + id, {cause: error})
    }
  }

  function update(frame) {
    for (const [id, entry] of active) {
      try { entry.update?.(frame) } catch (error) {
        console.error('模块暂停运行', id, error)
        stop(id)
      }
    }
  }
  return {update, dispose: () => stop()}
}
