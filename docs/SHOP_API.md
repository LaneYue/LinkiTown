# 店铺接口 v1

每个店主提交一个目录。构建工具会读取清单、校验入口并把本地素材打进网页。请把游戏相关代码放在 `createShop` 内，确保同一家店可被重新创建。

## 1. 声明地址

下面是 1 号示例店的 [shop.json](../shops/komorebi/shop.json)。新店用 `npm run new:shop -- my-shop` 生成自己的清单。

```json
{
  "apiVersion": 1,
  "id": "komorebi",
  "name": "木漏れ日喫茶",
  "author": "月见坂",
  "lot": 1,
  "indoor": [-4, -5, 4, 1]
}
```

- `id` 与目录名相同，最长 32 位，以小写英文字母开头，后续可用小写字母、数字、短横线。保留名称见 [校验器](../scripts/catalog.mjs)。
- `name`、`author` 是 1–32 字的单行纯文本，会印在街牌上。可用网名。
- `lot` 取唯一的正整数，用于街牌和导航排序。0 号便利店固定在 `(0, 0)`。
- 可选的 `position` 指定地块坐标，例如 `"position": {"x": -1, "z": 2}`。每格 16 米，向东为 +X，向南为 +Z。两个值都是 −1024 到 1024 的整数，以保证碰撞精度。每格只容纳一家店。省略时沿用旧坐标 `(lot, 0)`。
- 可选的 `facing` 指定门朝向，可填 `north`、`east`、`south` 或 `west`。默认朝南。
- `indoor` 是本店局部坐标下的室内矩形 `[最小 X, 最小 Z, 最大 X, 最大 Z]`，用于避雨和判断玩家是否在室内。墙壁仍需设置碰撞。

以下选址示例均以便利店为原点。运行命令前先认领空地，实际使用时替换店铺 ID。省略编号会自动分配。

| 位置 | 生成命令 |
| --- | --- |
| 马路对面，朝北 | `npm run new:shop -- tea --at 0 1 --facing north` |
| 西边，朝东 | `npm run new:shop -- bakery --at -1 0 --facing east` |
| 东北方，朝西 | `npm run new:shop -- books 17 --at 1 -1 --facing west` |
| 正北方，朝南 | `npm run new:shop -- inn --at 0 -1` |

店铺间的空地可步行穿过。进入多排布局后，店侧和后方也会留出通道。直达店铺后按 V 落在门前，按 W 朝入口走。

## 2. 使用局部坐标

每格街区宽深各 16 米。店主只需考虑下面这块地。原点在店内靠近入口的位置，地面高 `y=0`，+Y 向上，+X 向右，+Z 始终朝店门外。城镇统一平移和旋转铺位、碰撞体、交互点和坐卧视角。无需在店铺代码中重复变换。

```text
               -Z  后墙
  -6   ┌────────────────────────┐
       │       吧台、货架         │
       │                        │
   0   │          (0,0)         │
   1   │  橱窗      门口     橱窗  │
 2.5   └────────────────────────┘
      x=-6         x=0          x=6
         公用人行道和路灯
 3.64    店门前的街道
               +Z
```

建筑、室内和招牌都放在 X ∈ [−6, 6]、Z ∈ [−6, 2.5]、Y ∈ [0, 7] 内，包括旋转后的外接框。建议正门开在 `(0,1)`，净宽至少 1.7 米。X=0 从 Z=2.8 到 Z=0 必须畅通，检查会计入玩家 0.21 米的半径。

## 3. 提供入口

`index.js` 须命名导出同步函数 `createShop(ctx)`。[类型声明](../src/city/shop-api.d.ts) 供编辑器补全参数。下面是一块可以点击的独立迎宾牌。完整可进入店面见 [花店模板](../templates/shop/index.js)。

```js
export function createShop(ctx) {
  ctx.box(-1.4, .65, 1.6, 1.3, 1.3, .12, 0x694839, {solid:true})
  const card = ctx.sign(ctx.meta.name, -1.4, .87, 1.67, 1.18, .55)
  ctx.interact(card, () => {
    ctx.state.visits = (ctx.state.visits ?? 0) + 1
    ctx.say(ctx.state.visits === 1 ? '进来避雨吧。' : '你又来啦。')
  })
}
```

| 接口 | 用法 |
| --- | --- |
| `ctx.meta` | 只读清单，含 ID、店名、店主、地块号和室内范围 |
| `ctx.root` | 本店 Three.js Group。可添加自己的 Mesh 或 Group，不要修改根节点的父子归属、位置、旋转或缩放 |
| `ctx.box(x,y,z,w,h,d,color,options)` | 按中心点创建方块，返回 Mesh。可选参数 `solid` 注册碰撞，`opacity` 取 0–1，`yaw` 为绕 Y 轴的弧度，`outline` 加细边。旋转实体使用保守的轴对齐碰撞 |
| `ctx.sign(text,x,y,z,w,h,options)` | 创建朝 +Z 的单行文字牌，返回 Mesh。可选 `bg`、`fg` 为 CSS 颜色，`yaw` 为弧度。文字牌应稍微突出墙体表面 |
| `ctx.block(x,z,w,d)` | 注册静态碰撞矩形，以中心点定位。它会遮挡背后的交互，屋檐、吊灯和地板不要加碰撞 |
| `ctx.interact(mesh,callback,range)` | 注册单个可见 Mesh，不能传 Group 或 InstancedMesh。默认 2.8 米，最多 4 米。移动到目标自动描边，按 E 或单击调用同步回调 |
| `ctx.say(text)` | 在玩家所在街区显示短字幕，最多 100 字。遵循字幕开关 |
| `ctx.state` | 每家店独立的内存对象，远离后返回仍有效，刷新页面即清空。只保留数据，不存网格、纹理、DOM 或闭包 |
| `ctx.storage` | [档案存储](STORAGE.md) 按当前档案和本店 ID 隔离。每次挂载先用 `registerMigration(key,from,migrate)` 登记升级步骤，再用 `read(key,version)` 或 `transact(key,version,change)` 读写 |
| `ctx.loadModel(key,loader,parent?)` | [共享模型](SCENES.md) 按键复用底层资源，异步返回独立场景实例。挂载取消时返回 null。模型键使用店名或团队约定的前缀 |
| `ctx.signal`、`ctx.onDispose(fn)` | 本店卸载时中止异步工作，逆序执行清理回调 |

`box`、`sign`、`block`、`interact` 在初始化阶段注册。动画修改已创建网格，不会移动静态碰撞体。入口可以不返回内容，也可返回以下可选回调。

```js
return {
  update({time, dt, player, inside}) {
    // time、dt 为秒。player 是本地坐标，空中飞行时为 null。
    // 此向量复用，需保存时用 player.clone()。
    lamp.rotation.y = .1 * Math.sin(time)
  },
  dispose() {
    // 停止自建计时器、取消异步任务、回收未挂到 root 上的资源。
  }
}
```

空中和步行共用同一批店铺，玩家远离后也会收到 `update`。进入欢迎语应在 `inside` 从假变真时触发，不能每帧调用。城镇回收根节点下的几何、材质和常见纹理，不同店之间别共享这些对象。

## 4. 素材、代码与验证

- 允许从本店用相对路径导入 JS、MJS、JSON、PNG、JPG、JPEG、WebP 和 GLB。图片、GLB 以内联数据 URL 导入。使用带贴图的自包含 GLB，不附带外部网址。单店目录所有文件合计上限 4 MiB。
- 可导入 `three` 与 `three/addons/`。不引用其他店铺、引擎内部模块或远程脚本。禁止读写页面全局状态、请求外部服务、启动第二个渲染循环、私自监听按键。模型和动态物体在运行时也须保持在边界内。
- 实店检查使用 Node 调用入口和更新函数。浏览器专有的贴图加载应加环境判断；交互代理和碰撞请同步创建，异步资源完成时检查本店是否已卸载。审核前先看代码，自动检查不提供沙箱。
- 用 `npm run dev:shop -- my-shop` 定位到本店，按 `V` 入街，测试进出、碰撞、互动、返回邻店。按 `Esc` 回到空中，再用左右方括号切换。提交前执行 `npm test`、`npm run build:town`。

### 由街区托管的图文菜单和室内门

在 `ctx.interact` 的同步回调内调用可选的 `ctx.openMenu`，例如

```js
ctx.interact(stand,()=>{
  if(!ctx.openMenu)return showTableCard()
  ctx.openMenu({
    title:'点单',
    items:[{id:'tea',group:'饮品',label:'茶',image:teaDataURL,priceJPY:180}],
    capacity:()=>4,
    onConfirm:cart=>placeOrder(cart),
    onPay:()=>payBill()
  })
})
```

- 传入 1 至 64 项，编号唯一，单价为非负整数，图片须为内嵌的 WebP、PNG 或 JPEG。使用原创或可分发的素材。
- `capacity` 是本轮还可点的份数，默认 4。确认时传回 `[{id,quantity}]`，回调返回 `false` 可阻止关闭。商铺自行校验数量、处理上菜和虚拟账单。此菜单不连接城镇钱包。
- 打开期间暂停走动及街区快捷键。关闭后恢复输入，店铺卸载会自动关闭。宿主提供坐姿时，可在菜单中起身，或在菜单外用 Q、右键起身。
- 建店时可用 `const setClosed=ctx.gate?.(x,z,w,d)` 注册初始开启的室内门。调用 `setClosed?.(true)` 阻挡通行和交互视线，传 `false` 恢复。玩家与门重叠时关门会返回 `false`，店铺应保持门开启。门必须在铺位内、避开中央入口，开关要能从内部触及。

## 5. 可选的商品结算

在店铺目录增加 `offers.json`，每个商品包含本店唯一的 `id`、名称、正整数日元价格和可选的非负整数库存。省略库存表示持续供应。变更价目后保留原商品编号。

```json
[{"id": "tea", "name": "焙茶", "price": 200, "stock": 10}]
```

价牌可从同一份 JSON 读取价格。用 `sell` 代替该网格的普通交互注册。每次确认出售一件，成功后回调才会执行。库存或余额不足时，城镇显示原因。

```js
const card = ctx.sign('焙茶 ¥200', -1, 1, -1, 1, .3)
if (ctx.sell) ctx.sell(card, 'tea', sale => ctx.say('茶已备好，余额 ¥' + sale.balance))
else ctx.interact(card, () => ctx.say('今日供应焙茶。'))
```

两店共用当前档案的账户，新档案的初始余额为 10,000 日元。购物篮空且没有正在查看的商品时按 B 可看余额与已购件数，已结账的购物袋仍可切换。浏览器允许本地存储时，重开同一档案会保留余额和已购物品。回退到内存存储时，刷新页面会重置账户。店铺的 `ctx.state` 只在本次页面会话中有效。

单独调用 `mountShop` 时可以省略交易服务，适合在旧环境或模型预览里使用。

## 6. 多层空间与坐卧视角（可选）

`ctx.cuboid(x,y,z,w,h,d,options?)` 按本地中心、宽高深注册一个静态长方体。坐标原点仍为铺位地面，无需加路沿高度。它只负责碰撞和射线遮挡，外观由店铺自己绘制。与 `block` 不同，玩家可以走到长方体上面，也可以从下方经过。不要为多层家具重复调用 `block`。

- 只在建店时注册，尺寸必须为正数，整体在铺位范围内。入口中央从地面或台阶顶到门楣须留出至少 1.70 米净高。行走和释放由城镇统一负责。
- 楼梯可逐级注册长方体，建议每级高约 0.18–0.20 米、深约 0.28–0.32 米，顶端与楼板齐平。给楼板留出楼梯洞，沿洞口设置护栏，确认能从两端走通。当前角色自动上阶最大高度 0.22 米。
- 默认阻断后方交互。透明护栏、低矮家具等可指定 `{blocksSight:false}`。看不见的墙与楼板应保持默认遮挡。
- `ctx.rest(eye,lookAt)` 仅在同步交互回调内使用。两参数都是本店局部坐标数组 `[x,y,z]`。眼点距当前视角最多 3 米且不得穿墙。返回值和更新帧的 `resting` 表示是否正在休息。坐卧时可环顾，渲染和瞄准使用坐卧眼点。`player` 是角色脚底的铺位局部坐标，`inside` 根据该位置的 XZ 分量判定，视角越过门槛不会触发进店。再次调用或移动即可起身。退出步行与卸载也会清理该状态。

调用前可读取 `ctx.resting`。如果调用前没有在休息且返回 `false`，说明请求被拒绝，应保留原有灯光和座位状态。

```js
const chair=ctx.box(1.5,.43,-1,.46,.12,.46,0x75432a)
ctx.cuboid?.(1.5,.245,-1,.46,.49,.46)
ctx.interact(chair,()=>ctx.rest?.([1.5,1.19,-1],[1.5,.91,-2]))
```

旧宿主可能没有这些方法。需要向下兼容时请做能力检测，避免让玩家走入没有碰撞的楼梯间。
