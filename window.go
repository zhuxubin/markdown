package main

// TitledWindow is the part of the native window the service changes. It is
// an interface so tests can replace mygo.Window, which needs a running app.
type TitledWindow interface {
	SetTitle(title string)
}

// SetWindowTitle sets the native window's title. The page calls it whenever
// the Active Document changes: the file name, or the app name when no
// Document is open. MyGo does not copy document.title to the window.
func (d *Docs) SetWindowTitle(title string) {
	if d.window == nil {
		return
	}
	if w := d.window(); w != nil {
		w.SetTitle(title)
	}
}
