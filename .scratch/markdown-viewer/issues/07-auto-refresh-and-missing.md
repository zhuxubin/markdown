# 07: 自动刷新与 Missing Document

**What to build:** 用其他编辑器修改一个已打开的 **Document** 后，它会自动重新渲染并保持滚动位置。文件被删除或移走后，它在列表里显示为 **Missing Document**；文件恢复到原路径后，自动变回正常文档。

**Blocked by:** 02

**Status:** done

- [x] Go 端对已打开文档所在的目录做 `WatchFiles` 监听。打开或关闭文档时增减监听；同一个目录只监听一次
- [x] 文件内容变化时，Go 向前端发送“变化”事件，并做去抖，兼容编辑器“写临时文件再重命名”的保存方式
- [ ] Active Document 变化时，重新渲染并保持滚动位置（文档变短时滚到末尾）；非 Active 的文档在下次激活时读取最新内容 (needs manual check)
- [ ] 文件被删除或移走时，发送“丢失”事件，列表项显示为 Missing Document（视觉上有区分）。它若是 Active Document，内容区显示“文件已不存在”及其路径 (needs manual check)
- [x] 文件恢复到原路径时，发送“恢复”事件，自动变回正常文档并重新渲染
- [x] `go test` 在临时目录中覆盖修改、删除、恢复三种事件；Workspace 的测试覆盖标记丢失和恢复
