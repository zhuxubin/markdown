package main

import (
	"context"
	"os"
	"path/filepath"
	"testing"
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
