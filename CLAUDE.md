## Development

A MyGo `1.0.0-beta.9` desktop app: Go service at the root (`main.go`, `docs.go`), Vue 3 + Vite + TypeScript frontend in `src/`. Run commands from the repo root; Go needs `GOTOOLCHAIN=auto` (the default).

- `bun run check`: every gate (typecheck, boundary check, lockfile platform check, stylelint, Vitest, `go vet`, `go test`, `vite build`); the pre-commit hook runs it. Other commands are in `package.json` scripts
- Dependencies install from npmjs (`bunfig.toml`), not a mirror: a mirror can lack a platform's `@egoist/mygo-cli-*` package, which breaks the macOS CI build
- `bun run generate` after changing the Go service: regenerates `src/mygo.ts` (the typed Go client; commit it, never hand-edit it)
- Before using a MyGo API, read `docs/mygo-api.md` (verified beta.9 signatures and gotchas)
- Manual GUI check: open `fixtures/kitchen-sink.md` in `bun run dev` and follow its checklist

Layout and test seams (tests sit next to the module, named `<module>.test.ts` / `<file>_test.go`). The two import boundaries below are enforced by `scripts/check-boundaries.ts`:

- `src/workspace/`: the Workspace and the Session (pure TS; the Go service is injected as `Backend` / `SessionBackend`). `useWorkspace.ts` is the only Vue glue; `main.ts` wires the native event sources (`connectFileEvents`, `connectMenuEvents`, `connectOpenSources`). Drafts live here: the Go service only writes them on `save`
- `src/edit/`: the editor's pure logic (toolbar commands as functions of text + selection, line endings). Runs under jsdom
- `src/view/`: DOM-side view helpers that are not components: keeping a scroll position across re-renders (`keepScroll`), and the edit-mode scroll sync, which maps source lines to preview blocks labelled `data-line` (`scrollSync`)
- `src/render/`: the render pipeline (Markdown + Document path → HTML + Outline). Runs under jsdom
- `src/view/`: DOM helpers for the content pane that are not components (`keepScroll`: holding a scroll position or a heading across re-renders). Runs under jsdom
- `docs.go`: the Go service bound with `mygo.Bind`. Native-only parts (dialogs, shell, the window) sit behind interfaces so `go test` injects fakes
- `src/components/`: Vue components; they only read Workspace state and call its operations

Targets macOS (universal: Apple Silicon + Intel) and Windows. A Document path can be POSIX or a Windows drive path (`C:\…`; UNC shares are not loaded from, on purpose): go through `src/render/paths.ts` (`pathKindOf`, `samePath`: Windows paths compare without case) and split names on both separators. Platform-dependent UI (image URL form, shortcut hints) comes from `src/platform.ts`.

Keep `mygo`, `mygo-runtime` and `mygo-cli` all at exactly `1.0.0-beta.9`, and `typescript` at `~5.9` (vue-tsc breaks on TS 7).

## Agent skills

### Issue tracker

Issues are tracked as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the five default triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
