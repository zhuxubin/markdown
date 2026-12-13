/**
 * The Diagram renderer: finds the Diagram placeholders the render pipeline
 * emits (`.diagram > pre.diagram-source`), renders each one once it scrolls
 * into view, shows the error and source in place when a Diagram fails, adds a
 * copy-source button, and opens the zoom viewer on click.
 *
 * Mermaid itself, visibility (IntersectionObserver) and the clipboard are
 * injected, so this runs under jsdom; `mermaidRender.ts` is the real adapter.
 */

import { openViewer } from "../view/zoomViewer";

export type DiagramTheme = "light" | "dark";

/** Renders one Diagram's source to an SVG string. Throws on a syntax error. */
export type RenderDiagram = (
  id: string,
  source: string,
  theme: DiagramTheme,
) => Promise<{ svg: string; bindFunctions?: (el: Element) => void }>;

export interface VisibilityWatcher {
  observe(el: Element): void;
  unobserve(el: Element): void;
  disconnect(): void;
}

export interface DiagramRendererDeps {
  render: RenderDiagram;
  /** Calls `onVisible` when a watched element first nears the viewport. */
  observe: (onVisible: (el: Element) => void) => VisibilityWatcher;
  copy: (text: string) => Promise<void>;
  theme: DiagramTheme;
}

export interface DiagramRenderer {
  /** Starts lazily rendering the Diagrams under `root`. Returns a detach function. */
  attach(root: HTMLElement): () => void;
  /** Re-renders every rendered Diagram in `theme`; later Diagrams use it too. */
  setTheme(theme: DiagramTheme): Promise<void>;
}

let nextId = 0;

export function createDiagramRenderer(deps: DiagramRendererDeps): DiagramRenderer {
  let theme = deps.theme;
  /** Diagrams in attached roots that have been drawn (or failed); setTheme redraws these. */
  const drawn = new Set<HTMLElement>();
  /** The latest render per Diagram, so a stale result never overwrites a newer one. */
  const latest = new WeakMap<HTMLElement, number>();

  async function draw(diagram: HTMLElement): Promise<void> {
    const source = sourceOf(diagram);
    const id = `diagram-${++nextId}`;
    latest.set(diagram, nextId);
    const ticket = nextId;
    try {
      const { svg, bindFunctions } = await deps.render(id, source, theme);
      if (latest.get(diagram) !== ticket) return;
      const box = showSvg(diagram, svg);
      bindFunctions?.(box);
    } catch (err) {
      if (latest.get(diagram) !== ticket) return;
      showError(diagram, err);
    }
  }

  function decorate(diagram: HTMLElement): void {
    if (diagram.querySelector(":scope > .diagram-toolbar")) return;
    const toolbar = document.createElement("div");
    toolbar.className = "diagram-toolbar";
    toolbar.dataset.noFind = "";
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "diagram-copy";
    copy.textContent = "Copy";
    copy.title = "Copy Mermaid source";
    copy.addEventListener("click", async (event) => {
      event.stopPropagation();
      try {
        await deps.copy(sourceOf(diagram));
        flash(copy, "Copied");
      } catch {
        flash(copy, "Copy failed");
      }
    });
    toolbar.append(copy);
    diagram.prepend(toolbar);
  }

  return {
    attach(root) {
      const diagrams = [...root.querySelectorAll<HTMLElement>(".diagram")];
      const mine = new Set<HTMLElement>();
      const watcher = deps.observe((el) => {
        watcher.unobserve(el);
        const diagram = el as HTMLElement;
        mine.add(diagram);
        drawn.add(diagram);
        decorate(diagram);
        void draw(diagram);
      });
      diagrams.forEach((d) => watcher.observe(d));
      return () => {
        watcher.disconnect();
        mine.forEach((d) => {
          drawn.delete(d);
          latest.delete(d);
        });
      };
    },

    async setTheme(next) {
      theme = next;
      await Promise.all([...drawn].map(draw));
    },
  };
}

function sourceOf(diagram: HTMLElement): string {
  return diagram.querySelector(".diagram-source")?.textContent ?? "";
}

function showSvg(diagram: HTMLElement, svg: string): HTMLElement {
  diagram.querySelector(":scope > .diagram-error")?.remove();
  let box = diagram.querySelector<HTMLElement>(":scope > .diagram-svg");
  if (!box) {
    box = document.createElement("div");
    box.className = "diagram-svg";
    box.title = "Click to enlarge";
    box.addEventListener("click", () => {
      const shown = box!.querySelector("svg");
      if (shown) openViewer(shown);
    });
    diagram.append(box);
  }
  box.innerHTML = svg;
  diagram.classList.add("diagram-rendered");
  diagram.classList.remove("diagram-failed");
  // The source is hidden again; keep it out of find (ticket 10).
  diagram.querySelector(".diagram-source")?.setAttribute("data-no-find", "");
  return box;
}

function showError(diagram: HTMLElement, err: unknown): void {
  diagram.querySelector(":scope > .diagram-svg")?.remove();
  let box = diagram.querySelector<HTMLElement>(":scope > .diagram-error");
  if (!box) {
    box = document.createElement("div");
    box.className = "diagram-error";
    diagram.querySelector(".diagram-source")?.before(box);
  }
  const message = err instanceof Error ? err.message : String(err);
  box.textContent = `Diagram error: ${message}`;
  diagram.classList.add("diagram-failed");
  diagram.classList.remove("diagram-rendered");
  diagram.querySelector(".diagram-source")?.removeAttribute("data-no-find");
}

function flash(button: HTMLButtonElement, text: string): void {
  const original = "Copy";
  button.textContent = text;
  setTimeout(() => (button.textContent = original), 1500);
}
