import { describe, expect, it } from "vitest";
import type { OutlineItem } from "../render/render";
import { buildOutlineTree, currentHeadingId, scrollToAnchor, visibleAncestorId, type OutlineNode } from "./outline";

const item = (level: number, id: string): OutlineItem => ({ level, text: id, id });

/** The tree as nested ids, which is easier to read in assertions. */
const shape = (nodes: OutlineNode[]): unknown[] =>
  nodes.map((n) => (n.children.length ? [n.item.id, shape(n.children)] : n.item.id));

describe("buildOutlineTree", () => {
  it("nests each heading under the closest earlier heading of a higher level", () => {
    const tree = buildOutlineTree([
      item(1, "a"),
      item(2, "a1"),
      item(3, "a1x"),
      item(2, "a2"),
      item(1, "b"),
      item(4, "b-deep"),
    ]);

    expect(shape(tree)).toEqual([
      ["a", [["a1", ["a1x"]], "a2"]],
      ["b", ["b-deep"]],
    ]);
  });

  it("keeps headings before the first top-level heading at the root", () => {
    expect(shape(buildOutlineTree([item(3, "x"), item(2, "y"), item(3, "z")]))).toEqual(["x", ["y", ["z"]]]);
  });
});

describe("currentHeadingId", () => {
  const headings = [
    { id: "a", top: 0 },
    { id: "b", top: 500 },
    { id: "c", top: 1000 },
  ];

  it("is the last heading at or above the top of the view", () => {
    expect(currentHeadingId(headings, { scrollTop: 0, viewHeight: 400, scrollHeight: 3000 })).toBe("a");
    expect(currentHeadingId(headings, { scrollTop: 499, viewHeight: 400, scrollHeight: 3000 })).toBe("b");
    expect(currentHeadingId(headings, { scrollTop: 700, viewHeight: 400, scrollHeight: 3000 })).toBe("b");
  });

  it("is null above the first heading", () => {
    expect(currentHeadingId([{ id: "a", top: 300 }], { scrollTop: 0, viewHeight: 200, scrollHeight: 3000 })).toBeNull();
  });

  it("is the last heading when the view is scrolled to the bottom", () => {
    expect(currentHeadingId(headings, { scrollTop: 800, viewHeight: 400, scrollHeight: 1200 })).toBe("c");
  });
});

describe("visibleAncestorId", () => {
  const tree = buildOutlineTree([item(1, "a"), item(2, "a1"), item(3, "a1x"), item(1, "b")]);

  it("is the id itself when no branch above it is collapsed", () => {
    expect(visibleAncestorId(tree, "a1x", new Set())).toBe("a1x");
  });

  it("is the outermost collapsed ancestor otherwise", () => {
    expect(visibleAncestorId(tree, "a1x", new Set(["a1"]))).toBe("a1");
    expect(visibleAncestorId(tree, "a1x", new Set(["a", "a1"]))).toBe("a");
  });
});

describe("scrollToAnchor", () => {
  function setup() {
    const container = document.createElement("div");
    container.innerHTML = '<h2 id="usage">Usage</h2>';
    document.body.append(container);
    const calls: ScrollToOptions[] = [];
    container.scrollTo = ((options: ScrollToOptions) => calls.push(options)) as typeof container.scrollTo;
    return { container, calls };
  }

  it("smoothly scrolls the container to the heading with that id", () => {
    const { container, calls } = setup();

    expect(scrollToAnchor(container, "usage")).toBe(true);
    expect(calls).toEqual([{ top: 0, behavior: "smooth" }]);
  });

  it("does nothing and returns false for an unknown id", () => {
    const { container, calls } = setup();

    expect(scrollToAnchor(container, "missing")).toBe(false);
    expect(calls).toEqual([]);
  });
});
