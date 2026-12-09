# Markdown Viewer

A read-only macOS desktop viewer for local Markdown files, built for technical documents with a lot of Mermaid diagrams. The window has two panes: the Document List of open files on the left and the rendered Active Document (GFM, syntax highlighting, Mermaid) on the right, with the Outline of its headings behind a button in the top-right corner that opens it as a floating panel. You can open files with File › Open… (⌘O), by dragging them onto the window, or from Finder ("Open With" or a double-click on `.md` / `.markdown`). Files reload when another editor changes them, and the Session is restored on relaunch.

It is a [MyGo](https://mygo.run) `1.0.0-beta.9` app: a Go service at the repo root (`main.go`, `docs.go`) and a Vue 3 + Vite + TypeScript frontend in `src/`. See `GLOSSARY.md` for the terms used in the code.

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
