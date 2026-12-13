---
title: This front-matter must not render
tags: [fixture]
---

# Kitchen sink

Manual-check fixture for the Markdown viewer. Open it with `bun run dev`, and use the checklist at the end.

## GFM

**bold**, *italic*, ~~strike~~, `inline code`, an autolink https://example.com, and a footnote[^1].

| Left | Center | Right |
| :--- | :----: | ----: |
| a    |   b    |     c |

- [x] done task
- [ ] open task

> A blockquote with a [link to a heading in this Document](#diagrams).

<details><summary>Inline HTML (kept)</summary><kbd>⌘</kbd> + <kbd>F</kbd></details>

<img src="x" onerror="alert('this script must be sanitized away')">

[^1]: The footnote text.

## Code

```ts
const greet = (name: string): string => `hello ${name}`;
```

```go
func main() { fmt.Println("eager language") }
```

```rust
fn main() { println!("lazy-loaded language"); }
```

```
plain text, no language
```

## Images

Relative: ![relative](./img/sample.svg)

Missing (shows as broken, nothing crashes): ![missing](./img/nope.png)

## Links

- [Anchor in this Document](#gfm)
- [Another Document](./linked.md)
- [Another Document at a heading](./linked.md#target-heading)
- [A Document that does not exist](./does-not-exist.md) → shows the "Linked file not found" notice
- [External link](https://mygo.run) → opens in the system browser

## Diagrams

```mermaid
flowchart LR
  A[Open] --> B{Markdown?}
  B -- yes --> C[Render]
  B -- no --> D[Ignore]
```

```mermaid
sequenceDiagram
  Page->>Go: ReadDoc(path)
  Go-->>Page: Doc
```

```mermaid
classDiagram
  Workspace --> Backend
  class Workspace { +open(paths) +activate(path) }
```

```mermaid
stateDiagram-v2
  [*] --> Open
  Open --> Missing: file deleted
  Missing --> Open: file restored
```

```mermaid
erDiagram
  SESSION ||--o{ DOCUMENT : holds
```

```mermaid
gantt
  title Build
  dateFormat YYYY-MM-DD
  section Tickets
  Skeleton :a1, 2026-12-09, 1d
  Diagrams :after a1, 1d
```

```mermaid
pie title Languages
  "TypeScript" : 60
  "Go" : 40
```

```mermaid
mindmap
  root((Viewer))
    Document List
    Outline
    Diagram
```

```mermaid
timeline
  2026-09 : MyGo created
  2026-12 : Viewer v1
```

```mermaid
quadrantChart
  x-axis Low effort --> High effort
  y-axis Low value --> High value
  Find: [0.3, 0.6]
  Diagrams: [0.7, 0.9]
```

```mermaid
gitGraph
  commit
  branch feat
  commit
  checkout main
  merge feat
```

A broken Diagram (shows the error and the source in place; the rest of the page still renders):

```mermaid
flowchart LR
  A --> 
```

## Outline depth

### Level 3

#### Level 4

##### Level 5 (gets an id, not in the Outline)

## Duplicate

## Duplicate

## Manual checklist

1. Front-matter hidden; GFM table, tasks, footnote render; no alert fired.
2. Code is highlighted; `rust` appears plain, then highlights a moment later.
3. Every Diagram above renders; the broken one shows its error. Click one: zoom with the wheel, drag to pan, Esc to close. Copy works. An image under *Images* opens the same viewer when clicked.
4. The Outline starts collapsed as a button at the content's top right. Click it: a floating panel shows H1–H4, folds, scrolls smoothly on click (the panel stays open), and highlights the heading you are reading. Clicking the button again or the Document collapses it, switching Documents does not; Cmd+F (Ctrl+F) pushes it below the find bar.
5. Each link in *Links* does what it says; `linked.md#target-heading` lands on the heading.
6. Cmd+F (Ctrl+F) "diagram": matches are highlighted, Enter steps through them, and none match inside a drawn Diagram.
7. Edit this file in another editor and save: it re-renders and keeps the scroll position.
8. Toggle the system light/dark mode: the UI, code and Diagrams follow.
9. Quit and relaunch: the Document List, the Active Document and the scroll position come back.
10. The window title shows the Active Document's file name.
11. File > Open… (⌘O / Ctrl+O) in the menu bar shows the open dialog; the Document List has no Open button.

### Editing

12. Switch to Edit (the switch at the bar's right, or ⌘E / Ctrl+E): the source is on the left, the preview on the right, and the bar's left side is the Markdown toolbar. Drag the divider: both sides resize. Long lines do not wrap; the editor scrolls sideways instead.
13. Scroll either pane: the other follows, block by block — a Mermaid diagram that is tall in the preview still lines up. Both ends meet at the bottom, and scrolling one does not make the other push back.
14. Select a word and click Bold: it is wrapped in `**` and stays selected; click again: the markers go away. Hover a button for its shortcut. Tab indents two spaces, Shift+Tab takes them back.
15. Type: the preview follows a moment later, and the bar says *● Unsaved* with a Save button; the Document List shows a dot.
16. Save with ⌘S / Ctrl+S, File > Save or the button: the dot goes away and the file on disk has the change.
17. Edit the file in another editor while it has unsaved changes: the bar says *Changed on disk* and a Reload appears; Reload drops the draft and shows the file.
18. With unsaved changes, switch Documents, close the Document, and quit: each asks Save / Discard / Cancel; Cancel keeps you where you were, and quitting with Cancel keeps the window open.
19. Open a Windows-saved file (CRLF) in the app, add a line and save: the file still uses CRLF (`file` or `git diff` shows no whole-file change).
20. Read mode: the bar shows the file name; the Document renders the draft while there is one, and Save is still offered.

### Windows only

21. The images above load (`./img/sample.svg`); add `![](C:\path\to\a.png)` with a real absolute path and `![](../some.png)` to check those; a link to `linked.md` opens it, and opening `kitchen-sink.md` again with other letter case does not add a second entry.
22. The empty state says Ctrl+O; Ctrl+F finds; the shortcuts read Ctrl+B / Ctrl+I / Ctrl+K / Ctrl+S / Ctrl+E, and they work.
23. After installing: File Explorer's "Open with" lists the app, and a second file opened while it runs joins the window.
