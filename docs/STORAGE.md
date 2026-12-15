# 档案存储

每个档案为每个模块保留独立记录。入口用 `?profile=alice` 指定档案，缺省或全空白时使用 `default`。页面刷新后同一档案可读回上次写入的记录。档案 ID 是本机数据的选择器，不具备身份认证能力。

## 店铺

在 `createShop(ctx)` 注册的交互中调用 `ctx.storage.read(key, version)` 和 `ctx.storage.transact(key, version, change)`。例如，给玩家的集点卡增加一枚印章。

```js
function stamp(ctx) {
  return ctx.storage.transact('stamps', 1, (card = {count: 0}) => {
    card.count++
    return {data: card, result: card.count}
  })
}

// 交互回调内
stamp(ctx).then(
  count => ctx.say('你集到了 ' + count + ' 枚印章。'),
  () => ctx.say('存档未成功，请稍后再试。')
)
```

平台将店铺键映射为 `'shops:' + JSON.stringify([shopId, key])`，同名记录彼此独立。`ctx.state` 仍只保留本次会话的状态。便利店在默认档案中沿用 `tsukimi.visits`、`tsukimi.candy`、`tsukimi.chisa`，其他档案使用各自的来访记录。

## 城镇模块

从 [存储模块](../src/runtime/storage/index.js) 导入 `createStorage`。创建时绑定档案，可为各模块声明逐版本迁移。`town:economy` 版本 2 在首次读写时将 v1 的物品数量迁移为带编号的堆叠，保留余额、订单和原有商品编号。旧客户端会拒绝覆盖新版本。

```js
const storage = createStorage({
  profile: 'alice',
  migrations: {
    'garden:plants': {
      1: old => ({beds: old.plants}),
      2: old => ({...old, season: 'spring'})
    }
  }
})
const garden = await storage.read('garden:plants', 3)
```

- 键是非空字符串，版本是大于等于 1 的安全整数。每个键只保留最新成功版本。存档数据支持 JSON 的有限数值、字符串、布尔值、`null`、稠密数组和普通对象。对象引用、方法和 Three.js 实例不随档案保存。
- `read` 返回 Promise。没有记录时解析为 `undefined`。每次读取都会从存储重新解析出独立副本。
- `transact` 在锁内读取，首次把 `undefined` 交给同步回调。已有记录时传入独立副本。回调返回 `{data, result}`，持久化成功后 Promise 才解析为 `result`。回调只负责计算，把提示、音效和成功事件放在提交之后。
- 同档案同键的读取和交易串行执行。不同键没有联合提交保证，库存、订单、余额等相互依赖的变化应在同一个 `town:economy` 记录中完成。

## 失败与恢复

已有记录的版本低于目标时，迁移按来源版本逐级执行。例如 1 → 3 依次调用 1、2 两个同步函数。所有步骤和本次变更都通过校验后，才将 `{version, data}` 整体写入一次。缺少迁移、回调异常、数据校验失败或写入失败时仍保留原记录。可用原版本读取并修复后重试。读取新于目标的版本会拒绝操作。遇到损坏记录时也不会自动覆盖。暂时移除模块不影响它的记录。

默认使用浏览器 `localStorage`。支持 Web Locks 的浏览器会协调同源标签页。其他环境只保证同一页面内、共享后端对象的操作串行。无法取得浏览器存储时使用会话内存，刷新将丢失这些临时数据。已选用持久化后端后，写入失败会拒绝本次操作。

测试可把同一个 `createMemoryBackend()` 传给多个 `createStorage({profile, backend})` 模拟重新打开档案。自定义后端提供 `getItem(name)` 和 `setItem(name, value)`，可返回 Promise。读取空记录返回 `null`，写入须以整个字符串为单位原子替换，失败时保留旧值。

## 店铺升级示例

每次创建店铺时，在首次读写前调用 `ctx.storage.registerMigration('stamp', 1, old => ({count: old.points}))`，再调用 `ctx.storage.read('stamp', 2)`。该同步函数只负责本店 stamp 键从 v1 到 v2 的升级。若要支持 v3，还要登记来源版本 2 的函数。迁移函数只在本次挂载期间有效，成功升级的数据会保留到下次开店。
