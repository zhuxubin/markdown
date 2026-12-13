/**
 * The zoom viewer: a full-window layer that shows a copy of a Diagram's SVG or
 * a Document's image. Wheel zooms around the pointer, the −/+ buttons step the
 * zoom around the centre, dragging pans, the reset button restores the fit, and
 * Esc or a click on the backdrop closes it.
 *
 * It lives here rather than with the Diagram renderer so images open in the
 * same viewer.
 */

const MIN_SCALE = 0.1;
const MAX_SCALE = 20;
const ZOOM_STEP = 1.25;

const clampScale = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

/** What the viewer shows: a rendered Diagram or an image. */
export type Zoomable = SVGSVGElement | HTMLImageElement;

function viewerButton(className: string, text: string, title: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = text;
  button.title = title;
  return button;
}

export function openViewer(content: Zoomable): void {
  document.querySelector(".zoom-viewer")?.remove();

  const viewer = document.createElement("div");
  viewer.className = "zoom-viewer";
  const stage = document.createElement("div");
  stage.className = "zoom-viewer-stage";
  const copy = content.cloneNode(true) as Zoomable;
  if (copy.tagName.toLowerCase() === "svg") {
    // Mermaid caps the inline SVG with max-width; in the viewer it fills the window.
    copy.style.maxWidth = "none";
    copy.removeAttribute("width");
    copy.removeAttribute("height");
  } else {
    // CSS fits the image to the stage; a native image drag would fight the pan.
    (copy as HTMLImageElement).draggable = false;
  }
  stage.append(copy);

  const controls = document.createElement("div");
  controls.className = "zoom-viewer-controls";
  const zoomOut = viewerButton("zoom-viewer-zoom-out", "−", "Zoom out");
  const reset = viewerButton("zoom-viewer-reset", "Reset", "Reset zoom");
  const zoomIn = viewerButton("zoom-viewer-zoom-in", "+", "Zoom in");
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

/**
 * Opens the zoom viewer when an image under `root` is clicked: the rendered
 * Markdown shows images at the column's width, so a click shows one whole.
 * Returns a detach function.
 */
export function attachImageZoom(root: HTMLElement): () => void {
  const onClick = (event: MouseEvent) => {
    const target = event.target instanceof Element ? event.target : null;
    const image = target?.closest("img");
    if (!image || !root.contains(image)) return;
    // The image may sit in a link; enlarging it beats leaving the Document.
    event.preventDefault();
    openViewer(image as HTMLImageElement);
  };
  root.addEventListener("click", onClick);
  return () => root.removeEventListener("click", onClick);
}
