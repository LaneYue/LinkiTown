# 场景和共享资源

## 加载与切换

城镇用 `createWorld(parent)` 维护多个同时可见的场景。每个场景都有独立的 `THREE.Group`、取消信号和清理作用域。下例在两个街区的切换期间复用同一份模型。

```js
import {createWorld} from './src/runtime/world/index.js'

const world = createWorld(townRoot)
function setup(scene) {
  scene.onDispose(() => stopAnimations(scene.id))
  scene.loadModel('town:lamp', loadLamp).then(lamp => {
    if (lamp) lamp.position.set(1, 0, 2)
  }).catch(console.error)
}
world.load('street:west', setup)
world.switchTo('street:east', setup)
world.dispose()
```

- `load(id, setup?)` 同步挂载。重复传同一 ID 会返回已有场景。异步工作由 `loadModel` 跟踪，初始化函数本身应同步返回。
- `switchTo(id, setup?)` 先挂新场景，再卸载其他场景。初始化抛错时保留原场景。需要多地块同时可见时用 `load` 和 `unload(id)`。
- `createScene(id, parent, world.assets)` 用相同的资源池创建独立子作用域。由调用方负责对子作用域调用 `dispose()`，可注册到上层的 `onDispose`。它的根节点可使用已有铺位的局部变换。`localToWorld(point)` 与 `worldToLocal(point)` 均返回新向量，单位为米。
- `scene.pending` 统计尚未完成挂载的请求数。`world.pending` 合计直接注册的场景，`world.assets.pending` 按整个共享池中正在加载的键去重统计。

## 资源所有权

`scene.loadModel(key, loader, parent = scene.root)` 接收返回 Three.js Object3D 的加载函数，支持异步结果。解码 glTF 时向它返回 `gltf.scene`。每次得到独立的模型层级和骨骼，可以调整实例姿态。几何、材质和贴图由池共享，只读使用。不要自行销毁共享资源或把模型重新挂到别处。

挂载点必须属于当前场景。卸载会先移走已借用的模型，再逆序执行 `onDispose`。普通的自建对象、监听或计时器由场景调用方清理。取消或挂载点已移除时，模型请求返回 `null`。加载失败会拒绝 Promise，后续可重试。场景自己的任务可订阅 `scene.signal`。

同一个键只调用第一个加载函数，应为同一种内容使用稳定的带前缀键。加载函数接收共享请求的 `AbortSignal`，最后一份借用取消时才中止它。无法中止的解码器在迟到时也会释放结果。直接使用 `pool.acquire(key, loader, dispose?)` 时，等 `handle.ready` 完成后可用其结果，在不再使用时调用 `handle.release()`。重复释放安全。指定自定义回收函数后，由它负责整个值的释放。
