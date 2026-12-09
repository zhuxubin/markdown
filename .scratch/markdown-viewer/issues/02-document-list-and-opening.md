# 02: Document List 与多种打开方式

**What to build:** 左侧的 **Document List** 显示所有已打开的 **Document**。用户可以用三种方式打开文档：打开对话框（可多选）、拖入窗口、从 Finder 或 Dock 打开。同一个路径只出现一次，可以单独关闭任一项，点击切换 **Active Document**，同名文件通过父目录区分。

**Blocked by:** 01

**Status:** done

- [ ] 打开对话框支持多选，并过滤出 `.md` 和 `.markdown` (needs manual check)
- [ ] 把文件拖入窗口即可打开（用 `onFileDrop` 拿到真实路径）；拖入文件夹时提示“暂不支持文件夹”；非 Markdown 文件被忽略 (needs manual check)
- [ ] 注册了 `OnOpenFile` 和单实例锁：程序运行中时，从命令行、Dock 拖放或第二次启动传入的文件，都会加进已有窗口 (needs manual check)
- [x] 打开一个已在列表中的路径时，直接切换过去，不新增一项
- [ ] 列表按打开顺序排列，Active Document 有明显的高亮 (needs manual check)
- [x] 每一项可以单独关闭；关闭 Active Document 时自动选中相邻一项；全部关闭后显示一个引导打开文件的空状态
- [ ] 同名文档显示能区分它们的父目录（`README.md — a`）；鼠标悬停显示完整路径 (needs manual check)
- [ ] 左侧栏宽度可以拖动调整 (needs manual check)
- [x] Workspace 的测试覆盖：去重、激活、关闭后的相邻选择、重名显示名（包括需要向上多取几级目录的情况）
