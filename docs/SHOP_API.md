# 店铺接口 v1

每个店主提交一个目录。构建工具会读取清单、校验入口并把本地素材打进网页。请把游戏相关代码放在 `createShop` 内，确保同一家店可被重新创建。

## 1. 声明地址

下面展示原 1 号示例店的配置。当前信息见 [shop.json](../shops/komorebi/shop.json)。新店建议先运行 `npm run town:map` 查看三层蓝图空槽，再用 `npm run new:shop -- my-shop --slot <slotId>` 生成清单。

```json
{
  "apiVersion": 1,
  "id": "tsukimi-books",
  "name": "月见古书店",
  "author": "月见坂",
  "lot": 6,
  "slot": "hill-n2",
  "span": [1, 1],
  "ambientGlow": "#ffb566",
  "indoor": [-4, -5, 4, 1]
}
```

- `id` 与目录名相同，最长 32 位，以小写英文字母开头，后续可用小写字母、数字、短横线。保留名称见 [校验器](../scripts/catalog.mjs)。
- `name`、`author` 是 1–32 字的单行纯文本，会印在街牌上。可用网名。
- `lot` 取唯一的正整数，用于街牌和导航排序。0 号便利店固定在 `(0, 0)`（槽位 `main-n0`）。
- **`slot`（新店推荐）**：具名蓝图槽位 ID（如 `hill-n2`、`main-n3`、`river-0`），自动解析坐标 `position`、朝向 `facing`、台地高程 `y`（`T+1 +4.2m` / `T0 0.0m` / `T-1 -2.4m`）、门前铺装材质与分区限高 `maxHeight`。高程始终由城镇蓝图决定，无需也不允许店铺手填。
- **`span`（可选，默认 `[1, 1]`）**：支持 `[1, 1]` 单格铺位或 `[2, 1]` 宽铺位。声明 `[2, 1]` 时会自动合并右侧相邻同层同向空闲槽位（不可与固定地标或保留槽位冲突），局部可用宽度扩展至 `X ∈ [−6, 22]`（宽 28 米），分区限高取两格限高的较小值。
- **`ambientGlow`（可选）**：CSS 十六进制色值（如 `#ffb566`），用于控制店面漫射至门前湿润人行道与地面的环境溢色光线。
- **传统 `position` 与 `facing`（完全向后兼容）**：未填写 `slot` 时，仍可使用 `position`（例如 `"position": {"x": -1, "z": 2}`，每格 16 米，向东为 +X，向南为 +Z，范围为 −1024 到 1024 的整数）与 `facing`（`north`、`east`、`south` 或 `west`，默认 `south`）。省略 `position` 时沿用旧坐标 `(lot, 0)`。
- `indoor` 是本店局部坐标下的室内矩形 `[最小 X, 最小 Z, 最大 X, 最大 Z]`，用于世界级雨幕避雨与室内判定。单格店铺须满足 `-6 ≤ minX < maxX ≤ 6`，`span: [2, 1]` 宽铺须满足 `-6 ≤ minX < maxX ≤ 22`，纵深均为 `-6 ≤ minZ < maxZ ≤ 2.5`。墙壁仍需设置碰撞。

以下选址示例均以三层蓝图为例（完整 27 槽位规划见 [城镇拓展设计](TOWN_EXPANSION.md)）。运行前先执行 `npm run town:map` 核对实时空槽：

| 位置与片区 | 生成命令 |
| --- | --- |
| T+1 月见丘（`+4.2m`，限高 `12.0m`） | `npm run new:shop -- books --slot hill-n2` |
| T0 月见本通东延（`0.0m`，限高 `10.5m`） | `npm run new:shop -- bakery --slot main-n3 --ambient-glow #ffbe6b` |
| T-1 月见川亲水河畔（`-2.4m`，限高 `10.5m`） | `npm run new:shop -- jazz-bar --slot river-0` |
| 宽铺合并右侧相邻空槽（`[2, 1]`） | `npm run new:shop -- gallery --slot hill-n0 --span 2 1` |
| 兼容旧式坐标与朝向 | `npm run new:shop -- tea --at 3 1 --facing north` |

店铺间的空地可步行穿过，未认领蓝图空槽会自动布置片区微景观。直达店铺后按 `V` 落在门前，按 `W` 朝入口走。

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

建筑、室内和招牌在单格店铺须放在 X ∈ [−6, 6]（`span: [2, 1]` 宽铺扩展至 X ∈ [−6, 22]）、Z ∈ [−6, 2.5]、Y ∈ [0, maxHeight] 内，包括旋转后的外接框。分区限高 `maxHeight` 由蓝图槽位决定：

- **展望视廊保护位（`main-n0`、`main-n1`、`main-s1`）及非蓝图旧位**：`7.0m`
- **常规商业街与河畔槽位（`main-*`、`hill-s*`、`river-*`）**：`10.5m`
- **T+1 月见丘北排槽位（`hill-n0..5`）**：`12.0m`

建议正门开在 `(0, 1)`，净宽至少 1.7 米。X=0 从 Z=2.8 到 Z=0 必须畅通，检查会计入玩家 0.21 米的半径。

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
| `ctx.weather?` | 可选的只读天气数据。三个值都在 0–1 之间，`daylight` 控制室外日光，`rain` 表示当前降雨量，`wetness` 表示地表和玻璃残留湿度。正式游戏切换天气时复用同一对象，在 update 或材质 uniform 的 getter 内读取最新值。观察版的原版对照与旧主机可缺省。与交易时钟无关 |
| `ctx.lighting?` | 共享光照接口。提供主光、天空和地面补光只读快照、`chunks`、`createShaderMaterial`、`markShadow`、`finish` 及 `floorShadow`。低画质或无浮点支持时关闭主光阴影图 |
| `ctx.material?(options)` | 创建公共 PBR/NPR 建筑受光材质供自建 Mesh 复用；支持八大材质预设、参数覆盖、`colorSpace`、柔边 NPR 高光分段与阴影声明；兼容模式自动回退为基础材质 |
| `ctx.materials?` | 只读的八大公共材质预设默认参数表（`stone`、`wood`、`lacquer`、`metal`、`glass`、`fabric`、`foliage`、`emissive` 及 `paint`） |
| `ctx.batches?(options)` | 创建公共多材质实例合批器，按基础几何将多种材质合并为单次 `InstancedMesh` 绘制并自动应用投影声明 |
| `ctx.box(x,y,z,w,h,d,color,options)` | 按中心点创建方块，返回 Mesh。默认保留旧版顶点明暗行为；传入 `lit:true`、`surface` 或材质参数时改用公共受光材质（不含旧版顶点预着色）。`solid`、`opacity`、`yaw`、`outline` 碰撞与拾取行为不变 |
| `ctx.sign(text,x,y,z,w,h,options)` | 创建朝 +Z 的单行文字牌，返回 Mesh。可选 `bg`、`fg`、`yaw`；传入 `lit:true` 或 `surface`（默认 `emissive`）时接入公共材质并保持灯箱文字清晰可读 |
| `ctx.block(x,z,w,d)` | 注册静态碰撞矩形，以中心点定位。它会遮挡背后的交互，屋檐、吊灯和地板不要加碰撞 |
| `ctx.interact(mesh,callback,range)` | 注册单个可见 Mesh，不能传 Group 或 InstancedMesh。默认 2.8 米，最多 4 米。移动到目标自动描边，按 E 或单击调用同步回调 |
| `ctx.say(text)` | 在玩家所在街区显示短字幕，最多 100 字。遵循字幕开关 |
| `ctx.state` | 每家店独立的内存对象，远离后返回仍有效，刷新页面即清空。只保留数据，不存网格、纹理、DOM 或闭包 |
| `ctx.storage` | [档案存储](STORAGE.md) 按当前档案和本店 ID 隔离。每次挂载先用 `registerMigration(key,from,migrate)` 登记升级步骤，再用 `read(key,version)` 或 `transact(key,version,change)` 读写 |
| `ctx.loadModel(key,loader,parent?)` | [共享模型](SCENES.md) 按键复用底层资源，异步返回独立场景实例。挂载取消时返回 null。模型键使用店名或团队约定的前缀 |
| `ctx.signal`、`ctx.onDispose(fn)` | 本店卸载时中止异步工作，逆序执行清理回调 |

正式游戏的 `update(frame)` 提供可选的 `frame.rainTime`，表示按每帧雨量加权累计的秒数。玻璃水珠可用它推进位置，停雨时位置保持不变。用 `ctx.weather.rain` 控制强度。旧宿主和观察版固定机位可用 `frame.time * (ctx.weather?.rain ?? 1)` 回退。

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

店铺可在生命周期对象上返回只读的 `quiet`，仅当前铺位步行时生效，静音街区总线并保留玩家的 M 键偏好。店内音乐应响应更新帧的 `muted`。

店铺可返回数值或只读 getter `rainIsolation`，无需实现 `update`。若有 `update`，街区在调用后读取，限玩家脚底位于 `indoor` 时生效。0 保留街道声，1 完全隔绝雨声及同一总线上的雷声和车声，数值越界时截取到 0–1，省略或无效时使用 0。脚步与店内音响不受此属性影响。

步行时，当前店内的 `frame.view` 提供铺位局部眼位 `eye` 和单位朝向 `direction`，在本帧移动和相机同步后提供，包括坐下、转头、起身的首帧，适合拿取物品动画。向量每帧复用，请勿修改，长期使用需复制。店外和无相机的预览中为 `null`。入口、碰撞和室内判定仍使用 `player` 脚底。

`heldItem` 可返回 `{model,label,use}`。街区单独渲染该模型，允许跨铺位携带，按 F 或点屏幕按钮触发 `use()`。模型由店铺管理，放回桌上时将 `heldItem` 恢复为 `null`。多店同时提供物品时，最近拿起的物品占用画面和 F 键，放下或吃完后恢复上一件。

空中和步行共用同一批店铺，玩家远离后也会收到 `update`。进入欢迎语应在 `inside` 从假变真时触发，不能每帧调用。城镇回收根节点下的几何、材质和常见纹理，不同店之间别共享这些对象。

## 4. 素材、代码与验证

- 允许从本店用相对路径导入 JS、MJS、JSON、PNG、JPG、JPEG、WebP 和 GLB。图片、GLB 以内联数据 URL 导入。使用带贴图的自包含 GLB，不附带外部网址。单店目录所有文件合计上限 4 MiB。
- 可导入 `three` 与 `three/addons/`。不引用其他店铺、引擎内部模块或远程脚本。禁止读写页面全局状态、请求外部服务、启动第二个渲染循环、私自监听按键。模型和动态物体在运行时也须保持在边界内。
- 实店检查使用 Node 调用入口和更新函数。浏览器专有的贴图加载应加环境判断；交互代理和碰撞请同步创建，异步资源完成时检查本店是否已卸载。审核前先看代码，自动检查不提供沙箱。
- 用 `npm run dev:shop -- my-shop` 定位到本店（预览自动挂载周边真实台地、挡土石垣与邻店），通过顶栏「预览检查」快捷条切换 **正面 / 背面 / 屋顶 / 侧面** 检查屋顶限高与后巷衔接；按 `V` 入街，测试进出、碰撞、互动、返回邻店及跨片区案内板快传。按 `Esc` 回到空中，再用顶栏片区按钮、「找店 ▾」或左右方括号切换。提交前执行 `npm test`、`npm run build:town`（如需多文件静态分包输出，可使用 `npm run build:split`）。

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
- `capacity` 是本轮还可点的份数，默认 4。确认时传回 `[{id,quantity}]`，回调返回 `false` 可阻止关闭。商铺自行校验数量、处理上菜和虚拟账单。默认菜单不连接城镇钱包。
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

### 平板与堂食（可选）

在图文菜单声明 `layout:'tablet'`、`seat`、`billId`（账单号）、`billJPY`（打开时待付总额）和 `bill()`（返回
`{billId, total, canPay, lines:[{label,quantity,total}]}`）。同组热菜分别标记 `variant:'拌面'` 或
`'饭'`，无此标记的项目显示为饮品。餐桌平板由街区渲染，余额只在账单页面读取。
多座餐桌可指定 `maxPlaces`（总座数）；`capacity()` 返回当前可点的份数，每种主食分别增减，
一次 `onConfirm([{id,quantity},...])` 提交整桌。单人座仍是二选一。
饮品默认展示为冷柜自取；加 `orderable:true` 可以单独点单送桌，通过 `drinkCapacity()` 返回可用饮品位，
不占用热菜名额。店铺仍要在 `onConfirm` 中校验品项及数量。建议将交互直接绑定在屏幕网格上，
宿主会根据拾取时屏幕的四角位置播放推近及归位动画；系统开启减少动态效果时跳过动画。
可选传入 `tabletDisplay`（屏幕网格的直接父组，不含底座），这样举起时屏幕会离座，关闭或卸载时复位。
旧式菜单的无参 `onPay` 仍是虚拟结账，不会扣款。

柜台自取的平板可传 `layout:'tablet', service:'pickup'`。分类来自每项的 `group`。
同一 `pickupSlot` 的选项互相替换，未填时按商品编号区分；`capacity()` 限制总件数。
每项的 `sku` 对应本店 `offers.json`。街区读取在售状态和当前价格，显示堂食或外带明细并等待玩家确认付款。
店铺通过 `canOrder(cart,takeaway,extra)` 校验堂食组合和位置。只有付款成功后，街区才调用 `onConfirm(cart,receipt,takeaway,extra)`。
堂食扣库存、记流水并在店内交付。外带每单一件，结账后进入背包。可用 `complimentary` 指定一项免费配品，堂食勾选后 `extra` 为真。
柜台堂食将待交付的餐品、配品选择和收据号与付款一起写入账本。店铺使用 `receipt.requestId` 保存订单并去重。`onConfirm` 可等待存档写入后再返回。返回 `false`、抛出异常或在确认前卸载时，重新打开平板可「重试出餐」。重试沿用已付收据，不再扣款或扣库存。外带已由付款事务放入背包。

已下架的商品可在 `offers.json` 保留原定义并标记 `retired: true`。旧背包仍能识别并使用物品，商店不再报价、进货或销售，店铺自绘菜单须过滤已下架的商品。

不设置 `service` 时继续使用原有的热菜、饮品、账单和付款流程。

使用钱包的店铺在开单时为整桌生成唯一的非空字符串 `billId`，与账单一同保存。空桌可省略。
换座、重开平板或清账失败后重试都沿用原号；清账后下一单即使同桌同价也要换号。
宿主核对打开时与付款时的账单号及总额。若钱包已扣款但店铺未清账，可在当前或重开的平板点击「重试清账」。
用原账单号提交相同明细（含顺序、数量、单价）会拿到原收据，可据此补清账，不再扣款；
店铺应在清账完成前暂停向这笔已成交的账单追加菜品或饮料。

只有点击平板付款键才会把一次性 `charge` 传给店铺。须在回调内同步发起请求，不要跨 `await`
保存此函数。每个 `sku` 来自本店的 `offers.json`，`quotedPrice` 是展示给玩家的整数日元单价。
账本校验实际价格、库存和余额，整单成功才写入手机钱包记录。
余额不足或写入失败时保留原账单，允许重试。

```js
onPay: async charge => {
  const receipt = await charge([{sku:'tea', quantity:1, quotedPrice:200}])
  clearBill()
  return receipt
}
```

`offers.json` 中的 `delivery` 默认为 `"bag"`。已经在店内交付的商品可标记为
`"on-site"`：保留正常成交、库存和流水，但不再往背包发一份。此属性由目录决定，不能由买方更改。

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

## 7. 允许玩家接手店铺

每个报价的 `id` 是本店唯一的 SKU。即使常规价和优惠价都交付同一个 `itemId`，它们的售价、限量库存、接手库存和补货也分别计算。商品交付后按 `itemId` 和堆叠规则放入背包。

早期 v2 存档中，同一扩展物品的多个报价共用一份库存。升级时，余量归给价目表中首个适用的 SKU，其他同物品报价从零库存开始。能唯一对应且在有效范围内的旧售价会保留，多个报价共用的旧价恢复为各自的目录价。

在本店目录放置可选的 [business.json 示例](../shops/komorebi/business.json)，其中 `price` 是买入价，`resale` 是回售价，`ownerBps` 是按万分比计算的营业额分成。示例店的 2000 表示每笔顾客实付的 20%，向下取整到日元。店主自己购物不计分成。未放置该文件的店铺继续使用原有经营方式。

在 `offers.json` 为可调价商品设置 `cost`（进价）和 `openingStock`（每次接手的初始数量）。默认分别为原价的 40% 向下取整，最低 1 日元，以及 4 件。用 `ctx.priceTag(offer, x, y, z, w, h, style)` 生成会响应价格、售罄和打烊的价牌，随后调用 `ctx.sell`。成交时会再次比对该价牌的报价。自取平板会在打开时读取实时价格和库存，结账时再次核验。

手机的「资产」提供产权、定价、营业开关、补货、店员授权及领取。店铺留存优先支付补货，手动补货的差额从操作人钱包扣除。受托店员仅用留存资金自动补货。毛利按营业额减已售商品成本计算。接手前的营业额不计入本任店主的报表。回售时结清待领收入，清除授权，恢复公共价目和库存规则。

## 8. 公共建筑材质、材质库与自定义 Shader 光照接入（可选）

### 8.1 公共建筑材质与八大材质预设

默认调用 `ctx.box(x, y, z, w, h, d, color, {solid, opacity, yaw, outline})` 完全保留旧版 6 面顶点明暗与 `MeshBasicMaterial` 行为。显式传入 `lit: true`、`surface` 或材质字段后，方块会自动去除旧版顶点预着色，使用真实几何法线并接入城镇共享光照与投影；自建 `Mesh` 可通过 `ctx.material(options)` 复用同一套材质，多件重复几何可通过 `ctx.batches()` 实例合批。

| 预设 `surface` | 说明 | 默认粗糙度 | 默认金属度 | 默认 NPR 高光分段 | 默认投影 / 接收 |
| --- | --- | --- | --- | --- | --- |
| `stone` | 石墙、混凝土、台阶 | `0.82` | `0.0` | 关 | 投射 / 接收（高湿敏） |
| `wood` | 木梁、柱、家具木面 | `0.58` | `0.0` | 关 | 投射 / 接收 |
| `lacquer` | 漆面、釉面瓷杯（别名 `glaze`） | `0.22` | `0.0` | 开（可覆盖关闭） | 投射 / 接收 |
| `metal` | 栏杆、包边、五金（别名 `iron`） | `0.25` | `0.88` | 开（可覆盖关闭） | 投射 / 接收 |
| `glass` | 透明玻璃、橱窗 | `0.08` | `0.0` | 关 | 不投射 / 不接收（`transparent: true, depthWrite: false`） |
| `fabric` | 雨篷帆布、椅垫布料 | `0.88` | `0.0` | 关 | 投射 / 接收 |
| `foliage` | 绿植、花叶（别名 `leaf`） | `0.68` | `0.0` | 关 | 投射 / 接收（带背光透光） |
| `emissive` | 灯箱、招牌、灯带（别名 `sign`） | `0.45` | `0.0` | 关 | 不投射 / 不接收（保持文字清晰） |

常用覆盖项：
- `colorSpace`：`'srgb'`（默认，适用于固有色贴图 `map` 和发光贴图 `emissiveMap`）或 `'linear'`（线性数据贴图）。
- `roughness` / `metalness` / `emissive` / `emissiveIntensity` / `wetResponse` / `alphaTest` / `vertexColors`（默认 `false`）。
- `nprSpecular`：按材料独立控制柔边分段高光，传 `true` / `false` 或 `{enabled, threshold, softness}`。
- `castShadow` / `receiveShadow` / `dynamic`：门扇、旋转件等可移动物件必须传 `dynamic: true`（或由 `ctx.lighting.markShadow(obj, {cast: false, receive: true, dynamic: true})` 声明），避免将初始姿态固化进静态主光深度图。

### 8.2 自定义 Shader 共享光照与阴影（最小样例）

已有顶点烘焙色的店铺可以直接使用以下接口。

- `ctx.lighting?.finish?.(material, kind, lights = [], crossGrain = false)` 在首次绘制前调用一次，返回同一个 `MeshBasicMaterial`。保留原贴图与着色钩子。常用表面有 `wood`、`stone`、`paint`、`iron`、`lacquer`、`fabric` 和 `glass`。金属与亮漆需要保留法线。外窗玻璃使用透明材质并关闭深度写入。木材默认沿原贴图 U 方向或铺位水平轴走纹，传入 `true` 改用铺位横向投影。
- `lights` 最多四组 `[x,y,z,强度]`，位置使用铺位局部米制坐标，强度正值为暖灯、负值为冷灯。对合批网格传 `'mixed'` 并设置逐顶点 `aFinish` 属性，取值见 `ctx.lighting.finishes`。同一三角形使用相同编号，木纹换向可在编号上加 16。玻璃单独绘制。
- 固定家具装好后，每层地板调用一次 `ctx.lighting?.floorShadow?.(地面高度,[最小X,最小Z,最大X,最大Z])`。范围最多 32 × 16 米，返回的投影网格随店铺卸载。标有 `userData.moving=true` 的组、动态网格、透明材质、实例和蒙皮不参与投影。应在烘焙前标记门扇和可取走的陈设。

宿主持有渲染器、相机与主光阴影深度图。店铺通过 `ctx.lighting` 只读读取光照参数，不可写入宿主状态。自定义 Shader 必须按以下约定编写。

1. **坐标与法线**：使用 `ctx.lighting.chunks.vertexWorld` 将铺位局部坐标与法线变换到世界空间（内部复用 `defaultnormal_vertex` 与 `inverseTransformDirection`，兼容四种朝向、三层台地高程、非等比缩放和镜面反射相机）。
2. **光照与阴影**：使用 `ctx.lighting.chunks.fragmentPars` 提供的 `uSun`、`uSunColor`、`uSkyLight`、`uBounce`、`townShadowVisibility()`、`townEvaluateSurface()` 等只读输入与辅助函数；低画质或缺少浮点支持时自动关闭 `TOWN_SHADOWS` 且不绑定 `uSunDepth`。
3. **线性输出**：着色计算在**线性光空间**完成，末尾使用 `ctx.lighting.chunks.fragmentTail`（包含雾与统一色彩空间输出），避免重复色调映射。

```js
import * as T from 'three'

export function createShop(ctx) {
  // 左侧：公共受光石墙 + 木檐 + 金属栏杆 + 清晰可读灯箱
  ctx.box(-1.2, 1.1, -3, 1.4, 2.2, .24, 0xa4a9b2, {surface: 'stone', solid: true})
  ctx.box(0, 2.27, -2.7, 3.2, .14, .85, 0x8a5b38, {surface: 'wood'})
  ctx.box(-2.4, .5, -2.8, 1.0, 1.0, .08, 0x76808a, {surface: 'metal', roughness: .24, metalness: .9})
  ctx.sign('月見坂 · LIGHTBOX', 2.4, 1.2, -2.8, 1.3, .5, {surface: 'emissive', emissiveIntensity: .92})

  // 右侧：与公共石墙并排的自定义 Shader 墙（朝向、高程、阴影边界与主/镜视角一致）
  const L = ctx.lighting
  const wallMat = L?.createShaderMaterial({
    uniforms: {uTint: {value: new T.Color(0xa4a9b2)}},
    vertexShader: `${L.chunks.vertexPars}
      void main(){ ${L.chunks.vertexWorld} ${L.chunks.vertexTail} }`,
    fragmentShader: `${L.chunks.fragmentPars}
      uniform vec3 uTint;
      void main(){
        #include <clipping_planes_fragment>
        vec3 n = normalize(vTownWorldNormal) * (gl_FrontFacing ? 1. : -1.);
        vec3 v = normalize(cameraPosition - vTownWorldPos);
        vec3 col = townEvaluateSurface(uTint, vTownWorldPos, n, v, .82, 0., 1., 0.);
        gl_FragColor = vec4(col, 1.);
        ${L.chunks.fragmentTail}
      }`
  }) ?? new T.MeshBasicMaterial({color: 0xa4a9b2})
  const customWall = new T.Mesh(new T.BoxGeometry(1.4, 2.2, .24), wallMat)
  customWall.position.set(1.2, 1.1, -3)
  ctx.root.add(customWall)
  L?.markShadow(customWall, {cast: true, receive: true})
}
```

### 8.3 既有店铺迁移说明

- **自定义 Shader 店铺**（参考 [Sonder · `shops/komorebi/shell.js`](../shops/komorebi/shell.js) 与 [`interior.js`](../shops/komorebi/interior.js)）：
  1. 用 `ctx.lighting?.createShaderMaterial(...)` 替换原始 `new THREE.ShaderMaterial(...)`，旧宿主缺省时回退原构造以保留独立预览。
  2. 在顶点着色器接入 `chunks.vertexPars` / `chunks.vertexWorld` / `chunks.vertexTail`，局部程序化纹理继续沿用本地坐标 `position`。
  3. 在片元着色器中按 `#ifdef TOWN_LIGHTING` 分支：外立面与露天区域改用 `townEvaluateLighting(...)` 叠加本店局部暖光（按 `uLamps` 在晴日收敛、雨夜保留）；室内保留私有局部灯组并按窗距混入 `uSkyLight`/`uSunColor`；静态外墙调用 `markShadow(mesh, {cast: true, receive: true})`，玻璃与滑门调用 `markShadow(mesh, {cast: false, receive: ..., dynamic: ...})`。
- **公共材质 / `MeshBasicMaterial` 店铺**（参考 [片面堂 · `shops/katamen/structure.js`](../shops/katamen/structure.js)）：
  1. 几何体保留真实 `normal` 属性，将室外受光批次与室内烘焙批次分开，室外批次移除旧版顶点明暗乘数，改用纯线性固有色。
  2. 室外墙体、金属雨檐、玻璃与招牌分别改用 `ctx.material({surface: 'stone' | 'metal' | 'glass' | 'emissive', ...})`，在观察版的「原版」对照下自动回退至基础材质。正式游戏中以 `ctx.lighting.active` 判断是否接入共享光照。
  3. 动态移门单独标记 `{cast: false, receive: true, dynamic: true}`，确保不参与静态阴影烘焙。
