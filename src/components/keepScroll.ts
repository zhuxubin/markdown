/**
 * Keeps a scroll container at a saved position across re-renders.
 *
 * `restore(top)` scrolls to `top` (the end, if the content is now shorter) and
 * keeps doing so while the content's height settles: Diagrams render lazily
 * and change height after the HTML is in place. It stops at the first sign of
 * the user scrolling, or after `settleMs`. While restoring, scroll events are
 * not reported to `onScroll`, so a position clamped by not-yet-rendered
 * content is not saved.
 */
export function keepScroll(
  container: HTMLElement,
  onScroll: (top: number) => void,
  settleMs = 2000,
): { restore(top: number): void; dispose(): void } {
  let stop: (() => void) | undefined;

  const scrolled = () => {
    if (!stop) onScroll(container.scrollTop);
  };
  const userScrolls = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
  const interrupt = () => stop?.();
  container.addEventListener("scroll", scrolled, { passive: true });
  // On the window, so an Outline click or a key press anywhere also counts.
  for (const type of userScrolls) window.addEventListener(type, interrupt, { passive: true });

  function apply(top: number) {
    container.scrollTop = Math.min(top, container.scrollHeight - container.clientHeight);
  }

  return {
    restore(top) {
      stop?.();
      apply(top);
      const resized = new ResizeObserver(() => apply(top));
      for (const child of container.children) resized.observe(child);
      const timer = setTimeout(() => stop?.(), settleMs);
      stop = () => {
        resized.disconnect();
        clearTimeout(timer);
        stop = undefined;
      };
    },
    dispose() {
      stop?.();
      container.removeEventListener("scroll", scrolled);
      for (const type of userScrolls) window.removeEventListener(type, interrupt);
    },
  };
}
