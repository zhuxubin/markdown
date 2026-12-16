package main

import (
	"testing"

	"github.com/egoist/mygo"
)

func TestAppMenuHasFileOpenThatAsksThePage(t *testing.T) {
	asked := 0
	menu := appMenu(func() { asked++ }, func() {}, AppearanceSystem, func(Appearance) {})

	open := menu.ItemByID(menuOpenID)
	if open == nil {
		t.Fatal("no File > Open… item")
	}
	if open.Label != "Open…" || open.Accelerator != "CmdOrCtrl+O" {
		t.Fatalf("got %q %q", open.Label, open.Accelerator)
	}
	open.Click(open, nil)
	if asked != 1 {
		t.Fatalf("asked %d times", asked)
	}
}

func TestAppMenuHasFileSaveThatAsksThePage(t *testing.T) {
	asked := 0
	menu := appMenu(func() {}, func() { asked++ }, AppearanceSystem, func(Appearance) {})

	save := menu.ItemByID(menuSaveID)
	if save == nil {
		t.Fatal("no File > Save item")
	}
	if save.Label != "Save" || save.Accelerator != "CmdOrCtrl+S" {
		t.Fatalf("got %q %q", save.Label, save.Accelerator)
	}
	save.Click(save, nil)
	if asked != 1 {
		t.Fatalf("asked %d times", asked)
	}
}

func TestViewMenuHasAppearanceRadiosAndChecksTheCurrentOne(t *testing.T) {
	menu := appMenu(func() {}, func() {}, AppearanceDark, func(Appearance) {})

	var view *mygo.MenuItem
	for _, item := range menu.Items() {
		if item.Role == mygo.RoleViewMenu {
			view = item
			break
		}
	}
	if view == nil {
		t.Fatal("no View menu")
	}
	var appearance *mygo.MenuItem
	for _, item := range view.Submenu {
		if item.Label == "Appearance" {
			appearance = item
			break
		}
	}
	if appearance == nil {
		t.Fatal("no View > Appearance submenu")
	}
	want := []struct {
		id    string
		label string
	}{
		{menuAppearanceSystemID, "System"},
		{menuAppearanceLightID, "Light"},
		{menuAppearanceDarkID, "Dark"},
	}
	if len(appearance.Submenu) != len(want) {
		t.Fatalf("got %d items", len(appearance.Submenu))
	}
	for i, w := range want {
		item := appearance.Submenu[i]
		if item.ID != w.id || item.Label != w.label || item.Type != mygo.MenuItemRadio {
			t.Fatalf("item %d = %+v", i, item)
		}
		if item.Accelerator != "" {
			t.Fatalf("%s has accelerator %q", w.label, item.Accelerator)
		}
		if item.IsChecked() != (w.id == menuAppearanceDarkID) {
			t.Fatalf("%s checked = %v", w.label, item.IsChecked())
		}
	}
}

func TestChoosingAnAppearanceMenuItemReportsTheChoice(t *testing.T) {
	var chosen []Appearance
	menu := appMenu(func() {}, func() {}, AppearanceSystem, func(a Appearance) { chosen = append(chosen, a) })

	for _, c := range []struct {
		id   string
		want Appearance
	}{
		{menuAppearanceLightID, AppearanceLight},
		{menuAppearanceDarkID, AppearanceDark},
		{menuAppearanceSystemID, AppearanceSystem},
	} {
		item := menu.ItemByID(c.id)
		if item == nil {
			t.Fatalf("no item %s", c.id)
		}
		item.Click(item, nil)
		if len(chosen) == 0 || chosen[len(chosen)-1] != c.want {
			t.Fatalf("%s chose %v", c.id, chosen)
		}
	}
}
