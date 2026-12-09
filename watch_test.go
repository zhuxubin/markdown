package main

import (
	"os"
	"path/filepath"
	"testing"
	"time"
)

// recorder collects the DocFileEvents a Docs service emits.
type recorder struct{ events chan DocFileEvent }

func watchedDocs(t *testing.T) (*Docs, *recorder) {
	t.Helper()
	rec := &recorder{events: make(chan DocFileEvent, 64)}
	docs := NewDocs(fakeDialog{})
	docs.emitFile = func(e DocFileEvent) { rec.events <- e }
	t.Cleanup(func() { docs.WatchDocs(nil) })
	return docs, rec
}

// next waits for the next event, failing after a few seconds.
func (r *recorder) next(t *testing.T) DocFileEvent {
	t.Helper()
	select {
	case e := <-r.events:
		return e
	case <-time.After(5 * time.Second):
		t.Fatal("no event")
		return DocFileEvent{}
	}
}

// quiet fails if any event arrives within the settle time.
func (r *recorder) quiet(t *testing.T) {
	t.Helper()
	select {
	case e := <-r.events:
		t.Fatalf("unexpected event %+v", e)
	case <-time.After(400 * time.Millisecond):
	}
}

func write(t *testing.T, path, content string) {
	t.Helper()
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

func TestWatchReportsAChangedDocument(t *testing.T) {
	path := filepath.Join(t.TempDir(), "a.md")
	write(t, path, "one")
	docs, rec := watchedDocs(t)
	docs.WatchDocs([]string{path})

	write(t, path, "two")

	if got := rec.next(t); got != (DocFileEvent{Path: path, Kind: DocChanged}) {
		t.Fatalf("got %+v", got)
	}
}

func TestWatchReportsADeletedDocumentAsMissingAndItsReturnAsRestored(t *testing.T) {
	path := filepath.Join(t.TempDir(), "a.md")
	write(t, path, "one")
	docs, rec := watchedDocs(t)
	docs.WatchDocs([]string{path})

	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	if got := rec.next(t); got != (DocFileEvent{Path: path, Kind: DocMissing}) {
		t.Fatalf("after delete: %+v", got)
	}

	write(t, path, "back")
	if got := rec.next(t); got != (DocFileEvent{Path: path, Kind: DocRestored}) {
		t.Fatalf("after restore: %+v", got)
	}
	rec.quiet(t)
}

func TestWatchReportsADocumentMovedAwayAsMissing(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "a.md")
	write(t, path, "one")
	docs, rec := watchedDocs(t)
	docs.WatchDocs([]string{path})

	if err := os.Rename(path, filepath.Join(dir, "b.md")); err != nil {
		t.Fatal(err)
	}

	if got := rec.next(t); got != (DocFileEvent{Path: path, Kind: DocMissing}) {
		t.Fatalf("got %+v", got)
	}
}

func TestWatchReportsAnAtomicSaveAsOneChange(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "a.md")
	write(t, path, "one")
	docs, rec := watchedDocs(t)
	docs.WatchDocs([]string{path})

	tmp := filepath.Join(dir, ".a.md.tmp")
	write(t, tmp, "two")
	if err := os.Rename(tmp, path); err != nil {
		t.Fatal(err)
	}

	if got := rec.next(t); got != (DocFileEvent{Path: path, Kind: DocChanged}) {
		t.Fatalf("got %+v", got)
	}
	rec.quiet(t)
}

func TestWatchDebouncesQuickWritesIntoOneChange(t *testing.T) {
	path := filepath.Join(t.TempDir(), "a.md")
	write(t, path, "one")
	docs, rec := watchedDocs(t)
	docs.WatchDocs([]string{path})

	for _, s := range []string{"two", "three", "four"} {
		write(t, path, s)
		time.Sleep(10 * time.Millisecond)
	}

	if got := rec.next(t); got != (DocFileEvent{Path: path, Kind: DocChanged}) {
		t.Fatalf("got %+v", got)
	}
	rec.quiet(t)
}

func TestWatchIgnoresOtherFilesInTheFolder(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "a.md")
	write(t, path, "one")
	docs, rec := watchedDocs(t)
	docs.WatchDocs([]string{path})

	write(t, filepath.Join(dir, "other.md"), "x")

	rec.quiet(t)
}

func TestWatchReportsADocumentWatchedWhileGoneAsMissing(t *testing.T) {
	path := filepath.Join(t.TempDir(), "gone.md")
	docs, rec := watchedDocs(t)

	docs.WatchDocs([]string{path})

	if got := rec.next(t); got != (DocFileEvent{Path: path, Kind: DocMissing}) {
		t.Fatalf("got %+v", got)
	}
}

func TestWatchSharesOneWatchPerFolderUntilItsLastDocumentCloses(t *testing.T) {
	dir := t.TempDir()
	a, b := filepath.Join(dir, "a.md"), filepath.Join(dir, "b.md")
	other := filepath.Join(t.TempDir(), "c.md")
	for _, p := range []string{a, b, other} {
		write(t, p, "one")
	}
	docs, rec := watchedDocs(t)

	docs.WatchDocs([]string{a, b, other})
	if n := docs.watch.folders(); n != 2 {
		t.Fatalf("watching %d folders, want 2", n)
	}

	docs.WatchDocs([]string{b, other}) // a closed: its folder still holds b
	if n := docs.watch.folders(); n != 2 {
		t.Fatalf("watching %d folders, want 2", n)
	}
	write(t, a, "two")
	rec.quiet(t)
	write(t, b, "two")
	if got := rec.next(t); got != (DocFileEvent{Path: b, Kind: DocChanged}) {
		t.Fatalf("got %+v", got)
	}

	docs.WatchDocs([]string{other}) // b closed: the folder is no longer watched
	if n := docs.watch.folders(); n != 1 {
		t.Fatalf("watching %d folders, want 1", n)
	}
	write(t, b, "three")
	rec.quiet(t)
}

func TestWatchReportsTheDocumentPathAsOpenedThroughASymlink(t *testing.T) {
	real := t.TempDir()
	link := filepath.Join(t.TempDir(), "link")
	if err := os.Symlink(real, link); err != nil {
		t.Fatal(err)
	}
	write(t, filepath.Join(real, "a.md"), "one")
	path := filepath.Join(link, "a.md")
	docs, rec := watchedDocs(t)
	docs.WatchDocs([]string{path})

	write(t, path, "two")

	if got := rec.next(t); got != (DocFileEvent{Path: path, Kind: DocChanged}) {
		t.Fatalf("got %+v", got)
	}
}

func TestWatchFollowsAFolderThatIsRemovedAndRestored(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "notes")
	if err := os.Mkdir(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(dir, "a.md")
	write(t, path, "one")
	docs, rec := watchedDocs(t)
	docs.WatchDocs([]string{path})

	if err := os.RemoveAll(dir); err != nil {
		t.Fatal(err)
	}
	if got := rec.next(t); got != (DocFileEvent{Path: path, Kind: DocMissing}) {
		t.Fatalf("after removing the folder: %+v", got)
	}

	if err := os.Mkdir(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	write(t, path, "back")
	if got := rec.next(t); got != (DocFileEvent{Path: path, Kind: DocRestored}) {
		t.Fatalf("after restoring: %+v", got)
	}
}
