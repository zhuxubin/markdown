# Markdown Viewer

English | [简体中文](README.zh-CN.md)

A desktop viewer for local Markdown files, for macOS (Apple Silicon and Intel) and Windows, built for technical documents with a lot of Mermaid diagrams. Open several files, switch between them in a list, and read them with a clean render, a floating heading Outline and diagrams that hold up in dark mode and at any size. It can also edit them: a source editor on the left, a live preview on the right, and a Markdown toolbar. Files are written only when you save.

## Features

- **Document List**: the open files on the left, in the order you opened them. Click to switch, close any one, and tell same-named files apart by their parent folder. A dot marks an unsaved change. Hover for the full path; drag the edge to resize.
- **Opening files**: with File › Open… (⌘O / Ctrl+O) in the menu bar (several at once), by dragging files onto the window, or from Finder or File Explorer ("Open With" or a double-click on `.md` / `.markdown`). A running app takes the file into its window instead of starting a second copy.
- **Reading and editing**: a Read / Edit switch in the bar above the Document (⌘E / Ctrl+E). Edit mode splits the content into the Markdown source on the left and its live preview on the right; the two scroll together, whichever one you scroll, and their ends meet. Drag the divider to resize, and the width is remembered.
- **Editing**: a plain text editor with a Markdown toolbar (bold, italic, strikethrough, inline code, headings, quote, bullet, numbered and task lists, link, image, code block, table, divider, undo, redo) and the matching shortcuts (⌘B / ⌘I / ⌘K). Tab indents. Nothing is written to disk until you save with File › Save (⌘S / Ctrl+S), the Save button or the toolbar, so a file's line endings survive untouched.
- **Rendering**: GitHub Flavored Markdown (tables, task lists, strikethrough, autolinks, footnotes), syntax-highlighted code, hidden YAML front-matter, and inline HTML with scripts stripped.
- **Diagrams**: every Mermaid diagram type. A broken diagram shows its error and source in place while the rest of the Document renders. Colors follow the light/dark theme; click a diagram to zoom and pan, and copy its source with one click. Diagrams render as they scroll into view, so long Documents open at once.
- **Outline**: the H1–H4 headings, collapsed into a button in the content's top-right corner; click it to open them as a floating panel over the Document. Click a heading to scroll smoothly (the panel stays open), see the heading you are reading highlighted, and fold branches. Click the Document to collapse it. Hidden when a Document has no headings.
- **Links and images**: local images by relative or absolute path, scaled to the column; click one to enlarge it and zoom and pan like a diagram; `#anchor` links scroll within the Document; links to another `.md` open it in the app (and scroll to its anchor); `http(s)` links open in your browser.
- **Live reload**: a file saved in another editor re-renders and keeps its scroll position. While you have unsaved changes it is not read over them: the bar offers a Reload instead. A deleted file stays in the list as missing and comes back when the file does.
- **Session**: on relaunch, the Document List, the Active Document, each Document's scroll position, the window size, the Document List's width and the Read / Edit mode come back. The Outline starts collapsed.
- **Theme and find**: follows the system light/dark mode live. Cmd+F (Ctrl+F on Windows) finds in the Document, with a match count and Enter / Shift+Enter to step through matches.

## Tech Stack

| Part | Technology | Role |
| --- | --- | --- |
| Desktop shell | [MyGo](https://mygo.run) `1.0.0-beta.9`, Go | Native window on the system WebView (WKWebView on macOS, WebView2 on Windows), file dialogs, drag and drop, "Open With", single instance, file watching, Session storage |
| UI | [Vue 3](https://vuejs.org), [TypeScript](https://www.typescriptlang.org), [Vite](https://vite.dev) | The Document List, content view, Outline and find bar |
| Markdown | [markdown-it](https://github.com/markdown-it/markdown-it) with [@mdit](https://mdit-plugins.github.io) footnote and task list plugins | Parsing GFM into HTML and the Outline |
| Code highlighting | [Shiki](https://shiki.style) | VS Code-grade highlighting, with rarely used languages loaded on demand |
| Diagrams | [Mermaid](https://mermaid.js.org) | Rendering `mermaid` code blocks, lazily and in the current theme |
| Safety | [DOMPurify](https://github.com/cure53/DOMPurify) | Stripping scripts and event handlers from rendered HTML |
| Tooling | [Bun](https://bun.sh), [Vitest](https://vitest.dev) + jsdom, vue-tsc, stylelint, `go test` | Package management, tests, type and style checks |

All Markdown rendering happens in the frontend, so the editing preview and the reading view share one pipeline; the Go service only provides local capabilities such as reading and writing files, watching them and serving local images. See [ADR 0001](docs/adr/0001-render-markdown-in-frontend.md) and [ADR 0002](docs/adr/0002-edit-in-frontend-save-explicitly.md) for why, and [`GLOSSARY.md`](GLOSSARY.md) for the terms used in the code.

## Platforms

| Platform | Build | Status |
| --- | --- | --- |
| macOS 12 or later, Apple Silicon and Intel | one universal app (`darwin/universal`) | Developed on an Intel Mac; the universal build holds both architectures, Apple Silicon not yet checked on a real machine |
| Windows 10 and 11, x64 and ARM64 | `windows/amd64`, `windows/arm64` | Builds and passes the unit tests; not yet checked on a real machine |

Windows 11 includes the [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) the app runs on; on Windows 10, install it if it is missing. Linux is not supported.

## Requirements (development)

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
| `bun run build` | Builds the universal macOS `.app` and DMG (Apple Silicon + Intel) into `build/darwin-universal/` (`bun run build -skip-dmg` skips the DMG) |
| `bun run build:mac-arm64` / `build:mac-x64` | Builds for one Mac architecture only, into `build/darwin-arm64/` or `build/darwin-amd64/` |
| `bun run build:windows` | Builds `Markdown Viewer.exe` for Windows x64 and ARM64 into `build/windows-<arch>/`, plus an installer where NSIS is installed |
| `bun run build:web` | Typecheck + `vite build` only |
| `fixtures/kitchen-sink.md` | Open it in the app for the manual GUI checklist |
| `bun run generate` | Regenerates `src/mygo.ts`, the typed Go client, after you change the Go service (commit it; never edit it by hand) |

## Packaging

Every target compiles from any machine (MyGo needs no cgo).

- **macOS**: `bun run build` writes `build/darwin-universal/Markdown Viewer.app` and `markdown-viewer-<version>.dmg`, which run on Apple Silicon and Intel Macs. Signing and the DMG need a Mac. The app is signed ad hoc, so on another Mac Gatekeeper asks for confirmation the first time it opens.
- **Windows**: `bun run build:windows` writes `build/windows-<arch>/Markdown Viewer.exe` and, with [NSIS](https://nsis.sourceforge.io), the installer `markdown-viewer-setup-<version>-<arch>.exe`, which also registers the `.md` / `.markdown` file association. On Windows `mygo build` downloads NSIS itself; on a Mac, `brew install makensis` first, or the build skips the installer with a note. The executable is unsigned, so SmartScreen warns the first time it runs.

Packaging is configured in `mygo.config.ts`:

- `identifier`: the bundle id, `run.local.markdownviewer`. Change it to a reverse-DNS name you own.
- `icon`: `resources/icon.png`, rendered from `resources/icon.svg` with `rsvg-convert -w 1024 -h 1024 resources/icon.svg -o resources/icon.png`.
- `fileAssociations`: declares the app as a Viewer for `md` and `markdown`. On macOS, Finder lists it under "Open With" once LaunchServices has registered the app, which happens after you copy it to `/Applications` and launch it once. On Windows, the installer registers it, so File Explorer lists it under "Open with".

## CI and Releases

GitHub Actions builds the apps on GitHub's machines:

- **Every push to `main` and every pull request** (`.github/workflows/ci.yml`) runs `bun run check`, then builds the macOS DMG (universal) and the Windows installers and portable zips (x64 and ARM64). Download them from the run's page under *Artifacts*; they are kept for 14 days.
- **A version tag** (`.github/workflows/release.yml`) builds the same files and attaches them to a draft GitHub Release. Check it on the Releases page and publish it.

The version lives in one place, `"version"` in `package.json`; `mygo.config.ts` reads it. To release a new version:

```sh
bun pm version patch    # 0.1.0 → 0.1.1, commits it and tags v0.1.1 (minor → 0.2.0, major → 1.0.0)
git push --follow-tags  # pushes the commit and the tag; release.yml builds the draft release
```

A tag that does not match `package.json`'s version fails the release before anything is built.

The apps are not code-signed yet. On macOS, Gatekeeper blocks the first launch: right-click the app and choose *Open* (or allow it in System Settings › Privacy & Security). On Windows, SmartScreen warns: choose *More info › Run anyway*.

## License

[MIT](LICENSE) © 2026 zhuxubin
