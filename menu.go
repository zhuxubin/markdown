package main

import "github.com/egoist/mygo"

// menuOpenID is the ID of File > Open….
const menuOpenID = "file.open"

// menuSaveID is the ID of File > Save.
const menuSaveID = "file.save"

// OpenDialogRequested asks the page to show the open dialog (File > Open…).
// The page opens it through PickFiles, like its empty-state Open button, so
// the dialog is a sheet on the window and the chosen files go through the
// Workspace.
var OpenDialogRequested = mygo.NewEvent[struct{}]("open-dialog-requested")

// SaveRequested asks the page to save the Active Document's unsaved edits
// (File > Save). The draft lives in the page, so the menu only asks.
var SaveRequested = mygo.NewEvent[struct{}]("save-requested")

// appMenu is the app's menu bar: the default App, Edit, View and Window
// menus, and a File menu with Open… (⌘O, Ctrl+O on Windows) and Save
// (⌘S, Ctrl+S on Windows), which call askOpen and askSave. Edit keeps no
// Find item, so Cmd+F / Ctrl+F still reaches the page.
func appMenu(askOpen, askSave func()) *mygo.Menu {
	return mygo.NewMenu([]*mygo.MenuItem{
		{Role: mygo.RoleAppMenu},
		{Label: "File", Submenu: []*mygo.MenuItem{
			{
				ID:          menuOpenID,
				Label:       "Open…",
				Accelerator: "CmdOrCtrl+O",
				// Click runs on the main thread; Broadcast does not block it.
				Click: func(*mygo.MenuItem, *mygo.Window) { askOpen() },
			},
			{
				ID:          menuSaveID,
				Label:       "Save",
				Accelerator: "CmdOrCtrl+S",
				Click:       func(*mygo.MenuItem, *mygo.Window) { askSave() },
			},
			mygo.Separator(),
			{Role: mygo.RoleClose},
		}},
		{Role: mygo.RoleEditMenu},
		{Role: mygo.RoleViewMenu},
		{Role: mygo.RoleWindowMenu},
	})
}
