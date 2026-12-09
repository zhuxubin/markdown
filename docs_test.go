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

// fakeDialog stands in for the native open dialog, which needs a running app.
type fakeDialog struct{ paths []string }

func (f fakeDialog) OpenMarkdown(context.Context) ([]string, error) { return f.paths, nil }
