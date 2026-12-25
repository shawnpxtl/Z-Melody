# Zune for LX Music

LX Music 的主界面现采用 Microsoft Zune 的 Quickplay 视觉语言：白色收藏页、深酒红 Quickplay 灯光场景、Segoe UI 细体大字，以及洋红—珊瑚—琥珀的频谱光带。功能、音源、歌词与歌单仍由 LX Music 提供。

## 界面预览

下图来自实际开发版渲染器，使用本机 LX 曲库数据并在 1600×900 下截图；频谱为播放状态预览帧。

| 正在播放 · 中央歌词 | Quickplay · 歌单与专辑 | 收藏 · 搜索结果 |
| --- | --- | --- |
| ![正在播放](images/zune-ui/now-playing.png) | ![Quickplay](images/zune-ui/quickplay.png) | ![收藏](images/zune-ui/collection.png) |

## 对应关系

| Zune 界面 | LX Music 位置 | 实现说明 |
| --- | --- | --- |
| Now Playing | 点击底部中间的封面或歌名打开 | 全屏专辑拼贴、暗色环境光、左下白色相框与艺人/专辑/歌名排版；中央复用 LX 歌词引擎，支持逐行高亮、滚动、点击歌词跳转和右键歌词菜单；底部是 Zune 半透明播放栏。 |
| Quickplay | `歌单`，或顶栏 `quickplay` | 深色酒红场景：左侧「已锁定内容」描边占位板、中间橙粉渐变「欢迎」与「转至您的收藏」、右侧「新增内容」bento 拼贴。大封面取当前专辑，其余取真实推荐歌单及本机专辑；点击歌单进入详情，点击歌曲播放。 |
| 收藏 Collection | 搜索页，或顶栏 `收藏` | 白底四列专辑墙与右侧 A–Z 歌曲索引；未输入关键词时显示试听列表和已下载专辑，输入关键词后显示真实 LX 搜索结果并按专辑聚合。右侧一级导航可切换专辑、歌曲、艺术家、流派、播放列表。 |
| Zune Footer | 所有主界面底部 | 左侧设备/光盘/列表图标；中间封面、自动轮换的歌名/专辑/艺人标题、收藏心形、可拖动进度、已播时长与剩余时长；右侧循环、随机、上一首、播放/暂停、下一首与跳动的小频谱柱。 |

## 底部动态频谱

`src/renderer/components/zune/ZuneSpectrum.vue` 是实时 Canvas 渲染器：

- 直接读取 LX 播放器已有的 Web Audio `AnalyserNode.getByteFrequencyData`，不复制音频流、不干扰均衡器或音效链。
- 36 个对数频段覆盖低频至高频；每个频段使用不同的起音、释放系数，因此鼓点会推高光带，尾音则缓慢退潮。
- 轮廓是对称但带轻微相位漂移的连续曲线，而不是硬边柱条；宽幅 bloom 与较窄暖色 core 两层模糊叠加，底部还有一条热边。
- 色彩沿横向从玫红/洋红过渡到珊瑚红，再到琥珀橙；主要能量集中在底边中央，向两侧自然消散。在白色收藏页上呈水彩般的粉橙光晕，在深色页面上呈深红/珊瑚辉光。
- 暂停时能量自然回落，只保留微弱呼吸余光；`prefers-reduced-motion` 下停止空气光漂移与小柱动画。
- 开发截图可用 `?zune-demo` URL 查询开启确定性的演示频谱（不影响正常播放）。正常使用始终读取真实音频。

## 其他细节

- 播放栏标题每约 4 秒在歌曲名、专辑名、艺人之间交叉淡入淡出；无歌曲时显示「选择一首音乐开始播放」。
- 播放栏进度支持点击/拖动，键盘聚焦后 `←` / `→` 可前后跳 5 秒；音量文字支持滚轮调整。
- 顶部保留返回圆钮、渐变品牌条、`quickplay / 收藏`、音乐分类、设置/帮助、实时搜索及最小化/最大化/关闭。
- LX 的下载、设置、排行榜、直播、在线歌单详情等专门工具仍保留原功能，并预留了 Zune 顶栏和底部播放栏空间。应用首次启动若上次停留在旧工具页，会回到新版收藏页。
- 界面全部为 CSS/SVG，无新增二进制图片依赖；歌单封面与搜索结果缺失封面时使用由标题生成的 Zune 渐变唱片套，而非外部占位图。

## 本地运行

```powershell
npm ci
npm run dev
```

依赖安装如遇缓存权限问题，可使用项目内缓存与国内镜像：

```powershell
npm ci --ignore-scripts --cache .npm-cache
$env:ELECTRON_MIRROR = 'https://npmmirror.com/mirrors/electron/'
node node_modules/electron/install.js
node build-config/postinstall.js
npm run dev
```
