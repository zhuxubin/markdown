import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keepScroll } from "./keepScroll";

/**
 * jsdom has no layout: this fakes a scroll container whose content height the
 * test sets, which clamps scrollTop the way a browser does, and fires the
 * ResizeObserver callbacks when the content's height changes.
 */
function fakePage(contentHeight: number, viewHeight = 100) {
  const resized = new Set<() => void>();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      private cb: () => void;
      constructor(cb: () => void) {
        this.cb = cb;
      }
      observe() {
        resized.add(this.cb);
      }
      disconnect() {
        resized.delete(this.cb);
      }
    },
  );
  const container = document.createElement("div");
  container.append(document.createElement("article"));
  document.body.replaceChildren(container);
  let height = contentHeight;
  let top = 0;
  Object.defineProperties(container, {
    scrollHeight: { get: () => height },
    clientHeight: { get: () => viewHeight },
    scrollTop: {
      get: () => top,
      set: (v: number) => {
        top = Math.max(0, Math.min(v, height - viewHeight));
        container.dispatchEvent(new Event("scroll"));
      },
    },
  });
  container.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
  return {
    container,
    /** The content's height changes, as when a Diagram draws. */
    grow(to: number) {
      height = to;
      top = Math.min(top, height - viewHeight); // the browser clamps
      resized.forEach((cb) => cb());
    },
    /** A heading `offset` px from the top of the content. */
    heading(offset: () => number) {
      const h = document.createElement("h2");
      h.getBoundingClientRect = () => ({ top: offset() - top }) as DOMRect;
      return h;
    },
    userScrollsTo(v: number) {
      window.dispatchEvent(new Event("wheel"));
      container.scrollTop = v;
    },
  };
}

describe("keepScroll", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("restores a saved position once the content has grown back to reach it", () => {
    const page = fakePage(300);
    const scroller = keepScroll(page.container, () => {});

    scroller.restore(800);
    expect(page.container.scrollTop).toBe(200); // clamped for now
    page.grow(1200);

    expect(page.container.scrollTop).toBe(800);
  });

  it("never reports a clamped position while a restore is pending", () => {
    const page = fakePage(300);
    const reported: number[] = [];
    const scroller = keepScroll(page.container, (top) => reported.push(top));

    scroller.restore(800);
    page.grow(500);

    expect(reported).toEqual([]);
  });

  it("stops restoring at the user's first scroll, and reports from then on", () => {
    const page = fakePage(300);
    const reported: number[] = [];
    const scroller = keepScroll(page.container, (top) => reported.push(top));
    scroller.restore(800);

    page.userScrollsTo(50);
    page.grow(1200);

    expect(page.container.scrollTop).toBe(50);
    expect(reported).toEqual([50]);
    expect(scroller.settling).toBe(false);
  });

  it("stops restoring after the settle time", () => {
    const page = fakePage(300);
    const scroller = keepScroll(page.container, () => {}, 2000);
    scroller.restore(800);

    vi.advanceTimersByTime(2000);
    page.grow(1200);

    expect(scroller.settling).toBe(false);
    expect(page.container.scrollTop).toBe(200);
  });

  it("keeps a pinned heading at the top while the content above it grows", () => {
    const page = fakePage(2000);
    let headingAt = 600;
    const heading = page.heading(() => headingAt);
    const scroller = keepScroll(page.container, () => {});

    scroller.pin(() => heading);
    expect(page.container.scrollTop).toBe(600);
    headingAt = 900; // a Diagram above it drew
    page.grow(2300);

    expect(page.container.scrollTop).toBe(900);
  });

  it("reports where the pinned heading ended up once it settles", () => {
    const page = fakePage(2000);
    const heading = page.heading(() => 600);
    const reported: number[] = [];
    const scroller = keepScroll(page.container, (top) => reported.push(top), 2000);

    scroller.pin(() => heading);
    vi.advanceTimersByTime(2000);

    expect(reported).toEqual([600]);
  });

  it("finds the pinned heading again after a re-render replaced it", () => {
    const page = fakePage(2000);
    let heading = page.heading(() => 600);
    const scroller = keepScroll(page.container, () => {});
    scroller.pin(() => heading);

    heading = page.heading(() => 750);
    scroller.reapply();

    expect(page.container.scrollTop).toBe(750);
  });
});
