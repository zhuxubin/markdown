# 01: 项目骨架：打开并渲染一个 Document

**What to build:** 用 MyGo `v1.0.0-beta.9` 的 `web` 模板，接入 Vue 3、Vite 和 TypeScript，搭好三栏布局的外壳。用户通过打开对话框选择一个 `.md` 文件后，内容区按 GFM 渲染它，窗口标题显示文件名。同时搭好三条测试边界（Workspace、渲染管线、Go 服务层），每条边界写好第一个测试，作为后续任务的模板。

**Blocked by:** None (can start immediately)

**Status:** done

- [ ] MyGo 版本锁定在 `v1.0.0-beta.9`，`bun run dev` 可以启动应用并支持热更新 (needs manual check)
- [ ] 前端用 Vue 3，界面有三栏的外壳：左栏、内容区、右栏占位 (needs manual check)
- [x] Go 服务通过绑定暴露“弹出打开对话框”和“读取文档”两个方法，并生成类型化的 TS 客户端
- [x] 选中一个 `.md` 后，内容区按 GFM 正确渲染标题、列表、表格、任务列表、删除线、自动链接、脚注、引用和行内代码
- [ ] 窗口标题显示 Active Document 的文件名 (needs manual check)
- [x] 渲染管线是独立模块，接口是“Markdown 原文 + 文档路径 → HTML + Outline 数据”，后者此时可以先返回空
- [x] Workspace 是独立的纯 TS 模块，Go 后端作为接口注入
- [x] Vitest 能运行渲染管线和 Workspace 的测试，`go test` 能运行 Go 服务层的测试，三条边界各至少有一个通过的测试
