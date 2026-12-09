package main

import (
	"errors"
	"net/url"
	"strings"

	"github.com/egoist/mygo"
)

// Shell opens URLs with the system's default program. It is an interface so
// tests can replace mygo.Shell, which needs a running app.
type Shell interface {
	OpenExternal(url string) error
}

// ErrNotExternal is returned by OpenExternal for a URL that is not an
// http(s) or mailto link.
var ErrNotExternal = errors.New("not an http(s) or mailto URL")

// OpenExternal opens an http(s) or mailto link with the system's default
// program (the browser, the mail app). Other URLs are refused, so the page
// cannot use it to launch arbitrary files or apps.
func (d *Docs) OpenExternal(rawURL string) error {
	if !isExternalURL(rawURL) {
		return ErrNotExternal
	}
	return d.externalShell().OpenExternal(rawURL)
}

func (d *Docs) externalShell() Shell {
	if d.shell == nil {
		return nativeShell{}
	}
	return d.shell
}

// isExternalURL says whether a URL is one the system's default program
// should open: http, https or mailto.
func isExternalURL(rawURL string) bool {
	u, err := url.Parse(rawURL)
	if err != nil {
		return false
	}
	switch strings.ToLower(u.Scheme) {
	case "http", "https":
		return u.Host != ""
	case "mailto":
		return true
	}
	return false
}

// leavesApp says whether navigating the page at pageURL to target would
// leave the app for an external link. Same-origin navigations (a reload, or
// the dev server, which serves the page over http) stay in the app.
func leavesApp(target, pageURL string) bool {
	if !isExternalURL(target) {
		return false
	}
	t, err1 := url.Parse(target)
	p, err2 := url.Parse(pageURL)
	if err1 != nil || err2 != nil {
		return true
	}
	return !strings.EqualFold(t.Scheme, p.Scheme) || !strings.EqualFold(t.Host, p.Host)
}

// keepPageInApp stops the window from navigating to external links, which
// would turn the viewer into a browser, and opens them with the shell
// instead. The page already sends link clicks to OpenExternal; this catches
// whatever slips past it.
func keepPageInApp(page *mygo.Page, shell Shell) {
	page.OnWillNavigate(func(e *mygo.NavigateEvent) {
		if leavesApp(e.URL, page.URL()) {
			e.PreventDefault()
			go func() { _ = shell.OpenExternal(e.URL) }()
		}
	})
}

// nativeShell is the real Shell.
type nativeShell struct{}

func (nativeShell) OpenExternal(url string) error { return mygo.Shell.OpenExternal(url) }
