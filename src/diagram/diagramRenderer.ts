/**
 * The Diagram renderer: finds the Diagram placeholders the render pipeline
 * emits (`.diagram > pre.diagram-source`), renders each one once it scrolls
 * into view, shows the error and source in place when a Diagram fails, adds a
 * copy-source button, and opens a zoomable viewer on click.
 *
 * Mermaid itself, visibility (IntersectionObserver) and the clipboard are
 * injected, so this runs under jsdom; `mermaidRender.ts` is the real adapter.
 */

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

const MIN_SCALE = 0.1;
const MAX_SCALE = 20;
const ZOOM_STEP = 1.25;

const clampScale = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

function viewerButton(className: string, text: string, title: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = text;
  button.title = title;
  return button;
}

/**
 * The zoom viewer: a full-window layer with a copy of the SVG. Wheel zooms
 * around the pointer, the −/+ buttons step the zoom around the centre, dragging
 * pans, the reset button restores the fit, Esc or a click on the backdrop closes
 * it.
 */
function openViewer(svg: SVGSVGElement): void {
  document.querySelector(".diagram-viewer")?.remove();

  const viewer = document.createElement("div");
  viewer.className = "diagram-viewer";
  const stage = document.createElement("div");
  stage.className = "diagram-viewer-stage";
  const copy = svg.cloneNode(true) as SVGSVGElement;
  // Mermaid caps the inline SVG with max-width; in the viewer it fills the window.
  copy.style.maxWidth = "none";
  copy.removeAttribute("width");
  copy.removeAttribute("height");
  stage.append(copy);

  const controls = document.createElement("div");
  controls.className = "diagram-viewer-controls";
  const zoomOut = viewerButton("diagram-viewer-zoom-out", "−", "Zoom out");
  const reset = viewerButton("diagram-viewer-reset", "Reset", "Reset zoom");
  const zoomIn = viewerButton("diagram-viewer-zoom-in", "+", "Zoom in");
  controls.append(zoomOut, reset, zoomIn);
  viewer.append(stage, controls);

  let scale = 1;
  let x = 0;
  let y = 0;
  const apply = () => (stage.style.transform = `translate(${x}px, ${y}px) scale(${scale})`);
  apply();

  // The stage scales around its centre, so stepping the scale alone zooms about
  // the middle of the window.
  const step = (factor: number) => {
    scale = clampScale(scale * factor);
    apply();
  };
  zoomIn.addEventListener("click", (event) => {
    event.stopPropagation();
    step(ZOOM_STEP);
  });
  zoomOut.addEventListener("click", (event) => {
    event.stopPropagation();
    step(1 / ZOOM_STEP);
  });

  viewer.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      const next = clampScale(scale * Math.exp(-event.deltaY * 0.002));
      // Keep the point under the pointer fixed; the stage scales around its centre.
      const rect = viewer.getBoundingClientRect();
      const px = event.clientX - rect.left - rect.width / 2 - x;
      const py = event.clientY - rect.top - rect.height / 2 - y;
      x -= px * (next / scale - 1);
      y -= py * (next / scale - 1);
      scale = next;
      apply();
    },
    { passive: false },
  );

  let drag: { startX: number; startY: number; x: number; y: number } | null = null;
  let dragged = false;
  viewer.addEventListener("pointerdown", (event) => {
    // The control bar is a group of buttons, not a grab handle.
    if (controls.contains(event.target as Node)) return;
    drag = { startX: event.clientX, startY: event.clientY, x, y };
    dragged = false;
    viewer.setPointerCapture?.(event.pointerId);
    viewer.classList.add("dragging");
  });
  viewer.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 3) dragged = true;
    x = drag.x + dx;
    y = drag.y + dy;
    apply();
  });
  const endDrag = () => {
    drag = null;
    viewer.classList.remove("dragging");
  };
  viewer.addEventListener("pointerup", endDrag);
  viewer.addEventListener("pointercancel", endDrag);

  reset.addEventListener("click", (event) => {
    event.stopPropagation();
    scale = 1;
    x = 0;
    y = 0;
    apply();
  });

  const close = () => {
    viewer.remove();
    document.removeEventListener("keydown", onKey);
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") close();
  };
  viewer.addEventListener("click", (event) => {
    // Anything outside the drawing itself counts as the backdrop.
    if (!dragged && !copy.contains(event.target as Node)) close();
  });
  document.addEventListener("keydown", onKey);
  document.body.append(viewer);
}
