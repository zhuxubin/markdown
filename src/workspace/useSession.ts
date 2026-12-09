import { isMyGo } from "mygo-runtime";
import { inject, reactive, watch, type App, type InjectionKey } from "vue";
import { Docs } from "../mygo";
import { layoutOf, sessionSaver, type Layout, type Session } from "./session";
import type { Workspace } from "./workspace";

/** The restored layout, kept up to date by the panes; reported scrolls go to the Session too. */
export interface SessionHandle {
  layout: Layout;
  /** A scroll position changed in the Workspace; it does not notify subscribers. */
  scrolled(): void;
}

const key: InjectionKey<SessionHandle> = Symbol("session");

declare global {
  interface Window {
    /** The current Session, pulled by Go on quit (`pageSession` in session.go). */
    currentSession?: () => Session;
  }
}

/**
 * Restores the saved Session into `workspace` and keeps saving it, throttled,
 * as the Document List, the Active Document, the scroll positions or the
 * pane widths change. Go asks the page for a final copy on quit. Outside
 * MyGo (`bun run dev:web`) nothing is saved or restored.
 */
export async function startSession(workspace: Workspace) {
  const saved = isMyGo()
    ? await Docs.loadSession().catch((err: unknown) => {
        console.error("could not load the Session", err);
        return null;
      })
    : null;
  if (saved) {
    await workspace.restoreSession(saved).catch((err: unknown) => {
      console.error("could not restore the Session", err);
    });
  }
  const layout = reactive(layoutOf(saved ?? {}));
  const snapshot = (): Session => ({ ...workspace.exportSession(), ...layout });
  const saver = sessionSaver(snapshot, (s) => Docs.saveSession(s));
  const handle: SessionHandle = { layout, scrolled: () => {} };
  if (isMyGo()) {
    window.currentSession = snapshot;
    workspace.subscribe(() => saver.changed());
    watch(layout, () => saver.changed());
    handle.scrolled = () => saver.changed();
  }
  return { install: (app: App) => app.provide(key, handle) };
}

/** Gives a component the Session's layout and scroll hook (from `startSession`). */
export function useSession(): SessionHandle {
  const session = inject(key);
  if (!session) throw new Error("useSession() needs startSession()");
  return session;
}
