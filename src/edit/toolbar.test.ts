import { describe, expect, it } from "vitest";
import { applyCommand, type Draft, type TextCommand } from "./toolbar";

/** A draft whose selection is written ⟦like this⟧. */
function draft(marked: string): Draft {
  const start = marked.indexOf("⟦");
  const text = marked.replace(/[⟦⟧]/g, "");
  const empty = marked.includes("⟦⟧");
  const end = empty ? start : marked.indexOf("⟧") - 1;
  return { text, start, end };
}

/** The draft with its selection written the same way. */
function marked(d: Draft): string {
  return d.text.slice(0, d.start) + "⟦" + d.text.slice(d.start, d.end) + "⟧" + d.text.slice(d.end);
}

function run(markedText: string, command: TextCommand): string {
  return marked(applyCommand(draft(markedText), command));
}

describe("inline commands", () => {
  it("wraps the selection and keeps it selected", () => {
    expect(run("say ⟦hi⟧ now", "bold")).toBe("say **⟦hi⟧** now");
    expect(run("say ⟦hi⟧ now", "italic")).toBe("say _⟦hi⟧_ now");
    expect(run("say ⟦hi⟧ now", "strike")).toBe("say ~~⟦hi⟧~~ now");
    expect(run("run ⟦make⟧ now", "code")).toBe("run `⟦make⟧` now");
  });

  it("takes the markers off when the selection has them", () => {
    expect(run("say ⟦**hi**⟧ now", "bold")).toBe("say ⟦hi⟧ now");
    expect(run("say **⟦hi⟧** now", "bold")).toBe("say ⟦hi⟧ now");
  });

  it("puts the caret between the markers when nothing is selected", () => {
    expect(applyCommand(draft("a⟦⟧b"), "bold")).toEqual({ text: "a****b", start: 3, end: 3 });
  });
});

describe("line commands", () => {
  it("turns the selection's lines into headings, and back to plain lines", () => {
    expect(run("⟦title⟧", "h1")).toBe("⟦# title⟧");
    expect(run("⟦# title⟧", "h1")).toBe("⟦title⟧");
    expect(run("⟦# title⟧", "h2")).toBe("⟦## title⟧");
  });

  it("turns lines into a quote and a bullet list, and back", () => {
    expect(run("⟦a\nb⟧", "quote")).toBe("⟦> a\n> b⟧");
    expect(run("⟦> a\n> b⟧", "quote")).toBe("⟦a\nb⟧");
    expect(run("⟦a⟧", "ul")).toBe("⟦- a⟧");
  });

  it("numbers the lines, starting at 1", () => {
    expect(run("⟦a\nb\nc⟧", "ol")).toBe("⟦1. a\n2. b\n3. c⟧");
    expect(run("⟦1. a\n2. b⟧", "ol")).toBe("⟦a\nb⟧");
  });

  it("adds a task checkbox", () => {
    expect(run("⟦- a⟧", "task")).toBe("⟦- [ ] a⟧");
  });

  it("does not touch the line after a selection that ends at a newline", () => {
    expect(run("⟦a\n⟧b", "quote")).toBe("⟦> a\n⟧b");
  });
});

describe("inserts", () => {
  it("makes a link from the selection, leaving the URL selected", () => {
    expect(run("see ⟦the docs⟧", "link")).toBe("see [the docs](⟦url⟧)");
  });

  it("makes a link with its label selected when nothing is selected", () => {
    expect(run("see ⟦⟧", "link")).toBe("see [⟦link⟧](url)");
  });

  it("makes an image", () => {
    expect(run("⟦logo⟧", "image")).toBe("![logo](⟦url⟧)");
  });

  it("puts a fenced code block on its own lines", () => {
    expect(run("a⟦⟧", "codeBlock")).toBe("a\n```\n⟦⟧\n```");
  });

  it("wraps the selection in a fenced code block", () => {
    expect(run("⟦x := 1⟧", "codeBlock")).toBe("```\n⟦x := 1⟧\n```");
  });

  it("inserts a table with its first header selected", () => {
    expect(run("a⟦⟧", "table")).toBe("a\n| ⟦Column 1⟧ | Column 2 |\n| --- | --- |\n|  |  |");
  });

  it("inserts a divider on its own line", () => {
    expect(run("a⟦⟧", "hr")).toBe("a\n---⟦⟧");
  });
});
