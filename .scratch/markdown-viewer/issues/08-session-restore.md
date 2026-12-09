# 08: Session 恢复

**What to build:** 程序退出时保存 **Session**，下次启动时恢复：**Document List**、**Active Document**、每个文档的滚动位置、窗口大小和两侧栏宽度。恢复时如果某个文档已经不存在，就标为 **Missing Document**。

**Blocked by:** 07

**Status:** done

- [x] Go 端在应用配置目录下读写 Session 的 JSON 文件；文件损坏或不存在时，按空 Session 启动，不崩溃（有 `go test` 覆盖读写往返和损坏文件）
- [ ] 列表、Active Document 和栏宽变化时，节流保存；滚动位置也节流保存；退出前强制保存一次 (needs manual check)
- [ ] 启动时恢复 Document List 的顺序和 Active Document，并让 Active Document 回到上次的滚动位置；其他文档激活时回到各自的位置 (needs manual check)
- [ ] 恢复窗口大小和两侧栏的宽度，包括 Outline 的收起状态 (needs manual check)
- [x] 恢复时已不存在的文档标为 Missing Document，并保留在列表中
- [ ] 通过 Finder 双击启动程序时，先恢复 Session，再打开传入的文件并把它设为 Active Document (needs manual check)
- [x] Workspace 的测试覆盖 Session 的导出和恢复，包括恢复时文件不存在的情况
