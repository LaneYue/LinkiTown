# 月见坂 · 雨夜商店街

这是一条用 Three.js 搭建的商店街。第一次来，先从空中看看月见便利店、木漏日咖啡馆和月見鳥。飞到咖啡馆上空按 V，在店门前落地，按 W 走到吧台，点一下咖啡牌。按 Esc 回到刚才的空中视角。

![从空中俯瞰便利店、咖啡馆和月見鳥](docs/overview.jpg)

## 在本机跑起来

安装 Node.js 22 或更高版本，在仓库根目录执行以下命令。

```sh
npm ci
npm run dev
```

打开终端给出的本机地址。默认打开[全镇总览](http://127.0.0.1:4173/)。用顶部街区导航选择店铺，也可[直达示例咖啡馆](http://127.0.0.1:4173/?shop=komorebi)。改完代码刷新页面即可重新构建。若端口被占用，可设置环境变量 `PORT`。

| 场景 | 操作 |
| --- | --- |
| 空中飞行 | 方向键或 WASD 沿镜头朝向前后左右移动，空格上升，Shift 下降。移动时按住 Ctrl 加速。鼠标左拖转向、右拖平移、滚轮拉近或拉远。触屏单指转向、双指平移或捏合 |
| 快速定位 | 点店名或按 `[`、`]` 飞向店铺。手动操作可中断飞行，点「全镇总览」重新对准整条街 |
| [沿街行走](docs/street.png) | 点「开始步行」、双击空处或按 V，落在镜头对准的店铺附近。WASD 移动，鼠标环顾，Esc 回到原机位。已成交的购物记录保留，未结账的商品按原有离店规则归位 |
| 互动 | 单击描边物件或按 E。Alt 切换光标，浏览器未锁定鼠标时左键拖动环顾。触屏左侧滑动行走，右侧滑动转头 |
| 手机 | 按 P 或点顶部「手机」查看角色、背包、钱包和资产。选择一个物品可以使用、拆分、合并或存入冰箱和储物柜。Esc 关闭手机 |
| 便利店 | 再次单击装篮，Q 放回，B 看篮子，收银台前按 E 结账。C 开关字幕，M 静音 |
| 账户 | 便利店与咖啡馆共用账户。新档案有 10,000 日元。购物篮为空时按 B 查看余额与随身件数。可在手机「角色」切换档案，也可使用 `?profile=alice`。浏览器允许本地存储时，重开同一档案会保留进度 |
| 经营 | 手机 → 资产 → 买入木漏日 → 管理店铺。营业时每个游戏整点尝试接待一位顾客。点「休息 1 小时」可推进时间，到管理页领取分成 |

## 当店主

先在 Issue 里认领一个店名和空地块，再在自己的分支运行下列命令。`my-shop` 换成你的店铺 ID。

```sh
npm run new:shop -- my-shop
npm run dev:shop -- my-shop
```

生成器自动分配空位。想把新店开在便利店正对面，可以改用下面的命令。便利店位于 `(0, 0)`，向东增加 X，向南增加 Z，每格 16 米。

```sh
npm run new:shop -- my-shop --at 0 1 --facing north
```

也可在店铺 ID 后加编号，如 `my-shop 14 --at -1 -1 --facing east`，把 14 号店放在便利店西北方、门朝东。打开 `shops/my-shop/shop.json` 修改店名和署名，在同目录的 `index.js` 里装修。提交前运行 `npm test` 和 `npm run build:town`。

- [贡献指南](CONTRIBUTING.md) 介绍分支、PR 和认领铺位的约定。
- [店铺接口 v1](docs/SHOP_API.md) 说明坐标、碰撞、交互、动画和资源释放。
- [花店起步模板](templates/shop/index.js) 是小例子。[木漏日咖啡馆](shops/komorebi/index.js) 演示了合批渲染、点单响应与蒸汽。
- 用 `npm run new:pack -- my-points` 生成一个订阅成交事件的积分扩展。组件、命令和跨模块服务见 [扩展开发指南](docs/PACK_API.md)。
- [项目架构](docs/ARCHITECTURE.md)、[基础框架设计与开发阶段](docs/FOUNDATION.md) 和 [每日发布设计](docs/DEPLOYMENT.md) 供维护者阅读。
- [第二轮开发计划](docs/ROUND_2.md) 记录玩家、个人资产、店铺经营和世界时间的交付范围与验收路线。

## 构建与发布

`npm run build:town` 产生可独立打开的 `dist/index.html`，采用原创店员あかり。提交到 GitHub 的是源码。PR 和 `main` 的检查工作流不会部署网站。每日发布由维护者另行配置。

模型、私人预览、站点配置和凭证不随 Git 仓库分享。不要用含私有模型的页面替换公开构建。

依赖及版本见 [package.json](package.json) 与锁文件。页面保留 Three.js 许可说明。原有合成日语台词使用 Kokoro-82M 生成。提交新素材时请注明来源与授权范围。

### 在本机使用千咲店员

如已获准使用[鸣潮 / 1010浣发布的千咲 1.03 模型](https://www.aplaybox.com/details/model/7KkisVs42Ofv)，请自行取得原始 ZIP，无需解压。发布页禁止商业使用和二次配布。请仅在本机预览，勿分享原包、贴图、转换后的 GLB 或含模型的网页。

完成上面的 `npm ci` 后，在仓库根目录运行以下命令。转换工具需要 Python 3.9 或更高版本，建议使用虚拟环境。把示例路径换成本机 ZIP 路径。

```sh
python -m pip install -r scripts/requirements-chisa.txt
npm run import:chisa -- "path/to/千咲1.03.zip"
npm run build:local
```

打开 `local/index.html`，按 V 走进月见便利店。首次导入生成 `local/chisa.glb`，以后更新代码只需重新运行 `npm run build:local`。已有本工具转换的 GLB 时，也可以跳过 Python 步骤，直接运行 `npm run build:local -- "path/to/chisa.glb"`。

如果系统只有 `python3` 命令，请用它安装依赖，再运行 `python3 -X utf8 scripts/import_chisa.py "path/to/千咲1.03.zip"`。本机有模型时，`npm run dev` 和 `npm run build:town` 仍使用原创店员。
