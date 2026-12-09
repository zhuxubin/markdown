/**
 * Keeps a scroll container at a position across re-renders.
 *
 * The position is pinned: either a pixel offset (`restore`, a saved scroll
 * position; the end, if the content is shorter for now) or an element
 * (`pin`, a heading scrolled to from a link, kept at the top). The pin is
 * re-applied while the content's height settles: Diagrams render lazily and
 * change height after the HTML is in place. It stops at the first sign of
 * the user scrolling, or after `settleMs`.
 *
 * While pinned, scroll events are not reported to `onScroll`, so a position
 * clamped by not-yet-rendered content is never saved. An element pin that
 * settles reports where the element ended up.
 */
export interface Scroller {
  /** Pins to `top` px. */
  restore(top: number): void;
  /** Pins `target()` to the top; it is looked up each time, so it survives a re-render. */
  pin(target: () => HTMLElement | null): void;
  /** The content was re-rendered: applies the current pin again and follows the new content's size. */
  reapply(): void;
  /** True while a pin is being held. */
  readonly settling: boolean;
  dispose(): void;
}

type Pin = { top: number } | { target: () => HTMLElement | null };

export function keepScroll(container: HTMLElement, onScroll: (top: number) => void, settleMs = 2000): Scroller {
  let pinned: Pin | undefined;
  let resized: ResizeObserver | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const scrolled = () => {
    if (!pinned) onScroll(container.scrollTop);
  };
  const userScrolls = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
  const interrupt = () => release(false);
  container.addEventListener("scroll", scrolled, { passive: true });
  // On the window, so an Outline click or a key press anywhere also counts.
  for (const type of userScrolls) window.addEventListener(type, interrupt, { passive: true });

  function apply() {
    if (!pinned) return;
    let top: number;
    if ("top" in pinned) top = pinned.top;
    else {
      const el = pinned.target();
      if (!el) return;
      top = el.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
    }
    container.scrollTop = Math.min(top, container.scrollHeight - container.clientHeight);
  }

  function observe() {
    resized?.disconnect();
    resized = new ResizeObserver(apply);
    for (const child of container.children) resized.observe(child);
  }

  function release(settled: boolean) {
    if (!pinned) return;
    const wasElement = !("top" in pinned);
    pinned = undefined;
    resized?.disconnect();
    resized = undefined;
    clearTimeout(timer);
    // A pixel pin may still be clamped, so only an element pin reports.
    if (settled && wasElement) onScroll(container.scrollTop);
  }

  function hold(pin: Pin) {
    release(false);
    pinned = pin; // before scrolling, so the clamped scroll is not reported
    apply();
    observe();
    timer = setTimeout(() => release(true), settleMs);
  }

  return {
    restore: (top) => hold({ top }),
    pin: (target) => hold({ target }),
    reapply() {
      if (!pinned) return;
      apply();
      observe();
    },
    get settling() {
      return pinned !== undefined;
    },
    dispose() {
      release(false);
      container.removeEventListener("scroll", scrolled);
      for (const type of userScrolls) window.removeEventListener(type, interrupt);
    },
  };
}
