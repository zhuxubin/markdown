import { describe, expect, it } from "vitest";
import { createSystemTheme, followSystemTheme, type MediaQuerySource } from "./theme";

/** A fake `matchMedia` for `(prefers-color-scheme: dark)` that the test can flip. */
function fakeMedia(dark: boolean) {
  const listeners = new Set<(e: { matches: boolean }) => void>();
  const query = {
    get matches() {
      return dark;
    },
    addEventListener: (_: "change", fn: (e: { matches: boolean }) => void) => void listeners.add(fn),
    removeEventListener: (_: "change", fn: (e: { matches: boolean }) => void) => void listeners.delete(fn),
  };
  const matchMedia: MediaQuerySource = (q) => {
    expect(q).toBe("(prefers-color-scheme: dark)");
    return query;
  };
  return {
    matchMedia,
    setDark(next: boolean) {
      dark = next;
      listeners.forEach((fn) => fn({ matches: next }));
    },
    listenerCount: () => listeners.size,
  };
}

describe("system theme", () => {
  it("reports light when the system is light", () => {
    expect(createSystemTheme(fakeMedia(false).matchMedia).current()).toBe("light");
  });

  it("reports dark when the system is dark", () => {
    expect(createSystemTheme(fakeMedia(true).matchMedia).current()).toBe("dark");
  });

  it("notifies subscribers when the system switches, and current() follows", () => {
    const media = fakeMedia(false);
    const theme = createSystemTheme(media.matchMedia);
    const seen: string[] = [];
    theme.onChange((t) => seen.push(t));

    media.setDark(true);
    media.setDark(false);

    expect(seen).toEqual(["dark", "light"]);
    expect(theme.current()).toBe("light");
  });

  it("stops notifying after unsubscribe", () => {
    const media = fakeMedia(false);
    const theme = createSystemTheme(media.matchMedia);
    const seen: string[] = [];
    const off = theme.onChange((t) => seen.push(t));

    off();
    media.setDark(true);

    expect(seen).toEqual([]);
    expect(media.listenerCount()).toBe(0);
  });

  it("following it sets <html data-theme> now and on each switch, and passes switches on", () => {
    const media = fakeMedia(true);
    const root = document.createElement("html");
    const passed: string[] = [];
    const stop = followSystemTheme(createSystemTheme(media.matchMedia), root, (t) => passed.push(t));

    expect(root.dataset.theme).toBe("dark");
    media.setDark(false);
    expect(root.dataset.theme).toBe("light");
    expect(passed).toEqual(["light"]);

    stop();
    media.setDark(true);
    expect(root.dataset.theme).toBe("light");
  });

  it("falls back to light when matchMedia is unavailable", () => {
    const theme = createSystemTheme(undefined);
    expect(theme.current()).toBe("light");
    expect(() => theme.onChange(() => {})()).not.toThrow();
  });
});
