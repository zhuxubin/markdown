import type { DocumentSession, Workspace } from "./workspace";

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

/** What the Session needs from the Go service. */
export interface SessionBackend {
  /** The saved Session; an empty one if none was saved. */
  loadSession(): Promise<Session>;
  saveSession(session: Session): Promise<void>;
}

/** A started Session: the restored layout, which the panes change in place. */
export interface SessionHandle {
  /** The pane widths; call `changed()` after changing them. */
  layout: Layout;
  /** Something the Workspace does not announce changed (the layout, a scroll position); schedules a save. */
  changed(): void;
  /** The Session as it would be saved now. */
  snapshot(): Session;
}

/**
 * Restores the saved Session into `workspace` and keeps saving it, throttled,
 * as the Document List, the Active Document, the scroll positions or the
 * pane widths change. With a null backend (`bun run dev:web`) nothing is
 * restored or saved.
 */
export async function startSession(workspace: Workspace, backend: SessionBackend | null): Promise<SessionHandle> {
  const saved = backend
    ? await backend.loadSession().catch((err: unknown) => {
        console.error("could not load the Session", err);
        return null;
      })
    : null;
  if (saved) {
    await workspace.restoreSession(saved).catch((err: unknown) => {
      console.error("could not restore the Session", err);
    });
  }
  const layout = layoutOf(saved ?? {});
  const snapshot = (): Session => ({ ...workspace.exportSession(), ...layout });
  if (!backend) return { layout, changed: () => {}, snapshot };
  const saver = sessionSaver(snapshot, (s) => backend.saveSession(s));
  workspace.subscribe(() => saver.changed());
  return { layout, changed: () => saver.changed(), snapshot };
}
