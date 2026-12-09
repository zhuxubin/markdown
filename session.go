package main

import (
	"encoding/json"
	"log"
	"os"
	"path/filepath"

	"github.com/egoist/mygo"
)

// Session is what the page restores on the next launch: the Document List
// in order with each Document's scroll position, the Active Document, the
// Document List's width, and the mode with the editor pane's width. Window
// size is restored by the window's StateKey. A zero width means the page's
// default. The Outline is not kept: it starts collapsed on every launch.
type Session struct {
	Documents    []SessionDoc `json:"documents"`
	Active       string       `json:"active"`
	SidebarWidth int          `json:"sidebarWidth"`
	// Mode is the window's last mode: "read" or "edit"; empty means "read".
	Mode string `json:"mode"`
	// EditorWidth is the width of the editor pane in edit mode, in pixels;
	// 0 means the page's default.
	EditorWidth int `json:"editorWidth"`
}

// SessionDoc is an open Document in a Session.
type SessionDoc struct {
	Path string `json:"path"`
	// Scroll is how far the Document was scrolled, in pixels.
	Scroll float64 `json:"scroll"`
}

func emptySession() Session { return Session{Documents: []SessionDoc{}} }

// userDataSessionFile is where the Session is kept: session.json in the
// app's user data folder.
func userDataSessionFile() (string, error) {
	dir, err := mygo.App.Path(mygo.PathUserData)
	if err != nil {
		return "", err
	}
	return filepath.Join(dir, "session.json"), nil
}

// LoadSession returns the saved Session. With no saved Session, or one that
// cannot be read, it returns an empty Session, so the app starts empty.
func (d *Docs) LoadSession() Session {
	path, err := d.sessionFile()
	if err != nil {
		log.Printf("session: %v", err)
		return emptySession()
	}
	data, err := os.ReadFile(path)
	if err != nil {
		if !os.IsNotExist(err) {
			log.Printf("session: %v", err)
		}
		return emptySession()
	}
	var s Session
	if err := json.Unmarshal(data, &s); err != nil {
		log.Printf("session: ignoring %s: %v", path, err)
		return emptySession()
	}
	if s.Documents == nil {
		s.Documents = []SessionDoc{}
	}
	return s
}

// SaveSession replaces the saved Session with s. After the quit flush it
// does nothing, so a late throttled save cannot replace the final Session.
func (d *Docs) SaveSession(s Session) error {
	d.sessionMu.Lock()
	defer d.sessionMu.Unlock()
	if d.sessionFinal {
		return nil
	}
	return d.writeSession(s)
}

func (d *Docs) writeSession(s Session) error {
	path, err := d.sessionFile()
	if err != nil {
		return err
	}
	if s.Documents == nil {
		s.Documents = []SessionDoc{}
	}
	data, err := json.MarshalIndent(s, "", "  ")
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	// Write then rename, so a crash mid-write never leaves a torn file.
	tmp, err := os.CreateTemp(filepath.Dir(path), ".session-*.json")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	if _, err := tmp.Write(data); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	return os.Rename(tmp.Name(), path)
}

// flushSession saves the Session the page reports, on quit. If the page
// cannot answer, the last throttled save stays.
func (d *Docs) flushSession(pull func() (Session, error)) {
	s, err := pull()
	if err != nil {
		log.Printf("session: could not get it from the page on quit: %v", err)
		return
	}
	d.sessionMu.Lock()
	defer d.sessionMu.Unlock()
	if err := d.writeSession(s); err != nil {
		log.Printf("session: could not save it on quit: %v", err)
		return
	}
	d.sessionFinal = true
}

// quitCanceled lets the page's saves through again after a canceled quit.
func (d *Docs) quitCanceled() {
	d.sessionMu.Lock()
	d.sessionFinal = false
	d.sessionMu.Unlock()
}

// pageSession is the JavaScript that returns the page's current Session
// (set up by src/workspace/session.ts).
const pageSession = "return window.currentSession()"
