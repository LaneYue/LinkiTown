<h1 align="center">LinkiTown · 月见坂</h1>
<p align="center">一座由朋友共同搭建、可以自由飞行和步行探索的 3D 雨夜小镇。</p>
<p align="center">
  <a href="#快速开始">快速开始</a> ·
  <a href="#实机预览">实机预览</a> ·
  <a href="CONTRIBUTING.md">贡献指南</a> ·
  <a href="docs/ARCHITECTURE.md">项目架构</a>
</p>

![月见坂雨夜商店街：从空中俯瞰六家正式店铺，两排店门朝向中央街道](docs/screenshots/town-overview.jpg)

LinkiTown 以 **Three.js** 渲染街区，用 **Rapier** 处理角色移动和碰撞。你可以从空中落到店门前，沿街走进不同的店，购物、使用背包和经营咖啡馆。每家店都有自己的铺位，贡献者可以独立装修和提交。

## 快速开始

需要 **Node.js 22 或更高版本**，以及支持 **WebGL 2 和 WebAssembly** 的浏览器。在仓库根目录运行：

```sh
npm ci
npm run dev
```

打开终端给出的地址（默认 [http://127.0.0.1:4173/](http://127.0.0.1:4173/)）。端口冲突时可设置环境变量 `PORT`；修改源码后刷新页面即可。

第一次来，可以从全镇总览点「木漏れ日喫茶」，按 **V** 到店门前，按 **W** 走进店，点吧台的咖啡价牌。按 **P** 查看背包和钱包，按 **Esc** 关闭面板，再按一次回到空中。也可以[从本机直达咖啡馆](http://127.0.0.1:4173/?shop=komorebi)。

## 实机预览

| 从空中落地，走进街区 | 新版游戏内手机：街坊、委托、背包和钱包 |
| --- | --- |
| ![在木漏れ日喫茶门前的第一人称视角](docs/screenshots/street-walk.jpg) | ![LinkiTown 新版手机主页，显示街坊、委托和钱包入口](docs/screenshots/town-phone.jpg) |

实机截图来自 [`ef5091a`](https://github.com/LaneYue/LinkiTown/commit/ef5091a2f30444f00ee94650a09eeffa36fa56e7) 的共享构建：全镇总览展示两排六家正式店铺，未加入示例店或私有角色模型。

## 操作速查

| 场景 | 操作 |
| --- | --- |
| 空中漫游 | WASD 或方向键移动，空格上升，Shift 下降，Ctrl 加速；鼠标左拖转向、右拖平移，滚轮缩放。触屏单指转向、双指平移或捏合 |
| 找店与落地 | 点店名或按 `[` / `]` 定位；按 V 或点「开始步行」落地，Esc 返回原机位 |
| 步行与互动 | WASD 行走，鼠标环顾，点击描边物件或按 E 互动；Alt 切换光标。触屏左侧滑动行走、右侧滑动转头 |
| 便利店购物 | 单击拿取，再点一次装篮；Q 放回，B 查看购物篮，在收银台前按 E 结账。C 切换字幕，M 静音 |
| 手机 | P 打开或收起。点余额或状态环查看钱包和角色，底栏可打开背包、地点和钱包。轻点或上滑底部横条返回主屏。在主屏再次操作可收起手机 |
| 街坊与委托 | 新档案从 21:00 开始。到月见便利店门前，走近穿黄雨衣的小澪，按 E 或点她接委托。手机「委托」可查看进度，空中可定位。好感达到 20 后可在「街坊」约她见面 |
| 经营与休息 | 在「资产」买入木漏日咖啡馆后，可以调价、补货和领取分成。点「休息 1 小时」推进游戏时间 |

便利店和咖啡馆共用钱包，新档案有 ¥10,000。已成交的购物记录会保存，未结账的商品按离店规则归位。可在手机「角色」切换档案，也可用 `?profile=alice` 打开指定档案。存档保存在当前浏览器和访问地址下，不会跨设备同步；浏览器不允许持久存储时，刷新会重置进度。详见[存档说明](docs/STORAGE.md)。

## 贡献你的店铺

先在 Issue 里约定店铺 ID、编号、网格坐标和门的朝向，再在自己的分支生成模板。下面的例子在第二排的东端开一家门朝北的店：

```sh
npm run new:shop -- my-shop --at 3 1 --facing north
npm run dev:shop -- my-shop
```

把 `my-shop` 和坐标换成已约定的值。在 `shops/my-shop/shop.json` 核对店名和铺位，在同目录的 `index.js` 写店铺模型和互动。铺位以便利店为原点，每格 16 米，+X 向东、+Z 向南。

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
