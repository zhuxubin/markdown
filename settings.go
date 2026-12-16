package main

import (
	"encoding/json"
	"log"
	"os"
	"path/filepath"

	"github.com/egoist/mygo"
)

// Appearance is the user's choice of the app's colours: follow the system, or
// always light or always dark. It is kept in settings.json and applied to the
// native theme through mygo.Theme.SetSource, so the native chrome and the
// pages (through prefers-color-scheme) switch together.
type Appearance string

// The Appearance choices.
const (
	AppearanceSystem Appearance = "system"
	AppearanceLight  Appearance = "light"
	AppearanceDark   Appearance = "dark"
)

// Settings are the user's persistent preferences, kept apart from the Session
// (the Document List, Active Document and pane widths).
type Settings struct {
	// Appearance is the colour choice; empty means AppearanceSystem.
	Appearance Appearance `json:"appearance"`
}

// appearanceOf returns a stored value as one of the choices, falling back to
// following the system for anything else.
func appearanceOf(a Appearance) Appearance {
	switch a {
	case AppearanceLight, AppearanceDark:
		return a
	default:
		return AppearanceSystem
	}
}

// themeSource maps the Appearance to the native theme source.
func (a Appearance) themeSource() mygo.ThemeSource {
	switch a {
	case AppearanceLight:
		return mygo.ThemeLight
	case AppearanceDark:
		return mygo.ThemeDark
	default:
		return mygo.ThemeSystem
	}
}

// userDataSettingsFile is where the Settings are kept: settings.json in the
// app's user data folder.
func userDataSettingsFile() (string, error) {
	dir, err := mygo.App.Path(mygo.PathUserData)
	if err != nil {
		return "", err
	}
	return filepath.Join(dir, "settings.json"), nil
}

// readSettings returns the saved Settings. With no saved file, or one that
// cannot be read, it returns the defaults, which follow the system.
func (d *Docs) readSettings() Settings {
	path, err := d.settingsFile()
	if err != nil {
		log.Printf("settings: %v", err)
		return Settings{}
	}
	data, err := os.ReadFile(path)
	if err != nil {
		if !os.IsNotExist(err) {
			log.Printf("settings: %v", err)
		}
		return Settings{}
	}
	var s Settings
	if err := json.Unmarshal(data, &s); err != nil {
		log.Printf("settings: ignoring %s: %v", path, err)
		return Settings{}
	}
	return s
}

// writeSettings saves s to path, writing a temporary file and renaming it so
// a crash mid-write never leaves a torn file.
func writeSettings(path string, s Settings) error {
	data, err := json.MarshalIndent(s, "", "  ")
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(path), ".settings-*.json")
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

// startAppearance loads the saved Appearance, keeps it as the current one and
// applies it to the native theme. main calls it before App.Run, so the window
// opens in the saved Appearance.
func (d *Docs) startAppearance() {
	a := appearanceOf(d.readSettings().Appearance)
	d.settingsMu.Lock()
	d.appearance = a
	d.settingsMu.Unlock()
	d.applyAppearance(a)
}

// appearanceChoice returns the current Appearance, for the menu's check mark.
func (d *Docs) appearanceChoice() Appearance {
	d.settingsMu.Lock()
	defer d.settingsMu.Unlock()
	return appearanceOf(d.appearance)
}

// chooseAppearance changes the Appearance: it applies to the native theme now
// and saves it. A failed save is logged; the choice still applies.
func (d *Docs) chooseAppearance(a Appearance) {
	a = appearanceOf(a)
	d.settingsMu.Lock()
	d.appearance = a
	d.settingsMu.Unlock()
	d.applyAppearance(a)
	path, err := d.settingsFile()
	if err == nil {
		err = writeSettings(path, Settings{Appearance: a})
	}
	if err != nil {
		log.Printf("settings: %v", err)
	}
}
