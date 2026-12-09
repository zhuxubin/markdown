import { inject, onScopeDispose, reactive, shallowRef, watch, type App, type InjectionKey } from "vue";
import type { Layout, SessionHandle } from "./session";
import type { Workspace, WorkspaceState } from "./workspace";

/** What components get: the Workspace and the Session's reactive layout. */
interface Provided {
  workspace: Workspace;
  /** The pane widths, saved in the Session as the panes change them. */
  layout: Layout;
  /** A scroll position changed in the Workspace (it does not notify subscribers); saves the Session. */
  scrolled(): void;
}

const key: InjectionKey<Provided> = Symbol("workspace");

/**
 * A Vue plugin that makes `workspace` and the started `session` available
 * to `useWorkspace`. The layout becomes reactive, and the Session is saved
 * whenever it changes.
 */
export function provideWorkspace(workspace: Workspace, session: SessionHandle) {
  const layout = reactive(session.layout);
  return {
    install(app: App) {
      watch(layout, () => session.changed());
      app.provide(key, { workspace, layout, scrolled: () => session.changed() });
    },
  };
}

/** Gives a component the Workspace, a reactive copy of its state, and the Session's layout. */
export function useWorkspace() {
  const provided = inject(key);
  if (!provided) throw new Error("useWorkspace() needs provideWorkspace()");
  const { workspace } = provided;
  const state = shallowRef<WorkspaceState>(workspace.state);
  onScopeDispose(workspace.subscribe((next) => (state.value = next)));
  return { ...provided, state };
}
