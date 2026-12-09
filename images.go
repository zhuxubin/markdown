package main

import (
	"net/http"
	"os"
	"path/filepath"
	"strings"
)

// LocalImageScheme is the custom URL scheme the page loads local images
// through: `localfile://localhost/<absolute path, each segment
// percent-encoded>`. src/render/images.ts builds these URLs.
const LocalImageScheme = "localfile"

// imageExts are the file extensions ImageHandler serves. There is on purpose
// no folder allowlist (spec): a Document may point anywhere on disk.
var imageExts = map[string]bool{
	".png": true, ".jpg": true, ".jpeg": true, ".gif": true, ".svg": true,
	".webp": true, ".bmp": true, ".ico": true, ".avif": true,
}

// ImageHandler serves local image files by their absolute path (the URL's
// path, already percent-decoded). Files that are not images get 403, and
// missing files (or folders) get 404.
func ImageHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path := filepath.Clean(r.URL.Path)
		if !imageExts[strings.ToLower(filepath.Ext(path))] {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		info, err := os.Stat(path)
		if err != nil || info.IsDir() {
			http.NotFound(w, r)
			return
		}
		// Sets Content-Type from the extension (svg is image/svg+xml) and handles Range.
		http.ServeFile(w, r, path)
	})
}
