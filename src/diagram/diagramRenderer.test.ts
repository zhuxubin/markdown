import { describe, expect, it, vi } from "vitest";
import { renderDocument } from "../render/render";
import { createDiagramRenderer, type DiagramRendererDeps, type RenderDiagram } from "./diagramRenderer";

/** A fake IntersectionObserver: the test decides when a placeholder is visible. */
function fakeVisibility() {
  const watched = new Set<Element>();
  let onVisible: (el: Element) => void = () => {};
  const observe: DiagramRendererDeps["observe"] = (cb) => {
    onVisible = cb;
    return {
      observe: (el) => watched.add(el),
      unobserve: (el) => watched.delete(el),
      disconnect: () => watched.clear(),
    };
  };
  return {
    observe,
    watched,
    show(el: Element) {
      if (watched.has(el)) onVisible(el);
    },
  };
}

/** A fake mermaid: the SVG echoes the id, source and theme so tests can see them. */
const fakeRender: RenderDiagram = async (id, source, theme) => {
  if (source.startsWith("broken")) throw new Error("Parse error on line 1");
  return { svg: `<svg id="${id}" data-theme="${theme}"><text>${source.trim()}</text></svg>` };
};

function page(markdown: string) {
  const root = document.createElement("div");
  root.innerHTML = renderDocument(markdown, "/notes/doc.md").html;
  document.body.replaceChildren(root);
  const diagrams = [...root.querySelectorAll<HTMLElement>(".diagram")];
  return { root, diagrams };
}

function setup(overrides: Partial<DiagramRendererDeps> = {}) {
  const visibility = fakeVisibility();
  const render = vi.fn(fakeRender);
  const copy = vi.fn(async (_text: string) => {});
  const renderer = createDiagramRenderer({
    render,
    observe: visibility.observe,
    copy,
    theme: "light",
    ...overrides,
  });
  return { renderer, render, copy, visibility };
}

const flush = () => new Promise((r) => setTimeout(r, 0));
const mermaid = (src: string) => "```mermaid\n" + src + "\n```\n\n";

describe("Diagram renderer", () => {
  it("renders a Diagram only once it becomes visible", async () => {
    const { renderer, render, visibility } = setup();
    const { root, diagrams } = page(mermaid("graph TD; A-->B") + mermaid("graph TD; C-->D"));

    renderer.attach(root);
    await flush();
    expect(render).not.toHaveBeenCalled();

    visibility.show(diagrams.at(1)!);
    await flush();

    expect(render).toHaveBeenCalledTimes(1);
    expect(diagrams.at(1)!.querySelector("svg text")?.textContent).toBe("graph TD; C-->D");
    expect(diagrams.at(0)!.querySelector("svg")).toBeNull();
    expect(visibility.watched.has(diagrams.at(1)!)).toBe(false);
  });

  it("shows the error and the source in place when a Diagram fails, and other Diagrams still render", async () => {
    const { renderer, visibility } = setup();
    const { root, diagrams } = page(mermaid("broken syntax") + mermaid("graph TD; A-->B"));

    renderer.attach(root);
    diagrams.forEach((d) => visibility.show(d));
    await flush();

    expect(diagrams.at(0)!.querySelector(".diagram-error")?.textContent).toContain("Parse error on line 1");
    expect(diagrams.at(0)!.querySelector(".diagram-source")?.textContent).toBe("broken syntax\n");
    // The failed Diagram shows its source, so find searches it; the drawn one stays out.
    expect(diagrams.at(0)!.querySelector(".diagram-source")?.hasAttribute("data-no-find")).toBe(false);
    expect(diagrams.at(1)!.querySelector(".diagram-source")?.hasAttribute("data-no-find")).toBe(true);
    expect(diagrams.at(0)!.querySelector("svg")).toBeNull();
    expect(diagrams.at(1)!.querySelector("svg")).not.toBeNull();
  });

  it("gives every Diagram its own id", async () => {
    const { renderer, render, visibility } = setup();
    const { root, diagrams } = page(mermaid("graph TD; A") + mermaid("graph TD; B") + mermaid("graph TD; C"));

    renderer.attach(root);
    diagrams.forEach((d) => visibility.show(d));
    await flush();

    const ids = render.mock.calls.map(([id]) => id);
    expect(new Set(ids).size).toBe(3);
    expect(ids.every((id) => document.querySelectorAll(`#${id}`).length === 1)).toBe(true);
  });

  it("re-renders rendered Diagrams in a new theme, and renders later ones in it too", async () => {
    const { renderer, render, visibility } = setup();
    const { root, diagrams } = page(mermaid("graph TD; A") + mermaid("graph TD; B"));
    renderer.attach(root);
    visibility.show(diagrams.at(0)!);
    await flush();

    await renderer.setTheme("dark");
    expect(diagrams.at(0)!.querySelector("svg")?.getAttribute("data-theme")).toBe("dark");
    expect(render).toHaveBeenCalledTimes(2);

    visibility.show(diagrams.at(1)!);
    await flush();
    expect(diagrams.at(1)!.querySelector("svg")?.getAttribute("data-theme")).toBe("dark");
  });

  it("stops rendering a root's Diagrams once it is detached", async () => {
    const { renderer, render, visibility } = setup();
    const { root, diagrams } = page(mermaid("graph TD; A"));
    const detach = renderer.attach(root);
    visibility.show(diagrams.at(0)!);
    await flush();

    detach();
    await renderer.setTheme("dark");

    expect(render).toHaveBeenCalledTimes(1);
  });

  it("copies a Diagram's source and confirms it", async () => {
    const { renderer, copy, visibility } = setup();
    const { root, diagrams } = page(mermaid("graph TD; A-->B"));
    renderer.attach(root);
    visibility.show(diagrams.at(0)!);
    await flush();

    const button = diagrams.at(0)!.querySelector<HTMLButtonElement>(".diagram-copy")!;
    button.click();
    await flush();

    expect(copy).toHaveBeenCalledWith("graph TD; A-->B\n");
    expect(button.textContent).toBe("Copied");
  });

  it("opens a zoomable viewer on click that closes on Esc or the backdrop", async () => {
    const { renderer, visibility } = setup();
    const { root, diagrams } = page(mermaid("graph TD; A-->B"));
    renderer.attach(root);
    visibility.show(diagrams.at(0)!);
    await flush();

    diagrams.at(0)!.querySelector<HTMLElement>(".diagram-svg")!.click();
    const viewer = document.querySelector<HTMLElement>(".diagram-viewer")!;
    expect(viewer.querySelector("svg")).not.toBeNull();
    const stage = viewer.querySelector<HTMLElement>(".diagram-viewer-stage")!;

    viewer.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true, cancelable: true }));
    expect(stage.style.transform).toMatch(/scale\((?!1\))/);
    viewer.querySelector<HTMLButtonElement>(".diagram-viewer-reset")!.click();
    expect(stage.style.transform).toMatch(/^translate\(0px(, 0px)?\) scale\(1\)$/);

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(document.querySelector(".diagram-viewer")).toBeNull();

    diagrams.at(0)!.querySelector<HTMLElement>(".diagram-svg")!.click();
    document.querySelector<HTMLElement>(".diagram-viewer")!.click();
    expect(document.querySelector(".diagram-viewer")).toBeNull();
  });

  it("zooms in and out by the viewer's buttons, and stays open", async () => {
    const { renderer, visibility } = setup();
    const { root, diagrams } = page(mermaid("graph TD; A-->B"));
    renderer.attach(root);
    visibility.show(diagrams.at(0)!);
    await flush();

    diagrams.at(0)!.querySelector<HTMLElement>(".diagram-svg")!.click();
    const viewer = document.querySelector<HTMLElement>(".diagram-viewer")!;
    const stage = viewer.querySelector<HTMLElement>(".diagram-viewer-stage")!;
    const zoomIn = viewer.querySelector<HTMLButtonElement>(".diagram-viewer-zoom-in")!;
    const zoomOut = viewer.querySelector<HTMLButtonElement>(".diagram-viewer-zoom-out")!;
    const scaleOf = () => Number(/scale\(([\d.]+)\)/.exec(stage.style.transform)![1]);

    zoomIn.click();
    expect(scaleOf()).toBeCloseTo(1.25);
    zoomIn.click();
    expect(scaleOf()).toBeCloseTo(1.5625);
    expect(document.querySelector(".diagram-viewer")).not.toBeNull();

    zoomOut.click();
    zoomOut.click();
    zoomOut.click();
    expect(scaleOf()).toBeCloseTo(0.8);
    expect(stage.style.transform).toMatch(/^translate\(0px(, 0px)?\)/);

    // The buttons clamp at the same range as the wheel.
    for (let i = 0; i < 40; i++) zoomIn.click();
    expect(scaleOf()).toBeCloseTo(20);
    for (let i = 0; i < 40; i++) zoomOut.click();
    expect(scaleOf()).toBeCloseTo(0.1);

    viewer.querySelector<HTMLButtonElement>(".diagram-viewer-reset")!.click();
    expect(scaleOf()).toBe(1);
  });
});
