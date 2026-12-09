# MyGo v1.0.0-beta.9 API notes (verified)

Sources: the source at tag `v1.0.0-beta.9` (commit a2ee244, https://github.com/egoist/mygo/tree/v1.0.0-beta.9), its
`docs/`, and throwaway experiments (darwin/amd64, macOS 14.4, Bun 1.4.5, Node 26), written 2026-12-09. "VERIFIED"
means I ran it. The docs in the tag match https://mygo.run/docs/*.md apart from link and table
formatting. I found no API disagreements for the topics below.

Package: `import "github.com/egoist/mygo"`. Everything is on package-level singletons: `mygo.App`,
`mygo.Dialog`, `mygo.Shell`, `mygo.Protocol`, `mygo.Theme`.

---
## 1. Scaffolding, toolchain, CLI

### Commands that worked (VERIFIED)
```sh
# Local Go is 1.25.5, and GOTOOLCHAIN=auto is the default here (GOPROXY=goproxy.cn).
# `go run` of the CLI downloads the go1.27.x toolchain itself, because mygo's go.mod says `go 1.27.3`.
go run github.com/egoist/mygo/cmd/mygo@v1.0.0-beta.9 init app   # ~50 s the first time
cd app && go build .            # OK: auto-switches to go1.27.5, about 6 s
./node_modules/.bin/mygo build -skip-dmg   # OK: build/darwin-amd64/app.app (10.5 MB)
bunx mygo-cli@1.0.0-beta.9 version         # -> "mygo 1.0.0-beta.9" (also works)
```
- `GOTOOLCHAIN=auto` is enough. `init` writes `go <the version of the Go that runs the CLI>`. Through
  `go run` that was `go 1.27.5`. With `GOTOOLCHAIN=local`: `go: go.mod requires go >= 1.27.5 (running
  go 1.25.5; GOTOOLCHAIN=local)`. Never set GOTOOLCHAIN=local or GOFLAGS=-mod=... to work around this.
- Inside the project, use `bun run dev|build|generate`. These run the `mygo` binary from the `mygo-cli`
  npm devDependency, which is a prebuilt Go binary. To call it directly: `./node_modules/.bin/mygo` or
  `bunx mygo <cmd>`. Outside a project, do NOT use `bunx mygo`, because the npm package `mygo` is
  unrelated. Use `bunx mygo-cli@1.0.0-beta.9` instead.
- Pinning: the template writes `"mygo-runtime": "^1.0.0-beta.9"` and `"mygo-cli": "^1.0.0-beta.9"`. A
  caret on a prerelease lets `bun install` move to beta.10+. **Change both to the exact `"1.0.0-beta.9"`.**
  go.mod gets `require github.com/egoist/mygo v1.0.0-beta.9` (exact, because `init` runs `go get ...@v<cli version>`).
- `init` also needs Bun on PATH (it runs `bun install`), then builds the app once to generate `src/mygo.ts`.
- The target directory must be empty or must not exist. `-name`, `-module`, and `-template web|native` are optional.

### Generated layout (web template, VERIFIED)
```
.agents/skills/mygo-maintenance/…  .agents/skills/mygo-native-modules/…   (agent skills, optional)
.gitignore        node_modules/ /dist/ /build/ /.mygo/ mygo_windows_*.syso
go.mod go.sum     module <dir>; go 1.27.5; require github.com/egoist/mygo v1.0.0-beta.9
main.go           Greeter service + Tick event + NewWindow{URL:"/", StateKey:"main"}
mygo.config.ts    index.html  package.json  tsconfig.json  vite.config.ts  bun.lock
resources/icon.png
src/main.ts  src/mygo.ts (GENERATED, do not edit)  src/style.css
```
`mygo dev` creates `.mygo/dev/darwin-amd64/<Name> Dev.app`. `mygo build` writes to `build/darwin-<arch>/`.

### mygo.config.ts (template)
```ts
import { defineConfig } from "mygo-cli";
export default defineConfig({
  name: "app", identifier: "com.example.app", version: "0.1.0",
  devUrl: "http://localhost:5173",   // mygo dev waits until this answers, then loads it for URL "/"
  devCommand: "bun run dev:web",     // started by mygo dev
  buildCommand: "bun run build:web", // run by mygo build
  frontendDist: "dist",              // embedded into the binary by mygo build
  bindings: "src/mygo.ts",           // where mygo generate writes the client
  out: "build",
  // Add for us:
  fileAssociations: [{ ext: ["md", "markdown"], name: "Markdown Document", mimeType: "text/markdown", role: "Viewer" }],
});
```
Other fields: `slug`, `copyright`, `icon` (default `resources/icon.png`), `main` (Go package, default `.`),
`resources`, `urlSchemes`, `macos: { minimumSystemVersion:"12.0", signingIdentity:"-", infoPlist:{}, dmgTitle, entitlements, notarize }`.
The config is evaluated by Bun (or Node 22.6+), so type annotations are allowed but `enum` is not. It can
also be `defineConfig(({command}) => ({...}))`. `mygo dev` reloads when the config changes.

### package.json scripts (template)
```json
"dev": "mygo dev", "build": "mygo build", "generate": "mygo generate",
"dev:web": "vite", "build:web": "tsc --noEmit && vite build", "typecheck": "tsc --noEmit",
"dev:ios"/"dev:android": (delete these)
deps: mygo-runtime ^1.0.0-beta.9 | dev: mygo-cli ^1.0.0-beta.9, typescript ^7 (installed 7.0.2), vite ^8 (8.4.2)
```

### How dev and build run (VERIFIED, from the source and the console)
- `mygo dev`: finds the signing identity (ad hoc if there is no Apple Development cert, with a warning),
  runs `generate` (builds the app and runs it with `MYGO_GENERATE=1`, so `App.Run` writes the TS and
  returns), starts `devCommand`, waits for `devUrl`, builds `<Name> Dev.app` (identifier
  `<identifier>.dev`, so its userData and lock are separate from the release app), and launches it. Go,
  config, or icon changes cause a rebuild and restart. Frontend changes go through Vite HMR. Flags:
  `-skip-dev-command`, `-background`, `-sign`. Keys: `r` rebuild, `q` quit.
- `mygo build`: generate, `buildCommand`, compile with `frontendDist` embedded through
  `mygo.SetFrontend` and with `-ldflags -X` package info (name, version, identifier, fileExtensions),
  then `.app` + `.dmg`. Flags: `-skip-dmg`, `-debug` (keeps the web inspector), `-skip-build-command`,
  `-o`, `-version`, `-platform darwin/universal`.
- Plain `go build` / `go run .` works but has no embedded frontend (the window shows a "No frontend"
  page), no package info (App.Name() = executable name), and no fileAssociations extensions.
- Because `main` runs up to `App.Run` during `generate`, do side effects (file I/O, watchers) in
  `WhenReady`. `RequestSingleInstanceLock` returns true under MYGO_GENERATE.
- `CGO_ENABLED=0` is the default. No cgo is needed.

---
## 2. Vue 3 + Vite (VERIFIED: vue-tsc check, vite build, mygo build, mygo dev all succeed)
MyGo needs only: a dev server at `devUrl` (port 5173, `strictPort`), a built directory at
`frontendDist`, and the `mygo-runtime` dependency (the generated client imports it). There is no Vite plugin.
```sh
bun add vue@^3.5            # installed 3.5.47
bun add -d @vitejs/plugin-vue vue-tsc typescript@~5.9   # plugin-vue 6.1.1, vue-tsc 3.4.1
```
**GOTCHA: vue-tsc 3.4.1 crashes on TypeScript 7** (`ERR_PACKAGE_PATH_NOT_EXPORTED`, and it still
exits 0, so builds pass silently without type-checking). Pin `typescript` to `~5.9` (5.9.3 works and
reports errors). The template's `tsc` from TS 7 cannot check `.vue` files anyway.
```ts
// vite.config.ts
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
export default defineConfig({
  plugins: [vue()],
  server: { port: 5173, strictPort: true, watch: { ignored: ["**/.mygo/**", "**/build/**"] } },
});
```
```json
"build:web": "vue-tsc --noEmit && vite build", "typecheck": "vue-tsc --noEmit"
```
- `src/env.d.ts`: `/// <reference types="vite/client" />` + `declare module "*.vue" { import type { DefineComponent } from "vue"; const c: DefineComponent<{}, {}, any>; export default c; }`
- `index.html`: `<div id="app"></div><script type="module" src="/src/main.ts"></script>`;
  `main.ts`: `createApp(App).mount("#app")`.
- tsconfig: keep the template's (`moduleResolution: "bundler"`, `strict`, `noUncheckedIndexedAccess`,
  `types: ["vite/client"]`, `include: ["src"]`). Add `"jsx": "preserve"` only if you use TSX.
- Vitest 5.1.2 peers `vite ^6.4 || ^7 || ^8`, so it works with this Vite. Put tests under `src/` or adjust `include`.
- The page can also run in a plain browser at http://localhost:5173 for layout work. There, `isMyGo()`
  is false and calls reject. Inject a fake backend (the spec's Workspace design does this).

---
## 3. Bindings
```go
func Bind(services ...any)              // panics on a name collision or a non-JSON type; call BEFORE App.Run
func BindAs(name string, service any)
func CallerWindow(ctx context.Context) *Window
```
- The service name is the Go type name (`Docs`). Every exported method of the value (use a pointer
  receiver if the methods are on `*T`) is callable. TS names are lowerCamel: `ReadFile` -> `Docs.readFile`.
- Params: any number of JSON-encodable values, optionally after a leading `context.Context`, which does
  not appear in TS. The context is canceled when the page navigates away or the window closes.
- Returns: nothing | `T` | `error` | `(T, error)`. A non-nil error rejects with `CallError`
  (`isCallError(err)`, `err.message`, `err.method`). A panic is recovered and becomes an error.
- Each call runs on its own goroutine, so blocking (dialogs, I/O) is fine. Guard state with a mutex.
- JSON rules (encoding/json/v2): struct fields use `json` tags (untagged fields keep the Go name);
  `omitempty`/`omitzero` make the TS field optional (`?`); `*T` -> `T | null`; nil slice -> `[]`;
  `time.Time` -> string; `[]byte` -> base64 string; a named string type with consts -> a union type.
  Go doc comments become TSDoc.
- Missing args arrive as zero values.
```go
type Docs struct{ mu sync.Mutex }
type DocInfo struct { Path string `json:"path"`; Content string `json:"content"`; IsDir bool `json:"isDir"` }
// ReadDoc returns a document's content.
func (d *Docs) ReadDoc(ctx context.Context, path string) (DocInfo, error) { ... }
func main() { mygo.Bind(&Docs{}); mygo.App.WhenReady(...); log.Fatal(mygo.App.Run()) }
```
Generated `src/mygo.ts` (actual shape, VERIFIED):
```ts
import { bind, event } from "mygo-runtime";
export interface DocInfo { path: string; content: string; isDir: boolean; }
export const Docs = {
  readDoc: bind<[string], DocInfo>("Docs.ReadDoc", (path: string) => [path]),
} as const;
export const events = { docChanged: event<DocChange>("doc:changed") } as const;
```
```ts
import { Docs, events } from "./mygo";
import { isCallError } from "mygo-runtime";
try { const d = await Docs.readDoc("/a.md"); } catch (e) { if (isCallError(e)) toast(e.message); }
await Docs.readDoc.with({ signal: ac.signal })("/a.md");   // cancellable
```
- `mygo dev` regenerates the client whenever Go changes, and `mygo build` does it before the frontend build.
  If the client is stale, run `bun run generate`. Commit `src/mygo.ts` so vue-tsc and Vitest work without Go.
- Untyped access is available too: `call("Docs.ReadDoc", path)`, `on("doc:changed", fn)` from mygo-runtime.
- Only trusted pages can call: `mygo://localhost` (built app), `http://localhost:*` in dev builds,
  custom schemes, and `file:`/`about:`. Frames never can.
- `mygo.Intercept(func(ctx, call mygo.CallInfo, next func(context.Context)(any,error)) (any,error))`
  is middleware if needed.

---
## 4. Events Go -> page
```go
var DocChanged = mygo.NewEvent[DocChange]("doc:changed")  // package-level var, so generate finds it
func (e *Event[T]) Emit(w *Window, payload T) error       // one window; error if the window is destroyed
func (e *Event[T]) Broadcast(payload T) error             // all windows
func (e *Event[T]) EmitPage(p *Page, payload T) error
```
- Names must be unique, and `mygo:` is reserved (panics). TS key: camelCase of the name
  (`"doc:changed"` -> `events.docChanged`, `"open-files"` -> `events.openFiles`).
- Events emitted before the page's DOM is ready are held, up to 1024 per window, and delivered on load.
  So OnOpenFile at launch can just `Broadcast`. With a single window, `Broadcast` avoids holding a `*Window`.
- Safe from any goroutine. Broadcast with no windows is a no-op and returns nil (VERIFIED in go test).
```ts
const off = events.docChanged.on((c) => { ... }); off();  events.docChanged.once(fn);
```

---
## 5. Dialog.Open
```go
func (DialogModule) Open(opts OpenDialogOptions) ([]string, error)  // nil, nil on cancel; blocks
type OpenDialogOptions struct {
  Parent *Window; Title, DefaultPath, ButtonLabel, Message string
  Filters []FileFilter; Directory, Multiple, ShowHiddenFiles, CreateDirectories, TreatPackagesAsDirectories bool
}
type FileFilter struct { Name string; Extensions []string /* "md" or ".md", "*" */; MIMETypes []string }
```
```go
func (d *Docs) PickFiles(ctx context.Context) ([]string, error) {
  return mygo.Dialog.Open(mygo.OpenDialogOptions{
    Parent: mygo.CallerWindow(ctx),   // a sheet on the calling window
    Multiple: true,
    Filters: []mygo.FileFilter{{Name: "Markdown", Extensions: []string{"md", "markdown"}}},
  })
}
```
It panics if called on the main thread before App.Run, so call it from bound methods or after WhenReady.
Bound methods run on goroutines, which is fine. There is a fixed issue #883 (a modal panel from inside a frame).

---
## 6. Drag and drop (npm `mygo-runtime` 1.0.0-beta.9)
```ts
import { onFileDrop, type FileDrop } from "mygo-runtime";
// interface FileDrop { paths: string[]; x: number; y: number }   // absolute paths, CSS px like clientX
const off: () => void = onFileDrop(({ paths, x, y }) => { ... });
```
- **Directories are included as paths**. The doc comment says "Absolute paths of the dropped files and
  directories". The paths are not tagged, so ask Go whether each is a directory (`os.Stat`). Extensions
  alone can't tell you, because a folder can be named `x.md`.
- Only trusted pages get the event (internally `"mygo:file-drop"`). Go side:
  `win.OnFileDrop(func(e *mygo.FileDropEvent){ e.Paths, e.X, e.Y }) (off func())`.
- DOM drop events still fire with `File` objects. MyGo accepts drops only where the page does not handle
  them, so do NOT `preventDefault` on dragover/drop over the whole window, or onFileDrop may not fire.
  (This follows from the doc text and was not tested.)
- Files dropped on the **Dock icon** come through `App.OnOpenFile`, not onFileDrop.

---
## 7. OnOpenFile, single instance, fileAssociations
```go
func (a *Application) OnOpenFile(fn func(path string)) (off func())   // register BEFORE Run
func (a *Application) RequestSingleInstanceLock() bool                 // false in the 2nd instance -> return
func (a *Application) OnSecondInstance(fn func(args []string, workingDir string)) (off func())
func (a *Application) SetOpenFileExtensions(extensions ...string)      // for CLI args when not packaged
```
- OnOpenFile gets Finder "Open"/"Open With"/double-click (Apple Event `application:openURLs:`, file
  URLs), Dock-icon drops, and CLI args whose extension is in fileAssociations (linked in by `mygo build`
  and `mygo dev` through ldflags) or in `SetOpenFileExtensions`. The CLI path is made absolute against
  the cwd and must be a regular file. It is called once per path, on the main thread, so keep it short.
- Order at launch: `OnReady` -> the WhenReady funcs (create the window here) -> then launch CLI args are
  delivered (`postMain(launchArgs)`). Finder launch files arrive with the launch Apple Event, around
  applicationDidFinishLaunching. They may come before or after WhenReady, so don't assume a window
  exists. Queue paths in Go, or Broadcast (held until DOM ready), but note that Broadcast before
  `NewWindow` exists reaches nobody. Recommendation: keep a `pending []string` behind a mutex, append in
  OnOpenFile, emit if the window exists, and have the frontend call `Docs.TakePendingOpens()` on mount.
- On a second instance, `OnSecondInstance` handlers run, then `deliverArgs` runs, which fires
  OnOpenFile in the FIRST instance for matching args. On macOS, Finder opening a file while the app is
  running is delivered by the OS to the running app as OnOpenFile, with no second process. The lock
  matters for CLI launches (`open -n`, running the binary directly). The lock key is identifier + name,
  so the dev app (`.dev`) and the release app don't collide.
```go
func main() {
  if !mygo.App.RequestSingleInstanceLock() { return }
  mygo.App.SetOpenFileExtensions("md", "markdown")   // helps under go run / dev args
  mygo.App.OnOpenFile(func(p string) { svc.queueOpen(p) })
  mygo.App.OnSecondInstance(func(args []string, wd string) { if w := svc.win(); w != nil { w.Restore(); w.Focus() } })
  mygo.Bind(svc) ; mygo.App.WhenReady(...) ; log.Fatal(mygo.App.Run())
}
```
- `fileAssociations` config: `{ ext: string[] (no dots), name: string, mimeType?: string, role?: "Editor"|"Viewer" }`.
  It writes `CFBundleDocumentTypes` with `LSHandlerRank: Default` into Info.plist. Finder only offers the
  app once the `.app` is built and registered by LaunchServices, i.e. run once from /Applications or the
  build dir. `mygo dev`'s Dev.app also gets it.
- `App.AddRecentDocument(path)` / `RoleOpenRecent` menu exist (optional).

---
## 8. Custom protocol for local images (VERIFIED in a real WKWebView)
```go
func (p *ProtocolModule) Handle(scheme string, handler http.Handler) error
func (p *ProtocolModule) HandleFunc(scheme string, fn func(http.ResponseWriter, *http.Request)) error
func FileServer(fsys fs.FS) http.Handler   // http.FileServerFS + index.html fallback for extensionless paths
```
- Register BEFORE the window is created (before `App.Run` is easiest). The scheme must match
  `[a-z][a-z0-9+.-]*`. Reserved: http https file about data blob javascript ws wss ftp mailto webkit.
  Handling `mygo` replaces the frontend.
- It is a plain `http.Handler` on its own goroutine, with streaming. `r.URL.Host`, `r.URL.Path`
  (percent-decoded), and Range are handled if you use `http.ServeFile`/`ServeContent`.
  `mygo.CallerWindow(r.Context())` works.
- **URL form on macOS** (VERIFIED): `localfile://localhost/abs/path/%E4%B8%AD%20%E6%96%87.svg` gives
  `Host="localhost"`, `Path="/abs/path/中 文.svg"`. `localfile:///abs/path` also works (Host="").
  Percent-encode each path segment (`encodeURIComponent` per segment); spaces and CJK are fine.
- **URL form on Windows** (from the docs, `docs/frontend.md` and `internal/schemehost`; not run on Windows yet):
  WebView2 serves custom schemes at `http://<scheme>.localhost/…` and another host at
  `http://<host>.<scheme>.localhost/…`; MyGo maps them back, so Go still sees `localfile://localhost/…`
  (or `localfile://<host>/…`). A drive path arrives as `Path="/C:/…"`. This app loads no UNC paths (other hosts):
  Windows would connect and sign in to that server.
  Pick the form with `runtime().platform === "win32"` (mygo-runtime). `localImageUrl` in `src/render/links.ts`
  builds both; `imageFilePath` in `images.go` maps them to a file.
- From the built frontend (`mygo://localhost`) and from the dev server (`http://localhost:5173`),
  `<img src="localfile://...">` loads (VERIFIED both). `fetch()` from `mygo://localhost` gets 200 with
  MyGo's automatic CORS headers (VERIFIED). Note: from an `about:blank` page (Origin "null"), the
  `<img>` worked but fetch failed.
- `file:///...` in `<img>` from `mygo://localhost` FAILS (VERIFIED), so the custom scheme is required.
- CSP: MyGo injects no CSP (no `Content-Security-Policy` anywhere in the Go source). A
  `<meta http-equiv=CSP content="default-src 'self'; img-src 'self' localfile: data:">` still allowed
  `localfile:` and blocked `other:` (VERIFIED). If you add a CSP, list `localfile:` (and `data:`/`blob:` for
  mermaid) in img-src. In dev, Vite needs `'unsafe-inline'`/ws, so apply the CSP only in builds or keep it loose.
- `FileServer(os.DirFS("/"))` works in go test (200 for an abs path), but it falls back to `index.html`
  for extensionless missing paths and gives no 403. Write your own handler:
```go
var imageExt = map[string]bool{".png":true,".jpg":true,".jpeg":true,".gif":true,".svg":true,".webp":true,".bmp":true,".ico":true,".avif":true}
func ImageHandler() http.Handler { return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
  p := filepath.Clean(r.URL.Path)    // already decoded
  if !imageExt[strings.ToLower(filepath.Ext(p))] { http.Error(w, "forbidden", 403); return }
  fi, err := os.Stat(p); if err != nil || fi.IsDir() { http.NotFound(w, r); return }
  http.ServeFile(w, r, p)   // sets Content-Type (svg = image/svg+xml) and Range
})}
// main: mygo.Protocol.Handle("localfile", ImageHandler())
```
  Test it with `httptest.NewRequest("GET", "localfile://localhost/abs/x.png", nil)` + `httptest.NewRecorder()`
  (VERIFIED: the URL parses fine). `http.ServeFile` redirects paths ending in `/index.html`, which images never hit.

---
## 9. WatchFiles (VERIFIED under plain go test, no App.Run, on macOS FSEvents)
```go
func WatchFiles(ctx context.Context, path string, opts FileWatchOptions) (*FileWatcher, error)
func (w *FileWatcher) Next(ctx context.Context) ([]FileEvent, error) // blocks; io.EOF when closed or root gone
func (w *FileWatcher) Close() error; Done() <-chan struct{}; Err() error; Root() string // symlinks resolved
type FileEvent struct { Op FileOp `json:"op"`; Path string `json:"path"` /* relative to root, "/"-separated, "." = root */; OldPath string; IsDir bool }
const FileCreate, FileWrite, FileRemove, FileRename, FileHint FileOp = "create","write","remove","rename","hint"
type FileWatchOptions struct { Recursive bool; Ignore func(path string, isDir bool) bool
  Debounce time.Duration /*50ms default; <0 = none*/; MaxDelay time.Duration /*500ms*/; MaxEntries int /*65536 mac*/
  HintsOnly bool /*don't use*/; PollInterval time.Duration; Poll bool }
```
Observed results:
- Watching a **directory** `dir` (non-recursive): write -> `{write a.md}`, rm -> `{remove a.md}`, recreate ->
  `{create a.md}`, atomic save (write tmp + rename over) -> `{write a.md}` (the tmp churn is coalesced away).
- Watching a **single file** directly: write -> `{write .}`, rm -> `{remove .}`, recreate -> `{create .}`
  (the watch survives deletion, because it watches through the parent directory), mv away -> `{remove .}`. If
  the parent dir is removed, Next returns `io.EOF` and the watch ends.
- The root is symlink-resolved: `/var/...` becomes `/private/var/...`. Map events with
  `filepath.Join(w.Root(), ev.Path)` and compare to `filepath.EvalSymlinks(docPath)`, not the raw path.
- Events are a diff ("treat them as hints to re-read"). Batches wait until Next is called, so nothing is lost.
- Pattern: one watcher per distinct parent dir (refcounted by open docs), a goroutine looping
  `for { evs, err := w.Next(ctx); if err != nil { break }; ... }`, filtered to open docs, then emit
  `DocChanged`/`DocMissing`/`DocRestored`. If the dir disappears (EOF), mark its docs missing and poll
  or re-watch the nearest existing ancestor to detect restore. Or, simpler: watch each file individually,
  which survives delete and recreate.
- `needsApp` panics only when called **on the main thread** before Run. It works from test goroutines and
  bound methods. The app stops all watches on quit.

---
## 10. External URLs
```go
func (ShellModule) OpenExternal(url string) error   // default browser
func (ShellModule) OpenPath(path string) error; ShowItemInFolder(path string)
```
Expose it through a bound method (`func (d *Docs) OpenExternal(url string) error { if !http(s) {...}; return mygo.Shell.OpenExternal(url) }`).
Default behavior: `target="_blank"` and `window.open` of http(s) URLs already open in the browser. A plain
`<a href="https://…">` click NAVIGATES the window away. Intercept clicks in the renderer
(`preventDefault` + bound call). As a belt-and-braces measure, in Go:
`win.Page().OnWillNavigate(func(e *mygo.NavigateEvent){ if external(e.URL) { e.PreventDefault(); go mygo.Shell.OpenExternal(e.URL) } })`
(NavigateEvent has `URL`, `UserInitiated`, and `Preventable`; not run). Also
`win.Page().SetWindowOpenHandler(func(req mygo.WindowOpenRequest) *mygo.WindowOptions)`.

---
## 11. Window, paths, quit
```go
func NewWindow(opts WindowOptions) *Window      // after ready (WhenReady)
WindowOptions{ Title, URL: "/", Width, Height, MinWidth, MinHeight, StateKey: "main", BackgroundColor: "light-dark(#fff, #1e1e1e)", Hidden, Page: mygo.PageOptions{...} }
func (w *Window) SetTitle(title string); Title() string
func (w *Window) Size() (width, height int); SetSize(w, h int); Bounds() Rectangle; SetBounds(Rectangle)
func (w *Window) Focus(); Restore(); ID() int; IsDestroyed() bool; Page() *Page
func (w *Window) OnClose(fn func(e *CloseEvent)) (off func()); OnClosed(fn func()); OnResize(fn func())
func Windows() []*Window; FocusedWindow() *Window
```
- **Title**: the page's `<title>` replaces the native title automatically (and `SetTitle` too). The easiest
  approach is `document.title = name` in Vue. Also `currentWindow.setTitle(t)` from mygo-runtime, or
  Go `win.SetTitle`. `Page.OnPageTitleUpdated(func(*TitleEvent){e.PreventDefault()})` blocks it.
- **Window size and position restore**: `StateKey: "main"` handles it automatically
  (`<userData>/window-state.json`, saved on close and quit, validated against the displays). Don't hand-roll
  it; store only the sidebar widths in your own session JSON. Under `mygo dev` the windows restore too.
- **Paths**: `func (a *Application) Path(name PathName) (string, error)`, where
  `mygo.PathUserData` = `~/Library/Application Support/<App.Name()>` (created on first use). The name comes
  from packaged info (config `name`). Under `mygo dev` it's `<name> Dev`, under `go test` it's the test
  binary name (e.g. `probe.test`; VERIFIED). Call `App.SetName("...")` first in main if you want a stable dir
  under go run. In tests, use `App.SetPath(mygo.PathUserData, t.TempDir())` or better, inject the dir
  into your session store.
- **Quit hooks** (`(off func())` return): `OnBeforeQuit(func(e *QuitEvent))` (before windows close;
  `e.PreventDefault()` cancels unless `e.SessionEnding`), `OnWillQuit`, `OnQuitCanceled`, `OnQuit(func())`
  (after the loop stops, right before Run returns), `OnWindowAllClosed`. Cmd+Q, the Quit menu, and
  SIGINT/SIGTERM all go through the same path. VERIFIED: `mygo.EvalAs[T](win.Page(), "return window.state")`
  inside OnBeforeQuit works (about 10 ms), so Go can pull the final session from the page on quit. A
  simpler option: the frontend saves throttled and Go writes synchronously in OnBeforeQuit from its
  last copy. On session end the work must be synchronous.
- macOS: by default the app quits when the last window closes. To keep it in the Dock, add
  `App.OnWindowAllClosed(func(){})` + `App.OnActivate(func(visible bool){ if !visible { openWindow() } })`.
  For a single-window viewer, quitting is simpler.
- Default macOS menu (when SetMenu is not called): App, File, Edit, View, Window. **The Edit menu has no
  Find item, so Cmd+F reaches the page** (implement it in JS). View has Reload (Cmd+R) and DevTools. If you
  want File > Open… (Cmd+O), build the menu: `mygo.App.SetMenu(mygo.NewMenu([]*mygo.MenuItem{{Role: mygo.RoleAppMenu},
  {Label:"File", Submenu: []*mygo.MenuItem{{Label:"Open…", Accelerator:"CmdOrCtrl+O", Click: func(*mygo.MenuItem, *mygo.Window){ ... }}, mygo.Separator(), {Role: mygo.RoleClose}}},
  {Role: mygo.RoleEditMenu}, {Role: mygo.RoleViewMenu}, {Role: mygo.RoleWindowMenu}}))`. Click runs on the
  main thread, so emit an event or run `go` for the dialog.
- Built-in find: `win.Page().FindInPage(text, mygo.FindOptions{FindNext:true})` exists, but the spec says custom.
- Theme: pages follow `prefers-color-scheme` live. Use `color-scheme: light dark` in CSS.

---
## 12. Testing
- **Plain `go test` works without App.Run** (VERIFIED): `mygo.Bind`,
  `NewEvent` + `Broadcast` (no-op, nil error), `App.Path`, `WatchFiles` + `Next`, and `FileServer`/a custom
  `http.Handler` with httptest all work. Bound methods are ordinary Go methods, so call them directly.
- Things that panic or fail without the app: anything that calls `needsApp` *on the main thread* (Dialog,
  Shell, NewWindow, etc.). Test goroutines are not the main thread, so needsApp doesn't panic there, but
  Dialog/Shell would block forever waiting on a loop that isn't running. **Put Dialog and Shell behind a
  small interface** in the service so tests inject fakes.
- Emitting: wrap events behind an interface or a func field (`emit func(DocEvent)`) so tests capture them,
  rather than asserting on `Broadcast`.
- `NewEvent` panics on a duplicate name, so declare events once at package level, not in test helpers.
- There are no public test helpers for webview apps. `ui.NewTester` is for native UI only. Real-GUI
  probes (hidden window + `Page.Eval`) do work from a plain `main` (I used this to verify §8), but are not
  suitable for CI. Cross-compiling tests is unnecessary.
- The first `go test` compile of mygo takes a while (~10 s). Run Go tests with `go test ./...` in the
  project root. The toolchain auto-switches the same as go build.

---
## 13. Gotchas and known issues (beta.9)
1. **TypeScript 7 + vue-tsc are incompatible**: pin `typescript@~5.9`. vue-tsc exits 0 on the crash, so
   check its output in CI (or run `vue-tsc --version` to smoke-test).
2. **Caret ranges on beta deps**: pin `mygo-runtime`/`mygo-cli` to the exact `1.0.0-beta.9` (the template
   writes `^`). Keep go.mod at `v1.0.0-beta.9`. All three must match (the CLI and runtime share a bridge protocol).
3. go.mod `go 1.27.5` needs GOTOOLCHAIN=auto (the default). The first build downloads the toolchain
   (proxy goproxy.cn worked).
4. `bunx mygo` runs an unrelated npm package. Use `bunx mygo-cli@1.0.0-beta.9` or the local `node_modules/.bin/mygo`.
5. `main()` runs during `mygo generate` (MYGO_GENERATE set; App.Run returns at once). Keep side
   effects in WhenReady.
6. `mygo dev` without an Apple Development cert signs ad hoc (just a warning; fine for us).
7. Dev and built origins differ (`http://localhost:5173` vs `mygo://localhost`), so localStorage is not
   shared. Keep the session in Go (userData JSON) as the spec says.
8. Plain-anchor http links navigate the app's own window. Intercept them (§10).
9. A launch-time OnOpenFile can fire before the window exists. Queue and pull (§7).
10. Watch roots are symlink-resolved (`/private/var`, `/private/tmp`). Normalize paths with EvalSymlinks
    before matching. The same applies to the dedupe key of open documents (decide: raw abs path vs. resolved).
11. Spaces and non-ASCII in image paths: build URLs with per-segment `encodeURIComponent`. Go receives the
    decoded `r.URL.Path`.
12. Open GitHub issues (checked 2026-12-09, 60 most recent open items): nothing open about protocol,
    OnOpenFile, WatchFiles, drag-drop of pages, single instance, dialogs, or the Vite template. Activity is mostly native UI,
    Windows, and mobile. #3056 (open) says macOS packaging effectively needs 13+ or 14+, although the config default
    `minimumSystemVersion` is 12.0, which is irrelevant on macOS 14. Recently fixed: #1906 (single instance
    lock race), #2177 (protocol request bodies), #883 (Dialog.Open from a frame), #2673 (`mygo vet`
    on Go 1.27).
13. Linux can't play media from custom schemes (not relevant). On Windows, custom scheme URLs use the
    `http://<scheme>.localhost` form (see §8).
14. Platforms: `mygo build -platform darwin/universal` (one app with arm64 + amd64, VERIFIED: `lipo -archs`
    gives `arm64 x86_64`, 47 MB), `windows/amd64,windows/arm64` (VERIFIED to compile from macOS, ~23 MB exe each).
    The Windows installer needs NSIS: on Windows `mygo build` downloads it, on macOS `brew install makensis`,
    otherwise the build skips it with a warning. Windows 10 needs the WebView2 Runtime; Windows 11 has it.
    On Windows and Linux, a file opened from the file manager starts a new instance, which
    `RequestSingleInstanceLock` hands to the first one's `OnOpenFile`.

## Minimal main.go skeleton for this app
```go
package main
import ("context"; "log"; "github.com/egoist/mygo")
var (
  OpenFiles   = mygo.NewEvent[[]string]("open-files")    // events.openFiles
  DocChanged  = mygo.NewEvent[DocEvent]("doc-changed")   // events.docChanged
)
type DocEvent struct { Path string `json:"path"`; Kind string `json:"kind"` } // "changed"|"missing"|"restored"
func main() {
  if !mygo.App.RequestSingleInstanceLock() { return }
  svc := NewService(/* deps: dialog, shell, userDataDir func, emit */)
  mygo.App.SetOpenFileExtensions("md", "markdown")
  mygo.App.OnOpenFile(svc.QueueOpen)                       // before Run
  mygo.App.OnSecondInstance(func([]string, string) { svc.FocusWindow() })
  mygo.Protocol.Handle("localfile", ImageHandler())        // before any window
  mygo.Bind(svc)
  mygo.App.OnBeforeQuit(func(*mygo.QuitEvent) { svc.FlushSession() })
  mygo.App.WhenReady(func() {
    w := mygo.NewWindow(mygo.WindowOptions{URL: "/", Width: 1200, Height: 800, MinWidth: 600, MinHeight: 400,
      StateKey: "main", BackgroundColor: "light-dark(#ffffff, #1e1e1e)"})
    svc.SetWindow(w); svc.StartWatching(context.Background())
  })
  if err := mygo.App.Run(); err != nil { log.Fatal(err) }
}
```
