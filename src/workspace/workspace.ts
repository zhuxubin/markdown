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
  /** Says, for each path in order, whether it exists and whether it is a folder. */
  statPaths(paths: string[]): Promise<{ path: string; exists: boolean; isDir: boolean }[]>;
  /** Returns and clears the paths queued from Finder, the Dock or the command line. */
  takePendingOpens(): Promise<string[]>;
}

/** What happened to a drop that the user should be told about. */
export interface DropResult {
  /** How many dropped paths were folders, which are not supported. */
  folders: number;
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
  /** Makes the open Document at `path` the Active Document. */
  activate(path: string): void;
  /**
   * Removes the Document at `path` from the Document List. If it was the
   * Active Document, the one after it (or else before it) becomes active.
   */
  close(path: string): void;
  /**
   * The name to show for the open Document at `path`: its file name, plus
   * as many parent folders as it takes to tell it apart from other open
   * Documents with the same file name (`README.md — a`).
   */
  displayName(path: string): string;
  /**
   * Opens the dropped paths that are Markdown files (`.md`, `.markdown`).
   * Other files are ignored; folders are counted so the caller can say they
   * are not supported.
   */
  openDropped(paths: string[]): Promise<DropResult>;
  /**
   * Follows a link to the local Markdown file at `path`: opens it (or, if
   * it is open, switches to it) as the Active Document. Resolves to false,
   * and changes nothing, when there is no such file.
   */
  openLinked(path: string): Promise<boolean>;
  /** Opens the paths queued from Finder, the Dock or the command line. */
  openPending(): Promise<void>;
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
    const isOpen = (path: string) => state.documents.some((doc) => doc.path === path);
    const toRead = [...new Set(paths)].filter((path) => !isOpen(path));
    const read = await Promise.all(toRead.map((path) => backend.readDoc(path)));
    const documents = [...state.documents];
    for (const doc of read) {
      if (!documents.some((d) => d.path === doc.path)) {
        documents.push({ path: doc.path, name: fileName(doc.path), content: doc.content });
      }
    }
    const last = paths[paths.length - 1];
    setState({
      documents,
      activeDocument: documents.find((doc) => doc.path === last) ?? state.activeDocument,
    });
  }

  return {
    get state() {
      return state;
    },
    open,
    activate(path) {
      const doc = state.documents.find((d) => d.path === path);
      if (doc && doc !== state.activeDocument) setState({ ...state, activeDocument: doc });
    },
    close(path) {
      const index = state.documents.findIndex((d) => d.path === path);
      if (index < 0) return;
      const documents = state.documents.filter((_, i) => i !== index);
      const activeDocument =
        state.activeDocument?.path === path
          ? (documents[index] ?? documents[index - 1] ?? null)
          : state.activeDocument;
      setState({ documents, activeDocument });
    },
    displayName(path) {
      return displayName(path, state.documents.map((d) => d.path));
    },
    async openDropped(paths) {
      const stats = await backend.statPaths(paths);
      await open(stats.filter((s) => s.exists && !s.isDir && isMarkdown(s.path)).map((s) => s.path));
      return { folders: stats.filter((s) => s.isDir).length };
    },
    async openLinked(path) {
      if (!state.documents.some((d) => d.path === path)) {
        const [stat] = await backend.statPaths([path]);
        if (!stat?.exists || stat.isDir) return false;
      }
      try {
        await open([path]);
      } catch {
        return false; // removed between the check and the read
      }
      return state.activeDocument?.path === path;
    },
    async openPending() {
      await open(await backend.takePendingOpens());
    },
    async openFromDialog() {
      await open(await backend.pickFiles());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function isMarkdown(path: string): boolean {
  return /\.(md|markdown)$/i.test(path);
}

function fileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

function displayName(path: string, openPaths: string[]): string {
  const name = fileName(path);
  const folders = (p: string) => p.split("/").slice(0, -1).filter(Boolean);
  const own = folders(path);
  const others = openPaths
    .filter((p) => p !== path && fileName(p) === name)
    .map(folders);
  if (others.length === 0) return name;
  // Climb from the parent folder until no other same-named Document shares the suffix.
  const suffix = (dirs: string[], depth: number) => dirs.slice(-depth).join("/");
  for (let depth = 1; depth <= own.length; depth++) {
    const mine = suffix(own, depth);
    if (others.every((dirs) => suffix(dirs, depth) !== mine)) return `${name} — ${mine}`;
  }
  return own.length > 0 ? `${name} — ${own.join("/")}` : name;
}
