import { isMyGo } from "mygo-runtime";
import { events } from "../mygo";
import type { Workspace } from "./workspace";

/**
 * Passes the menu bar's commands to the Workspace: File > Save saves the
 * Active Document, and Go asks the page about unsaved edits before a quit or
 * a window close. Does nothing outside MyGo, e.g. under `bun run dev:web`.
 * Returns a function that disconnects.
 */
export function connectMenuEvents(workspace: Workspace): () => void {
  if (!isMyGo()) return () => {};
  const offSave = events.saveRequested.on(() => {
    const path = workspace.state.activeDocument?.path;
    if (path) workspace.save(path).catch((err: unknown) => console.error("could not save the Document", err));
  });
  const offQuit = events.confirmQuit.on(() => workspace.requestQuit());
  return () => {
    offSave();
    offQuit();
  };
}
