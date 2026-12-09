import { isMyGo, onFileDrop } from "mygo-runtime";
import { events } from "../mygo";
import type { Workspace } from "./workspace";

/**
 * Connects the native ways of opening files to the Workspace: files dropped
 * on the window, files from Finder or File Explorer, the Dock or the command
 * line (queued in Go and announced with `open-requested`), and File > Open…
 * in the menu bar
 * (`open-dialog-requested`), which shows the open dialog. A dropped folder
 * shows the Workspace's notice. Does nothing outside MyGo, e.g. under
 * `bun run dev:web`. Returns a function that disconnects.
 */
export function connectOpenSources(workspace: Workspace): () => void {
  if (!isMyGo()) return () => {};
  const report = (err: unknown) => console.error("could not open the Document", err);
  const offDrop = onFileDrop(({ paths }) => {
    workspace.openDropped(paths).catch(report);
  });
  const offOpen = events.openRequested.on(() => {
    workspace.openPending().catch(report);
  });
  const offMenu = events.openDialogRequested.on(() => {
    workspace.openFromDialog().catch(report);
  });
  // Files that arrived before the page loaded.
  workspace.openPending().catch(report);
  return () => {
    offDrop();
    offOpen();
    offMenu();
  };
}
