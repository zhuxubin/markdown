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

  it("returns an empty Outline for now", () => {
    expect(render("# Title").outline).toEqual([]);
  });
});
