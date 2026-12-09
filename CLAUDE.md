## Development

A MyGo `1.0.0-beta.9` desktop app: Go service at the root (`main.go`, `docs.go`), Vue 3 + Vite + TypeScript frontend in `src/`. Run commands from the repo root; Go needs `GOTOOLCHAIN=auto` (the default).

- `bun run dev`: run the app with Go rebuilds and Vite HMR (`bun run dev:web` for the page alone in a browser)
- `bun run test`: Vitest. `go test ./...`: Go service tests
- `bun run typecheck`: `vue-tsc --noEmit`
- `bun run build`: `.app` + DMG in `build/` (`bun run build -skip-dmg` to skip the DMG). `bun run build:web`: typecheck + `vite build` only
- `bun run generate`: regenerate `src/mygo.ts` (the typed Go client; never edit it, commit it) after changing the Go service

Layout and test seams (tests sit next to the module, named `<module>.test.ts` / `<file>_test.go`):

- `src/workspace/`: the Workspace and the Session (pure TS; the Go service is injected as `Backend` / `SessionBackend`). `useWorkspace.ts` is the only Vue glue; `main.ts` wires the native event sources (`connectFileEvents`, `connectOpenSources`)
- `src/render/`: the render pipeline (Markdown + Document path → HTML + Outline). Runs under jsdom
- `src/view/`: DOM helpers for the content pane that are not components (`keepScroll`: holding a scroll position or a heading across re-renders). Runs under jsdom
- `docs.go`: the Go service bound with `mygo.Bind`. Native-only parts (dialogs, shell, the window) sit behind interfaces so `go test` injects fakes
- `src/components/`: Vue components; they only read Workspace state and call its operations

Keep `mygo`, `mygo-runtime` and `mygo-cli` all at exactly `1.0.0-beta.9`, and `typescript` at `~5.9` (vue-tsc breaks on TS 7).

## Agent skills

### Issue tracker

Issues are tracked as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the five default triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
