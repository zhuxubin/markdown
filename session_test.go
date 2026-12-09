package main

import (
	"errors"
	"os"
	"path/filepath"
	"reflect"
	"testing"
)

// docsWithSessionAt returns the service storing its Session at path.
func docsWithSessionAt(path string) *Docs {
	docs := NewDocs(fakeDialog{})
	docs.sessionFile = func() (string, error) { return path, nil }
	return docs
}

func TestASavedSessionLoadsBackTheSame(t *testing.T) {
	path := filepath.Join(t.TempDir(), "nested", "session.json")
	saved := Session{
		Documents: []SessionDoc{
			{Path: "/notes/b.md", Scroll: 120},
			{Path: "/notes/a.md", Scroll: 0},
		},
		Active:       "/notes/a.md",
		SidebarWidth: 300,
	}

	if err := docsWithSessionAt(path).SaveSession(saved); err != nil {
		t.Fatalf("SaveSession: %v", err)
	}
	got := docsWithSessionAt(path).LoadSession()

	if !reflect.DeepEqual(got, saved) {
		t.Fatalf("got %+v, want %+v", got, saved)
	}
}

func TestASessionRemembersTheModeAndTheEditorWidth(t *testing.T) {
	path := filepath.Join(t.TempDir(), "session.json")
	saved := Session{
		Documents:   []SessionDoc{{Path: "/a.md"}},
		Active:      "/a.md",
		Mode:        "edit",
		EditorWidth: 520,
	}

	if err := docsWithSessionAt(path).SaveSession(saved); err != nil {
		t.Fatalf("SaveSession: %v", err)
	}
	got := docsWithSessionAt(path).LoadSession()

	if got.Mode != "edit" || got.EditorWidth != 520 {
		t.Fatalf("got %+v", got)
	}
}

func TestASessionFromAnOlderVersionStillLoads(t *testing.T) {
	path := filepath.Join(t.TempDir(), "session.json")
	old := `{"documents":[{"path":"/a.md","scroll":5}],"active":"/a.md","sidebarWidth":300,"outlineWidth":200,"outlineHidden":true}`
	if err := os.WriteFile(path, []byte(old), 0o644); err != nil {
		t.Fatal(err)
	}

	got := docsWithSessionAt(path).LoadSession()

	want := Session{Documents: []SessionDoc{{Path: "/a.md", Scroll: 5}}, Active: "/a.md", SidebarWidth: 300}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %+v, want %+v", got, want)
	}
}

func TestNoSessionFileLoadsAnEmptySession(t *testing.T) {
	got := docsWithSessionAt(filepath.Join(t.TempDir(), "session.json")).LoadSession()

	if !reflect.DeepEqual(got, emptySession()) {
		t.Fatalf("got %+v", got)
	}
}

func TestACorruptSessionFileLoadsAnEmptySession(t *testing.T) {
	path := filepath.Join(t.TempDir(), "session.json")
	if err := os.WriteFile(path, []byte(`{"documents": [{"path": `), 0o644); err != nil {
		t.Fatal(err)
	}

	got := docsWithSessionAt(path).LoadSession()

	if !reflect.DeepEqual(got, emptySession()) {
		t.Fatalf("got %+v", got)
	}
}

func TestNoSessionDirLoadsAnEmptySession(t *testing.T) {
	docs := NewDocs(fakeDialog{})
	docs.sessionFile = func() (string, error) { return "", errors.New("no data dir") }

	if got := docs.LoadSession(); !reflect.DeepEqual(got, emptySession()) {
		t.Fatalf("got %+v", got)
	}
	if err := docs.SaveSession(Session{}); err == nil {
		t.Fatal("expected an error")
	}
}

func TestAnEmptySessionHasAnEmptyDocumentList(t *testing.T) {
	// The page iterates the list; JSON null would break it.
	if emptySession().Documents == nil {
		t.Fatal("Documents is nil")
	}
}

func TestFlushSessionSavesWhatThePageReports(t *testing.T) {
	path := filepath.Join(t.TempDir(), "session.json")
	docs := docsWithSessionAt(path)
	final := Session{Documents: []SessionDoc{{Path: "/a.md", Scroll: 9}}, Active: "/a.md"}

	docs.flushSession(func() (Session, error) { return final, nil })

	if got := docs.LoadSession(); !reflect.DeepEqual(got, final) {
		t.Fatalf("got %+v", got)
	}
}

func TestASaveAfterTheQuitFlushDoesNotReplaceIt(t *testing.T) {
	path := filepath.Join(t.TempDir(), "session.json")
	docs := docsWithSessionAt(path)
	final := Session{Documents: []SessionDoc{{Path: "/final.md"}}, Active: "/final.md"}

	docs.flushSession(func() (Session, error) { return final, nil })
	_ = docs.SaveSession(Session{Documents: []SessionDoc{{Path: "/late.md"}}, Active: "/late.md"})

	if got := docs.LoadSession(); !reflect.DeepEqual(got, final) {
		t.Fatalf("got %+v", got)
	}
}

func TestSavesResumeWhenTheQuitIsCanceled(t *testing.T) {
	path := filepath.Join(t.TempDir(), "session.json")
	docs := docsWithSessionAt(path)
	docs.flushSession(func() (Session, error) { return Session{Active: "/quit.md"}, nil })
	later := Session{Documents: []SessionDoc{{Path: "/later.md"}}, Active: "/later.md"}

	docs.quitCanceled()
	_ = docs.SaveSession(later)

	if got := docs.LoadSession(); !reflect.DeepEqual(got, later) {
		t.Fatalf("got %+v", got)
	}
}

func TestFlushSessionKeepsTheLastSaveWhenThePageCannotAnswer(t *testing.T) {
	path := filepath.Join(t.TempDir(), "session.json")
	docs := docsWithSessionAt(path)
	last := Session{Documents: []SessionDoc{{Path: "/a.md"}}, Active: "/a.md"}
	if err := docs.SaveSession(last); err != nil {
		t.Fatal(err)
	}

	docs.flushSession(func() (Session, error) { return Session{}, errors.New("page gone") })

	if got := docs.LoadSession(); !reflect.DeepEqual(got, last) {
		t.Fatalf("got %+v", got)
	}
}
