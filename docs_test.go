package main

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	"github.com/egoist/mygo"
)

func TestReadDocReturnsTheFileContent(t *testing.T) {
	path := filepath.Join(t.TempDir(), "note.md")
	if err := os.WriteFile(path, []byte("# Hello\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	docs := NewDocs(fakeDialog{})

	doc, err := docs.ReadDoc(path)

	if err != nil {
		t.Fatalf("ReadDoc: %v", err)
	}
	if doc.Path != path || doc.Content != "# Hello\n" {
		t.Fatalf("got %+v", doc)
	}
}

func TestReadDocFailsForAMissingFile(t *testing.T) {
	docs := NewDocs(fakeDialog{})

	if _, err := docs.ReadDoc(filepath.Join(t.TempDir(), "gone.md")); err == nil {
		t.Fatal("expected an error")
	}
}

func TestPickFilesReturnsWhatTheDialogChose(t *testing.T) {
	docs := NewDocs(fakeDialog{paths: []string{"/a/b.md"}})

	paths, err := docs.PickFiles(context.Background())

	if err != nil || len(paths) != 1 || paths[0] != "/a/b.md" {
		t.Fatalf("got %v, %v", paths, err)
	}
}

func TestPickFilesReturnsAnEmptyListWhenCanceled(t *testing.T) {
	docs := NewDocs(fakeDialog{paths: nil})

	paths, err := docs.PickFiles(context.Background())

	if err != nil || paths == nil || len(paths) != 0 {
		t.Fatalf("got %#v, %v", paths, err)
	}
}

func TestQueuedOpensAreTakenOnceAndAnnounced(t *testing.T) {
	docs := NewDocs(fakeDialog{})
	announced := 0
	docs.announce = func() { announced++ }

	docs.queueOpen("/a.md")
	docs.queueOpen("/b.md")

	if got := docs.TakePendingOpens(); len(got) != 2 || got[0] != "/a.md" || got[1] != "/b.md" {
		t.Fatalf("first take: %v", got)
	}
	if got := docs.TakePendingOpens(); got == nil || len(got) != 0 {
		t.Fatalf("second take: %#v", got)
	}
	if announced != 2 {
		t.Fatalf("announced %d times", announced)
	}
}

func TestStatPathsTellsFilesFromFoldersAndMissingPaths(t *testing.T) {
	dir := t.TempDir()
	file := filepath.Join(dir, "a.md")
	if err := os.WriteFile(file, nil, 0o644); err != nil {
		t.Fatal(err)
	}
	folder := filepath.Join(dir, "folder.md")
	if err := os.Mkdir(folder, 0o755); err != nil {
		t.Fatal(err)
	}
	gone := filepath.Join(dir, "gone.md")

	got := NewDocs(fakeDialog{}).StatPaths([]string{file, folder, gone})

	want := []PathStat{
		{Path: file, Exists: true},
		{Path: folder, Exists: true, IsDir: true},
		{Path: gone},
	}
	if len(got) != len(want) {
		t.Fatalf("got %+v", got)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("got[%d] = %+v, want %+v", i, got[i], want[i])
		}
	}
}

// fakeDialog stands in for the native open dialog, which needs a running app.
type fakeDialog struct{ paths []string }

func (f fakeDialog) OpenMarkdown(context.Context) ([]string, error) { return f.paths, nil }

func TestWriteDocReplacesTheFileContent(t *testing.T) {
	path := filepath.Join(t.TempDir(), "note.md")
	if err := os.WriteFile(path, []byte("old"), 0o644); err != nil {
		t.Fatal(err)
	}

	if err := NewDocs(fakeDialog{}).WriteDoc(path, "# New\n"); err != nil {
		t.Fatalf("WriteDoc: %v", err)
	}

	content, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if string(content) != "# New\n" {
		t.Fatalf("got %q", content)
	}
}

func TestWriteDocCreatesAFileThatWentMissing(t *testing.T) {
	path := filepath.Join(t.TempDir(), "note.markdown")

	if err := NewDocs(fakeDialog{}).WriteDoc(path, "back"); err != nil {
		t.Fatalf("WriteDoc: %v", err)
	}
	if _, err := os.Stat(path); err != nil {
		t.Fatal(err)
	}
}

func TestWriteDocRefusesAFileThatIsNotMarkdown(t *testing.T) {
	path := filepath.Join(t.TempDir(), "notes.txt")

	if err := NewDocs(fakeDialog{}).WriteDoc(path, "x"); err == nil {
		t.Fatal("expected an error")
	}
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatalf("the file was written: %v", err)
	}
}

func TestQuitIsHeldWhileThePageHasUnsavedEdits(t *testing.T) {
	docs := NewDocs(fakeDialog{})
	asked := 0
	docs.emitConfirmQuit = func() { asked++ }
	docs.pageHasUnsavedEdits = func() bool { return true }
	e := &mygo.QuitEvent{}

	if !docs.HoldQuit(e) {
		t.Fatal("HoldQuit did not hold")
	}
	if !e.DefaultPrevented() || asked != 1 {
		t.Fatalf("prevented %v, asked %d", e.DefaultPrevented(), asked)
	}
}

func TestQuitProceedsWithoutUnsavedEdits(t *testing.T) {
	docs := NewDocs(fakeDialog{})
	docs.pageHasUnsavedEdits = func() bool { return false }
	e := &mygo.QuitEvent{}

	if docs.HoldQuit(e) || e.DefaultPrevented() {
		t.Fatal("HoldQuit held a clean quit")
	}
}

func TestQuitIsNotHeldWhenTheOSEndsTheSession(t *testing.T) {
	docs := NewDocs(fakeDialog{})
	docs.pageHasUnsavedEdits = func() bool { return true }
	e := &mygo.QuitEvent{SessionEnding: true}

	if docs.HoldQuit(e) || e.DefaultPrevented() {
		t.Fatal("HoldQuit held a session-ending quit")
	}
}

func TestAWindowCloseIsHeldOnlyForUnsavedEdits(t *testing.T) {
	docs := NewDocs(fakeDialog{})
	unsaved := true
	docs.pageHasUnsavedEdits = func() bool { return unsaved }
	asked := 0
	docs.emitConfirmQuit = func() { asked++ }

	if !docs.HoldForUnsavedEdits() || asked != 1 {
		t.Fatalf("held %v, asked %d", true, asked)
	}
	unsaved = false
	if docs.HoldForUnsavedEdits() {
		t.Fatal("held a close without unsaved edits")
	}
}

// fakeWindow records the titles it was given, instead of a native window.
type fakeWindow struct{ titles []string }

func (f *fakeWindow) SetTitle(title string) { f.titles = append(f.titles, title) }

func TestSetWindowTitleSetsTheNativeTitle(t *testing.T) {
	docs := NewDocs(fakeDialog{})
	w := &fakeWindow{}
	docs.window = func() TitledWindow { return w }

	docs.SetWindowTitle("plan.md")

	if len(w.titles) != 1 || w.titles[0] != "plan.md" {
		t.Fatalf("titles %v", w.titles)
	}
}

func TestSetWindowTitleDoesNothingBeforeTheWindowExists(t *testing.T) {
	docs := NewDocs(fakeDialog{})
	docs.window = func() TitledWindow { return nil }

	docs.SetWindowTitle("plan.md") // must not panic
}
