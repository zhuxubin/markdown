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
  /**
   * Follows the files of the open Documents, replacing the previous list. The
   * caller reports what happens to them with `fileChanged`, `markMissing`
   * and `markRestored`.
   */
  watchDocs(paths: string[]): Promise<void>;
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
  /** True for a Missing Document: its path no longer exists on disk. */
  missing: boolean;
}

/**
 * The part of a Session the Workspace holds: the Document List in order,
 * each Document's scroll position, and the Active Document's path ("" for
 * none).
 */
export interface DocumentSession {
  documents: { path: string; scroll: number }[];
  active: string;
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
  /**
   * Makes the open Document at `path` the Active Document. If its file
   * changed while it was not active, it is read again; the promise settles
   * once that is done.
   */
  activate(path: string): Promise<void>;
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
  /**
   * The file of the open Document at `path` was written. The Active Document
   * is read again now; any other one when it next becomes active.
   */
  fileChanged(path: string): Promise<void>;
  /** The file of the open Document at `path` is gone: it becomes a Missing Document. */
  markMissing(path: string): void;
  /** The file of a Missing Document is back: it becomes a normal Document again and is read again. */
  markRestored(path: string): Promise<void>;
  /** Records how far the open Document at `path` is scrolled, in pixels. */
  setScroll(path: string, top: number): void;
  /** How far the open Document at `path` was last scrolled; 0 if never. */
  scrollOf(path: string): number;
  /** The Document List, the Active Document and the scroll positions, to save as the Session. */
  exportSession(): DocumentSession;
  /**
   * Replaces the Document List with the one in `session`, in its order, with
   * its scroll positions and Active Document (the first Document if the saved
   * one is not in the list). A Document whose file cannot be read stays in
   * its place as a Missing Document.
   */
  restoreSession(session: DocumentSession): Promise<void>;
  /** Calls `listener` with the new state after every change. Returns an unsubscribe function. */
  subscribe(listener: (state: WorkspaceState) => void): () => void;
}

export function createWorkspace(backend: Backend): Workspace {
  let state: WorkspaceState = { documents: [], activeDocument: null };
  const listeners = new Set<(state: WorkspaceState) => void>();
  /** Open Documents whose file changed since their content was read. */
  const stale = new Set<string>();
  const scroll = new Map<string, number>();
  let watched: string[] = [];

  function setState(next: WorkspaceState) {
    state = next;
    const paths = next.documents.map((d) => d.path);
    if (paths.length !== watched.length || paths.some((p, i) => p !== watched[i])) {
      watched = paths;
      backend.watchDocs(paths).catch((err: unknown) => {
        console.error("could not watch the open Documents", err);
      });
    }
    for (const listener of listeners) listener(state);
  }

  function find(path: string): Document | undefined {
    return state.documents.find((d) => d.path === path);
  }

  /** Replaces the open Document at `path` with a changed copy, in the list and as the Active Document. */
  function update(path: string, change: Partial<Document>) {
    const old = find(path);
    if (!old) return;
    const doc = { ...old, ...change };
    setState({
      documents: state.documents.map((d) => (d === old ? doc : d)),
      activeDocument: state.activeDocument === old ? doc : state.activeDocument,
    });
  }

  /** Reads the file of the open Document at `path` again. A failed read leaves it as it was. */
  async function reread(path: string) {
    stale.delete(path);
    let content: string;
    try {
      ({ content } = await backend.readDoc(path));
    } catch {
      // Gone again, or unreadable; the watch reports it if it is missing.
      return;
    }
    update(path, { content, missing: false });
  }

  /** Reads the Document at `path` now if it is active, else when it next becomes active. */
  async function refresh(path: string) {
    if (state.activeDocument?.path === path) await reread(path);
    else stale.add(path);
  }

  async function open(paths: string[]) {
    if (paths.length === 0) return;
    const isOpen = (path: string) => state.documents.some((doc) => doc.path === path);
    const toRead = [...new Set(paths)].filter((path) => !isOpen(path));
    const read = await Promise.all(toRead.map((path) => backend.readDoc(path)));
    const documents = [...state.documents];
    for (const doc of read) {
      if (!documents.some((d) => d.path === doc.path)) {
        documents.push({
          path: doc.path,
          name: fileName(doc.path),
          content: doc.content,
          missing: false,
        });
      }
    }
    const last = paths[paths.length - 1]!;
    setState({
      documents,
      activeDocument: documents.find((doc) => doc.path === last) ?? state.activeDocument,
    });
    if (stale.has(last) && state.activeDocument?.path === last) await reread(last);
  }

  return {
    get state() {
      return state;
    },
    open,
    async activate(path) {
      const doc = find(path);
      if (!doc) return;
      if (doc !== state.activeDocument) setState({ ...state, activeDocument: doc });
      if (stale.has(path)) await reread(path);
    },
    close(path) {
      const index = state.documents.findIndex((d) => d.path === path);
      if (index < 0) return;
      stale.delete(path);
      scroll.delete(path);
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
    async fileChanged(path) {
      if (find(path)) await refresh(path);
    },
    markMissing(path) {
      if (find(path) && !find(path)!.missing) update(path, { missing: true });
    },
    async markRestored(path) {
      if (!find(path)) return;
      update(path, { missing: false });
      await refresh(path);
    },
    setScroll(path, top) {
      if (find(path)) scroll.set(path, top);
    },
    scrollOf(path) {
      return scroll.get(path) ?? 0;
    },
    exportSession() {
      return {
        documents: state.documents.map((d) => ({ path: d.path, scroll: scroll.get(d.path) ?? 0 })),
        active: state.activeDocument?.path ?? "",
      };
    },
    async restoreSession(session) {
      const saved = session.documents.filter(
        (d, i) => session.documents.findIndex((o) => o.path === d.path) === i,
      );
      const documents = await Promise.all(
        saved.map(async ({ path }): Promise<Document> => {
          try {
            const { content } = await backend.readDoc(path);
            return { path, name: fileName(path), content, missing: false };
          } catch {
            return { path, name: fileName(path), content: "", missing: true };
          }
        }),
      );
      stale.clear();
      scroll.clear();
      for (const { path, scroll: top } of saved) if (top > 0) scroll.set(path, top);
      setState({
        documents,
        activeDocument: documents.find((d) => d.path === session.active) ?? documents[0] ?? null,
      });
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
