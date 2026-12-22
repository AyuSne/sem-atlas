# 当前进度与交接

最近核对：2026-12-16
开发分支 `feat/sem-lab-imaging`（基线 `76d975c`，上一提交 `3cca554`；本轮磁透镜聚焦叉乘重构与八极六页消像散实验室改动已提交，并通过用户真机体验确认）。维护范围和模块入口见 [知识库首页](README.md)。

## 当前状态与下一步

[独立实验室](../site/optics/index.html) 有七个页签，三大线圈现已全部配备独立深度解剖实验室（磁透镜、鞍形、八极）。扫描偏转、鞍形磁场解剖、磁透镜实验室与八极消像散实验室均已通过本地分项验证，本轮磁透镜聚焦叉乘与八极六页消像散流程另获用户真机体验确认；真实 GPU 连续拖动性能仍待确认。

**下一步** 按 [验收约定](../ACCEPTANCE.md) 记录真实 GPU 帧间隔，补测线圈磁场、电子枪和像差页的完整交互。场景 B「二次电子成像」尚未启动。

## 2026-12-16 实现与验证

### 磁透镜实验室

- [六章、17 个步骤](../site/optics/lens-lessons.js#L7-L25)串联单匝与多匝、磁路、柱坐标、聚焦、条件对照和调焦。支持逐步或连续演示、六项叉乘、右手关节示意、向量合成、沿速度及随方位角观察、五组同步曲线。调焦支持束腰前后对照和隐藏提示挑战，可跳转至球差、色差和像散。
- [磁路模型](../site/optics/lens-field.js)在 240 匝、2 A、间隙 2.4 mm、通孔 3.2 mm 下，裸线圈、仅磁轭、磁轭加极靴的中心场分别约 40.9、63.7、172.3 mT。装配滑块只移动零件，场计算对应装配完成的结构。
- [轨迹与力分解](../site/optics/lens-experiment.js#L35-L85)用 12 组电流与电压验证六项之和与总力一致、磁力垂直于速度。另测场分量开关、正电荷、初始环向速度、极靴截获和挑战的 91 个样品高度。低电压强励磁时，撞击极靴的轨迹截止，束斑只统计通过的环。
- **聚焦叉乘可视化重构（已本地实测 · 已获用户真机确认）**：在 [lens-lessons.js](../site/optics/lens-lessons.js)、[lens-lab.js](../site/optics/lens-lab.js)、[lens-lab.css](../site/optics/lens-lab.css)、[lens-scene.js](../site/optics/lens-scene.js)、[lens-vectors.js](../site/optics/lens-vectors.js) 与 [lens-plots.js](../site/optics/lens-plots.js) 中升级为「三步聚焦接力（1 入口起旋 / 2 中心聚焦 / 3 出口减旋）+ 三区进度色带 + 实时占比 3×2 叉乘矩阵（橙速度/青磁场配色、动态起旋/减旋/向轴收标签、①④恒零项虚线降权、悬停即时预览）+ 同屏总/分矢量分层叠显（默认同屏按真实矢量比例画出总速度/分速度、总磁场/分磁场、总受力/分力与虚线分解盒；点选或悬停某项时高亮该项并半透明保留其余总/分参照；提供「总/分速度 v / 总/分磁场 B / 总/分受力 F」三组独立叠显开关与「总受力全景」模式）+ 3D 平行零项错位分离 + 右下角 XY 俯视图叠加切向起旋/径向聚焦矢量与合力虚线框」，并修复弹窗连续关闭重开时延迟 `onclose` 取消首帧渲染的竞态。
- **本地验证证据**：全部改动 JS `node --check` 通过；Node VM 断言核验 ±2 A / 0 A / 轴上 `r = 0` 下三区间划分、主导项方向与占比总和为 100%；`node scripts/build.mjs` 退出码 `0`；无头 Chrome 巡检入口/中心/出口/平行零项/总受力全景/关闭三组叠显/首尾合成/悬停预览/轴上切换/引导第 9–12 步，并复审多组深浅色与多视口（1440×900、1280×720、1024×768、390×844、320×700）截图，确认 0 报错、全视口 `overflowX = 0`、`sideScrollY = 0`、无裁剪。
- 无头 Chrome 逐项切换 17 步，检查分析仪、拆装、切换视角和像差跳转。深浅色巡检覆盖 1440×900、1280×720、1024×768、390×844、320×700。抽检连续演示启停，完整自动播放仍待验收。

### 八极消像散实验室（已本地实测 · 已获用户真机确认）

- **新增核心文件（5）**：[oct-field.js](../site/optics/oct-field.js)（纯物理求解：任意 8 极叠加场与实时流线积分、五步磁场生成预设、四极/偶极/真八极三接线场与 RK4 独立出射束斑追踪、双四极倍角主轴、厚透镜+寄生像散双焦线模型）、[oct-scene.js](../site/optics/oct-scene.js)（Three.js 八极硬件+磨砂断电磁极+动态 N/S 极帽光环+2D 流向磁感线/右手绕组电流/外铁轭回磁/探针首尾相接/双色正交光锥与焦线标注，支持直接点击 3D 磁极切换极性）、[oct-plots.js](../site/optics/oct-plots.js)（孔径 `|B|` 零场热图、可拖动 `(IA, IB)` 倍角合成罗盘、下游束斑图与 17 抽头旋转各向异性 SEM 微球卷积渲染）、[oct-lab.js](../site/optics/oct-lab.js)（六页交互控制器与抖焦 Wobble 动画/盲调评分）、[oct-lab.css](../site/optics/oct-lab.css)；入口按钮 `#octDeep` 接入 [index.html](../site/optics/index.html)。
- **物理断言与构建**：全部 4 个 JS 文件 `node --check` 通过；Node VM 验证「磁场生成」五步中单极 `8.12 mT` → 偶极 `16.23 mT`（2.00×）→ 两 N 对顶中心 `0.0000 mT` 且沿 45° 外挤 → 四叶草中心 `0.0000 mT` 且近轴 `|B(2r)|/|B(r)| = 1.97`；另验证四极/偶极/真八极受力与 $r^3$ 标度、双四极 $2\phi$ 旋转与 4 极锁定，以及双焦线（`f1 = 6.89 mm < zClc = 8.50 mm < f2 = 11.10 mm`）欠焦/过焦精确 `90.0°` 翻转与反相抵消归零；`node scripts/build.mjs` 退出码 `0`。
- **无头 Chrome 巡检与逐图复审**：验证 `三大线圈 → 单台解剖 → 八极` 入口按钮（`asideScrollY = 0`）及 `#octLab` 全部 6 页（含磁场生成五步、圆心闭合、自定义点极与 1–5 页联动）与深浅色多视口（1440×900、1280×720、1024×768、390×844、320×700）；逐图复审并修复了独立束斑 `mT → T` 比例、17 抽头丝滑卷积、极帽首帧同步、断电磁极半透明磨砂材质与 8 极中圈补线；全部复拍通过，`errors = []`、全视口 `overflowX = 0`、`sideScrollY = 0`、无裁剪。

### 鞍形线圈与扫描偏转

- [八段磁场计算](../site/optics/saddle-field.js)在默认 2 A 时，入口两弧的中心 Bz 约为 ±0.875 mT，By 各约 +0.607 mT。验证分段求和、反向通电、零电流和几何边界。浏览器检查五个实验及正反向操作。
- [时钟和信号采集](../site/optics/scan-timing.js)通过 9 档驻留时间 × 2 种驱动 × 2 种响应设置共 36 组检查。默认 0.5 µs 时正扫 12 µs、回扫约 2.29 µs、整帧约 171.43 µs。浏览器检查整帧、单行、单像素、回扫、手动偏转及重置撤销。
- [磁轭内外路径分段](../site/optics/optics.js)供电磁透镜和三大线圈共用。淡线表示外部漏磁，透明度不作场强读数。
- 以上为本地教学模型与无头软件渲染结果。临时验证脚本和浏览器配置已清理，数值可按上述参数复核。各项基础实验的早期检查记录见下文。

## 「三大线圈」（`coils`，已本地实测 · 待用户验收）

### 文件清单

- **新增核心文件（4）**：
  - [`coils-optics.js`](../site/optics/coils-optics.js)：纯物理计算引擎（零 DOM/Three 依赖）。螺线管极靴场复用 [`optics.js`](../site/optics/optics.js) 的 `optics.fieldAt`（`LENS` FEM 表），拆壳空芯场采用同 240 匝铜绕组的精确椭圆积分毕奥–萨伐尔计算；鞍形复用 [`scan-optics.js`](../site/optics/scan-optics.js) 的 40 匝三维场；八极采用解析双四极场（含轴向边缘分量）；所有 12 电子环轨迹均经四阶 RK4 相对论洛伦兹方程积分；含一阶 RL 线圈电感响应与第三幕镜筒串联自动标定。
  - [`coils-scene.js`](../site/optics/coils-scene.js)：Three.js 三幕场景渲染器，复用 [`instruments.js`](../site/optics/instruments.js) `instruments.build` 的解析棚灯光照材质，从零手写八极双 4 极 3D 模型（A 组铜极 45° / B 组靛蓝极 0°/90° + N/S 极帽 + 9 匝绕组）、三层剥壳（剖切 / 透明磁路 / 裸铜绕法 + 流动电流珠）、鞍形强行套实心铁壳几何、白金 12 点钟定位珠与 3D 玻璃切面。
  - [`coils.js`](../site/optics/coils.js)：三幕状态与 2D 联动控制器（`XY` 横切 / `XZ` 纵切、`⊙/⊗` 电流、磁场 `B`、90° 洛伦兹力 `F`、虚线入口 vs 当前束斑、示波器指令/实际电感滞后曲线、八极 10 秒亲手消像散模拟微球图、镜筒串联实时金微球扫描成像与原理手册）。
  - [`coils.css`](../site/optics/coils.css)：深/浅色与宽屏/窄屏/手机自适应零滚动排版。
- **修改的既有核心文件（5）**：[`index.html`](../site/optics/index.html)、[`instruments.js`](../site/optics/instruments.js)、[`optics.js`](../site/optics/optics.js)、[`stage.js`](../site/optics/stage.js)、[`lab.js`](../site/optics/lab.js)（此外同步调整了[`sampling.css`](../site/optics/sampling.css) 里的 7 顶栏窄宽防重叠规则）。

### 本地实测证据（2026-12-15）

- **语法与构建**：全部核心 JS `node --check` 通过；`node scripts/build.mjs` 退出码 `0`。
- **Node VM 物理断言**：
  - 螺线管极靴 vs 同绕组空芯：`175.2 mT` vs `41.8 mT`；反接电流焦点位置不变、12 点珠反向旋转（`+42°` vs `-42°`）。
  - 鞍形纯平移：圆度 `96.7%`、缩放比 `1.00`。
  - 八极 45° 斜像散：仅留 A 组 4 极最高圆度锁死在 `58.1%`（无法改善），开启 B 组后精确解达到 `100.0%`。
  - 电感滞后：鞍形套铁壳扫幅缩水 `77%`（`τ = 14 µs` vs `0.18 µs`）；螺线管通高频锯齿波电流被压平至 `0.017 A`。
  - 镜筒串联：全关 `1.18 mm` → 仅聚焦 `0.51 × 0.23 mm`（圆度 `46%` 拉丝）→ 聚焦+消像散 `0.05 × 0.04 mm`（极尖正圆）→ 全开逐行扫描。
- **无头 Chrome CDP 15 组状态与视口巡检**：
  - 独立性核实：`#families === false`、`#deviceTwin === false`，顶栏 7 页签完整，`lens` 与 `sampling` 切换 `lost: false` 且零报错。
  - 覆盖 `1440×900` 深/浅色、`trio`（剖切 / 裸铜+反转）、`solo`（螺线管极靴 XY / 拆壳 XZ / 锯齿波、鞍形套铁壳、八极 4 极锁死 `58%` → 8 极通关 `100%`）、`stack`（聚焦拉丝 → 全开锐利成像）、原理手册弹窗、`1280×720`、`1024×768`、`390×844` 手机。
  - 指标：`ERRORS: []`、全视口 `overflowX: 0`、`asideScroll: 0`、`navOverlap < 0`、`hudClipBottom <= 0`、`lost: false`，全部关键截图已人工复审（包含修复 `1024×768` 堆叠画布纵横比后的复验）。
- **尚未覆盖的验证项**：
  - 尚未由用户在真实浏览器中交互体验与终验；
  - 尚未在真实 GPU 硬件上实测 60 Hz 连续拖拽帧间隔（本轮无头 Chrome 使用 SwiftShader 软渲染）；
  - 独立解绑后仅对 `lens`、`sampling`、`coils` 做了运行检查，其余 4 个未改动的既有页签（`coil`、`gun`、`scan`、`aberration`）未逐一重新截图复测。

---

## 场景 A「扫描与采样」（`sampling`，v2.2 已本地实测）

- **新增核心文件（4）**：[`sampling-optics.js`](../site/optics/sampling-optics.js)、[`sampling-scene.js`](../site/optics/sampling-scene.js)、[`sampling.js`](../site/optics/sampling.js)、[`sampling.css`](../site/optics/sampling.css)
- **当前能力（v2.2）**：3D 扫描镜筒总览（4 档对称磁感线 `25 → 13 → 5 → 3`、`100×` 虚线外框、活动行停顿珠、`12×8`/`24×16` 停顿点阵与 3D 停留环、`FOV`→锁死监视器投影扇形、`贴近` 第 4 视角）、双层可视网格（`原理格` + `真实档 64×64` + 1:1 角窗）、阶梯充能环 vs 斜坡彗尾、连线灰度胶囊、4 段因果条、双尺度波形（含 `180 ns` 线圈电感响应）、`真升倍` vs `数码拉大`、`<`/`>` 单步步进及二维微距卷积台。
- **实测证据（2026-12-15）**：`node --check`、Node VM 物理断言 `PHYSICS OK`、`node scripts/build.mjs` 退出码 `0`、无头 Chrome 11 组视口全检 `ERRORS: []` 与 14 张截图复审通过；独立解绑后已复测 `sampling` 页签加载无报错（未重复跑完解绑后的全部 11 组 `sampling` 视口截图）。
- **已知极小外观细节（非阻塞）**：`1024×768` 第 1 列连线灰度胶囊轻微叠在蓝色线圈边上（不透明底色仍可读）；`24×16` 波形图 `↑跳` 标签贴近上一级台阶线约 `1 px`。

---

## 工程避坑与本地环境备忘

- **Three.js 图层渐显缓存**：[`stage.js`](../site/optics/stage.js#L213-L222) 的 `reveal()` 首次遍历材质时会缓存 `m.userData.fullOpacity ??= m.opacity`；若动态改材质透明度，须同步更新 `m.userData.fullOpacity` 并乘以 `group.userData.intensity ?? 1`。
- **主题存储键已统一**：[`lab.js:55`](../site/optics/lab.js#L55) 与 [`lab.js:456`](../site/optics/lab.js#L456) 现均统一读写 `sem-lab.theme`。
- **堆叠画布纵横比**：当 `#stage` 在窄宽桌面（如 `1024×768`）进入 `.coils-stacked` 使 `<canvas>` 高度小于 `#stage` 高度时，[`stage.js`](../site/optics/stage.js#L256-L260) 与 `resize()` 必须以 `cvs.clientHeight` 为准，否则 WebGL 会被纵向压扁（已修复）。
- **弹窗异步 `onclose` 竞态**：原生 `<dialog>` 的 `close` 事件异步派发，关闭后立即重开（如切换深浅色后重开）时旧 `onclose` 会取消新弹窗的首帧 `requestAnimationFrame` 并断开 `ResizeObserver`；`onclose` 开头须加 `if (lab.open) return;`（已防护于 [lens-lab.js:440](../site/optics/lens-lab.js#L440) 与 [oct-lab.js:542-547](../site/optics/oct-lab.js#L542-L547)）。
- **无光源 Three.js 场景材质与极帽同步**：`instruments.build` 材质基于 `MeshMatcapMaterial`，独立弹窗场景未挂灯光，自定义断电/暗化材质不可用 `MeshStandardMaterial`（会渲染纯黑），应使用半透明 `MeshBasicMaterial`；动态材质显隐（如 8 极 N/S 极帽）须在 `renderer.render()` 之前更新，避免滞后一帧。
- **本地浏览器验证环境**：macOS + Node（内置 `fetch` 与 `WebSocket`，无 `playwright`/`puppeteer`/`ws`），Chrome 路径 `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`；沙箱内启动无头 Chrome 会受 `Crashpad` 目录权限阻断，必要时仅对单条校验命令放开权限，退出清理临时 profile 前略作延时。
