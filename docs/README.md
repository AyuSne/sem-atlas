# SEM Lab 知识库入口

本目录维护 `sem-atlas` 仓库的跨会话交接文档。仓库里所有当前进度、实测证据与下一步统一在 [`progress.md`](progress.md) 维护；本页只记录稳定边界、版本依据、核心入口与验证标准。

## 核心范围与版本溯源

整个仓库中，**只有 [`site/optics/index.html`](../site/optics/index.html)（`SEM Lab · 电子光学实验室`）及其同级 `site/optics/` 顶层源码**经过用户逐项评审，是当前唯一有效的工作区。其余扩展（`site/optics/devices/` 的 39 台设备与 `site/optics/bench.html`、外层 `SEM Atlas`、`site/studio/`、`content/`）均为未评审的 AI 批量生成内容，**不修改、不依赖、不参考其代码或模型**。

Git 历史可核验这一独立边界：

| 提交 | 日期 | 事实依据 |
| --- | --- | --- |
| `581f864`（`v2.0.0`） | 2026-12-12 | [`site/optics/index.html`](../site/optics/index.html) 完全独立运行，顶栏仅含 5 个核心实验（电磁透镜、线圈磁场、热发射电子枪、扫描偏转、像差实验），`$/$$/icons` 直接定义在 `site/optics/lab.js`，无任何外部设备栏。 |
| `3c39c8a` | 2026-12-13 | 新增 `site/optics/devices/` 与 `bench.html` 等 58 个文件，并向 `site/optics/index.html` 外挂顶部设备目录条、`#deviceTwin` 按钮与 `devices/chrome.js` 脚本，将 `$/$$/icons` 迁出 `lab.js`。**当前 `feat/sem-lab-imaging` 工作区已解绑这些外挂，`site/optics/index.html` 已恢复完全独立运行。** |
| `76d975c` | 2026-12-13 | `main` 最新基线；当前开发分支 `feat/sem-lab-imaging` 基于此提交。 |
| `3cca554` | 2026-12-16 | `feat/sem-lab-imaging` 里程碑提交：独立运行 7 个电子光学实验，合入扫描采样、三大线圈、扫描时序、鞍形八段解剖与磁透镜六章引导；其后的磁透镜聚焦叉乘重构与八极六页消像散实验室已提交并通过用户真机确认。 |

设计新实验或新三维部件时，直接在 `site/optics/` 顶层按现有 `电磁透镜` / `扫描偏转` / `扫描采样` / `三大线圈` 的工艺从零实现（复用 [`instruments.js`](../site/optics/instruments.js) `instruments.build` 的解析棚灯光照材质、密绕铜线几何、青绿磁场线、橙色电子束与极细标注引线），保持纯 SEM 物理教学定位、离线零外网依赖。

## 按目的找材料

| 你要做的事 | 读哪份 |
| --- | --- |
| 接手当前断点、看实测证据与待验收事项 | [`progress.md`](progress.md) |
| 查独立应用入口页面、页签与三维/二维挂载结构 | [`site/optics/index.html`](../site/optics/index.html) |
| 查界面配色、字号、圆角、深浅色与间距规范 | [`DESIGN.md`](../DESIGN.md) |
| 查多视口（320–1440+）、交互状态与 60 Hz 帧率要求 | [`ACCEPTANCE.md`](../ACCEPTANCE.md) |
| 核对本机对话背景 | 本机目录 `与 ai 的对话记录/` 仅供只读，排除在 Git 提交之外。 |

## 核心源码地图（`site/optics/` 顶层）

- **框架与三维舞台**：[`index.html`](../site/optics/index.html)、[`lab.js`](../site/optics/lab.js)、[`stage.js`](../site/optics/stage.js)、[`instruments.js`](../site/optics/instruments.js)、[`optics.js`](../site/optics/optics.js)、[`paths.js`](../site/optics/paths.js)、[`lab.css`](../site/optics/lab.css)
- **既有五个核心实验**：单电子追踪（[`electron.js`](../site/optics/electron.js)、[`trend.js`](../site/optics/trend.js)、[`components.js`](../site/optics/components.js)）、双轴扫描（[`scan-optics.js`](../site/optics/scan-optics.js)、[`scan-scene.js`](../site/optics/scan-scene.js)、[`scan.js`](../site/optics/scan.js)）、像差实验（[`aberration-optics.js`](../site/optics/aberration-optics.js)、[`aberration-image.js`](../site/optics/aberration-image.js)、[`aberration-scene.js`](../site/optics/aberration-scene.js)、[`aberration.js`](../site/optics/aberration.js)）及离线场表 `site/optics/data/`
- **新增核心实验「扫描采样」**：[`sampling-optics.js`](../site/optics/sampling-optics.js)、[`sampling-scene.js`](../site/optics/sampling-scene.js)、[`sampling.js`](../site/optics/sampling.js)、[`sampling.css`](../site/optics/sampling.css)
- **新增核心实验「三大线圈」**：[`coils-optics.js`](../site/optics/coils-optics.js)、[`coils-scene.js`](../site/optics/coils-scene.js)、[`coils.js`](../site/optics/coils.js)、[`coils.css`](../site/optics/coils.css)

## 深度实验入口

从 [SEM Lab](../site/optics/index.html) 进入。各实验使用随站点分发的脚本和场表，可离线运行。

- **电磁透镜 → 聚焦实验**和**三大线圈 → 单台解剖 → 螺线管 → 磁场解剖**共用磁透镜实验室。界面和课程见 [lens-lab.js](../site/optics/lens-lab.js)、[lens-lab.css](../site/optics/lens-lab.css)、[lens-lessons.js](../site/optics/lens-lessons.js)。磁场求解、电子轨迹与受力见 [lens-field.js](../site/optics/lens-field.js)、[lens-experiment.js](../site/optics/lens-experiment.js)。三维投影、叉乘、磁通路径和成像见 [lens-scene.js](../site/optics/lens-scene.js)、[lens-vectors.js](../site/optics/lens-vectors.js)、[lens-plots.js](../site/optics/lens-plots.js)。
- **三大线圈 → 单台解剖 → 鞍形 → 磁场解剖**支持八段导线分解、空间切片与电子偏转。入口和计算见 [saddle.js](../site/optics/saddle.js)、[saddle-field.js](../site/optics/saddle-field.js)，显示见 [saddle-scene.js](../site/optics/saddle-scene.js)、[saddle-plot.js](../site/optics/saddle-plot.js)、[saddle.css](../site/optics/saddle.css)。
- **三大线圈 → 单台解剖 → 八极 → 磁场解剖**提供六页递进消像散实验室（磁场生成五步演化与自由拼极、四极拉压与接线对照、双四极倍角旋转罗盘、3D 双焦线光锥与三联焦程图、寄生像散矢量抵消、抖焦 Wobble 实操与盲调挑战）。物理求解见 [oct-field.js](../site/optics/oct-field.js)，3D 舞台与 2D 热图/罗盘/各向异性成像见 [oct-scene.js](../site/optics/oct-scene.js)、[oct-plots.js](../site/optics/oct-plots.js)，交互与样式见 [oct-lab.js](../site/optics/oct-lab.js)、[oct-lab.css](../site/optics/oct-lab.css)。
- **扫描偏转 → 逐行扫描**展示电流、束位与像素采集时序。时钟及采集见 [scan-timing.js](../site/optics/scan-timing.js)，波形与样品俯视见 [scan-display.js](../site/optics/scan-display.js)、[scan.css](../site/optics/scan.css)。对照像素间距、倍率和分辨率时转到「扫描采样」。

### 读图与建模约定

- 磁透镜以 +z 沿束向下，沿束俯视时 +φ 为顺时针。鞍形解剖以 +z 朝观察者，入射束沿 −z。跨实验比较时先对齐坐标。右手判断 v × B，电子受力取反。
- 磁透镜实验室使用 [轴对称磁静场求解器](../site/optics/lens-field.js#L3-L13)，网格 0.2 mm，软铁相对磁导率 1000，忽略饱和与磁滞。主页采用固定场表。比较焦点时同时核对入射半径、样品面和束腰定义。
- 柱坐标训练为指定速度的运动学演示。叉乘矩阵支持同屏总/分矢量分层叠显（默认开启总/分速度 v、总/分磁场 B、总/分受力 F 三组参照框，切项与悬停只改变高亮显示而不改轨迹），条件对照会重新积分轨迹。人为裁剪的磁场仅用于数学对照。调焦图像用通过极靴的电子环均方根半径估计模糊程度，适合比较相对清晰度。
- 八极消像散实验室沿用 +z 沿束向下坐标系，物理求解见 [oct-field.js](../site/optics/oct-field.js#L1-L45)。「磁场生成」页用二维磁极面叠加实时积分流线并渲染 `|B|` 零场热图；「四极拉压」与「双四极旋转」用解析多极场及带教学放大系数的 RK4 独立束斑追踪（使 ±2.4 mm 视窗看清平移/椭圆/四角星形变）；「3D 双焦线」「像散抵消」「抖焦实操」在共转主轴系中建模（实机磁透镜会叠加固定拉莫尔旋转角），模拟 SEM 图采用 17 抽头旋转各向异性高斯卷积。
- [扫描时钟](../site/optics/scan-timing.js#L1-L18)以微秒为单位。24 × 12 教学阵列每行正扫占 84%，回扫暂停采集。模拟 ADC 为 20 MHz，线圈时间常数 0.18 µs。播放倍速只影响演示节奏。

## 验收与本地校验

每次功能迭代完成前，至少完成四项检查：

1. **语法检查**：对所有改动的 JS 文件运行 `node --check`。
2. **物理量断言**：用 Node 脚本校验纯物理模块的关键计算结果与边界条件。
3. **构建校验**：在仓库根目录运行 `node scripts/build.mjs` 确认退出码 `0`（输出到 `.gitignore` 忽略的 `dist/`）。
4. **真机渲染巡检与审图**：用本机无头 Chrome 跑深/浅色与多视口（`1440×900`、`1280×720`、`1024×768`、`390` 手机），确认 0 console/page error、0 横向溢出、侧栏无意外滚动条，并人工查看关键状态截图。

最近核对：2026-12-16
