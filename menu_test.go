package main

import "testing"

func TestAppMenuHasFileOpenThatAsksThePage(t *testing.T) {
	asked := 0
	menu := appMenu(func() { asked++ })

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
