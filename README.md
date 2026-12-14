# 月见坂 · 雨夜商店街

这是一条用 Three.js 搭建的商店街。每个店主只维护自己目录里的建筑和互动。第一次来，可以从月见便利店出发，沿门前的马路向右走进木漏日咖啡馆，点一下吧台上的咖啡牌。

![便利店与咖啡馆之间的街道](docs/street.png)

## 在本机跑起来

安装 Node.js 22 或更高版本，在仓库根目录执行以下命令。

```sh
npm ci
npm run dev
```

打开终端给出的本机地址。默认打开[全镇总览](http://127.0.0.1:4173/)。用顶部街区导航选择店铺，也可[直达示例咖啡馆](http://127.0.0.1:4173/?shop=komorebi)。改完代码刷新页面即可重新构建。若端口被占用，可设置环境变量 `PORT`。

| 场景 | 操作 |
| --- | --- |
| 观赏 | 拖动旋转、滚轮缩放。点「全镇总览」返回街景，按 `[` 或 `]` 切换店铺 |
| 沿街行走 | 点「开始步行」、双击空处或按 V，WASD 移动，鼠标环顾，Esc 回到进入步行前的观赏模式。初始位置按 D 约七秒可到咖啡馆门前 |
| 互动 | 单击描边物件或按 E。Alt 切换光标，浏览器未锁定鼠标时左键拖动环顾。触屏左侧滑动行走，右侧滑动转头 |
| 便利店 | 再次单击装篮，Q 放回，B 看篮子，收银台前按 E 结账。C 开关字幕，M 静音 |
| 账户 | 便利店与咖啡馆共用 10,000 日元的会话余额。空手且购物篮为空时按 B 查看余额与已购件数，刷新页面重新开始 |

## 当店主

先在 Issue 里认领一个店名和空地块，再在自己的分支运行下列命令。`my-shop` 换成你的店铺 ID。

```sh
npm run new:shop -- my-shop
npm run dev:shop -- my-shop
```

生成器自动分配空位，也可用 `npm run new:shop -- my-shop 3` 指定 3 号地。打开 `shops/my-shop/shop.json` 修改店名和署名，在同目录的 `index.js` 里装修。提交前运行 `npm test` 和 `npm run build:town`。

- [贡献指南](CONTRIBUTING.md) 介绍分支、PR 和认领铺位的约定。
- [店铺接口 v1](docs/SHOP_API.md) 说明坐标、碰撞、交互、动画和资源释放。
- [花店起步模板](templates/shop/index.js) 是小例子。[木漏日咖啡馆](shops/komorebi/index.js) 演示了合批渲染、点单响应与蒸汽。
- 用 `npm run new:pack -- my-points` 生成一个订阅成交事件的积分扩展。组件、命令和跨模块服务见 [扩展开发指南](docs/PACK_API.md)。
- [项目架构](docs/ARCHITECTURE.md)、[基础框架设计与开发阶段](docs/FOUNDATION.md) 和 [每日发布设计](docs/DEPLOYMENT.md) 供维护者阅读。

## 构建与发布

`npm run build:town` 产生可独立打开的 `dist/index.html`，采用原创店员あかり。提交到 GitHub 的是源码。PR 和 `main` 的检查工作流不会部署网站。每日发布由维护者另行配置。

维护者可在本机运行 `npm run build:local -- <已获许可的配套模型路径>`，使用原项目转换的千咲 GLB，在 `local/index.html` 生成个人预览。模型、私人预览、站点配置和凭证不随 Git 仓库分享。不要用含私有模型的页面替换公开构建。

依赖及版本见 [package.json](package.json) 与锁文件。页面保留 Three.js 许可说明。原有合成日语台词使用 Kokoro-82M 生成。提交新素材时请注明来源与授权范围。
