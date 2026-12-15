# 在月见坂开一家店

每家店占用一个铺位，代码放在 `shops/<slug>/`。先看 [示例店](shops/komorebi/index.js) 和 [店铺接口](docs/SHOP_API.md)。朋友们可以同时在各自的分支上装修，互不改动对方的文件。

## 第一次开店

1. 在 GitHub Issue 里约定店铺目录名、唯一铺位号 `lot`、网格坐标 `position` 和店门朝向 `facing`。0 号便利店位于原点。查看现有店铺和待合并的 PR，避免撞号或占用同一格。
2. 安装 Node.js 22，在仓库根目录运行下列命令。把 `my-shop` 换成约定的目录名。

   ```sh
   git switch main
   git pull --ff-only
   git switch -c shop/my-shop
   npm ci
   npm run new:shop -- my-shop --at 0 1 --facing north
   ```

3. 上例把店开在便利店对面。将 `--at 0 1` 换成约定的 X、Z 坐标，将 `north` 换成店门朝向。在 `shops/my-shop/shop.json` 核对编号、坐标、朝向、店名和作者。在同目录的 `index.js` 编写店铺造型和交互。运行 `npm run dev:shop -- my-shop`，打开终端显示的预览地址。
4. 走进店里试一次互动，再从门口走回街道。检查招牌是否越界、门口是否挡路、离店后能否继续逛邻店。

更新已有店铺时，从最新的 `main` 新建分支，跳过生成步骤即可。保留店铺目录名和原有铺位号，换址前先与维护者协调。

## 店铺边界

- 只提交自己店铺目录内的源码。使用 `three`、本店的相对路径模块和城镇提供的 `ctx`。需要新的通用能力时，另开 Issue 和独立 PR。
- 不访问其他店铺的私有状态，不操作全局 DOM，不发起网络请求，不读取密钥。店铺共享同一个页面，维护者会审查实际代码。
- 只使用原创或获准随项目分发的素材。在 PR 写明来源和署名要求。不要复制第三方角色，不要提交私有模型、本地网页、压缩包、测试截图目录或构建输出。

## 开发独立扩展

跨店行为可按 [扩展开发指南](docs/PACK_API.md) 维护在 `packs/<id>/`。新扩展使用 `npm run new:pack -- my-points` 生成，提交时只暂存自己的扩展目录，注明依赖和验证步骤。通用接口改动另开 Issue 和 PR。

## 提交审阅

在仓库根目录运行检查，确认 `dist/index.html` 中的整条街道能正常游玩。按目录暂存，核对文件清单。

```sh
npm test
npm run build:town
git add -- shops/my-shop
git diff --cached --stat
git commit -m "添加我的小店"
git push -u origin HEAD
```

向 `main` 发起 PR，按模板写明体验路线并请维护者复核。检查失败时，在同一分支修复并再次推送。

## 维护者

建议为 `main` 设置分支保护，要求通过 PR 合并、通过 `town-check` 检查并获得维护者批准。可参考 [CODEOWNERS 示例](.github/CODEOWNERS.example) 配置审阅人。若要保证每次合并都经维护者批准，请只把维护者列为代码所有者，在分支规则中要求代码所有者批准，并另行邀请店主审阅。

[检查工作流](.github/workflows/check.yml) 在 PR 和推送至 `main` 时安装依赖、测试、构建。它不发布站点。后续独立的每日部署任务可选取 `main` 上通过检查的提交，记录提交号，并在检查或构建失败时保留现有线上版本。
