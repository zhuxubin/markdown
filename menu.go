package main

import "github.com/egoist/mygo"

// menuOpenID is the ID of File > Open….
const menuOpenID = "file.open"

// menuSaveID is the ID of File > Save.
const menuSaveID = "file.save"

// The IDs of View > Appearance > System, Light and Dark.
const (
	menuAppearanceSystemID = "view.appearance.system"
	menuAppearanceLightID  = "view.appearance.light"
	menuAppearanceDarkID   = "view.appearance.dark"
)

// OpenDialogRequested asks the page to show the open dialog (File > Open…).
// The page opens it through PickFiles, like its empty-state Open button, so
// the dialog is a sheet on the window and the chosen files go through the
// Workspace.
var OpenDialogRequested = mygo.NewEvent[struct{}]("open-dialog-requested")

// SaveRequested asks the page to save the Active Document's unsaved edits
// (File > Save). The draft lives in the page, so the menu only asks.
var SaveRequested = mygo.NewEvent[struct{}]("save-requested")

// appMenu is the app's menu bar: the default App, Edit and Window menus, a
// File menu with Open… (⌘O, Ctrl+O on Windows) and Save (⌘S, Ctrl+S on
// Windows), which call askOpen and askSave, and a View menu with the default
// items followed by Appearance (System, Light, Dark), which calls
// chooseAppearance with the chosen one; appearance is checked there. Edit
// keeps no Find item, so Cmd+F / Ctrl+F still reaches the page.
func appMenu(askOpen, askSave func(), appearance Appearance, chooseAppearance func(Appearance)) *mygo.Menu {
	appearance = appearanceOf(appearance)
	appearanceItem := func(id string, a Appearance, label string) *mygo.MenuItem {
		return &mygo.MenuItem{
			ID:      id,
			Label:   label,
			Type:    mygo.MenuItemRadio,
			Checked: appearance == a,
			Click:   func(*mygo.MenuItem, *mygo.Window) { chooseAppearance(a) },
		}
	}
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
		// The default View items, with Appearance after them.
		{Role: mygo.RoleViewMenu, Submenu: []*mygo.MenuItem{
			{Role: mygo.RoleReload},
			{Role: mygo.RoleForceReload},
			{Role: mygo.RoleToggleDevTools},
			mygo.Separator(),
			{Role: mygo.RoleResetZoom},
			{Role: mygo.RoleZoomIn},
			{Role: mygo.RoleZoomOut},
			mygo.Separator(),
			{Role: mygo.RoleToggleFullScreen},
			mygo.Separator(),
			{Label: "Appearance", Submenu: []*mygo.MenuItem{
				appearanceItem(menuAppearanceSystemID, AppearanceSystem, "System"),
				appearanceItem(menuAppearanceLightID, AppearanceLight, "Light"),
				appearanceItem(menuAppearanceDarkID, AppearanceDark, "Dark"),
			}},
		}},
		{Role: mygo.RoleWindowMenu},
	})
}
