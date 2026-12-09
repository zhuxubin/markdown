package main

import (
	"context"
	"os"
	"path/filepath"
	"sync"
	"time"

	"github.com/egoist/mygo"
)

// DocFileKind says what happened to an open Document's file on disk.
type DocFileKind string

const (
	// DocChanged: the file was written; read it again.
	DocChanged DocFileKind = "changed"
	// DocMissing: the file was deleted or moved away.
	DocMissing DocFileKind = "missing"
	// DocRestored: a missing file is back at its path; read it again.
	DocRestored DocFileKind = "restored"
)

// DocFileEvent reports a change to the file of an open Document. Path is the
// Document's path exactly as the page passed it to WatchDocs.
type DocFileEvent struct {
	Path string      `json:"path"`
	Kind DocFileKind `json:"kind"`
}

// DocFile tells the page that an open Document's file changed, went missing
// or came back.
var DocFile = mygo.NewEvent[DocFileEvent]("doc-file")

// watchDebounce is how long a watch waits for changes to settle, so an
// editor's save (often a temp file renamed over the old one) is one change.
const watchDebounce = 100 * time.Millisecond

// retryInterval is how often a folder that is gone is looked for again.
var retryInterval = 500 * time.Millisecond

// watcher follows the files of the open Documents. It keeps one watch per
// folder that holds an open Document, shared by all Documents in it.
type watcher struct {
	emit func(DocFileEvent)

	mu   sync.Mutex
	dirs map[string]*dirWatch // by symlink-resolved folder
}

// dirWatch is the watch of one folder and the open Documents in it.
type dirWatch struct {
	cancel context.CancelFunc
	// docs maps a file's symlink-resolved path to the Documents (paths as the
	// page knows them) at it, and whether it was there when last looked at.
	docs map[string]map[string]bool
}

// WatchDocs follows the files of the given open Documents, replacing the
// previous list: the page calls it whenever the Document List changes. It
// emits DocFile when one of them changes, goes missing or comes back.
func (d *Docs) WatchDocs(paths []string) {
	d.watch.set(paths)
}

func (w *watcher) set(paths []string) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if w.dirs == nil {
		w.dirs = map[string]*dirWatch{}
	}
	want := map[string]map[string]map[string]bool{} // dir -> file -> doc paths
	for _, p := range paths {
		dir, file := resolve(p)
		if want[dir] == nil {
			want[dir] = map[string]map[string]bool{}
		}
		if want[dir][file] == nil {
			want[dir][file] = map[string]bool{}
		}
		want[dir][file][p] = true
	}
	for dir, dw := range w.dirs {
		if want[dir] == nil {
			dw.cancel()
			delete(w.dirs, dir)
		}
	}
	for dir, files := range want {
		dw := w.dirs[dir]
		if dw == nil {
			ctx, cancel := context.WithCancel(context.Background())
			dw = &dirWatch{cancel: cancel, docs: map[string]map[string]bool{}}
			w.dirs[dir] = dw
			// Watch before returning, so a save right after opening is seen.
			fw, _ := watchDir(ctx, dir)
			go w.run(ctx, dir, dw, fw)
		}
		old := dw.docs
		dw.docs = map[string]map[string]bool{}
		for file, docs := range files {
			dw.docs[file] = map[string]bool{}
			for p := range docs {
				present, known := old[file][p]
				if !known {
					present = exists(file)
					if !present {
						w.emit(DocFileEvent{Path: p, Kind: DocMissing})
					}
				}
				dw.docs[file][p] = present
			}
		}
	}
}

// run watches dir until ctx is canceled. If the folder goes away, its
// Documents are missing; it is looked for again until it is back.
func (w *watcher) run(ctx context.Context, dir string, dw *dirWatch, fw *mygo.FileWatcher) {
	for ctx.Err() == nil {
		if fw == nil {
			fw, _ = watchDir(ctx, dir)
		}
		if fw != nil {
			// Files may have come or gone while the folder was not watched.
			w.check(ctx, dw, nil)
			for {
				events, err := fw.Next(ctx)
				if err != nil {
					break
				}
				touched := map[string]bool{}
				for _, e := range events {
					touched[filepath.Join(fw.Root(), filepath.FromSlash(e.Path))] = true
					if e.OldPath != "" {
						touched[filepath.Join(fw.Root(), filepath.FromSlash(e.OldPath))] = true
					}
				}
				w.check(ctx, dw, touched)
			}
			fw.Close()
			fw = nil
		}
		w.check(ctx, dw, nil)
		select {
		case <-ctx.Done():
		case <-time.After(retryInterval):
		}
	}
}

func watchDir(ctx context.Context, dir string) (*mygo.FileWatcher, error) {
	return mygo.WatchFiles(ctx, dir, mygo.FileWatchOptions{Debounce: watchDebounce})
}

// check looks at the Document files in dw and emits what changed since the
// last look: a file that disappeared is missing, one that appeared is
// restored, and one in touched (paths the watch reported) that was there and
// still is has changed.
func (w *watcher) check(ctx context.Context, dw *dirWatch, touched map[string]bool) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if ctx.Err() != nil {
		return
	}
	for file, docs := range dw.docs {
		now := exists(file)
		for p, was := range docs {
			switch {
			case now && !was:
				w.emit(DocFileEvent{Path: p, Kind: DocRestored})
			case !now && was:
				w.emit(DocFileEvent{Path: p, Kind: DocMissing})
			case now && touched[file]:
				w.emit(DocFileEvent{Path: p, Kind: DocChanged})
			}
			docs[p] = now
		}
	}
}

// resolve returns the symlink-resolved folder and file of path, as a watch
// reports them (`/var` is `/private/var` on macOS). The file itself need not
// exist; if the folder doesn't either, the path is used as it is.
func resolve(path string) (dir, file string) {
	dir = filepath.Dir(path)
	if r, err := filepath.EvalSymlinks(dir); err == nil {
		dir = r
	}
	return dir, filepath.Join(dir, filepath.Base(path))
}

func exists(path string) bool {
	fi, err := os.Stat(path)
	return err == nil && !fi.IsDir()
}

// folders is how many folders are watched.
func (w *watcher) folders() int {
	w.mu.Lock()
	defer w.mu.Unlock()
	return len(w.dirs)
}
