import { isMyGo } from "mygo-runtime";
import { events } from "../mygo";
import type { Workspace } from "./workspace";

/**
 * Passes what the Go service sees happen to the open Documents' files
 * (`doc-file` events) to the Workspace. Does nothing outside MyGo, e.g. under
 * `bun run dev:web`. Returns a function that disconnects.
 */
export function connectFileEvents(workspace: Workspace): () => void {
  if (!isMyGo()) return () => {};
  const report = (err: unknown) => console.error("could not refresh the Document", err);
  return events.docFile.on(({ path, kind }) => {
    if (kind === "changed") workspace.fileChanged(path).catch(report);
    else if (kind === "missing") workspace.markMissing(path);
    else workspace.markRestored(path).catch(report);
  });
}
