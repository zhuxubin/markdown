package main

import (
	"errors"
	"testing"
)

// fakeShell records the URLs it was asked to open, instead of opening a browser.
type fakeShell struct{ opened []string }

func (f *fakeShell) OpenExternal(url string) error {
	f.opened = append(f.opened, url)
	return nil
}

func TestOpenExternalHandsWebAndMailLinksToTheShell(t *testing.T) {
	docs := NewDocs(fakeDialog{})
	shell := &fakeShell{}
	docs.shell = shell

	for _, u := range []string{"https://example.com/a?b=1", "http://example.com", "mailto:me@example.com", "HTTPS://EXAMPLE.COM"} {
		if err := docs.OpenExternal(u); err != nil {
			t.Fatalf("%s: %v", u, err)
		}
	}

	if len(shell.opened) != 4 {
		t.Fatalf("opened %v", shell.opened)
	}
}

func TestOpenExternalRefusesOtherSchemes(t *testing.T) {
	docs := NewDocs(fakeDialog{})
	shell := &fakeShell{}
	docs.shell = shell

	for _, u := range []string{"file:///etc/passwd", "javascript:alert(1)", "/abs/path.md", "x-apple.systempreferences:"} {
		if err := docs.OpenExternal(u); !errors.Is(err, ErrNotExternal) {
			t.Errorf("%s: got %v, want ErrNotExternal", u, err)
		}
	}
	if len(shell.opened) != 0 {
		t.Fatalf("opened %v", shell.opened)
	}
}

func TestIsExternalURL(t *testing.T) {
	cases := map[string]bool{
		"https://example.com":  true,
		"http://example.com/x": true,
		"mailto:a@b.c":         true,
		"mygo://localhost/":    false,
		"localfile:///a.png":   false,
		"file:///a.md":         false,
		"about:blank":          false,
		"not a url at all":     false,
	}
	for u, want := range cases {
		if got := isExternalURL(u); got != want {
			t.Errorf("isExternalURL(%q) = %v, want %v", u, got, want)
		}
	}
}

func TestLeavesAppOnlyForExternalLinksOnAnotherOrigin(t *testing.T) {
	cases := []struct {
		target, page string
		want         bool
	}{
		{"https://example.com/", "mygo://localhost/", true},
		{"mailto:a@b.c", "mygo://localhost/", true},
		// The dev server serves the page over http; reloading it stays in the app.
		{"http://localhost:5173/", "http://localhost:5173/", false},
		{"http://localhost:5173/?t=1", "http://localhost:5173/", false},
		{"http://localhost:8080/", "http://localhost:5173/", true},
		{"mygo://localhost/index.html", "mygo://localhost/", false},
	}
	for _, c := range cases {
		if got := leavesApp(c.target, c.page); got != c.want {
			t.Errorf("leavesApp(%q, %q) = %v, want %v", c.target, c.page, got, c.want)
		}
	}
}
