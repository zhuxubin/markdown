# 05: Outline

**What to build:** 内容区右侧显示 **Outline**，由 H1–H4 标题生成。可以按层级折叠；点击标题平滑滚动到对应位置；滚动时高亮当前所在的标题；文档没有标题时隐藏；栏宽可以拖动，也可以收起。

**Blocked by:** 01

**Status:** done

- [x] 渲染管线输出的 Outline 数据包含层级、文本和锚点 id，且与 HTML 里标题的 id 一致；重名标题加序号后缀（有测试覆盖）
- [ ] Outline 显示 H1–H4 的树，分支可以折叠和展开 (needs manual check)
- [ ] 点击 Outline 中的一项，平滑滚动到对应标题 (needs manual check)
- [ ] 滚动阅读时，Outline 高亮当前所在的标题；当前标题超出 Outline 栏的可见区域时，Outline 自动滚动跟随 (needs manual check)
- [ ] 文档没有任何 H1–H4 标题时，Outline 栏隐藏 (needs manual check)
- [ ] Outline 栏宽可以拖动调整，也可以收起和展开 (needs manual check)
- [x] 标题文本里含行内代码、链接或强调时，Outline 只显示纯文本
