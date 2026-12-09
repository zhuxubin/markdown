import type { DocumentSession } from "./workspace";

/** The pane widths saved in the Session. The window size is restored by Go. */
export interface Layout {
  sidebarWidth: number;
  outlineWidth: number;
  outlineHidden: boolean;
}

/** The Session as the Go service stores it (see session.go). */
export type Session = DocumentSession & Layout;

export const defaultLayout: Layout = { sidebarWidth: 220, outlineWidth: 240, outlineHidden: false };

/** The layout saved in `session`, with defaults for widths it does not have (0). */
export function layoutOf(session: Partial<Layout>): Layout {
  return {
    sidebarWidth: session.sidebarWidth || defaultLayout.sidebarWidth,
    outlineWidth: session.outlineWidth || defaultLayout.outlineWidth,
    outlineHidden: session.outlineHidden ?? false,
  };
}

/**
 * Saves the Session at most once per `intervalMs`: `changed()` schedules a
 * save of `snapshot()` at the end of the interval, and `flush()` saves now.
 * A Session equal to the last one saved is not saved again.
 */
export function sessionSaver(
  snapshot: () => Session,
  save: (session: Session) => Promise<void>,
  intervalMs = 1000,
): { changed(): void; flush(): Promise<void>; dispose(): void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastSaved = "";

  async function flush() {
    clearTimeout(timer);
    timer = undefined;
    const session = snapshot();
    const json = JSON.stringify(session);
    if (json === lastSaved) return;
    try {
      await save(session);
      lastSaved = json;
    } catch (err) {
      console.error("could not save the Session", err);
    }
  }

  return {
    changed() {
      timer ??= setTimeout(() => void flush(), intervalMs);
    },
    flush,
    dispose() {
      clearTimeout(timer);
      timer = undefined;
    },
  };
}
