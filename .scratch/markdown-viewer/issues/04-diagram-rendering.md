# 04: Diagram 渲染

**What to build:** `mermaid` 代码块渲染成 **Diagram**。所有 Mermaid 图类型都能渲染；只有进入可视区域才渲染；语法错误时在原位显示错误和源码；点击放大后可以缩放和拖动；可以复制源码。

**Blocked by:** 01

**Status:** done

- [x] 渲染管线把 `mermaid` 代码块输出为保留源码的 Diagram 占位节点（有测试覆盖）
- [ ] Diagram 渲染器用 IntersectionObserver 懒渲染：打开含 50 张图的文档时，首屏立即可用，滚动流畅 (needs manual check)
- [ ] 手动验收以下图类型都能正确渲染：流程图、时序图、类图、状态图、ER 图、甘特图、饼图、思维导图、时间线、象限图、Git 图 (needs manual check)
- [x] 某个块语法错误时，原位显示错误信息和源码，文档的其他部分（包括其他 Diagram）照常渲染
- [ ] 点击 Diagram 打开放大查看层，支持滚轮缩放、拖动平移和重置；按 Esc 或点击背景关闭 (needs manual check)
- [x] 每张 Diagram 都有复制源码按钮，复制成功有反馈
- [x] Diagram 渲染器提供“按指定主题重新渲染已渲染的图”的接口，供 09 号任务使用
- [x] 同一个文档里的多张图互不干扰（id 唯一，样式不串）
