# 开发城镇扩展

扩展在城镇启动时运行一次，适用于跨地块行为。建筑、营业牌和局部动画沿用 [店铺接口](SHOP_API.md)。扩展可以只注册数据和服务，独立于任何店铺。

## 试用积分模板

在已执行过 `npm ci` 的仓库根目录运行以下命令。

```sh
npm run new:pack -- my-points
npm run dev
```

打开终端地址，在模型视角按 `]` 切到木漏日，按 V 进店，走近吧台点击咖啡牌。开发者控制台应显示「my-points 当前积分 4」。按 B 可查余额与已购件数。消费事件在整单提交后发出，每笔按实付金额向下取整，每 100 日元积一分。积分只保留至页面刷新。

生成器创建 `packs/my-points/pack.json` 和 `index.js`。修改后刷新重新构建。移除目录前同步移除依赖它的清单引用，之后刷新即可恢复原场景。

```json
{
  "apiVersion": 1,
  "id": "my-points",
  "requires": ["economy"]
}
```

目录名和 ID 一致，沿用店铺 ID 规则，并保留内置模块名 `economy`。每个扩展的文件总量上限为 4 MiB。允许包内相对引用、`three` 和 `three/addons/`，资源格式与店铺一致。构建检查会校验入口、依赖和引用范围。扩展共享页面，提交前须审阅源码及素材授权。

## 注册、更新与回收

入口命名导出同步函数 `setup(ctx)`。启动前按 `requires` 解析依赖，缺失和循环依赖会阻止构建。运行时单个可选扩展报错会清理该扩展和依赖它的模块。事件监听异常会记录到控制台。异步任务由发起者处理错误并在卸载时取消。

```js
/** @param {import('../../src/sdk/module-api').ModuleContext} ctx */
export function setup(ctx) {
  const growth = ctx.components.define('growth', {progress: 0})
  const plant = ctx.entities.create('mint', {[growth]: {}})
  let elapsed = 0
  return {
    update({dt}) {
      elapsed += dt
      if (elapsed < 1) return
      const seconds = Math.floor(elapsed)
      elapsed -= seconds
      const mint = ctx.entities.query(growth).find(row => row.id === plant)
      const current = mint.components[growth].progress
      ctx.entities.patch(plant, growth, {progress: Math.min(1, current + seconds / 60)})
    }
  }
}
```

帧更新函数 `update` 同步执行，帧对象只读，含 `time`、`dt`（秒）和 `rain`（雨量）。可返回 `dispose()`，也可随时通过 `ctx.onDispose(fn)` 注册自建资源的清理函数。回收时按注册逆序执行。实体、事件订阅、组件定义、命令和服务由运行时注销。

## 调用约定

注册时使用短名，以英文字母开头，后续可含字母、数字、下划线和短横线。完整引用形如 `my-points:points`。跨包组件和服务需在清单声明提供方依赖。接口签名见 [module-api.d.ts](../src/sdk/module-api.d.ts)。

| 接口 | 约定 |
| --- | --- |
| `components.define(name, defaults)` | 返回组件完整 ID，创建实体时合并默认值和覆盖字段 |
| `entities.create(name, components)` | 返回本模块拥有的运行时实体 ID，数据与场景模型分开 |
| `entities.query(...keys)` | 返回同时包含这些组件的实体快照。用 `patch(id, key, changes)` 写回，只有实体或组件定义的拥有模块可以修改 |
| `entities.destroy(id)` | 只有创建它的模块可以销毁实体 |
| `events.on(key, fn)` | 返回取消订阅函数。用 `events.emit(name, data)` 发布本模块事件，每位监听者收到独立副本 |
| `commands.handle(name, fn)` | 处理函数收到 `(payload, {source})`。调用方通过 `await commands.execute(key, payload)` 取得结果，来源由运行时提供 |
| `services.provide(name, version, api)` | 使用 `services.get(key, version)` 访问匹配版本。服务方法由提供方实现 |

例如另一个扩展在清单中声明 `"requires": ["my-points"]` 后，可在 `setup` 调用 `ctx.services.get('my-points:points', 1).read()`，也可监听 `my-points:changed`。避免把可变内部对象直接作为服务结果交给调用者。

## 交易联动

内置 `economy` 提供版本 1 的 `economy:account` 服务。使用 `await account.read()` 查看当前玩家余额与按物品 ID 统计的数量。订阅 `economy:purchased` 可获得每笔成功订单的凭证，包含店铺、商品、数量、整数日元金额和订单号。重新提交同一订单只返回原凭证。购买由城镇交互入口发起，店铺通过 `ctx.sell` 绑定商品。

交易账本按本机档案保存。扩展变量的生命周期由模块控制。提交之前运行 `npm test` 和 `npm run build:town`，在 PR 写清依赖、体验路线、预期结果以及移除扩展时的行为。

## 玩家与手机扩展

在 `pack.json` 声明 `"requires": ["economy", "town:ui"]`。以下示例在手机上提供一张园艺卡。城镇负责渲染、键盘焦点、挂起移动和恢复鼠标模式。操作完成后，面板会重新调用 `open`，卸载时注销本模块的应用。

```js
export function setup(ctx) {
  const player = ctx.services.get('economy:player', 1)
  const skill = player.registerAttribute('skill', {label: '园艺', max: 10})
  const ui = ctx.services.get('town:ui:apps', 1)
  ui.registerApp({
    id: 'garden', name: '园艺手册',
    async open() {
      return {
        rows: [{label: '园艺', value: await player.getAttribute(skill.id)}],
        actions: [{label: '练习', async run() { await skill.adjust(1) }}]
      }
    }
  })
}
```

`economy:inventory` 的 `list()` 返回本人背包与储物容器快照。可调用 `registerContainer('basket', {name: '花篮', capacity: 6})` 添加容器。用 `economy:items` 的 `define('flower', {name: '雏菊', category: 'plant', stackSize: 10})` 登记物品，店铺的 `offers.json` 可用 `itemId` 引用返回的完整编号。含独立 `properties` 的物品堆叠上限为 1。使用时可同步返回 `{effects: {stamina: 5}}` 消耗一件，或用 `{consume: false, properties: {...}}` 保留实例并更新属性。完整签名见 [模块类型](../src/sdk/module-api.d.ts)。

## 时间与经营

声明依赖 `economy` 后可以读取当前档案的时间、资产与经营信息。时间按游戏内日历计算，`schedule` 每天触发一次，返回取消函数。回调只在扩展运行期间有效。进度和经营结算在同一事务内提交，同步成功后再通知监听者。

```js
export function setup(ctx) {
  const time = ctx.services.get('economy:time', 1)
  const account = ctx.services.get('economy:account', 1)
  time.schedule('22:00', async instant => {
    const {balance} = await account.read()
    console.info(instant.date, instant.text, balance)
  })
  ctx.events.on('economy:newDay', day => console.info('新的一天', day.date))
}
```

| 服务 | 读取内容 |
| --- | --- |
| `economy:time` | `now()` 返回日期、天数、时分，`seconds()` 返回当天已过的游戏秒数 |
| `economy:account` | `statement()` 返回个人余额和最近的收支明细 |
| `economy:assets` | `list()` 返回住所、家具目录和可接手店铺 |
| `economy:business` | `quote(shopId, sku)` 查询售价和库存，`report(shopId)` 读取有管理权的店铺报表 |
