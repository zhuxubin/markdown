package main

import (
	"log"

	"github.com/egoist/mygo"
)

func main() {
	mygo.Bind(NewDocs(nativeDialog{}))

	mygo.App.WhenReady(func() {
		mygo.NewWindow(mygo.WindowOptions{
			Title:           "Markdown Viewer",
			URL:             "/",
			Width:           1200,
			Height:          800,
			MinWidth:        600,
			MinHeight:       400,
			StateKey:        "main",
			BackgroundColor: "light-dark(#ffffff, #1e1e1e)", // --bg in src/style.css
		})
	})
	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}
