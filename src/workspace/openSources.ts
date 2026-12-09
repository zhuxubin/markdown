import { isMyGo, onFileDrop } from "mygo-runtime";
import { events } from "../mygo";
import type { DropResult, Workspace } from "./workspace";

/**
 * Connects the native ways of opening files to the Workspace: files dropped
 * on the window, and files from Finder, the Dock or the command line (queued
 * in Go and announced with `open-requested`). Does nothing outside MyGo,
 * e.g. under `bun run dev:web`. Returns a function that disconnects.
 */
export function connectOpenSources(
  workspace: Workspace,
  onDropped: (result: DropResult) => void,
): () => void {
  if (!isMyGo()) return () => {};
  const report = (err: unknown) => console.error("could not open the Document", err);
  const offDrop = onFileDrop(({ paths }) => {
    workspace.openDropped(paths).then(onDropped, report);
  });
  const offOpen = events.openRequested.on(() => {
    workspace.openPending().catch(report);
  });
  // Files that arrived before the page loaded.
  workspace.openPending().catch(report);
  return () => {
    offDrop();
    offOpen();
  };
}
