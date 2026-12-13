# Markdown Viewer

[English](README.md) | 简体中文

一个桌面 Markdown 查看器，支持 macOS（Apple Silicon 和 Intel）和 Windows，用来阅读本地 Markdown 文件，特别适合含有大量 Mermaid 图的技术文档。可以同时打开多个文件，在左侧列表里切换。渲染排版整洁，标题大纲以悬浮面板显示。图表在暗色模式下看得清，多大的图都能放大细看。也可以编辑：左边写 Markdown 源码，右边实时预览，顶部有工具栏。改动只有在你保存时才写入文件。

## 功能

- **Document List（文档列表）**：左侧按打开顺序列出已打开的文件。
  - 点击切换，任意一项都可以单独关闭。
  - 同名文件会附上父目录名，方便区分。
  - 有未保存的改动时，条目上打一个点。
  - 鼠标悬停显示完整路径，拖动边缘可以调整宽度。
- **打开文件**：有三种方式：用菜单栏的 File › Open…（⌘O / Ctrl+O，可多选）、把文件拖进窗口、在 Finder 或文件资源管理器里“打开方式”或双击 `.md` / `.markdown`。程序已在运行时，新文件会加进原有窗口，不会再启动一个程序。
- **阅读与编辑**：文档上方有一条栏，右侧是 Read / Edit 切换（⌘E / Ctrl+E）。编辑模式下内容区分成左右两栏：左边是 Markdown 源码，右边是实时预览；两栏同步滚动——滚哪一侧就带另一侧，首尾也对齐。拖动中间的分隔条可以调整宽度，宽度会被记住。
- **编辑**：一个朴素的文本编辑器，顶部带 Markdown 工具栏（粗体、斜体、删除线、行内代码，标题，引用，无序/有序/任务列表，链接、图片、代码块、表格、分隔线，撤销、重做），常用操作有快捷键（⌘B / ⌘I / ⌘K），Tab 缩进。只有用 File › Save（⌘S / Ctrl+S）、Save 按钮或工具栏保存时才写文件，文件原有的换行符（Windows 的 CRLF）保持不变。
- **渲染**：
  - 支持 GitHub Flavored Markdown，包括表格、任务列表、删除线、自动链接和脚注。
  - 代码块按语言高亮。
  - 隐藏文件开头的 YAML front-matter。
  - 内嵌 HTML 正常显示，其中的脚本会被移除。
- **Diagram（图表）**：
  - 支持所有 Mermaid 图类型。
  - 某张图语法写错时，会在原位显示错误信息和源码，文档其余部分照常渲染。
  - 配色跟随亮色/暗色主题。
  - 点击图表可以放大、拖动，也可以一键复制源码。
  - 图表滚动到可见区域时才渲染，所以长文档也能立即打开。
- **Outline（大纲）**：H1–H4 标题，默认收起成内容区右上角的一个按钮，点击后以悬浮面板盖在文档上方展开。
  - 点击标题平滑滚动过去，面板保持展开；点击正文收起面板。
  - 高亮当前正在阅读的标题。
  - 各分支可以折叠。
  - 文档没有标题时自动隐藏。
- **链接与图片**：
  - 本地图片可以用相对路径或绝对路径引用，宽度不超过正文栏；点击图片可以放大，和图表一样支持缩放和拖动。
  - `#锚点` 链接在文档内滚动到对应位置。
  - 指向其他 `.md` 的链接会在本程序中打开该文件，并滚动到锚点。
  - `http(s)` 链接用默认浏览器打开。
- **自动刷新**：
  - 用其他编辑器保存文件后，文档自动重新渲染，并保持滚动位置。
  - 有未保存的改动时不会覆盖：栏上会出现“Changed on disk”，点 Reload 才丢弃草稿重读。
  - 文件被删除后，它仍留在列表中，标记为丢失；文件恢复后自动变回正常文档。
- **Session（会话）**：重启后恢复 Document List、Active Document（当前文档）、每个文档的滚动位置、窗口大小、左侧栏宽度和阅读/编辑模式。Outline 每次启动都是收起的。
- **主题与查找**：
  - 亮色/暗色模式实时跟随系统。
  - Cmd+F（Windows 上是 Ctrl+F）在文档内查找，显示匹配数，按 Enter / Shift+Enter 在匹配之间跳转。

## 技术栈

| 部分 | 技术 | 作用 |
| --- | --- | --- |
| 桌面外壳 | [MyGo](https://mygo.run) `1.0.0-beta.9`、Go | 基于系统 WebView 的原生窗口（macOS 用 WKWebView，Windows 用 WebView2）；负责文件对话框、拖放、“用此程序打开”、单实例、文件监听和 Session 存储 |
| 界面 | [Vue 3](https://vuejs.org)、[TypeScript](https://www.typescriptlang.org)、[Vite](https://vite.dev) | 实现 Document List、内容区、编辑器、工具栏、Outline 和查找栏 |
| Markdown | [markdown-it](https://github.com/markdown-it/markdown-it)，以及 [@mdit](https://mdit-plugins.github.io) 的脚注、任务列表插件 | 把 GFM 解析成 HTML 和 Outline |
| 代码高亮 | [Shiki](https://shiki.style) | VS Code 同款高亮；不常用的语言按需加载 |
| 图表 | [Mermaid](https://mermaid.js.org) | 渲染 `mermaid` 代码块；懒加载，并跟随当前主题 |
| 安全 | [DOMPurify](https://github.com/cure53/DOMPurify) | 从渲染出的 HTML 中移除脚本和事件属性 |
| 工具链 | [Bun](https://bun.sh)、[Vitest](https://vitest.dev) + jsdom、vue-tsc、stylelint、`go test` | 包管理、测试、类型检查和样式检查 |

Markdown 渲染全部在前端完成，所以编辑时的预览和阅读共用同一条渲染链路。Go 服务只提供本地能力，比如读写文件、监听文件变化、提供本地图片。原因见 [ADR 0001](docs/adr/0001-render-markdown-in-frontend.md) 和 [ADR 0002](docs/adr/0002-edit-in-frontend-save-explicitly.md)，代码中用到的术语见 [`GLOSSARY.md`](GLOSSARY.md)。

## 支持的平台

| 平台 | 构建目标 | 状态 |
| --- | --- | --- |
| macOS 12 或更高版本，Apple Silicon 和 Intel | 一个通用（universal）应用（`darwin/universal`） | 在 Intel Mac 上开发；通用包同时包含两种架构，Apple Silicon 还没在真机上验证 |
| Windows 10 和 11，x64 和 ARM64 | `windows/amd64`、`windows/arm64` | 能构建，单元测试通过；还没在真机上验证 |

本程序依赖 [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)。Windows 11 自带；Windows 10 上如果没有，需要先安装。不支持 Linux。

## 开发环境要求

- Go：较新的版本都可以。默认的 `GOTOOLCHAIN=auto` 会自动下载 `go.mod` 要求的 Go 版本。
- [Bun](https://bun.sh)

首次使用先运行一次 `bun install`。用 `mygo doctor`（`./node_modules/.bin/mygo doctor`）检查工具链。

## 常用命令

以下命令都在仓库根目录运行。

| 命令 | 作用 |
| --- | --- |
| `bun run dev` | 运行程序，Go 改动自动重新编译，前端支持 Vite 热更新（`bun run dev:web` 只在浏览器里运行页面） |
| `bun run check` | 跑全部检查：类型检查、边界检查、stylelint、Vitest、`go vet`、`go test`、`vite build`。pre-commit 钩子会运行它，钩子由 `bun install` 安装 |
| `bun run test` | 运行 Vitest（前端测试） |
| `go test ./...` | 运行 Go 服务的测试 |
| `bun run typecheck` | 运行 `vue-tsc --noEmit` |
| `bun run build` | 构建 macOS 通用 `.app` 和 DMG（Apple Silicon + Intel），输出到 `build/darwin-universal/`（`bun run build -skip-dmg` 跳过 DMG） |
| `bun run build:mac-arm64` / `build:mac-x64` | 只构建一种 Mac 架构，输出到 `build/darwin-arm64/` 或 `build/darwin-amd64/` |
| `bun run build:windows` | 构建 Windows x64 和 ARM64 的 `Markdown Viewer.exe`，输出到 `build/windows-<arch>/`；装有 NSIS 时还会生成安装包 |
| `bun run build:web` | 只跑类型检查和 `vite build` |
| `fixtures/kitchen-sink.md` | 在程序中打开它，按文末清单做人工验收 |
| `bun run generate` | 修改 Go 服务后运行，重新生成带类型的 Go 客户端 `src/mygo.ts`。生成的文件要提交，不要手动修改 |

## 打包

所有目标都能在任意机器上编译（MyGo 不需要 cgo）。

- **macOS**：`bun run build` 生成 `build/darwin-universal/Markdown Viewer.app` 和 `markdown-viewer-<version>.dmg`，Apple Silicon 和 Intel 的 Mac 都能运行。签名和生成 DMG 需要在 Mac 上进行。程序使用 ad hoc 签名，在别的 Mac 上第一次打开时，Gatekeeper 会要求确认。
- **Windows**：`bun run build:windows` 生成 `build/windows-<arch>/Markdown Viewer.exe`；装有 [NSIS](https://nsis.sourceforge.io) 时，还会生成安装包 `markdown-viewer-setup-<version>-<arch>.exe`，安装时会注册 `.md` / `.markdown` 的文件关联。在 Windows 上 `mygo build` 会自动下载 NSIS；在 Mac 上要先 `brew install makensis`，否则构建会跳过安装包并给出提示。exe 没有签名，第一次运行时 SmartScreen 会弹出警告。

打包配置在 `mygo.config.ts` 中：

- `identifier`：bundle id，目前是 `run.local.markdownviewer`。请改成你自己拥有的反向域名。
- `icon`：`resources/icon.png`。它由 `resources/icon.svg` 用 `rsvg-convert -w 1024 -h 1024 resources/icon.svg -o resources/icon.png` 渲染生成。
- `fileAssociations`：把本程序声明为 `md` 和 `markdown` 文件的查看器（Viewer）。在 macOS 上，程序需要先被 LaunchServices 注册，Finder 才会在“打开方式”里列出它：把它复制到 `/Applications` 并启动一次即可完成注册。在 Windows 上，安装包会完成注册，文件资源管理器的“打开方式”里就会出现它。

## CI 与发布

GitHub Actions 会在 GitHub 的机器上打包：

- **每次推送到 `main` 或提交 PR**（`.github/workflows/ci.yml`）：先跑 `bun run check`，再打出 macOS 通用 DMG，以及 Windows x64 和 ARM64 的安装包与免安装 zip。在本次运行页面的 *Artifacts* 里下载，保留 14 天。
- **推送版本 tag**（`.github/workflows/release.yml`）：打出同样的文件，挂到一个 GitHub Release 草稿上。在 Releases 页面检查无误后，点发布。

版本号只在一处维护：`package.json` 里的 `"version"`，`mygo.config.ts` 会读取它。发布新版本：

```sh
bun pm version patch    # 0.1.0 → 0.1.1，同时提交并打 tag v0.1.1（minor 是 0.2.0，major 是 1.0.0）
git push --follow-tags  # 推送提交和 tag，release.yml 会打包并生成 Release 草稿
```

如果 tag 和 `package.json` 的版本号不一致，发布会在打包前直接失败。

安装包目前没有代码签名。macOS 上第一次打开会被 Gatekeeper 拦截：右键点应用选“打开”（或在“系统设置 › 隐私与安全性”里允许）。Windows 上 SmartScreen 会提示风险：点“更多信息 › 仍要运行”。

## 开源协议

[MIT](LICENSE) © 2026 zhuxubin
