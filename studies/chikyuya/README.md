# 地球屋 · 坡地建筑习作

这个独立模型参考了《侧耳倾听》中的地球屋和吉卜力公园「青春之丘」的实景。外形、色彩和上下层关系以公开画面为依据。尺寸、看不见的墙体、楼梯方向、室内陈列和庭院路径均为建模推定。建筑、家具、乐器、植物和贴图由代码生成。自行车复用本仓库的 `src/tsukimi/bike.js`。没有把原作图片、人物、音乐或外部素材嵌入模型。

## 查看

- 用桌面浏览器打开 `output/chikyuya/index.html`。效果图可点击放大并拖动。3D 模式下，室外可旋转、平移或缩放，室内可拖动环顾。选择「走楼梯」后，拖动滑块或按 W、S 可沿检查过的路线前后移动。此模式沿固定路线移动，没有完整的游戏物理。
- `chikyuya.glb` 是含坡地与植被的完整建筑，使用米和 Y 向上坐标，临街为 +Z，山谷为 −Z。最外层按功能分组，再按材质合批。树木和地面可单独隐藏。
- `chikyuya.blend` 是带打包纹理、灯光、相机的完整 Blender 文件。`Chikyuya` 是主体，`Outlook` 是远景。只使用建筑时可以隐藏后者。单独的 `outlook.glb` 仅用于预览和渲染。
- `overview.jpg` 为四视图，`cutaway.png` 是标注纵剖面，`plan-path.png` 和 `lower-path.png` 是两层路线。效果图使用 Cycles，交互画面使用实时 WebGL，明暗与反射会有区别。

## 空间

| 位置 | 模型标高 | 说明 |
| --- | ---: | --- |
| 门前人行道 | −0.18 m | 经门阶进入古董店 |
| 古董店、起居室、上层木廊 | ±0.00 m | 进门后穿过拱门，靠楼梯的一侧是后阳台门 |
| 制琴工坊、下层木廊 | −3.42 m | 沿长边砖墙下 18 级，踏步进深 0.28 m、级高 0.19 m |
| 庭院步道 | −6.06 m | 后阳台挑在庭院上方，沿屋侧的室外石阶分四段下坡 |

主体外墙面宽约 8.20 m，进深约 9.30 m。木廊和门阶额外向外伸出。屋顶内设储藏夹层，仅作剖面和陈列展示。两张平面图中的 4 号点是同一个楼梯上口。「侧坡」「坡地全貌」默认隐藏高树，可在 3D 模式切换。

## 重新构建

在项目根目录安装锁定的依赖，再准备本机 Chrome 和 Playwright。已设置 `PLAYWRIGHT_PATH` 时可跳过 Playwright 安装。构建不影响街区或店铺。

```sh
npm ci
npm install --no-save --package-lock=false playwright
node studies/chikyuya/build.mjs --model
node studies/chikyuya/build.mjs --reuse --plain
```

`--model` 会重新导出模型，检查几何、楼板、踏步和净空。`--plain` 仅打包实时预览。要更新效果图，请在安装了 bpy 的隔离 Python 环境运行下列命令。制作时使用 Python 3.13 和 bpy 5.2.6，脚本在可用时会启用 OptiX。修改几何后须重新渲染再打包，否则磁盘上的旧效果图会与新模型不一致。

```sh
python studies/chikyuya/render.py site side slope rear face entry deck veranda clock shop salon tea landing stairs atelier bench violin front --width 2048 --samples 48 --save
python studies/chikyuya/render.py plan lower section --width 2240 --samples 36
python studies/chikyuya/render.py front slope clock atelier deck --night --width 1920 --samples 48
node studies/chikyuya/build.mjs --reuse
```

`render.py` 仅修改导入的场景副本。剖面切开模型，因此只在整栋渲染命令上使用 `--save`。`build.mjs` 最后会离线装配图片和模型，检查机位、楼梯路线和移动端布局。

## 视觉依据

- [吉卜力工作室电影剧照](https://www.ghibli.jp/works/mimi/)中的 011、019、020 用于临街立面和木廊，012、021、043 用于古董店和后厅，022 至 025 用于工坊。
- [吉卜力公园的楼层说明](https://ghibli-park.jp/about/seishunnooka.html)与[坡底实景](https://news.mynavi.jp/article/20221014-2481059/images/016.jpg)用于判断层次、挑廊和支柱。
- [古董店陈列](https://www.fashion-press.net/news/94594)、[沿楼梯下楼的图文记录](https://tabizine.jp/article/501312/)以及[制琴工具实景](https://www.lawson.co.jp/lab/ghibli/art/1518632_7300.html)用于参考陈设。
