import {Group, Vector3} from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {createScope} from '../../core/runtime.js'
import {createAssetPool} from '../assets/index.js'

const instances = new WeakSet()
export const isSharedInstance = node => instances.has(node)

// SkeletonUtils clones bone state and instance buffers, but not the textures,
// materials or geometries owned by the pool.
function detach(instance) {
  instance.removeFromParent()
  const owned = new Set()
  instance.traverse(node => {
    if (node.isInstancedMesh) owned.add(node)
    if (node.skeleton) owned.add(node.skeleton)
  })
  for (const item of owned) item.dispose()
}

export function createScene(id, parent, assets) {
  const scope = createScope(id), root = new Group()
  root.name = id
  parent?.add(root)
  const controller = new AbortController(), {signal} = controller
  const pool = assets ?? createAssetPool()
  const handles = new Map()

  function belongs(node) {
    for (; node; node = node.parent) if (node === root) return true
    return false
  }
  function release(handle) {
    const instance = handles.get(handle)
    if (!handles.delete(handle)) return
    try { if (instance) detach(instance) } finally { handle.release() }
  }
  async function loadModel(key, loader, target = root) {
    if (signal.aborted) return null
    if (!belongs(target)) throw Error('挂载点不属于场景 ' + id)
    const handle = pool.acquire(key, loader)
    handles.set(handle, null)
    try {
      const source = await handle.ready
      if (!source || signal.aborted || !belongs(target)) {
        release(handle)
        return null
      }
      if (!source.isObject3D) throw Error('模型需要 Three.js Object3D ' + key)
      const model = clone(source)
      instances.add(model)
      handles.set(handle, model)
      target.add(model)
      return signal.aborted ? null : model
    } catch (error) {
      release(handle)
      if (!signal.aborted) throw error
      return null
    }
  }
  function dispose() {
    if (signal.aborted) return
    controller.abort()
    // Detach borrowed models before the regular scene tree is destroyed.
    for (const handle of [...handles.keys()].reverse()) {
      try { release(handle) } catch (error) { console.error('移除模型失败', id, error) }
    }
    if (!assets) pool.dispose()
    scope.dispose()
    root.removeFromParent()
  }
  return {
    id, root, signal, loadModel, dispose, onDispose: scope.onDispose,
    localToWorld: point => root.localToWorld(new Vector3().copy(point)),
    worldToLocal: point => root.worldToLocal(new Vector3().copy(point)),
    get closed() { return signal.aborted },
    get pending() { return [...handles.values()].filter(model => !model).length }
  }
}

export function createWorld(parent, {assets} = {}) {
  const pool = assets ?? createAssetPool(), scenes = new Map()
  let closed = false
  function load(id, setup) {
    if (closed) throw Error('世界已卸载')
    if (scenes.has(id)) return scenes.get(id)
    const scene = createScene(id, parent, pool)
    scenes.set(id, scene)
    scene.onDispose(() => scenes.delete(id))
    try {
      const result = setup?.(scene)
      if (typeof result?.then === 'function') {
        Promise.resolve(result).catch(() => {})
        throw Error('请使用同步场景初始化 ' + id)
      }
      return scene
    } catch (error) {
      scene.dispose()
      throw error
    }
  }
  function switchTo(id, setup) {
    // Acquire first so a shared model can survive a scene transition.
    const next = load(id, setup)
    for (const scene of scenes.values()) if (scene !== next) scene.dispose()
    return next
  }
  function dispose() {
    closed = true
    for (const scene of scenes.values()) scene.dispose()
    if (!assets) pool.dispose()
  }
  return {
    assets: pool, load, switchTo, dispose,
    get closed() { return closed },
    unload: id => scenes.get(id)?.dispose(),
    get size() { return scenes.size },
    get pending() { return [...scenes.values()].reduce((sum, scene) => sum + scene.pending, 0) }
  }
}
