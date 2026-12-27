# Markdown 查看器

一个桌面 Markdown 查看器：打开本地 Markdown 文件，渲染出来阅读，并重点保证 Mermaid 图的渲染质量。也可以切到编辑模式改文件，改动由用户显式保存。

## Language

**Document（文档）**:
用户在本程序中打开的一个本地 Markdown 文件，以其磁盘路径唯一标识。
_Avoid_: 文件、Tab、页面

**Document List（文档列表）**:
左侧栏中所有已打开的 **Document**，按当前显示顺序排列：新打开的追加到末尾，用户可拖动调整；同一路径只出现一次。顺序随 **Session** 保存。
_Avoid_: 文件列表、文件树、标签栏

**Active Document（当前文档）**:
**Document List** 中被选中、正在内容区渲染的那一个 **Document**；任意时刻至多一个。
_Avoid_: 当前文件、选中项

**Missing Document（丢失文档）**:
仍在 **Document List** 中、但其路径在磁盘上已不存在的 **Document**。
_Avoid_: 失效文件、坏链接

**Outline（大纲）**:
由 **Active Document** 的各级标题构成的导航目录，显示在内容区右侧，并高亮当前阅读位置所在的标题。
_Avoid_: 标题栏、TOC、目录树

**Diagram（图表）**:
**Document** 中一个 `mermaid` 代码块渲染出的图形。
_Avoid_: 图片、Mermaid 块、流程图（流程图只是其中一种）

**Session（会话）**:
程序退出时保存的 **Document List** 和 **Active Document**，下次启动时恢复。
_Avoid_: 工作区、历史记录

**Appearance（外观）**:
用户选择的配色设置：System（跟随系统，默认）、Light（浅色）或 Dark（深色）。选 Light 或 Dark 后不随系统切换改变，直到用户切回 System。
_Avoid_: 主题（**Theme** 指最终生效的明暗）、模式

**Theme（主题）**:
最终生效的明暗，只有 light 和 dark 两个值，由 **Appearance** 和系统设置共同决定。整个界面（内容、代码高亮、**Diagram** 与原生窗口外观）都跟随它。
_Avoid_: 外观、配色方案

**Mode（模式）**:
窗口当前是 **Read Mode** 还是 **Edit Mode**。整个窗口只有一个模式，切换 **Document** 不改变它，并随 **Session** 保存。
_Avoid_: 视图、状态、布局

**Read Mode（阅读模式）**:
只看渲染结果的模式，内容区占据整个窗口。

**Edit Mode（编辑模式）**:
左侧编辑 Markdown 源码、右侧实时预览渲染结果的模式，两栏之间可以拖动调整宽度。
_Avoid_: 编辑视图、分屏

**Editor（编辑器）**:
**Edit Mode** 左侧的源码输入区，持有光标和选区。不开软换行，一行源码就是一行。

**Preview（预览）**:
**Edit Mode** 右侧渲染出来的 **Document**，随 **Draft** 变化。

**Scroll Sync（滚动同步）**:
**Edit Mode** 下 **Editor** 与 **Preview** 一起滚动：滚哪一侧就带另一侧，两端对齐首尾。靠渲染块上的源码行号（`data-line`）换算位置，不按滚动比例。
_Avoid_: 联动、跟随滚动

**Toolbar（工具栏）**:
**Edit Mode** 下窗口顶部那一栏的左侧部分，按钮对 **Editor** 的选区套用 Markdown 语法。
_Avoid_: 菜单、按钮栏

**Draft（草稿）**:
**Editor** 里改了、还没写进磁盘的内容；每个 **Document** 至多一个。有草稿时预览渲染草稿，**Document List** 上打一个点。
_Avoid_: 缓存、未保存文件

**Unsaved Change（未保存改动）**:
**Draft** 存在的状态。离开 **Document**、关闭它或退出程序前，用户要决定保存还是丢弃。
_Avoid_: 脏数据、未提交
