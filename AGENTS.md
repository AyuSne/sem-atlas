# SEM Lab · Agent 指南

## 唯一工作范围

本仓库中，**只有 [`site/optics/index.html`](site/optics/index.html)（`SEM Lab · 电子光学实验室`）及其同级 `site/optics/` 顶层源码**（原「基础观察」核心场景及新增的「扫描采样」「三大线圈」）经过认真评审，是当前唯一维护与迭代的对象。它最初就是完全独立的单页应用，当前工作区已解绑外挂的 `devices/` 目录栏与脚本。

- **只在这里开发**：改动、新增实验与三维元件均写在 `site/optics/index.html` 及 `site/optics/` 顶层模块，沿用既有 `电磁透镜` / `扫描偏转` / `扫描采样` / `三大线圈` 的实现工艺与纯 SEM 物理教学口径。
- **隔离未评审扩展**：`site/optics/devices/`、`site/optics/bench.html`、`site/studio/`、外层 `SEM Atlas`（`site/index.html`）与 `content/` 均属于未评审的 AI 批量扩展，**不得修改、不得依赖，也不得借鉴或复用其代码与三维模型**。
- **不混入非物理内容**：`SEM Lab` 专注扫描电镜电子光学与成像物理，不引入 Agent、工具调用或特定厂商软件流程。
- **只读与提交纪律**：`与 ai 的对话记录/` 是未纳入 Git 的本地背景资料，禁止修改或 `git add`；未获用户明确要求前，不执行 `git commit`。

## 开工查阅

- 接手当前工作、查已实测证据、看待用户确认项或排查已知避坑点时，读 [`docs/progress.md`](docs/progress.md)。
- 核对独立范围的 Git 版本溯源、核心模块地图、验收门禁与验证命令时，读 [`docs/README.md`](docs/README.md)。
- 调整视觉配色、字号、圆角或响应式布局基线时，参考 [`DESIGN.md`](DESIGN.md) 与 [`ACCEPTANCE.md`](ACCEPTANCE.md)。
