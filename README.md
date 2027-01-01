<h1 align="center">LinkiTown · 月见坂</h1>
<p align="center">一座由朋友共同搭建、可以自由飞行和步行探索的 3D 雨夜小镇。</p>
<p align="center">
  <a href="#2026-年-12-月-21-日--项目快照">项目快照</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#实机预览">实机预览</a> ·
  <a href="CONTRIBUTING.md">贡献指南</a> ·
  <a href="docs/ARCHITECTURE.md">项目架构</a>
</p>

![俯瞰月见坂雨夜全景：沿河步道、商店街和月见丘由石阶串联，前景可见三车位停车场](docs/screenshots/town-overview-2026-12-21.webp)

LinkiTown 以 **Three.js** 渲染街区，用 **Rapier** 处理角色移动和碰撞。你可以从空中落到店门前，沿街走进不同的店，购物、使用背包和经营咖啡馆。每家店都有自己的铺位，贡献者可以独立装修和提交。

## 2026 年 12 月 21 日 · 项目快照

从月见川的沿河步道走到月见本通，再沿石阶横丁上月见丘，一路能看到雨里的列车、亮着灯的店面和坡道上的鸟居。这次快照记录了 **9 处已入驻建筑、10 个已占用的蓝图槽位**，其中毛坯展位房占两格。

| 本次快照里的变化 | 去哪里看 |
| --- | --- |
| [片面堂](https://github.com/LaneYue/LinkiTown/pull/78) 保留 6 号店编号，迁至月见丘 | `hill-s2`，进店可以选唱片、戴耳机试听 |
| [毛坯展位房](https://github.com/LaneYue/LinkiTown/pull/74) 入驻月见丘 | `hill-n2` + `hill-n3`，横跨两个蓝图槽位 |
| [石白洗衣所](https://github.com/LaneYue/LinkiTown/pull/77) 入驻月见丘 | `hill-n1`，可以拿衣篮、洗烘和折衣 |
| 片面堂旧址恢复停车场 | 月见本通，河边小炒东侧的三车位停车场 |

**第一次逛月见丘：** 在全镇总览选「石白洗衣所」，按 **V** 落地。进门拿临窗衣篮，点 01 或 02 号洗衣机屏幕，按提示放衣、关门、启动；等洗衣时可以出门到片面堂挑一张唱片，再回来收衣。

快照代码基线：[`959873f`](https://github.com/LaneYue/LinkiTown/commit/959873fa8d64b19854033c8ef19cd09295bc0e41)。

## 快速开始

需要 **Node.js 22 或更高版本**，以及支持 **WebGL 2 和 WebAssembly** 的浏览器。在仓库根目录运行：

```sh
npm ci
npm run dev
```

打开终端给出的地址（默认 [http://127.0.0.1:4173/](http://127.0.0.1:4173/)）。端口冲突时可设置环境变量 `PORT`；修改源码后刷新页面即可。

也可以[从本机直达「Sonder 种子」咖啡馆](http://127.0.0.1:4173/?shop=komorebi)。按 **V** 到店门前，按 **P** 查看背包和钱包；退出面板后按 **Esc** 可回到空中。

想沿海散步，可以选顶部的「海岸站」或[直达晴天的海侧站台](http://127.0.0.1:4173/?shop=district:coast&render=day)，按 **V** 落地。面朝站房穿过站台，沿北端的楼梯上天桥就能到月见丘。往反方向走是河口步道。道口禁止穿越铁轨。

### C2 散步路线

本通直段的车道宽 5.80 米，雨庭前宽 6.00 米，月见丘石铺街宽 4.80 米。8 家入驻店和 4 栋临时店整栋前移，楼上、屋顶、后墙和碰撞随建筑一起移动。各店位移和步行验收见[全镇街景改造记录](docs/C2_STREET_PLAN.md)。

- [从地球屋走回本通](http://127.0.0.1:4173/?shop=district:chikyuya&render=day)。按 **V** 落在门前。进店后沿圆桌右侧穿过拱门，前方是起居室和上层阳台，右转可沿木楼梯下到制琴工坊和下层阳台。回到屋外，面向正门往右可走两段石阶，往左可沿东坂下行。两条路在阳台下方的花园会合，穿过书店旁的小路就回到本通。
- [从月见本通去スーパーS](http://127.0.0.1:4173/?shop=district:market&render=day)。沿主街一直向东，弯道接到停车场。跟着白色箭头穿过正门，或沿围栏内侧的小巷绕到卸货台。这里可以参观，收银台暂时不能结账。步行时按 **P** 打开「地点」也能快传到门前。
- [从石桥走到木桥](http://127.0.0.1:4173/?shop=district:river&render=after)。按 **V** 落在南岸曲径上，临河直道和树下小径都能走到另一座桥。进入木架看实地尺度，点击告示牌查看铺位信息，再沿小径往东去池边的雨亭。

东翼的超市和后院共用一块 52 × 32 米的场地，北侧山坡占地 48 × 48 米。两处随街口向东移动，不占用 27 个蓝图槽位。若旧版店铺地址已延伸到蓝图以东，保留该地址，暂停生成东翼两处场地。

青果店、旧书店、荞麦面店和河畔茶屋是临时街景，只展示外观。店主认领 `main-n3`、`main-s3` 或 `river-0` 后，相应的建筑和碰撞体会自动让位。山侧和河畔样板同样随入驻情况调整。认领流程见[贡献指南](CONTRIBUTING.md)。

## 实机预览

| 从空中落地，走进街区 | 游戏内手机：街坊、委托、背包和钱包 |
| --- | --- |
| ![旧版咖啡馆门前的第一人称视角](docs/screenshots/street-walk.jpg) | ![LinkiTown 手机主页，显示街坊、委托和钱包入口](docs/screenshots/town-phone.jpg) |

上面两张操作截图来自较早的共享构建 [`ef5091a`](https://github.com/LaneYue/LinkiTown/commit/ef5091a2f30444f00ee94650a09eeffa36fa56e7)。[查看旧版街区全景](docs/screenshots/town-overview.jpg)。

## 操作速查

| 场景 | 操作 |
| --- | --- |
| 空中漫游 | WASD 或方向键移动，空格上升，Shift 下降，Ctrl 加速；鼠标左拖转向、右拖平移，滚轮缩放。触屏单指转向、双指平移或捏合 |
| 找店与落地 | 点店名或按 `[` / `]` 定位；按 V 或点「开始步行」落地，Esc 返回原机位 |
| 切换天气 | 按 P 或点「手机」，点首页天气卡片，选择经典雨夜、晴日、夜晚、雨后或雨夜。空中也可直接点顶部「天气」。两个入口即时同步 |
| 步行与互动 | WASD 行走，鼠标环顾，点击描边物件或按 E 互动；Alt 切换光标。触屏左侧滑动行走、右侧滑动转头 |
| 便利店购物 | 单击拿取，再点一次装篮；Q 放回，B 查看购物篮，在收银台前按 E 结账。C 切换字幕，M 静音 |
| 手机 | P 打开或收起。点余额或状态环查看钱包和角色，底栏可打开背包、地点和钱包。轻点或上滑底部横条返回主屏。在主屏再次操作可收起手机 |
| 街坊与委托 | 新档案从 21:00 开始。到月见便利店门前，走近穿黄雨衣的小澪，按 E 或点她接委托。手机「委托」可查看进度，空中可定位。好感达到 20 后可在「街坊」约她见面 |
| 经营与休息 | 在「资产」买入木漏日咖啡馆后，可以调价、补货和领取分成。点「休息 1 小时」推进游戏时间 |

便利店和咖啡馆共用钱包，新档案有 ¥10,000。已成交的购物记录会保存，未结账的商品按离店规则归位。可在手机「角色」切换档案，也可用 `?profile=alice` 打开指定档案。存档保存在当前浏览器和访问地址下，不会跨设备同步；浏览器不允许持久存储时，刷新会重置进度。详见[存档说明](docs/STORAGE.md)。

## 贡献你的店铺

先运行 `npm run town:map` 查看三层蓝图，再看待合并的 PR，确认目标槽位没有被认领。在 Issue 里与维护者约定店铺目录名和槽位，确认后在自己的分支生成模板。

```sh
npm run town:map
npm run new:shop -- my-shop --slot hill-n0
npm run dev:shop -- my-shop
```

`hill-n0` 仅作示例，不代表可认领。运行前，将 `my-shop` 和 `hill-n0` 换成你和维护者确认的目录名与已认领槽位。槽位决定位置和朝向；`lot` 是唯一店铺编号，不等于槽位，迁址时不改编号。到 `shops/my-shop/shop.json` 核对信息，在同目录的 `index.js` 编写模型和互动。

- [贡献指南](CONTRIBUTING.md)：认领铺位、素材要求和提交流程。
- [店铺接口](docs/SHOP_API.md) · [花店模板](templates/shop/index.js) · [咖啡馆示例](shops/komorebi/index.js)：了解建模、碰撞和交互。
- [扩展开发指南](docs/PACK_API.md)：加入跨店功能；用 `npm run new:pack -- my-points` 创建扩展模板。

## 仓库导航与开发

| 路径 | 用途 |
| --- | --- |
| [`src/`](src/) | 城镇渲染、输入、物理、交易和手机等公共功能 |
| [`shops/`](shops/) | 各店铺和住宅的独立实现 |
| [`scripts/`](scripts/) · [`templates/`](templates/) | 构建工具和店铺、扩展模板 |
| [`tests/`](tests/) · [`docs/`](docs/) | 回归测试和开发文档 |

提交前从仓库根目录运行：

```sh
npm test
npm run build:town
```

共享构建生成可独立打开的 `dist/index.html`，使用原创店员あかり。GitHub 检查工作流只测试和构建，不会部署。更多信息见[项目架构](docs/ARCHITECTURE.md)、[基础框架](docs/FOUNDATION.md)、[城镇拓展设计](docs/TOWN_EXPANSION.md)、[第二轮功能与验收](docs/ROUND_2.md)、[第三轮街坊与委托](docs/ROUND_3.md)和[发布设计](docs/DEPLOYMENT.md)。

## 许可、素材与本机预览

提交新素材时请注明来源、署名和分发授权。依赖版本见 [package.json](package.json) 和[锁文件](package-lock.json)；共享页面保留 Three.js 和 Rapier 的许可说明。原有合成日语台词使用 Kokoro-82M 生成。不要提交私有模型、预览网页、站点配置或凭证。

<details>
<summary>在本机预览千咲店员（不用于发布）</summary>

如已获准使用[鸣潮 / 1010浣发布的千咲 1.03 模型](https://www.aplaybox.com/details/model/7KkisVs42Ofv)，请自行取得原始 ZIP，无需解压。原发布页禁止商业使用和二次配布。只在本机预览，不要分享原包、贴图、转换后的 GLB 或嵌入模型的网页。

完成 `npm ci` 后，在仓库根目录运行以下命令。转换需要 Python 3.9 或更高版本，建议使用虚拟环境。

```sh
python -m pip install -r scripts/requirements-chisa.txt
npm run import:chisa -- "path/to/千咲1.03.zip"
npm run build:local
```

打开 `local/index.html`，按 V 进入月见便利店。首次导入会生成 `local/chisa.glb`；以后只需重新构建。已有通过本工具转换的 GLB 时，可以直接运行 `npm run build:local -- "path/to/chisa.glb"`。

如果系统只有 `python3`，用 `python3 -m pip` 安装依赖，再运行 `python3 -X utf8 scripts/import_chisa.py "path/to/千咲1.03.zip"`。即使本机有模型，`npm run dev` 和 `npm run build:town` 仍使用原创店员。

</details>
