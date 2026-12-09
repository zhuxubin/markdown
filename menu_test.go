package main

import "testing"

func TestAppMenuHasFileOpenThatAsksThePage(t *testing.T) {
	asked := 0
	menu := appMenu(func() { asked++ }, func() {})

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
	menu := appMenu(func() {}, func() { asked++ })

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
