package main

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"

	"github.com/egoist/mygo"
)

// Docs is the Go service the frontend calls. It only offers local
// capabilities; Markdown is rendered in the frontend (ADR 0001).
type Docs struct {
	dialog Dialog
	// shell opens external links; nil means the native one (shell.go).
	shell Shell
	// announce tells the frontend that paths are waiting in TakePendingOpens.
	announce func()

	mu      sync.Mutex
	pending []string

	// emitFile sends a DocFileEvent to the page; tests capture it instead.
	emitFile func(DocFileEvent)
	watch    watcher

	// window returns the app's window, or nil before it exists; main.go sets it.
	window func() TitledWindow

	// sessionFile is where the Session is kept; tests point it at a temp dir.
	sessionFile func() (string, error)
	sessionMu   sync.Mutex
	// sessionFinal is set once the Session was saved on quit.
	sessionFinal bool

	// settingsFile is where the Settings (the Appearance) are kept; tests
	// point it at a temp dir.
	settingsFile func() (string, error)
	settingsMu   sync.Mutex
	// appearance is the current Appearance; guarded by settingsMu.
	appearance Appearance
	// applyAppearance applies an Appearance to the native theme; tests
	// replace it, since the native one needs a running app.
	applyAppearance func(Appearance)

	// quitAllowed is set once the page dealt with its unsaved edits and
	// asked to quit, so the same guard lets the quit through.
	quitAllowed atomic.Bool
	// pageHasUnsavedEdits asks the page whether it holds unsaved edits;
	// main.go sets it, tests replace it.
	pageHasUnsavedEdits func() bool
	// emitConfirmQuit sends ConfirmQuit; tests capture it instead.
	emitConfirmQuit func()
}

// OpenRequested tells the page that files arrived from Finder or File
// Explorer, the Dock or the command line; it then calls TakePendingOpens.
var OpenRequested = mygo.NewEvent[struct{}]("open-requested")

// ConfirmQuit asks the page to deal with its unsaved edits before the app
// quits or its window closes: save them, discard them, or cancel.
var ConfirmQuit = mygo.NewEvent[struct{}]("confirm-quit")

// Dialog asks the user to pick Markdown files. It is an interface so tests
// can replace the native dialog, which needs a running app.
type Dialog interface {
	OpenMarkdown(ctx context.Context) ([]string, error)
}

// markdownExtensions are the file extensions opened as Documents, without
// the dot: the open dialog's filter and the files Finder or File Explorer
// hands to the app.
var markdownExtensions = []string{"md", "markdown"}

// Doc is a Document's path and its Markdown source.
type Doc struct {
	Path    string `json:"path"`
	Content string `json:"content"`
}

// NewDocs returns the service using the given dialog.
func NewDocs(dialog Dialog) *Docs {
	d := &Docs{
		dialog:          dialog,
		announce:        func() { _ = OpenRequested.Broadcast(struct{}{}) },
		emitFile:        func(e DocFileEvent) { _ = DocFile.Broadcast(e) },
		emitConfirmQuit: func() { _ = ConfirmQuit.Broadcast(struct{}{}) },

		sessionFile:     userDataSessionFile,
		settingsFile:    userDataSettingsFile,
		appearance:      AppearanceSystem,
		applyAppearance: func(a Appearance) { mygo.Theme.SetSource(a.themeSource()) },
	}
	d.watch.emit = func(e DocFileEvent) { d.emitFile(e) }
	return d
}

// queueOpen records a path to open (from OnOpenFile). Paths can arrive
// before the page exists, so they wait until the page takes them.
func (d *Docs) queueOpen(path string) {
	d.mu.Lock()
	d.pending = append(d.pending, path)
	d.mu.Unlock()
	d.announce()
}

// TakePendingOpens returns the paths queued from Finder or File Explorer,
// the Dock or the command line since the last call, and clears the queue.
func (d *Docs) TakePendingOpens() []string {
	d.mu.Lock()
	defer d.mu.Unlock()
	paths := d.pending
	d.pending = nil
	if paths == nil {
		paths = []string{}
	}
	return paths
}

// PathStat says whether a path exists and whether it is a folder.
type PathStat struct {
	Path   string `json:"path"`
	Exists bool   `json:"exists"`
	IsDir  bool   `json:"isDir"`
}

// StatPaths reports on each path, in order. Dropped paths are not tagged, and
// a folder can be named x.md, so the frontend asks here.
func (d *Docs) StatPaths(paths []string) []PathStat {
	stats := make([]PathStat, len(paths))
	for i, p := range paths {
		stats[i].Path = p
		if fi, err := os.Stat(p); err == nil {
			stats[i].Exists = true
			stats[i].IsDir = fi.IsDir()
		}
	}
	return stats
}

// PickFiles shows the open dialog and returns the chosen absolute paths,
// or an empty list if the user canceled.
func (d *Docs) PickFiles(ctx context.Context) ([]string, error) {
	paths, err := d.dialog.OpenMarkdown(ctx)
	if err != nil {
		return nil, err
	}
	if paths == nil {
		paths = []string{}
	}
	return paths, nil
}

// ReadDoc returns the content of the Markdown file at path.
func (d *Docs) ReadDoc(path string) (Doc, error) {
	content, err := os.ReadFile(path)
	if err != nil {
		return Doc{}, err
	}
	return Doc{Path: path, Content: string(content)}, nil
}

// WriteDoc replaces the content of the Markdown file at path. Only Markdown
// files are written: the page saves a Document it opened, never a path of
// its own choosing.
func (d *Docs) WriteDoc(path, content string) error {
	if !isMarkdownPath(path) {
		return fmt.Errorf("not a Markdown file: %s", path)
	}
	return os.WriteFile(path, []byte(content), 0o644)
}

// isMarkdownPath reports whether path has one of markdownExtensions.
func isMarkdownPath(path string) bool {
	ext := strings.ToLower(strings.TrimPrefix(filepath.Ext(path), "."))
	for _, markdown := range markdownExtensions {
		if ext == markdown {
			return true
		}
	}
	return false
}

// HoldQuit reports whether the quit must wait for the page, preventing it
// when so: the page holds unsaved edits and is asked (ConfirmQuit) to save
// them, discard them or cancel. It never holds when the OS ends the session,
// because that quit cannot be canceled.
func (d *Docs) HoldQuit(e *mygo.QuitEvent) bool {
	if e.SessionEnding || !d.HoldForUnsavedEdits() {
		return false
	}
	e.PreventDefault()
	return true
}

// HoldForUnsavedEdits reports whether the page must deal with unsaved edits
// before a quit or a window close proceeds; it then asks the page to.
func (d *Docs) HoldForUnsavedEdits() bool {
	if d.quitAllowed.Load() || d.pageHasUnsavedEdits == nil {
		return false
	}
	if !d.pageHasUnsavedEdits() {
		return false
	}
	d.emitConfirmQuit()
	return true
}

// QuitApp quits the app. The page calls it once it saved or discarded the
// unsaved edits it was asked about (ConfirmQuit).
func (d *Docs) QuitApp() {
	d.quitAllowed.Store(true)
	mygo.App.Quit()
}

// nativeDialog is the real Dialog, shown as a sheet on the calling window.
type nativeDialog struct{}

func (nativeDialog) OpenMarkdown(ctx context.Context) ([]string, error) {
	return mygo.Dialog.Open(mygo.OpenDialogOptions{
		Parent:   mygo.CallerWindow(ctx),
		Multiple: true,
		Filters:  []mygo.FileFilter{{Name: "Markdown", Extensions: markdownExtensions}},
	})
}
