# Markdown Viewer

English | [简体中文](README.zh-CN.md)

A read-only macOS desktop viewer for local Markdown files, built for technical documents with a lot of Mermaid diagrams. Open several files, switch between them in a list, and read them with a clean render, a floating heading Outline and diagrams that hold up in dark mode and at any size. It never edits your files.

## Features

- **Document List**: the open files on the left, in the order you opened them. Click to switch, close any one, and tell same-named files apart by their parent folder. Hover for the full path; drag the edge to resize.
- **Opening files**: with File › Open… (⌘O) in the menu bar (several at once), by dragging files onto the window, or from Finder ("Open With" or a double-click on `.md` / `.markdown`). A running app takes the file into its window instead of starting a second copy.
- **Rendering**: GitHub Flavored Markdown (tables, task lists, strikethrough, autolinks, footnotes), syntax-highlighted code, hidden YAML front-matter, and inline HTML with scripts stripped.
- **Diagrams**: every Mermaid diagram type. A broken diagram shows its error and source in place while the rest of the Document renders. Colors follow the light/dark theme; click a diagram to zoom and pan, and copy its source with one click. Diagrams render as they scroll into view, so long Documents open at once.
- **Outline**: the H1–H4 headings, collapsed into a button in the content's top-right corner; click it to open them as a floating panel over the Document. Click a heading to scroll smoothly (the panel stays open), see the heading you are reading highlighted, and fold branches. Click the Document to collapse it. Hidden when a Document has no headings.
- **Links and images**: local images by relative or absolute path; `#anchor` links scroll within the Document; links to another `.md` open it in the app (and scroll to its anchor); `http(s)` links open in your browser.
- **Live reload**: a file saved in another editor re-renders and keeps its scroll position. A deleted file stays in the list as missing and comes back when the file does.
- **Session**: on relaunch, the Document List, the Active Document, each Document's scroll position, the window size and the Document List's width come back. The Outline starts collapsed.
- **Theme and find**: follows the system light/dark mode live. Cmd+F finds in the Document, with a match count and Enter / Shift+Enter to step through matches.

## Tech Stack

| Part | Technology | Role |
| --- | --- | --- |
| Desktop shell | [MyGo](https://mygo.run) `1.0.0-beta.9`, Go | Native window on the system WebView (WKWebView), file dialogs, drag and drop, "Open With", single instance, file watching, Session storage |
| UI | [Vue 3](https://vuejs.org), [TypeScript](https://www.typescriptlang.org), [Vite](https://vite.dev) | The Document List, content view, Outline and find bar |
| Markdown | [markdown-it](https://github.com/markdown-it/markdown-it) with [@mdit](https://mdit-plugins.github.io) footnote and task list plugins | Parsing GFM into HTML and the Outline |
| Code highlighting | [Shiki](https://shiki.style) | VS Code-grade highlighting, with rarely used languages loaded on demand |
| Diagrams | [Mermaid](https://mermaid.js.org) | Rendering `mermaid` code blocks, lazily and in the current theme |
| Safety | [DOMPurify](https://github.com/cure53/DOMPurify) | Stripping scripts and event handlers from rendered HTML |
| Tooling | [Bun](https://bun.sh), [Vitest](https://vitest.dev) + jsdom, vue-tsc, stylelint, `go test` | Package management, tests, type and style checks |

All Markdown rendering happens in the frontend; the Go service only provides local capabilities such as reading files, watching them and serving local images. See [ADR 0001](docs/adr/0001-render-markdown-in-frontend.md) for why, and [`GLOSSARY.md`](GLOSSARY.md) for the terms used in the code.

## Requirements

- macOS 12 or later
- Go (any recent version; `GOTOOLCHAIN=auto`, the default, downloads the Go version `go.mod` asks for)
- [Bun](https://bun.sh)

Run `bun install` once. `mygo doctor` (`./node_modules/.bin/mygo doctor`) checks the toolchain.

## Commands

Run these from the repo root.

| Command | What it does |
| --- | --- |
| `bun run dev` | Runs the app with Go rebuilds and Vite HMR (`bun run dev:web` serves the page alone in a browser) |
| `bun run check` | Every gate: typecheck, boundary check, stylelint, Vitest, `go vet`, `go test`, `vite build`. The pre-commit hook (installed by `bun install`) runs it |
| `bun run test` | Vitest (frontend) |
| `go test ./...` | Go service tests |
| `bun run typecheck` | `vue-tsc --noEmit` |
| `bun run build` | Builds the `.app` and the DMG into `build/darwin-<arch>/` (`bun run build -skip-dmg` skips the DMG) |
| `bun run build:web` | Typecheck + `vite build` only |
| `fixtures/kitchen-sink.md` | Open it in the app for the manual GUI checklist |
| `bun run generate` | Regenerates `src/mygo.ts`, the typed Go client, after you change the Go service (commit it; never edit it by hand) |

## Packaging

`bun run build` writes `build/darwin-<arch>/Markdown Viewer.app` and `markdown-viewer-<version>-<arch>.dmg`. The app is signed ad hoc, so on another Mac Gatekeeper asks for confirmation the first time it opens.

Packaging is configured in `mygo.config.ts`:

- `identifier`: the bundle id, `run.local.markdownviewer`. Change it to a reverse-DNS name you own.
- `icon`: `resources/icon.png`, rendered from `resources/icon.svg` with `rsvg-convert -w 1024 -h 1024 resources/icon.svg -o resources/icon.png`.
- `fileAssociations`: declares the app as a Viewer for `md` and `markdown`. Finder lists it under "Open With" once LaunchServices has registered the app, which happens after you copy it to `/Applications` and launch it once.

## License

[MIT](LICENSE) © 2026 zhuxubin
