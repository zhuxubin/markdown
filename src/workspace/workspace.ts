/**
 * The Workspace holds the Document List and the Active Document. It is plain
 * TypeScript: the Go service comes in as a Backend, so tests can pass a fake.
 * Vue components read `state` and call the operations; they never change
 * state themselves.
 */

/** What the Workspace needs from the Go service. */
export interface Backend {
  /** Shows the open dialog. Resolves to the chosen paths, empty if canceled. */
  pickFiles(): Promise<string[]>;
  readDoc(path: string): Promise<{ path: string; content: string }>;
}

/** An open Document, identified by its absolute path. */
export interface Document {
  path: string;
  /** The file name shown to the user. */
  name: string;
  content: string;
}

export interface WorkspaceState {
  /** The Document List, in the order the Documents were opened. */
  readonly documents: readonly Document[];
  readonly activeDocument: Document | null;
}

export interface Workspace {
  readonly state: WorkspaceState;
  /** Opens the Documents at `paths`; the last one becomes the Active Document. */
  open(paths: string[]): Promise<void>;
  /** Asks the user for files with the open dialog, then opens them. */
  openFromDialog(): Promise<void>;
  /** Calls `listener` with the new state after every change. Returns an unsubscribe function. */
  subscribe(listener: (state: WorkspaceState) => void): () => void;
}

export function createWorkspace(backend: Backend): Workspace {
  let state: WorkspaceState = { documents: [], activeDocument: null };
  const listeners = new Set<(state: WorkspaceState) => void>();

  function setState(next: WorkspaceState) {
    state = next;
    for (const listener of listeners) listener(state);
  }

  async function open(paths: string[]) {
    if (paths.length === 0) return;
    const opened = await Promise.all(
      paths.map(async (path) => {
        const doc = await backend.readDoc(path);
        return { path: doc.path, name: fileName(doc.path), content: doc.content };
      }),
    );
    setState({
      documents: [...state.documents, ...opened],
      activeDocument: opened[opened.length - 1] ?? state.activeDocument,
    });
  }

  return {
    get state() {
      return state;
    },
    open,
    async openFromDialog() {
      await open(await backend.pickFiles());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function fileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}
