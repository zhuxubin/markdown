package main

import "github.com/egoist/mygo"

// menuOpenID is the ID of File > Open….
const menuOpenID = "file.open"

// OpenDialogRequested asks the page to show the open dialog (File > Open…).
// The page opens it through PickFiles, like its empty-state Open button, so
// the dialog is a sheet on the window and the chosen files go through the
// Workspace.
var OpenDialogRequested = mygo.NewEvent[struct{}]("open-dialog-requested")

// appMenu is the app's menu bar: the default App, Edit, View and Window
// menus, and a File menu with Open… (⌘O, Ctrl+O on Windows), which calls
// askOpen. Edit keeps no Find item, so Cmd+F / Ctrl+F still reaches the page.
func appMenu(askOpen func()) *mygo.Menu {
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
			mygo.Separator(),
			{Role: mygo.RoleClose},
		}},
		{Role: mygo.RoleEditMenu},
		{Role: mygo.RoleViewMenu},
		{Role: mygo.RoleWindowMenu},
	})
}
