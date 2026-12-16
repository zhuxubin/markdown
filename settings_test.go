package main

import (
	"errors"
	"os"
	"path/filepath"
	"reflect"
	"testing"
)

// docsWithSettingsAt returns the service storing its Settings at path, and a
// recorder of the Appearances applied to the native theme.
func docsWithSettingsAt(path string) (*Docs, *[]Appearance) {
	docs := NewDocs(fakeDialog{})
	docs.settingsFile = func() (string, error) { return path, nil }
	var applied []Appearance
	docs.applyAppearance = func(a Appearance) { applied = append(applied, a) }
	return docs, &applied
}

func TestNoSettingsStartsWithTheSystemAppearance(t *testing.T) {
	docs, applied := docsWithSettingsAt(filepath.Join(t.TempDir(), "settings.json"))

	docs.startAppearance()

	if docs.appearanceChoice() != AppearanceSystem {
		t.Fatalf("got %q", docs.appearanceChoice())
	}
	if !reflect.DeepEqual(*applied, []Appearance{AppearanceSystem}) {
		t.Fatalf("applied %v", *applied)
	}
}

func TestAChosenAppearanceIsSavedAndApplied(t *testing.T) {
	path := filepath.Join(t.TempDir(), "nested", "settings.json")
	docs, applied := docsWithSettingsAt(path)

	docs.startAppearance()
	docs.chooseAppearance(AppearanceDark)

	if docs.appearanceChoice() != AppearanceDark {
		t.Fatalf("got %q", docs.appearanceChoice())
	}
	if !reflect.DeepEqual(*applied, []Appearance{AppearanceSystem, AppearanceDark}) {
		t.Fatalf("applied %v", *applied)
	}

	next, nextApplied := docsWithSettingsAt(path)
	next.startAppearance()
	if next.appearanceChoice() != AppearanceDark {
		t.Fatalf("after restart got %q", next.appearanceChoice())
	}
	if !reflect.DeepEqual(*nextApplied, []Appearance{AppearanceDark}) {
		t.Fatalf("after restart applied %v", *nextApplied)
	}
}

func TestEachAppearanceSavesAndLoadsBack(t *testing.T) {
	for _, want := range []Appearance{AppearanceSystem, AppearanceLight, AppearanceDark} {
		path := filepath.Join(t.TempDir(), "settings.json")
		docs, _ := docsWithSettingsAt(path)

		docs.chooseAppearance(want)

		next, _ := docsWithSettingsAt(path)
		next.startAppearance()
		if got := next.appearanceChoice(); got != want {
			t.Fatalf("saved %q, loaded %q", want, got)
		}
	}
}

func TestAnUnknownOrCorruptSettingsFileFollowsTheSystem(t *testing.T) {
	for _, data := range []string{`{"appearance":"sepia"}`, `{"appearance":`} {
		path := filepath.Join(t.TempDir(), "settings.json")
		if err := os.WriteFile(path, []byte(data), 0o644); err != nil {
			t.Fatal(err)
		}
		docs, applied := docsWithSettingsAt(path)

		docs.startAppearance()

		if docs.appearanceChoice() != AppearanceSystem {
			t.Fatalf("%s: got %q", data, docs.appearanceChoice())
		}
		if !reflect.DeepEqual(*applied, []Appearance{AppearanceSystem}) {
			t.Fatalf("%s: applied %v", data, *applied)
		}
	}
}

func TestSettingsWithoutADataDirStillApplyInMemory(t *testing.T) {
	docs := NewDocs(fakeDialog{})
	docs.settingsFile = func() (string, error) { return "", errors.New("no data dir") }
	var applied []Appearance
	docs.applyAppearance = func(a Appearance) { applied = append(applied, a) }

	docs.startAppearance()
	docs.chooseAppearance(AppearanceLight)

	if docs.appearanceChoice() != AppearanceLight {
		t.Fatalf("got %q", docs.appearanceChoice())
	}
	if !reflect.DeepEqual(applied, []Appearance{AppearanceSystem, AppearanceLight}) {
		t.Fatalf("applied %v", applied)
	}
}
