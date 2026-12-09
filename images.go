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
// percent-encoded>`, with a Windows drive path as `/C:/…`.
// src/render/links.ts builds these URLs (on Windows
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
// missing files (or folders) and URLs that name no local file get 404.
func ImageHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		path, ok := imageFilePath(runtime.GOOS, r.URL.Host, r.URL.Path)
		if !ok {
			http.NotFound(w, r)
			return
		}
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
// and its decoded path, and whether it names one: the path itself on macOS,
// and on Windows a drive path (`/C:/x` is `C:\x`). `..` is resolved and
// cannot climb above the root or the drive. Another host would be a UNC
// share (\\server\share), which the app does not load from: Windows would
// connect, and sign in, to that server.
func imageFilePath(goos, host, urlPath string) (string, bool) {
	if host != "" && host != "localhost" {
		return "", false
	}
	if goos != "windows" {
		return path.Clean("/" + urlPath), true
	}
	if len(urlPath) < 4 || urlPath[0] != '/' || !isDriveLetter(urlPath[1]) || urlPath[2] != ':' || urlPath[3] != '/' {
		return "", false
	}
	rest := path.Clean(urlPath[3:]) // "/…" with `..` stopped at the drive's root
	return urlPath[1:3] + strings.ReplaceAll(rest, "/", `\`), true
}

func isDriveLetter(c byte) bool { return 'a' <= c && c <= 'z' || 'A' <= c && c <= 'Z' }
