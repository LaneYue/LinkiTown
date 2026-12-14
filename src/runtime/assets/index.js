// The key deduplicates loads. A second level of accounting is needed because
// two different models can also point at the same material, map or geometry.
function resources(value) {
  if (!value?.isObject3D) return new Set([value])
  const items = new Set()
  value.traverse(node => {
    if (node.isInstancedMesh) items.add(node)
    if (node.skeleton) items.add(node.skeleton)
    if (node.geometry) items.add(node.geometry)
    for (const material of [node.material].flat()) {
      if (!material || items.has(material)) continue
      items.add(material)
      for (const slot of Object.values(material)) if (slot?.isTexture) items.add(slot)
      for (const uniform of Object.values(material.uniforms ?? {})) {
        for (const item of [uniform?.value].flat()) if (item?.isTexture) items.add(item)
      }
    }
  })
  return items
}

export function createAssetPool() {
  const entries = new Map(), references = new Map()
  let closed = false

  function retain(value, dispose) {
    const items = dispose ? new Set([value]) : resources(value)
    for (const item of items) references.set(item, (references.get(item) ?? 0) + 1)
    return () => {
      for (const item of items) {
        const remaining = references.get(item) - 1
        if (remaining) {
          references.set(item, remaining)
          continue
        }
        references.delete(item)
        try {
          if (dispose) dispose(item)
          else item?.dispose?.()
        } catch (error) { console.error('释放共享资源失败', error) }
      }
    }
  }

  async function load(entry, loader, dispose) {
    try {
      const value = await loader(entry.controller.signal)
      if (value == null) throw Error('资源内容为空 ' + entry.key)
      const free = retain(value, dispose)
      // Decoders may finish even after abort(). A newer load for this key
      // must never be replaced or evicted by the previous generation.
      if (!entry.leases.size) { free(); return }
      entry.value = value
      entry.free = free
      for (const lease of entry.leases) lease.resolve(value)
    } catch (error) {
      if (entries.get(entry.key) === entry) entries.delete(entry.key)
      for (const lease of entry.leases) lease.reject(error)
      entry.leases.clear()
    }
  }

  function acquire(key, loader, dispose) {
    if (closed) throw Error('资源池已关闭')
    if (typeof key !== 'string' || !key.trim() || typeof loader !== 'function' ||
        (dispose !== undefined && typeof dispose !== 'function')) throw Error('无效的资源请求')
    let entry = entries.get(key)
    if (!entry) {
      entry = {key, controller: new AbortController(), leases: new Set()}
      entries.set(key, entry)
    }
    const lease = {}
    const ready = new Promise((resolve, reject) => Object.assign(lease, {resolve, reject}))
    lease.release = () => {
      if (!entry.leases.delete(lease)) return
      lease.resolve(null)
      if (entry.leases.size) return
      entries.delete(key)
      if (entry.free) entry.free()
      else entry.controller.abort()
    }
    entry.leases.add(lease)
    if (entry.free) lease.resolve(entry.value)
    else if (entry.leases.size === 1) load(entry, loader, dispose)
    return {ready, release: lease.release}
  }

  function dispose() {
    closed = true
    for (const entry of entries.values()) for (const lease of entry.leases) lease.release()
  }

  return {
    acquire, dispose,
    refs: key => entries.get(key)?.leases.size ?? 0,
    get size() { return entries.size },
    get pending() { return [...entries.values()].filter(entry => !entry.free).length }
  }
}
