package main

import (
	"net/http"
	"os"
	"path"
	"path/filepath"
	"runtime"
	"strings"
)

// LocalImageScheme is the custom URL scheme the page loads local images
// through: `localfile://localhost/<absolute path, each segment
// percent-encoded>`, with a Windows drive path as `/C:/…` and a UNC path's
// server as the host. src/render/links.ts builds these URLs (on Windows
// WebView2 loads them as http://localfile.localhost/…, which MyGo maps back).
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
		path := imageFilePath(runtime.GOOS, r.URL.Host, r.URL.Path)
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

// imageFilePath is the file an image URL names on goos, from the URL's host
// and its decoded path: the path itself on macOS, and on Windows the drive
// path (`/C:/x` is `C:\x`) or, for another host, the UNC path
// (`\\server\share\x`). `..` is resolved either way.
func imageFilePath(goos, host, urlPath string) string {
	if goos != "windows" {
		return path.Clean(urlPath)
	}
	clean := path.Clean(urlPath)
	if host != "" && host != "localhost" {
		return `\\` + host + strings.ReplaceAll(clean, "/", `\`)
	}
	return strings.ReplaceAll(strings.TrimPrefix(clean, "/"), "/", `\`)
}
