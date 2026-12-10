import { describe, expect, it } from "vitest";
import { onLanguageLoaded } from "./highlight";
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

  it("keeps a Diagram's source out of find from the start, as it is hidden once drawn", () => {
    const { root } = render("```mermaid\ngraph TD; A-->B\n```");

    expect(root.querySelector(".diagram-source")?.hasAttribute("data-no-find")).toBe(true);
  });

  it("keeps the Diagram placeholder's classes and escaped source through sanitizing", () => {
    const { html, root } = render("```mermaid\nA[<script>x</script> & y] --> B\n```");

    // The sanitized HTML still holds the placeholder markup, source escaped as text.
    expect(html).toContain('data-line="1" class="diagram"');
    expect(html).toContain('<pre class="diagram-source" data-no-find="">');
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
    expect(root.querySelector("img")?.getAttribute("src")).toBe("localfile://localhost/notes/x.png");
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

  it("shows a less common language as plain text first, then highlighted once it has loaded", async () => {
    const markdown = "```rust\nfn main() {}\n```";
    const tokens = () => render(markdown).root.querySelectorAll("pre.shiki code span[style]").length;
    const loaded = new Promise<void>((resolve) => {
      const off = onLanguageLoaded(() => {
        off();
        resolve();
      });
    });

    expect(tokens()).toBe(0);
    await loaded;

    expect(tokens()).toBeGreaterThan(1);
  });

  it("shows unknown or missing languages as plain text without throwing", () => {
    const { root } = render("```nosuchlang\n<a> & b\n```\n\n```\nplain\n```");

    const blocks = [...root.querySelectorAll("pre")];
    expect(blocks.map((b) => b.textContent)).toEqual(["<a> & b", "plain"]);
    expect(root.querySelector("pre a")).toBeNull();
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

    it("keeps heading ids that match the Outline through sanitizing, including `title`", () => {
      const { html, outline, root } = render("# Title\n\n## Body\n\n<p>inline <b>html</b></p>\n\n### Forms");

      expect(outline.map((item) => item.id)).toEqual(["title", "body", "forms"]);
      // Ids that DOM-clobbering protection would strip survive the sanitize step.
      expect(html).toContain('<h1 id="title" data-line="1">Title</h1>');
      expect([...root.querySelectorAll("h1, h2, h3")].map((h) => h.id)).toEqual(outline.map((item) => item.id));
      expect(root.querySelector("b")?.textContent).toBe("html");
    });

    it("is empty when the Document has no headings", () => {
      expect(render("Just a paragraph.").outline).toEqual([]);
    });
  });

  describe("local images", () => {
    const src = (markdown: string) => render(markdown).root.querySelector("img")?.getAttribute("src");

    it("loads a relative image through the local image protocol, resolved against the Document's folder", () => {
      expect(src("![](img/a.png)")).toBe("localfile://localhost/notes/img/a.png");
      expect(src("![](./a.png)")).toBe("localfile://localhost/notes/a.png");
    });

    it("resolves `../` to folders outside the Document's folder", () => {
      expect(src("![](../../shared/pic.svg)")).toBe("localfile://localhost/shared/pic.svg");
    });

    it("loads an absolute path, and a file: URL, through the protocol", () => {
      expect(src("![](/Users/me/pic.jpg)")).toBe("localfile://localhost/Users/me/pic.jpg");
      expect(src("![](file:///Users/me/pic.jpg)")).toBe("localfile://localhost/Users/me/pic.jpg");
    });

    it("percent-encodes each path segment, so spaces and Chinese characters survive", () => {
      expect(src("![](<我的 图片/截图 1.png>)")).toBe(
        "localfile://localhost/notes/%E6%88%91%E7%9A%84%20%E5%9B%BE%E7%89%87/%E6%88%AA%E5%9B%BE%201.png",
      );
      // Already-encoded paths are not encoded twice.
      expect(src("![](my%20pic.png)")).toBe("localfile://localhost/notes/my%20pic.png");
    });

    it("leaves http(s), protocol-relative and data: images alone", () => {
      expect(src("![](https://example.com/a.png)")).toBe("https://example.com/a.png");
      expect(src("![](http://example.com/a.png)")).toBe("http://example.com/a.png");
      expect(src("![](//cdn.example.com/a.png)")).toBe("//cdn.example.com/a.png");
      expect(src("![](data:image/png;base64,iVBORw0KGgo=)")).toBe("data:image/png;base64,iVBORw0KGgo=");
    });

    it("rewrites images written as inline HTML too", () => {
      expect(src('<img src="../x.gif" alt="x">')).toBe("localfile://localhost/x.gif");
    });

    describe("on Windows", () => {
      const WIN_DOC = "C:\\Users\\me\\notes\\doc.md";
      const winSrc = (markdown: string) => {
        const root = document.createElement("div");
        root.innerHTML = renderDocument(markdown, WIN_DOC, { imageUrls: "http-localhost" }).html;
        return root.querySelector("img")?.getAttribute("src");
      };

      it("loads images at the http://localfile.localhost form WebView2 serves custom schemes at", () => {
        expect(winSrc("![](<img/a b.png>)")).toBe("http://localfile.localhost/C:/Users/me/notes/img/a%20b.png");
        expect(winSrc("![](img\\a.png)")).toBe("http://localfile.localhost/C:/Users/me/notes/img/a.png");
        expect(winSrc("![](../../pic.svg)")).toBe("http://localfile.localhost/C:/Users/pic.svg");
        expect(winSrc("![](D:\\pics\\x.jpg)")).toBe("http://localfile.localhost/D:/pics/x.jpg");
        expect(winSrc("![](file:///d:/pics/x.jpg)")).toBe("http://localfile.localhost/D:/pics/x.jpg");
      });

      it("does not load images from UNC shares or other hosts, which would reach out to that machine", () => {
        expect(winSrc('<img src="\\\\server\\share\\a.png">')).toBe("\\\\server\\share\\a.png");
        // A file: URL left as it is is dropped by sanitizing.
        expect(winSrc("![](file://server/share/a.png)")).toBeNull();
        expect(winSrc("![](//server/share/a.png)")).toBe("//server/share/a.png");
      });

      it("does not throw on a reference that is not a valid URL", () => {
        expect(() => winSrc('<img src="\\\\a b\\x.png">')).not.toThrow();
        expect(() => render('<img src="\\\\a b\\x.png">')).not.toThrow();
      });

      it("keeps remote images as they are", () => {
        expect(winSrc("![](https://example.com/a.png)")).toBe("https://example.com/a.png");
      });
    });
  });

  describe("links", () => {
    const link = (markdown: string) => {
      const a = render(markdown).root.querySelector("a")!;
      return { kind: a.dataset.link, path: a.dataset.path, anchor: a.dataset.anchor };
    };

    it("marks `#anchor` links as in-Document anchors", () => {
      expect(link("[x](#setup)")).toEqual({ kind: "anchor", path: undefined, anchor: "setup" });
      expect(link("[x](#安装步骤)")).toEqual({ kind: "anchor", path: undefined, anchor: "安装步骤" });
    });

    it("marks local .md links as Documents with their absolute path and optional anchor", () => {
      expect(link("[b](./b.md)")).toEqual({ kind: "document", path: "/notes/b.md", anchor: undefined });
      expect(link("[b](../other/b.md#install)")).toEqual({ kind: "document", path: "/other/b.md", anchor: "install" });
      expect(link("[b](/abs/B.MARKDOWN)")).toEqual({ kind: "document", path: "/abs/B.MARKDOWN", anchor: undefined });
      expect(link("[b](<中文 笔记.md#第二节>)")).toEqual({
        kind: "document",
        path: "/notes/中文 笔记.md",
        anchor: "第二节",
      });
    });

    it("marks http(s) and mailto links as external", () => {
      expect(link("[x](https://example.com/a.md)").kind).toBe("external");
      expect(link("[x](http://example.com)").kind).toBe("external");
      expect(link("[x](mailto:me@example.com)").kind).toBe("external");
      expect(link("See https://example.com").kind).toBe("external");
    });

    it("gives Windows paths, with backslashes, to local .md links of a Windows Document", () => {
      const root = document.createElement("div");
      root.innerHTML = renderDocument(
        "[a](./b.md#x) [b](..\\other\\c.md) [c](/top/d.md)",
        "C:\\notes\\doc.md",
      ).html;
      expect([...root.querySelectorAll("a")].map((a) => a.dataset.path)).toEqual([
        "C:\\notes\\b.md",
        "C:\\other\\c.md",
        "C:\\top\\d.md",
      ]);
    });

    it("upper-cases the drive of a Windows link, so it names the same Document as the open one", () => {
      const root = document.createElement("div");
      root.innerHTML = renderDocument("[a](d:/x/b.md)", "C:\\notes\\doc.md").html;
      expect(root.querySelector("a")?.dataset.path).toBe("D:\\x\\b.md");
    });

    it("leaves links to a path of the other kind unmarked", () => {
      expect(link("[a](C:\\notes\\b.md)").kind).toBeUndefined();
      expect(link("[a](file://server/share/b.md)").kind).toBeUndefined();
      const root = document.createElement("div");
      root.innerHTML = renderDocument("[a](file:///notes/b.md)", "C:\\notes\\doc.md").html;
      expect(root.querySelector("a")?.dataset.link).toBeUndefined();
    });

    it("leaves other links unmarked", () => {
      expect(link("[x](./photo.pdf)").kind).toBeUndefined();
      expect(link("[x](tel:123)").kind).toBeUndefined();
    });

    it("marks footnote references as anchors", () => {
      expect(link("Claim.[^1]\n\n[^1]: Source.").kind).toBe("anchor");
    });
  });
});

describe("source lines", () => {
  it("labels each top-level block with the line it starts on", () => {
    const { root } = render(
      "# Title\n\nA paragraph.\n\n- a\n- b\n\n> quote\n\n| a | b |\n| --- | --- |\n| 1 | 2 |",
    );

    const labelled = [...root.querySelectorAll<HTMLElement>("[data-line]")].map((el) => [
      el.tagName.toLowerCase(),
      el.dataset.line,
    ]);
    expect(labelled).toEqual([
      ["h1", "1"],
      ["p", "3"],
      ["ul", "5"],
      ["blockquote", "8"],
      ["table", "10"],
    ]);
  });

  it("labels a fence, and the Diagram a mermaid fence turns into", () => {
    const { root } = render("\n\n```ts\nconst a = 1;\n```\n\n```mermaid\ngraph TD; A-->B\n```");

    expect(root.querySelector<HTMLElement>("pre")?.dataset.line).toBe("3");
    expect(root.querySelector<HTMLElement>("div.diagram")?.dataset.line).toBe("7");
  });

  it("labels the outermost block only, not the blocks nested in it", () => {
    const { root } = render("- a\n  - b\n");

    expect(root.querySelectorAll("[data-line]")).toHaveLength(1);
    expect(root.querySelector("ul")?.dataset.line).toBe("1");
  });
});
