# 物理、步行与输入

## 在城镇中体验

运行 `npm run build:town`，打开 `dist/index.html`。Rapier 的 WASM、代码和许可证随页面一起打包。`src/start.js` 等待一次 `initPhysics()`，再启动城镇的渲染循环。

- 在空中用方向键或 WASD 平移，空格上升、Shift 下降。左拖转向，右拖平移，滚轮调整距离。点店名可快速定位，方向键可以随时接管镜头。
- 双击画面或按 V，在所观察店铺前的安全路面进入步行。用 WASD 移动，鼠标控制视线。Alt 在自由鼠标和中心瞄准之间切换，Esc 恢复空中位置与朝向。触屏双击进入，左半屏滑动移动，右半屏拖动转向，轻点交互。
- 从便利店正面上路沿，走过自动玻璃门，再从原门走到街上。向右到相邻的咖啡馆，走到吧台前对准咖啡，按 E。沿原路返回，检查门、货架和墙壁是否阻挡移动，隔墙能否误选商品。
- `npm test` 运行全部检查。可用 `node --test src/runtime/player/controller.test.js src/runtime/player/town.test.js` 单独检查斜坡、台阶、移动箱子、触发区和门。

## 给后续模块的接口

坐标单位为米，时间单位为秒。Y 轴向上，+Z 朝街。店铺沿用本地坐标及 `ctx.block`。由 `src/runtime/player/town.js` 将地块中心偏移加到碰撞体上，并保留 `canWalk` 的边界限制。每次步行只保留附近地块的碰撞体，切回空中会释放整个物理世界，店铺继续更新。

### 物理世界

`src/runtime/physics/index.js` 导出 `R`、`initPhysics`、`createPhysics`、`groups`。在独立测试中先 `await initPhysics()`。场景模块可按下面的方式创建一个触发区，接入已有帧循环。

```js
function setup(ctx) {
  const physics = createPhysics(ctx)
  const layer = groups(1, 2)
  physics.body({
    shape: new R.Cuboid(1, 1, 1),
    position: {x: 0, y: 1, z: 0},
    sensor: true,
    groups: layer,
    onTrigger({started, otherHandle}) {
      console.log(started ? '进入' : '离开', otherHandle)
    }
  })
  physics.body({
    type: 'dynamic', groups: groups(2, 1),
    shape: new R.Ball(.2), position: {x: 0, y: 3, z: 0}
  })
  return {update(frame) { physics.update(frame) }}
}
```

- 每帧传入 `{time, dt}`。每个世界只调用一次 `physics.update(frame, beforeStep)`。默认按 1/60 秒累计，最多追赶 8 步。把运动学目标和玩家移动放在 `beforeStep(step)`，在每个固定步执行。
- `body` 支持 `fixed`（默认）、`dynamic`、`kinematic`。形状的 Cuboid 参数是半尺寸。`groups(所属层, 允许相交的层)` 接收两个 16 位掩码，两边都要允许。`joint(data, a, b)` 连接两个刚体。刚体和关节均可单独 `dispose()`，整个世界随 `ctx.onDispose` 回收。
- `ray(origin, direction, maxToi, options)` 和 `cast(position, rotation, velocity, shape, maxToi, options)` 在查询前同步碰撞体。可用 `groups`、`excludeBody`、`excludeCollider`、`predicate` 筛选，例如 `predicate: c => !c.isSensor()`。

### 角色与控制权

`createPlayer` 保存脚底世界坐标及视角。调用 `step(dt, {x, z, turn})` 进行胶囊碰撞和移动。`createEye` 只读取位姿，用于相机高度、脚步声和缓动。

`createInput(ctx, canvas, actions)` 统一接收键鼠和触屏。临时模式通过 `const mode = input.pushContext(owner, actions)` 接管操作，用 `mode.motion()` 读取输入。只有最上层收到移动和交互，未提供的动作会被忽略。调用 `mode.release()`、释放 owner 或退出步行都会归还控制权，按键和未完成的点击不会传给下一层。
