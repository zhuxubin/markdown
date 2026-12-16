package main

import (
	"errors"
	"log"
	"sync/atomic"

	"github.com/egoist/mygo"
)

func main() {
	// A second launch hands its files to the first instance (through
	// OnOpenFile there) and exits.
	if !mygo.App.RequestSingleInstanceLock() {
		return
	}

	docs := NewDocs(nativeDialog{})
	var window atomic.Pointer[mygo.Window]
	docs.window = func() TitledWindow {
		if w := window.Load(); w != nil && !w.IsDestroyed() {
			return w
		}
		return nil // not a typed nil, so SetWindowTitle sees no window
	}

	// Finder, File Explorer, Dock drops and command-line args all arrive here,
	// possibly before the window exists; the page takes them with TakePendingOpens.
	mygo.App.SetOpenFileExtensions(markdownExtensions...)
	mygo.App.OnOpenFile(docs.queueOpen)
	mygo.App.OnSecondInstance(func([]string, string) {
		if w := window.Load(); w != nil {
			w.Restore()
			w.Focus()
		}
	})
	mygo.Bind(docs)
	// Local images load through their own scheme; file:// is blocked in the page.
	if err := mygo.Protocol.Handle(LocalImageScheme, ImageHandler()); err != nil {
		log.Fatal(err)
	}

	// The page holds the drafts, so it answers whether there are unsaved
	// edits; a quit or a window close waits for it to save or discard them.
	docs.pageHasUnsavedEdits = func() bool {
		w := window.Load()
		if w == nil || w.IsDestroyed() {
			return false
		}
		unsaved, err := mygo.EvalAs[bool](w.Page(), "return window.hasUnsavedEdits?.() === true")
		if err != nil {
			// The page cannot answer: let the quit through rather than trap the user.
			log.Printf("quit: could not ask the page for unsaved edits: %v", err)
			return false
		}
		return unsaved
	}

	// The page saves the Session throttled; on quit, take its final copy so
	// the last moments (a scroll, a switch) are not lost.
	mygo.App.OnBeforeQuit(func(e *mygo.QuitEvent) {
		if docs.HoldQuit(e) {
			return
		}
		docs.flushSession(func() (Session, error) {
			w := window.Load()
			if w == nil || w.IsDestroyed() {
				return Session{}, errors.New("no window")
			}
			return mygo.EvalAs[Session](w.Page(), pageSession)
		})
	})
	mygo.App.OnQuitCanceled(docs.quitCanceled)
	mygo.App.WhenReady(func() {
		// The Appearance is read and applied before the window exists, so the
		// app opens in it with no flash of the system's colours, and the menu
		// checks it.
		docs.startAppearance()
		mygo.App.SetMenu(appMenu(
			func() { _ = OpenDialogRequested.Broadcast(struct{}{}) },
			func() { _ = SaveRequested.Broadcast(struct{}{}) },
			docs.appearanceChoice(),
			docs.chooseAppearance,
		))

		w := mygo.NewWindow(mygo.WindowOptions{
			Title:           "Markdown Viewer",
			URL:             "/",
			Width:           1200,
			Height:          800,
			MinWidth:        600,
			MinHeight:       400,
			StateKey:        "main",
			BackgroundColor: "light-dark(#ffffff, #1e1e1e)", // --bg in src/style.css
		})
		keepPageInApp(w.Page(), nativeShell{})
		// Closing the window destroys the page before OnBeforeQuit runs, so
		// the close is held here while the page deals with unsaved edits.
		w.OnClose(func(e *mygo.CloseEvent) {
			if docs.HoldForUnsavedEdits() {
				e.PreventDefault()
			}
		})
		window.Store(w)
	})
	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}
