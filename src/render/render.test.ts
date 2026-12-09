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

  it("turns a mermaid block into a Diagram placeholder that keeps its source", () => {
    const source = "flowchart LR\n  A[<b>x</b> & y] --> B";
    const { root } = render("Before\n\n```mermaid\n" + source + "\n```\n\nAfter");

    const diagrams = [...root.querySelectorAll(".diagram")];
    expect(diagrams).toHaveLength(1);
    expect(diagrams.at(0)!.querySelector(".diagram-source")?.textContent).toBe(source + "\n");
    // The source stays text: no element is parsed out of it.
    expect(diagrams.at(0)!.querySelector("b")).toBeNull();
    expect(root.querySelector("pre > code")).toBeNull();
  });

  it("keeps the Diagram placeholder's classes and escaped source through sanitizing", () => {
    const { html, root } = render("```mermaid\nA[<script>x</script> & y] --> B\n```");

    // The sanitized HTML still holds the placeholder markup, source escaped as text.
    expect(html).toContain('<div class="diagram"><pre class="diagram-source">');
    expect(html).toContain("A[&lt;script&gt;x&lt;/script&gt; &amp; y] --&gt; B");
    expect(root.querySelector("div.diagram > pre.diagram-source")?.textContent).toBe(
      "A[<script>x</script> & y] --> B\n",
    );
    expect(root.querySelector("script")).toBeNull();
  });

  it("highlights other code blocks instead of turning them into Diagrams", () => {
    const { root } = render("```js\nlet a = 1;\n```");

    expect(root.querySelector(".diagram")).toBeNull();
    expect(root.querySelector("pre.shiki > code")?.textContent).toBe("let a = 1;");
  });

  it("strips YAML front-matter from the output", () => {
    const { root } = render("---\ntitle: Secret\ntags: [a]\n---\n\n# Body");

    expect(root.textContent).not.toContain("Secret");
    expect(root.querySelector("hr")).toBeNull();
    expect(root.querySelector("h1")?.textContent).toBe("Body");
  });

  it("keeps a leading rule when no front-matter block closes", () => {
    const { root } = render("---\n\ntext");

    expect(root.querySelector("hr")).not.toBeNull();
    expect(root.textContent).toContain("text");
  });

  it("renders inline HTML such as details, kbd and img", () => {
    const { root } = render(
      [
        "<details><summary>More</summary>",
        "",
        "Hidden text",
        "",
        "</details>",
        "",
        'Press <kbd>Cmd</kbd>. <img src="a.png" alt="pic" width="10">',
      ].join("\n"),
    );

    expect(root.querySelector("details summary")?.textContent).toBe("More");
    expect(root.querySelector("details")?.textContent).toContain("Hidden text");
    expect(root.querySelector("kbd")?.textContent).toBe("Cmd");
    expect(root.querySelector("img")?.getAttribute("alt")).toBe("pic");
  });

  it("removes scripts, event handlers and javascript: links", () => {
    const { root } = render(
      [
        "<script>alert(1)</script>",
        "",
        '<img src="x.png" onerror="alert(2)">',
        "",
        '<a href="javascript:alert(3)" onclick="alert(4)">html link</a>',
        "",
        "[md link](javascript:alert(5))",
      ].join("\n"),
    );

    expect(root.querySelector("script")).toBeNull();
    expect(root.textContent).not.toContain("alert(1)");
    const attributes = [...root.querySelectorAll("*")].flatMap((el) => [...el.attributes]);
    expect(attributes.filter((a) => a.name.startsWith("on"))).toEqual([]);
    expect(attributes.filter((a) => /javascript:/i.test(a.value))).toEqual([]);
    expect(root.querySelector("img")?.getAttribute("src")).toBe("x.png");
    expect(root.querySelector("a")?.textContent).toBe("html link");
  });

  it("keeps ids, classes and data attributes that later stages rely on", () => {
    const { root } = render('<h2 id="title" class="diagram" data-source="graph TD">x</h2>');

    const heading = root.querySelector("h2#title");
    expect(heading?.className).toBe("diagram");
    expect(heading?.getAttribute("data-source")).toBe("graph TD");
  });

  it("highlights fenced code with both light and dark theme colors", () => {
    const { root } = render("```ts\nconst answer: number = 42;\n```");

    const pre = root.querySelector("pre.shiki");
    expect(pre).not.toBeNull();
    expect(pre?.textContent).toBe("const answer: number = 42;");
    // Each token carries its color for both themes, so a theme switch is CSS-only.
    const tokens = [...pre!.querySelectorAll<HTMLElement>("code span[style]")];
    expect(tokens.length).toBeGreaterThan(1);
    expect(tokens.some((t) => t.style.getPropertyValue("--shiki-dark") !== "")).toBe(true);
    expect(tokens.some((t) => t.style.getPropertyValue("--shiki-light") !== "")).toBe(true);
  });

  it("shows unknown or missing languages as plain text without throwing", () => {
    const { root } = render("```nosuchlang\n<a> & b\n```\n\n```\nplain\n```");

    const blocks = [...root.querySelectorAll("pre")];
    expect(blocks.map((b) => b.textContent)).toEqual(["<a> & b", "plain"]);
    expect(root.querySelector("pre a")).toBeNull();
  });

  it("returns an empty Outline for now", () => {
    expect(render("# Title").outline).toEqual([]);
  });
});
