import { describe, expect, it } from "vitest";
import { renderDocument } from "./render";

const DOC_PATH = "/notes/doc.md";

/** Renders Markdown and parses the HTML so tests can query it like a page. */
function render(markdown: string) {
  const result = renderDocument(markdown, DOC_PATH);
  const root = document.createElement("div");
  root.innerHTML = result.html;
  return { ...result, root };
}

describe("renderDocument", () => {
  it("renders headings", () => {
    const { root } = render("# Title\n\n## Section");

    expect(root.querySelector("h1")?.textContent).toBe("Title");
    expect(root.querySelector("h2")?.textContent).toBe("Section");
  });

  it("renders autolinks for bare URLs", () => {
    const { root } = render("See https://example.com/page for details.");

    expect(root.querySelector("a")?.getAttribute("href")).toBe("https://example.com/page");
  });

  it("renders task lists as checkboxes", () => {
    const { root } = render("- [x] done\n- [ ] todo");

    const boxes = [...root.querySelectorAll<HTMLInputElement>("li input[type=checkbox]")];
    expect(boxes.map((b) => b.checked)).toEqual([true, false]);
  });

  it("renders footnotes", () => {
    const { root } = render("Claim.[^1]\n\n[^1]: Source.");

    const ref = root.querySelector<HTMLAnchorElement>("sup a");
    expect(ref).not.toBeNull();
    const target = root.querySelector(ref!.getAttribute("href")!);
    expect(target?.textContent).toContain("Source.");
  });

  it("renders the other GFM elements", () => {
    const { root } = render(
      [
        "- one",
        "1. first",
        "",
        "| a | b |",
        "| - | - |",
        "| 1 | 2 |",
        "",
        "~~gone~~",
        "",
        "> quoted",
        "",
        "use `code` here",
      ].join("\n"),
    );

    expect(root.querySelector("ul > li")?.textContent).toBe("one");
    expect(root.querySelector("ol > li")?.textContent).toBe("first");
    expect([...root.querySelectorAll("td")].map((td) => td.textContent)).toEqual(["1", "2"]);
    expect(root.querySelector("s")?.textContent).toBe("gone");
    expect(root.querySelector("blockquote")?.textContent?.trim()).toBe("quoted");
    expect(root.querySelector("p code")?.textContent).toBe("code");
  });

  describe("Outline", () => {
    it("lists H1–H4 headings with level, text and an id that matches the heading in the HTML", () => {
      const { outline, root } = render("# Title\n\n## Getting started\n\n### Install\n\n#### Details");

      expect(outline).toEqual([
        { level: 1, text: "Title", id: "title" },
        { level: 2, text: "Getting started", id: "getting-started" },
        { level: 3, text: "Install", id: "install" },
        { level: 4, text: "Details", id: "details" },
      ]);
      expect([...root.querySelectorAll("h1, h2, h3, h4")].map((h) => h.id)).toEqual(
        outline.map((item) => item.id),
      );
    });

    it("leaves H5 and H6 out of the Outline but still gives them ids", () => {
      const { outline, root } = render("# Top\n\n##### Five\n\n###### Six");

      expect(outline.map((item) => item.text)).toEqual(["Top"]);
      expect(root.querySelector("h5")?.id).toBe("five");
      expect(root.querySelector("h6")?.id).toBe("six");
    });

    it("adds a number suffix to repeated headings", () => {
      const { outline, root } = render("## Usage\n\n## Usage\n\n### Usage");

      expect(outline.map((item) => item.id)).toEqual(["usage", "usage-1", "usage-2"]);
      expect([...root.querySelectorAll("h2, h3")].map((h) => h.id)).toEqual(["usage", "usage-1", "usage-2"]);
    });

    it("does not reuse a suffixed id that a heading already took", () => {
      const { outline } = render("## A 1\n\n## A\n\n## A");

      expect(outline.map((item) => item.id)).toEqual(["a-1", "a", "a-2"]);
    });

    it("shows only the plain text of headings with inline code, links or emphasis", () => {
      const { outline } = render("## Use `npm` with [the *docs*](https://example.com) and **care** &amp; ~~speed~~");

      expect(outline[0]).toEqual({
        level: 2,
        text: "Use npm with the docs and care & speed",
        id: "use-npm-with-the-docs-and-care--speed",
      });
    });

    it("keeps non-Latin letters in ids", () => {
      const { outline, root } = render("## 安装 指南");

      expect(outline[0]?.id).toBe("安装-指南");
      expect(root.querySelector("h2")?.id).toBe("安装-指南");
    });

    it("gives each render its own id counter", () => {
      renderDocument("# Same", DOC_PATH);

      expect(render("# Same").outline[0]?.id).toBe("same");
    });

    it("gives headings with no usable text a fallback id", () => {
      const { outline } = render("## !!!\n\n## ?");

      expect(outline.map((item) => item.id)).toEqual(["heading", "heading-1"]);
    });

    it("is empty when the Document has no headings", () => {
      expect(render("Just a paragraph.").outline).toEqual([]);
    });
  });
});
