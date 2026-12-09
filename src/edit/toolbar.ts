/**
 * What a toolbar button does to the Markdown source. Every command is a pure
 * function of the text and the selection, so the editor component only has to
 * put the result back and restore the selection.
 */

/** A Markdown source with a selection: what a command changes. */
export interface Draft {
  text: string;
  /** Where the selection starts, in characters. */
  start: number;
  /** Where the selection ends; equal to `start` when nothing is selected. */
  end: number;
}

/** A command that rewrites the text. */
export type TextCommand =
  | "bold"
  | "italic"
  | "strike"
  | "code"
  | "h1"
  | "h2"
  | "h3"
  | "quote"
  | "ul"
  | "ol"
  | "task"
  | "link"
  | "image"
  | "codeBlock"
  | "table"
  | "hr";

/** Any toolbar button: a text command, or one the editor itself performs. */
export type Command = TextCommand | "undo" | "redo";

export interface ToolbarButton {
  command: Command;
  /** The glyph shown on the button. */
  label: string;
  /** The tooltip's text. */
  title: string;
  /** The key of its shortcut, if it has one; the editor shows it as ⌘B or Ctrl+B. */
  key?: string;
  /** True when a separator comes before this button. */
  group?: boolean;
}

/** The toolbar, in order: inline styles, then block styles, then inserts. */
export const toolbar: readonly ToolbarButton[] = [
  { command: "bold", label: "B", title: "Bold", key: "B" },
  { command: "italic", label: "I", title: "Italic", key: "I" },
  { command: "strike", label: "S", title: "Strikethrough" },
  { command: "code", label: "</>", title: "Inline code" },
  { command: "h1", label: "H1", title: "Heading 1", group: true },
  { command: "h2", label: "H2", title: "Heading 2" },
  { command: "h3", label: "H3", title: "Heading 3" },
  { command: "quote", label: "❝", title: "Quote" },
  { command: "ul", label: "•", title: "Bullet list", group: true },
  { command: "ol", label: "1.", title: "Numbered list" },
  { command: "task", label: "☑", title: "Task list" },
  { command: "link", label: "Link", title: "Link", key: "K", group: true },
  { command: "image", label: "Image", title: "Image" },
  { command: "codeBlock", label: "```", title: "Code block", group: true },
  { command: "table", label: "Table", title: "Table" },
  { command: "hr", label: "—", title: "Divider" },
  { command: "undo", label: "↶", title: "Undo", group: true },
  { command: "redo", label: "↷", title: "Redo" },
];

/** The buttons whose commands only the editor can perform. */
export function isTextCommand(command: Command): command is TextCommand {
  return command !== "undo" && command !== "redo";
}

/** The source with `command` applied, and the selection to restore. */
export function applyCommand(draft: Draft, command: TextCommand): Draft {
  switch (command) {
    case "bold":
      return wrapInline(draft, "**");
    case "italic":
      return wrapInline(draft, "_");
    case "strike":
      return wrapInline(draft, "~~");
    case "code":
      return wrapInline(draft, "`");
    case "h1":
      return setHeading(draft, 1);
    case "h2":
      return setHeading(draft, 2);
    case "h3":
      return setHeading(draft, 3);
    case "quote":
      return togglePrefix(draft, "> ");
    case "ul":
      return togglePrefix(draft, "- ");
    case "task":
      return toggleTask(draft);
    case "ol":
      return toggleOrdered(draft);
    case "link":
      return insertLink(draft, false);
    case "image":
      return insertLink(draft, true);
    case "codeBlock":
      return insertCodeBlock(draft);
    case "table":
      return insertTable(draft);
    case "hr":
      return blockEdit(draft, "---", 3);
  }
  // Every TextCommand is handled above.
  const unreachable: never = command;
  return unreachable;
}

/** Wraps the selection in `marker`, or takes the markers off when it already has them. */
function wrapInline(draft: Draft, marker: string): Draft {
  const { text, start, end } = draft;
  const selected = text.slice(start, end);
  const before = text.slice(start - marker.length, start);
  const after = text.slice(end, end + marker.length);
  if (before === marker && after === marker) {
    return {
      text: text.slice(0, start - marker.length) + selected + text.slice(end + marker.length),
      start: start - marker.length,
      end: end - marker.length,
    };
  }
  if (
    selected.length >= 2 * marker.length &&
    selected.startsWith(marker) &&
    selected.endsWith(marker)
  ) {
    return {
      text: text.slice(0, start) + selected.slice(marker.length, -marker.length) + text.slice(end),
      start,
      end: end - 2 * marker.length,
    };
  }
  return {
    text: text.slice(0, start) + marker + selected + marker + text.slice(end),
    start: start + marker.length,
    end: end + marker.length,
  };
}

interface LineSpan {
  /** Where the first touched line starts. */
  start: number;
  /** Where the last touched line ends, before its newline. */
  end: number;
  lines: string[];
}

/** The lines the selection touches. A selection ending after a newline does not touch the next line. */
function touchedLines(draft: Draft): LineSpan {
  const { text, start, end } = draft;
  const lineStart = text.lastIndexOf("\n", start - 1) + 1;
  const endsAfterANewline = end > start && text[end - 1] === "\n";
  const newline = text.indexOf("\n", endsAfterANewline ? end - 1 : end);
  const lineEnd = newline === -1 ? text.length : newline;
  return {
    start: lineStart,
    end: lineEnd,
    lines: text.slice(lineStart, lineEnd).split("\n"),
  };
}

/** Rewrites each touched line, keeping the selection over the same text. */
function rewriteLines(draft: Draft, rewrite: (line: string, index: number) => string): Draft {
  const span = touchedLines(draft);
  const next = span.lines.map(rewrite).join("\n");
  const delta = next.length - (span.end - span.start);
  return {
    text: draft.text.slice(0, span.start) + next + draft.text.slice(span.end),
    start: draft.start,
    end: Math.max(draft.start, draft.end + delta),
  };
}

/** Gives every touched line `prefix`, or takes it off when they all have it. */
function togglePrefix(draft: Draft, prefix: string): Draft {
  const remove = touchedLines(draft).lines.every((line) => line.startsWith(prefix));
  return rewriteLines(draft, (line) =>
    remove ? line.slice(prefix.length) : prefix + line,
  );
}

/** Turns the touched lines into task items, keeping a bullet they already have. */
function toggleTask(draft: Draft): Draft {
  const remove = touchedLines(draft).lines.every((line) => /^[-*] \[[ x]\] /.test(line));
  return rewriteLines(draft, (line) => {
    if (remove) return line.replace(/^[-*] \[[ x]\] /, "");
    return `- [ ] ${line.replace(/^[-*] /, "")}`;
  });
}

/** Numbers the touched lines (`1. `, `2. `…), or takes the numbers off. */
function toggleOrdered(draft: Draft): Draft {
  const remove = touchedLines(draft).lines.every((line) => /^\d+\. /.test(line));
  return rewriteLines(draft, (line, index) => {
    const bare = line.replace(/^\d+\. /, "");
    return remove ? bare : `${index + 1}. ${bare}`;
  });
}

/** Makes the touched lines `level`'s headings, or plain lines when they already are. */
function setHeading(draft: Draft, level: number): Draft {
  const marker = `${"#".repeat(level)} `;
  return rewriteLines(draft, (line) => {
    const existing = /^#{1,6} /.exec(line);
    if (existing?.[0] === marker) return line.slice(marker.length);
    if (existing) return marker + line.slice(existing[0].length);
    return marker + line;
  });
}

/** A link or an image: over the selection, or a placeholder that the selection covers. */
function insertLink(draft: Draft, image: boolean): Draft {
  const { text, start, end } = draft;
  const selected = text.slice(start, end);
  const open = image ? "![" : "[";
  const label = selected || (image ? "alt" : "link");
  const head = `${open}${label}](`;
  const inserted = `${head}url)`;
  // With a selection the URL is the next thing to type; without one, the label is.
  const focus = selected ? head.length : open.length;
  const focuses = selected ? "url" : label;
  return {
    text: text.slice(0, start) + inserted + text.slice(end),
    start: start + focus,
    end: start + focus + focuses.length,
  };
}

/** Puts `block` where the selection is, on lines of its own, and places the selection in it. */
function blockEdit(draft: Draft, block: string, caret: number, select = 0): Draft {
  const { text, start, end } = draft;
  const leading = start === 0 || text[start - 1] === "\n" ? "" : "\n";
  const trailing = end === text.length || text[end] === "\n" ? "" : "\n";
  const at = start + leading.length + caret;
  return {
    text: text.slice(0, start) + leading + block + trailing + text.slice(end),
    start: at,
    end: at + select,
  };
}

/** A fenced code block around the selection, or an empty one to type into. */
function insertCodeBlock(draft: Draft): Draft {
  const selected = draft.text.slice(draft.start, draft.end);
  const inner = selected ? (selected.endsWith("\n") ? selected : `${selected}\n`) : "\n";
  return blockEdit(draft, `\`\`\`\n${inner}\`\`\``, 4, selected.length);
}

/** A table to fill in, with its first header selected. */
function insertTable(draft: Draft): Draft {
  const header = "Column 1";
  const block = `| ${header} | Column 2 |\n| --- | --- |\n|  |  |`;
  return blockEdit(draft, block, 2, header.length);
}
