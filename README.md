# 小毛的极光圣诞树

[打开公开贺卡](https://aurora-for-dage.lovable.app/) · [在 Lovable 中查看新版](https://lovable.dev/projects/6a97080f-6815-4541-a5ed-f037671bb875)

拖动或点按圣诞树可以转动视角。点击树顶星星会放烟花。点「星光相册」可以翻看 5 页共 9 张照片和 17 段视频。树上的 6 个相框对应第一页。可左右滑动、点翻页按钮或使用方向键。直接点视频卡片会播放原声视频，切换相框或关闭时会停播。切到下一段时先显示封面，点播放后才加载视频。打开信件后可以直接看烟花。系统开启减少动态效果时，场景默认为静止。

## 本地查看

直接打开 `dist/index.html`，需将同级的 `album/` 一起保留。离线压缩包要先完整解压。页面内嵌了字体、背景、缩略图和脚本。大图和视频按需从相册目录读取。`dist/aurora-card.png` 是单独制作的分享海报，二维码指向上方公开链接。拿到链接的人均能浏览相册。

## 构建与测试

首次从源文件制作相册时，在项目根目录准备 Python 3.10 或更高版本、Pillow 和 FFmpeg。FFmpeg 需要支持 libx264 和 AAC 编码，可使用环境变量 `FFMPEG` 指定可执行文件。已有 `assets/album/covers.json` 及相应 26 个文件时，可以跳过前两条命令。

```powershell
python -m pip install Pillow
python scripts/prepare_album.py
npm ci
npm run build
npm test
```

- `scripts/prepare_album.py` 只处理清单中指定的 26 份文件，默认从本地私人素材目录读取，也可传入目录路径。转出 WebP 照片和视频封面。16 段 H.264 直接复制音视频流，另 1 段转为 H.264 和 AAC。所有视频均保留完整时长并将索引移至文件开头。原始文件、网页相册副本和测试截图都由 Git 忽略。
- 测试使用本机 Edge 的无头模式。可通过 `BROWSER_CHANNEL` 指定其他已安装的 Chromium 浏览器通道。默认访问本地成品，设置 `CARD_URL` 可验证线上页面。390×844 用例会逐项打开整个相册，也可设置 `CHECK_ALL=1` 让其他尺寸执行全量测试。截图保存在 `.test-output/`。

## 修改和发布

- `src/card.html` 包含信件和界面，`src/style.css` 负责响应式布局和信纸样式。`src/album.js` 管理相册顺序和文案，`src/gallery.js` 管理相册翻页、查看和视频播放。
- `src/main.js` 管理拖动、相框定位和阅读交互。`src/tree.js` 和 `src/sprites.js` 实现三维粒子、装饰纹理与 Canvas 后备绘制。`src/night.js` 负责降雪和烟花。
- 更换文字后可重新生成 Great Vibes、龙藏体和 Noto Serif SC 的 WOFF2 字体子集。缺字会由系统字体补齐。
- 将 `dist/index.html` 原样复制到新版 Lovable 项目的 `public/aurora-tree.html`，并将 `dist/album/` 内的 26 个文件放进 `public/album/`。根路由用全屏同源 iframe 加载该页面。仅发布指定成品，保留本地素材、压缩包和原始需求文档。修改本地文件后需重新构建、上传并发布线上项目。

## 来源

交互和粒子实现参考并改写自 [moleculemmeng020425/christmas-tree](https://github.com/moleculemmeng020425/christmas-tree)。旋转和聚散使用触控、鼠标和键盘，无需摄像头。第三方声明见 `licenses/`，构建时同时写入成品。私人影像仅用于本次贺卡，不随代码授权。
