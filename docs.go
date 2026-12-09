package main

import (
	"context"
	"os"

	"github.com/egoist/mygo"
)

// Docs is the Go service the frontend calls. It only offers local
// capabilities; Markdown is rendered in the frontend (ADR 0001).
type Docs struct {
	dialog Dialog
}

// Dialog asks the user to pick Markdown files. It is an interface so tests
// can replace the native dialog, which needs a running app.
type Dialog interface {
	OpenMarkdown(ctx context.Context) ([]string, error)
}

// Doc is a Document's path and its Markdown source.
type Doc struct {
	Path    string `json:"path"`
	Content string `json:"content"`
}

// NewDocs returns the service using the given dialog.
func NewDocs(dialog Dialog) *Docs {
	return &Docs{dialog: dialog}
}

// PickFiles shows the open dialog and returns the chosen absolute paths,
// or an empty list if the user canceled.
func (d *Docs) PickFiles(ctx context.Context) ([]string, error) {
	paths, err := d.dialog.OpenMarkdown(ctx)
	if err != nil {
		return nil, err
	}
	if paths == nil {
		paths = []string{}
	}
	return paths, nil
}

// ReadDoc returns the content of the Markdown file at path.
func (d *Docs) ReadDoc(path string) (Doc, error) {
	content, err := os.ReadFile(path)
	if err != nil {
		return Doc{}, err
	}
	return Doc{Path: path, Content: string(content)}, nil
}

// nativeDialog is the real Dialog, shown as a sheet on the calling window.
type nativeDialog struct{}

func (nativeDialog) OpenMarkdown(ctx context.Context) ([]string, error) {
	return mygo.Dialog.Open(mygo.OpenDialogOptions{
		Parent:  mygo.CallerWindow(ctx),
		Filters: []mygo.FileFilter{{Name: "Markdown", Extensions: []string{"md", "markdown"}}},
	})
}
