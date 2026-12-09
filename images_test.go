package main

import (
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// imageURL is the URL the frontend builds for a local file: each path
// segment percent-encoded.
func imageURL(path string) string {
	segments := strings.Split(path, "/")
	for i, s := range segments {
		segments[i] = url.PathEscape(s)
	}
	return LocalImageScheme + "://localhost" + strings.Join(segments, "/")
}

func serveImage(t *testing.T, path string) *httptest.ResponseRecorder {
	t.Helper()
	rec := httptest.NewRecorder()
	ImageHandler().ServeHTTP(rec, httptest.NewRequest(http.MethodGet, imageURL(path), nil))
	return rec
}

func writeFile(t *testing.T, path, content string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>`

func TestImageHandlerServesAnImageByItsAbsolutePath(t *testing.T) {
	path := filepath.Join(t.TempDir(), "pic.svg")
	writeFile(t, path, svg)

	rec := serveImage(t, path)

	if rec.Code != http.StatusOK || rec.Body.String() != svg {
		t.Fatalf("got %d %q", rec.Code, rec.Body.String())
	}
	if ct := rec.Header().Get("Content-Type"); ct != "image/svg+xml" {
		t.Fatalf("Content-Type %q", ct)
	}
}

func TestImageHandlerServesPathsWithSpacesAndChineseCharacters(t *testing.T) {
	path := filepath.Join(t.TempDir(), "我的 图片", "截图 1.PNG")
	writeFile(t, path, "png bytes")

	rec := serveImage(t, path)

	if rec.Code != http.StatusOK || rec.Body.String() != "png bytes" {
		t.Fatalf("got %d %q", rec.Code, rec.Body.String())
	}
}

func TestImageHandlerForbidsFilesThatAreNotImages(t *testing.T) {
	dir := t.TempDir()
	for _, name := range []string{"notes.md", "secret.txt", "noext"} {
		path := filepath.Join(dir, name)
		writeFile(t, path, "text")

		if rec := serveImage(t, path); rec.Code != http.StatusForbidden {
			t.Errorf("%s: got %d, want 403", name, rec.Code)
		}
	}
}

func TestImageHandlerReturnsNotFoundForAMissingImage(t *testing.T) {
	rec := serveImage(t, filepath.Join(t.TempDir(), "gone.png"))

	if rec.Code != http.StatusNotFound {
		t.Fatalf("got %d, want 404", rec.Code)
	}
}

func TestImageHandlerReturnsNotFoundForAFolderNamedLikeAnImage(t *testing.T) {
	path := filepath.Join(t.TempDir(), "album.png")
	if err := os.Mkdir(path, 0o755); err != nil {
		t.Fatal(err)
	}

	if rec := serveImage(t, path); rec.Code != http.StatusNotFound {
		t.Fatalf("got %d, want 404", rec.Code)
	}
}

func TestImageFilePathMapsTheURLToAPathOfTheOS(t *testing.T) {
	cases := []struct {
		goos, host, urlPath, want string
		ok                        bool
	}{
		{"darwin", "localhost", "/Users/me/a b.png", "/Users/me/a b.png", true},
		{"darwin", "", "/Users/me/../x.png", "/Users/x.png", true},
		{"windows", "localhost", "/C:/Users/me/a b.png", `C:\Users\me\a b.png`, true},
		{"windows", "", "/d:/pics/../x.png", `d:\x.png`, true},
		// `..` cannot climb above the drive.
		{"windows", "localhost", "/C:/../../x.png", `C:\x.png`, true},
		// Not a drive path: it would be relative to the working directory.
		{"windows", "localhost", "/Users/x.png", "", false},
		// Another host would be a UNC share, which the app does not load from.
		{"windows", "server", "/share/x.png", "", false},
		{"darwin", "server", "/share/x.png", "", false},
	}
	for _, c := range cases {
		got, ok := imageFilePath(c.goos, c.host, c.urlPath)
		if got != c.want || ok != c.ok {
			t.Errorf("imageFilePath(%q, %q, %q) = %q, %v, want %q, %v", c.goos, c.host, c.urlPath, got, ok, c.want, c.ok)
		}
	}
}
