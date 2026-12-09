import { inject, onScopeDispose, shallowRef, type App, type InjectionKey } from "vue";
import type { Workspace, WorkspaceState } from "./workspace";

const key: InjectionKey<Workspace> = Symbol("workspace");

/** A Vue plugin that makes `workspace` available to `useWorkspace`. */
export function provideWorkspace(workspace: Workspace) {
  return { install: (app: App) => app.provide(key, workspace) };
}

/** Gives a component the Workspace and a reactive copy of its state. */
export function useWorkspace() {
  const workspace = inject(key);
  if (!workspace) throw new Error("useWorkspace() needs provideWorkspace()");
  const state = shallowRef<WorkspaceState>(workspace.state);
  onScopeDispose(workspace.subscribe((next) => (state.value = next)));
  return { workspace, state };
}
