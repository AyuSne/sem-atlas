---
name: SEM Atlas
description: 扫描电镜图谱将仪器剖面、实验读数和中文教材放在同一个学习环境中。
colors:
  teal: "#007569"
  pale: "#d9f4ec"
  orange: "#a05019"
  page: "#f7f9fa"
  paper: "#fff"
  ink: "#102633"
  sub: "#455d6d"
  muted: "#567080"
  line: "#dce4e9"
  soft: "#eaf0f4"
  sky: "#d9e9f2"
  teal-dark: "#5ee0c5"
  pale-dark: "#173c3c"
  orange-dark: "#ffc17c"
  page-dark: "#0a141c"
  paper-dark: "#101f29"
  ink-dark: "#edf6fc"
  sub-dark: "#bfd0d8"
  muted-dark: "#9fb6c2"
  line-dark: "#263b47"
  soft-dark: "#1a303d"
  sky-dark: "#1d3649"
  plot: "#102130"
  signal: "#62e4ca"
  comparison: "#ffc06e"
typography:
  headline:
    fontSize: "clamp(29px,3vw,43px)"
    fontWeight: 650
    lineHeight: 1.34
    letterSpacing: "-.025em"
  title:
    fontSize: "23px"
    fontWeight: 650
    lineHeight: 1.34
  body:
    fontFamily: "Inter,-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft Yahei',system-ui,sans-serif"
    lineHeight: 1.65
  reading:
    fontSize: "17px"
    lineHeight: 1.92
  label:
    fontSize: "14px"
    fontWeight: 520
  reading-value:
    fontFamily: "ui-monospace,SFMono-Regular,Consolas,monospace"
    fontSize: "14px"
    fontWeight: 540
    lineHeight: 1.6
  action:
    fontSize: "15px"
    fontWeight: 560
    lineHeight: 1.4
  nav:
    fontSize: "15px"
    fontWeight: 540
rounded:
  option: "8px"
  field: "9px"
  button: "10px"
  round: "14px"
spacing:
  segment: "4px"
  compact: "8px"
  row: "12px"
  section: "28px"
  pad: "clamp(18px,4.4vw,88px)"
  panel: "clamp(16px,2.3vw,36px)"
components:
  button-primary:
    backgroundColor: "{colors.teal}"
    textColor: "{colors.paper}"
    typography: "{typography.action}"
    rounded: "{rounded.button}"
    padding: "10px 17px"
  button-secondary:
    backgroundColor: "{colors.soft}"
    textColor: "{colors.ink}"
    typography: "{typography.action}"
    rounded: "{rounded.button}"
    padding: "10px 17px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.teal}"
    typography: "{typography.action}"
    rounded: "{rounded.button}"
    padding: "10px 17px"
  button-tool:
    textColor: "{colors.sub}"
    rounded: "{rounded.button}"
    height: "42px"
  button-tool-hover:
    backgroundColor: "{colors.pale}"
    textColor: "{colors.teal}"
  search:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    padding: "10px 14px"
    rounded: "{rounded.field}"
  navigation:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.sub}"
    typography: "{typography.nav}"
    height: "68px"
  option:
    backgroundColor: "{colors.soft}"
    textColor: "{colors.sub}"
    rounded: "{rounded.option}"
    padding: "8px 15px"
  option-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.page}"
  panel:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.round}"
    padding: "{spacing.panel}"
  callout-active:
    backgroundColor: "{colors.teal}"
    textColor: "{colors.paper}"
    rounded: "{rounded.option}"
    padding: "7px 12px"
  range-output:
    textColor: "{colors.teal}"
    typography: "{typography.reading-value}"
---

# Design System: SEM Atlas

## Overview

**Creative North Star: "电镜实验台"**

蓝灰色镜筒剖面里，铜色线圈围住电子束。部件旁的引线指向实物，文字区解释选中的部件如何参与成像。

进入教材，正文和实验共用一列。调节参数时，名称、数值和图像留在同一处，方便读者来回核对。

**Key Characteristics:**

- 青绿标出当前部件、操作入口和参数读数。
- 纸面承载正文，深色画布承载实验图。
- 读数使用等宽数字，单位紧跟数值。

## Colors

### Primary

青绿用于链接、主按钮和焦点环。浅青绿衬托选中的目录项和已按下的工具。深色主题用同名的 `-dark` 色值替换界面色。

### Secondary

橙褐标出答错的选项。深色实验图以亮青和琥珀色区分曲线与参照，三维剖面以金色表示入射束，青色表示飞向探测器的信号。

### Neutral

页面用冷灰，导航和面板用纸色。正文、说明和辅助信息依次用墨蓝、蓝灰和灰蓝。细线分隔内容，浅蓝灰衬托次要操作，天蓝色在镜筒后方柔化背景。

**The 灰度保真 Rule.** 切换外观时保留样品灰度和实验画布的配色，比例尺与图像标记独立叠加。

## Typography

中文正文优先使用苹方或微软雅黑。常规页标题随窗口缩放，课文标题另用较窄的字号区间（28–37px）。课文段落加大行距，宽度不超过 600px 时字号收至 16px。

**The 读数对齐 Rule.** 全页数字启用等宽排列，参数值和单位共用等宽字体，标签与读数沿基线对齐。

## Layout

- 通用内容居中，宽度上限为 1240px。组内间距紧，课文按节留白。侧边距在 1050、880、365px 三个宽度以下依次收至 24、18、12px。
- 整机探索的说明和模型各占 39% 和 61%。宽度不超过 820px 时，依次显示引言、模型和部件说明。
- 教程正文最宽 745px。宽度不超过 880px 时收起左侧目录，主导航改为双列菜单，保留课文顶部的返回入口。
- 虚拟电镜右栏宽 300–360px。宽度不超过 940px 时，视场吸附在页头下，参数移至下方。高度也不超过 500px 时解除吸附，给横屏操作留出空间。

## Elevation & Depth

**The 浮层投影 Rule.** 正文和面板靠底色与细边线分层，浮在内容上的部件标签、工具条、菜单和抽屉使用柔和投影。

## Shapes

分段选项、输入框、按钮和面板的圆角依次增大。引线以圆点收尾，滑块以空心圆标明位置。图标使用圆头、圆角的 SVG 线条，描边跟随文字颜色。

## Components

- **操作按钮** 用实色突出下一步，浅底承载并列操作，透明底链接相关内容。常规按钮最小高度为 44px。键盘焦点环宽 3px，外移 3px。
- **导航与搜索** 用底线追踪当前页，窄屏用浅青底标出当前位置。搜索框位于右侧抽屉，输入时更新下方结果。
- **部件标注** 选中后填充青绿，细线连接镜筒。静态预览把标签排成可换行的按钮组。
- **参数控件** 用深浅反转表示通道选择。滑杆已走过的部分填充青绿，右上方显示对应读数。
- **对照视场** 左侧为参照，右侧为当前图像。两侧各有比例尺，中央用亮青竖线分隔。
- **动效** 短过渡用于悬停反馈，较长过渡用于导航底线和展开指示。减少动态效果时，取消界面过渡，电子运动默认暂停。

## Do's and Don'ts

- **Do** 在模拟图像上保留来源标记，给实测图注明采样尺度。
- **Do** 用文字解释答题结果，辅以选项边框和底色。
- **Don't** 随界面主题给灰度样品图着色。
- **Don't** 用颜色作为答题结果的唯一提示。
