import { describe, expect, it } from "vitest";
import { findInContainer } from "./find";

function container(html: string) {
  const root = document.createElement("div");
  root.innerHTML = html;
  return root;
}

const marked = (root: HTMLElement) =>
  [...root.querySelectorAll("mark")].map((m) => m.textContent);

describe("findInContainer", () => {
  it("highlights every match, ignoring case, and counts them", () => {
    const root = container("<p>Apple pie and apple tart</p><p>APPLE</p>");

    const find = findInContainer(root, "apple");

    expect(find.count).toBe(3);
    expect(marked(root)).toEqual(["Apple", "apple", "APPLE"]);
  });

  it("clear removes every highlight and restores the original markup", () => {
    const html = "<p>Apple pie and <em>apple</em> tart</p>";
    const root = container(html);

    findInContainer(root, "apple").clear();

    expect(root.innerHTML).toBe(html);
    expect(root.querySelector("p")!.childNodes).toHaveLength(3);
  });

  it("does not search inside Diagram SVGs or elements marked data-no-find", () => {
    const root = container(
      '<p>node A</p>' +
        '<svg><text>node B</text></svg>' +
        '<div data-no-find><span>node C</span></div>',
    );

    const find = findInContainer(root, "node");

    expect(find.count).toBe(1);
    expect(root.querySelector("svg mark, [data-no-find] mark")).toBeNull();
  });

  it("keeps code highlighting token spans intact", () => {
    const root = container(
      '<pre><code><span class="hljs-keyword">const</span> constant = <span class="hljs-number">1</span></code></pre>',
    );

    const find = findInContainer(root, "const");

    expect(find.count).toBe(2);
    expect(root.querySelector(".hljs-keyword")?.textContent).toBe("const");
    expect(root.querySelector(".hljs-keyword > mark")).not.toBeNull();
    expect(root.querySelector(".hljs-number")?.textContent).toBe("1");
  });

  it("starts on the first match and marks it as current", () => {
    const root = container("<p>a1 a2 a3</p>");

    const find = findInContainer(root, "a");

    expect(find.current).toBe(1);
    expect(currentText(root)).toEqual(["a"]);
    expect(root.querySelector("mark.find-current")).toBe(root.querySelector("mark"));
  });

  it("next and prev step between matches and wrap around", () => {
    const root = container("<p>x1 x2</p><p>x3</p>");
    const find = findInContainer(root, "x");
    const marks = [...root.querySelectorAll("mark")];
    const currentIndex = () => marks.findIndex((m) => m.classList.contains("find-current"));

    find.next();
    expect([find.current, currentIndex()]).toEqual([2, 1]);
    find.next();
    find.next();
    expect([find.current, currentIndex()]).toEqual([1, 0]);
    find.prev();
    expect([find.current, currentIndex()]).toEqual([3, 2]);
    expect(root.querySelectorAll("mark.find-current")).toHaveLength(1);
  });

  it("can start on a later match, so a re-run after a re-render keeps the current one", () => {
    const root = container("<p>a1 a2 a3</p>");

    const find = findInContainer(root, "a", 2);

    expect(find.current).toBe(2);
    expect(findInContainer(container("<p>a1</p>"), "a", 3).current).toBe(1);
  });

  it("reports no current match when nothing matches", () => {
    const root = container("<p>hello</p>");

    const find = findInContainer(root, "zzz");
    find.next();
    find.prev();

    expect([find.count, find.current]).toEqual([0, 0]);
  });
});

const currentText = (root: HTMLElement) =>
  [...root.querySelectorAll("mark.find-current")].map((m) => m.textContent);
