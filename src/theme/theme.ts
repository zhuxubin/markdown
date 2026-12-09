/**
 * The app theme, following the system's light/dark setting live.
 * `matchMedia` is injected so this runs under jsdom; `systemTheme` is the real one.
 */

export type Theme = "light" | "dark";

/** The slice of a `MediaQueryList` this module uses. */
export interface MediaQuery {
  readonly matches: boolean;
  addEventListener(type: "change", listener: (e: { matches: boolean }) => void): void;
  removeEventListener(type: "change", listener: (e: { matches: boolean }) => void): void;
}

export type MediaQuerySource = (query: string) => MediaQuery;

export interface SystemTheme {
  current(): Theme;
  /** Calls `listener` with the new theme each time the system switches. Returns an unsubscribe function. */
  onChange(listener: (theme: Theme) => void): () => void;
}

const DARK_QUERY = "(prefers-color-scheme: dark)";

export function createSystemTheme(matchMedia: MediaQuerySource | undefined): SystemTheme {
  const query = matchMedia?.(DARK_QUERY);
  const toTheme = (dark: boolean): Theme => (dark ? "dark" : "light");
  return {
    current: () => toTheme(query?.matches ?? false),
    onChange(listener) {
      if (!query) return () => {};
      const handler = (e: { matches: boolean }) => listener(toTheme(e.matches));
      query.addEventListener("change", handler);
      return () => query.removeEventListener("change", handler);
    },
  };
}

/** The system theme of this window. */
export const systemTheme = createSystemTheme(
  typeof window !== "undefined" && window.matchMedia ? (q) => window.matchMedia(q) : undefined,
);

/** Keeps `<html data-theme>` and `setTheme` (e.g. the Diagram renderer) in step with the system. */
export function followSystemTheme(
  theme: SystemTheme,
  root: HTMLElement,
  onTheme: (theme: Theme) => void,
): () => void {
  const apply = (t: Theme) => {
    root.dataset.theme = t;
  };
  apply(theme.current());
  return theme.onChange((t) => {
    apply(t);
    onTheme(t);
  });
}
