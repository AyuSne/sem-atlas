# SEM Atlas · 扫描电镜图谱

转动一台剖开的扫描电子显微镜，沿着电子束走到样品表面。再从一个像素出发，试着解释探测器收到了什么，以及哪些结论仍缺少证据。

**[在线探索](https://ayusne.github.io/sem-atlas/)** · [完整离线包](https://github.com/AyuSne/sem-atlas/releases/latest/download/SEM-Atlas-offline.zip) · [PDF 教材](https://ayusne.github.io/sem-atlas/SEM-Atlas.pdf) · [图文电子书](https://ayusne.github.io/sem-atlas/book.html)

![SEM Atlas 整机互动剖面](preview.png)

## 三维设备实验室 3.0

**[直接进入完整镜筒](https://ayusne.github.io/sem-atlas/#lab/d-instrument)** · [39 台设备和使用说明](EQUIPMENT.md) · [40 页设备手册](https://ayusne.github.io/sem-atlas/SEM-Atlas-equipment.pdf)

从五个基础观察标签进入「精细实验」，或者点「设备目录」直接进入对应器件。八组设备涉及电子源、电子透镜、束流控制、像差校正、信号探测、测量标定、机械真空与整机。每台都可以拆装、旋转、对照参数，跟随载体并查看对应的物理量。教学仿真使用分层近似，界面标明计算与读数的限制。

- [从导线开始装配](https://ayusne.github.io/sem-atlas/#lab/d-assembly)　从导线、线圈、闭合磁路到电子枪、扫描、探测与成像，沿十个阶段追踪变化。
- [翻转磁场](https://ayusne.github.io/sem-atlas/#lab/d-round)　用字母 F 标出旋转方向。保留正电流下的读数，再反向比较焦点和屏上图案。
- [消像散](https://ayusne.github.io/sem-atlas/#lab/d-stigmator)　观察八极结构、焦前与焦后两主轴，尝试补偿后再走一遍焦程。
- [E × B 分离](https://ayusne.github.io/sem-atlas/#lab/d-wien)　看入射束在什么情况下直行，切到返回电子检查电场力和磁场力方向。
- [刀口测量](https://ayusne.github.io/sem-atlas/#lab/d-knife)　从电流台阶反推束宽，改变扫描方向，再叠加噪声和漂移。

## 交互实验与课程

**[进入实验室](https://ayusne.github.io/sem-atlas/#lab)** · [六条路线与全部课程索引](LABS.md) · [实验验收条件](LAB-ACCEPTANCE.md)

- [一幅图像的诞生](https://ayusne.github.io/sem-atlas/#lab/journey) 可以从整帧暂停到一颗微球的边缘。点击像素，切换空间权重和读出历史，观察哪些邻居影响了它，上一点的读数还剩多少。
- [三维电子输运](https://ayusne.github.io/sem-atlas/#lab/transport) 可以切换薄膜、颗粒、界面、沟槽、孔洞与块体。固定膜厚改变能量，统计进入基底的电子，再去[像素的来源](https://ayusne.github.io/sem-atlas/#lab/origin)比较产生、逸出和收集。
- [特征线与伪峰](https://ayusne.github.io/sem-atlas/#lab/spectra) 在周期表里选元素，调节着陆能量，判断能否越过吸收边。再试试[谱像数据](https://ayusne.github.io/sem-atlas/#lab/datacube)里的硫和铅。
- [未知视场诊断](https://ayusne.github.io/sem-atlas/#lab/blind) 的十道题都混合了两种异常。先做一项对照，在本地记录预测，再揭晓。还有[七组同图异因](https://ayusne.github.io/sem-atlas/#lab/mystery)可以练习如何追加证据。

## 先试三个问题

1. [探测器只报强弱，为什么能成像？](https://ayusne.github.io/sem-atlas/#learn/4) 把进度放到第 32 格，混入 40% 邻域信号。空间混合与时间滞后此时都写入 44，再走一格，两个结果分开。
2. [像散怎样让颗粒拉长？](https://ayusne.github.io/sem-atlas/#lab/focus) 把焦面位置从负调到正，看探针和微球同时变化。停在零点，继续减小像散，看看圆形束斑还能缩小多少。
3. [钢里的暗斑都要计入夹杂物吗？](https://ayusne.github.io/sem-atlas/#cases/0) 先独立看背散射图，再检查同一编号的能谱成分，最后核对研究者的判断。

## 从哪里进入

| 入口 | 可以做什么 |
| --- | --- |
| [整机探索](https://ayusne.github.io/sem-atlas/#explore) | 拖动旋转、缩放、开关剖面，点选六个部件，跳转原理课与实验 |
| [系统教程](https://ayusne.github.io/sem-atlas/#learn) | 十五篇、六十课，正文中直接调参。每课附自测、解析和参考资料 |
| [实验室](https://ayusne.github.io/sem-atlas/#lab) | 39 个三维设备场景、40 个引导实验、6 个三维电子光学入口及 26 个基础实验。共 111 个独立地址，部分地址是同一课题的不同观察方式 |
| [虚拟电镜](https://ayusne.github.io/sem-atlas/#scope) | 三种合成样品和三个探测通道。调整视场、焦面、像散、照射与显示，追踪像素、保留对照并导出带标尺的图 |
| [案例挑战](https://ayusne.github.io/sem-atlas/#cases) | 六组实测钢材图和四项模拟任务，包括可以导出观察记录的综合题 |
| [知识百科](https://ayusne.github.io/sem-atlas/#library) | 七十个术语，支持中英文、缩写与跨页关键词搜索 |

应用在浏览器本地计算与判题，不调用 AI 服务，不连接实际仪器。在页面内按 `/` 打开搜索。阅读位置、答题记录、模拟参数和观察草稿由浏览器本地保存。关闭存储权限时，只保留本次打开页面期间的状态。文件模式下的持久化由浏览器决定。

## 离线使用

解压离线包，保留目录结构，打开 `index.html`。102 页教材包括六十课和四十个实验，另有总目录与实验目录。打开 `book.html` 或 `SEM-Atlas.pdf` 即可阅读。三维设备另有 `optics/equipment.html` 与 `SEM-Atlas-equipment.pdf`。教学内容与实验都使用本地资源，外部文献和项目下载链接需要网络。三维视图需要支持 WebGL 的浏览器，图形加速不可用时可查看示意图。

整机为通用结构剖面。电子光学实验包括场数据、轨迹计算和几何近似。虚拟电镜是教学用的合成图像，参数和模拟读数仅解释变化趋势。实机使用须接受所在实验室培训，并遵循对应仪器和样品的安全规程。

## 本地构建

使用 Node.js 22 或更高版本，源码根目录下依次运行下列命令。

```sh
node scripts/build.mjs
node scripts/print.mjs
node scripts/print.mjs --equipment
```

第一个命令编译教材并复制应用到 `dist/`。后两条命令分别从本机 Chrome 导出正文和设备手册。打印设备手册需要 WebGL 2。两册均需要中文字体，非默认位置可用 `CHROME_PATH` 指向浏览器可执行文件。完整构建后打开 `dist/index.html`。每次发布均应从干净的目录构建，按 [验收约定](ACCEPTANCE.md) 检查同一份产物。

- `content/` 下按顺序放置三份 Markdown 教材。一级标题分篇，二级标题分课，三级标题分节。每课的参考资料是独立链接行，自测行按全角竖线分隔题干、三个选项、答案序号和解析。
- `content/lab-*.md` 存放实验讲解、引导、自测、解答和来源。`site/studio/registry.js` 定义六条路线与配套关系，`steps.js` 维护观察预设。构建时校验索引、参数取值与刻度，生成供站点和电子书共用的 `studio.js`。
- `site/labs.js` 维护基础实验分组、课程与实验的对应关系。`site/experiments.js` 和 `site/samples.js` 供教科书、交互版与电子书共享。
- `site/optics/` 包含独立三维实验和离线场数据。`physics/` 是场数据生成源码，浏览器运行直接使用 `data/` 中的结果。
- `site/optics/devices/` 包含器件计算、几何、操作面板与可视化。构建时将计算和绘图模块按 `bench.html` 顺序打包，校验 39 套参数与 `content/devices-*.md` 中的手册条目。纸面插图由相同场景在默认设置下绘制。
- 构建产物发布至 `gh-pages` 分支，源码保留在 `main`。离线 ZIP 与 PDF 随 GitHub Release 分发。

[资源来源与许可](NOTICE.md) · [验收记录](VERIFICATION.md)
